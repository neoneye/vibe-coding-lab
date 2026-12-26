//! Denoise: averages places that look alike, so noise goes and outlines stay.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w as usize, src.h as usize);
    let strength = c.float(0) * 0.01;
    let reach = c.int(1).clamp(1, 7);
    let color_only = c.item(2) == 1;
    let keep = c.float(3) * 0.01;
    if strength <= 0.0 {
        return Ok(src.clone().into());
    }
    let px = to_floats(src);
    // small patches around both places are compared; the difference that still counts as noise
    let limit = 1.0 / (strength * 42.0).powi(2);
    let l: Vec<f32> = px.iter().map(|p| tone(*p) * 255.0).collect();
    let mut sum: Vec<Rgba> = px.clone();
    let mut all = vec![1.0f32; px.len()];
    let mut row = vec![0.0f32; w];
    let mut d = vec![0.0f32; w * h];
    let mut weight = vec![0.0f32; w];
    for dy in 0..=reach {
        for dx in -reach..=reach {
            if dy == 0 && dx <= 0 {
                continue;
            }
            // each pair of pixels is looked at once and helps both of them
            let (x0, x1) = ((-dx).max(0) as usize, (w as i32 - dx.max(0)).max(0) as usize);
            let (rows, off) = (h.saturating_sub(dy as usize), dy as isize * w as isize + dx as isize);
            if x0 >= x1 {
                continue;
            }
            for y in 0..rows {
                let i = y * w;
                for x in x0..x1 {
                    let e = l[i + x] - l[((i + x) as isize + off) as usize];
                    row[x] = e * e;
                }
                for x in x0..x1 {
                    d[i + x] = row[x.max(x0 + 1) - 1] + row[x] * 2.0 + row[(x + 1).min(x1 - 1)];
                }
            }
            for y in 0..rows {
                let (a, b) = (y.max(1) - 1, (y + 1).min(rows - 1));
                for x in x0..x1 {
                    let t = (d[a * w + x] + d[y * w + x] * 2.0 + d[b * w + x]) * (1.0 / 16.0) * limit;
                    // close to exp(-t), and much faster
                    let q = (1.0 - t * 0.25).max(0.0);
                    weight[x] = q * q * q * q;
                }
                for x in x0..x1 {
                    let k = weight[x];
                    if k > 0.0 {
                        let i = y * w + x;
                        let j = (i as isize + off) as usize;
                        for n in 0..4 {
                            sum[i][n] += px[j][n] * k;
                            sum[j][n] += px[i][n] * k;
                        }
                        all[i] += k;
                        all[j] += k;
                    }
                }
            }
        }
    }
    let out: Vec<Rgba> = (0..px.len())
        .map(|i| {
            let q = sum[i].map(|v| v / all[i]);
            let q = if color_only {
                // the brightness stays, and with it all of the detail
                let d = (tone(px[i]) - tone(q)) * 255.0;
                [(q[0] + d).clamp(0.0, q[3]), (q[1] + d).clamp(0.0, q[3]), (q[2] + d).clamp(0.0, q[3]), q[3]]
            } else {
                q
            };
            blend(q, px[i], keep)
        })
        .collect();
    Ok(to_bitmap(src.w, src.h, &out).into())
}
