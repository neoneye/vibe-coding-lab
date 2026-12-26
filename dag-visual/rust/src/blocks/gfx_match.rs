//! Match: bends each channel's curve so that three chosen source colours turn into three chosen
//! target colours, then applies gamma, contrast, scale and offset.
use super::gfx_bias::color_tools::*;
use crate::ctx::*;
use crate::mathx::*;

struct Channel {
    /// Source and target values for the low, mid and high points.
    source: [u8; 3],
    target: [u8; 3],
    contrast: f32,
    gamma: f32,
    scale: f32,
    offset: f32,
    clip_min: f32,
    clip_max: f32,
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let colors: [[u8; 4]; 6] = std::array::from_fn(|i| {
        let p = c.pixel(i);
        [p.r, p.g, p.b, p.a]
    });
    let percent = |i: usize| (c.float(i) as f64 * 0.01) as f32;
    let tables: [Lut; 4] = std::array::from_fn(|k| {
        let channel = Channel {
            source: [colors[0][k], colors[2][k], colors[4][k]],
            target: [colors[1][k], colors[3][k], colors[5][k]],
            contrast: c.float(6 + k) * 0.01,
            gamma: remap(c.float(10 + k), 0.0, 100.0, 0.5, 1.0),
            scale: percent(14 + k),
            offset: percent(18 + k),
            clip_min: percent(22),
            clip_max: percent(23),
        };
        lut(|x| channel.map(x as f32 / 255.0))
    });
    Ok(apply_luts(src, &tables[0], &tables[1], &tables[2], &tables[3]).into())
}

/// Hermite spline from (x0, y0) to (x1, y1) with end slopes s0 and s1.
fn spline(x: f32, (x0, x1): (f32, f32), (y0, y1): (f32, f32), (s0, s1): (f32, f32)) -> f32 {
    let h = x1 - x0;
    let t = (x - x0) / h;
    let u = 1.0 - t;
    u * u * (y0 * (2.0 * t + 1.0) + s0 * h * t) + t * t * (y1 * (3.0 - 2.0 * t) - s1 * h * u)
}

impl Channel {
    fn map(&self, x: f32) -> u8 {
        let [ls, ms, hs] = self.source.map(|v| v as f32 / 255.0);
        let [ld, md, hd] = self.target.map(|v| v as f32 / 255.0);
        let (clip_min, clip_max) = (self.clip_min, self.clip_max);

        // The further the targets are from the sources, the more the spline curves.
        let change = (ld - ls).abs().max((md - ms).abs()).max((hd - hs).abs());
        let bend = lerp_clamped(change, 1.0, 1.3);

        let y0 = 3.0 * (ld - ls) + 2.0 * (ms - md) - 1.0;
        let mut y1 = ld - ls;
        let mut y2 = hd - hs + 1.0;
        let y3 = 3.0 * (hd - hs) + 2.0 * (ms - md) + 2.0;

        // Separate splines below and above the clip points.
        let below = (ld - ls, ld - ls + hd - hs + 1.0);
        let above = (ld - ls + hd - hs, hd - hs + 1.0);
        let below_slopes = (bend, (2.0 * hd - hs) * bend);
        let above_slopes = (-(2.0 * ld - ls - 1.0) * bend, bend);

        let (mut x0, mut x1) = (0.0f32, 1.0f32);
        let (mut s0, mut s1) = (0.0f32, 0.0f32);
        if x < clip_min {
            (y1, y2) = below;
            (s0, s1) = below_slopes;
        } else if x > clip_max {
            (y1, y2) = above;
            (s0, s1) = above_slopes;
        } else if (clip_max - clip_min).abs() > 0.0001 {
            x0 = clip_min;
            x1 = clip_max;
            let (old1, old2) = (y1, y2);
            y1 = spline(clip_min, (0.0, 1.0), below, below_slopes);
            y2 = spline(clip_max, (0.0, 1.0), above, above_slopes);
            s0 = (old1 - (y0 + clip_min)) * bend;
            s1 = ((y3 + 1.0 - clip_max) - old2) * bend;
        }

        let value = if (x0 - x1).abs() > 0.001 {
            spline(x, (x0, x1), (y1, y2), (s0, s1))
        } else {
            (y1 + y2) * 0.5
        };
        // Gamma on the inverted value, then contrast around the middle.
        let value = (value * -1.0 + 1.0).powf(self.gamma);
        let value = (value - 1.0) * -1.0;
        let value = ((value - 0.5) * self.contrast + 0.5) * self.scale + self.offset;
        ((value * 255.0) as i32).clamp(0, 255) as u8
    }
}
