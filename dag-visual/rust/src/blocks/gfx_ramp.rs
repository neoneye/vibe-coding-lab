//! Color Ramp: gives every brightness a colour from a row of up to six.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

const N: usize = 2048;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let read = c.item(0);
    let count = c.int(1).clamp(2, 6) as usize;
    let repeat = c.float(2) * 0.01;
    let shift = c.float(3) * 0.01;
    let mode = c.item(4);
    let mix = c.float(5) * 0.01;
    let colors: Vec<Rgba> = (0..count).map(|i| color(c, 6 + i)).collect();
    let ramp: Vec<Rgba> = (0..=N)
        .map(|i| {
            // There and back again, so that repeated colours never jump.
            let t = i as f32 / N as f32 * repeat + shift;
            let t = t - (t * 0.5).floor() * 2.0;
            let t = if t > 1.0 { 2.0 - t } else { t };
            if mode == 2 {
                return colors[((t * count as f32) as usize).min(count - 1)];
            }
            let t = t * (count - 1) as f32;
            let k = (t as usize).min(count - 2);
            let f = (t - k as f32).clamp(0.0, 1.0);
            blend(colors[k], colors[k + 1], if mode == 0 { f * f * (3.0 - 2.0 * f) } else { f })
        })
        .collect();
    let px = src
        .px
        .iter()
        .map(|p| {
            let v = match read {
                0 => light(*p),
                1 => p.r as f32 / 255.0,
                2 => p.g as f32 / 255.0,
                3 => p.b as f32 / 255.0,
                _ => p.a as f32 / 255.0,
            };
            let mut q = ramp[((v * N as f32 + 0.5) as usize).min(N)];
            if read != 4 {
                // What was see-through stays so.
                let a = p.a as f32 / 255.0;
                q = q.map(|v| v * a);
            }
            unpremultiply(if mix < 1.0 { blend(premultiply(*p), q, mix) } else { q })
        })
        .collect();
    Ok(Bitmap { w: src.w, h: src.h, px }.into())
}
