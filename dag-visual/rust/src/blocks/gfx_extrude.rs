//! Extrude: gives letters and shapes a side, short like a block or long like a shadow in the evening.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let turn = c.float(0).to_radians();
    let (dx, dy) = (turn.sin(), -turn.cos());
    let length = c.float(1).max(0.0);
    let own = c.item(2) == 1;
    let (near, far) = (color(c, 3), color(c, 4));
    let fade = c.float(5) * 0.01;
    let face = c.item(6) == 0;
    let px = to_floats(src);
    // lines along the direction: one step along the longer axis, and a part of a step along the other
    let flat = dx.abs() >= dy.abs();
    let (main, cross) = if flat { (dx, dy) } else { (dy, dx) };
    let slope = cross / main.abs().max(1e-6);
    let hop = 1.0f32.hypot(slope);
    let (long, wide) = if flat { (w, h) } else { (h, w) };
    let extra = (slope.abs() * long as f32) as i32 + 2;
    let get = |a: i32, b: i32| if b < 0 || b >= wide { [0.0; 4] } else if flat { px[(b * w + a) as usize] } else { px[(a * w + b) as usize] };
    let mut side = vec![[0.0f32; 4]; px.len()];
    let mut weight = vec![0.0f32; px.len()];
    for n in -extra..wide + extra {
        // distance since the shape was last seen, how solid it was, and its colour
        let (mut gone, mut solid, mut tint) = (f32::MAX, 0.0f32, [0.0f32; 4]);
        for m in 0..long {
            let a = if main >= 0.0 { m } else { long - 1 - m };
            let b = n as f32 + slope * m as f32;
            let bf = b.floor();
            let t = b - bf;
            let bi = bf as i32;
            if bi < -1 || bi >= wide {
                gone += hop;
                continue;
            }
            let p = blend(get(a, bi), get(a, bi + 1), t);
            let alpha = p[3] / 255.0;
            if alpha >= solid || gone > length {
                (gone, solid) = (0.0, alpha);
                tint = if alpha > 0.0 { p.map(|v| v / alpha) } else { tint };
            } else {
                gone += hop;
            }
            let end = (length - gone + 0.5).clamp(0.0, 1.0) * length.min(1.0);
            let k = solid * end;
            if k <= 0.0 {
                continue;
            }
            let way = (gone / length.max(1.0)).min(1.0);
            let base = if own { over(blend(near, far, way).map(|v| v * 0.55), tint) } else { blend(near, far, way) };
            let q = base.map(|v| v * k * (1.0 - fade * way));
            for (bb, f) in [(bi, 1.0 - t), (bi + 1, t)] {
                if bb >= 0 && bb < wide && f > 0.0 {
                    let i = if flat { (bb * w + a) as usize } else { (a * w + bb) as usize };
                    (0..4).for_each(|j| side[i][j] += q[j] * f);
                    weight[i] += f;
                }
            }
        }
    }
    let out: Vec<Rgba> = px
        .iter()
        .zip(&side)
        .zip(&weight)
        .map(|((p, s), k)| {
            let s = s.map(|v| v / k.max(1.0));
            if face { over(*p, s) } else { s.map(|v| v * (1.0 - p[3] / 255.0)) }
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
