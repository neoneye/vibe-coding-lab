//! Watercolor: thin washes on rough paper, darker where they dried at the edge.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let wash = c.float(0).max(0.5);
    let steps = c.float(1).max(2.0);
    let edge = c.float(2) * 0.01;
    let wobble = c.float(3) * 0.01;
    let grain = c.float(4) * 0.01;
    let thin = c.float(5) * 0.01;
    let margin = c.float(6) * 0.01;
    let paper = color(c, 7);
    let seed = c.int(8);
    let px = to_floats(src);
    // the hand isn't exact, and water carries the colour a little further
    let k = 1.0 / (wash * 7.0 + 12.0);
    let bend = coarse(w, h, 3, |x, y| {
        let s = wobble * (wash * 0.9 + 3.0);
        [layers(seed, x * k, y * k, 4096, 4096, 3, 0.6) * s, layers(seed + 9, x * k, y * k, 4096, 4096, 3, 0.6) * s]
    });
    let mut moved = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let [dx, dy] = bend(x, y);
            moved.push(sample(&px, w, h, x as f32 + dx, y as f32 + dy));
        }
    }
    let flat = patches(&moved, w, h, wash);
    // few steps of brightness give washes with a clear border
    let mut density: Vec<[f32; 1]> = flat
        .iter()
        .map(|p| {
            let v = (1.0 - tone(*p)) * steps;
            let f = v - v.floor();
            [(v.floor() + smooth(0.35, 0.65, f)) / steps]
        })
        .collect();
    let sharp = density.clone();
    soften(&mut density, w, h, 2.0 + wash * 0.35);
    let blot = coarse(w, h, 3, |x, y| [layers(seed + 20, x * k * 0.45, y * k * 0.45, 4096, 4096, 4, 0.6)]);
    let mut z = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            z.push(layers(seed + 30, x as f32 * 0.21, y as f32 * 0.21, 4096, 4096, 3, 0.7));
        }
    }
    let bright = relief(&z, w, h, 315.0, false);
    let mut out = Vec::with_capacity(px.len());
    let side = w.min(h) as f32;
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let p = flat[i];
            let own = sharp[i][0];
            // pigment moves to the border of a wash while it dries
            let rim = ((own - density[i][0]).max(0.0) * 3.2 * edge).min(0.8);
            let settle = 1.0 + grain * (0.55 * -z[i] * (0.4 + own) + (blot(x, y)[0]) * 0.35);
            let amount = ((1.0 - thin * 0.45) * settle * (1.0 + rim * 1.4) * (0.62 + own * 0.55)).max(0.0);
            // the wash takes light away, like a filter
            let white = 255.0 - p[3];
            let mut q = paper;
            for j in 0..3 {
                let base = ((p[j] + white) / 255.0).clamp(0.02, 1.0);
                q[j] = paper[j] * base.powf(amount);
            }
            if margin > 0.0 {
                let d = (x.min(w - 1 - x).min(y).min(h - 1 - y)) as f32 / side;
                let rough = layers(seed + 40, x as f32 * k * 0.8, y as f32 * k * 0.8, 4096, 4096, 4, 0.65) * 0.03;
                q = blend(paper, q, smooth(margin * 0.25 - 0.004, margin * 0.25 + 0.004, d + rough));
            }
            out.push(lit(q, 1.0 + (bright[i] - 1.0) * grain * 0.35));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
