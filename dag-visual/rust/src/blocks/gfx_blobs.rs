//! Meta Balls: drops that melt into each other when they come close.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let count = c.int(2).clamp(1, 100);
    let big = c.float(3) * 0.01;
    let look = c.item(4);
    let time = c.float(5) * 0.01;
    let sticky = 1.0 + c.float(6) * 0.03;
    let (one, two, back) = (color(c, 7), color(c, 8), color(c, 9));
    let seed = c.int(10);
    let short = w.min(h) as f32;
    let tau = std::f32::consts::TAU;
    let balls: Vec<(f32, f32, f32, f32)> = (0..count)
        .map(|i| {
            let u = |k: i32| unit(hash(seed, i, k));
            let r = short * big * (0.10 + 0.16 * u(1) * u(1)) * (12.0 / count as f32).powf(0.25);
            // a closed path, so that Time 100 looks like Time 0
            let (fx, fy) = ((u(2) * 2.0) as i32 + 1, (u(3) * 2.0) as i32 + 1);
            let x = w as f32 * (0.5 + 0.40 * (time * tau * fx as f32 + u(4) * tau).sin());
            let y = h as f32 * (0.5 + 0.40 * (time * tau * fy as f32 + u(5) * tau).cos());
            (x, y, r, u(6))
        })
        .collect();
    let n = (w * h) as usize;
    let mut f = vec![[0.0f32; 2]; n];
    for (bx, by, r, t) in &balls {
        let reach = r * sticky * 1.7;
        for y in ((by - reach) as i32).max(0)..((by + reach) as i32 + 1).min(h) {
            for x in ((bx - reach) as i32).max(0)..((bx + reach) as i32 + 1).min(w) {
                let d = ((x as f32 + 0.5 - bx).powi(2) + (y as f32 + 0.5 - by).powi(2)) / (reach * reach);
                if d < 1.0 {
                    let k = (1.0 - d).powi(3);
                    let q = &mut f[(y * w + x) as usize];
                    q[0] += k;
                    q[1] += k * t;
                }
            }
        }
    }
    // at the edge of a single ball
    let limit = (1.0f32 - 1.0 / (sticky * 1.7).powi(2)).powi(3);
    let at = |x: i32, y: i32| f[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
    let mut out = Vec::with_capacity(n);
    for y in 0..h {
        for x in 0..w {
            let q = f[(y * w + x) as usize];
            let (gx, gy) = ((at(x + 1, y) - at(x - 1, y)) * 0.5, (at(x, y + 1) - at(x, y - 1)) * 0.5);
            let g = gx.hypot(gy).max(1e-5);
            let d = (q[0] - limit) / g;
            let on = (d + 0.5).clamp(0.0, 1.0);
            let base = blend(one, two, if q[0] > 0.0 { smooth(0.15, 0.85, q[1] / q[0]) } else { 0.0 });
            let p = match look {
                1 => {
                    // round like a drop: steep at the edge and flat in the middle
                    let up = ((q[0] - limit) / (1.0 - limit) * 1.1).clamp(0.0, 1.0);
                    let tilt = (1.0 - up).powf(1.4).min(0.99);
                    let (nx, ny, nz) = (-gx / g * tilt, -gy / g * tilt, (1.0 - tilt * tilt).sqrt());
                    let l = (nx * -0.42 + ny * -0.58 + nz * 0.70).max(0.0);
                    let spot = (nx * -0.24 + ny * -0.34 + nz * 0.91).max(0.0).powi(70);
                    let rim = (1.0 - nz).powi(3) * 0.35 * (0.5 + 0.5 * ny);
                    blend(lit(base, 0.22 + 0.85 * l + rim), [255.0, 255.0, 255.0, 255.0], (spot * 0.85).min(1.0) * base[3] / 255.0)
                }
                2 => {
                    // rings around the drops
                    let v = (q[0] / limit).max(1e-4).ln() * 2.2;
                    if (v.floor() as i32).rem_euclid(2) == 0 { one } else { two }
                }
                3 => {
                    // lava lamp: lit from below
                    let up = ((q[0] - limit) / (1.0 - limit)).clamp(0.0, 1.0);
                    lit(blend(one, two, (y as f32 / h as f32) * 0.75 + up * 0.35), 0.72 + 0.5 * y as f32 / h as f32 + up * 0.25 - (1.0 - up).powi(6) * 0.25)
                }
                _ => base,
            };
            if look == 2 {
                out.push(p);
                continue;
            }
            let mut b = back;
            if look == 3 {
                b = lit(back, 0.65 + 0.7 * (y as f32 / h as f32).powi(2));
                // the wax lights up the water around it
                b = blend(b, blend(one, two, 0.6), (q[0] / limit).min(1.0).powi(2) * 0.35 * b[3] / 255.0);
            }
            out.push(blend(b, p, on));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
