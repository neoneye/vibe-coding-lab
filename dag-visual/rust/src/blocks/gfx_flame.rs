//! Fractal Flame: a point jumps millions of times between a few curved mirrors and leaves light where it lands.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let seed = c.int(2);
    let mirrors = c.int(3).clamp(2, 6) as usize;
    let shape = c.item(4);
    let turns = c.int(5).clamp(1, 12);
    let zoom = c.float(6) * 0.01;
    let points = (c.float(7) * 1e6).clamp(1e4, 3e7) as i32;
    let bright = c.float(8) * 0.01;
    let gamma = 1.0 / (1.0 + c.float(9) * 0.03);
    let inks: [[f32; 3]; 3] = std::array::from_fn(|i| { let p = color(c, 10 + i); [p[0], p[1], p[2]].map(|v| v / 255.0) });
    let back = color(c, 13);
    let morph = c.float(14) * 0.01;
    struct Mirror {
        a: [f32; 6],
        kind: [usize; 2],
        mix: f32,
        tone: f32,
    }
    let tau = std::f32::consts::TAU;
    let make = |s: i32| -> Vec<Mirror> {
        let mut r = Rng::new(s);
        (0..mirrors)
            .map(|i| {
                // turned, a little squeezed, and always smaller than before
                let (a, b) = (r.unit() * tau, (r.unit() - 0.5) * 1.6);
                let (p, q) = (0.45 + r.unit() * 0.5, 0.45 + r.unit() * 0.5);
                let pick = |r: &mut Rng| if shape == 0 { 1 + r.below(11) as usize } else { shape };
                Mirror {
                    a: [p * a.cos(), -q * (a + b).sin(), (r.unit() - 0.5) * 2.2, p * a.sin(), q * (a + b).cos(), (r.unit() - 0.5) * 2.2],
                    kind: [pick(&mut r), if r.unit() < 0.5 { 0 } else { pick(&mut r) }],
                    mix: 0.25 + r.unit() * 0.6,
                    tone: i as f32 / (mirrors - 1) as f32,
                }
            })
            .collect()
    };
    let mut list = make(seed);
    for (i, m) in list.iter_mut().enumerate() {
        // Morph turns the mirrors against each other
        let t = morph * tau * if i % 2 == 0 { 1.0 } else { -1.0 };
        let (s, k) = t.sin_cos();
        let [a, b, c, d, e, f] = m.a;
        m.a = [a * k - b * s, a * s + b * k, c, d * k - e * s, d * s + e * k, f];
    }
    let bend = |kind: usize, x: f32, y: f32| -> (f32, f32) {
        let r2 = x * x + y * y + 1e-9;
        match kind {
            1 => (x.sin(), y.sin()),
            2 => (x / r2, y / r2),
            3 => { let (s, c) = r2.sin_cos(); (x * s - y * c, x * c + y * s) }
            4 => { let r = r2.sqrt(); ((x - y) * (x + y) / r, 2.0 * x * y / r) }
            5 => { let r = r2.sqrt(); (x.atan2(y) / std::f32::consts::PI, r - 1.0) }
            6 => { let r = r2.sqrt(); let t = x.atan2(y); (r * (t + r).sin(), r * (t - r).cos()) }
            7 => { let r = r2.sqrt(); let t = x.atan2(y) / std::f32::consts::PI; let (s, c) = (r * std::f32::consts::PI).sin_cos(); (t * s, t * c) }
            8 => { let r = r2.sqrt(); let t = x.atan2(y); ((t.cos() + r.sin()) / r, (t.sin() - r.cos()) / r) }
            9 => { let r = r2.sqrt(); let t = x.atan2(y); (t.sin() / r, r * t.cos()) }
            10 => { let k = 4.0 / (r2 + 4.0); (x * k, y * k) }
            11 => { let r = r2.sqrt(); let k = 2.0 / (r + 1.0); (y * k, x * k) }
            _ => (x, y),
        }
    };
    let mut r = Rng::new(seed ^ 0x51ab);
    let (mut x, mut y, mut t) = (0.1f32, 0.2f32, 0.5f32);
    let step = |r: &mut Rng, x: &mut f32, y: &mut f32, t: &mut f32| {
        let m = &list[r.below(mirrors as i32) as usize];
        let (u, v) = (m.a[0] * *x + m.a[1] * *y + m.a[2], m.a[3] * *x + m.a[4] * *y + m.a[5]);
        let p = bend(m.kind[0], u, v);
        let q = if m.kind[1] == 0 { (u, v) } else { bend(m.kind[1], u, v) };
        (*x, *y) = (p.0 * m.mix + q.0 * (1.0 - m.mix), p.1 * m.mix + q.1 * (1.0 - m.mix));
        *t = (*t + m.tone) * 0.5;
        if !(x.abs() < 1e4 && y.abs() < 1e4) {
            (*x, *y) = (r.unit() - 0.5, r.unit() - 0.5);
        }
    };
    // a first look decides where the camera stands
    let (mut xs, mut ys) = (Vec::new(), Vec::new());
    for i in 0..12_000 {
        step(&mut r, &mut x, &mut y, &mut t);
        if i > 50 {
            xs.push(x);
            ys.push(y);
        }
    }
    xs.sort_unstable_by(f32::total_cmp);
    ys.sort_unstable_by(f32::total_cmp);
    let q = |v: &[f32], t: f32| v[((v.len() - 1) as f32 * t) as usize];
    let (cx, cy, mut half) = if turns > 1 {
        let mut far: Vec<f32> = xs.iter().chain(&ys).map(|v| v.abs()).collect();
        far.sort_unstable_by(f32::total_cmp);
        (0.0, 0.0, q(&far, 0.97) * 1.25)
    } else {
        ((q(&xs, 0.03) + q(&xs, 0.97)) * 0.5, (q(&ys, 0.03) + q(&ys, 0.97)) * 0.5, 0.0f32)
    };
    if turns == 1 {
        let (rx, ry) = ((q(&xs, 0.97) - q(&xs, 0.03)) * 0.5, (q(&ys, 0.97) - q(&ys, 0.03)) * 0.5);
        half = (rx / (w as f32 / h as f32).max(0.01)).max(ry) * 1.2;
    }
    let k = h as f32 * 0.5 / half.max(1e-3) * zoom;
    let spin: Vec<(f32, f32)> = (0..turns).map(|i| (i as f32 / turns as f32 * tau).sin_cos()).collect();
    let mut sum = vec![[0.0f32; 4]; (w * h) as usize];
    for _ in 0..points {
        step(&mut r, &mut x, &mut y, &mut t);
        let (mut u, mut v) = (x - cx, y - cy);
        if turns > 1 {
            let (s, c) = spin[r.below(turns) as usize];
            (u, v) = (u * c - v * s, u * s + v * c);
        }
        let (px, py) = (u * k + w as f32 * 0.5, v * k + h as f32 * 0.5);
        if px >= 0.0 && py >= 0.0 && px < w as f32 && py < h as f32 {
            let p = &mut sum[(py as i32 * w + px as i32) as usize];
            let f = t * 2.0;
            let c = if f < 1.0 { blend(inks[0], inks[1], f) } else { blend(inks[1], inks[2], f - 1.0) };
            p[0] += c[0];
            p[1] += c[1];
            p[2] += c[2];
            p[3] += 1.0;
        }
    }
    // thin places are smoothed, since few points landed there
    let mut soft = sum.clone();
    soften(&mut soft, w, h, 1.6);
    let mut wide = soft.clone();
    soften(&mut wide, w, h, 4.0);
    let mean = points as f32 / sum.len() as f32;
    let full = (1.0 + 60.0 * bright).ln();
    let out: Vec<Rgba> = (0..sum.len())
        .map(|i| {
            let a = smooth(2.0, 14.0, soft[i][3]);
            let b = smooth(0.4, 4.0, wide[i][3]);
            let q = blend(blend(wide[i], soft[i], b), sum[i], a);
            if q[3] <= 0.0 {
                return back;
            }
            // brightness follows the logarithm of the number of points
            let l = ((1.0 + q[3] / mean * 9.0 * bright).ln() / full).min(1.6).powf(gamma);
            let f = |k: usize| { let c = q[k] / q[3]; (c * l + (l - 1.0).max(0.0) * 0.6).min(1.0) * 255.0 };
            let p = [f(0), f(1), f(2)];
            over([p[0], p[1], p[2], p[0].max(p[1]).max(p[2]).max(l.min(1.0) * 255.0 * 0.6)], back)
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
