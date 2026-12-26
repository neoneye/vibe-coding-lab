//! Flight: a view through a tunnel or between a floor and a ceiling, from any place and in any direction.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} doesn't need any input. It will be ignored.", c.label));
    }
    let (sx, sy) = (c.int(0).clamp(2, 512) + 1, c.int(1).clamp(2, 512) + 1);
    let shape = c.item(2);
    let (px, py) = (c.float(3) * 0.009, c.float(4) * 0.009);
    let way = c.float(5) * 0.02;
    let (yaw, pitch, roll) = (c.float(6).to_radians(), c.float(7).to_radians(), c.float(8).to_radians());
    let lens = (c.float(9).clamp(10.0, 170.0).to_radians() * 0.5).tan();
    let (wide, long) = (c.float(10) * 0.01, c.float(11) * 0.01);
    let fog = c.float(12) * 0.01;
    let (sr, cr) = roll.sin_cos();
    let (sp, cp) = pitch.sin_cos();
    let (sw, cw) = yaw.sin_cos();
    let mut data = Vec::with_capacity((sx * sy * 3) as usize);
    for j in 0..sy {
        for i in 0..sx {
            let (u, v) = ((i as f32 / (sx - 1) as f32 * 2.0 - 1.0) * lens, (j as f32 / (sy - 1) as f32 * 2.0 - 1.0) * lens);
            // the ray through this point: first roll, then look up or down, then to the side
            let (x, y, z) = (u * cr - v * sr, u * sr + v * cr, 1.0);
            let (y, z) = (y * cp - z * sp, y * sp + z * cp);
            let (x, z) = (x * cw + z * sw, z * cw - x * sw);
            let (across, t) = match shape {
                0 | 1 => {
                    let t = if shape == 0 {
                        // where the ray meets a pipe of radius 1
                        let a = (x * x + y * y).max(1e-9);
                        let b = px * x + py * y;
                        let k = 1.0 - px * px - py * py;
                        (-b + (b * b + a * k).max(0.0).sqrt()) / a
                    } else {
                        let side = |p: f32, d: f32| if d.abs() < 1e-6 { 1e6 } else { (d.signum() - p) / d };
                        side(px, x).min(side(py, y))
                    };
                    // the picture runs down both sides and meets itself at the top and the bottom
                    let (hx, hy) = (px + x * t, py + y * t);
                    ((hx.atan2(-hy).abs() / std::f32::consts::PI) * 4.0 - 2.0, t)
                }
                _ => {
                    let t = if y.abs() < 1e-6 { 1e6 } else { (y.signum() - py) / y };
                    (px + x * t, t)
                }
            };
            let t = t.clamp(0.0, 1e5);
            let away = t * (x * x + y * y + z * z).sqrt();
            data.push(across * wide);
            data.push((t * z).clamp(-1e5, 1e5) * 0.5 * long + way);
            data.push((-away * fog * 0.16).exp());
        }
    }
    Ok(Mesh { components: 3, sx, sy, sz: 1, data }.into())
}
