//! Blur1: a Gaussian blur with a fixed point kernel; outside the picture counts as transparent black.
use super::gfx_blur3::gaussian_kernel;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let sigma = c.float(0);
    let size: usize = if sigma < 2.0 {
        5
    } else if sigma < 4.0 {
        9
    } else if sigma < 6.0 {
        13
    } else if sigma < 8.0 {
        17
    } else if sigma < 11.0 {
        21
    } else {
        3
    };
    let (w, h) = (src.w as usize, src.h as usize);
    let mut dest = Bitmap::new(src.w, src.h);
    if w < 3 || h < 3 {
        return Ok(dest.into());
    }
    let (coefficients, _) = gaussian_kernel(size, sigma);
    let kernel: Vec<i32> = coefficients.iter().map(|&v| (v * 10000.0) as i32 as i16 as i32).collect();
    let divisor: i32 = kernel.iter().sum();
    if divisor <= 0 {
        return Ok(src.clone().into());
    }
    let r = size / 2;
    let stride = (w + 2 * r) * 4;
    // The kernel is mirror symmetric, so rows at equal distance above and below are added first,
    // and then the pixels at equal distance left and right.
    let mut pairs = vec![0i32; stride * (r + 1)];
    let mut acc = vec![0i32; w * 4];
    for y in 0..h {
        pairs.fill(0);
        for (j, pair) in pairs.chunks_exact_mut(stride).enumerate() {
            let above = y.checked_sub(j);
            let below = (j > 0 && y + j < h).then_some(y + j);
            for v in [above, below].into_iter().flatten() {
                for (d, p) in pair[r * 4..(r + w) * 4].chunks_exact_mut(4).zip(src.row(v as i32)) {
                    d[0] += p.r as i32;
                    d[1] += p.g as i32;
                    d[2] += p.b as i32;
                    d[3] += p.a as i32;
                }
            }
        }
        acc.fill(divisor / 2);
        for (j, pair) in pairs.chunks_exact(stride).enumerate() {
            let weights = &kernel[(r + j) * size + r..(r + j) * size + size];
            for (i, &k) in weights.iter().enumerate() {
                if k == 0 {
                    continue;
                }
                let n = w * 4;
                let right = &pair[(r + i) * 4..][..n];
                if i == 0 {
                    for (a, &v) in acc.iter_mut().zip(right) {
                        *a += v * k;
                    }
                } else {
                    let left = &pair[(r - i) * 4..][..n];
                    for ((a, &u), &v) in acc.iter_mut().zip(left).zip(right) {
                        *a += (u + v) * k;
                    }
                }
            }
        }
        for (d, a) in dest.px[y * w..(y + 1) * w].iter_mut().zip(acc.chunks_exact(4)) {
            let q = |v: i32| (v / divisor).clamp(0, 255);
            *d = Pixel::new(q(a[0]), q(a[1]), q(a[2]), q(a[3]));
        }
    }
    Ok(dest.into())
}
