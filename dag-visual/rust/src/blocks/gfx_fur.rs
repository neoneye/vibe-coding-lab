//! Fur: every hair takes its colour from the picture below its root.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let long = c.float(0).max(2.0);
    let thick = c.float(1).max(0.5);
    let dense = c.float(2) * 0.01;
    let turn = c.float(3);
    let curl = c.float(4) * 0.01;
    let mess = c.float(5) * 0.01;
    let shade = c.float(6) * 0.01;
    let seed = c.int(7);
    let px = to_floats(src);
    let comb = list.get(1);
    let gap = (thick * 1.5 / (0.35 + dense * 1.1)).max(1.0);
    let (cols, rows) = ((w as f32 / gap) as i32 + 1, (h as f32 / gap) as i32 + 1);
    let angle = |x: f32, y: f32| {
        // 0 hangs down; bright parts of the second picture turn the hair one way, dark ones the other
        let mut a = turn.to_radians();
        if let Some(m) = comb {
            a += (light(m.at((x as i32 * m.w / w).clamp(0, m.w - 1), (y as i32 * m.h / h).clamp(0, m.h - 1))) - 0.5) * 6.28;
        }
        a + (noise(seed + 1, x * 0.012, y * 0.012) - 0.5) * mess * 3.0 + (noise(seed + 2, x * 0.05, y * 0.05) - 0.5) * mess * 1.6
    };
    let (ds, dk) = turn.to_radians().sin_cos();
    // hairs further along the direction are covered by the ones that hang over them
    let mut roots: Vec<(f32, f32, f32, u32)> = Vec::with_capacity((cols * rows) as usize);
    let edge = (long / gap) as i32 + 1;
    for j in -edge..rows + edge {
        for i in -edge..cols + edge {
            let q = hash(seed, i, j);
            let (x, y) = ((i as f32 + (q & 0xffff) as f32 / 65536.0) * gap, (j as f32 + (q >> 16) as f32 / 65536.0) * gap);
            roots.push((-(x * -ds + y * dk) + unit(mix32(q)) * long * 0.5, x, y, q));
        }
    }
    roots.sort_unstable_by(|a, b| a.0.total_cmp(&b.0));
    let mut out: Vec<Rgba> = px.iter().map(|p| lit(*p, 1.0 - shade * 0.75)).collect();
    for (_, x, y, q) in roots {
        let (ix, iy) = (x as i32, y as i32);
        let p = px[(iy.clamp(0, h - 1) * w + ix.clamp(0, w - 1)) as usize];
        if p[3] < 100.0 {
            continue;
        }
        let k = 255.0 / p[3];
        let base = [p[0] * k, p[1] * k, p[2] * k, 255.0];
        let r = unit(mix32(q ^ 0x55));
        let l = long * (0.6 + 0.6 * r);
        let bend = (unit(mix32(q ^ 0x99)) - 0.5) * curl * 3.0 + curl * 1.2;
        let bright = 1.0 + (unit(mix32(q ^ 0x33)) - 0.5) * 0.5 * shade;
        let a0 = angle(x, y) + (r - 0.5) * mess * 0.7;
        let (mut u, mut v) = (x, y);
        let steps = l.ceil() as i32;
        for n in 0..steps {
            let t = n as f32 / steps as f32;
            let (s, k) = (a0 + bend * t).sin_cos();
            u -= s;
            v += k;
            let half = thick * 0.5 * (1.0 - t * t * 0.85);
            let ink = lit(base, bright * (1.0 - shade * (0.62 - t * 0.95)));
            // across the hair only, since the next step covers the rest
            let flat = s.abs() > k.abs();
            let m = if flat { v } else { u };
            let wide = half / if flat { s.abs() } else { k.abs() };
            for e in (m - wide - 0.5).floor() as i32..=(m + wide + 0.5) as i32 {
                let on = ((m + wide).min(e as f32 + 1.0) - (m - wide).max(e as f32)).clamp(0.0, 1.0);
                let (cx, cy) = if flat { (u as i32, e) } else { (e, v as i32) };
                if on > 0.0 && cx >= 0 && cy >= 0 && cx < w && cy < h {
                    let q = &mut out[(cy * w + cx) as usize];
                    *q = blend(*q, ink, on);
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
