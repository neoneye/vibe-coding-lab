//! Quaternion: a Julia set in four dimensions, cut by a three-dimensional space and lit.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

type V3 = [f32; 3];
fn dot(a: V3, b: V3) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn along(p: V3, d: V3, t: f32) -> V3 {
    std::array::from_fn(|i| p[i] + d[i] * t)
}
fn unit3(a: V3) -> V3 {
    let k = 1.0 / dot(a, a).sqrt().max(1e-12);
    a.map(|v| v * k)
}

/// A safe step towards the surface, and how close the orbit came to the middle.
#[inline(always)]
fn distance(p: V3, slice: f32, c: [f32; 4], n: i32) -> (f32, f32) {
    let mut q = [p[0], p[1], p[2], slice];
    let mut grow = 1.0f32;
    let mut m = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3];
    let mut near = m;
    for _ in 0..n {
        grow *= 4.0 * m;
        let v = q[1] * q[1] + q[2] * q[2] + q[3] * q[3];
        let two = 2.0 * q[0];
        q = [q[0] * q[0] - v + c[0], two * q[1] + c[1], two * q[2] + c[2], two * q[3] + c[3]];
        m = q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3];
        near = near.min(m);
        if m > 64.0 {
            break;
        }
    }
    if m <= 1.0 {
        return (0.0, near);
    }
    (0.25 * (m / grow.max(1e-30)).sqrt() * m.ln(), near)
}

pub fn eval(ctx: &Ctx) -> Out {
    no_input(ctx);
    let (w, h) = size(ctx);
    let c: [f32; 4] = std::array::from_fn(|i| ctx.float(2 + i) * 0.01);
    let slice = ctx.float(6) * 0.01;
    let (turn, tilt) = (deg2rad(ctx.float(7)), deg2rad(ctx.float(8)));
    let zoom = ctx.float(9).max(1.0) * 0.01;
    let n = ctx.int(10).clamp(1, 40);
    let lamp = deg2rad(ctx.float(11));
    let (skin, fold, back) = (color(ctx, 12), color(ctx, 13), color(ctx, 14));

    // Turn around the upright axis, then tilt towards the eye.
    let to_world = |v: V3| -> V3 {
        let (st, ct) = tilt.sin_cos();
        let (y, z) = (v[1] * ct - v[2] * st, v[1] * st + v[2] * ct);
        let (s, k) = turn.sin_cos();
        [v[0] * k + z * s, y, -v[0] * s + z * k]
    };
    let eye = to_world([0.0, 0.0, 5.0]);
    let light_dir = unit3(to_world(unit3([lamp.sin(), lamp.cos(), 0.9])));
    let scale = 0.62 / zoom / w.min(h) as f32;
    let mut out = Bitmap::filled(w, h, unpremultiply(back));
    const REACH: f32 = 1.75;
    for y in 0..h {
        for (x, px) in out.row_mut(y).iter_mut().enumerate() {
            let u = (x as f32 + 0.5 - w as f32 * 0.5) * scale;
            let v = (h as f32 * 0.5 - y as f32 - 0.5) * scale;
            let dir = unit3(to_world([u, v, -1.0]));
            // Only the part of the ray inside a ball around the figure.
            let b = dot(eye, dir);
            let inside = b * b - dot(eye, eye) + REACH * REACH;
            if inside <= 0.0 {
                continue;
            }
            let root = inside.sqrt();
            let (mut t, end) = ((-b - root).max(0.0), -b + root);
            let eps = scale * 5.0 * 0.5;
            let mut steps = 0;
            let mut hit = None;
            while t < end && steps < 160 {
                let (d, near) = distance(along(eye, dir, t), slice, c, n);
                if d < eps {
                    hit = Some(near);
                    break;
                }
                t += d;
                steps += 1;
            }
            let Some(near) = hit else { continue };
            let p = along(eye, dir, t - eps);
            let e = eps * 1.5;
            let corners: [V3; 4] = [[1.0, -1.0, -1.0], [-1.0, -1.0, 1.0], [-1.0, 1.0, -1.0], [1.0, 1.0, 1.0]];
            let mut normal = [0.0; 3];
            for k in corners {
                let d = distance(along(p, k, e), slice, c, n).0;
                normal = along(normal, k, d);
            }
            let normal = unit3(normal);
            let lit = dot(normal, light_dir);
            // Many small steps mean a narrow place, which gets less light.
            let open = 1.0 / (1.0 + steps as f32 * 0.02);
            let half = unit3(along(light_dir, dir, -1.0));
            let glint = dot(normal, half).max(0.0).powi(40) * 90.0 * open;
            let rim = (1.0 + dot(normal, dir)).clamp(0.0, 1.0).powi(3) * 0.25;
            let shade = (0.22 + 0.2 * normal[1] + lit.max(0.0) * 0.85 + rim) * open * 1.15;
            let mut q = blend(fold, skin, (near.sqrt() * 1.4).clamp(0.0, 1.0));
            let a = q[3];
            for v in &mut q[..3] {
                *v = (*v * shade + glint * a / 255.0).clamp(0.0, a);
            }
            *px = unpremultiply(over(q, back));
        }
    }
    Ok(out.into())
}
