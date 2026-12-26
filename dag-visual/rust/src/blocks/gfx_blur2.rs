//! Blur2: a box blur along the rows only.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let tile = c.item(0) == 0;
    let radius = c.int(1).min(250);
    let mut dest = Bitmap::new(src.w, src.h);
    if src.w < 3 {
        return Ok(dest.into());
    }
    if radius < 1 {
        return Ok(src.clone().into());
    }
    let (w, r) = (src.w as usize, radius as usize);
    let mult = (1u32 << 16) / (r as u32 * 2 + 1);
    let mut line = vec![[0u32; 4]; w + 2 * r];
    for (row, out) in src.px.chunks_exact(w).zip(dest.px.chunks_exact_mut(w)) {
        for (i, v) in line.iter_mut().enumerate() {
            let x = i as isize - r as isize;
            let p = if x >= 0 && (x as usize) < w {
                row[x as usize]
            } else if tile {
                row[x.rem_euclid(w as isize) as usize]
            } else {
                Pixel::default()
            };
            *v = [p.r as u32, p.g as u32, p.b as u32, p.a as u32];
        }
        let mut sum = [0u32; 4];
        for v in &line[..2 * r] {
            for k in 0..4 {
                sum[k] += v[k];
            }
        }
        for ((d, enter), leave) in out.iter_mut().zip(&line[2 * r..]).zip(&line[..w]) {
            for k in 0..4 {
                sum[k] += enter[k];
            }
            let q = |s: u32| ((s * mult) >> 16) as i32;
            *d = Pixel::new(q(sum[0]), q(sum[1]), q(sum[2]), q(sum[3]));
            for k in 0..4 {
                sum[k] -= leave[k];
            }
        }
    }
    Ok(dest.into())
}
