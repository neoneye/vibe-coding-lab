//! Glass Shape: a drop or a pane of clear glass in the shape of the first picture, lying on the second.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(2, 2)?;
    let (src, below) = (&*visible(list[0]), &*visible(list[1]));
    let (w, h) = (src.w, src.h);
    let bright = c.item(0) == 1;
    let width = c.float(1).max(1.0);
    let bend = c.float(2) * 0.01;
    let rainbow = c.float(3) * 0.01;
    let frost = c.float(4).max(0.0);
    let shine = c.float(5) * 0.01;
    let shadow = c.float(6) * 0.01;
    let tint = c.pixel(7);
    let strength = c.float(8) * 0.01;
    let mask = shape_of(src, bright);
    let z = dome(&mask, w, h, width, 1.0);
    // what lies below, in the size of the shape
    let mut under = to_floats(below);
    if (below.w, below.h) != (w, h) {
        let (kx, ky) = (below.w as f32 / w as f32, below.h as f32 / h as f32);
        if kx > 1.5 || ky > 1.5 {
            soften(&mut under, below.w, below.h, kx.max(ky) * 0.4);
        }
        under = (0..w * h).map(|i| sample(&under, below.w, below.h, ((i % w) as f32 + 0.5) * kx - 0.5, ((i / w) as f32 + 0.5) * ky - 0.5)).collect();
    }
    let mut dull = Vec::new();
    if frost > 0.0 {
        dull = under.clone();
        soften(&mut dull, w, h, frost);
    }
    let seen = if frost > 0.0 { &dull } else { &under };
    let mut dark: Vec<[f32; 1]> = mask.iter().map(|m| [*m]).collect();
    soften(&mut dark, w, h, width * 0.45 + 2.0);
    let glass = [tint.r, tint.g, tint.b].map(|v| v as f32 / 255.0);
    let at = |x: i32, y: i32| z[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize];
    let push = width * 1.1 * bend;
    let mut out = Vec::with_capacity(under.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let m = mask[i];
            let mut p = under[i];
            if m < 1.0 && shadow > 0.0 {
                let s = sample(&dark, w, h, x as f32 - width * 0.25, y as f32 - width * 0.5)[0] * shadow * 0.7;
                p = [p[0] * (1.0 - s), p[1] * (1.0 - s), p[2] * (1.0 - s), p[3]];
            }
            if m > 0.0 {
                let (gx, gy) = ((at(x + 1, y) - at(x - 1, y)) * 0.5, (at(x, y + 1) - at(x, y - 1)) * 0.5);
                let l = (1.0 + gx * gx + gy * gy).sqrt();
                let (nx, ny, nz) = (-gx / l, -gy / l, 1.0 / l);
                // light is bent towards the thick part of the glass
                let (dx, dy) = (-nx * push, -ny * push);
                let read = |k: f32| sample(seen, w, h, x as f32 + dx * k, y as f32 + dy * k);
                let mut q = read(1.0);
                if rainbow > 0.0 {
                    q[0] = read(1.0 - rainbow * 0.35)[0];
                    q[2] = read(1.0 + rainbow * 0.35)[2];
                }
                for k in 0..3 {
                    q[k] *= 1.0 + (glass[k] - 1.0) * strength;
                }
                // the rim mirrors the sky above and lets light gather below
                let rim = (1.0 - nz).powi(2);
                let up = (-ny * 0.8 - nx * 0.45).max(0.0);
                let down = (ny * 0.8 + nx * 0.45).max(0.0);
                let spot = (-nx * 0.38 - ny * 0.55 + nz * 0.74).max(0.0).powi(90);
                let add = ((up * rim * 1.5 + spot * 0.9 + down.powi(3) * 0.35) * shine).min(1.0);
                q = blend(q, [255.0; 4], add);
                let loss = 1.0 - rim * 0.25 * shine;
                q = [q[0] * loss, q[1] * loss, q[2] * loss, q[3]];
                p = blend(p, q, m);
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
