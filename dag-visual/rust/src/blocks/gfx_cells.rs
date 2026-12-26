//! Cells: the plane divided among scattered points, as tiles, stones, bubbles or a height map. The result repeats.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let wide = c.float(2).max(2.0);
    let (cols, rows) = ((w as f32 / wide).round().max(1.0), (h as f32 / wide).round().max(1.0));
    let mut cells = Cells::new(c.int(11), cols as i32, rows as i32, (c.float(3) * 0.01).clamp(0.0, 1.0));
    let show = c.item(4);
    let gap = c.float(5).max(0.0) * 0.005;
    let soft = (c.float(6).max(0.0) * 0.004).max(0.7 / wide);
    let (one, two, line) = (color(c, 7), color(c, 8), color(c, 9));
    let (sx, sy) = (cols / w as f32, rows / h as f32);
    let n = (w * h) as usize;
    let mut out = Vec::with_capacity(n);
    let mut z = Vec::with_capacity(if show == 1 { n } else { 0 });
    for y in 0..h {
        for x in 0..w {
            let q = cells.at((x as f32 + 0.5) * sx, (y as f32 + 0.5) * sy);
            let own = unit(mix32(q.id as u32 ^ 0x9e37));
            let inside = smooth(gap - soft * 0.5, gap + soft * 0.5, q.edge);
            out.push(match show {
                0 => blend(line, blend(one, two, own), inside),
                1 => {
                    let t = ((q.round - gap * 0.7) / 0.36).clamp(0.0, 1.0);
                    z.push((t * (2.0 - t)).powf(0.7) * wide * 0.2 + own * 0.5);
                    blend(line, blend(one, two, own), inside)
                }
                2 => {
                    // light falls into a bubble from above and gathers at the bottom
                    let r = (q.first / 0.62).min(1.0);
                    let rim = r * r * r;
                    let shine = (1.0 - ((q.to.0 - 0.13).hypot(q.to.1 - 0.17) / 0.09).min(1.0)).powi(2);
                    let body = blend(one, two, (rim * 0.75 + (0.35 - q.to.1).clamp(0.0, 1.0) * 0.3 + own * 0.12).min(1.0));
                    blend(line, blend(body, [255.0; 4], shine * 0.9), inside)
                }
                3 => blend(one, two, (q.first * 1.25).min(1.0)),
                _ => blend(line, blend(one, two, (q.edge * 2.2).min(1.0)), inside),
            });
        }
    }
    if show == 1 {
        for (p, l) in out.iter_mut().zip(relief(&z, w, h, c.float(10), true)) {
            *p = lit(*p, l);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
