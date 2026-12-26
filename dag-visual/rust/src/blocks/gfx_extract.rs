//! Extract: turns one property of each pixel (a channel, hue, brightness, CMYK ink ...) into grey,
//! written to all four channels.
use super::gfx_bias::color_tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::rgb_to_hsv;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let out = match c.item(0) {
        0 => map(src, |p| (p.r as f32 * 0.30 + p.g as f32 * 0.59 + p.b as f32 * 0.11) as u8),
        1 => map(src, |p| p.r),
        2 => map(src, |p| p.g),
        3 => map(src, |p| p.b),
        4 => map(src, |p| p.a),
        5 => hue(src),
        6 => {
            // Saturation only depends on the largest and smallest channel.
            let mut table = vec![0u8; 256 * 256];
            for mx in 0..256 {
                for mn in 0..=mx {
                    let s = rgb_to_hsv(mx as f32 / 255.0, mn as f32 / 255.0, mn as f32 / 255.0)[1];
                    table[mx << 8 | mn] = ((s * 255.0) as u32).min(255) as u8;
                }
            }
            map(src, |p| table[(max3(p) as usize) << 8 | min3(p) as usize])
        }
        7 => {
            let value = lut(|i| ((i as f32 / 255.0 * 255.0) as u32).min(255) as u8);
            map(src, |p| value[max3(p) as usize])
        }
        8 => map(src, |p| (p.r as f32 * 0.333 + p.g as f32 * 0.333 + p.b as f32 * 0.333) as u8),
        9 => map(src, |p| ((max3(p) as u16 + min3(p) as u16) / 2) as u8),
        10 => map(src, max3),
        11 => map(src, min3),
        12 => ink(src, |p| p.r),
        13 => ink(src, |p| p.g),
        14 => ink(src, |p| p.b),
        15 => {
            let black = lut(|i| (black_of(i as u8) * 255.0) as u32 as u8);
            map(src, |p| black[max3(p) as usize])
        }
        _ => Bitmap::new(src.w, src.h),
    };
    Ok(out.into())
}

#[inline(always)]
fn map(src: &Bitmap, mut f: impl FnMut(Pixel) -> u8) -> Bitmap {
    map_pixels(src, |p| gray(f(p)))
}

#[inline(always)]
fn max3(p: Pixel) -> u8 {
    p.r.max(p.g).max(p.b)
}

#[inline(always)]
fn min3(p: Pixel) -> u8 {
    p.r.min(p.g).min(p.b)
}

/// The black ink of a pixel whose largest channel is `mx`.
fn black_of(mx: u8) -> f32 {
    1.0 - mx as f32 * (1.0 / 255.0)
}

/// Cyan, magenta or yellow: what is left of the channel's ink after taking out the black.
fn ink(src: &Bitmap, channel: impl Fn(Pixel) -> u8) -> Bitmap {
    map(src, |p| {
        let v = 1.0 - channel(p) as f32 * (1.0 / 255.0) - black_of(max3(p));
        ((v * 255.0) as i32).clamp(0, 255) as u8
    })
}

fn hue(src: &Bitmap) -> Bitmap {
    let grey = map_colors(src, |p| {
        let h = rgb_to_hsv(p.r as f32 / 255.0, p.g as f32 / 255.0, p.b as f32 / 255.0)[0];
        gray(((h * 255.0) as u32).min(255) as u8)
    });
    // All four channels carry the hue, alpha included.
    map_pixels(&grey, |p| gray(p.r))
}
