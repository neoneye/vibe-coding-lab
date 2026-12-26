//! Chaos: fractals drawn by the "chaos game", an iterated function system whose points are bent by a warp
//! and collected into a density picture that is coloured through a tone map.
#[path = "gfx_chaos_data.rs"]
mod data;
#[path = "gfx_chaos_variants.rs"]
mod variants;

use super::gfx_dot::random_1d;
use crate::buffer::*;
use crate::ctx::*;
use data::SYSTEMS;
use std::f64::consts::PI;
use variants::{Row, Variant};

const POINTS: usize = 30000;
/// Rows of a system, after padding.
const CAPACITY: usize = 40;
const TONES: usize = 256;

/// The first points are too noisy and are thrown away.
const SKIP: usize = 20;

#[derive(Clone, Copy, Default)]
struct Function {
    /// cumulative probability
    q: f32,
    /// a, b, c, d, e, f
    v: [f32; 6],
}

/// How far between a and b, eased with a cosine: 0 gives a, 1 gives b.
#[derive(Clone, Copy)]
struct Ease {
    percent: f32,
    amount: f32,
}

impl Ease {
    fn new(percent: f32) -> Ease {
        Ease { percent, amount: ((1.0 - (percent as f64 * PI).cos()) * 0.5) as f32 }
    }
    #[inline(always)]
    fn mix(&self, a: f32, b: f32) -> f32 {
        if self.percent <= 0.0 {
            a
        } else if self.percent >= 1.0 {
            b
        } else {
            a + (b - a) * self.amount
        }
    }
}

/// Crossfade two systems. The seed shuffles the order of their rows, which changes the colouring.
fn functions(first: i32, second: i32, mix: f32, seed: i32) -> [Function; CAPACITY] {
    let system = |i: i32| SYSTEMS[i.clamp(0, SYSTEMS.len() as i32 - 1) as usize];
    let (a, b) = (system(first), system(second));
    let shuffle = |n: usize, factor: i32, step: i32| {
        let mut order: [usize; CAPACITY] = std::array::from_fn(|i| i);
        if seed > 0 {
            for i in 0..n {
                let v = random_1d(seed.wrapping_mul(factor).wrapping_add(i as i32 * step));
                let v = ((v + 1.0) as f64 * 0.5) as f32;
                let other = ((v * n as f32) as i32).clamp(0, n as i32 - 1) as usize;
                order.swap(i, other);
            }
        }
        order
    };
    let (order_a, order_b) = (shuffle(a.len(), 10033, 100), shuffle(b.len(), 20003, 53));
    let ease = Ease::new(mix);
    let mut result = [Function::default(); CAPACITY];
    let mut total = 0.0f32;
    for (d, out) in result.iter_mut().enumerate() {
        let zero = [0.0; 7];
        let ra = if d < a.len() { a[order_a[d]] } else { zero };
        let rb = if d < b.len() { b[order_b[d]] } else { zero };
        let q = ease.mix(ra[0], rb[0]);
        total = if d == 0 { q } else { q + total };
        out.q = total;
        out.v = std::array::from_fn(|e| ease.mix(ra[e + 1], rb[e + 1]));
    }
    // the last row in use catches everything that remains
    let last = if (mix as f64) < 0.0001 {
        a.len()
    } else if mix as f64 > 0.9999 {
        b.len()
    } else {
        a.len().max(b.len())
    };
    result[last - 1].q = 5.0;
    result
}

struct Cloud {
    x: Vec<f32>,
    y: Vec<f32>,
    /// the random number that chose each point's row; it becomes the colour
    q: Vec<f32>,
}

struct Game {
    functions: [Function; CAPACITY],
    seed: i32,
    variant: [i32; 2],
    blend: Ease,
}

impl Game {
    /// -1 ..= 1
    fn random(&mut self) -> f32 {
        let v = random_1d(self.seed);
        self.seed = self.seed.wrapping_add(1);
        v
    }

    fn run(&mut self, cloud: &mut Cloud) {
        let mut first = Variant::new(self.variant[0]);
        let mut second = Variant::new(self.variant[1]);
        // a warp that doesn't count in the blend needn't be computed
        let use_first = self.blend.percent < 1.0;
        let use_second = self.blend.percent > 0.0;
        let mut x = self.random();
        let mut y = self.random();
        for i in 0..SKIP + POINTS {
            let choice = (self.random() + 1.0) * 0.5;
            let mut j = 0;
            while j < CAPACITY - 1 && choice > self.functions[j].q {
                j += 1;
            }
            let [a, b, c, d, e, f] = self.functions[j].v;
            let px = a * x + b * y + c;
            let py = d * x + e * y + f;
            let row = Row { xb: b, yb: e, xc: c, yc: f };
            let u = if use_first { first.apply(px, py, &row) } else { (px, py) };
            let v = if use_second { second.apply(px, py, &row) } else { (px, py) };
            x = self.blend.mix(u.0, v.0);
            y = self.blend.mix(u.1, v.1);
            if i >= SKIP {
                cloud.x[i - SKIP] = x;
                cloud.y[i - SKIP] = y;
                cloud.q[i - SKIP] = choice;
            }
        }
    }
}

fn remap_all(values: &mut [f32], from: (f32, f32), to: (f32, f32)) {
    for v in values {
        *v = to.0 + (to.1 - to.0) * (*v - from.0) / (from.1 - from.0);
    }
}

/// Add the points to the density and colour sums, spread over the four nearest pixels.
fn plot(cloud: &Cloud, w: i32, h: i32, density: &mut [f32], colour: &mut [f32]) {
    for ((&px, &py), &q) in cloud.x.iter().zip(&cloud.y).zip(&cloud.q) {
        let x0 = px.floor() as i32;
        let y0 = py.floor() as i32;
        let fx = px - x0 as f32;
        let fy = py - y0 as f32;
        let (x1, y1) = (x0.wrapping_add(1), y0.wrapping_add(1));
        // the weights are mirrored on purpose: the picture depends on it
        let corners = [(x0, y0, fx * fy), (x1, y0, (1.0 - fx) * fy), (x1, y1, (1.0 - fx) * (1.0 - fy)), (x0, y1, fx * (1.0 - fy))];
        for (x, y, weight) in corners {
            let (x, y) = (x % w, y % h);
            if x >= 0 && y >= 0 {
                let at = (y * w + x) as usize;
                density[at] += weight;
                colour[at] += weight * q;
            }
        }
    }
}

/// Colours by density (across) and row choice (down).
fn tone_map(colors: [Pixel; 3], background: Pixel) -> Vec<Pixel> {
    let rgb = |p: Pixel| [p.r as f32 / 255.0, p.g as f32 / 255.0, p.b as f32 / 255.0];
    let colors = colors.map(rgb);
    let background = rgb(background);
    let bump = |m: f32| (((m as f64 * PI) as f32).cos() + 1.0) as f64 * 0.5;
    let step = 1.0 / (TONES - 1) as f32;
    let mut map = Vec::with_capacity(TONES * TONES);
    for y in 0..TONES {
        let value = y as f32 * step * 2.0 - 1.0;
        // one bell per colour: top, middle and bottom
        let top = ((value + 1.0) as f64 * 0.7) as f32;
        let middle = (value as f64 * 1.5) as f32;
        let bottom = ((value - 1.0) as f64 * 0.7) as f32;
        let mix = [
            if top < 0.0 { 1.0 } else if top < 1.0 { bump(top) as f32 } else { 0.0 },
            if middle > -1.0 && middle < 1.0 { bump(middle) as f32 } else { 0.0 },
            if bottom > 0.0 || !(bottom > -1.0) { 0.0 } else { bump(bottom) as f32 },
        ];
        for x in 0..TONES {
            let fx = x as f32 * step;
            let mix = mix.map(|m| m * fx);
            let mut out = [0, 1, 2].map(|k| colors[0][k] * mix[0] + colors[1][k] * mix[1] + colors[2][k] * mix[2]);
            let total = mix[0] + mix[1] + mix[2];
            if total < 1.0 {
                let rest = 1.0 - total;
                for k in 0..3 {
                    out[k] += background[k] * rest;
                }
            }
            let [r, g, b] = out.map(|v| (if v > 1.0 { 1.0 } else { v } * 255.0) as i32);
            map.push(Pixel::new(r, g, b, (fx * 255.0) as i32));
        }
    }
    map
}

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    c.bitmaps(0, 0)?;
    let seed = c.int(2);
    let mix = c.float(5) / 100.0;
    let blend = Ease::new(c.float(6) / 100.0);
    let repeats = c.int(9).clamp(0, 100);
    let gamma = c.float(10) * 0.01;
    let contrast = c.float(11) * 0.01;
    let brightness = c.float(12) * 0.01;
    let tones = tone_map([c.pixel(13), c.pixel(14), c.pixel(15)], c.pixel(16));
    let mut zoom = c.float(17) / 100.0;
    let turn = (((-1.0 + 2.0 * (c.float(18) - -180.0) / 360.0) as f64) * PI) as f32;
    let padding = c.int(19) as f32;

    // The visible square, in pixels. It is moved far from zero so that wrapping never meets negative numbers.
    zoom *= 2.0;
    zoom *= zoom.abs() * 4.0;
    zoom += 0.5;
    let edge = |v: f32, size: i32| (((v as f64 + 0.5) as f32) + 100.0) * size as f32;
    let view_x = (edge(-zoom, w) + padding, edge(zoom, w) - padding);
    let view_y = (edge(-zoom, h) + padding, edge(zoom, h) - padding);

    let mut game = Game {
        functions: functions(c.int(3), c.int(4), mix, seed),
        seed: seed.wrapping_mul(1000),
        variant: [c.int(7), c.int(8)],
        blend,
    };
    if seed > 0 {
        game.random();
        game.random();
    }

    let n = w as usize * h as usize;
    let mut density = vec![0f32; n];
    let mut colour = vec![0f32; n];
    let mut cloud = Cloud { x: vec![0.0; POINTS], y: vec![0.0; POINTS], q: vec![0.0; POINTS] };
    let mut x_bounds = (100000.0f32, -100000.0f32);
    let mut y_bounds = (100000.0f32, -100000.0f32);
    let (sin, cos) = (turn.sin(), turn.cos());
    for round in 0..=repeats {
        game.run(&mut cloud);
        if round == 0 {
            // every round uses the frame found by the first
            let bounds = |values: &[f32], mut b: (f32, f32)| {
                for &v in values {
                    if v < b.0 {
                        b.0 = v;
                    }
                    if v > b.1 {
                        b.1 = v;
                    }
                }
                b
            };
            x_bounds = bounds(&cloud.x, x_bounds);
            y_bounds = bounds(&cloud.y, y_bounds);
        }
        remap_all(&mut cloud.x, x_bounds, (-1.0, 1.0));
        remap_all(&mut cloud.y, y_bounds, (-1.0, 1.0));
        for (x, y) in cloud.x.iter_mut().zip(cloud.y.iter_mut()) {
            let (dx, dy) = (*x, *y);
            *x = dy * sin + dx * cos;
            *y = dy * cos - dx * sin;
        }
        remap_all(&mut cloud.x, (-1.0, 1.0), view_x);
        remap_all(&mut cloud.y, (-1.0, 1.0), view_y);
        plot(&cloud, w, h, &mut density, &mut colour);
    }

    let mut densest = 0.0f32;
    for &v in &density {
        if v > densest {
            densest = v;
        }
    }
    let normal = if (densest as f64) < 0.001 { 1.0 } else { 1.0 / densest };

    let mut bmp = Bitmap::new(w, h);
    let empty = tones[0];
    for ((p, &a), &sum) in bmp.px.iter_mut().zip(&density).zip(&colour) {
        if a == 0.0 {
            *p = empty;
            continue;
        }
        let row = if a as f64 > 0.001 { sum / a } else { sum };
        // gamma, contrast and brightness; then pixels hit by less than one point are dimmed
        let mut v = (a * normal).powf(gamma);
        v -= 0.5;
        v *= contrast;
        v += 0.5;
        v += brightness;
        if v > 1.0 {
            v = 1.0;
        }
        v *= if a > 1.0 { 1.0 } else { a };
        let across = ((v * TONES as f32) as i32).clamp(0, TONES as i32 - 1) as usize;
        let down = ((row * TONES as f32) as i32).clamp(0, TONES as i32 - 1) as usize;
        *p = tones[down * TONES + across];
    }
    Ok(bmp.into())
}
