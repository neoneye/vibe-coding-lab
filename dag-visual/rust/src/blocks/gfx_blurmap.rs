//! Blur Map: a second picture says where to blur and how much.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (src, map) = (&*visible(inputs[0]), inputs[1]);
    let (w, h) = (src.w, src.h);
    let radius = c.float(0);
    let sharp = c.float(1) * 0.01;
    let depth = c.float(2) * 0.01;
    let guide: Vec<[f32; 1]> = map.px.iter().map(|p| [light(*p)]).collect();
    let (kx, ky) = (map.w as f32 / w as f32, map.h as f32 / h as f32);
    let most = sharp.max(1.0 - sharp);
    // A row of ever softer pictures; each pixel is mixed from the two that come closest.
    const SHARE: [f32; 6] = [0.0, 0.06, 0.15, 0.32, 0.6, 1.0];
    let stack: Vec<Vec<Rgba>> = SHARE
        .iter()
        .map(|s| {
            let mut px = to_floats(src);
            soften(&mut px, w, h, radius * s);
            px
        })
        .collect();
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for x in 0..w {
            let m = sample(&guide, map.w, map.h, (x as f32 + 0.5) * kx - 0.5, (y as f32 + 0.5) * ky - 0.5)[0];
            let t = (((m - sharp).abs() / most - depth) / (1.0 - depth).max(0.01)).clamp(0.0, 1.0);
            let k = SHARE.iter().rposition(|s| t >= *s).unwrap_or(0).min(SHARE.len() - 2);
            let f = (t - SHARE[k]) / (SHARE[k + 1] - SHARE[k]);
            let i = (y * w + x) as usize;
            out.px[i] = unpremultiply(blend(stack[k][i], stack[k + 1][i], f));
        }
    }
    Ok(out.into())
}
