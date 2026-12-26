//! Tiles: lays the picture out as squares, bricks, hexagons, triangles or diamonds.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

const ROOT3: f32 = 1.732_050_8;

/// Which tile a point lies in, the position from the middle of the tile, and how far the nearest edge is.
struct Spot {
    i: i32,
    j: i32,
    x: f32,
    y: f32,
    edge: f32,
}

fn find(shape: usize, x: f32, y: f32, s: f32) -> Spot {
    let half = s * 0.5;
    match shape {
        1 => {
            let j = (y / half).floor();
            let push = if j as i32 & 1 == 0 { 0.0 } else { half };
            let i = ((x + push) / s).floor();
            let (lx, ly) = (x + push - (i + 0.5) * s, y - (j + 0.5) * half);
            Spot { i: i as i32, j: j as i32, x: lx, y: ly, edge: (half - lx.abs()).min(half * 0.5 - ly.abs()) }
        }
        2 => {
            // s is the width across the flat sides; rows are s * sqrt(3) / 2 apart.
            let row = s * ROOT3 * 0.5;
            let pick = |odd: i32| {
                let j = ((y / row - odd as f32) * 0.5).round() * 2.0 + odd as f32;
                let i = (x / s - odd as f32 * 0.5).round();
                (i as i32, j as i32, x - (i + odd as f32 * 0.5) * s, y - j * row)
            };
            let (a, b) = (pick(0), pick(1));
            let (i, j, lx, ly) = if a.2 * a.2 + a.3 * a.3 <= b.2 * b.2 + b.3 * b.3 { a } else { b };
            let out = lx.abs().max((lx.abs() * 0.5 + ly.abs() * ROOT3 * 0.5).abs());
            Spot { i, j, x: lx, y: ly, edge: half - out }
        }
        3 => {
            let row = s * ROOT3 * 0.5;
            let j = (y / row).floor();
            let v = y - j * row;
            let push = if j as i32 & 1 == 0 { 0.0 } else { half };
            // Every row alternates between triangles that stand and triangles that hang.
            let u = x + push;
            let i = (u / s).floor();
            let lx = u - i * s;
            let t = v / ROOT3;
            // Standing: base at the bottom, tip in the middle of the top.
            let (kind, mx) = if lx < half - t { (0, 0.0) } else if lx > half + t { (2, s) } else { (1, half) };
            let up = kind == 1;
            let (px, py) = (lx - mx, if up { v - row * 2.0 / 3.0 } else { v - row / 3.0 });
            let inner = row / 3.0;
            let sign = if up { 1.0 } else { -1.0 };
            let out = (py * sign).max(px.abs() * ROOT3 * 0.5 - py * sign * 0.5);
            Spot { i: i as i32 * 2 + kind, j: j as i32, x: px, y: py, edge: inner - out }
        }
        _ => {
            let (u, v) = if shape == 4 { ((x + y) * std::f32::consts::FRAC_1_SQRT_2, (y - x) * std::f32::consts::FRAC_1_SQRT_2) } else { (x, y) };
            let (i, j) = ((u / s).floor(), (v / s).floor());
            let (a, b) = (u - (i + 0.5) * s, v - (j + 0.5) * s);
            let (lx, ly) = if shape == 4 { ((a - b) * std::f32::consts::FRAC_1_SQRT_2, (a + b) * std::f32::consts::FRAC_1_SQRT_2) } else { (a, b) };
            Spot { i: i as i32, j: j as i32, x: lx, y: ly, edge: half - a.abs().max(b.abs()) }
        }
    }
}

/// Mirrors a point into the triangle around the middle, across one side after the other.
fn fold(mut x: f32, mut y: f32, s: f32) -> (f32, f32) {
    let inner = s * ROOT3 / 6.0;
    let sides = [(0.0, 1.0), (ROOT3 * 0.5, -0.5), (-ROOT3 * 0.5, -0.5)];
    for _ in 0..64 {
        let mut moved = false;
        for (nx, ny) in sides {
            let d = x * nx + y * ny - inner;
            if d > 0.001 {
                x -= 2.0 * d * nx;
                y -= 2.0 * d * ny;
                moved = true;
            }
        }
        if !moved {
            break;
        }
    }
    (x, y)
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = size(c);
    let shape = c.item(2);
    let s = c.float(3).max(4.0);
    let turn = c.item(4);
    let mosaic = c.item(5) == 1;
    let zoom = 100.0 / c.float(6).max(1.0);
    let gap = c.float(7) * 0.5;
    let grout = color(c, 8);
    let vary = c.float(9) * 0.01;
    let seed = c.int(10);
    let px = to_floats(src);
    let (sw, sh) = (src.w as f32, src.h as f32);
    let fit = (sw / w as f32).min(sh / h as f32);
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for (x, p) in out.row_mut(y).iter_mut().enumerate() {
            let (dx, dy) = (x as f32 + 0.5 - w as f32 * 0.5, y as f32 + 0.5 - h as f32 * 0.5);
            // Squares and hexagons have a tile in the middle, as the others do.
            let push = if shape == 0 || shape == 4 { s * 0.5 } else { 0.0 };
            let t = if shape == 4 { find(shape, dx, dy + s * std::f32::consts::FRAC_1_SQRT_2, s) } else { find(shape, dx + push, dy + push, s) };
            let n = hash(seed, t.i, t.j);
            let (mut lx, mut ly) = (t.x, t.y);
            match turn {
                1 if shape == 3 => (lx, ly) = fold(dx, dy - s * ROOT3 * 0.5 * 2.0 / 3.0 + s * ROOT3 * 0.5, s),
                1 if shape == 4 => {
                    // Mirrored across the slanted sides.
                    if t.i & 1 != 0 {
                        (lx, ly) = (-ly, -lx);
                    }
                    if t.j & 1 != 0 {
                        (lx, ly) = (ly, lx);
                    }
                }
                1 => {
                    if t.i & 1 != 0 {
                        lx = -lx;
                    }
                    if t.j & 1 != 0 {
                        ly = -ly;
                    }
                }
                2 => {
                    if n & 1 != 0 {
                        lx = -lx;
                    }
                    let k = (n >> 8) as i32;
                    let a = match shape {
                        1 => (k % 2) as f32 * std::f32::consts::PI,
                        2 => (k % 6) as f32 * std::f32::consts::FRAC_PI_3,
                        3 => (k % 3) as f32 * std::f32::consts::FRAC_PI_3 * 2.0,
                        _ => (k % 4) as f32 * std::f32::consts::FRAC_PI_2,
                    };
                    let (sin, cos) = a.sin_cos();
                    (lx, ly) = (lx * cos - ly * sin, lx * sin + ly * cos);
                }
                _ => {}
            }
            let (mut u, mut v) = (lx * zoom, ly * zoom);
            if mosaic {
                // Every tile shows the part of the picture that lies under it.
                u += (dx - t.x) * fit;
                v += (dy - t.y) * fit;
            }
            let mut q = sample_tiled(&px, src.w, src.h, u + sw * 0.5 - 0.5, v + sh * 0.5 - 0.5);
            let k = 1.0 + (unit(n.wrapping_mul(0x9E37_79B1)) - 0.5) * 2.0 * vary;
            for i in 0..3 {
                q[i] = (q[i] * k).min(q[3]);
            }
            if gap > 0.0 {
                q = blend(grout, q, (t.edge - gap + 0.5).clamp(0.0, 1.0));
            }
            *p = unpremultiply(q);
        }
    }
    Ok(out.into())
}
