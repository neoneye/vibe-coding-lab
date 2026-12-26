//! Stripe1: a tile of two-colour stripes, without smoothing.
use super::gfx_stripe::color_pattern;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::deg2rad;

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    let pattern = color_pattern(c.string(2), c.pixel(3), c.pixel(4));
    let len = pattern.len() as u64;
    let angle = c.float(5);

    // `steep` stripes are measured along x and tilted by the row, the others the other way round
    let (steep, degrees) = if !(45.0..=315.0).contains(&angle) {
        (false, angle)
    } else if angle < 135.0 {
        (true, 90.0 - angle)
    } else if angle < 225.0 {
        (false, angle - 180.0)
    } else {
        (true, 270.0 - angle)
    };
    let step = deg2rad(degrees).tan();
    let start = h as f32 / 2.0 - (w as f32 * step) / 2.0;

    // a negative position wraps around as an unsigned number
    let color = |v: f32| pattern[((v as i32) as i64 as u64 % len) as usize];
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        let fy = y as f32;
        let row = out.row_mut(y);
        if steep {
            let base = fy * step + start;
            for (x, d) in row.iter_mut().enumerate() {
                *d = color(base + x as f32);
            }
        } else {
            for (x, d) in row.iter_mut().enumerate() {
                *d = color(x as f32 * step + start + fy);
            }
        }
    }
    Ok(out.into())
}
