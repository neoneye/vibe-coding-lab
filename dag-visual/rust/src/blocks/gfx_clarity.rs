//! Local Contrast: strengthens or softens differences within a neighbourhood and leaves the overall brightness alone.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

/// Each pixel's brightness, and that of its surroundings. The surroundings end at strong outlines, which avoids halos.
pub fn surroundings(b: &Bitmap, radius: f32) -> (Vec<f32>, Vec<f32>) {
    let l: Vec<f32> = b.px.iter().map(|p| light(*p)).collect();
    let mut m: Vec<[f32; 2]> = l.iter().map(|v| [*v, v * v]).collect();
    soften(&mut m, b.w, b.h, radius);
    let mut ab: Vec<[f32; 2]> = m
        .iter()
        .map(|q| {
            let var = (q[1] - q[0] * q[0]).max(0.0);
            let a = var / (var + 0.012);
            [a, q[0] * (1.0 - a)]
        })
        .collect();
    soften(&mut ab, b.w, b.h, radius);
    let base = l.iter().zip(&ab).map(|(l, q)| l * q[0] + q[1]).collect();
    (l, base)
}
/// Gives a pixel another brightness and keeps its hue.
pub fn relight(p: Pixel, from: f32, to: f32, vivid: f32) -> Pixel {
    let to = to.clamp(0.0, 1.0);
    let k = if from > 0.002 { to / from } else { 1.0 };
    let gray = to * 255.0;
    let s = 1.0 + (k - 1.0).clamp(-0.6, 1.5) * vivid;
    let f = |v: u8| {
        let q = if from > 0.002 { v as f32 * k } else { v as f32 + gray };
        (gray + (q - gray) * s + 0.5).clamp(0.0, 255.0) as u8
    };
    Pixel { r: f(p.r), g: f(p.g), b: f(p.b), a: p.a }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let amount = c.float(0) * 0.01;
    let fine = c.float(2) * 0.01;
    let (l, base) = surroundings(src, c.float(1).max(1.0));
    let (_, near) = surroundings(src, 1.5);
    let mut out = src.clone();
    for (i, p) in out.px.iter_mut().enumerate() {
        let (d, e) = (l[i] - base[i], l[i] - near[i]);
        // least at the ends, where there is no room
        let room = 1.0 - (2.0 * l[i] - 1.0).powi(4);
        let add = d * amount * 1.5 * if amount > 0.0 { room } else { 0.6 } + e * fine * 3.0;
        *p = relight(*p, l[i], l[i] + add, 0.0);
    }
    Ok(out.into())
}
