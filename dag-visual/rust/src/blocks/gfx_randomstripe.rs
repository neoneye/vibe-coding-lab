//! Random Stripe: stripes of random widths in up to five colours, as lines or woven into a plaid.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

/// Colours along a line, eight entries per pixel.
const FINE: f32 = 8.0;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let turn = deg2rad(c.float(2));
    let (lo, hi) = (c.float(3).max(0.5), c.float(4).max(0.5));
    let (lo, hi) = (lo.min(hi), lo.max(hi));
    let soft = c.float(5) * 0.01;
    let count = c.int(8).clamp(2, 5);
    let colors: Vec<Rgba> = (0..count).map(|i| color(c, 9 + i as usize)).collect();
    let in_turn = c.item(7) == 1;
    let long = (w as f32).hypot(h as f32) + 4.0;
    let n = (long * FINE) as usize + 1;
    let line = |seed: i32| {
        let mut rng = Rng::new(seed);
        let mut px: Vec<Rgba> = Vec::with_capacity(n);
        let mut now = 0;
        while px.len() < n {
            // Narrow stripes are more common than wide ones.
            let t = rng.unit();
            let width = lo * (hi / lo).powf(t);
            let q = colors[now as usize];
            now = if in_turn { (now + 1) % count } else { (now + 1 + rng.below(count - 1)) % count };
            px.extend(std::iter::repeat(q).take((width * FINE).max(1.0) as usize));
        }
        px.truncate(n);
        // At least one pixel wide, so that slanted edges are smooth.
        soften(&mut px, n as i32, 1, FINE * (0.5 + soft * lo.max(hi * 0.25)));
        px
    };
    let first = line(c.int(6));
    let second = if c.item(14) == 1 { Some(line(c.int(6) + 1000)) } else { None };
    let (s, k) = turn.sin_cos();
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for (x, p) in out.row_mut(y).iter_mut().enumerate() {
            let (dx, dy) = (x as f32 + 0.5 - w as f32 * 0.5, y as f32 + 0.5 - h as f32 * 0.5);
            let at = |v: f32| (((v + long * 0.5) * FINE) as usize).min(n - 1);
            let a = first[at(dx * k + dy * s)];
            *p = unpremultiply(match &second {
                None => a,
                // Threads go over and under in diagonal lines, as in twill.
                Some(b) => blend(a, b[at(dy * k - dx * s)], if (x as i32 + y).rem_euclid(4) < 2 { 0.32 } else { 0.68 }),
            });
        }
    }
    Ok(out.into())
}
