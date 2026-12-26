//! Voxel Land: flies over a height map the way helicopter games of the early nineties did, one screen column at
//! a time from near to far.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let maps = c.bitmaps(1, 2)?;
    let (land, paint) = (maps[0], &*visible(maps[maps.len() - 1]));
    let (w, h) = size(c);
    let (mw, mh) = (land.w, land.h);
    let span = mw.max(mh) as f32;
    let relief = span * 0.25 * c.float(7) * 0.01;
    let height: Vec<Rgba> = {
        let mut v: Vec<[f32; 1]> = land.px.iter().map(|p| [light(*p) * relief]).collect();
        soften(&mut v, mw, mh, span / 700.0);
        v.iter().map(|v| [v[0], 0.0, 0.0, 0.0]).collect()
    };
    let colors = to_floats(paint);
    let (kx, ky) = (paint.w as f32 / mw as f32, paint.h as f32 / mh as f32);
    let ground = |x: f32, y: f32| sample_tiled(&height, mw, mh, x, y)[0];

    let (px, py) = (mw as f32 * (0.5 + c.float(2) * 0.005), mh as f32 * (0.5 + c.float(3) * 0.005));
    let turn = deg2rad(c.float(4));
    let (fx, fy) = (turn.sin(), -turn.cos());
    let eye = ground(px, py) + span * (0.004 + c.float(5) * 0.004);
    let horizon = h as f32 * (0.5 - c.float(6) * 0.005);
    let far = span * c.float(8).max(1.0) * 0.01;
    let fog = c.float(9) * 0.01;
    let (sky, haze) = (color(c, 10), color(c, 11));

    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        let t = if horizon > 1.0 { (y as f32 / horizon).clamp(0.0, 1.0) } else { 1.0 };
        let p = unpremultiply(blend(sky, haze, t * t));
        out.row_mut(y).fill(p);
    }
    let focal = w as f32 * 0.5;
    let wu = w as usize;
    for x in 0..w {
        let side = (x as f32 + 0.5 - focal) / focal;
        // Right of the view is the forward direction turned a quarter.
        let (dx, dy) = (fx - fy * side, fy + fx * side);
        let mut lowest = h;
        let mut z = span * 0.002;
        let mut last: Option<Rgba> = None;
        while z < far && lowest > 0 {
            let (gx, gy) = (px + dx * z, py + dy * z);
            let top = (horizon + (eye - ground(gx, gy)) * focal / z).max(0.0) as i32;
            if top < lowest {
                let mut q = sample_tiled(&colors, paint.w, paint.h, gx * kx, gy * ky);
                q = over(q, [0.0, 0.0, 0.0, 255.0]);
                let t = z / far;
                q = blend(q, haze, (fog * t * t * (3.0 - 2.0 * t) * 1.0).min(1.0));
                let from = last.unwrap_or(q);
                let n = (lowest - top) as f32;
                for y in top..lowest {
                    let t = (lowest - y) as f32 / n;
                    out.px[y as usize * wu + x as usize] = unpremultiply(blend(from, q, t));
                }
                last = Some(q);
                lowest = top;
            } else {
                last = None;
            }
            z += (z * 0.004).max(0.35);
        }
    }
    Ok(out.into())
}
