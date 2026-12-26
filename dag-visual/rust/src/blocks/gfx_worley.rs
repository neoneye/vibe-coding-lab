//! Worley: tileable cell noise, a mix of the distances to the nearest feature points.
//!
//! A row is rendered in short runs that share a grid cell. Only the points that can matter to a run are kept,
//! and their distances are merged into the nearest-first lists of all its pixels at once.
use super::gfx_dot::random_1d;
use crate::buffer::*;
use crate::ctx::*;

/// Pixels handled together.
const LANES: usize = 32;

const EUCLIDEAN: u8 = 0;
const MANHATTAN: u8 = 1;
const CHESSBOARD: u8 = 2;
const QUASI: u8 = 3;

#[inline(always)]
fn metric<const M: u8>(dx: f32, dy: f32, dz: f32) -> f32 {
    match M {
        EUCLIDEAN => dx * dx + dy * dy + dz * dz,
        MANHATTAN => dx.abs() + dy.abs() + dz.abs(),
        CHESSBOARD => {
            let (a, b, c) = (dx.abs(), dy.abs(), dz.abs());
            let m = if a < b { b } else { a };
            if m < c { c } else { m }
        }
        _ => {
            // the longest side plus the length of the other two
            let (a, b, c) = (dx.abs(), dy.abs(), dz.abs());
            let x_wins = a >= b && a >= c;
            let y_wins = a < b && b >= c;
            let longest = if x_wins { a } else if y_wins { b } else { c };
            let p = if x_wins { dy } else { dx };
            let q = if x_wins || y_wins { dz } else { dy };
            longest + (p * p + q * q).sqrt()
        }
    }
}

fn cell_hash(x: i32, y: i32, z: i32) -> u32 {
    let mut a = x as u32;
    a = (a ^ 61) ^ (a >> 16);
    a = a.wrapping_add(a << 3);
    a ^= a >> 4;
    a = a.wrapping_mul(0x27d4eb2d);
    a ^= a >> 15;
    let mut result = a;
    a = y as u32;
    a = (a ^ 0xdeadbeef).wrapping_add(a << 4);
    a ^= a >> 10;
    a = a.wrapping_add(a << 7);
    a ^= a >> 13;
    result ^= a;
    a = z as u32;
    a = a.wrapping_add(!(a << 15));
    a ^= a >> 10;
    a = a.wrapping_add(a << 3);
    a ^= a >> 6;
    a = a.wrapping_add(!(a << 11));
    a ^= a >> 16;
    result ^ a
}

/// The feature points of one cell, relative to its corner.
/// Above 8 points per cell the three coordinate lists overlap; the pattern depends on that.
fn cell_points(mut seed: i32, count: usize, out: &mut Vec<[f32; 3]>) {
    let mut slots = [0f32; 29];
    for i in 0..count {
        for axis in 0..3 {
            let r = random_1d(seed);
            seed = seed.wrapping_add(1);
            slots[axis * 8 + i] = (r as f64 * 0.5 + 0.5) as f32;
        }
    }
    out.extend((0..count).map(|i| [slots[i], slots[8 + i], slots[16 + i]]));
}

/// Feature points of all cells around the image, with absolute positions.
struct Grid {
    points: Vec<[f32; 3]>,
    count: usize,
    nx: usize,
    ny: usize,
}

impl Grid {
    fn new(cells_x: i32, cells_y: i32, z_cell: i32, count: usize, user_seed: i32) -> Grid {
        let (nx, ny) = (cells_x as usize + 2, cells_y as usize + 2);
        let mut points = Vec::with_capacity(nx * ny * 3 * count);
        let wrap = |v: i32, n: i32| if v > n - 1 { 0 } else if v < 0 { n - 1 } else { v };
        for iz in z_cell - 1..=z_cell + 1 {
            for iy in -1..=cells_y {
                for ix in -1..=cells_x {
                    let hash = cell_hash(wrap(ix, cells_x), wrap(iy, cells_y), iz);
                    let start = points.len();
                    cell_points(user_seed.wrapping_add(hash as i32), count, &mut points);
                    for p in &mut points[start..] {
                        *p = [ix as f32 + p[0], iy as f32 + p[1], iz as f32 + p[2]];
                    }
                }
            }
        }
        Grid { points, count, nx, ny }
    }

    /// Points of the 27 cells around cell (x, y).
    fn around(&self, x: i32, y: i32) -> impl Iterator<Item = &[f32; 3]> {
        let (gx, gy) = ((x.max(0) as usize).min(self.nx - 3), (y.max(0) as usize).min(self.ny - 3));
        (0..3).flat_map(move |z| {
            (gy..gy + 3).flat_map(move |row| {
                let from = ((z * self.ny + row) * self.nx + gx) * self.count;
                self.points[from..from + 3 * self.count].iter()
            })
        })
    }
}

/// Writes the K smallest distances (in metric units, at most 1) of every pixel of a row.
fn nearest<const M: u8, const K: usize>(grid: &Grid, xs: &[f32], y: f32, z: f32, out: &mut [[f32; LANES]], lens: &[(usize, usize)]) {
    let mut kept: Vec<(f32, f32, f32)> = Vec::new(); // px, dy, dz
    let mut bounds: Vec<(f32, f32, f32, f32)> = Vec::new(); // nearest possible distance, px, dy, dz
    let cell_y = y.floor() as i32;
    for (run, &(from, len)) in lens.iter().enumerate() {
        let mut x = [xs[from + len - 1]; LANES];
        x[..len].copy_from_slice(&xs[from..from + len]);
        let (lo, hi) = (x[0], x[LANES - 1]);
        // `limit` ends up as the K-th smallest of the farthest possible distances
        let mut limits = [1.0f32; K];
        bounds.clear();
        for p in grid.around(lo.floor() as i32, cell_y) {
            let (dy, dz) = (y - p[1], z - p[2]);
            let near = metric::<M>(p[0].clamp(lo, hi) - p[0], dy, dz);
            if near >= limits[K - 1] * 1.00001 {
                continue;
            }
            let mut far = metric::<M>((lo - p[0]).abs().max((hi - p[0]).abs()), dy, dz);
            for slot in limits.iter_mut() {
                if far < *slot {
                    std::mem::swap(&mut far, slot);
                }
            }
            bounds.push((near, p[0], dy, dz));
        }
        kept.clear();
        kept.extend(bounds.iter().filter(|b| b.0 < limits[K - 1] * 1.00001).map(|b| (b.1, b.2, b.3)));

        let mut best = [[1.0f32; LANES]; K];
        for &(px, dy, dz) in &kept {
            let mut d = [0f32; LANES];
            for (d, &x) in d.iter_mut().zip(&x) {
                *d = metric::<M>(x - px, dy, dz);
            }
            for slot in best.iter_mut() {
                for (d, s) in d.iter_mut().zip(slot.iter_mut()) {
                    let (a, b) = (*d, *s);
                    *s = if a < b { a } else { b };
                    *d = if a < b { b } else { a };
                }
            }
        }
        for k in 0..K {
            out[run * K + k] = best[k];
        }
    }
}

/// How the distances F1..F4 are combined.
fn combine(structure: usize, f: [f32; 4], a: f32, b: f32) -> f32 {
    let [f1, f2, f3, f4] = f;
    let max = |p: f32, q: f32| if p < q { q } else { p };
    let min = |p: f32, q: f32| if q < p { q } else { p };
    match structure {
        0 => f1 * a,
        1 => f1 * a + f2 * b,
        2 => f1 * a * f2 * b,
        3 => f3 * a - f1 * b,
        4 => f3 * a - f2 * b,
        5 => f4 * a - f2 * b,
        6 => f4 * a - f1 * b,
        7 => 2.0 * f3 * a - f2 * b - f1,
        8 => f3 * a * f2 * b - f1,
        9 => f3 * a + (f2 * b * f1),
        10 => max(f2 * a, f1 * b),
        11 => max(f3 * a, f1 * b),
        12 => max(f3 * a, f2 * b),
        13 => min(f2 * a, f1 * b),
        14 => min(f3 * a, f1 * b),
        _ => min(f3 * a, f2 * b),
    }
}

struct Setup {
    w: usize,
    h: usize,
    cells_y: i32,
    z: f32,
    structure: usize,
    a: f32,
    b: f32,
}

/// The combined value of every pixel.
fn field<const M: u8, const K: usize>(s: &Setup, grid: &Grid, xs: &[f32]) -> Vec<f32> {
    // runs of pixels in the same cell column
    let mut runs: Vec<(usize, usize)> = Vec::new();
    for (i, &x) in xs.iter().enumerate() {
        match runs.last_mut() {
            Some((from, len)) if *len < LANES && xs[*from].floor() == x.floor() => *len += 1,
            _ => runs.push((i, 1)),
        }
    }
    let mut best = vec![[0f32; LANES]; runs.len() * K];
    let mut values = vec![0f32; s.w * s.h];
    for (j, row) in values.chunks_exact_mut(s.w).enumerate() {
        let y = j as f32 / s.h as f32 * s.cells_y as f32;
        nearest::<M, K>(grid, xs, y, s.z, &mut best, &runs);
        for (&(from, len), best) in runs.iter().zip(best.chunks_exact(K)) {
            for (l, v) in row[from..from + len].iter_mut().enumerate() {
                let mut f = [0f32; 4];
                for k in 0..K {
                    let d = best[k][l];
                    f[k] = if M == EUCLIDEAN || M == QUASI { d.sqrt() } else { d };
                }
                *v = combine(s.structure, f, s.a, s.b);
            }
        }
    }
    values
}

fn field_for<const M: u8>(s: &Setup, grid: &Grid, xs: &[f32]) -> Vec<f32> {
    // how many of the nearest points the structure looks at
    match s.structure {
        0 => field::<M, 1>(s, grid, xs),
        1 | 2 | 10 | 13 => field::<M, 2>(s, grid, xs),
        5 | 6 => field::<M, 4>(s, grid, xs),
        _ => field::<M, 3>(s, grid, xs),
    }
}

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    c.bitmaps(0, 0)?;
    let function = c.item(2).min(3) as u8;
    let cells_x = c.int(3).clamp(1, 64);
    let cells_y = c.int(4).clamp(1, 64);
    let z = c.float(5) * 0.01;
    let count = c.int(6).clamp(1, 13) as usize;
    let structure = c.item(7).min(15);
    let (a, b) = (c.float(8) * 0.01, c.float(9) * 0.01);
    let modifier = c.item(10);
    let (mod_a, mod_b) = (c.float(11), c.float(12) * 0.01);
    let (scale, bias) = (c.float(13) * 0.01, c.float(14) * 0.01);
    let (c0, c1) = (c.pixel(15), c.pixel(16));
    let seed = c.int(17);

    let z = if z.is_finite() { z.clamp(-1000.0, 1000.0) } else { 0.0 };
    let grid = Grid::new(cells_x, cells_y, z.floor() as i32, count, seed);
    let setup = Setup { w: w as usize, h: h as usize, cells_y, z, structure, a, b };
    let xs: Vec<f32> = (0..w).map(|i| i as f32 / w as f32 * cells_x as f32).collect();
    let values = match function {
        EUCLIDEAN => field_for::<EUCLIDEAN>(&setup, &grid, &xs),
        MANHATTAN => field_for::<MANHATTAN>(&setup, &grid, &xs),
        CHESSBOARD => field_for::<CHESSBOARD>(&setup, &grid, &xs),
        _ => field_for::<QUASI>(&setup, &grid, &xs),
    };

    // stretch the values found over 0..1
    let (mut low, mut high) = (1.0f32, -1.0f32);
    for &v in &values {
        if v > high {
            high = v;
        }
        if v < low {
            low = v;
        }
    }
    let difference = high - low;
    let stretch = if (difference as f64) < 0.001 { 1.0 } else { (1.0 / difference as f64) as f32 };

    let channel = |a: u8, b: u8| (a as f32, b as f32 - a as f32);
    let ramps = [channel(c0.r, c1.r), channel(c0.g, c1.g), channel(c0.b, c1.b), channel(c0.a, c1.a)];
    let mut bmp = Bitmap::new(w, h);
    for (p, &v) in bmp.px.iter_mut().zip(&values) {
        let mut v = (v - low) * stretch;
        match modifier {
            1 => {
                v *= mod_a;
                v += mod_b;
                v = (v as f64 * (std::f64::consts::PI * 2.0)) as f32;
                v = (v.sin() + 1.0) * 0.5;
            }
            2 => {
                v = (v * mod_a * 2.0 + mod_b) % 2.0;
                if v > 1.0 {
                    v = 2.0 - v;
                }
            }
            3 => v = (v * mod_a + mod_b) % 1.0,
            _ => {}
        }
        v *= scale;
        v += bias;
        if v > 1.0 {
            v = 1.0;
        }
        if v < 0.0 {
            v = 0.0;
        }
        let [r, g, b, a] = ramps.map(|(from, range)| (from + range * v).clamp(0.0, 255.0) as i32);
        *p = Pixel::new(r, g, b, a);
    }
    Ok(bmp.into())
}
