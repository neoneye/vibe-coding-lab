//! Interlace: swaps or regroups the odd and even lines, like interlaced video.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let mode = c.item(0).min(4);
    let h = src.h;
    let mut out = Bitmap::new(src.w, h);
    for y in 0..h {
        if mode == 0 {
            out.row_mut(y).copy_from_slice(src.row((y ^ 1).min(h - 1)));
            continue;
        }
        // The line that belongs to position y when one half holds every other line.
        let other = if mode == 1 || mode == 3 {
            let half = (h + 1) / 2;
            if y < half { y * 2 } else { (y - half) * 2 + 1 }
        } else {
            let half = h / 2;
            if y < half { y * 2 + 1 } else { (y - half) * 2 }
        };
        let other = other.min(h - 1);
        let (to, from) = if mode <= 2 { (y, other) } else { (other, y) };
        out.row_mut(to).copy_from_slice(src.row(from));
    }
    Ok(out.into())
}
