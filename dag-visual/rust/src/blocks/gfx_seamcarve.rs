//! Smart Resize: makes a picture narrower or wider by taking out, or adding, paths of pixels that matter least.
use super::tools::*;
use crate::ctx::*;

/// For each row of a small copy, where the pixels of the result come from. Also the paths, in the order they went.
fn carve(energy: &[f32], w: usize, h: usize, count: usize) -> (Vec<Vec<f32>>, Vec<u32>) {
    let mut e: Vec<Vec<f32>> = (0..h).map(|y| energy[y * w..(y + 1) * w].to_vec()).collect();
    let mut from: Vec<Vec<f32>> = (0..h).map(|_| (0..w).map(|x| x as f32).collect()).collect();
    let mut gone = vec![0u32; w * h];
    let mut cost = vec![0.0f32; w * h];
    for n in 0..count {
        let width = w - n;
        for y in 0..h {
            for x in 0..width {
                let above = if y == 0 {
                    0.0
                } else {
                    let r = &cost[(y - 1) * w..];
                    let mut m = r[x];
                    if x > 0 {
                        m = m.min(r[x - 1]);
                    }
                    if x + 1 < width {
                        m = m.min(r[x + 1]);
                    }
                    m
                };
                cost[y * w + x] = e[y][x] + above;
            }
        }
        let last = &cost[(h - 1) * w..(h - 1) * w + width];
        let mut x = (0..width).min_by(|a, b| last[*a].total_cmp(&last[*b])).unwrap_or(0);
        for y in (0..h).rev() {
            if y + 1 < h {
                let r = &cost[y * w..];
                let (a, b) = (x.saturating_sub(1), (x + 1).min(width - 1));
                x = (a..=b).min_by(|a, b| r[*a].total_cmp(&r[*b])).unwrap_or(x);
            }
            gone[y * w + from[y][x] as usize] = n as u32 + 1;
            // the place where a path went counts a little more, so the next one goes elsewhere
            let q = e[y][x] * 0.5 + 0.004;
            if x > 0 {
                e[y][x - 1] += q;
            }
            if x + 1 < width {
                e[y][x + 1] += q;
            }
            e[y].remove(x);
            from[y].remove(x);
        }
    }
    (from, gone)
}

/// Changes the width. `keep` says for each pixel how much it matters.
fn sideways(px: &[Rgba], keep: Option<&[f32]>, w: i32, h: i32, to: i32) -> (Vec<Rgba>, Vec<Rgba>) {
    // the paths are found in a smaller copy, where each stands for a path of several pixels
    let k = (w.max(h) as f32 / 420.0).max(1.0);
    let (sw, sh) = (((w as f32 / k) as i32).max(4), ((h as f32 / k) as i32).max(2));
    let (kx, ky) = (w as f32 / sw as f32, h as f32 / sh as f32);
    let mut soft = px.to_vec();
    soften(&mut soft, w, h, k * 0.6);
    let small: Vec<Rgba> = (0..sw * sh).map(|i| sample(&soft, w, h, ((i % sw) as f32 + 0.5) * kx - 0.5, ((i / sw) as f32 + 0.5) * ky - 0.5)).collect();
    let at = |x: i32, y: i32| small[(y.clamp(0, sh - 1) * sw + x.clamp(0, sw - 1)) as usize];
    let mut energy: Vec<[f32; 1]> = (0..sw * sh)
        .map(|i| {
            let (x, y) = (i % sw, i / sw);
            let (a, b, c, d) = (at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1));
            [(0..4).map(|k| (a[k] - b[k]).abs() + (c[k] - d[k]).abs()).sum::<f32>() / 765.0]
        })
        .collect();
    soften(&mut energy, sw, sh, 1.2);
    let mut energy: Vec<f32> = energy.iter().map(|v| v[0]).collect();
    if let Some(m) = keep {
        for (i, e) in energy.iter_mut().enumerate() {
            let (x, y) = ((((i as i32 % sw) as f32 + 0.5) * kx) as usize, (((i as i32 / sw) as f32 + 0.5) * ky) as usize);
            *e += m[y.min(h as usize - 1) * w as usize + x.min(w as usize - 1)] * 4.0;
        }
    }
    let want = ((to as f32 / kx).round() as i32).max(2);
    let count = (want - sw).unsigned_abs() as usize;
    let count = count.min(if want < sw { sw as usize - 2 } else { sw as usize * 3 / 5 });
    let (from, gone) = carve(&energy, sw as usize, sh as usize, count);
    let mut rows: Vec<Vec<f32>> = if want < sw {
        from
    } else {
        // the paths that would go first are the ones that are doubled
        (0..sh as usize)
            .map(|y| {
                let mut r = Vec::with_capacity(want as usize);
                for x in 0..sw as usize {
                    r.push(x as f32);
                    if gone[y * sw as usize + x] > 0 {
                        r.push(x as f32 + 0.5);
                    }
                }
                r
            })
            .collect()
    };
    let n = rows[0].len();
    // neighbouring rows agree a little better this way, which hides the steps
    for _ in 0..2 {
        let old = rows.clone();
        for y in 1..rows.len().saturating_sub(1) {
            for x in 0..n {
                rows[y][x] = old[y - 1][x] * 0.25 + old[y][x] * 0.5 + old[y + 1][x] * 0.25;
            }
        }
    }
    let mut out = Vec::with_capacity((to * h) as usize);
    for y in 0..h {
        let v = ((y as f32 + 0.5) / ky - 0.5).clamp(0.0, (sh - 1) as f32);
        let (j, f) = (v as usize, v.fract());
        let (a, b) = (&rows[j], &rows[(j + 1).min(sh as usize - 1)]);
        for x in 0..to {
            let u = ((x as f32 + 0.5) / to as f32 * n as f32 - 0.5).clamp(0.0, (n - 1) as f32);
            let (i, g) = (u as usize, u.fract());
            let i2 = (i + 1).min(n - 1);
            let (p, q) = (a[i] + (a[i2] - a[i]) * g, b[i] + (b[i2] - b[i]) * g);
            out.push(sample(px, w, h, (p + (q - p) * f + 0.5) * kx - 0.5, y as f32));
        }
    }
    let mut seams = px.to_vec();
    for y in 0..h {
        for x in 0..w {
            let g = gone[((y as f32 / ky) as i32).min(sh - 1) as usize * sw as usize + ((x as f32 / kx) as i32).min(sw - 1) as usize];
            if g > 0 {
                let i = (y * w + x) as usize;
                seams[i] = blend(seams[i], [255.0, 40.0, 60.0, 255.0], 0.75);
            }
        }
    }
    (out, seams)
}

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let part = |v: f32, n: i32| ((n as f32 * v * 0.01).round() as i32).clamp(2, MAX_SIZE);
    let (tw, th) = (part(c.float(0).clamp(20.0, 160.0), w), part(c.float(1).clamp(20.0, 160.0), h));
    let show = c.item(2) == 1;
    let px = to_floats(src);
    let guard: Option<Vec<f32>> = list.get(1).map(|m| (0..w * h).map(|i| light(m.at((i % w) * m.w / w, (i / w) * m.h / h))).collect());
    let turn = |v: &[Rgba], w: i32, h: i32| -> Vec<Rgba> { (0..w * h).map(|i| v[((i % h) * w + i / h) as usize]).collect() };
    let mut now = px;
    let mut width = w;
    if tw != w {
        let (a, b) = sideways(&now, guard.as_deref(), w, h, tw);
        if show {
            return Ok(to_bitmap(w, h, &b).into());
        }
        now = a;
        width = tw;
    }
    if th != h {
        let guard: Option<Vec<f32>> = guard.map(|g| (0..width * h).map(|i| g[((i % h) * w + (i / h) * w / width) as usize]).collect());
        let (a, b) = sideways(&turn(&now, width, h), guard.as_deref(), h, width, th);
        if show {
            return Ok(to_bitmap(width, h, &turn(&b, h, width)).into());
        }
        now = turn(&a, th, width);
        return Ok(to_bitmap(width, th, &now).into());
    }
    Ok(to_bitmap(width, h, &now).into())
}
