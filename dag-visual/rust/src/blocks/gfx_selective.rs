//! Selective Color: changes one range of hues, and can take the colour out of all others.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let target = c.float(0);
    let range = c.float(1).max(0.0);
    let soft = c.float(2).max(0.5);
    let hue = c.float(3);
    let vivid = c.float(4) * 0.01;
    let bright = c.float(5) * 0.01;
    let others = (c.float(6) * 0.01).clamp(0.0, 2.0);
    let show = c.item(7) == 1;
    let mut out = src.clone();
    for p in &mut out.px {
        let v = [p.r as f32 / 255.0, p.g as f32 / 255.0, p.b as f32 / 255.0];
        let (most, least) = (v[0].max(v[1]).max(v[2]), v[0].min(v[1]).min(v[2]));
        let span = most - least;
        let angle = if span <= 0.0 {
            0.0
        } else if most == v[0] {
            ((v[1] - v[2]) / span).rem_euclid(6.0) * 60.0
        } else if most == v[1] {
            (v[2] - v[0]) / span * 60.0 + 120.0
        } else {
            (v[0] - v[1]) / span * 60.0 + 240.0
        };
        let away = ((angle - target + 180.0).rem_euclid(360.0) - 180.0).abs();
        // gray has no hue, so it never belongs to the range
        let k = smooth(range * 0.5 + soft, range * 0.5, away) * smooth(0.03, 0.12, span);
        if show {
            let g = byte(k * 255.0);
            (p.r, p.g, p.b) = (g, g, g);
            continue;
        }
        let gray = light(*p);
        let mut q = v;
        if k > 0.0 && hue != 0.0 {
            // rotates around the gray axis at the same brightness
            let h = (angle + hue * k).rem_euclid(360.0) / 60.0;
            let x = (1.0 - ((h % 2.0) - 1.0).abs()) * span;
            let t = [[span, x, 0.0], [x, span, 0.0], [0.0, span, x], [0.0, x, span], [x, 0.0, span], [span, 0.0, x]][(h as usize).min(5)];
            let l = t[0] * 0.299 + t[1] * 0.587 + t[2] * 0.114;
            q = t.map(|v| v + gray - l);
        }
        let s = others + (vivid.max(-1.0) + 1.0 - others) * k;
        let level = gray * 2f32.powf(bright * k);
        let put = |v: f32| byte(((level + (v - gray) * s) * 255.0).clamp(0.0, 255.0));
        (p.r, p.g, p.b) = (put(q[0]), put(q[1]), put(q[2]));
    }
    Ok(out.into())
}
