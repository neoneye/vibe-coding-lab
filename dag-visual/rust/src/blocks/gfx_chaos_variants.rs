//! The point warps of the Chaos block, after the "variations" of the fractal flame algorithm.
use super::super::gfx_dot::random_1d;
use crate::mathx::deg2rad;
use std::f64::consts::{FRAC_1_PI, FRAC_PI_4, PI};

#[derive(Clone, Copy)]
pub(super) enum Kind {
    Linear, Sinusoidal, Spherical, Swirl, Horseshoe, Polar, Handkerchief, Heart, Spiral, Hyperbolic, Diamond,
    Ex, Bent, Waves, Fisheye, Popcorn, Exponential, Power, Cosine, Rings, Fan, Blob, Pdj, Fan2, Rings2,
    Eyefish, Bubble, Cylinder, Perspective, Noise, JuliaN, Juliascope, Blur, Gaussian, RadialBlur, Pie, Ngon,
    Curl, Rectangles, Tangent, Square, Rays, Blade, Secant, Twintrian, Cross, Disc2, Supershape, Flower, Conic,
    Parabola,
}

/// A warp with its settings, and its own random sequence.
pub(super) struct Variant {
    kind: Kind,
    p: [f32; 6],
    seed: i32,
}

/// What the current row of the function system looks like; some warps read it.
pub(super) struct Row {
    pub xb: f32,
    pub yb: f32,
    pub xc: f32,
    pub yc: f32,
}

impl Variant {
    /// The entry `index` (0 ..= 277) of the variant slider.
    pub(super) fn new(index: i32) -> Variant {
        use Kind::*;
        const DIRECT: [Kind; 31] = [
            Linear, Rings, Sinusoidal, Bubble, Swirl, Spiral, Hyperbolic, Diamond, Ex, Bent, Spherical, Horseshoe,
            Polar, Handkerchief, Heart, Cosine, Fan, Eyefish, Cylinder, Parabola, Waves, Fisheye, Popcorn,
            Exponential, Power, Secant, Twintrian, Blade, Rays, Tangent, Cross,
        ];
        let mut p = [0.0f32; 6];
        let mut set = |values: &[f32]| p[..values.len()].copy_from_slice(values);
        // position inside a family of presets
        let at = |first: i32| (index - first) as usize;
        let kind = match index {
            0..=30 => DIRECT[index as usize],
            31..=66 => {
                let i = at(31) % 18;
                set(&[(2 + i / 3) as f32, [2.0, 3.0, 5.0][i % 3]]);
                if index < 49 { JuliaN } else { Juliascope }
            }
            67..=86 => {
                let i = at(67);
                let (m, shape) = if i < 10 {
                    ((3 + i / 2) as f32, [3.2, 1.0, 1.0])
                } else {
                    ((4 + (i - 10) / 2 * 2) as f32, [4.6, 0.15, 0.75])
                };
                let (random, holes) = if i % 2 == 0 { (1.0, 0.0) } else { (0.5, 0.5) };
                set(&[m, shape[0], shape[1], shape[2], random, holes]);
                Supershape
            }
            87..=108 => {
                let twist = [-1.0, -0.8, -0.6, -0.4, -0.2, 0.0, 0.2, 0.4, 0.6, 0.8, 1.0][at(87) % 11];
                set(&[if index < 98 { 1.178 } else { 2.356 }, twist]);
                Disc2
            }
            109..=120 => {
                set(&[[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95][at(109)]]);
                Rings2
            }
            121..=134 => {
                const SIZES: [(u8, u8); 14] =
                    [(1, 2), (2, 2), (1, 3), (2, 3), (3, 3), (1, 5), (2, 5), (3, 5), (4, 5), (5, 5), (7, 5), (7, 3), (7, 2), (7, 1)];
                let (x, y) = SIZES[at(121)];
                set(&[x as f32, y as f32]);
                Rectangles
            }
            135..=149 => {
                let i = at(135);
                let high = [1.1, 1.3, 1.7][i % 3];
                set(&[-high, high, (5 + i / 3) as f32]);
                Blob
            }
            150..=168 => {
                let i = at(150);
                let tenth = |n: usize| [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9][n];
                let (ab, cd) = match i {
                    0..=9 => (tenth(i), tenth(i)),
                    10..=17 => (1.9, tenth(18 - i)),
                    _ => (1.8, 1.1),
                };
                set(&[ab, ab, cd, cd]);
                Pdj
            }
            169..=177 => {
                let i = at(169);
                set(&[[0.4, 0.5, 0.6][i % 3], [0.4, 0.5, 0.6][i / 3]]);
                Fan2
            }
            178..=182 => {
                set(&[0.0, (3 + at(178)) as f32, 0.333]);
                Pie
            }
            183..=194 => {
                set(&[deg2rad((5 + 5 * at(183)) as f32), 4.0]);
                Perspective
            }
            195..=207 => {
                // 60 degrees appears twice
                let step = if index <= 200 { at(195) + 1 } else { at(195) };
                set(&[deg2rad((10 * step) as f32)]);
                RadialBlur
            }
            208..=232 => {
                let i = at(208);
                set(&[1.5, (5 + i % 5) as f32, 1.0, [0.1, 0.3, 1.5, 5.5, 8.5][i / 5]]);
                Ngon
            }
            233..=248 => {
                let i = at(233);
                let value = [0.2, 0.4, 0.6, 0.8];
                set(&[value[i % 4], value[i / 4]]);
                Curl
            }
            249..=258 => {
                let i = at(249);
                set(&[if i < 5 { 0.333 } else { 0.667 }, (3 + i % 5) as f32]);
                Flower
            }
            259..=273 => {
                let i = at(259);
                set(&[[0.33, 0.5, 0.66][i / 5], [0.3, 0.4, 0.5, 0.6, 0.7][i % 5]]);
                Conic
            }
            274 => Noise,
            275 => Blur,
            276 => Gaussian,
            277 => Square,
            _ => Linear,
        };
        Variant { kind, p, seed: 0 }
    }

    /// 0 ..= 1
    fn unit(&mut self) -> f32 {
        ((self.signed() + 1.0) as f64 * 0.5) as f32
    }
    /// -1 ..= 1
    fn signed(&mut self) -> f32 {
        let v = random_1d(self.seed);
        self.seed = self.seed.wrapping_add(1);
        v
    }
    fn sum4(&mut self) -> f32 {
        let a = self.signed();
        let b = self.signed();
        let c = self.signed();
        let d = self.signed();
        ((a + b + c + d) as f64 * 0.5) as f32
    }

    pub(super) fn apply(&mut self, x: f32, y: f32, row: &Row) -> (f32, f32) {
        use Kind::*;
        const EPS: f64 = 1e-10;
        let p = self.p;
        let r2 = || x * x + y * y;
        let r = || (x * x + y * y).sqrt();
        // the angle is deliberately measured from the y axis
        let theta = || x.atan2(y);
        let phi = || y.atan2(x);
        let unchanged = (x, y);
        let pi = |v: f32| (v as f64 * PI) as f32;
        let nudge = |c: f32| if c as f64 > -0.0001 && (c as f64) < 0.0001 { 0.0001 } else { c };
        match self.kind {
            Linear => unchanged,
            Sinusoidal => (x.sin(), y.sin()),
            Spherical => {
                let r2 = r2();
                if r2 as f64 > 0.000001 { (x / r2, y / r2) } else { unchanged }
            }
            Swirl => {
                let (s, c) = r2().sin_cos();
                (x * s - y * c, x * c + y * s)
            }
            Horseshoe => {
                let r = r();
                if r as f64 > 0.000001 {
                    let inv = 1.0 / r;
                    ((x - y) * (x + y) * inv, 2.0 * x * y * inv)
                } else {
                    unchanged
                }
            }
            Polar => ((theta() as f64 * FRAC_1_PI) as f32, r() - 1.0),
            Handkerchief => {
                let (r, a) = (r(), theta());
                (r * (a + r).sin(), r * (a - r).cos())
            }
            Heart => {
                let r = r();
                let v = r * theta();
                (r * v.sin(), -r * v.cos())
            }
            Spiral => {
                let r = r();
                if r > 0.0001 {
                    let a = theta();
                    let inv = 1.0 / r;
                    (inv * (a.cos() + r.sin()), inv * (a.sin() - r.cos()))
                } else {
                    unchanged
                }
            }
            Hyperbolic => {
                let r = r();
                if r > 0.0001 {
                    let a = theta();
                    (a.sin() / r, a.cos() * r)
                } else {
                    unchanged
                }
            }
            Diamond => {
                let (r, a) = (r(), theta());
                (a.sin() * r.cos(), a.cos() * r.sin())
            }
            Ex => {
                let (r, a) = (r(), theta());
                let n0 = (a + r).sin();
                let n1 = (a - r).cos();
                let m0 = n0 * n0 * n0 * r;
                let m1 = n1 * n1 * n1 * r;
                (m0 + m1, m0 - m1)
            }
            Bent => (if x < 0.0 { x * 2.0 } else { x }, if y < 0.0 { y * 0.5 } else { y }),
            Waves => {
                let dx2 = ((row.xc * row.xc) as f64 + EPS) as f32;
                let dy2 = ((row.yc * row.yc) as f64 + EPS) as f32;
                if (dx2 as f64) < 0.00001 || (dy2 as f64) < 0.00001 {
                    return unchanged;
                }
                (x + row.xb * (y / dx2).sin(), y + row.yb * (x / dy2).sin())
            }
            Fisheye => {
                let v = 2.0 / (r() + 1.0);
                (y * v, x * v)
            }
            Popcorn => (x + row.xc * (3.0 * y).tan().sin(), y + row.yc * (3.0 * x).tan().sin()),
            Exponential => {
                let v0 = (x - 1.0).exp();
                let v1 = pi(y);
                (v0 * v1.cos(), v0 * v1.sin())
            }
            Power => {
                let r = r();
                if r as f64 > 0.00001 {
                    let a = theta();
                    let (s, c) = (a.sin(), a.cos());
                    let v = r.powf(s);
                    (v * c, v * s)
                } else {
                    unchanged
                }
            }
            Cosine => {
                let v = pi(x);
                (v.cos() * y.cosh(), -v.sin() * y.sinh())
            }
            Rings => {
                let r = r();
                let dx = ((row.xc * row.xc) as f64 + EPS) as f32;
                if dx as f64 > 0.0001 {
                    let a = theta();
                    let v = (r + dx) % (2.0 * dx) - dx + r * (1.0 - dx);
                    (v * a.cos(), v * a.sin())
                } else {
                    unchanged
                }
            }
            Fan => {
                let r = r();
                let mut dx = ((row.xc * row.xc) as f64 + EPS) as f32;
                if dx as f64 > 0.0001 {
                    dx = pi(dx);
                    let dx2 = dx * 0.5;
                    let mut v = theta();
                    v += if (v + row.yc) % dx > dx2 { -dx2 } else { dx2 };
                    (r * v.cos(), r * v.sin())
                } else {
                    unchanged
                }
            }
            Blob => {
                let (low, high, waves) = (p[0], p[1], p[2]);
                let mut r = r();
                let a = theta();
                let wave = 0.5 + 0.5 * (waves * a).sin() as f64;
                r = (r as f64 * (low as f64 + (high - low) as f64 * wave)) as f32;
                (a.sin() * r, a.cos() * r)
            }
            Pdj => ((y * p[0]).sin() - (x * p[1]).cos(), (x * p[2]).sin() - (y * p[3]).cos()),
            Fan2 => {
                let r = r();
                let mut dx = ((p[0] * p[0]) as f64 + EPS) as f32;
                if dx as f64 > 0.00001 {
                    dx = pi(dx);
                    let dx2 = (dx as f64 * 0.5) as f32;
                    let dy = p[1];
                    let mut a = theta();
                    let t = a + dy - dx * ((a + dy) / dx) as i32 as f32;
                    a = if t > dx2 { a - dx2 } else { a + dx2 };
                    (a.sin() * r, a.cos() * r)
                } else {
                    unchanged
                }
            }
            Rings2 => {
                let r = r();
                let q = ((p[0] * p[0]) as f64 + EPS) as f32;
                if q as f64 > 0.00001 {
                    let a = theta();
                    let mut t = r;
                    t -= 2.0 * q * ((r + q) / (2.0 * q)) as i32 as f32;
                    t += r * (1.0 - q);
                    (t * a.sin(), t * a.cos())
                } else {
                    unchanged
                }
            }
            Eyefish => {
                let t = (2.0 / (r() as f64 + 1.0)) as f32;
                (t * x, t * y)
            }
            Bubble => {
                let t = (4.0 / (r2() as f64 + 4.0)) as f32;
                (t * x, t * y)
            }
            Cylinder => (x.sin(), y),
            Perspective => {
                let (angle, distance) = (p[0], p[1]);
                let t = distance - y * angle.sin();
                if (t as f64) < -0.0001 || t as f64 > 0.0001 {
                    let v = distance / t;
                    (x * v, y * v * angle.cos())
                } else {
                    unchanged
                }
            }
            Noise => {
                let rads = pi(self.signed());
                let len = self.signed();
                (x * rads.cos() * len, y * rads.sin() * len)
            }
            JuliaN | Juliascope => {
                let (power, dist) = (p[0], p[1]);
                let radius = r();
                let mut angle = phi();
                let pick = self.unit();
                if let Juliascope = self.kind {
                    angle *= if self.signed() > 0.0 { 1.0 } else { -1.0 };
                }
                let cn = dist / power / 2.0;
                let n = (pick * power.abs()) as i32;
                let t = ((angle as f64 + 2.0 * PI * n as f64) / power as f64) as f32;
                let v = radius.powf(cn);
                (v * t.cos(), v * t.sin())
            }
            Blur => {
                // one value in each range, from the same sequence
                let len = self.unit();
                let rads = pi(self.signed());
                (len * rads.cos(), len * rads.sin())
            }
            Gaussian => {
                let len = self.sum4();
                let rads = pi(self.signed());
                (len * rads.cos(), len * rads.sin())
            }
            RadialBlur => {
                let radius = r();
                let t1 = self.sum4();
                let t2 = t1 * p[0].sin() + phi();
                let t3 = t1 * p[0].cos() - 1.0;
                (radius * t2.cos() + t3 * x, radius * t2.sin() + t3 * y)
            }
            Pie => {
                let (rotation, slices, thickness) = (p[0], p[1], p[2]);
                let (a, b, c) = (self.unit(), self.unit(), self.unit());
                let slice = ((a * slices) as f64 + 0.5) as i32 as f32;
                let part = (slice + b * thickness) / slices;
                let t = (rotation as f64 + 2.0 * PI * part as f64) as f32;
                (c * t.cos(), c * t.sin())
            }
            Ngon => {
                let (power, sides, corners, circle) = (p[0], p[1], p[2], p[3]);
                let step = (2.0 * PI / sides as f64) as f32;
                let denom = (x * x + y * y).powf((power as f64 * 0.5) as f32);
                if (denom as f64) < 0.0001 || (step as f64) < 0.0001 {
                    return unchanged;
                }
                let a = phi();
                let t3 = a - step * (a / step).floor();
                let t4 = if t3 as f64 > step as f64 * 0.5 { t3 } else { t3 - step };
                let c = t4.cos();
                if (c as f64) < 0.0001 {
                    return unchanged;
                }
                let k = (corners * (1.0 / c - 1.0) + circle) / denom;
                (k * x, k * y)
            }
            Curl => {
                let (c1, c2) = (p[0], p[1]);
                let t1 = 1.0 + c1 * x + c2 * (x * x - y * y);
                let t2 = c1 * y + 2.0 * c2 * x * y;
                let denom = t1 * t1 + t2 * t2;
                if (denom as f64) < 0.0001 {
                    return unchanged;
                }
                let inv = 1.0 / denom;
                ((x * t1 + y * t2) * inv, (y * t1 - x * t2) * inv)
            }
            Rectangles => {
                let mirror = |v: f32, size: f32| ((v / size).floor() * 2.0 + 1.0) * size - v;
                (mirror(x, p[0]), mirror(y, p[1]))
            }
            Tangent => (x.sin() / nudge(y.cos()), y.tan()),
            Square => {
                let a = self.signed();
                let b = self.signed();
                ((a as f64 * 0.5) as f32, (b as f64 * 0.5) as f32)
            }
            Rays => {
                const SPREAD: f32 = 0.7;
                let r2 = r2();
                let rads = pi(SPREAD * self.unit());
                let inv = (SPREAD as f64 / (r2 as f64 + 0.0001)) as f32;
                let v = SPREAD * rads.tan() * inv;
                (x.cos() * v, y.sin() * v)
            }
            Blade => {
                let rads = self.unit() * r();
                let (s, c) = rads.sin_cos();
                (x * (c + s), x * (c - s))
            }
            Secant => {
                let c = (2.0 * r()).cos();
                let mut inv = if (c as f64) < -0.0001 || c as f64 > 0.0001 { 1.0 / c } else { 0.0 };
                inv += if c < 0.0 { 1.0 } else { -1.0 };
                (2.0 * x, 2.0 * inv)
            }
            Twintrian => {
                let radius = r();
                let rads = self.unit() * radius;
                let s = rads.sin();
                let t = if s as f64 > 0.0001 { (s * s).log10() + rads.cos() } else { 0.0 };
                (x * t, (x as f64 * (t as f64 - s as f64 * PI)) as f32)
            }
            Cross => {
                let mut s = x * x - y * y;
                s *= s;
                let k = 1.0 / ((s as f64 + 0.0001) as f32).sqrt();
                (x * k, y * k)
            }
            Disc2 => {
                let (rotation, twist) = (p[0], p[1]);
                let t = rotation * (x + y);
                let (s, c) = t.sin_cos();
                let k = (theta() as f64 * FRAC_1_PI) as f32;
                let sa = twist.sin();
                let ca = twist.cos() - 1.0;
                ((s + ca) * k, (c + sa) * k)
            }
            Supershape => {
                // drawn even when the point is left alone, to keep the sequence in step
                let pick = self.unit();
                let radius = r();
                if (radius as f64) < 0.0001 {
                    return unchanged;
                }
                let [m, n1, n2, n3, random, holes] = p;
                let angle = (m as f64 * 0.25 * phi() as f64 + FRAC_PI_4) as f32;
                let t1 = angle.cos().abs().powf(n2);
                let t2 = angle.sin().abs().powf(n3);
                let mut k = pick * random;
                k = (k as f64 + (1.0 - random as f64) * holes as f64) as f32;
                k *= (t1 + t2).powf(n1) / radius;
                (x * k, y * k)
            }
            Flower => {
                let a = phi();
                let mut t = self.unit();
                t *= p[0];
                t *= (p[1] * a).cos();
                (t * a.cos(), t * a.sin())
            }
            Conic => {
                let a = phi();
                let c = a.cos();
                let mut t = self.unit();
                t -= p[0];
                t *= p[1];
                t /= p[1] * c + 1.0;
                (t * c, t * a.sin())
            }
            Parabola => {
                let radius = r();
                let a = self.unit();
                let b = self.unit();
                let s = radius.sin();
                (radius.cos() * a, -(s * s) * b)
            }
        }
    }
}
