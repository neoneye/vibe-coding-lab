//! Smoke: warm air rises, curls and carries the smoke along. A small wind tunnel, computed step by step.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, given) = canvas(c)?;
    let time = c.int(2).clamp(1, 600);
    let rise = c.float(3) * 0.01;
    let curl = c.float(4) * 0.01;
    let wind = c.float(5) * 0.01;
    let fade = c.float(6) * 0.01;
    let source = c.float(7) * 0.01;
    let cell = c.int(8).clamp(2, 16);
    let (thin, thick, back) = (color(c, 9), color(c, 10), color(c, 11));
    let seed = c.int(12);
    let (gw, gh) = ((w / cell).max(8) as usize, (h / cell).max(8) as usize);
    let n = gw * gh;
    // where smoke comes from: the bright parts of the picture, or a fire at the lower edge
    let from: Vec<f32> = match &given {
        Some(b) => {
            let mut t = vec![0.0f32; n];
            let mut m = vec![0.0f32; n];
            for y in 0..h {
                for x in 0..w {
                    let i = (y as usize * gh / h as usize) * gw + x as usize * gw / w as usize;
                    let p = b.px[(y * w + x) as usize];
                    t[i] += light(p) * p.a as f32 / 255.0;
                    m[i] += 1.0;
                }
            }
            t.iter().zip(&m).map(|(a, b)| (a / b.max(1.0) - 0.15).max(0.0) * 1.2).collect()
        }
        None => (0..n)
            .map(|i| {
                let (x, y) = ((i % gw) as f32 / gw as f32 - 0.5, (i / gw) as f32 / gh as f32);
                let r = 0.02 + source * 0.35;
                (1.0 - ((x * gw as f32 / gh as f32 / r).powi(2) + ((y - 0.95) / 0.03).powi(2))).max(0.0)
            })
            .collect(),
    };
    let (mut u, mut v, mut d) = (vec![0.0f32; n], vec![0.0f32; n], vec![0.0f32; n]);
    let (mut a, mut b) = (vec![0.0f32; n], vec![0.0f32; n]);
    let (mut p, mut spin, mut div) = (vec![0.0f32; n], vec![0.0f32; n], vec![0.0f32; n]);
    let read = |f: &[f32], x: f32, y: f32| {
        let x = x.clamp(0.0, (gw - 1) as f32 - 0.001);
        let y = y.clamp(0.0, (gh - 1) as f32 - 0.001);
        let (i, j) = (x as usize, y as usize);
        let (s, t) = (x - i as f32, y - j as f32);
        let k = j * gw + i;
        (f[k] * (1.0 - s) + f[k + 1] * s) * (1.0 - t) + (f[k + gw] * (1.0 - s) + f[k + gw + 1] * s) * t
    };
    // cells per step, so that Time means the same for every cell size
    let step = gh as f32 / 170.0;
    let ease = 1.0 - fade * 0.03;
    for t in 0..time {
        for y in 1..gh - 1 {
            for x in 1..gw - 1 {
                let i = y * gw + x;
                spin[i] = (v[i + 1] - v[i - 1] - u[i + gw] + u[i - gw]) * 0.5;
            }
        }
        for y in 2..gh - 2 {
            for x in 2..gw - 2 {
                let i = y * gw + x;
                // eddies that the coarse grid would lose are made a little stronger
                let (gx, gy) = (spin[i + 1].abs() - spin[i - 1].abs(), spin[i + gw].abs() - spin[i - gw].abs());
                let l = gx.hypot(gy) + 1e-4;
                u[i] += gy / l * spin[i] * curl * 0.55;
                v[i] -= gx / l * spin[i] * curl * 0.55;
            }
        }
        for y in 0..gh {
            // the wind changes a little all the time
            let gust = (noise(seed, t as f32 * 0.05, y as f32 / gh as f32 * 4.0) - 0.5) * 0.05 * step;
            for x in 0..gw {
                let i = y * gw + x;
                if from[i] > 0.0 {
                    let q = 0.55 + 0.9 * noise(seed + 1, x as f32 / step * 0.12 + 5.0, t as f32 * 0.16);
                    d[i] = d[i].max((from[i] * q).min(1.0));
                }
                v[i] -= d[i] * rise * 0.14 * step;
                u[i] += (wind * step * 0.9 - u[i]) * 0.012 + gust * d[i];
            }
        }
        // removes what would squeeze the air
        for y in 1..gh - 1 {
            for x in 1..gw - 1 {
                let i = y * gw + x;
                div[i] = (u[i + 1] - u[i - 1] + v[i + gw] - v[i - gw]) * 0.5;
            }
        }
        for _ in 0..12 {
            for parity in 0..2 {
                for y in 1..gh - 1 {
                    let mut x = 1 + (y + parity) % 2;
                    while x < gw - 1 {
                        let i = y * gw + x;
                        let q = (p[i - 1] + p[i + 1] + p[i - gw] + p[i + gw] - div[i]) * 0.25;
                        p[i] += (q - p[i]) * 1.6;
                        x += 2;
                    }
                }
            }
        }
        for y in 1..gh - 1 {
            for x in 1..gw - 1 {
                let i = y * gw + x;
                u[i] -= (p[i + 1] - p[i - 1]) * 0.5;
                v[i] -= (p[i + gw] - p[i - gw]) * 0.5;
            }
        }
        for y in 0..gh {
            for x in 0..gw {
                let i = y * gw + x;
                let (sx, sy) = (x as f32 - u[i], y as f32 - v[i]);
                a[i] = read(&u, sx, sy) * 0.998;
                b[i] = read(&v, sx, sy) * 0.998;
                div[i] = read(&d, sx, sy) * ease;
            }
        }
        std::mem::swap(&mut u, &mut a);
        std::mem::swap(&mut v, &mut b);
        std::mem::swap(&mut d, &mut div);
    }
    let grid: Vec<[f32; 1]> = d.iter().map(|v| [*v]).collect();
    let shade: Vec<[f32; 1]> = (0..n).map(|i| [if i % gw > 1 && i > gw * 2 { grid[i][0] - grid[i - gw - 1][0] } else { 0.0 }]).collect();
    let (kx, ky) = (gw as f32 / w as f32, gh as f32 / h as f32);
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            // a rounded step between the cells, which hides the grid
            let e = |t: f32| { let (i, f) = (t.floor(), t - t.floor()); i + f * f * (3.0 - 2.0 * f) * 0.6 + f * 0.4 };
            let (sx, sy) = (e(((x as f32 + 0.5) * kx - 0.5).max(0.0)), e(((y as f32 + 0.5) * ky - 0.5).max(0.0)));
            let q = sample(&grid, gw as i32, gh as i32, sx, sy)[0].clamp(0.0, 1.0);
            let on = 1.0 - (1.0 - q).powi(2);
            let l = 1.0 + sample(&shade, gw as i32, gh as i32, sx, sy)[0] * 1.6;
            let ink = lit(blend(thin, thick, q), l.clamp(0.4, 1.5));
            out.push(over(ink.map(|v| v * on), back));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
