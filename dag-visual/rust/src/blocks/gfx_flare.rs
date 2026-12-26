//! Flare: generates a lens flare with a glow, a ring and rays.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

const PI: f64 = std::f64::consts::PI;

fn random_1d(x: i32) -> f32 {
    let mut s = x.wrapping_mul(71);
    s ^= s.wrapping_mul(8192);
    let v = s.wrapping_mul(s.wrapping_mul(s).wrapping_mul(15731).wrapping_add(789221)).wrapping_add(1376312589);
    (1.0 - (v & 0x7fff_ffff) as f64 / 1073741824.0) as f32
}

fn noise_1d(x: f32) -> f32 {
    let i = x.floor();
    let f = x - i;
    let n0 = random_1d(i as i32);
    let n1 = random_1d((i + 1.0) as i32);
    ((n0 + (n1 - n0) * f) as f64 + 1.0) as f32
}

/// e^-t, which is exactly zero in f32 for large t.
#[inline(always)]
fn exp_neg(t: f32) -> f32 {
    if t > 104.0 { 0.0 } else { (-t).exp() }
}

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let width = c.int(0).clamp(1, MAX_SIZE);
    let height = c.int(1).clamp(1, MAX_SIZE);
    let mix = remap(c.float(2), 0.0, 100.0, 1.0, 0.0);
    let linear = remap(c.float(3), 0.0, 100.0, 0.22, 0.0);
    let rmid = remap(c.float(4), 0.0, 100.0, 0.0, 40.0);
    let rwid = remap(c.float(5), 0.0, 100.0, 0.4, 45.0);
    let rays = remap(c.float(6), 0.0, 100.0, PI as f32 * 1.5, PI as f32 * 0.5);
    let w2 = width as f32 * 0.5;
    let h2 = height as f32 * 0.5;
    let pos_x = remap(c.float(7) * 0.01, -1.0, 1.0, -w2, w2);
    let pos_y = remap(c.float(8) * 0.01, -1.0, 1.0, -h2, h2);
    let gauss = 0.5f32;

    // squared distances are whole numbers
    let square = |v: f32| (v * v) as i32;
    let dxt: Vec<i32> = (0..width).map(|x| square((width / 2 - x) as f32 + pos_x)).collect();
    let rmax = rmid + rwid;
    let rmin = rmid - rwid;
    let hh = pos_y + h2;
    let hw = pos_x + w2;
    let cons1 = ((rays.sin() as f64 + 1.5) / 2.5) as f32;
    let falloff = mix as f64 * 0.0125;

    let mut out = Bitmap::new(width, height);
    for y in 0..height {
        let dyt = square((height / 2 - y) as f32 + pos_y);
        let dy = hh - y as f32;
        let mut dx = -hw;
        for (px, &sx) in out.row_mut(y).iter_mut().zip(&dxt) {
            let d = (sx.wrapping_add(dyt) as f64 * falloff) as f32;
            let halo = exp_neg(d * d * gauss) * mix;
            let mut a = (halo as f64 + exp_neg(d * linear) as f64 * (1.0 - mix as f64)) as f32;
            if d >= rmin && d <= rmax {
                let ring = (d - rmid).abs() / rwid;
                a = (a as f64 + (1.0 - (ring * ring) as f64 * (3.0 - (2.0 * ring) as f64)) * 0.05) as f32;
            }
            let angle = ((cons1 * dx.atan2(dy)) as f64 + PI) as f32;
            let t = angle as f64 * (1.0 / PI) * 10.0 + noise_1d(angle * 10.0) as f64;
            let v = ((t - t.trunc() - 0.5) * 3.0) as f32;
            let v = ((v * v * v * v * v).abs() as f64 * 0.1) as f32;
            a = (a as f64 + v as f64 / (1.0 + d as f64 * 0.05)) as f32;
            if a > 1.0 {
                a = 1.0;
            }
            let i = (255.0 * a) as u8;
            *px = Pixel { r: i, g: i, b: i, a: i };
            dx += 1.0;
        }
    }
    Ok(out.into())
}
