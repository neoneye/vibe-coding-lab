//! Material1: the edges of the left input (its red channel) pick colours from the material on the
//! right. The result has colour only; its alpha stays zero.
use super::gfx_material::sample;
use crate::buffer::*;
use crate::ctx::*;

/// Slots of the small cache of lookup positions.
const SLOTS: usize = 1 << 14;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (src, map) = (inputs[0], inputs[1]);
    let sobel = c.int(0) == 0;
    let use_gradient = c.int(1) != 0;
    let use_sinus = c.int(2) != 0;
    let scale = c.float(3);
    let max_dist = c.float(4);
    let factor = 1.0 / max_dist;
    let reach = (map.w - 4) as f32 / 2.0;
    let (cx, cy) = ((map.w / 2) as f32, (map.h / 2) as f32);

    // where in the material an edge of (dx, dy) looks
    let position = |dx: i32, dy: i32| -> (f32, f32) {
        if !use_gradient {
            return (cx + dx as f32 * scale, cy + dy as f32 * scale);
        }
        let dist = ((dx * dx + dy * dy) as f32).sqrt() * scale;
        let mut g = (if dist > max_dist { max_dist } else { dist }) * factor;
        if use_sinus {
            g = ((g as f64 * std::f64::consts::PI / 2.0) as f32).sin();
        }
        let dir = (dy as f32).atan2(dx as f32);
        g *= reach;
        (cx + dir.cos() * g, cy + dir.sin() * g)
    };

    let (w, h) = (src.w as usize, src.h as usize);
    let mut out = Bitmap::new(src.w, src.h);
    let mut cache = vec![(i32::MIN, 0.0f32, 0.0f32); SLOTS];
    for y in 1..h.saturating_sub(1) {
        let above = &src.px[(y - 1) * w..y * w];
        let here = &src.px[y * w..(y + 1) * w];
        let below = &src.px[(y + 1) * w..(y + 2) * w];
        let row = &mut out.px[y * w..(y + 1) * w];
        for x in 1..w.saturating_sub(1) {
            let r = |line: &[Pixel], i: usize| line[i].r as i32;
            let (dx, dy) = if sobel {
                (
                    r(above, x - 1) + 2 * r(here, x - 1) + r(below, x - 1) - r(above, x + 1) - 2 * r(here, x + 1) - r(below, x + 1),
                    r(above, x - 1) + 2 * r(above, x) + r(above, x + 1) - r(below, x - 1) - 2 * r(below, x) - r(below, x + 1),
                )
            } else {
                ((r(here, x - 1) - r(here, x + 1)) * 4, (r(above, x) - r(below, x)) * 4)
            };
            let key = (dx << 16) | (dy & 0xffff);
            let slot = (dx.wrapping_mul(131) ^ dy) as usize & (SLOTS - 1);
            let e = &mut cache[slot];
            if e.0 != key {
                let (u, v) = position(dx, dy);
                *e = (key, u, v);
            }
            if let Some(s) = sample(map, e.1, e.2) {
                row[x] = Pixel { r: s[0] as u8, g: s[1] as u8, b: s[2] as u8, a: 0 };
            }
        }
    }
    Ok(out.into())
}
