//! Leopard: grows spots and stripes with an activator-inhibitor rule. A pixel switches on when the live pixels
//! close to it outweigh the live pixels in the ring around them.
use crate::buffer::*;
use crate::ctx::*;

const RADIUS: usize = 5;

/// Runs (start, end) of the close pixels and of the ring, for each row of the 11 x 11 neighbourhood.
const CLOSE: [&[(usize, usize)]; 11] =
    [&[], &[], &[], &[(5, 6)], &[(4, 7)], &[(3, 8)], &[(4, 7)], &[(5, 6)], &[], &[], &[]];
const RING: [&[(usize, usize)]; 11] = [
    &[(4, 7)],
    &[(2, 9)],
    &[(1, 10)],
    &[(1, 5), (6, 10)],
    &[(0, 4), (7, 11)],
    &[(0, 3), (8, 11)],
    &[(0, 4), (7, 11)],
    &[(1, 5), (6, 10)],
    &[(1, 10)],
    &[(2, 9)],
    &[(4, 7)],
];

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let passes = c.int(0).clamp(0, 16);
    let weight = c.float(1) * 0.01;
    let epsilon = 0.05f32;
    let (w, h) = (src.w as usize, src.h as usize);
    let size = 2 * RADIUS + 1;

    let mut now: Vec<u8> = src.px.iter().map(|p| (p.r as i32 + p.g as i32 + p.b as i32 > 120 * 3) as u8).collect();
    // The border of each buffer is never written, so it alternates between empty and the input.
    let mut next = vec![0u8; w * h];
    // Running totals along each row.
    let stride = w + 1;
    let mut totals = vec![0i32; stride * h];
    let n = w.saturating_sub(2 * RADIUS);
    let mut close = vec![0i32; n];
    let mut ring = vec![0i32; n];
    for _ in 0..passes {
        if w >= size && h >= size {
            for (row, t) in now.chunks_exact(w).zip(totals.chunks_exact_mut(stride)) {
                let mut sum = 0;
                for (o, &v) in t[1..].iter_mut().zip(row) {
                    sum += v as i32;
                    *o = sum;
                }
            }
            for y in 0..h - 2 * RADIUS {
                close.fill(0);
                ring.fill(0);
                for j in 0..size {
                    let t = &totals[(y + j) * stride..][..stride];
                    for (acc, runs) in [(&mut close, CLOSE[j]), (&mut ring, RING[j])] {
                        for &(a, b) in runs {
                            for ((s, &hi), &lo) in acc.iter_mut().zip(&t[b..b + n]).zip(&t[a..a + n]) {
                                *s += hi - lo;
                            }
                        }
                    }
                }
                let row = (y + RADIUS) * w + RADIUS;
                for (((d, &old), &a), &i) in next[row..row + n].iter_mut().zip(&now[row..row + n]).zip(&close).zip(&ring) {
                    let diff = a as f32 - i as f32 * weight;
                    *d = if diff > epsilon {
                        1
                    } else if diff < -epsilon {
                        0
                    } else {
                        old
                    };
                }
            }
        }
        std::mem::swap(&mut now, &mut next);
    }

    let mut dest = Bitmap::new(src.w, src.h);
    for (d, &v) in dest.px.iter_mut().zip(&now) {
        if v > 0 {
            *d = Pixel::new(255, 255, 255, 255);
        }
    }
    Ok(dest.into())
}
