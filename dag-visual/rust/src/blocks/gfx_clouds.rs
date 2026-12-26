//! Clouds: a sky seen straight up or towards the horizon.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let far = c.item(2) == 1;
    let wide = c.float(3).max(8.0);
    let limit = 0.75 - c.float(4) * 0.016;
    let soft = 0.12 + c.float(5) * 0.012;
    let detail = c.int(6).clamp(1, 8);
    let time = c.float(7) * 0.02;
    let turn = c.float(8).to_radians();
    let (sun_x, sun_y) = (turn.sin(), -turn.cos());
    let (top, low, bright, shade) = (color(c, 9), color(c, 10), color(c, 11), color(c, 12));
    let seed = c.int(13);
    let (nx, ny) = ((w as f32 / wide).round().max(1.0), (h as f32 / wide).round().max(1.0));
    let flat = !far;
    let (px, py) = if flat { (nx as i32, ny as i32) } else { (4096, 4096) };
    let thick = |x: f32, y: f32, n: i32| {
        // small puffs drift over the large ones and change them
        let a = layers(seed, x, y, px, py, n, 0.55);
        let b = layers(seed + 500, x * 2.0 + 0.37, y * 2.0, px * 2, py * 2, (n - 2).max(1), 0.5);
        let t = time * std::f32::consts::TAU * 0.25;
        a * (0.86 + 0.14 * t.cos()) + b * 0.35 * (t + a * 2.0).sin()
    };
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        let v = (y as f32 + 0.5) / h as f32;
        let sky = blend(top, low, if far { v.powf(1.4) } else { v });
        for x in 0..w {
            let (u, t, mist, n) = if flat {
                ((x as f32 + 0.5) * nx / w as f32, (y as f32 + 0.5) * ny / h as f32, 0.0, detail)
            } else {
                // a flat layer of clouds, seen from below
                let up = 1.06 - v;
                let away = 0.55 / up;
                let less = (away * 0.35).log2().max(0.0) as i32;
                ((x as f32 + 0.5 - w as f32 * 0.5) / wide * away + 512.0, away * h as f32 * 0.55 / wide * 1.6 + 512.0, smooth(2.0, 8.0, away), (detail - less).max(1))
            };
            let d = thick(u, t, n);
            let cover = smooth(limit, limit + soft, d);
            if cover <= 0.0 {
                out.push(sky);
                continue;
            }
            // where the cloud gets thicker towards the sun, this side lies in shade
            let e = 0.16;
            let more = thick(u + sun_x * e, t + if flat { sun_y } else { -sun_y } * e, (n - 1).clamp(1, 4)) - d;
            let dark = (0.35 + more * 0.9 + (d - limit) * 0.55).clamp(0.0, 1.0);
            let body = blend(bright, shade, dark * dark * (3.0 - 2.0 * dark));
            let k = cover * (1.0 - mist);
            out.push(over(body.map(|v| v * k), sky));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
