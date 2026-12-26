//! Hint: draws a horizontal and a vertical help line, one pixel wide.
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let mut out = c.bitmap()?.clone();
    let mode = c.item(0);
    if mode == 3 {
        return Ok(out.into());
    }
    // the offset counts from the first, the middle or the last pixel
    let place = |offset: i32, base: usize, size: i32| {
        let from = match base {
            1 => size / 2,
            2 => size - 1,
            _ => 0,
        };
        from.saturating_add(offset).clamp(0, size - 1)
    };
    let x = place(c.int(1), c.item(3), out.w) as usize;
    let y = place(c.int(2), c.item(4), out.h);
    let color = c.pixel(5);
    if mode != 1 {
        out.row_mut(y).fill(color);
    }
    if mode != 2 {
        let w = out.w as usize;
        out.px[x..].iter_mut().step_by(w).for_each(|p| *p = color);
    }
    Ok(out.into())
}
