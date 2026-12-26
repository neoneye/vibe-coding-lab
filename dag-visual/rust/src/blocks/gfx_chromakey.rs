//! Green Screen: makes one colour transparent and removes the tint it left on the rest.
use super::tools::*;
use crate::ctx::*;

fn hue(r: f32, g: f32, b: f32) -> (f32, f32) {
    (b * 0.5 - r * 0.1687 - g * 0.3313, r * 0.5 - g * 0.4187 - b * 0.0813)
}

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let key = c.pixel(0);
    let limit = c.float(1) * 0.01 * 128.0;
    let soft = (c.float(2) * 0.01 * 128.0).max(0.5);
    let spill = c.float(3) * 0.01;
    let shrink = c.float(4).max(0.0);
    let show = c.item(5);
    let (kr, kg, kb) = (key.r as f32, key.g as f32, key.b as f32);
    let (ku, kv) = hue(kr, kg, kb);
    let long = ku.hypot(kv).max(1.0);
    let gray_key = ku.hypot(kv) < 12.0;
    // only the colour counts, not how bright it is, since a screen is never lit evenly
    let mut mask: Vec<[f32; 1]> = src
        .px
        .iter()
        .map(|p| {
            let (r, g, b) = (p.r as f32, p.g as f32, p.b as f32);
            let d = if gray_key {
                ((r - kr).powi(2) + (g - kg).powi(2) + (b - kb).powi(2)).sqrt() * 0.6
            } else {
                let (u, v) = hue(r, g, b);
                // along the direction of the key, then across it
                let (a, e) = ((u * ku + v * kv) / long, (v * ku - u * kv) / long);
                (long - a).max(0.0).hypot(e * 1.6)
            };
            [smooth(limit, limit + soft, d) * p.a as f32 / 255.0]
        })
        .collect();
    if shrink > 0.0 {
        soften(&mut mask, w, h, shrink);
        mask.iter_mut().for_each(|m| m[0] = smooth(0.35, 0.95, m[0]));
    }
    let behind = list.get(1).map(|b| (to_floats(&visible(b)), b.w, b.h));
    let mut out = Vec::with_capacity(src.px.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let (p, a) = (src.px[i], mask[i][0]);
            if show == 1 {
                out.push([a * 255.0, a * 255.0, a * 255.0, 255.0]);
                continue;
            }
            let mut q = [p.r as f32, p.g as f32, p.b as f32];
            if spill > 0.0 && !gray_key {
                let (u, v) = hue(q[0], q[1], q[2]);
                let much = ((u * ku + v * kv) / long).max(0.0) * spill;
                let (u, v) = (u - ku / long * much, v - kv / long * much);
                let l = light(p) * 255.0;
                let t = [l + 1.402 * v, l - 0.3441 * u - 0.7141 * v, l + 1.772 * u];
                q = std::array::from_fn(|k| t[k].clamp(0.0, 255.0));
            }
            let front = [q[0] * a, q[1] * a, q[2] * a, a * 255.0];
            out.push(match &behind {
                Some((b, bw, bh)) => over(front, sample(b, *bw, *bh, (x as f32 + 0.5) * *bw as f32 / w as f32 - 0.5, (y as f32 + 0.5) * *bh as f32 / h as f32 - 0.5)),
                None => front,
            });
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
