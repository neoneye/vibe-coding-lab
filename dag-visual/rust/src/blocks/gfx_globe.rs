//! Globe: wraps the picture around a ball.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = size(c);
    let (turn, tilt) = (c.float(2).to_radians(), c.float(3).to_radians());
    let radius = w.min(h) as f32 * 0.5 * (c.float(4) * 0.01).max(0.01);
    let mirror = c.item(12) == 1;
    // mirrored pictures only meet again after an even number
    let repeat = if mirror { (c.int(5).clamp(1, 16) + 1) / 2 * 2 } else { c.int(5).clamp(1, 16) } as f32;
    let lamp = c.float(6).to_radians();
    let shade = c.float(7) * 0.01;
    let gloss = c.float(8) * 0.01;
    let air = c.float(9) * 0.01;
    let (air_color, back) = (color(c, 10), color(c, 11));
    let px = to_floats(src);
    let (sw, sh) = (src.w, src.h);
    let light = [lamp.sin() * 0.75, lamp.cos() * 0.75, 0.66f32];
    let (st, ct) = turn.sin_cos();
    let (sp, cp) = tilt.sin_cos();
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let (fx, fy) = (x as f32 + 0.5 - w as f32 * 0.5, h as f32 * 0.5 - y as f32 - 0.5);
            let d = fx.hypot(fy);
            let mut p = back;
            if air > 0.0 && d > radius - 1.0 {
                // the air glows around the ball, most on the side of the lamp
                let side = ((fx * light[0] + fy * light[1]) / d / 0.75 * 0.5 + 0.5).powi(2);
                let g = (-(d - radius).max(0.0) / (radius * 0.07)).exp() * air * (0.25 + 0.75 * side);
                p = over(air_color.map(|v| v * g.min(1.0)), p);
            }
            let cover = (radius + 0.5 - d).clamp(0.0, 1.0);
            if cover > 0.0 {
                let mut sum = [0.0f32; 4];
                for n in 0..4 {
                    let (ox, oy) = ((fx + (n & 1) as f32 * 0.5 - 0.25) / radius, (fy + (n >> 1) as f32 * 0.5 - 0.25) / radius);
                    let z = (1.0 - ox * ox - oy * oy).max(0.0).sqrt();
                    // undo the tilt and then the turn
                    let (ay, az) = (oy * cp + z * sp, z * cp - oy * sp);
                    let (bx, bz) = (ox * ct - az * st, az * ct + ox * st);
                    let across = bx.atan2(bz) / std::f32::consts::TAU + 0.5;
                    let down = 0.5 - ay.clamp(-1.0, 1.0).asin() / std::f32::consts::PI;
                    let k = across * repeat;
                    let k = if mirror { let t = k * 0.5 - (k * 0.5).floor(); 1.0 - (t * 2.0 - 1.0).abs() } else { k.fract() };
                    let u = k * sw as f32 - 0.5;
                    let v = down * sh as f32 - 0.5;
                    let (xf, yf) = (u.floor(), v.clamp(0.0, (sh - 1) as f32));
                    let wrap = |x: f32| if mirror { x.clamp(0.0, (sw - 1) as f32) } else { x.rem_euclid(sw as f32) };
                    let a = sample(&px, sw, sh, wrap(xf), yf);
                    let b = sample(&px, sw, sh, wrap(xf + 1.0), yf);
                    let q = blend(a, b, u - xf);
                    (0..4).for_each(|i| sum[i] += q[i] * 0.25);
                }
                let (nx, ny) = (fx / radius, fy / radius);
                let nz = (1.0 - nx * nx - ny * ny).max(0.0).sqrt();
                let l = (nx * light[0] + ny * light[1] + nz * light[2]).max(0.0);
                let bright = 1.0 + (0.1 + l * 1.12 - 1.0) * shade;
                // the reflection of the lamp
                let half = [light[0], light[1], light[2] + 1.0];
                let long = (half[0] * half[0] + half[1] * half[1] + half[2] * half[2]).sqrt();
                let glint = ((nx * half[0] + ny * half[1] + nz * half[2]) / long).max(0.0).powi(60) * gloss * 0.8;
                let mut q = lit(sum, bright.max(0.0));
                q = blend(q, [255.0, 255.0, 255.0, 255.0], glint.min(1.0) * q[3] / 255.0);
                let rim = (1.0 - nz).powi(3) * air * 0.8 * (0.15 + l);
                q = over(air_color.map(|v| v * rim.min(1.0) * q[3] / 255.0), q);
                p = blend(p, over(q, p), cover);
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
