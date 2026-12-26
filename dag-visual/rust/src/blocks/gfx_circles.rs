//! Circle Packing: circles of all sizes that touch but never overlap, in the colours of the picture.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let (small, large) = (c.float(0).max(1.0), c.float(1).max(1.0));
    let (small, large) = (small.min(large), small.max(large));
    let gap = c.float(2).max(0.0);
    let detail = c.float(3) * 0.01;
    let look = c.item(4);
    let back = color(c, 5);
    let vary = c.float(6) * 0.01;
    let seed = c.int(7);
    let px = to_floats(src);
    // circles stay small where the picture changes
    let mut soft: Vec<[f32; 3]> = px.iter().map(|p| [p[0], p[1], p[2]]).collect();
    soften(&mut soft, w, h, small.min(3.0));
    let mut busy: Vec<[f32; 1]> = (0..w * h)
        .map(|i| {
            let (x, y) = (i % w, i / w);
            let f = |x: i32, y: i32| soft[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize];
            let (a, b, c, d) = (f(x - 1, y), f(x + 1, y), f(x, y - 1), f(x, y + 1));
            [(0..3).map(|k| (a[k] - b[k]).abs() + (c[k] - d[k]).abs()).sum::<f32>()]
        })
        .collect();
    soften(&mut busy, w, h, large * 0.35);
    let empty = px.iter().any(|p| p[3] < 128.0);
    // for every pixel, how much room there is up to the circles placed so far
    let mut space = vec![f32::MAX; px.len()];
    let mut r = Rng::new(seed);
    let mut list: Vec<(f32, f32, f32)> = Vec::new();
    let area = (w * h) as f32;
    let mut size = large;
    while size >= small {
        // many tries for each size, going down in small steps
        let tries = (area / (size * size) * 5.0).min(400_000.0) as i32;
        for _ in 0..tries {
            let i = r.below(w * h) as usize;
            let (xi, yi) = (i as i32 % w, i as i32 / w);
            if space[i] < size || (empty && px[i][3] < 128.0) {
                continue;
            }
            let most = (small + (large - small) / (1.0 + busy[i][0] * detail * 0.55)).max(small);
            if size > most * 1.05 {
                continue;
            }
            let room = most.min(size * 1.25).min(space[i]).max(size);
            // later circles are never larger than this
            let reach = room + gap + size * 1.25;
            for j in ((yi as f32 - reach) as i32).max(0)..((yi as f32 + reach) as i32 + 2).min(h) {
                for i in ((xi as f32 - reach) as i32).max(0)..((xi as f32 + reach) as i32 + 2).min(w) {
                    let q = &mut space[(j * w + i) as usize];
                    *q = q.min((((i - xi) * (i - xi) + (j - yi) * (j - yi)) as f32).sqrt() - room - gap);
                }
            }
            list.push((xi as f32 + 0.5, yi as f32 + 0.5, room));
        }
        if size <= small {
            break;
        }
        size = (size * 0.86).max(small);
    }
    let mut out = vec![back; px.len()];
    for (n, (x, y, s)) in list.iter().enumerate() {
        let (x0, x1) = (((x - s - 1.0) as i32).max(0), ((x + s + 2.0) as i32).min(w));
        let (y0, y1) = (((y - s - 1.0) as i32).max(0), ((y + s + 2.0) as i32).min(h));
        let (mut sum, mut all) = ([0.0f32; 4], 0.0);
        let step = ((s / 6.0) as usize).max(1);
        for j in (y0..y1).step_by(step) {
            for i in (x0..x1).step_by(step) {
                if (i as f32 + 0.5 - x).powi(2) + (j as f32 + 0.5 - y).powi(2) <= s * s {
                    let p = px[(j * w + i) as usize];
                    (0..4).for_each(|k| sum[k] += p[k]);
                    all += 1.0;
                }
            }
        }
        let q = hash(seed, n as i32, 1);
        let base = if all > 0.0 { sum.map(|v| v / all) } else { px[((*y as i32).min(h - 1) * w + (*x as i32).min(w - 1)) as usize] };
        let base = lit(base, 1.0 + (unit(q) - 0.5) * vary * 0.8);
        for j in y0..y1 {
            for i in x0..x1 {
                let (dx, dy) = ((i as f32 + 0.5 - x) / s, (j as f32 + 0.5 - y) / s);
                let d = dx.hypot(dy);
                let mut on = (s * (1.0 - d) + 0.5).clamp(0.0, 1.0);
                if on <= 0.0 {
                    continue;
                }
                let p = match look {
                    1 => {
                        let z = (1.0 - d * d).max(0.0).sqrt();
                        let l = (-dx * 0.42 - dy * 0.58 + z * 0.70).max(0.0);
                        let spot = (-dx * 0.23 - dy * 0.33 + z * 0.91).max(0.0).powi(60) * 0.75;
                        blend(lit(base, 0.35 + l * 0.85), [base[3]; 4], spot)
                    }
                    2 => {
                        // rings of a target, in turn in the colour of the picture and of the ground
                        let k = (s / 5.0).round().clamp(1.0, 8.0) * 2.0 - 1.0;
                        let t = d * k;
                        let ring = (t.min(k - 0.001) as i32) & 1;
                        let e = ((t - t.round()).abs() * s / k + 0.5).clamp(0.0, 1.0);
                        let (a, b) = if ring == 0 { (base, back) } else { (back, base) };
                        if t.round() < 0.5 || t.round() > k - 0.5 { a } else { blend(b, a, e) }
                    }
                    3 => {
                        let wide = (s * 0.18).max(0.8);
                        on = on.min((wide - s * (1.0 - d) + 0.5).clamp(0.0, 1.0));
                        base
                    }
                    _ => base,
                };
                let o = &mut out[(j * w + i) as usize];
                *o = blend(*o, p, on);
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
