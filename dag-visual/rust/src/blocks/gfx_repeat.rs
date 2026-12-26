//! Repeat: places copies of an image next to each other.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let dim = |size: i32, times: i32, name: &str| {
        let v = size.saturating_mul(times);
        if v < 0 {
            c.warn(format!("Negative {name}, using 1."));
        } else if v > MAX_SIZE {
            c.warn(format!("The {name} {v} is too big, using {MAX_SIZE}."));
        }
        v.clamp(1, MAX_SIZE)
    };
    let w = dim(src.w, c.int(0), "width");
    let h = dim(src.h, c.int(1), "height");
    let mut out = Bitmap::new(w, h);
    for (y, row) in out.px.chunks_exact_mut(w as usize).enumerate() {
        let line = src.row(y as i32 % src.h);
        for piece in row.chunks_mut(line.len()) {
            piece.copy_from_slice(&line[..piece.len()]);
        }
    }
    Ok(out.into())
}
