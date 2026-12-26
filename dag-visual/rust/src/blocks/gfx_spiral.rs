//! Spiral Drawing: a single line that gets thicker in the dark parts.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let pitch = c.float(0).max(2.0);
    let kind = c.item(1);
    let (thin, thick) = (c.float(2) * 0.01, c.float(3) * 0.01);
    let contrast = 1.0 + c.float(4) * 0.02;
    let (mx, my) = (w as f32 * (0.5 + c.float(5) * 0.005), h as f32 * (0.5 + c.float(6) * 0.005));
    let round = c.item(7) == 1;
    let own = c.item(8) == 1;
    let (ink, paper) = (color(c, 9), color(c, 10));
    let px = to_floats(src);
    let mut soft = px.clone();
    soften(&mut soft, w, h, pitch * 0.35);
    let light_ink = tone(ink) > tone(paper);
    let tau = std::f32::consts::TAU;
    let limit = w.min(h) as f32 * 0.5 - 1.0;
    let arms = [1.0f32, 0.0, 2.0, 5.0][kind.min(3)];
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (dx, dy) = (x as f32 + 0.5 - mx, y as f32 + 0.5 - my);
            let r = dx.hypot(dy);
            // which turn of the line is nearest, and where its middle lies
            let part = dy.atan2(dx) / tau * arms;
            let mid = ((r / pitch - part).round() + part).max(0.0) * pitch;
            let k = if r > 0.01 { mid / r } else { 1.0 };
            let (sx, sy) = (mx + dx * k, my + dy * k);
            let p = sample(&soft, w, h, sx - 0.5, sy - 0.5);
            let t = ((tone(p) - 0.5) * contrast + 0.5).clamp(0.0, 1.0);
            let t = if light_ink { t } else { 1.0 - t };
            let half = pitch * 0.5 * (thin + (thick - thin) * t);
            let mut on = (half - (r - mid).abs() + 0.5).clamp(0.0, 1.0) * (half * 2.0).min(1.0);
            if sx < 0.0 || sy < 0.0 || sx > w as f32 || sy > h as f32 {
                on = 0.0;
            }
            if round {
                on *= (limit - r + 0.5).clamp(0.0, 1.0);
            }
            out.push(blend(paper, if own { [p[0], p[1], p[2], 255.0] } else { ink }, on));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
