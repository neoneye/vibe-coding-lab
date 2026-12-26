//! Reaction: two substances that react and spread (the Gray-Scott model). Spots, stripes and corals grow by themselves.
use super::tools::*;
use crate::ctx::*;

/// Feed and kill rates that give the patterns in the menu.
const RATES: [(f32, f32); 7] = [(0.0367, 0.0649), (0.0545, 0.062), (0.029, 0.057), (0.039, 0.058), (0.046, 0.0632), (0.018, 0.051), (0.014, 0.054)];

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let scale = c.float(2).clamp(1.0, 16.0);
    let (feed, kill) = RATES[c.item(3).min(6)];
    let (feed, kill) = (feed + c.float(4) * 0.0001, kill + c.float(5) * 0.00005);
    let seeds = c.int(7).clamp(1, 2000);
    let edge = (c.float(8) * 0.01).clamp(0.0, 1.0);
    let (one, two) = (color(c, 9), color(c, 10));
    let mut r = Rng::new(c.int(11));
    let (gw, gh) = (((w as f32 / scale) as usize).clamp(4, 2048), ((h as f32 / scale) as usize).clamp(4, 2048));
    // the work is limited, so that a small cell and a late time can't freeze the page
    let steps = c.int(6).clamp(0, 20000);
    let most = (400_000_000 / (gw * gh)) as i32;
    if steps > most {
        c.warn(format!("{} stopped at time {most}. A larger Scale gets further.", c.label));
    }
    // one more cell on every side, filled from the opposite side
    let row = gw + 2;
    let mut a = vec![1.0f32; row * (gh + 2)];
    let mut b = vec![0.0f32; row * (gh + 2)];
    if let Some(p) = &picture {
        for y in 0..gh {
            for x in 0..gw {
                let (px, py) = ((x as f32 + 0.5) * w as f32 / gw as f32, (y as f32 + 0.5) * h as f32 / gh as f32);
                if light(p.px[(py as i32).min(h - 1) as usize * w as usize + (px as usize).min(w as usize - 1)]) > 0.5 {
                    a[(y + 1) * row + x + 1] = 0.5;
                    b[(y + 1) * row + x + 1] = 0.2 + 0.1 * r.unit();
                }
            }
        }
    } else {
        for _ in 0..seeds {
            let (sx, sy) = (r.below(gw as i32) as usize, r.below(gh as i32) as usize);
            for y in 0..5.min(gh) {
                for x in 0..5.min(gw) {
                    let i = ((sy + y) % gh + 1) * row + (sx + x) % gw + 1;
                    a[i] = 0.5;
                    b[i] = 0.25 + 0.1 * r.unit();
                }
            }
        }
    }
    let (mut a2, mut b2) = (a.clone(), b.clone());
    for _ in 0..steps.min(most) {
        for g in [&mut a, &mut b] {
            g.copy_within(row * gh..row * (gh + 1), 0);
            g.copy_within(row..row * 2, row * (gh + 1));
            for y in 0..gh + 2 {
                g[y * row] = g[y * row + gw];
                g[y * row + gw + 1] = g[y * row + 1];
            }
        }
        for y in 1..=gh {
            let s = y * row;
            let line = |g: &[f32], out: &mut [f32]| {
                let (up, mid, low) = (&g[s - row..s], &g[s..s + row], &g[s + row..s + 2 * row]);
                for x in 1..=gw {
                    out[x] = (up[x] + low[x] + mid[x - 1] + mid[x + 1]) * 0.2 + (up[x - 1] + up[x + 1] + low[x - 1] + low[x + 1]) * 0.05 - mid[x];
                }
            };
            line(&a, &mut a2[s..s + row]);
            line(&b, &mut b2[s..s + row]);
            let (ma, mb) = (&a[s..s + row], &b[s..s + row]);
            let (na, nb) = (&mut a2[s..s + row], &mut b2[s..s + row]);
            for x in 1..=gw {
                let (p, q) = (ma[x], mb[x]);
                let m = p * q * q;
                na[x] = p + na[x] - m + feed * (1.0 - p);
                nb[x] = q + nb[x] * 0.5 + m - (kill + feed) * q;
            }
        }
        std::mem::swap(&mut a, &mut a2);
        std::mem::swap(&mut b, &mut b2);
    }
    let mut grid: Vec<[f32; 1]> = Vec::with_capacity(gw * gh);
    for y in 1..=gh {
        grid.extend(b[y * row + 1..y * row + 1 + gw].iter().map(|v| [*v]));
    }
    let soft = 0.16 * (1.0 - edge) + 0.02;
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let (px, py) = ((x as f32 + 0.5) * gw as f32 / w as f32 - 0.5, (y as f32 + 0.5) * gh as f32 / h as f32 - 0.5);
            let (xi, yi) = (px.floor(), py.floor());
            // a rounded curve between the cells hides the grid
            let ease = |t: f32| [(1.0 - t).powi(3) / 6.0, (3.0 * t * t * t - 6.0 * t * t + 4.0) / 6.0, (-3.0 * t * t * t + 3.0 * t * t + 3.0 * t + 1.0) / 6.0, t * t * t / 6.0];
            let (kx, ky) = (ease(px - xi), ease(py - yi));
            let mut v = 0.0;
            for j in 0..4 {
                let r = (yi as i32 - 1 + j as i32).rem_euclid(gh as i32) as usize * gw;
                for i in 0..4 {
                    v += grid[r + (xi as i32 - 1 + i as i32).rem_euclid(gw as i32) as usize][0] * kx[i] * ky[j];
                }
            }
            out.push(blend(one, two, smooth(0.2 - soft, 0.2 + soft, v)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
