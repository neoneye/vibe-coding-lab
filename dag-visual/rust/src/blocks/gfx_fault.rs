//! Fault: fault-line noise. Many random lines each raise the pixels on one side and lower those on the other.
use super::gfx_dot::random_1d;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    // the longest side is 2000 for this block's sliders; larger sizes may be typed in
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    c.bitmaps(0, 0)?;
    let seed = c.int(2);
    let iterations = c.int(3).clamp(1, 10000);
    let spread = c.int(4).max(5) as f32;
    let radians = (c.float(5) as f64 * std::f64::consts::PI / 180.0) as f32;
    let (sin, cos) = radians.sin_cos();
    let seed2 = (random_1d(seed) * 1000000.0) as i32;
    let (wu, hu) = (w as usize, h as usize);

    // Each row of a line is a step, so only the step positions are noted and summed up afterwards.
    let stride = wu + 1;
    let mut steps = vec![0i32; stride * hu];
    for i in 0..iterations {
        let random = |k: i32| random_1d((i.wrapping_add(seed2)).wrapping_mul(k));
        let (offset_x, offset_y) = (random(1) * spread, random(2) * spread);
        let (ra, rb) = (random(3), random(4));
        let a = ((ra * cos - rb * sin) * 200.0) as i32 as i64;
        let b = ((ra * sin + rb * cos) * 200.0) as i32 as i64;
        let d = (ra * 200.0 * offset_x + rb * 200.0 * offset_y) as i32 as i64;
        for (y, row) in steps.chunks_exact_mut(stride).enumerate() {
            // the pixels of this row where a * cx + k > 0 form the range from..to
            let k = b * (y as i64 - (h / 2) as i64) + d;
            let half = (w / 2) as i64;
            let (from, to) = if a > 0 {
                ((-k).div_euclid(a) + 1 + half, w as i64)
            } else if a < 0 {
                (0, (k - 1).div_euclid(-a) + 1 + half)
            } else if k > 0 {
                (0, w as i64)
            } else {
                (0, 0)
            };
            let from = from.clamp(0, w as i64) as usize;
            let to = to.clamp(from as i64, w as i64) as usize;
            row[0] -= 1;
            row[from] += 2;
            row[to] -= 2;
        }
    }
    let mut lowest = i32::MAX;
    let mut highest = i32::MIN;
    for row in steps.chunks_exact_mut(stride) {
        let mut sum = 0;
        for v in &mut row[..wu] {
            sum += *v;
            *v = sum;
            lowest = lowest.min(sum);
            highest = highest.max(sum);
        }
    }

    let wide = (highest - lowest) as f32;
    let scale = if wide > 1.0 { 1.0 / wide } else { 1.0 } * 255.0;
    let greys: Vec<Pixel> = (0..=highest - lowest)
        .map(|v| {
            let g = ((v as f32 * scale) as i32).clamp(0, 255);
            Pixel::new(g, g, g, g)
        })
        .collect();
    let mut bmp = Bitmap::new(w, h);
    for (out, row) in bmp.px.chunks_exact_mut(wu).zip(steps.chunks_exact(stride)) {
        for (p, &v) in out.iter_mut().zip(row) {
            *p = greys[(v - lowest) as usize];
        }
    }
    Ok(bmp.into())
}
