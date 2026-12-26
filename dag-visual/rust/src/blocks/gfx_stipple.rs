//! Stipple: a drawing made of dots that lie closer together in the dark.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let count = c.int(0).clamp(1, 60_000) as usize;
    let dot = c.float(1).max(0.1) * 0.5;
    let vary = c.float(2) * 0.01;
    let rounds = c.int(3).clamp(0, 60);
    let punch = 1.0 + c.float(4) * 0.02;
    let own = c.item(5) == 1;
    let (ink, paper) = (color(c, 6), color(c, 7));
    let mut r = Rng::new(c.int(8));
    let px = to_floats(src);
    // the dots are arranged on a smaller copy
    let scale = ((w as f32 * h as f32 / 160_000.0).sqrt()).max(1.0);
    let (gw, gh) = (((w as f32 / scale) as i32).max(1), ((h as f32 / scale) as i32).max(1));
    let (kx, ky) = (w as f32 / gw as f32, h as f32 / gh as f32);
    let mut smear = px.clone();
    soften(&mut smear, w, h, scale * 0.5);
    let dark: Vec<f32> = (0..gw * gh)
        .map(|i| {
            let p = sample(&smear, w, h, ((i % gw) as f32 + 0.5) * kx - 0.5, ((i / gw) as f32 + 0.5) * ky - 0.5);
            let v = 1.0 - (0.5 + (tone(p) - 0.5) * punch).clamp(0.0, 1.0);
            v * v * 0.9 + v * 0.1
        })
        .collect();
    let total: f64 = dark.iter().map(|v| *v as f64).sum();
    let mut dots: Vec<(f32, f32)> = Vec::new();
    if total > 1e-3 {
        // the same share of darkness for each dot, with a random start in each share
        let step = total / count as f64;
        let mut next = step * r.unit() as f64;
        let mut sum = 0.0f64;
        for y in 0..gh {
            for n in 0..gw {
                let x = if y & 1 == 0 { n } else { gw - 1 - n };
                sum += dark[(y * gw + x) as usize] as f64;
                while sum > next && dots.len() < count {
                    dots.push((x as f32 + r.unit(), y as f32 + r.unit()));
                    next += step;
                }
            }
        }
    }
    // every dot moves to the middle of what lies nearest to it, again and again
    let cell = ((gw * gh) as f32 / dots.len().max(1) as f32).sqrt().max(1.0);
    let (bw, bh) = ((gw as f32 / cell) as usize + 1, (gh as f32 / cell) as usize + 1);
    for _ in 0..if dots.len() > 1 { rounds } else { 0 } {
        let bin = |p: &(f32, f32)| ((p.1 / cell) as usize).min(bh - 1) * bw + ((p.0 / cell) as usize).min(bw - 1);
        let mut start = vec![0u32; bw * bh + 1];
        dots.iter().for_each(|p| start[bin(p) + 1] += 1);
        (0..bw * bh).for_each(|i| start[i + 1] += start[i]);
        let mut fill = start.clone();
        let mut order = vec![0u32; dots.len()];
        for (i, p) in dots.iter().enumerate() {
            let b = bin(p);
            order[fill[b] as usize] = i as u32;
            fill[b] += 1;
        }
        let mut sums = vec![[0.0f32; 3]; dots.len()];
        let mut last = 0usize;
        for y in 0..gh {
            for x in 0..gw {
                let k = dark[(y * gw + x) as usize] + 0.0015;
                let (px, py) = (x as f32 + 0.5, y as f32 + 0.5);
                let far = |i: usize| (dots[i].0 - px).powi(2) + (dots[i].1 - py).powi(2);
                // the neighbour's answer is a good first guess
                let (mut best, mut id) = (far(last), last);
                let reach = (best.sqrt() / cell).min(1e4);
                let (cx, cy) = (px / cell, py / cell);
                for by in (cy - reach).max(0.0) as usize..=((cy + reach) as usize).min(bh - 1) {
                    let row = by * bw;
                    let (a, b) = ((cx - reach).max(0.0) as usize, ((cx + reach) as usize).min(bw - 1));
                    for &i in &order[start[row + a] as usize..start[row + b + 1] as usize] {
                        let d = far(i as usize);
                        if d < best {
                            best = d;
                            id = i as usize;
                        }
                    }
                }
                last = id;
                let s = &mut sums[id];
                s[0] += px * k;
                s[1] += py * k;
                s[2] += k;
            }
        }
        for (p, s) in dots.iter_mut().zip(&sums) {
            if s[2] > 0.0 {
                *p = (s[0] / s[2], s[1] / s[2]);
            }
        }
    }
    let mut out = vec![paper; px.len()];
    for p in &dots {
        let (x, y) = (p.0 * kx, p.1 * ky);
        let q = sample(&smear, w, h, x - 0.5, y - 0.5);
        let radius = dot * (1.0 + vary * (1.0 - 2.0 * tone(q)));
        let pen = if own { over(q, paper) } else { ink };
        let r = radius + 1.0;
        for yy in ((y - r) as i32).max(0)..=((y + r) as i32).min(h - 1) {
            for xx in ((x - r) as i32).max(0)..=((x + r) as i32).min(w - 1) {
                let d = (xx as f32 + 0.5 - x).hypot(yy as f32 + 0.5 - y);
                let k = (radius + 0.5 - d).clamp(0.0, 1.0) * (radius * 2.0).min(1.0);
                if k > 0.0 {
                    let t = &mut out[(yy * w + xx) as usize];
                    *t = blend(*t, over(pen, *t), k);
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
