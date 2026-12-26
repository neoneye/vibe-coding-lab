//! Auto Levels: finds the contrast a picture needs by itself, for all of it or for each part.
use super::gfx_clarity::relight;
use super::tools::*;
use crate::ctx::*;

/// The levels below and above which `clip` of the pixels lie.
fn ends(h: &[u32; 256], clip: f32) -> (f32, f32) {
    let all: u32 = h.iter().sum();
    let cut = all as f32 * clip;
    let find = |step: &mut dyn Iterator<Item = usize>| {
        let mut sum = 0.0;
        for i in step {
            sum += h[i] as f32;
            if sum > cut {
                return i as f32 / 255.0;
            }
        }
        0.0
    };
    let (lo, hi) = (find(&mut (0..256)), find(&mut (0..256).rev()));
    if hi - lo < 0.02 { (0.0, 1.0) } else { (lo, hi) }
}
/// A curve that gives every brightness its share, with a limit on how steep it may be.
fn equal(h: &[u32; 256], limit: f32) -> [f32; 256] {
    let all = h.iter().sum::<u32>().max(1) as f32;
    let most = all / 256.0 * limit;
    let extra: f32 = h.iter().map(|v| (*v as f32 - most).max(0.0)).sum::<f32>() / 256.0;
    let mut sum = 0.0;
    std::array::from_fn(|i| {
        let own = (h[i] as f32).min(most) + extra;
        sum += own;
        (sum - own * 0.5) / all
    })
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (src.w, src.h);
    let method = c.item(0);
    let strength = c.float(1) * 0.01;
    let clip = c.float(2) * 0.01;
    let parts = c.int(3).clamp(1, 32);
    let limit = 1.0 + c.float(4) * 0.05;
    let mut out = src.clone();
    let count = |f: &dyn Fn(&crate::buffer::Pixel) -> u8| {
        let mut t = [0u32; 256];
        src.px.iter().for_each(|p| t[f(p) as usize] += 1);
        t
    };
    let bright = |p: &crate::buffer::Pixel| (light(*p) * 255.0 + 0.5) as u8;
    match method {
        0 | 1 => {
            let whole = ends(&count(&bright), clip);
            let lims = if method == 0 { [whole; 3] } else { [ends(&count(&|p| p.r), clip), ends(&count(&|p| p.g), clip), ends(&count(&|p| p.b), clip)] };
            let t: Vec<[u8; 256]> = lims
                .iter()
                .map(|(a, b)| {
                    std::array::from_fn(|i| {
                        let v = i as f32 / 255.0;
                        let q = ((v - a) / (b - a)).clamp(0.0, 1.0);
                        byte((v + (q - v) * strength).clamp(0.0, 1.0) * 255.0)
                    })
                })
                .collect();
            for p in &mut out.px {
                (p.r, p.g, p.b) = (t[0][p.r as usize], t[1][p.g as usize], t[2][p.b as usize]);
            }
        }
        2 => {
            let t = equal(&count(&bright), 1e6);
            for p in &mut out.px {
                let l = light(*p);
                *p = relight(*p, l, l + (t[bright(p) as usize] - l) * strength, 0.0);
            }
        }
        _ => {
            // a curve for each part of the picture, mixed between their middles
            let (cols, rows) = (parts, ((parts as f32 * h as f32 / w as f32).round() as i32).clamp(1, 64));
            let mut t = vec![[0u32; 256]; (cols * rows) as usize];
            for y in 0..h {
                for (x, p) in src.row(y).iter().enumerate() {
                    t[(y * rows / h * cols + x as i32 * cols / w) as usize][bright(p) as usize] += 1;
                }
            }
            let t: Vec<[f32; 256]> = t.iter().map(|h| equal(h, limit)).collect();
            for y in 0..h {
                let v = ((y as f32 + 0.5) / h as f32 * rows as f32 - 0.5).clamp(0.0, (rows - 1) as f32);
                let (j, fy) = (v as usize, v.fract());
                let j2 = (j + 1).min(rows as usize - 1);
                for x in 0..w {
                    let u = ((x as f32 + 0.5) / w as f32 * cols as f32 - 0.5).clamp(0.0, (cols - 1) as f32);
                    let (i, fx) = (u as usize, u.fract());
                    let i2 = (i + 1).min(cols as usize - 1);
                    let p = &mut out.px[(y * w + x) as usize];
                    let (k, n) = (bright(p) as usize, cols as usize);
                    let a = t[j * n + i][k] * (1.0 - fx) + t[j * n + i2][k] * fx;
                    let b = t[j2 * n + i][k] * (1.0 - fx) + t[j2 * n + i2][k] * fx;
                    let l = light(*p);
                    *p = relight(*p, l, l + (a + (b - a) * fy - l) * strength, 0.0);
                }
            }
        }
    }
    Ok(out.into())
}
