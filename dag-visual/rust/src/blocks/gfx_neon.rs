//! Neon: bends glowing glass tubes along the outline of letters and shapes.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let bright = c.item(0) == 1;
    let limit = c.float(1) * 0.01;
    let width = c.float(2).max(0.5);
    let offset = c.float(3);
    let double = c.item(4) == 1;
    let glow = c.float(5) * 0.01;
    let reach = c.float(6) * 0.01;
    let own = c.item(7) == 1;
    let (gas, back) = (color(c, 8), color(c, 9));
    let room = c.float(10) * 0.01;
    let px = to_floats(src);
    let solid: Vec<f32> = src.px.iter().map(|p| if bright { ((light(*p) * p.a as f32 / 255.0 - limit) * 4.0 + 0.5).clamp(0.0, 1.0) } else { p.a as f32 / 255.0 }).collect();
    let inside: Vec<bool> = solid.iter().map(|v| *v >= 0.5).collect();
    let outside: Vec<bool> = inside.iter().map(|v| !v).collect();
    let (deep, away) = (distance_inside(&inside, w, h), distance_inside(&outside, w, h));
    let any = inside.iter().any(|v| *v);
    // the colour of the nearest part of the shape, for tubes in the colours of the picture
    let mut spread = Vec::new();
    if own {
        spread = px.iter().zip(&inside).map(|(p, i)| if *i { *p } else { [0.0; 4] }).collect::<Vec<_>>();
        soften(&mut spread, w, h, width * 1.5 + 2.0);
    }
    let mut tube = vec![[0.0f32; 4]; px.len()];
    let mut core = vec![0.0f32; px.len()];
    for i in 0..px.len() {
        if !any {
            break;
        }
        let d = if inside[i] { deep[i] - 0.5 } else { 0.5 - away[i] };
        // the soft edge of the picture says where between two pixels the outline runs
        let d = if d.abs() < 1.1 { d * 0.5 + (solid[i] - 0.5) * 0.9 } else { d };
        let mut e = (d - offset).abs();
        if double {
            e = e.min((d - offset - width * 3.0).abs());
        }
        let r = width * 0.5;
        let cover = (r + 0.5 - e).clamp(0.0, 1.0);
        let q = if own {
            let p = spread[i];
            let most = p[0].max(p[1]).max(p[2]).max(1.0);
            [p[0] * 255.0 / most, p[1] * 255.0 / most, p[2] * 255.0 / most, 255.0]
        } else {
            gas
        };
        tube[i] = q.map(|v| v * cover);
        // the gas is brightest in the middle of the tube
        core[i] = cover * (1.0 - (e / r.max(0.5)).min(1.0).powi(2) * 0.85);
    }
    let size = w.min(h) as f32 * 0.01 * reach;
    let mut light_sum = vec![[0.0f32; 3]; px.len()];
    for (r, k) in [(width * 0.8 + 1.0, 0.9), (size * 2.2 + width, 1.5), (size * 9.0 + width, 3.2)] {
        let mut b: Vec<[f32; 3]> = tube.iter().map(|p| [p[0], p[1], p[2]]).collect();
        soften(&mut b, w, h, r);
        for (s, b) in light_sum.iter_mut().zip(&b) {
            (0..3).for_each(|i| s[i] += b[i] * k * glow);
        }
    }
    let wall = list.get(1).map(|b| visible(b));
    let wall_px = wall.as_ref().map(|b| to_floats(b));
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let l = light_sum[i];
            let mut p = match (&wall, &wall_px) {
                (Some(b), Some(q)) => {
                    // the wall is only as bright as the light that falls on it
                    let q = sample(q, b.w, b.h, (x as f32 + 0.5) * b.w as f32 / w as f32 - 0.5, (y as f32 + 0.5) * b.h as f32 / h as f32 - 0.5);
                    let lit: Rgba = std::array::from_fn(|k| if k == 3 { q[3] } else { q[k] * (room + (1.0 - (-l[k] / 255.0 * 0.9).exp()) * 2.2) });
                    over(lit, back)
                }
                _ => back,
            };
            let haze = if wall.is_some() { 0.22 } else { 1.0 };
            let strong = l[0].max(l[1]).max(l[2]) * haze;
            p[3] = (p[3] + (1.0 - p[3] / 255.0) * strong).min(255.0);
            for k in 0..3 {
                p[k] = (p[k] + l[k] * haze * (1.0 - p[k] / 255.0).max(0.0)).min(p[3]);
            }
            let hot = blend(tube[i], [255.0 * core[i].max(0.0); 4], 0.78 * core[i].clamp(0.0, 1.0));
            let a = tube[i][3].max(hot[3]);
            out.push(over([hot[0].min(a), hot[1].min(a), hot[2].min(a), a], p));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
