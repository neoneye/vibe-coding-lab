//! Crop: removes or adds space around an image, either tiling it or filling with a colour.
use crate::blocks::gfx_transform::sample::copy_rect;
use crate::buffer::*;
use crate::ctx::*;

fn size(c: &Ctx, i: usize, name: &str) -> i32 {
    let v = c.int(i);
    if v < 0 {
        c.warn(format!("Negative {name} ({v}), using 1."));
    } else if v > MAX_SIZE {
        c.warn(format!("The {name} {v} is too big, using {MAX_SIZE}."));
    }
    v.clamp(1, MAX_SIZE)
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (size(c, 0, "width"), size(c, 1, "height"));
    // where the top left corner of the output lies in the input
    let left = -(c.int(2).saturating_add((w - src.w) / 2));
    let top = -(c.int(3).saturating_add((h - src.h) / 2));
    if c.item(5) != 0 {
        let mut out = Bitmap::filled(w, h, c.pixel(4));
        let (dx, sx) = (left.saturating_neg().max(0), left.max(0));
        let (dy, sy) = (top.saturating_neg().max(0), top.max(0));
        copy_rect(&mut out, dx, dy, src, sx, sy, w - dx, h - dy);
        return Ok(out.into());
    }
    let mut out = Bitmap::new(w, h);
    let first = left.rem_euclid(src.w) as usize;
    let y0 = top.rem_euclid(src.h);
    for (j, row) in out.px.chunks_exact_mut(w as usize).enumerate() {
        let line = src.row((y0 + j as i32) % src.h);
        let mut from = first;
        let mut x = 0;
        while x < row.len() {
            let n = (line.len() - from).min(row.len() - x);
            row[x..x + n].copy_from_slice(&line[from..from + n]);
            x += n;
            from = 0;
        }
    }
    Ok(out.into())
}
