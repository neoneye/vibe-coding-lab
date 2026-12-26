//! Embroidery: areas of one colour, filled with shiny thread.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let thread = c.float(0).max(1.5);
    let long = c.float(1).max(4.0);
    let count = c.int(2).clamp(1, 32) as usize;
    let follow = c.item(3) == 1;
    let turn = c.float(4);
    let depth = c.float(5) * 0.01;
    let cloth = color(c, 6);
    let bare = c.item(7);
    let seed = c.int(8);
    let px = to_floats(src);
    let colors = main_colors(src, count);
    let soft = patches(&px, w, h, (thread * 1.3).max(2.0));
    let brightest = (0..colors.len()).max_by(|a, b| colors[*a].iter().sum::<f32>().total_cmp(&colors[*b].iter().sum())).unwrap_or(0);
    // 255 is bare cloth
    let area: Vec<u8> = soft
        .iter()
        .map(|p| {
            if p[3] < 127.0 {
                return 255;
            }
            let k = 255.0 / p[3];
            let i = closest(&colors, [p[0] * k, p[1] * k, p[2] * k]);
            if bare == 1 && i == brightest { 255 } else { i as u8 }
        })
        .collect();
    // how far it is to the edge of the area, for the padding below the thread
    let inside: Vec<bool> = (0..w * h)
        .map(|i| {
            let (x, y, i) = (i % w, i / w, i as usize);
            let v = area[i];
            v != 255 && (x == 0 || area[i - 1] == v) && (y == 0 || area[i - w as usize] == v)
        })
        .collect();
    let edge = if inside.iter().all(|v| *v) { vec![thread * 9.0; px.len()] } else { distance_inside(&inside, w, h) };
    let mut field: Vec<[f32; 1]> = edge.iter().map(|v| [v.min(thread * 14.0)]).collect();
    if follow {
        soften(&mut field, w, h, thread * 2.5);
    }
    let base = turn.to_radians();
    let mut out = Vec::with_capacity(px.len());
    let weave = |x: i32, y: i32| {
        let (u, v) = (x as f32 * 0.9, y as f32 * 0.9);
        let a = if ((u / 3.0) as i32 + (v / 3.0) as i32) & 1 == 0 { (u / 3.0).fract() } else { (v / 3.0).fract() };
        0.82 + 0.22 * (a * std::f32::consts::PI).sin()
    };
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let id = area[i];
            if id == 255 {
                // the thread next to it throws a small shadow
                let near = [(-2, -2), (-1, -3), (-3, -1)].iter().filter(|(a, b)| area[((y + b).max(0) * w + (x + a).max(0)) as usize] != 255).count() as f32;
                out.push(lit(cloth, weave(x, y) * (1.0 - near * 0.13 * depth)));
                continue;
            }
            // the direction of the stitches
            let angle = if follow {
                let f = |a: i32, b: i32| field[((y + b).clamp(0, h - 1) * w + (x + a).clamp(0, w - 1)) as usize][0];
                let (gx, gy) = (f(2, 0) - f(-2, 0), f(0, 2) - f(0, -2));
                // a few directions only, since a thread is straight
                if gx.hypot(gy) < 0.08 { base } else { ((gy.atan2(gx) / 0.3927).round() * 0.3927) + base }
            } else {
                base + id as f32 * 0.7 + (unit(hash(seed, id as i32, 3)) - 0.5) * 0.6
            };
            let (s, k) = angle.sin_cos();
            let (u, v) = (x as f32 * k + y as f32 * s, y as f32 * k - x as f32 * s);
            let v = v + (noise(seed + 1, x as f32 * 0.06, y as f32 * 0.06) - 0.5) * thread * 0.8;
            let line = (v / thread).floor();
            let q = v / thread - line - 0.5;
            // every line of stitches begins a little further on
            let t = u / long + line * 0.37 + unit(hash(seed + 2, line as i32, id as i32)) * 0.18;
            let f = t - t.floor();
            let end = (f.min(1.0 - f) * long / thread).min(1.0);
            let round = (1.0 - (q * 1.9).powi(2)).max(0.0).sqrt();
            // thread shines where it bends towards the light
            let shine = (s * 0.6 + k * 0.8).abs();
            let twist = ((u / thread * 1.6 + v * 0.8).sin() * 0.5 + 0.5) * 0.12;
            let mut l = 0.52 + 0.5 * round + shine * 0.22 * round * end + twist - 0.36 * (1.0 - end) + (unit(hash(seed + 3, line as i32, t.floor() as i32)) - 0.5) * 0.12;
            l -= 0.38 * (1.0 - (edge[i] / (thread * 1.2)).min(1.0));
            l = 1.0 + (l - 1.0) * depth;
            let p = colors[id as usize];
            out.push(lit([p[0], p[1], p[2], 255.0], l.max(0.0)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
