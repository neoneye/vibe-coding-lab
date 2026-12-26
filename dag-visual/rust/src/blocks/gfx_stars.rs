//! Stars: a night sky with a band of dust and distant stars across it.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let count = c.int(2).clamp(0, 100_000);
    let size = c.float(3) * 0.01;
    let tint = c.float(4) * 0.01;
    let spikes = c.float(5) * 0.01;
    let band = c.float(6) * 0.01;
    let turn = c.float(7).to_radians();
    let dust = c.float(8) * 0.01;
    let (sky, glow, mist) = (color(c, 9), color(c, 10), color(c, 11));
    let seed = c.int(12);
    let unit_len = w.min(h) as f32;
    let (dx, dy) = (turn.cos(), turn.sin());
    let k = 3.0 / unit_len;
    let place = |x: f32, y: f32| {
        let (x, y) = ((x - w as f32 * 0.5) * k, (y - h as f32 * 0.5) * k);
        (x * dx + y * dy, y * dx - x * dy)
    };
    // how strong the band is here, and how much dust lies in front of it
    let milk = |x: f32, y: f32, n: i32| {
        let (a, b) = place(x, y);
        let bend = slopes(seed + 1, a * 0.4 + 64.0, 0.5, 4096, 4096) * 0.35;
        let cloud = layers(seed + 2, a + 64.0, b * 1.3 + 64.0, 4096, 4096, n, 0.6);
        let q = (b - bend) / (0.5 + cloud * 0.14);
        let body = (-q * q).exp() * (0.75 + cloud * 0.5).max(0.0);
        let lane = layers(seed + 3, a * 1.1 + 64.0, b * 2.6 + 64.0, 4096, 4096, n, 0.62);
        let hide = smooth(0.0, 0.7, lane + 0.45 - (q * 1.7).abs()) * dust;
        (body, hide)
    };
    let field = coarse(w, h, 2, |x, y| {
        if band <= 0.0 {
            return [0.0; 2];
        }
        let (a, b) = milk(x, y, 6);
        [a, b]
    });
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let [body, hide] = field(x, y);
            let v = body * band * (1.0 - hide * 0.85);
            let tone = blend(mist, glow, smooth(0.15, 0.95, body));
            let mut p = sky;
            let sparkle = 0.8 + 0.4 * unit(hash(seed + 9, x, y));
            for i in 0..3 {
                p[i] += tone[i] * v * 0.75 * sparkle;
            }
            p[3] = (p[3] + tone[3] * v * 0.75).min(255.0);
            out.push(p);
        }
    }
    let mut r = Rng::new(seed);
    for _ in 0..count {
        let (mut x, mut y) = (r.unit() * w as f32, r.unit() * h as f32);
        if band > 0.0 && r.unit() < 0.7 {
            // look around for a place in the band
            for _ in 0..4 {
                let [body, hide] = field((x as i32).min(w - 1), (y as i32).min(h - 1));
                if r.unit() < body * (1.0 - hide) + 0.12 {
                    break;
                }
                (x, y) = (r.unit() * w as f32, r.unit() * h as f32);
            }
        }
        // few stars are bright and many are faint
        let power = (0.0016 / (r.unit() + 0.0016)).powf(0.72) * 9.0 * size * size.max(0.3);
        let warm = (r.unit() - 0.5) * 2.0 * tint;
        let hue = [1.0 + warm * 0.45, 1.0 - warm.abs() * 0.12, 1.0 - warm * 0.5];
        let core = 0.55 + 0.5 * power.sqrt().min(3.0) * size.min(2.0) * 0.6;
        let reach = (core * 3.0 + power.min(6.0) * 2.0).ceil().min(40.0) as i32;
        let arms = if power > 2.0 { spikes * power.min(6.0) } else { 0.0 };
        let long = if arms > 0.0 { reach.max((arms * unit_len * 0.012) as i32) } else { reach };
        let (xi, yi) = (x as i32, y as i32);
        for yy in (yi - long).max(0)..=(yi + long).min(h - 1) {
            for xx in (xi - long).max(0)..=(xi + long).min(w - 1) {
                let (ex, ey) = (xx as f32 + 0.5 - x, yy as f32 + 0.5 - y);
                if (ex.abs() > reach as f32 || ey.abs() > reach as f32) && ex.abs().min(ey.abs()) > 2.0 {
                    continue;
                }
                let d = ex * ex + ey * ey;
                let mut v = (-d / (2.0 * core * core)).exp() * power.min(2.5) + power * 0.05 / (1.0 + d * 0.6) * smooth(reach as f32, 0.0, d.sqrt());
                if arms > 0.0 {
                    let arm = |a: f32, b: f32| (-b * b * 2.2).exp() * (1.0 - a.abs() / long as f32).max(0.0).powi(3);
                    v += (arm(ex, ey) + arm(ey, ex)) * arms * 0.35;
                }
                let p = &mut out[(yy * w + xx) as usize];
                for i in 0..3 {
                    p[i] += v * 255.0 * hue[i];
                }
                p[3] = (p[3] + v * 255.0).min(255.0);
            }
        }
    }
    for p in &mut out {
        for i in 0..3 {
            p[i] = p[i].min(p[3]);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
