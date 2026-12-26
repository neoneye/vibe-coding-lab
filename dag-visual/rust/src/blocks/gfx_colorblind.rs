//! Color2: shows how a picture looks with protanopia, deuteranopia or tritanopia.
//! Colours are moved along the confusion lines of the CIE chromaticity diagram.
use super::gfx_bias::color_tools::*;
use crate::buffer::*;
use crate::ctx::*;

const GAMMA: f32 = 2.2;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let kind = c.item(0) & 3;
    if kind == 0 {
        return Ok(src.clone().into());
    }
    let linear: [f32; 256] = std::array::from_fn(|i| (i as f32 / 255.0).powf(GAMMA));
    let encode = Steps::new(|v| ((v.powf(1.0 / GAMMA) * 255.0) as i32).clamp(0, 255) as u8);
    let eye = Eye::new(kind - 1);

    let out = map_colors(src, |p| {
        let [r, g, b] = eye.see([linear[p.r as usize], linear[p.g as usize], linear[p.b as usize]]);
        Pixel { r: encode.get(r), g: encode.get(g), b: encode.get(b), a: 0 }
    });
    Ok(out.into())
}

struct Eye {
    /// The point where the confusion lines meet.
    cx: f32,
    cy: f32,
    /// Slope and offset of the line of colours this eye can tell apart.
    slope: f32,
    offset: f32,
}

#[inline(always)]
fn differs(a: f32, b: f32, precision: f32) -> bool {
    (a - b).abs() > precision
}

#[inline(always)]
fn rgb_from_xyz(x: f32, y: f32, z: f32) -> [f32; 3] {
    let (x, y, z) = (x as f64, y as f64, z as f64);
    [
        (3.063218 * x - 1.393325 * y - 0.475802 * z) as f32,
        (-0.969243 * x + 1.875966 * y + 0.041555 * z) as f32,
        (0.067871 * x - 0.228834 * y + 1.069251 * z) as f32,
    ]
}

impl Eye {
    fn new(kind: usize) -> Eye {
        const CONFUSION: [(f32, f32); 3] = [(0.735, 0.265), (1.140, -0.140), (0.171, -0.003)];
        // Two points (x1, y1, x2, y2) on each line of distinguishable colours.
        const AXES: [[f32; 4]; 3] = [
            [0.115807, 0.073581, 0.471899, 0.527051],
            [0.102776, 0.102864, 0.505845, 0.493211],
            [0.045391, 0.294976, 0.665764, 0.334011],
        ];
        let k = kind.min(2);
        let [x1, y1, x2, y2] = AXES[k];
        let slope = (y2 - y1) / (x2 - x1);
        Eye { cx: CONFUSION[k].0, cy: CONFUSION[k].1, slope, offset: y1 - x1 * slope }
    }

    /// Linear RGB in, linear RGB as perceived out (may leave 0..1).
    #[inline(always)]
    fn see(&self, rgb: [f32; 3]) -> [f32; 3] {
        let [r, g, b] = rgb.map(|v| v as f64);
        let lx = (0.430574 * r + 0.341550 * g + 0.178325 * b) as f32;
        let luminance = (0.222015 * r + 0.706655 * g + 0.071330 * b) as f32;
        let lz = (0.020183 * r + 0.129553 * g + 0.939180 * b) as f32;

        let (mut x, mut y) = (0.0f32, 0.0f32);
        let sum = lx + luminance + lz;
        if differs(sum, 0.0, 0.001) {
            x = lx / sum;
            y = luminance / sum;
        }

        // The neutral grey of the same luminance.
        let (white_x, white_y, white_z) = (0.312713f32, 0.329016f32, 0.358271f32);
        let grey_x = (white_x * luminance) / white_y;
        let grey_z = (white_z * luminance) / white_y;

        // Where the confusion line through this colour meets the visible line.
        let dx = self.cx - x;
        let mut a = 0.0f32;
        if differs(dx, 0.0, 0.0001) {
            a = if dx > 0.0 { (self.cy - y) / dx } else { (y - self.cy) / -dx };
        }
        let base = (y - x * a) as f64;
        let slope_difference = a - self.slope;
        x = if differs(slope_difference, 0.0, 0.001) {
            ((self.offset as f64 - base) / slope_difference as f64) as f32
        } else {
            0.0
        };
        y = ((a * x) as f64 + base) as f32;

        let (mut seen_x, mut seen_z) = (0.0f32, 0.0f32);
        if differs(y, 0.0, 0.001) {
            seen_x = x * (luminance / y);
            seen_z = (1.0 - x - y) * (luminance / y);
        }

        // Pull colours that fall outside the RGB cube towards grey.
        let seen = rgb_from_xyz(seen_x, luminance, seen_z);
        let step = rgb_from_xyz(grey_x - seen_x, luminance - luminance, grey_z - seen_z);
        let mut amount = 0.0f32;
        for i in 0..3 {
            let inverse = if differs(step[i], 0.0, 0.001) { 1.0 / step[i] } else { 1.0 };
            let limit = if seen[i] < 0.0 { 0.0f64 } else { 1.0 };
            let t = ((limit - seen[i] as f64) * inverse as f64) as f32;
            if t >= 0.0 && t <= 1.0 {
                amount = amount.max(t);
            }
        }
        std::array::from_fn(|i| seen[i] + amount * step[i])
    }
}
