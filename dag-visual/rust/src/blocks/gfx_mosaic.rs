//! Mosaic: one colour for each square, hexagon, triangle or dot of a regular pattern.
use super::tools::*;
use crate::ctx::*;

/// Which tile a place belongs to, and how far it is from the tile's border.
#[inline]
fn tile(kind: usize, x: f32, y: f32) -> (i32, i32, f32) {
    match kind {
        1 => {
            // hexagons with a corner at the top
            let (r, q) = (y / 0.866, x - y / 0.866 * 0.5);
            let s = -q - r;
            let (mut a, mut b, c) = (q.round(), r.round(), s.round());
            let (da, db, dc) = ((a - q).abs(), (b - r).abs(), (c - s).abs());
            if da > db && da > dc {
                a = -b - c;
            } else if db > dc {
                b = -a - c;
            }
            let (dx, dy) = (x - (a + b * 0.5), y - b * 0.866);
            let far = dx.abs().max((dx * 0.5 + dy * 0.866).abs()).max((dx * 0.5 - dy * 0.866).abs());
            (a as i32, b as i32, 0.5 - far)
        }
        2 => {
            // triangles: three sets of parallel lines
            let v = y / 0.866;
            let (a, b) = (x - v * 0.5, v);
            let (i, j) = (a.floor(), b.floor());
            let (f, g) = (a - i, b - j);
            let up = f + g < 1.0;
            let e = if up { f.min(g).min(1.0 - f - g) } else { (1.0 - f).min(1.0 - g).min(f + g - 1.0) };
            (i as i32 * 2 + !up as i32, j as i32, e * 0.866)
        }
        3 => {
            let (a, b) = ((x + y) * std::f32::consts::FRAC_1_SQRT_2, (x - y) * std::f32::consts::FRAC_1_SQRT_2);
            let (f, g) = (a - a.floor(), b - b.floor());
            (a.floor() as i32, b.floor() as i32, f.min(1.0 - f).min(g).min(1.0 - g))
        }
        _ => {
            let (f, g) = (x - x.floor(), y - y.floor());
            let e = if kind == 4 { 0.5 - (f - 0.5).hypot(g - 0.5) } else { f.min(1.0 - f).min(g).min(1.0 - g) };
            (x.floor() as i32, y.floor() as i32, e)
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let kind = c.item(0);
    let size = c.float(1).max(2.0);
    let gap = c.float(2).max(0.0) * 0.5;
    let grout = color(c, 3);
    let depth = c.float(4) * 0.01;
    let vary = c.float(5) * 0.01;
    let turn = c.float(6).to_radians();
    let seed = c.int(7);
    let (s, k) = turn.sin_cos();
    let (mx, my) = (w as f32 * 0.5, h as f32 * 0.5);
    let inv = 1.0 / size;
    let place = |x: f32, y: f32| {
        let (x, y) = ((x - mx) * inv, (y - my) * inv);
        tile(kind, x * k + y * s, y * k - x * s)
    };
    // tiles are found through a grid that is large enough for any turn
    let reach = ((w as f32).hypot(h as f32) * inv * 1.3) as i32 + 4;
    let wide = reach * 4;
    let at = |i: i32, j: i32| ((j + reach).clamp(0, reach * 2 - 1) * wide + (i + reach * 2).clamp(0, wide - 1)) as usize;
    let mut sums = vec![[0.0f32; 5]; (wide * reach * 2) as usize];
    let px = to_floats(src);
    for y in 0..h {
        for x in 0..w {
            let (i, j, _) = place(x as f32 + 0.5, y as f32 + 0.5);
            let (q, p) = (&mut sums[at(i, j)], px[(y * w + x) as usize]);
            (0..4).for_each(|n| q[n] += p[n]);
            q[4] += 1.0;
        }
    }
    let look = |x: f32, y: f32| -> Rgba {
        let (i, j, e) = place(x, y);
        let q = sums[at(i, j)];
        if q[4] == 0.0 {
            return grout;
        }
        let mut p = [q[0], q[1], q[2], q[3]].map(|v| v / q[4]);
        let e = e * size;
        let mut l = 1.0 + (unit(hash(seed, i, j)) - 0.5) * vary * 0.9;
        if depth > 0.0 {
            // light from the upper left on the slanted edge of the tile
            let (i2, j2, e2) = place(x + 0.7, y + 0.7);
            let slope = if (i2, j2) == (i, j) { e2 * size - e } else { -1.0 };
            let edge = (e - gap) / (size * 0.12).max(1.0);
            if edge < 1.0 {
                l += depth * 0.55 * slope * (1.0 - edge.max(0.0));
            }
        }
        p = lit(p, l.max(0.0));
        if gap > 0.0 || kind == 4 {
            p = blend(grout, p, (e - gap + 0.5).clamp(0.0, 1.0));
        }
        p
    };
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (cx, cy) = (x as f32 + 0.5, y as f32 + 0.5);
            // more samples where two tiles meet
            out.push(if place(cx, cy).2 * size < 0.9 && kind != 0 || turn != 0.0 {
                let mut t = [0.0f32; 4];
                for (a, b) in [(-0.125, -0.375), (0.375, -0.125), (0.125, 0.375), (-0.375, 0.125)] {
                    let q = look(cx + a, cy + b);
                    (0..4).for_each(|n| t[n] += q[n] * 0.25);
                }
                t
            } else {
                look(cx, cy)
            });
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
