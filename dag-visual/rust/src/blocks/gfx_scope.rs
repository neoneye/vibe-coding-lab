//! Scope: a vectorscope. Every pixel becomes a dot, at the angle of its hue and as far out as it is saturated.
use crate::buffer::{Bitmap, Pixel};
use crate::ctx::*;
use crate::mathx::{hsv_to_rgb, rgb_to_hsv, PI};
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let size = c.int(0).clamp(1, MAX_SIZE);
    let mode = c.item(1);
    let mut out = Bitmap::filled(size, size, c.pixel(2));
    let padding = c.int(5).clamp(0, size / 4);
    if c.item(6) == 0 {
        grid(&mut out, padding, rgba(c.pixel(4)));
    }

    let center = size as f32 * 0.5;
    let scale = (size - padding * 2) as f32 * 0.5;
    let light = collect(src, size, center, scale, mode == 1);
    let plot_color = c.pixel(3);
    let mut from = light.iter();
    for y in 0..size {
        for (x, (d, &light)) in out.row_mut(y).iter_mut().zip(from.by_ref()).enumerate() {
            if (light as f64) < 0.001 {
                continue;
            }
            *d = if mode == 0 { plot_color } else { glow(light, (x as f32 - center) / scale, (y as f32 - center) / scale) };
        }
    }
    Ok(out.into())
}

/// The amount of light in each pixel of the plot. A dot is shared by the four pixels around it.
fn collect(src: &Bitmap, size: i32, center: f32, scale: f32, same_brightness: bool) -> Vec<f32> {
    let n = size as usize;
    let mut light = vec![0f32; n * n];
    let inside = |v: f32| (v as i32).clamp(0, size - 1) as usize;
    let mut last = u32::MAX;
    let (mut at, mut share) = ([0usize; 4], [0f32; 4]);
    for p in &src.px {
        // neighbours often have the same colour
        let color = p.value() & 0xff_ffff;
        if color != last {
            last = color;
            let [hue, saturation, value] = rgb_to_hsv(p.r as f32 / 255.0, p.g as f32 / 255.0, p.b as f32 / 255.0);
            // hues go clockwise
            let (sin, cos) = ((-hue as f64 * std::f64::consts::PI * 2.0) as f32).sin_cos();
            let value = if same_brightness { 1.0 } else { value };
            let (x, y) = (center + cos * saturation * scale, center + sin * saturation * scale);
            let (left, top) = (x.floor(), y.floor());
            let (mx, my) = (x - left, y - top);
            // the shares are the wrong way round, which makes a dot look sharper than it should
            share = [value * mx * my, value * (1.0 - mx) * my, value * mx * (1.0 - my), value * (1.0 - mx) * (1.0 - my)];
            let (x0, x1, y0, y1) = (inside(left), inside(x.ceil()), inside(top) * n, inside(y.ceil()) * n);
            at = [y0 + x0, y0 + x1, y1 + x0, y1 + x1];
        }
        for (at, share) in at.iter().zip(share) {
            light[*at] += share;
        }
    }
    light
}

/// The colour that belongs to a place on the wheel. The brightness grows with the logarithm of the light.
fn glow(light: f32, fx: f32, fy: f32) -> Pixel {
    let v = (light + 1.0).ln().clamp(0.0, 8.0) / 8.0;
    let distance = (fx * fx + fy * fy).sqrt();
    let hue = fy.atan2(-fx) / (2.0 * PI) + 0.5;
    let [r, g, b] = hsv_to_rgb(hue, distance, v);
    // a hair outside the wheel the darkest channel would be negative
    let q = |v: f32| (v.max(0.0) * 255.0) as i32;
    Pixel::new(q(r), q(g), q(b), q(v))
}

fn grid(out: &mut Bitmap, padding: i32, color: [f32; 4]) {
    let size = out.w as f64;
    let inner = size - 2.0 * padding as f64;
    let mut o = Outline::new();
    for i in [8.0, 6.0, 4.0, 2.0] {
        let d = inner * i / 8.0;
        o.oval((size - d) * 0.5, (size - d) * 0.5, d, d);
    }
    let middle = (size * 0.5).floor() + 0.5;
    o.line(pt(middle, size + 0.5), pt(middle, 0.5));
    o.line(pt(0.5, middle), pt(size + 0.5, middle));
    Canvas::y_up(out).stroke(&o, &Pen::new(1.0), color);
}
