//! Cracks: old paint, glaze or dry mud, over a picture or a plain colour.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let wide = c.float(2).max(8.0);
    let split = c.float(3) * 0.01;
    let open = c.float(4).max(0.0);
    let jagged = c.float(5) * 0.01;
    let lift = c.float(6) * 0.01;
    let amount = c.float(7) * 0.01;
    let (paint, gap) = (color(c, 8), color(c, 9));
    let seed = c.int(11);
    let fit = |s: f32| ((w as f32 / s).round().max(1.0), (h as f32 / s).round().max(1.0));
    let (cols, rows) = fit(wide);
    let (many, down) = fit(wide * 0.42);
    let mut large = Cells::new(seed, cols as i32, rows as i32, 0.95);
    let mut small = Cells::new(seed + 1, many as i32, down as i32, 0.95);
    let (nx, ny) = (cols * 3.0, rows * 3.0);
    let (fx, fy) = (nx / w as f32, ny / h as f32);
    let field = coarse(w, h, 2, |x, y| {
        let bend = |s: i32| layers(s, x * fx, y * fy, nx as i32, ny as i32, 4, 0.6) * jagged * wide * 0.07;
        [bend(seed + 2), bend(seed + 3), 0.65 + 0.5 * slopes(seed + 4, x * fx, y * fy, nx as i32, ny as i32)]
    });
    let n = (w * h) as usize;
    let (mut deep, mut z) = (Vec::with_capacity(n), Vec::with_capacity(n));
    for y in 0..h {
        for x in 0..w {
            let [a, b, vary] = field(x, y);
            let (px, py) = (x as f32 + 0.5, y as f32 + 0.5);
            let near = |cells: &mut Cells, cols: f32, rows: f32| cells.at((px + a) * cols / w as f32, (py + b) * rows / h as f32);
            let one = near(&mut large, cols, rows);
            let two = near(&mut small, many, down);
            // cracks open and close along the way, and some stay shut
            let shut = smooth(amount - 0.12, amount + 0.02, unit(hash(seed + 5, one.id as i32, 0)) * 0.9);
            let d1 = one.edge * wide / (vary.max(0.15) * (1.0 - shut * 0.8));
            let hidden = unit(hash(seed + 6, one.id as i32, 1)) > split * 1.2;
            let d2 = if hidden || amount <= 0.0 { 1e6 } else { two.edge * wide * 0.42 / (vary.max(0.15) * 0.55) };
            let d = d1.min(d2);
            let reach = if amount <= 0.0 { 0.0 } else { (open * 0.5 + 0.5 - d).clamp(0.0, 1.0) };
            deep.push(reach);
            // the paint curls up beside a crack
            let curl = (-d / (wide * 0.07 + 1.0)).exp();
            z.push(curl * lift * wide * 0.05 - reach * (open * 0.4).min(3.0) * lift);
        }
    }
    let bright = relief(&z, w, h, c.float(10), true);
    let out: Vec<Rgba> = (0..n)
        .map(|i| {
            let base = picture.as_ref().map_or(paint, |p| premultiply(p.px[i]));
            blend(lit(base, bright[i]), gap, deep[i])
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
