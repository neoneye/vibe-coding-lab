//! Gradient: generates a smooth colour transition with up to six colours at any angle.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{deg2rad, lerp_clamped};

const LUT: usize = 4096;

fn color_table(colors: &[Pixel], spaces: &[f32], roundness: f32) -> Vec<Pixel> {
    let total: f32 = spaces.iter().sum();
    let (mut c0, mut c1) = (colors[0], colors[1]);
    let mut length = 0.0f32;
    let mut remaining = 0.0f32;
    let mut index = 0;
    let mut lut = Vec::with_capacity(LUT);
    for _ in 0..LUT {
        // skip to a sub-gradient wider than one entry
        while remaining < 1.0 && index < spaces.len() {
            c0 = colors[index];
            c1 = colors[index + 1];
            length = 0.0 + (LUT - 1) as f32 * spaces[index] / total;
            index += 1;
            remaining += length;
        }
        let mix = 1.0 - remaining / length;
        let smooth = (1.0 - ((mix as f64 * std::f64::consts::PI) as f32).cos()) * 0.5;
        let mix = lerp_clamped(roundness, mix, smooth);
        let ch = |a: u8, b: u8| lerp_clamped(mix, a as f32, b as f32) as u8;
        lut.push(Pixel { r: ch(c0.r, c1.r), g: ch(c0.g, c1.g), b: ch(c0.b, c1.b), a: ch(c0.a, c1.a) });
        remaining -= 1.0;
    }
    lut
}

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    let zoom = c.float(3);
    let roundness = c.float(4) * 0.01;
    let count = c.int(5).clamp(2, 6) as usize;
    let colors: Vec<Pixel> = (0..count).map(|i| c.pixel(6 + 2 * i)).collect();
    let spaces: Vec<f32> = (0..count - 1).map(|i| c.int(7 + 2 * i).max(0) as f32).collect();
    let lut = color_table(&colors, &spaces, roundness);

    let angle = (360.0 - c.float(2)) % 360.0;
    // near horizontal the colours change down the image, otherwise across it
    let (down, degrees, invert) = if angle < 45.0 {
        (true, angle, false)
    } else if angle < 135.0 {
        (false, 90.0 - angle, true)
    } else if angle < 225.0 {
        (true, angle - 180.0, true)
    } else {
        (false, 270.0 - angle, false)
    };
    let step = deg2rad(degrees).tan();
    let (along, across) = if down { (w, h) } else { (h, w) };
    let start = across as f32 / 2.0 - (along as f32 * step) / 2.0;
    let half = (1.0 + step * step).sqrt() * zoom;
    // the edges of the transition for every column (or row)
    let edges: Vec<(f32, f32)> = (0..along)
        .map(|i| {
            let v = i as f32 * step + start;
            (v - half, v + half)
        })
        .collect();

    #[inline(always)]
    fn pick(lut: &[Pixel], p: f32, (v0, v1): (f32, f32), invert: bool) -> Pixel {
        let mut t = if p < v0 {
            0.0
        } else if p < v1 {
            0.0 + 1.0 * (p - v0) / (v1 - v0)
        } else {
            1.0
        };
        if invert {
            t = 1.0 - t;
        }
        let i = (t * (LUT - 1) as f32).round() as i32;
        lut[i.clamp(0, LUT as i32 - 1) as usize]
    }

    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        let row = out.row_mut(y);
        if down {
            let p = y as f32;
            for (d, &e) in row.iter_mut().zip(&edges) {
                *d = pick(&lut, p, e, invert);
            }
        } else {
            let (v0, v1) = edges[y as usize];
            // outside the transition the colour is constant
            let lo = if v0 > 0.0 { (v0.ceil() as i64).min(w as i64) as usize } else { 0 };
            let hi = if v1 > 0.0 { (v1.ceil() as i64).min(w as i64) as usize } else { 0 };
            let (lo, hi) = (lo, hi.max(lo));
            if v0 <= v1 {
                row[..lo].fill(pick(&lut, v0 - 1.0 - v0.abs(), (v0, v1), invert));
                row[hi..].fill(pick(&lut, f32::INFINITY, (v0, v1), invert));
                for (x, d) in row[lo..hi].iter_mut().enumerate() {
                    *d = pick(&lut, (lo + x) as f32, (v0, v1), invert);
                }
            } else {
                for (x, d) in row.iter_mut().enumerate() {
                    *d = pick(&lut, x as f32, (v0, v1), invert);
                }
            }
        }
    }
    Ok(out.into())
}
