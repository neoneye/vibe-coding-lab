//! Filler: flood fill. Starts at one point and spreads over neighbours of a similar colour.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let at = |i: usize, n: i32| (((c.float(i) * 0.005 + 0.5) * n as f32) as i32).clamp(0, n - 1);
    let (sx, sy) = (at(0, w), at(1, h));
    let allowed = c.float(2) * 2.55;
    let soft = c.float(3) * 2.55;
    let mode = c.item(5);
    let start = src.at(sx, sy);
    // The largest difference in any channel.
    let differs = |p: Pixel| {
        let d = |a: u8, b: u8| (a as i32 - b as i32).abs();
        d(p.r, start.r).max(d(p.g, start.g)).max(d(p.b, start.b)).max(d(p.a, start.a)) as f32
    };
    let mut amount = vec![0u8; src.px.len()];
    let mut todo = vec![(sx, sy)];
    amount[(sy * w + sx) as usize] = 255;
    while let Some((x, y)) = todo.pop() {
        for (i, j) in [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)] {
            if i < 0 || j < 0 || i >= w || j >= h {
                continue;
            }
            let k = (j * w + i) as usize;
            if amount[k] != 0 {
                continue;
            }
            let d = differs(src.px[k]);
            if d <= allowed {
                amount[k] = 255;
                todo.push((i, j));
            } else if d < allowed + soft {
                // The edge gets part of the colour, but the fill doesn't go on from there.
                amount[k] = (255.0 * (1.0 - (d - allowed) / soft)) as u8;
            }
        }
    }
    let fill = color(c, 4);
    let mut out = Bitmap::new(w, h);
    for ((o, p), a) in out.px.iter_mut().zip(&src.px).zip(&amount) {
        *o = if mode == 1 { Pixel { r: *a, g: *a, b: *a, a: 255 } } else if *a == 0 { *p } else { unpremultiply(blend(premultiply(*p), fill, *a as f32 / 255.0)) };
    }
    if mode == 2 {
        // A cross shows where the fill starts.
        for t in -6..=6i32 {
            for (x, y) in [(sx + t, sy), (sx, sy + t)] {
                if t.abs() > 1 && x >= 0 && y >= 0 && x < w && y < h {
                    out.row_mut(y)[x as usize] = if t & 1 == 0 { Pixel::new(255, 255, 255, 255) } else { Pixel::new(0, 0, 0, 255) };
                }
            }
        }
    }
    Ok(out.into())
}
