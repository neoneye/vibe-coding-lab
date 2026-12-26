//! Droplets: rain on a window. Every drop is a small lens that shows the view upside down.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let amount = c.float(0) * 0.01;
    let size = c.float(1).max(1.0);
    let vary = c.float(2) * 0.01;
    let trails = c.float(3) * 0.01;
    let mist = c.float(4).max(0.0);
    let fog = c.float(5) * 0.01;
    let shine = c.float(6) * 0.01;
    let mut r = Rng::new(c.int(7));
    let px = to_floats(src);
    let mut soft = px.clone();
    soften(&mut soft, w, h, mist);
    // drops keep clear of each other, which a coarse grid checks quickly
    let cell = size.max(4.0);
    let (gw, gh) = ((w as f32 / cell) as i32 + 1, (h as f32 / cell) as i32 + 1);
    let mut grid: Vec<Vec<(f32, f32, f32)>> = vec![Vec::new(); (gw * gh) as usize];
    let mut drops: Vec<(f32, f32, f32, bool)> = Vec::new();
    let largest = size * (1.0 + vary * 1.6);
    let mut free = |x: f32, y: f32, q: f32| {
        let reach = ((q + largest) / cell).ceil() as i32;
        let (cx, cy) = (((x / cell) as i32).clamp(0, gw - 1), ((y / cell) as i32).clamp(0, gh - 1));
        for j in (cy - reach).max(0)..=(cy + reach).min(gh - 1) {
            for i in (cx - reach).max(0)..=(cx + reach).min(gw - 1) {
                if grid[(j * gw + i) as usize].iter().any(|p| (p.0 - x).hypot(p.1 - y) < p.2 + q + 1.0) {
                    return false;
                }
            }
        }
        grid[(cy * gw + cx) as usize].push((x, y, q));
        true
    };
    let area = (w * h) as f32;
    // first the large ones, then the small ones between them
    for (share, low, high) in [(0.05f32, 1.0f32, 1.0 + vary * 1.6), (0.12, 0.45, 0.8), (0.3, 0.12, 0.35)] {
        let mean = size * (low + high) * 0.5;
        let tries = (area * share * amount * 1.6 / (mean * mean * 3.1)).min(60_000.0) as i32;
        for _ in 0..tries {
            let q = size * (low + (high - low) * r.unit() * r.unit());
            let (x, y) = (r.unit() * w as f32, r.unit() * h as f32);
            let runs = low >= 1.0 && r.unit() < trails * 0.6;
            if free(x, y, q) {
                drops.push((x, y, q, runs));
            }
        }
    }
    // a drop that ran down has wiped the glass behind it and left small drops
    let mut wiped = vec![[0.0f32; 1]; px.len()];
    let mut beads = Vec::new();
    for &(x, y, q, runs) in &drops {
        if !runs {
            continue;
        }
        let long = q * (6.0 + r.unit() * 22.0);
        let phase = r.unit() * 9.0;
        let mut t = 0.0;
        while t < long {
            let yy = y - t;
            let xx = x + slopes(77, phase, t / (q * 7.0), 4096, 4096) * q * 0.9 * (t / (q * 2.0)).min(1.0);
            let half = q * (0.62 - 0.3 * t / long);
            if yy >= 0.0 && yy < h as f32 {
                let row = yy as usize * w as usize;
                for i in ((xx - half - 1.0).max(0.0) as i32)..=((xx + half + 1.0) as i32).min(w - 1) {
                    let k = (half + 0.5 - (i as f32 + 0.5 - xx).abs()).clamp(0.0, 1.0);
                    let v = &mut wiped[row + i as usize][0];
                    *v = v.max(k);
                }
                if r.unit() < 0.35 / q && t > q * 1.6 {
                    beads.push((xx + (r.unit() - 0.5) * half, yy, q * (0.1 + 0.16 * r.unit()), false));
                }
            }
            t += 1.0;
        }
    }
    drops.extend(beads);
    let mut out: Vec<Rgba> = (0..px.len())
        .map(|i| {
            let hazy = blend(soft[i], [255.0 * soft[i][3] / 255.0; 4], fog * 0.35);
            blend(hazy, px[i], wiped[i][0] * 0.85)
        })
        .collect();
    for (n, &(x, y, q, runs)) in drops.iter().enumerate() {
        let n = n as i32;
        let bound = q * 1.35 + 1.0;
        for yy in ((y - bound) as i32).max(0)..=((y + bound) as i32).min(h - 1) {
            for xx in ((x - bound) as i32).max(0)..=((x + bound) as i32).min(w - 1) {
                let (dx, dy) = (xx as f32 + 0.5 - x, yy as f32 + 0.5 - y);
                // no drop is quite round, and a running one is narrower at the top
                let a = dy.atan2(dx);
                let odd = unit(hash(5, n, 1)) * 6.3;
                let lean = if runs { 1.0 - 0.28 * (-dy / q).max(0.0) } else { 1.0 };
                let edge = q * (1.0 + 0.09 * (a * 2.0 + odd).sin() + 0.06 * (a * 3.0 + odd * 1.7).sin()) * lean;
                let d = dx.hypot(dy);
                let cover = (edge + 0.5 - d).clamp(0.0, 1.0);
                if cover <= 0.0 {
                    continue;
                }
                let (u, v) = (dx / edge.max(0.5), dy / edge.max(0.5));
                let m = (u * u + v * v).min(1.0);
                // seen through the drop, the view is small and upside down
                let wide = q * 2.2 + w.min(h) as f32 * 0.09;
                let bend = 0.55 + 0.45 * m;
                let s = sample(&px, w, h, x - u * bend * wide, y - v * bend * wide * 0.8);
                let rim = m * m * m;
                let l = 1.0 + shine * (0.32 * v * m - 0.55 * rim * (0.6 - 0.5 * v));
                let mut p = lit(s, l.max(0.0));
                let glint = smooth(0.26, 0.1, (u + 0.34).hypot((v + 0.42) * 1.25)) * shine * if q > 2.5 { 0.85 } else { 0.4 };
                p = blend(p, [255.0 * p[3] / 255.0, p[3], p[3], p[3]], glint.min(1.0));
                let o = &mut out[(yy * w + xx) as usize];
                *o = blend(*o, p, cover);
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
