//! White Balance: takes away the colour of the light, by hand or by a guess.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let warm = c.float(0) * 0.01;
    let tint = c.float(1) * 0.01;
    let guess = c.item(2);
    let strength = c.float(3) * 0.01;
    let linear = |v: u8| (v as f32 / 255.0).powf(2.2);
    let mut gain = [2f32.powf(warm * 0.7 + tint * 0.15), 2f32.powf(-tint * 0.5), 2f32.powf(-warm * 0.9 + tint * 0.15)];
    if guess != 0 {
        let mut sum = [0.0f64; 3];
        if guess == 1 {
            // on average the world is gray
            for p in src.px.iter().step_by(3) {
                for (s, v) in sum.iter_mut().zip([p.r, p.g, p.b]) {
                    *s += linear(v) as f64;
                }
            }
        } else {
            // the brightest hundredth of each channel should be white
            let mut count = [[0u32; 256]; 3];
            for p in &src.px {
                for (n, v) in count.iter_mut().zip([p.r, p.g, p.b]) {
                    n[v as usize] += 1;
                }
            }
            for (s, n) in sum.iter_mut().zip(&count) {
                let mut left = src.px.len() as u32 / 100;
                let v = (0..256).rev().find(|&i| {
                    let enough = n[i] > left;
                    left = left.saturating_sub(n[i]);
                    enough
                });
                *s = linear(v.unwrap_or(255) as u8) as f64;
            }
        }
        let mean = (sum[0] + sum[1] + sum[2]) / 3.0;
        for (g, s) in gain.iter_mut().zip(sum) {
            *g *= ((mean / s.max(mean * 0.05).max(1e-9)) as f32).powf(strength);
        }
    }
    // the brightness stays
    let l = gain[0] * 0.2126 + gain[1] * 0.7152 + gain[2] * 0.0722;
    let table: Vec<[u8; 256]> = gain
        .iter()
        .map(|g| std::array::from_fn(|i| ((linear(i as u8) * g / l.max(1e-6)).powf(1.0 / 2.2) * 255.0 + 0.5).min(255.0) as u8))
        .collect();
    let mut out = src.clone();
    for p in &mut out.px {
        *p = Pixel { r: table[0][p.r as usize], g: table[1][p.g as usize], b: table[2][p.b as usize], a: p.a };
    }
    Ok(out.into())
}
