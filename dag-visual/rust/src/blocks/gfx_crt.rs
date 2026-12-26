//! Tube TV: the picture on an old glass screen, drawn line by line and seen through a mask of coloured dots.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let lines = c.int(0).clamp(20, 2000) as f32;
    let gap = c.float(1) * 0.01;
    let mask = c.item(2);
    let mask_size = c.int(3).clamp(1, 12);
    let mask_strength = c.float(4) * 0.01;
    let bulge = c.float(5) * 0.01;
    let fringe = c.float(6) * 0.01;
    let glow = c.float(7) * 0.01;
    let dark = c.float(8) * 0.01;
    let back = color(c, 9);
    // the beam mixes neighbours along a line
    let mut px: Vec<Rgba> = to_floats(src).iter().map(|p| over(*p, [0.0, 0.0, 0.0, 255.0])).map(|p| p.map(|v| v * v / 255.0)).collect();
    let mut halo = px.clone();
    soften(&mut halo, w, h, w as f32 * 0.018);
    soften(&mut px, w, h, 0.6);
    let step = h as f32 / lines;
    // close to exp(-x), and much faster
    let fall = |x: f32| {
        let t = (1.0 - x * 0.125).max(0.0);
        let t = t * t;
        let t = t * t;
        t * t
    };
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (u, v) = ((x as f32 + 0.5) / w as f32 * 2.0 - 1.0, (y as f32 + 0.5) / h as f32 * 2.0 - 1.0);
            // glass that bulges towards the viewer
            let grow = 1.0 + bulge * 0.03;
            let (bu, bv) = (u * grow * (1.0 + bulge * 0.14 * v * v), v * grow * (1.0 + bulge * 0.18 * u * u));
            let corner = {
                let r = 0.05 + bulge * 0.05;
                let (ax, ay) = ((bu.abs() - 1.0 + r).max(0.0), (bv.abs() - 1.0 + r).max(0.0));
                let d = if bu.abs().max(bv.abs()) > 1.0 { 1.0f32.max(ax.hypot(ay) / r) } else { ax.hypot(ay) / r };
                (1.0 - (d - 1.0) * r * w as f32 * 0.5).clamp(0.0, 1.0)
            };
            let corner = if bulge <= 0.0 { 1.0 } else { corner };
            if corner <= 0.0 {
                out.push(back);
                continue;
            }
            let (sx, sy) = ((bu * 0.5 + 0.5) * w as f32 - 0.5, (bv * 0.5 + 0.5) * lines - 0.5);
            let row = sy.round();
            let mut sum = [0.0f32; 3];
            let shift = fringe * w as f32 * 0.006;
            for n in -1..=1 {
                let line = row + n as f32;
                let cy = (line + 0.5) * step - 0.5;
                let q = [
                    sample(&px, w, h, sx - shift * (0.3 + bu), cy)[0],
                    sample(&px, w, h, sx, cy)[1],
                    sample(&px, w, h, sx + shift * (0.3 + bu), cy)[2],
                ];
                for i in 0..3 {
                    // a bright line is broader than a dark one
                    let wide = 0.28 + 0.22 * (q[i] / 255.0).sqrt() + (1.0 - gap.min(1.0)) * 0.35;
                    let d = (sy - line) / wide;
                    sum[i] += q[i] * fall(d * d * 1.1) * (0.62 / wide.min(0.62)).min(1.35) * if gap > 1.0 { 1.0 } else { 0.72 + 0.28 * gap };
                }
            }
            let (mx, my) = (x / mask_size, y / mask_size);
            let k: [f32; 3] = match mask {
                0 => [1.0; 3],
                1 => std::array::from_fn(|i| if mx % 3 == i as i32 { 1.0 } else { 0.0 }),
                2 => {
                    let odd = (my / 2) % 2;
                    std::array::from_fn(|i| if ((mx * 2 + odd * 3) / 2) % 3 == i as i32 { 1.0 } else { 0.0 })
                }
                _ => {
                    let cut = (my + if (mx / 3) % 2 == 0 { 0 } else { 2 }) % 4 == 0;
                    std::array::from_fn(|i| if mx % 3 == i as i32 && !cut { 1.0 } else { 0.0 })
                }
            };
            let share = [1.0, 3.0, 3.0, 4.0][mask.min(3)];
            let g = sample(&halo, w, h, sx, (bv * 0.5 + 0.5) * h as f32 - 0.5);
            let shade = 1.0 - dark * 0.55 * smooth(0.45, 1.45, u.hypot(v));
            let p: Rgba = std::array::from_fn(|i| {
                if i == 3 {
                    return 255.0;
                }
                let m = 1.0 + (k[i] * share - 1.0) * mask_strength * 0.75;
                let light = sum[i] * 1.18 * m + g[i] * glow * 0.22;
                ((light * shade).min(255.0) * 255.0).sqrt()
            });
            out.push(blend(back, p, corner));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
