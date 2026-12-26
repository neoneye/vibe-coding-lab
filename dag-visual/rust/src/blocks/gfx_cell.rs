//! Cell: organic cell patterns (cellular noise), grey in all four channels.
//!
//! The basis function is Steven Worley's, from his public domain code:
//! Copyright 1994, 2002 by Steven Worley. This software may be modified and redistributed
//! without restriction provided this comment is kept. It comes with no warranty.
//! (Distance function choice and user seed: modifications 2003 by Marvin Landis.)
use crate::buffer::*;
use crate::ctx::*;
use std::f64::consts::PI;

/// How many feature points a cube holds, picked by the top byte of its seed (a Poisson-like spread).
#[rustfmt::skip]
const POISSON_COUNT: [u8; 256] = [
    4,3,1,1,1,2,4,2,2,2,5,1,0,2,1,2,2,0,4,3,2,1,2,1,3,2,2,4,2,2,5,1,2,3,2,2,2,2,2,3,2,4,2,5,3,2,2,2,5,3,3,5,2,1,3,3,
    4,4,2,3,0,4,2,2,2,1,3,2,2,2,3,3,3,1,2,0,2,1,1,2,2,2,2,5,3,2,3,2,3,2,2,1,0,2,1,1,2,1,2,2,1,3,4,2,2,2,5,4,2,4,2,2,
    5,4,3,2,2,5,4,3,3,3,5,2,2,2,2,2,3,1,1,4,2,1,3,3,4,3,2,4,3,3,3,4,5,1,4,2,4,3,1,2,3,5,3,2,1,3,1,3,3,3,2,3,1,5,5,4,
    2,2,4,1,3,4,1,5,3,3,5,3,4,3,2,2,1,1,1,1,1,2,4,5,4,5,4,2,1,5,1,1,2,3,3,3,2,5,2,3,3,2,0,2,1,1,4,2,1,3,2,1,2,2,3,2,
    5,5,3,4,5,5,2,4,4,5,3,2,2,2,1,4,2,3,3,4,2,5,4,2,4,2,2,2,4,5,3,2,
];

const EUCLIDEAN: u8 = 0;
const MANHATTAN: u8 = 1;
const CHEBYCHEV: u8 = 2;
const QUASI: u8 = 3;

/// The feature points of every cube the image can reach.
struct Cubes {
    points: Vec<[f64; 3]>,
    /// start of each cube's points
    starts: Vec<usize>,
    side: i32,
}

impl Cubes {
    /// Cubes -1 ..= side - 2 across and down, -1 ..= 1 in depth.
    fn new(periods: i32, seed: u32) -> Cubes {
        let side = periods + 3;
        let mut points = Vec::new();
        let mut starts = vec![0];
        let churn = |s: u32| s.wrapping_mul(1402024253).wrapping_add(586950981);
        for z in -1..=1i32 {
            for y in -1..side - 1 {
                for x in -1..side - 1 {
                    let mut s = 702395077u32
                        .wrapping_mul(x as u32)
                        .wrapping_add(915488749u32.wrapping_mul(y as u32))
                        .wrapping_add(2120969693u32.wrapping_mul(z as u32))
                        .wrapping_add(seed);
                    let count = POISSON_COUNT[(s >> 24) as usize];
                    s = churn(s);
                    for _ in 0..count {
                        let corner = [x, y, z];
                        points.push(std::array::from_fn(|axis| {
                            s = churn(s);
                            corner[axis] as f64 + (s as f64 + 0.5) * (1.0 / 4294967296.0)
                        }));
                        s = churn(s);
                    }
                    starts.push(points.len());
                }
            }
        }
        Cubes { points, starts, side }
    }

    #[inline(always)]
    fn cube(&self, x: i32, y: i32, z: i32) -> &[[f64; 3]] {
        let i = (((z + 1) * self.side + y + 1) * self.side + x + 1) as usize;
        &self.points[self.starts[i]..self.starts[i + 1]]
    }

    /// The N smallest distances from a point in the plane z = 0, nearest first.
    /// Neighbour cubes are skipped by a test on squared offsets whatever the distance function,
    /// so the visiting order matters and is kept.
    #[inline(always)]
    fn nearest<const M: u8, const N: usize>(&self, at_x: f64, at_y: f64) -> [f64; N] {
        let mut f = [999999.9f64; N];
        let (cx, cy) = (at_x as i32, at_y as i32);
        let (cx, cy) = (cx.clamp(0, self.side - 3), cy.clamp(0, self.side - 3));
        let add = |f: &mut [f64; N], dx: i32, dy: i32, dz: i32| {
            for p in self.cube(cx + dx, cy + dy, dz) {
                let (x, y, z) = (p[0] - at_x, p[1] - at_y, p[2]);
                let d = match M {
                    EUCLIDEAN => x * x + y * y + z * z,
                    MANHATTAN => x.abs() + y.abs() + z.abs(),
                    CHEBYCHEV => {
                        let m = if x.abs() < y.abs() { y.abs() } else { x.abs() };
                        if z.abs() < m { m } else { z.abs() }
                    }
                    _ => {
                        let (a, b, c) = (x.abs(), y.abs(), z.abs());
                        if a >= b && a >= c {
                            a + (y * y + z * z).sqrt()
                        } else if a < b && b >= c {
                            b + (x * x + z * z).sqrt()
                        } else {
                            c + (x * x + y * y).sqrt()
                        }
                    }
                };
                if d < f[N - 1] {
                    let mut i = N - 1;
                    while i > 0 && d < f[i - 1] {
                        f[i] = f[i - 1];
                        i -= 1;
                    }
                    f[i] = d;
                }
            }
        };
        add(&mut f, 0, 0, 0);

        let (x, y, z) = (at_x - cx as f64, at_y - cy as f64, 0.0f64);
        // squared distance to the lower and upper face on each axis
        let near = [x * x, y * y, z * z];
        let far = [(1.0 - x) * (1.0 - x), (1.0 - y) * (1.0 - y), (1.0 - z) * (1.0 - z)];
        macro_rules! visit {
            ($limit:expr, $dx:expr, $dy:expr, $dz:expr) => {
                if $limit < f[N - 1] {
                    add(&mut f, $dx, $dy, $dz);
                }
            };
        }
        let [x2, y2, z2] = near;
        let [mx2, my2, mz2] = far;
        // faces
        visit!(x2, -1, 0, 0);
        visit!(y2, 0, -1, 0);
        visit!(z2, 0, 0, -1);
        visit!(mx2, 1, 0, 0);
        visit!(my2, 0, 1, 0);
        visit!(mz2, 0, 0, 1);
        // edges
        visit!(x2 + y2, -1, -1, 0);
        visit!(x2 + z2, -1, 0, -1);
        visit!(y2 + z2, 0, -1, -1);
        visit!(mx2 + my2, 1, 1, 0);
        visit!(mx2 + mz2, 1, 0, 1);
        visit!(my2 + mz2, 0, 1, 1);
        visit!(x2 + my2, -1, 1, 0);
        visit!(x2 + mz2, -1, 0, 1);
        visit!(y2 + mz2, 0, -1, 1);
        visit!(mx2 + y2, 1, -1, 0);
        visit!(mx2 + z2, 1, 0, -1);
        visit!(my2 + z2, 0, 1, -1);
        // corners
        visit!(x2 + y2 + z2, -1, -1, -1);
        visit!(x2 + y2 + mz2, -1, -1, 1);
        visit!(x2 + my2 + z2, -1, 1, -1);
        visit!(x2 + my2 + mz2, -1, 1, 1);
        visit!(mx2 + y2 + z2, 1, -1, -1);
        visit!(mx2 + y2 + mz2, 1, -1, 1);
        visit!(mx2 + my2 + z2, 1, 1, -1);
        visit!(mx2 + my2 + mz2, 1, 1, 1);
        f
    }
}

struct Setup {
    periods: f32,
    structure: usize,
    modifier: usize,
    phase: f32,
    scale: f32,
    boost: f32,
}

fn render<const M: u8, const N: usize>(bmp: &mut Bitmap, s: &Setup, cubes: &Cubes) {
    let (w, h) = (bmp.w, bmp.h);
    let at = |i: i32, size: i32| (i as f32 / (size - 1) as f32 * s.periods) as f64;
    let columns: Vec<f64> = (0..w).map(|x| at(x, w)).collect();
    for y in 0..h {
        let at_y = at(y, h);
        for (p, &at_x) in bmp.row_mut(y).iter_mut().zip(&columns) {
            let f = cubes.nearest::<M, N>(at_x, at_y);
            let get = |i: usize| if i < N { f[i] } else { 0.0 };
            let (f1, f2, f3, f4) = (get(0), get(1), get(2), get(3));
            let boost = s.boost as f64;
            let v = match s.structure {
                0 => f1 * boost,
                1 => f2 + f1 * boost,
                2 => f3,
                3 => f4,
                4 => 1.0 - f1 * boost,
                5 => f2 * f1 * boost,
                6 => 2.0 * f3 - f2 - f1 * boost,
                7 => f3 - f1 * boost,
                8 => f3 + f2 + f1 * boost,
                9 => f3 - f2,
                _ => f3 * f2 - f1 * boost,
            };
            let (scale, phase) = (s.scale as f64, s.phase as f64);
            let level = match s.modifier {
                0 => v as f32 * s.scale + s.phase,
                1 => (((PI * 2.0 * (v * scale + phase)).sin() + 1.0) / 2.0) as f32,
                2 => {
                    let mut i = ((v + phase) / scale) as f32;
                    if i > 0.5 {
                        i = 0.5;
                    }
                    (((PI * 2.0 * i as f64).cos() + 1.0) / 2.0) as f32
                }
                _ => (((v * scale + phase).atan() + PI / 2.0) / PI) as f32,
            };
            let g = ((level * 255.0) as i32).clamp(0, 255);
            *p = Pixel::new(g, g, g, g);
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    c.bitmaps(0, 0)?;
    let periods = c.int(2);
    let periods = if periods < 0 { 1 } else { periods.min(64) };
    let function = c.item(4).min(3) as u8;
    let s = Setup {
        periods: periods as f32,
        structure: c.item(5).min(10),
        modifier: c.item(6).min(3),
        phase: c.float(7) * 0.01,
        scale: c.float(8) * 0.01,
        boost: c.float(9) * 0.01,
    };
    let cubes = Cubes::new(periods, c.int(3) as u32);
    let mut bmp = Bitmap::new(w, h);
    macro_rules! orders {
        ($m:expr) => {
            match s.structure {
                0 | 4 => render::<{ $m }, 1>(&mut bmp, &s, &cubes),
                1 | 5 => render::<{ $m }, 2>(&mut bmp, &s, &cubes),
                3 => render::<{ $m }, 4>(&mut bmp, &s, &cubes),
                _ => render::<{ $m }, 3>(&mut bmp, &s, &cubes),
            }
        };
    }
    match function {
        EUCLIDEAN => orders!(EUCLIDEAN),
        MANHATTAN => orders!(MANHATTAN),
        CHEBYCHEV => orders!(CHEBYCHEV),
        _ => orders!(QUASI),
    }
    Ok(bmp.into())
}
