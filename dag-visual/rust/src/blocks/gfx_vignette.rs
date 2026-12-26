//! Vignette: darkens the corners, or fades them into a colour.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let amount = (c.float(0) * 0.01).clamp(0.0, 1.0);
    let size = c.float(1) * 0.01;
    let soft = (c.float(2) * 0.01).max(0.01);
    let round = c.float(3) * 0.01;
    let (cx, cy) = (w as f32 * (0.5 + c.float(4) * 0.005), h as f32 * (0.5 + c.float(5) * 0.005));
    let shape = 2.0 + 6.0 * c.float(6) * 0.01;
    let tint = color(c, 7);
    let burn = c.item(8) == 1;
    let (a, b) = (w as f32 * 0.5, h as f32 * 0.5);
    let side = a.min(b);
    // from the shape of the picture to a circle
    let (rx, ry) = (a + (side - a) * round, b + (side - b) * round);
    let logs: Vec<f32> = (0..256).map(|i| (i.max(1) as f32 / 255.0).ln()).collect();
    let near = size * 1.4 - soft * 0.7;
    let mut out = Vec::with_capacity(src.px.len());
    for y in 0..h {
        for x in 0..w {
            let (dx, dy) = ((x as f32 + 0.5 - cx).abs() / rx, (y as f32 + 0.5 - cy).abs() / ry);
            let own = src.px[(y * w + x) as usize];
            // the distance is never more than this sum, so the middle needs no more work
            if dx + dy <= near {
                out.push(own);
                continue;
            }
            let d = if shape > 2.01 { (dx.powf(shape) + dy.powf(shape)).powf(1.0 / shape) } else { dx.hypot(dy) };
            let t = smooth(near, size * 1.4 + soft * 0.7, d) * amount;
            let p = premultiply(own);
            out.push(unpremultiply(if burn {
                // dark parts give way first, as when a print is exposed for longer
                let k = 1.0 + t * 2.5;
                let f = |v: u8| if v == 0 { 0.0 } else { (logs[v as usize] * k).exp() * p[3] };
                let q = [f(own.r), f(own.g), f(own.b), p[3]];
                blend(q, over(tint.map(|v| v * p[3] / 255.0), q), t * t * 0.85)
            } else {
                blend(p, tint, t)
            }));
        }
    }
    Ok(crate::buffer::Bitmap { w, h, px: out }.into())
}
