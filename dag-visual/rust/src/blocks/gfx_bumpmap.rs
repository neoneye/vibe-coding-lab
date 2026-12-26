//! BumpMap: smooths the red channel into a height map and writes its slopes as a normal-map-like image
//! for the Light block. The picture is treated as tiling.
use crate::buffer::*;
use crate::ctx::*;

/// The heights with a one pixel margin that repeats the opposite side.
struct Heights {
    w: usize,
    h: usize,
    stride: usize,
    v: Vec<f32>,
}

impl Heights {
    fn wrap_margin(&mut self) {
        let (w, h, s) = (self.w, self.h, self.stride);
        for y in 1..=h {
            self.v[y * s] = self.v[y * s + w];
            self.v[y * s + w + 1] = self.v[y * s + 1];
        }
        self.v.copy_within(h * s..(h + 1) * s, 0);
        self.v.copy_within(s..2 * s, (h + 1) * s);
    }

    /// One 3x3 box blur. `sums` receives, for every row, the running sum of three neighbours along the row.
    fn blur(&mut self, scale: f32, sums: &mut [f32]) {
        let (w, h, s) = (self.w, self.h, self.stride);
        // Four rows at a time, so their running sums can proceed in parallel.
        let mut y = 0;
        while y + 4 <= h {
            let block = &mut sums[y * w..(y + 4) * w];
            let (o0, rest) = block.split_at_mut(w);
            let (o1, rest) = rest.split_at_mut(w);
            let (o2, o3) = rest.split_at_mut(w);
            let row = |k: usize| &self.v[(y + k + 1) * s..(y + k + 2) * s];
            let (a, b, c, d) = (row(0), row(1), row(2), row(3));
            let (a, b, c, d) = (&a[..w + 2], &b[..w + 2], &c[..w + 2], &d[..w + 2]);
            let mut acc = [a[0] + a[1], b[0] + b[1], c[0] + c[1], d[0] + d[1]];
            for x in 0..w {
                let t = [acc[0] + a[x + 2], acc[1] + b[x + 2], acc[2] + c[x + 2], acc[3] + d[x + 2]];
                o0[x] = t[0];
                o1[x] = t[1];
                o2[x] = t[2];
                o3[x] = t[3];
                acc = [t[0] - a[x], t[1] - b[x], t[2] - c[x], t[3] - d[x]];
            }
            y += 4;
        }
        for y in y..h {
            let a = &self.v[(y + 1) * s..(y + 2) * s];
            let mut acc = a[0] + a[1];
            for (x, o) in sums[y * w..(y + 1) * w].iter_mut().enumerate() {
                let t = acc + a[x + 2];
                *o = t;
                acc = t - a[x];
            }
        }
        for y in 0..h {
            let above = &sums[(y + h - 1) % h * w..][..w];
            let here = &sums[y * w..][..w];
            let below = &sums[(y + 1) % h * w..][..w];
            let out = &mut self.v[(y + 1) * s + 1..][..w];
            for (((o, a), b), c) in out.iter_mut().zip(above).zip(here).zip(below) {
                *o = (*a + *b + *c) * scale;
            }
        }
        self.wrap_margin();
    }
}

/// -cos(p * pi) for p in 0..1, to about 1e-11; this is the S curve used for rounding.
#[inline(always)]
fn s_curve(p: f32) -> f32 {
    let p = if p <= 0.0 { 0.0 } else if p >= 1.0 { 1.0 } else { p as f64 };
    // cos(p pi) = sin((0.5 - p) pi)
    let x = (0.5 - p) * std::f64::consts::PI;
    let x2 = x * x;
    let mut s = -1.0 / 1_307_674_368_000.0;
    for k in [1.0 / 6_227_020_800.0, -1.0 / 39_916_800.0, 1.0 / 362_880.0, -1.0 / 5040.0, 1.0 / 120.0, -1.0 / 6.0, 1.0] {
        s = s * x2 + k;
    }
    let cos = s * x;
    let amount = ((1.0 - cos) * 0.5) as f32;
    -1.0 + 2.0 * amount
}

fn round_off(d: &mut [f32], roundness: f32) {
    if roundness <= 0.0 {
        return;
    }
    for _ in 0..3 {
        for v in d.iter_mut() {
            let curved = s_curve((*v - -1.0) / 2.0);
            *v = if roundness >= 1.0 { curved } else { *v + (curved - *v) * roundness };
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let repeat = c.int(0).clamp(0, 20);
    // 0, 25, 50, 75, 100 percent give 0, 1, 3, 7, 15.
    let middle = 2.0f32.powf(c.float(1) / 25.0) - 1.0;
    let fade = c.float(2) * 0.01;
    let roundness = c.float(3) * 0.01;
    let scale = c.float(4) * 0.01;

    let (w, h) = (src.w as usize, src.h as usize);
    let stride = w + 2;
    let mut m = Heights { w, h, stride, v: vec![0.0; stride * (h + 2)] };
    let mut level = [0.0f32; 256];
    for (i, l) in level.iter_mut().enumerate() {
        *l = -1.0 + (1.0 - -1.0) * (i as f32 - 0.0) / (255.0 - 0.0);
    }
    for (row, line) in src.px.chunks_exact(w).zip(m.v[stride..].chunks_exact_mut(stride)) {
        for (d, p) in line[1..=w].iter_mut().zip(row) {
            *d = level[p.r as usize];
        }
    }
    m.wrap_margin();
    let mut sums = vec![0.0; w * h];
    for _ in 0..repeat {
        m.blur(fade / 9.0, &mut sums);
    }

    let mut dest = Bitmap::new(src.w, src.h);
    let sqrt2 = 2.0f32.sqrt();
    let mut dx = vec![0.0f32; w];
    let mut dy = vec![0.0f32; w];
    for (y, out) in dest.px.chunks_exact_mut(w).enumerate() {
        let r0 = &m.v[y * stride..][..stride];
        let r1 = &m.v[(y + 1) * stride..][..stride];
        let r2 = &m.v[(y + 2) * stride..][..stride];
        {
            let (a0, a1, a2) = (&r0[..w], &r0[1..w + 1], &r0[2..w + 2]);
            let (b0, b2) = (&r1[..w], &r1[2..w + 2]);
            let (c0, c1, c2) = (&r2[..w], &r2[1..w + 1], &r2[2..w + 2]);
            for x in 0..w {
                let gx = (a0[x] + b0[x] * middle + c0[x]) - (a2[x] + b2[x] * middle + c2[x]);
                let gy = (a0[x] + a1[x] * middle + a2[x]) - (c0[x] + c1[x] * middle + c2[x]);
                dx[x] = gx.max(-1.0).min(1.0);
                dy[x] = gy.max(-1.0).min(1.0);
            }
        }
        round_off(&mut dx, roundness);
        round_off(&mut dy, roundness);
        for ((d, &gx), &gy) in out.iter_mut().zip(&dx).zip(&dy) {
            let (gx, gy) = (gx * scale, gy * scale);
            let len = (gx * gx + gy * gy).sqrt();
            let q = |v: f32| v.max(0.0).min(255.0) as i32;
            let flat = 0.0 + (255.0 - 0.0) * (len - sqrt2) / (0.0 - sqrt2);
            let green = 0.0 + (255.0 - 0.0) * (gy - -1.0) / (1.0 - -1.0);
            let blue = 0.0 + (255.0 - 0.0) * (gx - -1.0) / (1.0 - -1.0);
            *d = Pixel::new(q(flat), q(green), q(blue), 0);
        }
    }
    Ok(dest.into())
}
