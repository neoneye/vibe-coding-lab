//! Light Rays: light that is visible in the air, streaming past a shape or out of the bright parts.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(1, 2)?;
    let src = &*visible(inputs[0]);
    let (w, h) = (src.w, src.h);
    let mode = c.item(0);
    let (lx, ly) = (w as f32 * (0.5 + c.float(1) * 0.005), h as f32 * (0.5 + c.float(2) * 0.005));
    let length = (c.float(3) * 0.01).clamp(0.0, 0.99);
    let strength = c.float(4) * 0.01;
    let fade = c.float(5) * 0.01;
    let limit = c.float(6) * 0.01;
    let tint = color(c, 7).map(|v| v / 255.0);
    // How solid the picture is at a pixel.
    let solid = |p: Pixel| match mode {
        0 => p.a as f32 / 255.0,
        _ => ((light(p) - limit) * 6.0 + 0.5).clamp(0.0, 1.0) * p.a as f32 / 255.0,
    };

    // Rays are smooth, so large pictures use a coarser field.
    let k = (w.max(h) + 639) / 640;
    let (gw, gh) = ((w + k - 1) / k, (h + k - 1) / k);
    let spread = w.max(h) as f32 * 0.42;
    let mut field = Vec::with_capacity(gw as usize * gh as usize);
    for y in 0..gh {
        for x in 0..gw {
            let mut sum = [0.0f32; 3];
            let mut n = 0.0;
            for j in y * k..((y + 1) * k).min(h) {
                for p in &src.row(j)[(x * k) as usize..((x + 1) * k).min(w) as usize] {
                    n += 1.0;
                    if mode == 2 {
                        let s = solid(*p);
                        sum[0] += p.r as f32 * s;
                        sum[1] += p.g as f32 * s;
                        sum[2] += p.b as f32 * s;
                    } else {
                        let s = (1.0 - solid(*p)) * 255.0;
                        sum = sum.map(|v| v + s);
                    }
                }
            }
            let glow = if mode == 2 {
                1.0
            } else {
                let d = ((x * k) as f32 - lx).hypot((y * k) as f32 - ly) / spread;
                1.0 / (1.0 + d * d * 5.0)
            };
            field.push(sum.map(|v| v * glow / n));
        }
    }
    // The light at a point is the average along the line to the lamp. Three rounds of eight samples cover 512.
    let (cx, cy) = (lx / k as f32 - 0.5, ly / k as f32 - 0.5);
    let whole = (1.0 - length).ln();
    for round in 0..3 {
        let part = 8f32.powi(round - 3);
        let steps: [(f32, f32); 8] = std::array::from_fn(|i| {
            let t = part * i as f32;
            ((whole * t).exp(), (-fade * 4.0 * t).exp())
        });
        let total: f32 = 1.0 / steps.iter().map(|s| s.1).sum::<f32>();
        let mut next = Vec::with_capacity(field.len());
        for y in 0..gh {
            for x in 0..gw {
                let (dx, dy) = (x as f32 - cx, y as f32 - cy);
                let mut sum = [0.0f32; 3];
                for (zoom, weight) in steps {
                    let q = sample(&field, gw, gh, cx + dx * zoom, cy + dy * zoom);
                    for i in 0..3 {
                        sum[i] += q[i] * weight;
                    }
                }
                next.push(sum.map(|v| v * total));
            }
        }
        field = next;
    }

    let behind = inputs.get(1).map(|b| (to_floats(&visible(b)), b.w, b.h));
    let show = c.item(8) == 0;
    let mut out = Bitmap::new(w, h);
    let inv = 1.0 / k as f32;
    for y in 0..h {
        for x in 0..w {
            let ray = sample(&field, gw, gh, (x as f32 + 0.5) * inv - 0.5, (y as f32 + 0.5) * inv - 0.5);
            let p = src.at(x, y);
            let mut q = match &behind {
                Some((b, bw, bh)) => sample(b, *bw, *bh, (x as f32 + 0.5) * *bw as f32 / w as f32 - 0.5, (y as f32 + 0.5) * *bh as f32 / h as f32 - 0.5),
                None => [0.0, 0.0, 0.0, 255.0],
            };
            if mode == 2 && show {
                q = over(premultiply(p), q);
            }
            for i in 0..3 {
                q[i] = (q[i] + ray[i] * strength * tint[i]).min(255.0);
            }
            q[3] = q[3].max(q[0]).max(q[1]).max(q[2]);
            if mode != 2 && show {
                let s = solid(p);
                q = over([p.r as f32 * s, p.g as f32 * s, p.b as f32 * s, 255.0 * s], q);
            }
            out.row_mut(y)[x as usize] = unpremultiply(q);
        }
    }
    Ok(out.into())
}
