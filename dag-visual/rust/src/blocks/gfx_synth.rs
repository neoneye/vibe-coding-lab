//! Synth: makes more of a texture. Pieces of the input are laid over each other where they fit best and cut along
//! the line where the difference is smallest (image quilting, Efros and Freeman 2001). The result tiles.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

/// For every line across a strip, where to cut so that the cut is as invisible as possible.
fn seam(len: usize, wide: usize, cost: impl Fn(usize, usize) -> f32) -> Vec<usize> {
    let mut sum = vec![0.0f32; len * wide];
    for i in 0..len {
        for j in 0..wide {
            let before = if i == 0 { 0.0 } else { (j.max(1) - 1..=(j + 1).min(wide - 1)).map(|k| sum[(i - 1) * wide + k]).fold(f32::MAX, f32::min) };
            sum[i * wide + j] = cost(i, j) + before;
        }
    }
    let mut cut = vec![0; len];
    let (mut from, mut to) = (0, wide - 1);
    for i in (0..len).rev() {
        let best = (from..=to).min_by(|a, b| sum[i * wide + a].total_cmp(&sum[i * wide + b])).unwrap_or(from);
        cut[i] = best;
        from = best.max(1) - 1;
        to = (best + 1).min(wide - 1);
    }
    cut
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = size(c);
    let tries = c.int(3).clamp(1, 2000);
    let mut rng = Rng::new(c.int(4));
    let side = c.int(2).min(src.w).min(src.h).min(w / 2).min(h / 2);
    if side < 4 {
        return Err(format!("{} needs an input and a size of at least 8 pixels.", c.label));
    }
    let lap = (side / 4).max(2);
    let step = side - lap;
    let (nx, ny) = ((w + step - 1) / step, (h + step - 1) / step);
    let mut out = Bitmap::new(w, h);
    let mut filled = vec![false; out.px.len()];
    let differ = |a: Pixel, b: Pixel| {
        let d = |a: u8, b: u8| (a as i32 - b as i32).pow(2);
        (d(a.r, b.r) + d(a.g, b.g) + d(a.b, b.b) + d(a.a, b.a)) as f32
    };
    let s = side as usize;
    for iy in 0..ny {
        for ix in 0..nx {
            let (x0, y0) = (ix * w / nx, iy * h / ny);
            // How far this piece lies over the ones to the left, right, top and bottom.
            let left = if ix > 0 { (ix - 1) * w / nx + side - x0 } else { 0 } as usize;
            let right = if ix == nx - 1 { x0 + side - w } else { 0 } as usize;
            let top = if iy > 0 { (iy - 1) * h / ny + side - y0 } else { 0 } as usize;
            let bottom = if iy == ny - 1 { y0 + side - h } else { 0 } as usize;
            let place: Vec<usize> = (0..side * side).map(|i| (((y0 + i / side) % h) * w + (x0 + i % side) % w) as usize).collect();
            // Compare on every other pixel of what is there already.
            let known: Vec<(usize, Pixel)> = place.iter().enumerate().filter(|(i, p)| filled[**p] && (i % s + i / s) % 2 == 0).map(|(i, p)| (i, out.px[*p])).collect();
            let mut best = (f32::MAX, 0usize);
            for _ in 0..if known.is_empty() { 1 } else { tries } {
                let from = (rng.below(src.h - side + 1) * src.w + rng.below(src.w - side + 1)) as usize;
                let mut sum = 0.0;
                for part in known.chunks(64) {
                    sum += part.iter().map(|(i, p)| differ(*p, src.px[from + i / s * src.w as usize + i % s])).sum::<f32>();
                    if sum >= best.0 {
                        break;
                    }
                }
                if sum < best.0 {
                    best = (sum, from);
                }
            }
            let new = |x: usize, y: usize| src.px[best.1 + y * src.w as usize + x];
            let cost = |x: usize, y: usize| differ(new(x, y), out.px[place[y * s + x]]);
            let cut = |n: usize, f: &dyn Fn(usize, usize) -> f32| if n > 0 { seam(s, n, f) } else { vec![0; s] };
            let l = cut(left, &|y, j| cost(j, y));
            let r = cut(right, &|y, j| cost(s - 1 - j, y));
            let t = cut(top, &|x, j| cost(x, j));
            let b = cut(bottom, &|x, j| cost(x, s - 1 - j));
            for y in 0..s {
                for x in 0..s {
                    let p = place[y * s + x];
                    if !filled[p] || (x >= l[y] && s - 1 - x >= r[y] && y >= t[x] && s - 1 - y >= b[x]) {
                        out.px[p] = new(x, y);
                        filled[p] = true;
                    }
                }
            }
        }
    }
    Ok(out.into())
}
