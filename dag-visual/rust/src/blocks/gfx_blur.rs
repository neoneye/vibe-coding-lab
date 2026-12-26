//! Blur: makes an image fuzzy with repeated horizontal and vertical box blurs.
use crate::buffer::*;
use crate::ctx::*;

/// Largest box radius.
const MAX_RADIUS: f32 = 259.0;
/// Columns blurred side by side in the vertical pass, so the sums fit vector registers.
const STRIP: usize = 16;
const LANES: usize = STRIP * 4;

#[derive(Clone, Copy, PartialEq)]
enum Edge {
    Clamp,
    Zero,
    Wrap,
}

struct BoxFilter {
    radius: usize,
    frac: f32,
    /// Weight of the partial pixel ahead of the window; zero when the fraction is negligible.
    ahead: f32,
    norm: f32,
}

impl BoxFilter {
    /// None when the radius is zero and the pass would change nothing.
    fn new(radius: f32) -> Option<BoxFilter> {
        if !(radius > 0.0) {
            return None;
        }
        let r = radius.min(MAX_RADIUS);
        let whole = r.floor();
        let frac = r - whole;
        let ahead = if frac as f64 > 0.0001 { frac } else { 0.0 };
        Some(BoxFilter { radius: whole as usize, frac, ahead, norm: 1.0 / (r * 2.0 + 1.0) })
    }

    /// Blurs N independent signals. `f[i]` holds sample `i - radius - 1`, extended past both ends.
    #[inline(always)]
    fn run<const N: usize>(&self, f: &[[f32; N]], n: usize, mut put: impl FnMut(usize, &[f32; N])) {
        let width = self.radius * 2 + 1;
        let mut before = [0.0f32; N];
        let mut sum = [0.0f32; N];
        if self.ahead != 0.0 {
            for k in 0..N {
                before[k] = f[0][k] * self.frac;
            }
        }
        for v in &f[1..1 + width] {
            for k in 0..N {
                sum[k] += v[k];
            }
        }
        for (i, (leave, enter)) in f[1..1 + n].iter().zip(&f[1 + width..1 + width + n]).enumerate() {
            let mut out = [0.0f32; N];
            for k in 0..N {
                out[k] = (before[k] + sum[k] + enter[k] * self.ahead) * self.norm;
                before[k] = leave[k] * self.frac;
                sum[k] -= leave[k];
                sum[k] += enter[k];
            }
            put(i, &out);
        }
    }

    /// Which sample each entry of the extended signal comes from; None means zero.
    fn sources(&self, n: usize, edge: Edge) -> Vec<Option<usize>> {
        let pad = self.radius + 1;
        (0..n + 2 * pad)
            .map(|i| {
                let k = i as i64 - pad as i64;
                if k >= 0 && (k as usize) < n {
                    return Some(k as usize);
                }
                match edge {
                    Edge::Clamp => Some(if k < 0 { 0 } else { n - 1 }),
                    Edge::Zero => None,
                    Edge::Wrap => Some(k.rem_euclid(n as i64) as usize),
                }
            })
            .collect()
    }
}

fn horizontal(img: &mut [[f32; 4]], w: usize, f: &BoxFilter, edge: Edge) {
    let src = f.sources(w, edge);
    let mut line = vec![[0.0f32; 4]; src.len()];
    let pad = f.radius + 1;
    for row in img.chunks_exact_mut(w) {
        line[pad..pad + w].copy_from_slice(row);
        for i in (0..pad).chain(pad + w..src.len()) {
            line[i] = src[i].map_or([0.0; 4], |s| row[s]);
        }
        f.run(&line, w, |i, v| row[i] = *v);
    }
}

fn vertical(img: &mut [[f32; 4]], w: usize, h: usize, f: &BoxFilter, edge: Edge) {
    let src = f.sources(h, edge);
    let mut strip = vec![[0.0f32; LANES]; src.len()];
    for x0 in (0..w).step_by(STRIP) {
        let cols = STRIP.min(w - x0);
        for (line, s) in strip.iter_mut().zip(&src) {
            *line = [0.0; LANES];
            if let Some(y) = *s {
                line[..cols * 4].copy_from_slice(img[y * w + x0..y * w + x0 + cols].as_flattened());
            }
        }
        f.run(&strip, h, |y, v| img[y * w + x0..y * w + x0 + cols].as_flattened_mut().copy_from_slice(&v[..cols * 4]));
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let amount = c.float(0) * 0.01;
    let boost = c.float(1) * 0.01;
    let passes = c.int(2).clamp(0, 16);
    let aspect = c.float(3) * 0.01;
    let edge = match c.item(4) {
        0 => Edge::Clamp,
        1 => Edge::Zero,
        _ => Edge::Wrap,
    };

    // Amount is exponential: every 12.5 % roughly doubles the radius.
    let mut radius = 2.0f32.powf(amount / 0.125) - 1.0;
    if !(radius > 0.0) {
        radius = 0.0;
    }
    // More passes blur more, so shrink the radius to keep the look about the same.
    radius *= 0.775f32.powf(passes as f32);
    let aspect = -0.0 + 1.0 * (aspect - -1.0) / (1.0 - -1.0);
    let end = (std::f64::consts::PI * 0.5) as f32;
    let angle = if aspect <= 0.0 {
        0.0
    } else if aspect >= 1.0 {
        end
    } else {
        let t = ((1.0 - (aspect as f64 * std::f64::consts::PI).cos()) * 0.5) as f32;
        0.0 + (end - 0.0) * t
    };
    let horz = BoxFilter::new(radius * angle.cos());
    let vert = BoxFilter::new(radius * angle.sin());

    let (w, h) = (src.w as usize, src.h as usize);
    let inv = 1.0f32 / 255.0;
    let mut img: Vec<[f32; 4]> = src.px.iter().map(|p| [p.r as f32 * inv, p.g as f32 * inv, p.b as f32 * inv, p.a as f32 * inv]).collect();
    for _ in 0..passes {
        if let Some(f) = &horz {
            horizontal(&mut img, w, f, edge);
        }
        if let Some(f) = &vert {
            vertical(&mut img, w, h, f, edge);
        }
    }

    let mut dest = Bitmap::new(src.w, src.h);
    for (d, v) in dest.px.iter_mut().zip(&img) {
        let q = |v: f32| (v * boost * 255.0).max(0.0).min(255.0) as i32;
        *d = Pixel::new(q(v[0]), q(v[1]), q(v[2]), q(v[3]));
    }
    Ok(dest.into())
}
