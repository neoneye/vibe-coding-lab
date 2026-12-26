//! Droste: the picture contains itself, over and over, straight or along a spiral.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let (cx, cy) = (w as f32 * (0.5 + c.float(0) * 0.005), h as f32 * (0.5 + c.float(1) * 0.005));
    let inner = (c.float(2) * 0.01).clamp(0.02, 0.95);
    let arms = c.int(3).clamp(-6, 6) as f32;
    let zoom = c.float(4) * 0.01;
    let turn = c.float(5).to_radians();
    let round = c.item(6) == 1;
    let border = c.float(7) * 0.01;
    let line = color(c, 8);
    let px = to_floats(src);
    let step = (1.0 / inner).ln();
    // one turn around the middle also goes `arms` copies inwards, so the rings join up as a spiral
    let bend = arms * step / std::f32::consts::TAU;
    // distances to the four sides from the centre
    let (left, right, up, down) = (cx, w as f32 - cx, cy, h as f32 - cy);
    let side = |x: f32, y: f32| {
        if round {
            return x.hypot(y) / left.min(right).min(up).min(down).max(1.0);
        }
        (if x < 0.0 { -x / left.max(1.0) } else { x / right.max(1.0) }).max(if y < 0.0 { -y / up.max(1.0) } else { y / down.max(1.0) })
    };
    let unit_len = (w.min(h) as f32 * 0.5).max(1.0);
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let mut sum = [0.0f32; 4];
            let (mut fx, fy) = (x as f32 + 0.5 - cx, y as f32 + 0.5 - cy);
            if fx.abs() + fy.abs() < 0.01 {
                fx = 0.01;
            }
            let r = (fx.hypot(fy) / unit_len).ln();
            let a = fy.atan2(fx);
            let (lr, la) = (r + a * bend - zoom * step, a - r * bend + turn);
            let (s, k) = la.sin_cos();
            let e = lr.exp() * unit_len;
            let (mx, my) = (e * k, e * s);
            // how the place moves when the pixel moves: the map only turns and scales
            let l = fx * fx + fy * fy;
            let (ux, uy) = ((mx * fx + my * fy) / l, (my * fx - mx * fy) / l);
            let (jx, jy) = (ux + uy * bend, uy - ux * bend);
            for n in 0..4 {
                let (ex, ey) = ((n & 1) as f32 * 0.5 - 0.25, (n >> 1) as f32 * 0.5 - 0.25);
                let (mut qx, mut qy) = (mx + jx * ex - jy * ey, my + jy * ex + jx * ey);
                // the frame repeats every time it gets smaller by the inner size
                let d = side(qx, qy).max(1e-9);
                let m = (d.ln() / step).floor() + 1.0;
                let f = (-m * step).exp();
                qx *= f;
                qy *= f;
                let d = d * f;
                let q = if border > 0.0 && d > 1.0 - border { line } else { sample(&px, w, h, qx + cx - 0.5, qy + cy - 0.5) };
                (0..4).for_each(|i| sum[i] += q[i] * 0.25);
            }
            out.push(sum);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
