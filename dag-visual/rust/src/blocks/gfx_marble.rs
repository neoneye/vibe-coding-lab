//! Marble: stone that was folded while it was soft, with thin veins. The result repeats.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let wide = c.float(2).max(8.0);
    let swirl = c.float(3) * 0.01;
    let many = c.float(4) * 0.01;
    let thin = 2.0 + c.float(5) * 0.2;
    let cloud = c.float(6) * 0.01;
    let (one, two, vein) = (color(c, 7), color(c, 8), color(c, 9));
    let seed = c.int(10);
    let (nx, ny) = ((w as f32 / wide).round().max(1.0), (h as f32 / wide).round().max(1.0));
    let (px, py) = (nx as i32, ny as i32);
    let (fx, fy) = (nx / w as f32, ny / h as f32);
    // the folds are large, so they need not be computed for every pixel
    let fold = coarse(w, h, if wide > 60.0 { 4 } else { 1 }, |x, y| {
        let (x, y) = (x * fx, y * fy);
        let a = layers(seed, x, y, px, py, 3, 0.5);
        let b = layers(seed + 900, x, y, px, py, 3, 0.5);
        let (u, v) = (x + a * swirl * 0.6, y + b * swirl * 0.6);
        [u + layers(seed + 300, u, v, px, py, 3, 0.5) * swirl * 0.5, v + layers(seed + 600, u, v, px, py, 3, 0.5) * swirl * 0.5]
    });
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let [u, v] = fold(x, y);
            let base = layers(seed + 40, u, v, px, py, 5, 0.55);
            let line = |s: i32, f: i32, k: f32| {
                let n = layers(s, u * f as f32, v * f as f32, px * f, py * f, 2, 0.45);
                (1.0 - (n.abs() * k).min(1.0)).powi(2)
            };
            let main = line(seed + 71, 1, thin) * smooth(-0.5, 0.6, base + many - 0.4);
            let hair = line(seed + 83, 3, thin * 1.2) * smooth(0.0, 0.8, many + base * 0.6 - 0.2) * 0.55;
            let ground = blend(one, two, (0.5 + base * 0.7).clamp(0.0, 1.0) * cloud);
            out.push(blend(ground, vein, (main.max(hair) * (many * 2.0).min(1.0)).min(1.0)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
