//! Crumpled Paper: prints the picture on paper that was crumpled, or folded like a letter.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let folded = c.item(2) == 1;
    let size = c.float(3).max(10.0);
    let (across, down) = (c.int(4).clamp(1, 12), c.int(5).clamp(1, 12));
    let depth = c.float(6) * 0.01;
    let worn = c.float(7) * 0.01;
    let paper = color(c, 8);
    let direction = c.float(9);
    let seed = c.int(10);
    let n = (w * h) as usize;
    let mut z = vec![0.0f32; n];
    // how close a place is to a crease, 0 to 1
    let mut crease = vec![0.0f32; n];
    if folded {
        let (pw, ph) = (w as f32 / across as f32, h as f32 / down as f32);
        for y in 0..h {
            for x in 0..w {
                let (fx, fy) = (x as f32 + 0.5, y as f32 + 0.5);
                let (i, j) = ((fx / pw) as i32, (fy / ph) as i32);
                let rough = layers(seed, fx * 0.03, fy * 0.03, 4096, 4096, 4, 0.6);
                let near = |v: f32, p: f32, n: i32| {
                    let k = (v / p).round();
                    if k < 0.5 || k > n as f32 - 0.5 { 1e6 } else { (v - k * p).abs() }
                };
                let (dx, dy) = (near(fx, pw, across), near(fy, ph, down));
                // every other panel leans the other way, and a crease is a sharp ridge
                let (u, v) = (fx / pw - i as f32, fy / ph - j as f32);
                let lean = |k: i32, t: f32| if k & 1 == 0 { t } else { 1.0 - t };
                let at = (y * w + x) as usize;
                z[at] = (lean(i, u) * pw * 0.12 * (across > 1) as i32 as f32 + lean(j, v) * ph * 0.12 * (down > 1) as i32 as f32 + rough * 1.6
                    - 2.2 * (-dx * 0.35).exp() - 2.2 * (-dy * 0.35).exp())
                    * depth;
                let d = dx.min(dy);
                let cross = (1.0 - dx.hypot(dy) / 14.0).max(0.0);
                crease[at] = ((-d * 0.55).exp() * (0.55 + rough * 0.6)).max(cross * cross * (0.9 + rough));
            }
        }
    } else {
        // pyramids of several sizes, some up and some down: their sides are the flat facets between creases
        for (k, (wide, share)) in [(1.0f32, 1.0f32), (0.45, 0.62), (0.2, 0.36)].iter().enumerate() {
            let cell = size * wide;
            let mut cells = Cells::new(seed + k as i32, 256, 256, 1.0);
            let bend = coarse(w, h, 4, |x, y| {
                let f = 2.0 / cell;
                [layers(seed + 40, x * f, y * f, 4096, 4096, 2, 0.5) * 0.12, layers(seed + 41, x * f, y * f, 4096, 4096, 2, 0.5) * 0.12]
            });
            for y in 0..h {
                for x in 0..w {
                    let [bx, by] = bend(x, y);
                    let q = cells.at(x as f32 / cell + 64.3 + bx, y as f32 / cell + 64.7 + by);
                    let up = if unit(mix32(q.id as u32 ^ 0x51f3)) < 0.5 { 1.0 } else { -1.0 };
                    let strong = 0.4 + 0.6 * unit(mix32(q.id as u32 ^ 0x77a1));
                    let i = (y * w + x) as usize;
                    z[i] += q.edge * cell * 0.42 * up * strong * share * depth;
                    let far = q.edge * cell * 0.6;
                    if far < 7.0 {
                        crease[i] = crease[i].max((-far).exp() * strong * share);
                    }
                }
            }
        }
    }
    let px = picture.as_ref().map(|p| to_floats(p));
    let bright = relief(&z, w, h, direction, false);
    let mut out = Vec::with_capacity(n);
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let mut p = match &px {
                Some(px) => {
                    let (a, b) = (z[(y * w + (x + 1).min(w - 1)) as usize] - z[(y * w + (x - 1).max(0)) as usize], z[((y + 1).min(h - 1) * w + x) as usize] - z[((y - 1).max(0) * w + x) as usize]);
                    sample(px, w, h, x as f32 + a * 1.5, y as f32 + b * 1.5)
                }
                None => paper,
            };
            // ink breaks off where the paper was folded
            let scratch = unit(hash(seed + 9, x, y)) * 0.35 + 0.8;
            p = blend(p, paper.map(|v| v * p[3] / 255.0), (crease[i] * worn * scratch * 0.8).clamp(0.0, 1.0));
            out.push(lit(p, bright[i]));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
