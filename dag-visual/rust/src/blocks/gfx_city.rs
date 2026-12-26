//! City: crack lines grow from seeds, branching at right angles and stopping when they meet another line.
use super::gfx_dot::random_1d;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{deg2rad, modulo};

/// A grid value above this means no crack; other values are the direction of the crack, in degrees.
const EMPTY: i32 = 10001;

#[derive(Clone, Copy, Default)]
struct Agent {
    used: bool,
    x: f32,
    y: f32,
    angle: f32,
}

impl Agent {
    fn advance(&mut self, length: f32) {
        if self.used {
            let radians = deg2rad(self.angle);
            self.x += length * radians.cos();
            self.y += length * radians.sin();
        }
    }
}

struct City {
    w: i32,
    h: i32,
    grid: Vec<i32>,
    /// position in the random sequence
    seed: i32,
    /// points probed while looking for cracks
    probes: u64,
}

/// A tiny or sparse image can make nearly every search fail; this bounds the total time spent searching.
const MAX_PROBES: u64 = 100_000_000;

impl City {
    /// -1 ..= 1
    fn random(&mut self) -> f32 {
        let v = random_1d(self.seed);
        self.seed = self.seed.wrapping_add(1);
        v
    }
    /// 0 ..= 1
    fn random_unit(&mut self) -> f32 {
        (self.random() + 1.0) * 0.5
    }
    fn random_point(&mut self) -> (i32, i32) {
        let x = (self.random_unit() * (self.w as f32 - 0.9)) as i32;
        let y = (self.random_unit() * (self.h as f32 - 0.9)) as i32;
        (modulo(x, self.w), modulo(y, self.h))
    }
    fn inside(&self, x: i32, y: i32) -> bool {
        x >= 0 && x < self.w && y >= 0 && y < self.h
    }

    /// Start a new branch at a random point of an existing crack, roughly perpendicular to it.
    fn restart(&mut self) -> Agent {
        for _ in 0..1000 {
            if self.probes >= MAX_PROBES {
                break;
            }
            self.probes += 1;
            let (x, y) = self.random_point();
            let direction = self.grid[(y * self.w + x) as usize];
            if direction >= 360 {
                continue;
            }
            let turn = 90.0 + self.random() * 2.0;
            let mut angle = direction as f32;
            angle += if self.random() < 0.0 { turn } else { -turn };
            let mut agent = Agent { used: true, x: x as f32, y: y as f32, angle: angle % 360.0 };
            agent.advance(0.61);
            return agent;
        }
        Agent::default()
    }
}

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    c.bitmaps(0, 0)?;
    let crack_seed = c.int(2).wrapping_mul(1000).wrapping_add(9298);
    let rotation = c.int(3);
    let density = c.float(4);
    let initial = c.int(5).max(1);
    let capacity = c.int(6).clamp(3, 1000) as usize;
    let amount = c.float(7);
    let iteration_seed = c.int(8).wrapping_mul(10000).wrapping_add(234234);
    let tile = c.item(9) == 0;
    let noise = 2.0 * c.float(10) / 100.0;

    // cracks per 400 x 400 pixels grow exponentially with the density slider
    let v = 4.0 * density / 100.0;
    let v = (v * 8.0f32.ln()).exp();
    let cracks = ((((w * h) as f32 * v / 160000.0) as i32).saturating_add(16)).clamp(0, 1_000_000);
    let mut v = 1.0 + 4.0 * amount / 100.0;
    if v as f64 > 0.05 {
        v = ((10000.0 * v.ln()) as f64 / 5.0f64.ln()) as f32;
    }
    let iterations = (v as i32).clamp(0, 20000);

    let mut city = City { w, h, grid: vec![EMPTY; (w * h) as usize], seed: 0, probes: 0 };
    let mut agents: Vec<Agent> = Vec::with_capacity(capacity);
    for i in 0..cracks {
        city.seed = crack_seed.wrapping_add(i).wrapping_mul(10).wrapping_add(34);
        let (x, y) = city.random_point();
        let direction = ((city.random_unit() * 359.1) as i32).wrapping_add(rotation);
        city.grid[(y * w + x) as usize] = modulo(direction, 360);
        if i < initial && agents.len() < capacity {
            agents.push(Agent { used: true, x: x as f32, y: y as f32, angle: direction as f32 });
        }
    }

    let mut bmp = Bitmap::filled(w, h, Pixel::new(255, 255, 255, 255));
    city.seed = iteration_seed;
    for _ in 0..iterations {
        let mut j = 0;
        while j < agents.len() {
            let mut agent = agents[j];
            if !agent.used {
                agents[j] = city.restart();
                j += 1;
                continue;
            }
            agent.advance(0.42);
            // the first few agents wander the most
            let wobble: f32 = match j {
                0..=1 => 5.0,
                2..=3 => 4.0,
                4..=7 => 3.0,
                8..=15 => 2.0,
                _ => 1.0,
            };
            agent.angle = (agent.angle + city.random() * (wobble * noise)) % 360.0;

            let (x, y, direction) = (agent.x, agent.y, agent.angle);
            let mut cx = (x + city.random() * 0.33) as i32;
            let mut cy = (y + city.random() * 0.33) as i32;
            if tile {
                cx = modulo(cx, w);
                cy = modulo(cy, h);
            }
            let stop = if !city.inside(cx, cy) {
                true
            } else {
                let cell = &mut city.grid[(cy * w + cx) as usize];
                let difference = (*cell as f32 - direction).abs();
                if *cell > 10000 || difference < 5.0 {
                    *cell = direction as i32;
                    false
                } else {
                    difference > 2.0
                }
            };
            if stop {
                agent = city.restart();
                if agents.len() < capacity {
                    let branch = city.restart();
                    agents.push(branch);
                }
            }
            if tile {
                agent.x = (agent.x as f64 % w as f64) as f32;
                agent.y = (agent.y as f64 % h as f64) as f32;
            }
            agents[j] = agent;

            let (mut px, mut py) = (x as i32, y as i32);
            if tile {
                px = modulo(px, w);
                py = modulo(py, h);
            }
            if city.inside(px, py) {
                bmp.px[(py * w + px) as usize] = Pixel::default();
            }
            j += 1;
        }
    }
    Ok(bmp.into())
}
