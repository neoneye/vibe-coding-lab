//! Cross Stitch: the picture as embroidery, one cross for each square of the cloth.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let s = c.int(0).clamp(4, 100);
    let count = c.int(1).clamp(2, 64) as usize;
    let thick = (c.float(2) * 0.01).clamp(0.05, 1.5);
    let half = c.item(3) == 1;
    let bare = c.float(4) * 0.01;
    let cloth = color(c, 5);
    let seed = c.int(6);
    let colors = main_colors(src, count);
    let (cols, rows) = ((w + s - 1) / s, (h + s - 1) / s);
    let mut sums = vec![[0.0f32; 5]; (cols * rows) as usize];
    for y in 0..h {
        for x in 0..w {
            let p = premultiply(src.px[(y * w + x) as usize]);
            let q = &mut sums[(y / s * cols + x / s) as usize];
            (0..4).for_each(|i| q[i] += p[i]);
            q[4] += 1.0;
        }
    }
    let threads: Vec<Option<Rgba>> = sums
        .iter()
        .map(|q| {
            if q[3] < q[4] * 127.5 {
                return None;
            }
            let p = colors[closest(&colors, [0, 1, 2].map(|i| q[i] * 255.0 / q[3]))];
            // what is nearly as bright as the cloth stays bare
            let l = (p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114) / 255.0;
            (l <= 1.0 - bare * 0.6).then_some([p[0], p[1], p[2], 255.0])
        })
        .collect();
    let size = s as f32;
    let wide = size * 0.255 * thick;
    let mut out = Vec::with_capacity(src.px.len());
    let root = std::f32::consts::FRAC_1_SQRT_2;
    for y in 0..h {
        for x in 0..w {
            let (u, v) = ((x % s) as f32 + 0.5 - size * 0.5, (y % s) as f32 + 0.5 - size * 0.5);
            // woven cloth with a hole at every corner
            let (hx, hy) = (size * 0.5 - u.abs(), size * 0.5 - v.abs());
            let hole = (size * 0.1 + 0.5 - hx.hypot(hy)).clamp(0.0, 1.0);
            let t = std::f32::consts::TAU * 3.0 / size;
            let weave = (u * t).cos() * (v * t).cos();
            let mut p = lit(cloth, 0.86 + weave * 0.07 - 0.62 * hole + (unit(hash(seed, x, y)) - 0.5) * 0.06);
            // the threads of the neighbours reach over the corner a little
            for (n, (ox, oy)) in [(0, 0), (u.signum() as i32, 0), (0, v.signum() as i32)].iter().enumerate() {
                let (i, j) = (x / s + ox, y / s + oy);
                if i < 0 || j < 0 || i >= cols || j >= rows {
                    continue;
                }
                let Some(own) = threads[(j * cols + i) as usize] else { continue };
                let (a, b) = (u - *ox as f32 * size, v - *oy as f32 * size);
                for k in 0..if half { 1 } else { 2 } {
                    // first the thread that rises to the left, then the one on top
                    let (along, across) = if k == 0 { ((a + b) * root, (b - a) * root) } else { ((a - b) * root, (a + b) * root) };
                    let long = size * 0.5 / root - size * 0.02;
                    let q = along.abs() / long;
                    if q > 1.12 || n > 0 && across.abs() > wide {
                        continue;
                    }
                    let room = wide * (1.0 - 0.45 * q.powi(6)).max(0.2);
                    let cover = (room + 0.5 - across.abs()).clamp(0.0, 1.0) * ((1.08 - q) * long + 0.5).clamp(0.0, 1.0);
                    if cover <= 0.0 {
                        continue;
                    }
                    let round = (1.0 - (across / room).powi(2)).max(0.0).sqrt();
                    let strand = ((across / wide * 2.6 + along / size * 1.5) * std::f32::consts::PI).cos() * if s >= 10 { 0.1 } else { 0.0 };
                    let low = if k == 0 && !half { 1.0 - 0.4 * smooth(wide * 2.2, wide * 0.8, along.abs()) } else { 1.0 };
                    let side = if k == 0 { 0.94 } else { 1.05 };
                    let l = (0.55 + 0.52 * round - 0.2 * q.powi(5) + strand) * low * side;
                    p = blend(p, lit(own, l + (unit(hash(seed + 1, i, j)) - 0.5) * 0.08), cover);
                }
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
