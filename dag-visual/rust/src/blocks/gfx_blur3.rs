//! Blur3: noise reduction that keeps the original pixel wherever blurring would change it only a little.
use crate::buffer::*;
use crate::ctx::*;

/// An unnormalised Gaussian kernel of `size` x `size` entries, and the sum of its entries.
pub(super) fn gaussian_kernel(size: usize, sigma: f32) -> (Vec<f32>, f32) {
    let s = sigma as f64;
    let mut kernel = vec![0.0f32; size * size];
    let mut sum = 0.0f32;
    let half = ((size - 1) / 2) as i32;
    for (n, v) in kernel.iter_mut().enumerate() {
        if s < 0.01 {
            continue;
        }
        let x = ((n % size) as i32 - half) as f64;
        let y = ((n / size) as i32 - half) as f64;
        let top = (-(x * x + y * y) / (2.0 * s * s)).exp();
        let bottom = 2.0 * std::f64::consts::PI * s * s;
        *v = (top / bottom) as f32;
        sum += *v;
    }
    if sum < 0.001 {
        kernel[half as usize * size + half as usize] = 1.0;
        sum = 1.0;
    }
    (kernel, sum)
}

/// Convolves with a normalised 5x5 Gaussian; the two pixel wide border stays transparent black.
fn blur5(src: &Bitmap, sigma: f32) -> Bitmap {
    let (kernel, sum) = gaussian_kernel(5, sigma);
    let divisor = if sum > 0.001 { 1.0 / sum } else { 1.0 };
    let (w, h) = (src.w as usize, src.h as usize);
    let mut dest = Bitmap::new(src.w, src.h);
    if w < 5 || h < 5 {
        return dest;
    }
    let n = (w - 4) * 4;
    let mut rows: Vec<Vec<f32>> = vec![vec![0.0; w * 4]; 5];
    let load = |row: &mut Vec<f32>, y: usize| {
        for (d, p) in row.chunks_exact_mut(4).zip(src.row(y as i32)) {
            d.copy_from_slice(&[p.r as f32, p.g as f32, p.b as f32, p.a as f32]);
        }
    };
    for y in 0..4 {
        load(&mut rows[y], y);
    }
    let mut acc = vec![0.0f32; n];
    for y in 2..h - 2 {
        load(&mut rows[(y + 2) % 5], y + 2);
        acc.fill(0.0);
        for (j, weights) in kernel.chunks_exact(5).enumerate() {
            let row = &rows[(y + j - 2) % 5];
            for (i, &k) in weights.iter().enumerate() {
                for (a, &v) in acc.iter_mut().zip(&row[i * 4..i * 4 + n]) {
                    *a += v * k;
                }
            }
        }
        for (d, a) in dest.px[y * w + 2..y * w + w - 2].iter_mut().zip(acc.chunks_exact(4)) {
            let q = |v: f32| (v * divisor).max(0.0).min(255.0) as i32;
            *d = Pixel::new(q(a[0]), q(a[1]), q(a[2]), q(a[3]));
        }
    }
    dest
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let red_mode = c.item(0) != 0;
    let threshold = c.float(1);
    let (sigma1, sigma2) = (c.float(2), c.float(3));
    // Too small to blur: pass the picture through.
    if src.w < 3 || src.h < 3 || (sigma1 as f64) < 0.05 || (sigma2 as f64) < 0.05 {
        return Ok(src.clone().into());
    }
    let reference = blur5(src, sigma1);
    let mut dest = blur5(src, sigma2);
    for ((d, &s), &b) in dest.px.iter_mut().zip(&src.px).zip(&reference.px) {
        let (r, g, bl) = (s.r as i32 - b.r as i32, s.g as i32 - b.g as i32, s.b as i32 - b.b as i32);
        let err = (((r * r + g * g + bl * bl) as f64 / 3.0).sqrt() / 255.0) as f32;
        if !red_mode {
            if err < threshold {
                *d = s;
            }
        } else if err >= threshold {
            *d = Pixel::new(255, 0, 0, 0);
        }
    }
    Ok(dest.into())
}
