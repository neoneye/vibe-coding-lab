//! Waves: rings, rays and spirals made of one wave, averaged over each pixel so that hard edges stay clean.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

/// The area under the wave from 0 to t. One wave is one unit long; k is where it turns.
#[inline(always)]
fn area(wave: usize, t: f64, k: f64) -> f64 {
    let whole = t.floor();
    let t = t - whole;
    let (all, part) = match wave {
        1 => (0.5, if t < k { t * t / (2.0 * k) } else { k / 2.0 + (t - k) - (t - k) * (t - k) / (2.0 * (1.0 - k)) }),
        2 => (k / 2.0, if t < k { t * t / (2.0 * k) } else { k / 2.0 }),
        _ => (k, t.min(k)),
    };
    whole * all + part
}

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let (cx, cy) = (w as f64 * (0.5 + c.float(2) as f64 * 0.005), h as f64 * (0.5 + c.float(3) as f64 * 0.005));
    let wave = c.item(4);
    let reach = w.min(h) as f64 * 0.5;
    let rings = c.float(5) as f64 / reach;
    let arms = c.int(6) as f64 / std::f64::consts::TAU;
    let k = (c.float(7) as f64 * 0.01).clamp(0.01, 0.99);
    let phase = c.float(8) as f64 / 360.0;
    let (one, two) = (color(c, 9), color(c, 10));
    let ramp: Vec<Pixel> = (0..=1023).map(|i| unpremultiply(blend(one, two, i as f32 / 1023.0))).collect();
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        let dy = y as f64 + 0.5 - cy;
        for (x, p) in out.row_mut(y).iter_mut().enumerate() {
            let dx = x as f64 + 0.5 - cx;
            let r = dx.hypot(dy);
            let turn = if arms != 0.0 { (dy as f32).atan2(dx as f32) as f64 * arms } else { 0.0 };
            let t = r * rings + turn - phase;
            let v = if wave == 0 {
                let f = t - t.floor();
                let f = if f < k { f / k * 0.5 } else { 0.5 + (f - k) / (1.0 - k) * 0.5 };
                0.5 - 0.5 * (f as f32 * std::f32::consts::TAU).cos() as f64
            } else {
                // How many waves pass within one pixel.
                let g = rings.hypot(arms / r.max(0.5)).clamp(1e-6, 1.0);
                (area(wave, t + g * 0.5, k) - area(wave, t - g * 0.5, k)) / g
            };
            *p = ramp[((v * 1023.0 + 0.5) as usize).min(1023)];
        }
    }
    Ok(out.into())
}
