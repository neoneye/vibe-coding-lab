//! RGB Leak: mixes the colour channels into each other, then applies a power curve and a brightness factor.
use super::gfx_bias::color_tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::clampf;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let k: [f32; 11] = std::array::from_fn(|i| c.float(i) * 0.01);
    let [rr, gg, bb, rg, rb, gr, gb, br, bg, mut contrast, brightness] = k;
    if contrast < 0.05 {
        contrast = 0.05;
    }
    let curve = Steps::new(|v| (255.0 * clampf(v.powf(contrast) * brightness, 0.0, 1.0)) as u8);
    // A negative sum only has a real power when the exponent is a whole number.
    let even = contrast % 2.0 == 0.0;
    let odd = contrast % 2.0 == 1.0;
    let shape = |v: f32| {
        if v >= 0.0 || odd {
            curve.get(v)
        } else if even {
            curve.get(-v)
        } else {
            0
        }
    };
    let unit: [f32; 256] = std::array::from_fn(|i| i as f32 / 255.0);
    let out = map_pixels(src, |p| {
        let (r, g, b) = (unit[p.r as usize], unit[p.g as usize], unit[p.b as usize]);
        Pixel {
            r: shape(rr * r + rg * g + rb * b),
            g: shape(gg * g + gr * r + gb * b),
            b: shape(bb * b + br * r + bg * g),
            a: p.a,
        }
    });
    Ok(out.into())
}
