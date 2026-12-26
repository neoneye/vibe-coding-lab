//! Truchet: square tiles with a simple drawing that fits its neighbours however each tile is turned.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let shape = c.item(2);
    let wide = c.float(3).max(2.0);
    let count = c.int(4).clamp(1, 12) as f32;
    let thick = (c.float(5) * 0.01).clamp(0.0, 1.0);
    let chance = c.float(6) * 0.01;
    let seed = c.int(7);
    let (line, back, other) = (color(c, 8), color(c, 9), color(c, 10));
    let (cols, rows) = ((w as f32 / wide).round().max(1.0), (h as f32 / wide).round().max(1.0));
    let (sx, sy) = (cols / w as f32, rows / h as f32);
    let pixel = sx.max(sy);
    // Distance to the nearest of `count` parallel lines around the middle of the tile's side, less half a line.
    let strokes = |d: f32| {
        let t = d * count;
        let (most, odd) = ((count - 1.0) * 0.5, if count % 2.0 == 0.0 { 0.5 } else { 0.0 });
        let near = ((t - odd).round() + odd).clamp(-most, most);
        ((t - near).abs() - thick * 0.5) / count
    };
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        let ty = (y as f32 + 0.5) * sy;
        for x in 0..w {
            let tx = (x as f32 + 0.5) * sx;
            let (i, j) = (tx as i32, ty as i32);
            let (mut u, v) = (tx - i as f32, ty - j as f32);
            let r = hash(seed, i, j);
            let turned = unit(r) < chance;
            if turned {
                u = 1.0 - u;
            }
            let near = u.hypot(v);
            let far = (1.0 - u).hypot(1.0 - v);
            let cover = |d: f32| (0.5 - d / pixel).clamp(0.0, 1.0);
            out.push(match shape {
                0 => blend(back, line, cover(strokes(near - 0.5)).max(cover(strokes(far - 0.5)))),
                1 => {
                    let half = std::f32::consts::FRAC_1_SQRT_2;
                    let a = strokes((u + v) * half - 0.5 * half);
                    let b = strokes((2.0 - u - v) * half - 0.5 * half);
                    blend(back, line, cover(a.min(b)))
                }
                2 => blend(back, line, cover((u + v - 1.0) * std::f32::consts::FRAC_1_SQRT_2)),
                3 => {
                    // both sides of the curves are filled, so that the plane falls into two colours
                    let middle = near > 0.5 && far > 0.5;
                    let edge = (near - 0.5).abs().min((far - 0.5).abs());
                    let odd = ((i + j) & 1 == 0) != turned;
                    let field = if middle == odd { line } else { back };
                    blend(field, other, cover(edge - thick * 0.15))
                }
                _ => {
                    // the second band of a tile passes under the first
                    let top = strokes(near - 0.5);
                    let low = strokes(far - 0.5);
                    let cross = cover(((u - 0.5).abs()) - thick * 0.5 / count);
                    let down = cover(((v - 0.5).abs()) - thick * 0.5 / count);
                    if r >> 28 < 5 {
                        let shade = smooth(0.0, 0.16, (v - 0.5).abs() - thick * 0.5 / count);
                        blend(blend(back, blend(lit(line, 0.45), line, shade), cross), line, down)
                    } else {
                        blend(back, line, cover(top).max(cover(low)))
                    }
                }
            });
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
