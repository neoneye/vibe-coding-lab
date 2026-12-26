//! Blend In: puts a cut-out into a picture and shifts its colours, so that the seam can't be seen.
use super::tools::*;
use crate::ctx::*;

/// Fills the unknown places smoothly from the known ones (the last number says how well known a place is).
fn fill(px: &mut [[f32; 4]], w: usize, h: usize) {
    if w <= 1 || h <= 1 {
        return;
    }
    let (sw, sh) = (w.div_ceil(2), h.div_ceil(2));
    let mut small = vec![[0.0f32; 4]; sw * sh];
    for y in 0..h {
        for x in 0..w {
            let (p, q) = (px[y * w + x], &mut small[y / 2 * sw + x / 2]);
            for k in 0..3 {
                q[k] += p[k] * p[3];
            }
            q[3] += p[3];
        }
    }
    for q in &mut small {
        if q[3] > 0.0 {
            let k = 1.0 / q[3];
            *q = [q[0] * k, q[1] * k, q[2] * k, q[3].min(1.0)];
        }
    }
    let known: Vec<bool> = small.iter().map(|q| q[3] > 0.0).collect();
    if known.iter().any(|k| !k) {
        fill(&mut small, sw, sh);
    }
    let free: Vec<usize> = (0..w * h).filter(|i| px[*i][3] <= 0.0).collect();
    for &i in &free {
        let s = sample(&small, sw as i32, sh as i32, ((i % w) as f32 - 0.5) * 0.5, ((i / w) as f32 - 0.5) * 0.5);
        px[i] = [s[0], s[1], s[2], 0.0];
    }
    // evens out towards the true solution, where every place is the mean of its neighbours
    for _ in 0..6 {
        for &i in &free {
            let (x, y) = (i % w, i / w);
            let (a, b) = (px[if x > 0 { i - 1 } else { i }], px[if x + 1 < w { i + 1 } else { i }]);
            let (c, d) = (px[if y > 0 { i - w } else { i }], px[if y + 1 < h { i + w } else { i }]);
            for k in 0..3 {
                px[i][k] = (a[k] + b[k] + c[k] + d[k]) * 0.25;
            }
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(2, 2)?;
    let (top, base) = (&*visible(list[0]), &*visible(list[1]));
    let (w, h) = (base.w, base.h);
    let (ox, oy) = (c.float(0) * 0.01 * w as f32, c.float(1) * 0.01 * h as f32);
    let zoom = (c.float(2) * 0.01).max(0.01);
    let (s, k) = c.float(3).to_radians().sin_cos();
    let strength = c.float(4) * 0.01;
    let feather = c.float(5).max(0.0);
    let keep = c.item(6);
    let mut from = to_floats(top);
    if zoom < 0.7 {
        soften(&mut from, top.w, top.h, 0.35 / zoom);
    }
    let below = to_floats(base);
    let place = |x: i32, y: i32| {
        let (dx, dy) = (x as f32 + 0.5 - w as f32 * 0.5 - ox, y as f32 + 0.5 - h as f32 * 0.5 - oy);
        ((dx * k + dy * s) / zoom + top.w as f32 * 0.5 - 0.5, (dy * k - dx * s) / zoom + top.h as f32 * 0.5 - 0.5)
    };
    // the cut-out in its new place
    let mut front = vec![[0.0f32; 4]; below.len()];
    for y in 0..h {
        for x in 0..w {
            let (u, v) = place(x, y);
            let inside = ((u + 1.0).min(top.w as f32 - u).min(v + 1.0).min(top.h as f32 - v)).clamp(0.0, 1.0);
            if inside > 0.0 {
                front[(y * w + x) as usize] = sample(&from, top.w, top.h, u, v).map(|q| q * inside);
            }
        }
    }
    let (wu, hu) = (w as usize, h as usize);
    let solid = |p: &Rgba| p[3] > 250.0;
    if strength > 0.0 && front.iter().any(solid) {
        // at the rim the colours have to meet; the difference there is spread over the whole cut-out
        let mut d = vec![[0.0f32, 0.0, 0.0, 0.0]; below.len()];
        for y in 0..hu {
            for x in 0..wu {
                let i = y * wu + x;
                if !solid(&front[i]) {
                    continue;
                }
                // the edge of the picture is no rim: there is nothing to agree with
                let rim = (x > 0 && !solid(&front[i - 1])) || (x + 1 < wu && !solid(&front[i + 1])) || (y > 0 && !solid(&front[i - wu])) || (y + 1 < hu && !solid(&front[i + wu]));
                if rim {
                    let (a, b) = (front[i], below[i]);
                    d[i] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], 1.0];
                }
            }
        }
        // only the cut-out and a small frame around it have to be worked out
        let some: Vec<usize> = (0..d.len()).filter(|i| front[*i][3] > 0.0).collect();
        let (x0, x1) = (some.iter().map(|i| i % wu).min().unwrap_or(0), some.iter().map(|i| i % wu).max().unwrap_or(0));
        let (y0, y1) = (some[0] / wu, some[some.len() - 1] / wu);
        let (bw, bh) = (x1 - x0 + 1, y1 - y0 + 1);
        let mut part: Vec<[f32; 4]> = (0..bw * bh).map(|i| d[(y0 + i / bw) * wu + x0 + i % bw]).collect();
        if part.iter().any(|p| p[3] > 0.0) {
            fill(&mut part, bw, bh);
            for (i, q) in part.iter().enumerate() {
                let p = &mut front[(y0 + i / bw) * wu + x0 + i % bw];
                let a = p[3] / 255.0;
                for k in 0..3 {
                    p[k] = (p[k] + q[k] * strength * a).clamp(0.0, p[3]);
                }
            }
        }
    }
    if feather > 0.0 {
        let mut m: Vec<[f32; 1]> = front.iter().map(|p| [p[3] / 255.0]).collect();
        soften(&mut m, w, h, feather);
        for (p, m) in front.iter_mut().zip(&m) {
            let k = smooth(0.5, 1.0, m[0]);
            *p = p.map(|v| v * k);
        }
    }
    let out: Vec<Rgba> = front
        .iter()
        .zip(&below)
        .map(|(a, b)| {
            if keep == 1 && a[3] > 0.0 {
                // whichever has more contrast to white paper shows, so that writing keeps the wall it is on
                let q = over(*a, *b);
                return if tone(q) < tone(*b) { q } else { *b };
            }
            over(*a, *b)
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
