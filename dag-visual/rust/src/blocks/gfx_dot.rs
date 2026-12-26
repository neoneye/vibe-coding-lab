//! Dot: random two-colour dots, added to or multiplied with the optional input.
//!
//! Each dot's random number depends on its position in a spiral around the centre,
//! so the pattern stays put when the size changes.
use crate::buffer::*;
use crate::ctx::*;

/// The integer hash behind the random numbers of several blocks: 0 ..= 0x7fffffff.
#[inline(always)]
pub(super) fn hash31(x: i32) -> i32 {
    let s = x.wrapping_mul(71);
    let s = s.wrapping_mul(8192) ^ s;
    let inner = s.wrapping_mul(s).wrapping_mul(15731).wrapping_add(789221);
    s.wrapping_mul(inner).wrapping_add(1376312589) & 0x7fffffff
}

/// A repeatable random number in -1 ..= 1.
#[inline(always)]
pub(super) fn random_1d(x: i32) -> f32 {
    (1.0 - hash31(x) as f64 / 1073741824.0) as f32
}

#[inline(always)]
fn spiral_address(x: i32, y: i32) -> i32 {
    let (n, side) = if x.abs() <= y.abs() { (-y, (y - x).abs()) } else { (-x, -(x - y).abs()) };
    (2 * n).wrapping_mul(1 + 2 * n).wrapping_add(side)
}

pub fn eval(c: &Ctx) -> Out {
    let (mut w, mut h) = (c.int(0).clamp(1, MAX_SIZE), c.int(1).clamp(1, MAX_SIZE));
    let input = if c.inputs.is_empty() { None } else { Some(c.bitmap()?) };
    if let Some(src) = input {
        (w, h) = (src.w.clamp(1, MAX_SIZE), src.h.clamp(1, MAX_SIZE));
    }
    let ratio = c.float(2) * 0.01;
    let (color0, color1) = (c.pixel(3), c.pixel(4));
    let seed2 = (random_1d(c.int(5)) * 1000000.0) as i32;
    let multiply = c.item(6) == 1;

    let mut bmp = Bitmap::filled(w, h, if multiply { Pixel::new(255, 255, 255, 255) } else { Pixel::default() });
    if let Some(src) = input {
        let n = w.min(src.w) as usize;
        for y in 0..h.min(src.h) {
            bmp.row_mut(y)[..n].copy_from_slice(&src.row(y)[..n]);
        }
    }

    // how much of the range -1..1 gives the first colour
    let bias = if ratio <= 0.0 {
        -1.0
    } else if ratio >= 1.0 {
        1.0
    } else {
        let amount = ((1.0 - (ratio as f64 * std::f64::consts::PI).cos()) * 0.5) as f32;
        -1.0 + 2.0 * amount
    };

    for y in 0..h {
        let cy = y - h / 2;
        for (x, p) in bmp.row_mut(y).iter_mut().enumerate() {
            let v = random_1d(spiral_address(x as i32 - w / 2, cy).wrapping_add(seed2));
            let dot = if v + bias < 0.0 { color0 } else { color1 };
            if multiply {
                let f = |a: u8, b: u8| ((a as u16 * b as u16) >> 8) as u8;
                *p = Pixel { r: f(p.r, dot.r), g: f(p.g, dot.g), b: f(p.b, dot.b), a: f(p.a, dot.a) };
            } else {
                let f = u8::saturating_add;
                *p = Pixel { r: f(p.r, dot.r), g: f(p.g, dot.g), b: f(p.b, dot.b), a: f(p.a, dot.a) };
            }
        }
    }
    Ok(bmp.into())
}
