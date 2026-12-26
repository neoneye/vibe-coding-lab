//! Wood: boards cut lengthwise from a trunk, so that its rings become grain, with knots where branches were.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let boards = c.int(2).clamp(1, 40);
    let lying = c.item(3) == 1;
    let rings = c.float(4).max(1.0) * 0.22;
    let wobble = c.float(5) * 0.01;
    let knots = c.float(6) * 0.01;
    let fibre = c.float(7) * 0.01;
    let gloss = c.float(8) * 0.01;
    let (pale, dark) = (color(c, 9), color(c, 10));
    let seed = c.int(11);
    let (across, along) = if lying { (h, w) } else { (w, h) };
    let board = across as f32 / boards as f32;
    // all lengths below are in units of 160 pixels
    let k = 1.0 / 160.0;
    struct Board {
        middle: f32,
        depth: f32,
        slope: f32,
        shift: f32,
        tone: f32,
        knots: Vec<(f32, f32, f32)>,
    }
    let list: Vec<Board> = (0..boards)
        .map(|b| {
            let mut r = Rng::new(seed.wrapping_mul(131).wrapping_add(b));
            let mut spots = Vec::new();
            let tries = (along as f32 * k * board * k * knots * 0.9 + r.unit()) as i32;
            for _ in 0..tries.min(60) {
                spots.push((r.unit() * board * k, r.unit() * along as f32 * k, 0.035 + 0.075 * r.unit() * r.unit()));
            }
            Board { middle: (r.unit() * 1.4 - 0.2) * board * k, depth: 0.15 + r.unit() * 0.7, slope: (r.unit() - 0.5) * 0.12, shift: r.unit() * 90.0, tone: r.unit(), knots: spots }
        })
        .collect();
    let mut out = vec![[0.0f32; 4]; (w * h) as usize];
    for a in 0..across {
        let id = ((a as f32 + 0.5) / board) as usize;
        let b = &list[id.min(list.len() - 1)];
        let s = (a as f32 + 0.5 - id as f32 * board) * k;
        let gap = if boards == 1 { 1.0 } else { smooth(0.3, 2.2, (s / k).min(board - s / k)) };
        for l in 0..along {
            let t = (l as f32 + 0.5) * k;
            let sway = slopes(seed + 1, s * 0.8 + b.shift, t * 0.35, 4096, 4096) * wobble * 0.28;
            let ripple = slopes(seed + 2, s * 5.0 + b.shift, t * 1.6, 4096, 4096) * wobble * 0.03;
            let (mut x, mut inside, mut ring) = (s - b.middle + sway, 0.0f32, 0.0);
            for &(kx, ky, size) in &b.knots {
                let (dx, dy) = (s - kx, (t - ky) * 0.55);
                let d = dx.hypot(dy) / size;
                if d < 6.0 {
                    // the grain flows around the knot
                    x += dx.signum() * size * 1.1 * (-d * d * 0.22).exp() * (1.0 - (-d * 2.0).exp());
                    let q = smooth(1.25, 0.8, d + ripple * 4.0);
                    if q > inside {
                        inside = q;
                        ring = (d + ripple * 3.0) * 3.0;
                    }
                }
            }
            let r = x.hypot(b.depth + b.slope * t + sway * 0.4) + ripple;
            let phase = r * rings * 3.0 + slopes(seed + 3, r * 7.0, b.shift, 4096, 4096) * 0.8;
            let f = if inside > 0.5 { ring - ring.floor() } else { phase - phase.floor() };
            // slow and pale growth in spring, then a dark line in autumn
            let line = f * f * f * smooth(1.0, 0.93, f);
            let hair = slopes(seed + 4, s * 110.0, t * 3.0 + b.shift, 1 << 20, 4096);
            let pore = smooth(0.45, 0.8, slopes(seed + 6, s * 160.0, t * 9.0 + b.shift, 1 << 20, 4096));
            let mut v = 0.12 + line * 0.75 + hair * 0.13 * fibre + pore * 0.35 * fibre;
            v += inside * (0.32 + 0.2 * line);
            let shine = 1.0 + gloss * 0.35 * slopes(seed + 5, s * 1.2 + b.shift, t * 5.0, 4096, 4096) + (b.tone - 0.5) * 0.22 * (boards > 1) as i32 as f32;
            let at = if lying { a as usize * w as usize + l as usize } else { l as usize * w as usize + a as usize };
            out[at] = lit(blend(pale, dark, v.clamp(0.0, 1.0)), shine * (0.25 + 0.75 * gap));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
