//! Magic Wand: selects the area around a point that has the same colour.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let at = |v: f32, n: i32| ((n as f32 * (0.5 + v * 0.005)) as i32).clamp(0, n - 1);
    let (sx, sy) = (at(c.float(0), w), at(c.float(1), h));
    let limit = c.float(2) * 0.01 * 441.0;
    let connected = c.item(3) == 0;
    let feather = c.float(4).max(0.0);
    let grow = c.float(5);
    let make = c.item(6);
    let tint = color(c, 7);
    let px = to_floats(src);
    // a small area around the point stands for its colour, so one noisy pixel doesn't matter
    let mut near = [0.0f32; 4];
    let mut n = 0.0;
    for y in (sy - 1).max(0)..=(sy + 1).min(h - 1) {
        for x in (sx - 1).max(0)..=(sx + 1).min(w - 1) {
            let p = px[(y * w + x) as usize];
            (0..4).for_each(|k| near[k] += p[k]);
            n += 1.0;
        }
    }
    let near = near.map(|v| v / n);
    let same: Vec<bool> = px.iter().map(|p| (0..4).map(|k| (p[k] - near[k]).powi(2)).sum::<f32>().sqrt() <= limit).collect();
    let inside = if connected {
        let mut seen = vec![false; px.len()];
        let mut todo = vec![(sx, sy)];
        while let Some((x, y)) = todo.pop() {
            let i = (y * w + x) as usize;
            if seen[i] || !same[i] {
                continue;
            }
            // the whole run to both sides at once
            let row = (y * w) as usize;
            let (mut a, mut b) = (x, x);
            while a > 0 && same[row + a as usize - 1] {
                a -= 1;
            }
            while b + 1 < w && same[row + b as usize + 1] {
                b += 1;
            }
            for x in a..=b {
                seen[row + x as usize] = true;
            }
            for y in [y - 1, y + 1] {
                if y < 0 || y >= h {
                    continue;
                }
                let row = (y * w) as usize;
                let mut open = false;
                for x in a..=b {
                    let i = row + x as usize;
                    let go = same[i] && !seen[i];
                    if go && !open {
                        todo.push((x, y));
                    }
                    open = go;
                }
            }
        }
        seen
    } else {
        same
    };
    let mut mask: Vec<[f32; 1]> = if grow.abs() >= 0.5 {
        let grown = if grow > 0.0 { distance_inside(&inside.iter().map(|v| !v).collect::<Vec<_>>(), w, h) } else { distance_inside(&inside, w, h) };
        grown.iter().map(|d| [if grow > 0.0 { (grow + 1.0 - d).clamp(0.0, 1.0) } else { (d + grow).clamp(0.0, 1.0) }]).collect()
    } else {
        inside.iter().map(|v| [*v as i32 as f32]).collect()
    };
    soften(&mut mask, w, h, feather);
    let out: Vec<Rgba> = px
        .iter()
        .zip(&mask)
        .map(|(p, m)| match make {
            0 => p.map(|v| v * (1.0 - m[0])),
            1 => p.map(|v| v * m[0]),
            2 => {
                // the new colour takes over the light and shade of the old one
                let l = (tone(*p) / tone(near).max(0.1)).min(1.6);
                blend(*p, lit(tint, l), m[0] * tint[3] / 255.0)
            }
            _ => [m[0] * 255.0, m[0] * 255.0, m[0] * 255.0, 255.0],
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
