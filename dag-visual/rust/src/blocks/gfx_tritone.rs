//! Tritone: recolours by brightness with a smooth curve through shadow, midtone and highlight colours,
//! optionally mixed with the input.
use super::gfx_bias::color_tools::map_pixels;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::deg2rad;

const SIZE: usize = 255 * 3 + 1;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (high, mid, low) = (c.pixel(1), c.pixel(2), c.pixel(3));
    let amount_high = deg2rad(c.float(0)).tan() * 255.0;
    let amount_low = deg2rad(c.float(4)).tan() * 255.0;
    let mix = c.float(5) * 0.01;
    let keep = 1.0 - mix;

    let curve = |low: u8, mid: u8, high: u8| -> Vec<f32> {
        let points = [low as f32 - amount_low, low as f32, mid as f32, high as f32, high as f32 + amount_high];
        (0..SIZE)
            .map(|i| {
                let index = i as f32 * 2.0 / SIZE as f32;
                let (first, t) = if index < 1.0 { (0, index) } else { (1, index - 1.0) };
                cubic(points[first], points[first + 1], points[first + 2], points[first + 3], t) * keep
            })
            .collect()
    };
    let tables = [
        curve(low.r, mid.r, high.r),
        curve(low.g, mid.g, high.g),
        curve(low.b, mid.b, high.b),
        curve(low.a, mid.a, high.a),
    ];
    let table: Vec<[f32; 4]> = (0..SIZE).map(|i| std::array::from_fn(|k| tables[k][i])).collect();
    let table: &[[f32; 4]; SIZE] = table[..].try_into().unwrap();

    let out = map_pixels(src, |p| {
        let t = &table[(p.r as usize + p.g as usize + p.b as usize).min(SIZE - 1)];
        let blend = |base: f32, v: u8| (base + v as f32 * mix) as i32;
        Pixel {
            r: blend(t[0], p.r).clamp(0, 255) as u8,
            g: blend(t[1], p.g).clamp(0, 255) as u8,
            b: blend(t[2], p.b).clamp(0, 255) as u8,
            a: blend(t[3], p.a).clamp(0, 255) as u8,
        }
    });
    Ok(out.into())
}

fn cubic(y0: f32, y1: f32, y2: f32, y3: f32, t: f32) -> f32 {
    let t2 = t * t;
    let a0 = y3 - y2 - y0 + y1;
    let a1 = y0 - y1 - a0;
    let a2 = y2 - y0;
    a0 * t * t2 + a1 * t2 + a2 * t + y1
}
