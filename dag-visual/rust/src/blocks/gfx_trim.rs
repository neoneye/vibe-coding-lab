//! Trim: removes space around a picture, or adds space filled with a colour.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (left, right, top, bottom) = (c.int(0) as i64, c.int(1) as i64, c.int(2) as i64, c.int(3) as i64);
    let size = |name: &str, start: i32, before: i64, after: i64| {
        let mut v = start as i64 + before.min(0) + after.min(0);
        if v < 0 {
            c.warn(format!("Negative {name} ({v}) of the input picture, using 0."));
            v = 0;
        }
        v += before.max(0) + after.max(0);
        if v > MAX_SIZE as i64 {
            c.warn(format!("The {name} would be {v}, using {MAX_SIZE}."));
        }
        v.clamp(1, MAX_SIZE as i64) as i32
    };
    let w = size("width", src.w, left, right);
    let h = size("height", src.h, top, bottom);

    let fill = c.pixel(4);
    let mut out = Bitmap::filled(w, h, fill);
    // The columns of the result that show the source.
    let x0 = left.clamp(0, w as i64) as usize;
    let x1 = (left + src.w as i64).clamp(0, w as i64) as usize;
    for y in 0..h {
        let sy = y as i64 - top;
        if sy >= 0 && sy < src.h as i64 && x0 < x1 {
            let from = (x0 as i64 - left) as usize;
            out.row_mut(y)[x0..x1].copy_from_slice(&src.row(sy as i32)[from..from + (x1 - x0)]);
        }
    }
    Ok(out.into())
}
