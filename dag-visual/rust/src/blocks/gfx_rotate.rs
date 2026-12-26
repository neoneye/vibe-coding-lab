//! Rotate: turns an image in quarter turns, optionally flipping it upside down.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let turn = c.item(0) % 4;
    let (w, h) = if turn % 2 == 0 { (src.w, src.h) } else { (src.h, src.w) };
    let mut out = Bitmap::new(w, h);
    // images under 3 pixels wide or high come out empty
    if src.w < 3 || src.h < 3 {
        return Ok(out.into());
    }
    let (sw, sh) = (src.w as usize, src.h as usize);
    let s = &src.px[..sw * sh];
    let dw = w as usize;
    match turn {
        0 => out.px.copy_from_slice(s),
        2 => out.px.iter_mut().zip(s.iter().rev()).for_each(|(d, p)| *d = *p),
        // quarter turns go through the image in tiles, which is kinder to the cache
        _ => {
            const TILE: usize = 32;
            let dh = h as usize;
            for ty in (0..dh).step_by(TILE) {
                for tx in (0..dw).step_by(TILE) {
                    for y in ty..(ty + TILE).min(dh) {
                        let row = &mut out.px[y * dw..(y + 1) * dw];
                        for x in tx..(tx + TILE).min(dw) {
                            row[x] = if turn == 1 { s[x * sw + (sw - 1 - y)] } else { s[(sh - 1 - x) * sw + y] };
                        }
                    }
                }
            }
        }
    }
    if c.item(1) == 1 {
        let (top, bottom) = out.px.split_at_mut(h as usize / 2 * dw);
        for (a, b) in top.chunks_exact_mut(dw).zip(bottom.chunks_exact_mut(dw).rev()) {
            a.swap_with_slice(b);
        }
    }
    Ok(out.into())
}
