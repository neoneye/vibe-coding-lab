//! Snowflake: ice that grows on a grid of hexagons and takes its water from the air around it.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let size = c.int(0).clamp(16, MAX_SIZE);
    let damp = c.float(1) * 0.01;
    let supply = c.float(2) * 0.0001;
    let change = c.float(3) * 0.01;
    let grown = c.float(4) * 0.01;
    let detail = c.int(5).clamp(20, 220);
    let turn = c.float(6).to_radians();
    let depth = c.float(7) * 0.01;
    let (one, two, back) = (color(c, 8), color(c, 9), color(c, 10));
    let seed = c.int(11);
    // cells within `detail` steps of the middle, in slanted coordinates
    let m = detail + 2;
    let row = (2 * m + 1) as usize;
    let n = row * row;
    let at = |q: i32, r: i32| ((r + m) * row as i32 + q + m) as usize;
    let near = [1isize, -1, row as isize, -(row as isize), row as isize - 1, 1 - row as isize];
    // each row of cells: where it starts and how many there are
    let lines: Vec<(usize, usize)> = (-detail..=detail).map(|r| { let (a, b) = ((-detail).max(-detail - r), detail.min(detail - r)); (at(a, r), (b - a + 1) as usize) }).collect();
    let mut water = vec![damp; n];
    let mut next = water.clone();
    let mut ice = vec![false; n];
    // when each cell froze
    let mut when = vec![0.0f32; n];
    water[at(0, 0)] = 1.0;
    ice[at(0, 0)] = true;
    let mut r = Rng::new(seed);
    // the weather the flake falls through: a few spells of different dampness
    let spells: Vec<(f32, f32)> = (0..9).map(|_| ((r.unit() - 0.5) * 2.0, (r.unit() - 0.5) * 2.0)).collect();
    let goal = detail as f32 * grown * 0.94;
    let mut wide = 0.0f32;
    // 1 where water moves freely, 0 in the ice and right next to it
    let mut free = vec![1.0f32; n];
    let mut own = vec![0.0f32; n];
    let freeze = |i: usize, free: &mut [f32]| {
        free[i] = 0.0;
        near.iter().for_each(|d| free[(i as isize + d) as usize] = 0.0);
    };
    freeze(at(0, 0), &mut free);
    let mut last = 0;
    for step in 1..6000 {
        if wide >= goal {
            break;
        }
        last = step;
        let t = (wide / detail as f32 * 8.0).clamp(0.0, 7.999);
        let (a, b) = (spells[t as usize], spells[t as usize + 1]);
        let (sa, sb) = (a.0 + (b.0 - a.0) * t.fract(), a.1 + (b.1 - a.1) * t.fract());
        let gain = (supply * (1.0 + sa * change * 0.9)).max(0.0);
        let spread = 0.5 * (1.0 + sb * change * 0.45);
        // cells at the ice keep their water, the others exchange theirs
        for (o, (w, f)) in own.iter_mut().zip(water.iter().zip(&free)) {
            *o = w * f;
        }
        for &(from, count) in &lines {
            let part = |d: isize| &own[(from as isize + d) as usize..][..count];
            let (a, b, c, d, e, f, o) = (part(near[0]), part(near[1]), part(near[2]), part(near[3]), part(near[4]), part(near[5]), part(0));
            let (w, k, to) = (&water[from..][..count], &free[from..][..count], &mut next[from..][..count]);
            for i in 0..count {
                let around = (a[i] + b[i] + c[i] + d[i] + e[i] + f[i]) * (1.0 / 6.0);
                to[i] = o[i] + spread * (around - o[i]) + (1.0 - k[i]) * (w[i] + gain);
            }
        }
        std::mem::swap(&mut water, &mut next);
        for &(from, count) in &lines {
            if !water[from..from + count].iter().any(|w| *w >= 1.0) {
                continue;
            }
            for i in from..from + count {
                if water[i] >= 1.0 && !ice[i] {
                    ice[i] = true;
                    freeze(i, &mut free);
                    when[i] = step as f32;
                    let (r, q) = ((i / row) as i32 - m, (i % row) as i32 - m);
                    wide = wide.max((q as f32 + r as f32 * 0.5).hypot(r as f32 * 0.866));
                }
            }
        }
    }
    if wide < goal * 0.5 {
        c.warn("The air is too dry for this flake to grow. Raise Damp or Supply.");
    }
    // thick where a lot of water froze
    let height: Vec<f32> = (0..n).map(|i| if ice[i] { 0.55 + (water[i] - 1.0).clamp(0.0, 1.6) * 0.5 } else { 0.0 }).collect();
    let (s, k) = turn.sin_cos();
    let scale = (detail as f32 + 1.0) * 2.0 / size as f32 * 1.02;
    let read = |x: f32, y: f32| -> (f32, f32) {
        // between the three cells around this place
        let r = y / 0.866;
        let q = x - r * 0.5;
        let (qf, rf) = (q.floor(), r.floor());
        let (u, v) = (q - qf, r - rf);
        let (qi, ri) = (qf as i32, rf as i32);
        if qi.abs() >= m - 1 || ri.abs() >= m - 1 {
            return (0.0, 0.0);
        }
        let (a, b, c) = if u + v < 1.0 { ((qi, ri, 1.0 - u - v), (qi + 1, ri, u), (qi, ri + 1, v)) } else { ((qi + 1, ri + 1, u + v - 1.0), (qi, ri + 1, 1.0 - u), (qi + 1, ri, 1.0 - v)) };
        let mut z = 0.0;
        let mut t = 0.0;
        for (q, r, k) in [a, b, c] {
            z += height[at(q, r)] * k;
            t += when[at(q, r)] * k;
        }
        (z, t)
    };
    let mut out = Vec::with_capacity((size * size) as usize);
    let half = size as f32 * 0.5;
    let age = 1.0 / (last.max(1) as f32);
    for y in 0..size {
        for x in 0..size {
            let (px, py) = ((x as f32 + 0.5 - half) * scale, (y as f32 + 0.5 - half) * scale);
            let (u, v) = (px * k + py * s, py * k - px * s);
            let (z, t) = read(u, v);
            let on = ((z - 0.27) / (0.55 * scale).max(0.12) + 0.5).clamp(0.0, 1.0);
            if on <= 0.0 {
                out.push(back);
                continue;
            }
            // the light comes from the upper left, however the flake is turned
            let (ax, ay) = (0.7f32, 0.7f32);
            let (du, dv) = (ax * k + ay * s, ay * k - ax * s);
            let slope = read(u + du, v + dv).0 - read(u - du, v - dv).0;
            let l = 1.0 + (slope * 1.1 + (z - 0.8) * 0.35) * depth;
            let p = lit(blend(two, one, (t * age).clamp(0.0, 1.0)), l.max(0.0));
            out.push(over(p.map(|v| v * on), back));
        }
    }
    Ok(to_bitmap(size, size, &out).into())
}
