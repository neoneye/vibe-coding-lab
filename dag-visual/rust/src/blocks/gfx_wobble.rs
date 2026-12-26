//! Wobble: bends the picture in waves, zigzags, rings or at random.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let kind = c.item(0);
    let amount = c.float(1);
    let length = c.float(2).max(2.0);
    let turn = c.float(3).to_radians();
    let shift = c.float(4) * 0.01;
    let along = c.item(5) == 1;
    let edges = c.item(6);
    let seed = c.int(7);
    if amount == 0.0 {
        return Ok(src.clone().into());
    }
    let px = to_floats(src);
    let (s, k) = turn.sin_cos();
    let (mx, my) = (w as f32 * 0.5, h as f32 * 0.5);
    let tau = std::f32::consts::TAU;
    let wave = |t: f32| match kind {
        // straight lines up and down
        1 => {
            let q = (t - t.floor()) * 4.0;
            if q < 1.0 { q } else if q < 3.0 { 2.0 - q } else { q - 4.0 }
        }
        // steps
        2 => if (t - t.floor()) < 0.5 { 1.0 } else { -1.0 },
        _ => (t * tau).sin(),
    };
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (dx, dy) = (x as f32 - mx, y as f32 - my);
            let (ox, oy) = match kind {
                3 => {
                    // rings around the middle, which get weaker further out
                    let r = dx.hypot(dy).max(0.001);
                    let v = wave(r / length - shift) * amount * (1.0 - r / mx.hypot(my) * 0.6);
                    (dx / r * v, dy / r * v)
                }
                4 => {
                    let (u, v) = (x as f32 / length + shift * 3.0, y as f32 / length - shift * 2.0);
                    ((noise(seed, u, v) + noise(seed + 1, u * 2.1, v * 2.1) * 0.5 - 0.75) * amount * 1.8, (noise(seed + 2, u, v) + noise(seed + 3, u * 2.1, v * 2.1) * 0.5 - 0.75) * amount * 1.8)
                }
                _ => {
                    // the wave runs in one direction and pushes to the side, or along
                    let v = wave((dx * k + dy * s) / length - shift) * amount;
                    if along { (k * v, s * v) } else { (-s * v, k * v) }
                }
            };
            let (u, v) = (x as f32 + ox, y as f32 + oy);
            out.push(match edges {
                1 => sample_tiled(&px, w, h, u, v),
                2 => {
                    let inside = (u + 0.5).min(w as f32 - 0.5 - u).min(v + 0.5).min(h as f32 - 0.5 - v).clamp(0.0, 1.0);
                    sample(&px, w, h, u, v).map(|q| q * inside)
                }
                _ => sample(&px, w, h, u, v),
            });
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
