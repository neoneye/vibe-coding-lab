//! Page Curl: rolls up a corner of the picture and shows what lies below.
use super::tools::*;
use crate::ctx::*;
use std::f32::consts::PI;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let top = visible(list[0]);
    let (w, h) = (top.w, top.h);
    let page = to_floats(&top);
    let below = list.get(1).map(|b| visible(b));
    let below_px = below.as_ref().map(|b| to_floats(b));
    let turn = c.float(0).to_radians();
    let (dx, dy) = (turn.sin(), -turn.cos());
    let amount = c.float(1) * 0.01;
    let radius = (w.min(h) as f32 * c.float(2) * 0.005).max(1.0);
    let through = c.float(3) * 0.01;
    let shade = c.float(4) * 0.01;
    let (back, ground) = (color(c, 5), color(c, 6));
    // the fold wanders from the far corner inwards
    let reach = (w as f32 * dx).abs() * 0.5 + (h as f32 * dy).abs() * 0.5;
    let fold = reach - amount * reach * 2.0;
    let inside = |x: f32, y: f32| ((x + 0.5).min(w as f32 - 0.5 - x) + 0.5).clamp(0.0, 1.0) * ((y + 0.5).min(h as f32 - 0.5 - y) + 0.5).clamp(0.0, 1.0);
    let mut out = Vec::with_capacity(page.len());
    for y in 0..h {
        for x in 0..w {
            let (fx, fy) = (x as f32, y as f32);
            let t = (fx + 0.5 - w as f32 * 0.5) * dx + (fy + 0.5 - h as f32 * 0.5) * dy - fold;
            let mut p = match (&below, &below_px) {
                (Some(b), Some(px)) => over(sample(px, b.w, b.h, (fx + 0.5) * b.w as f32 / w as f32 - 0.5, (fy + 0.5) * b.h as f32 / h as f32 - 0.5), ground),
                _ => ground,
            };
            if amount <= 0.0 {
                out.push(page[(y * w + x) as usize]);
                continue;
            }
            // where on the paper a place lies that is `way` beyond the fold
            let at = |way: f32| (fx + dx * (way - t), fy + dy * (way - t));
            if t <= 0.0 {
                p = page[(y * w + x) as usize];
                // the roll throws a shadow on the flat part
                let (qx, qy) = at(PI * radius - t * 0.9);
                let near = (1.0 + t / (radius * 1.6)).clamp(0.0, 1.0);
                p = lit(p, 1.0 - 0.45 * shade * near * near * inside(qx, qy).min(1.0));
            } else {
                let dark = (1.0 - (t - radius) / (radius * 1.8)).clamp(0.0, 1.0);
                p = lit(p, 1.0 - 0.6 * shade * dark * dark);
                if t < radius {
                    // the front side, on its way up
                    let a = (t / radius).asin();
                    let (qx, qy) = at(a * radius);
                    let k = inside(qx, qy);
                    if k > 0.0 {
                        let q = lit(sample(&page, w, h, qx, qy), 1.0 - 0.55 * shade * a / (PI * 0.5));
                        p = blend(p, over(q, p), k);
                    }
                }
            }
            if t < radius + 0.5 {
                // the back side, over the roll and then flat
                let way = if t > 0.0 { (PI - (t / radius).min(1.0).asin()) * radius } else { PI * radius - t };
                let (qx, qy) = at(way);
                let k = inside(qx, qy) * (radius + 0.5 - t).clamp(0.0, 1.0);
                if k > 0.0 {
                    let q = sample(&page, w, h, qx, qy);
                    let mut b = over(blend(back, q, through * 0.6), [0.0; 4]);
                    if t > 0.0 {
                        let r = t / radius;
                        // light comes from above, so the roll is brightest near its top
                        b = lit(b, 1.0 + shade * (0.28 * (-(r - 0.25).powi(2) * 14.0).exp() - 0.65 * r.powi(3)));
                    } else {
                        b = lit(b, 1.0 - shade * 0.12 * (1.0 + t / (radius * 2.0)).clamp(0.0, 1.0));
                    }
                    b = b.map(|v| v * q[3] / 255.0);
                    p = blend(p, over(b, p), k);
                }
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
