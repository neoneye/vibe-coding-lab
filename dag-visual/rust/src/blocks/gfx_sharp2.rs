//! Sharp2: boosts the difference between each pixel and its neighbours, leaving alpha alone.
//! The one pixel wide border stays transparent.
use super::gfx_sharp::{convolve_row, extend_row, filter_weights};
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let weights = filter_weights(c.item(0));
    let scale = c.float(1);
    if src.w < 3 || src.h < 3 {
        return Ok(src.clone().into());
    }
    let (w, h) = (src.w as usize, src.h as usize);
    let mut dest = Bitmap::new(src.w, src.h);
    // The rows are used as they are; only the inner columns are filtered.
    let mut lines = vec![0u8; w * 4 * 3];
    let mut sums = vec![0i16; (w - 2) * 4];
    for y in 1..h - 1 {
        let (above, rest) = lines.split_at_mut(w * 4);
        let (here, below) = rest.split_at_mut(w * 4);
        extend_row(above, src.row(y as i32 - 1), 0, false);
        extend_row(here, src.row(y as i32), 0, false);
        extend_row(below, src.row(y as i32 + 1), 0, false);
        convolve_row(&mut sums, above, here, below, 1, weights);
        let out = &mut dest.px[y * w + 1..y * w + w - 1];
        for ((d, s), p) in out.iter_mut().zip(sums.chunks_exact(4)).zip(&src.row(y as i32)[1..w - 1]) {
            let q = |c: u8, s: i16| (c as f32 + s as f32 * scale).max(0.0).min(255.0) as i32;
            *d = Pixel::new(q(p.r, s[0]), q(p.g, s[1]), q(p.b, s[2]), p.a as i32);
        }
    }
    Ok(dest.into())
}
