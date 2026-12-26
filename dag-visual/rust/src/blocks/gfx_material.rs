//! Material: the left input is a normal map, the right input is the material it looks up.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// Smooth lookup at (u, v); None when the four neighbours aren't all inside the image.
#[inline(always)]
pub(super) fn sample(map: &Bitmap, u: f32, v: f32) -> Option<[f32; 4]> {
    // also rejects NaN, and truncation equals floor from here on
    if !(u >= 0.0 && v >= 0.0) {
        return None;
    }
    let (u0, v0) = (u as i32, v as i32);
    if u0 >= map.w - 1 || v0 >= map.h - 1 {
        return None;
    }
    let (mu, mv) = (u - u0 as f32, v - v0 as f32);
    let w = map.w as usize;
    let i = v0 as usize * w + u0 as usize;
    let top = &map.px[i..i + 2];
    let bottom = &map.px[i + w..i + w + 2];
    let f = |p: Pixel| [p.r as f32, p.g as f32, p.b as f32, p.a as f32];
    let (a, b, c, d) = (f(top[0]), f(top[1]), f(bottom[0]), f(bottom[1]));
    let mut out = [0.0; 4];
    for k in 0..4 {
        let t = a[k] + (b[k] - a[k]) * mu;
        let s = c[k] + (d[k] - c[k]) * mu;
        out[k] = t + (s - t) * mv;
    }
    Some(out)
}

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (src, map) = (inputs[0], inputs[1]);
    let scale = c.float(0);
    let align_x = remap(c.float(1), -100.0, 100.0, -1.0, 1.0);
    let align_y = remap(c.float(2), -100.0, 100.0, -1.0, 1.0);
    let rotate = remap(c.float(3), -180.0, 180.0, -1.0, 1.0);
    let rads = (rotate as f64 * std::f64::consts::PI) as f32;
    let (cr, sr) = (rads.cos(), rads.sin());
    let mut cx = map.w as f32 / 2.0;
    let mut cy = map.h as f32 / 2.0;
    cx += cx * align_x;
    cy += cy * align_y;

    // the rotation terms per byte value (green steers x, blue steers y)
    let mut t = [[0.0f32; 4]; 256];
    for (i, e) in t.iter_mut().enumerate() {
        let d = i as f32 / 127.5 - 1.0;
        *e = [d * cr, d * sr, d * cr, d * sr];
    }

    let mut out = Bitmap::new(src.w, src.h);
    for (d, p) in out.px.iter_mut().zip(&src.px) {
        let (g, b) = (&t[p.g as usize], &t[p.b as usize]);
        let dx = (g[0] - b[1]) * scale;
        let dy = (g[1] + b[2]) * scale;
        if let Some(s) = sample(map, cx + dx, cy + dy) {
            *d = Pixel { r: s[0] as u8, g: s[1] as u8, b: s[2] as u8, a: s[3] as u8 };
        }
    }
    Ok(out.into())
}
