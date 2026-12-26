//! Toy Bricks: builds the picture from plastic bricks with round studs.
use super::tools::*;
use crate::ctx::*;

/// Colours that plastic bricks come in.
const TOYS: [u32; 24] = [
    0xf4f4f0, 0xa0a5a9, 0x6c6e68, 0x1b1d1f, 0xc91a09, 0x720e0f, 0xf2cd37, 0xf8bb3d, 0xfe8a18, 0xa95500, 0x582a12, 0xe4cd9e, 0x958a73, 0x4b9f4a, 0x237841, 0x184632, 0xbbe90b, 0x0055bf, 0x5a93db, 0x0a3463, 0x9fc3e9,
    0x36aebf, 0xfc97ac, 0x81007b,
];

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let s = c.int(0).clamp(4, 200);
    let mode = c.item(1);
    let count = c.int(2).clamp(2, 64) as usize;
    let joined = c.item(3) == 1;
    let depth = c.float(4) * 0.01;
    let turn = c.float(5).to_radians();
    let mut r = Rng::new(c.int(6));
    let (lx, ly) = (turn.sin(), -turn.cos());
    let (cols, rows) = ((w + s - 1) / s, (h + s - 1) / s);
    let colors: Vec<[f32; 3]> = match mode {
        0 => TOYS.iter().map(|c| [(c >> 16 & 255) as f32, (c >> 8 & 255) as f32, (c & 255) as f32]).collect(),
        1 => main_colors(src, count),
        _ => Vec::new(),
    };
    let mut sums = vec![[0.0f32; 5]; (cols * rows) as usize];
    for y in 0..h {
        for x in 0..w {
            let p = premultiply(src.px[(y * w + x) as usize]);
            let q = &mut sums[(y / s * cols + x / s) as usize];
            (0..4).for_each(|i| q[i] += p[i]);
            q[4] += 1.0;
        }
    }
    let tiles: Vec<Rgba> = sums
        .iter()
        .map(|q| {
            if q[3] < q[4] * 127.5 {
                return [0.0; 4];
            }
            let own = [0, 1, 2].map(|i| q[i] * 255.0 / q[3]);
            let p = if colors.is_empty() { own } else { colors[closest(&colors, own)] };
            [p[0], p[1], p[2], 255.0]
        })
        .collect();
    // neighbours of one colour become a longer brick
    let mut brick = vec![(0i32, 0i32, 0i32, 0i32); tiles.len()];
    let mut taken = vec![false; tiles.len()];
    const SHAPES: [(i32, i32); 9] = [(4, 2), (2, 4), (3, 2), (2, 3), (4, 1), (2, 2), (1, 3), (2, 1), (1, 2)];
    for j in 0..rows {
        for i in 0..cols {
            let at = (j * cols + i) as usize;
            if taken[at] {
                continue;
            }
            let fits = |&(a, b): &(i32, i32)| {
                i + a <= cols && j + b <= rows && (0..a * b).all(|k| {
                    let q = ((j + k / a) * cols + i + k % a) as usize;
                    !taken[q] && tiles[q] == tiles[at]
                })
            };
            let from = r.below(5) as usize;
            let (a, b) = if joined { SHAPES[from..].iter().find(|s| fits(s)).copied().unwrap_or((1, 1)) } else { (1, 1) };
            for k in 0..a * b {
                let q = ((j + k / a) * cols + i + k % a) as usize;
                taken[q] = true;
                brick[q] = (i, j, a, b);
            }
        }
    }
    let size = s as f32;
    let mut out = Vec::with_capacity(src.px.len());
    for y in 0..h {
        for x in 0..w {
            let at = (y / s * cols + x / s) as usize;
            let base = tiles[at];
            if base[3] <= 0.0 {
                out.push(base);
                continue;
            }
            let (i, j, a, b) = brick[at];
            let (u, v) = ((x % s) as f32 + 0.5 - size * 0.5, (y % s) as f32 + 0.5 - size * 0.5);
            let d = u.hypot(v);
            let stud = size * 0.3;
            let mut l = 1.0 + (unit(hash(7, i, j)) - 0.5) * 0.05;
            // the edge of the brick
            let (px, py) = (x as f32 + 0.5 - (i * s) as f32, y as f32 + 0.5 - (j * s) as f32);
            let (ex, ey) = (px.min((a * s) as f32 - px), py.min((b * s) as f32 - py));
            let bevel = (size * 0.05).max(0.8);
            if ex.min(ey) < bevel {
                let n = if ex < ey { (if px < (a * s) as f32 * 0.5 { -1.0 } else { 1.0 }, 0.0) } else { (0.0, if py < (b * s) as f32 * 0.5 { -1.0 } else { 1.0 }) };
                l += depth * (n.0 * lx + n.1 * ly) * 0.45 - depth * 0.12;
            }
            // the shadow of the stud, away from the light
            let (qx, qy) = (u + lx * size * 0.1, v + ly * size * 0.1);
            l -= depth * 0.38 * smooth(stud * 1.25, stud * 0.75, qx.hypot(qy)) * smooth(stud - 0.7, stud + 0.7, d);
            let on = (stud + 0.5 - d).clamp(0.0, 1.0);
            if on > 0.0 {
                let rim = smooth(stud * 0.74, stud * 0.95, d);
                let side = (u * lx + v * ly) / d.max(0.01);
                let up = 1.04 + side * rim * 0.5 * depth + (u * lx + v * ly) / stud * 0.05 * depth;
                l += (up - l) * on;
            }
            out.push(lit(base, l.max(0.0)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
