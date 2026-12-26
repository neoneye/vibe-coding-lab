//! HSV Adjust: rotates the hue, scales the saturation, then applies a power curve and a brightness factor.
use super::gfx_bias::color_tools::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let mut hue = c.float(0) / 360.0;
    let mut saturation = c.float(1) / 100.0;
    let mut contrast = c.float(2) / 100.0;
    let brightness = c.float(3) / 100.0;
    // A negative saturation means the opposite hue.
    if saturation < 0.0 {
        saturation = -saturation;
        hue += 0.5;
    }
    if contrast < 0.05 {
        contrast = 0.05;
    }
    let curve = Steps::new(|v| (255.0 * clampf(v.powf(contrast) * brightness, 0.0, 1.0)) as u8);
    let unit: [f32; 256] = std::array::from_fn(|i| i as f32 / 255.0);

    let out = map_colors(src, |p| {
        let [h, s, v] = rgb_to_hsv(unit[p.r as usize], unit[p.g as usize], unit[p.b as usize]);
        let [r, g, b] = hsv_to_rgb((h + hue) % 1.0, clampf(s * saturation, 0.0, 1.0), v);
        Pixel { r: curve.get(r), g: curve.get(g), b: curve.get(b), a: 0 }
    });
    Ok(out.into())
}
