//! Tilt: turns the picture in space. A tiled picture becomes a floor that reaches the horizon.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

type V3 = [f32; 3];
fn dot(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let (sx, cx) = deg2rad(c.float(0)).sin_cos();
    let (sy, cy) = deg2rad(c.float(1)).sin_cos();
    let (sz, cz) = deg2rad(c.float(2)).sin_cos();
    let size = w.max(h) as f32;
    // From nearly parallel lines of sight to a very close eye.
    let away = size * 0.55 / (c.float(3) * 0.01).max(0.01);
    let zoom = c.float(4).max(1.0) * 0.01;
    let (mx, my) = (c.float(5) * 0.005 * w as f32, c.float(6) * 0.005 * h as f32);
    let tiled = c.item(7) == 1;
    let back = color(c, 8);
    let px = to_floats(src);

    // Where the picture's own axes point: turned in its plane, then around the upright and the level axis.
    let turn = |v: V3| -> V3 {
        let (x, y) = (v[0] * cz - v[1] * sz, v[0] * sz + v[1] * cz);
        let (x, z) = (x * cy, -x * sy);
        [x, y * cx - z * sx, y * sx + z * cx]
    };
    let (right, down) = (turn([1.0, 0.0, 0.0]), turn([0.0, 1.0, 0.0]));
    let front = [right[1] * down[2] - right[2] * down[1], right[2] * down[0] - right[0] * down[2], right[0] * down[1] - right[1] * down[0]];
    // Position on the picture for a point of the screen, and how far away it is.
    let find = |u: f32, v: f32| -> Option<(f32, f32, f32)> {
        // seen exactly from the side there is nothing to see
        if front[2].abs() < 1e-5 {
            return None;
        }
        let ray = [u / zoom, v / zoom, -away];
        let slant = dot(ray, front);
        let t = -away * front[2] / slant;
        if !(t > 0.0) || t > 400.0 {
            return None;
        }
        let p = [ray[0] * t, ray[1] * t, away + ray[2] * t];
        Some((dot(p, right), dot(p, down), t))
    };
    let (hw, hh) = (w as f32 * 0.5, h as f32 * 0.5);
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for x in 0..w {
            let (u, v) = (x as f32 + 0.5 - hw - mx, y as f32 + 0.5 - hh - my);
            let mut q = [0.0; 4];
            // More samples where the picture gets small.
            let n = match (find(u, v), find(u + 1.0, v), find(u, v + 1.0)) {
                (Some(a), Some(b), Some(c)) => {
                    let one = (b.0 - a.0).hypot(b.1 - a.1).max((c.0 - a.0).hypot(c.1 - a.1));
                    (one.ceil() as i32 + 1).clamp(2, 8)
                }
                _ => 4,
            };
            for j in 0..n {
                for i in 0..n {
                    let s = |k: i32| (k as f32 + 0.5) / n as f32 - 0.5;
                    let got = find(u + s(i), v + s(j)).and_then(|(a, b, t)| {
                        let (a, b) = (a + hw, b + hh);
                        if tiled {
                            let far = ((t - 4.0) / 24.0).clamp(0.0, 1.0);
                            Some(blend(over(sample_tiled(&px, w, h, a - 0.5, b - 0.5), back), back, far))
                        } else if a >= 0.0 && b >= 0.0 && a < w as f32 && b < h as f32 {
                            Some(over(sample(&px, w, h, a - 0.5, b - 0.5), back))
                        } else {
                            None
                        }
                    });
                    let got = got.unwrap_or(back);
                    for k in 0..4 {
                        q[k] += got[k];
                    }
                }
            }
            let k = 1.0 / (n * n) as f32;
            out.px[(y * w + x) as usize] = unpremultiply(q.map(|v| v * k));
        }
    }
    Ok(out.into())
}
