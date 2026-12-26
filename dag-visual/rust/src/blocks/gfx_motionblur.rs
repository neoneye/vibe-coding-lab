//! Motion Blur: smears along one direction, to both sides or as a trail.
use super::tools::*;
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let turn = deg2rad(c.float(0));
    let length = c.float(1);
    let (dx, dy) = (turn.cos(), turn.sin());
    let side = c.item(2);
    let fade = c.float(3) * 0.01 * 4.0;
    let boost = c.float(4) * 0.01;
    if length < 0.5 && boost == 1.0 {
        return Ok(src.clone().into());
    }
    let mut px = to_floats(src);
    // Every round takes four samples, four times as far apart as the round before.
    let mut rounds = 1;
    while 4f32.powi(rounds) < length {
        rounds += 1;
    }
    let step = length / 4f32.powi(rounds);
    // The first round is centred, so that "both sides" doesn't move the picture.
    let whole = step * (4f32.powi(rounds) - 1.0);
    let begin = if side == 0 { -whole * 0.5 } else { 0.0 };
    let sign = if side == 2 { 1.0 } else { -1.0 };
    for r in 0..rounds {
        let gap = step * 4f32.powi(r);
        let offset = if r == 0 { begin } else { 0.0 };
        let weight: [f32; 4] = std::array::from_fn(|i| if side == 0 { 1.0 } else { (-fade * gap * i as f32 / length.max(0.5)).exp() });
        let total = 1.0 / weight.iter().sum::<f32>();
        let mut next = Vec::with_capacity(px.len());
        for y in 0..h {
            for x in 0..w {
                let mut sum = [0.0f32; 4];
                for (i, k) in weight.iter().enumerate() {
                    let t = (offset + gap * i as f32) * sign;
                    let q = sample(&px, w, h, x as f32 + dx * t, y as f32 + dy * t);
                    for j in 0..4 {
                        sum[j] += q[j] * k;
                    }
                }
                next.push(sum.map(|v| v * total));
            }
        }
        px = next;
    }
    if boost != 1.0 {
        for q in &mut px {
            q[3] = (q[3] * boost.max(1.0)).min(255.0);
            for i in 0..3 {
                q[i] = (q[i] * boost).min(q[3]);
            }
        }
    }
    Ok(to_bitmap(w, h, &px).into())
}
