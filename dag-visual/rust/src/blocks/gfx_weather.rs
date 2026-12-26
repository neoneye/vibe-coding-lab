//! Rain and Snow: weather in front of a picture, with drops close by and far away.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let snow = c.item(0) == 1;
    let amount = c.float(1) * 0.01;
    let size = c.float(2) * 0.01;
    let wind = c.float(3) * 0.01;
    let blur = c.float(4) * 0.01;
    let mist = c.float(5) * 0.01;
    let time = c.float(6) * 0.01;
    let ink = color(c, 7);
    let seed = c.int(8);
    let mut out = to_floats(src);
    let k = w.max(h) as f32 / 900.0;
    if mist > 0.0 {
        // the distance disappears first, so the upper part of the picture gets more
        for y in 0..h {
            let t = mist * (0.75 - 0.5 * y as f32 / h as f32);
            for x in 0..w {
                let q = (t * (0.7 + 0.6 * noise(seed + 50, x as f32 * 0.006 / k, y as f32 * 0.012 / k))).clamp(0.0, 1.0);
                let p = &mut out[(y * w + x) as usize];
                *p = blend(*p, ink.map(|v| v * p[3] / 255.0), q * 0.9);
            }
        }
    }
    let (fw, fh) = (w as f32, h as f32);
    const DEPTHS: i32 = 7;
    for d in 0..DEPTHS {
        // from far away to close by: larger, fewer and faster
        let t = d as f32 / (DEPTHS - 1) as f32;
        let near = 0.3 + 2.4 * t * t;
        let count = (fw * fh / (k * k) * amount * if snow { 0.0011 } else { 0.0015 } / (near * near * 0.8 + 0.25)) as i32;
        let r = if snow { (0.9 + near * 1.5) * size * k } else { (0.35 + near * 0.32) * size * k };
        let long = near * (22.0 + 60.0 * blur) * k;
        let (dx, dy) = { let l = (1.0 + wind * wind).sqrt(); (wind / l, 1.0 / l) };
        let soft = if snow { r * (0.25 + (t - 0.45).abs() * 1.1) } else { 0.5 };
        let alpha = if snow { 0.92 - t * 0.35 } else { 0.16 + 0.16 * t };
        for i in 0..count {
            let u = |n: i32| unit(hash(seed + d * 31, i, n));
            let fall = time * (1.0 + (near * 3.0).floor());
            let own = 0.7 + 0.6 * u(3);
            let mut y = (u(1) + fall).fract() * (fh + long * 2.0) - long;
            let mut x = (u(0) + fall * wind * fh / fw).rem_euclid(1.0) * (fw + long * 2.0) - long;
            if snow {
                x += (time * 25.0 * own + u(4) * 6.28).sin() * 7.0 * near * k;
                y += (u(5) - 0.5) * 3.0;
                let q = r * own;
                let reach = q + soft + 1.0;
                for b in ((y - reach) as i32).max(0)..((y + reach) as i32 + 1).min(h) {
                    for a in ((x - reach) as i32).max(0)..((x + reach) as i32 + 1).min(w) {
                        // flakes are not quite round, and the wind draws them out
                        let (mut p, mut s) = (a as f32 + 0.5 - x, b as f32 + 0.5 - y);
                        let along = p * dx + s * dy;
                        let cut = 1.0 - 1.0 / (1.0 + blur * near * 0.5);
                        p -= along * dx * cut;
                        s -= along * dy * cut;
                        let l = p.hypot(s) * (1.0 + 0.12 * (s.atan2(p) * 3.0 + u(6) * 6.0).sin());
                        let on = smooth(q + soft * 0.5, q - soft - 0.5, l) * alpha;
                        if on > 0.0 {
                            let o = &mut out[(b * w + a) as usize];
                            *o = over(ink.map(|v| v * on), *o);
                        }
                    }
                }
            } else {
                // a drop is a streak, brightest at its lower end
                let l = long * own;
                let wide = r.max(0.5);
                let steps = (l * dy).ceil().max(1.0) as i32;
                for n in 0..steps {
                    let b = y as i32 + n;
                    if b < 0 || b >= h {
                        continue;
                    }
                    let f = n as f32 / steps as f32;
                    let cx = x + (b as f32 + 0.5 - y) * dx / dy;
                    let light = alpha * (0.25 + 0.75 * f) * r.min(0.5) * 2.0;
                    for a in ((cx - wide - 1.0) as i32).max(0)..((cx + wide + 1.0) as i32 + 1).min(w) {
                        let on = ((cx + wide).min(a as f32 + 1.0) - (cx - wide).max(a as f32)).clamp(0.0, 1.0) * light;
                        if on > 0.0 {
                            let o = &mut out[(b * w + a) as usize];
                            *o = over(ink.map(|v| v * on), *o);
                        }
                    }
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
