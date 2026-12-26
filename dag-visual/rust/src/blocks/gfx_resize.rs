//! Resize: widens or narrows an image by repeating or removing columns and rows somewhere inside it,
//! so that borders and corners keep their shape.
use crate::blocks::gfx_transform::sample::copy_rect;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// How one axis is put together from the source.
struct Axis {
    /// Length of the part taken from the start, and from the end.
    head: i32,
    tail: i32,
    tail_to: i32,
    tail_from: i32,
    /// Where the repeated band begins.
    gap: i32,
}

fn axis(dst: i32, src: i32, offset: f32) -> Axis {
    let extra = dst - src;
    let mut a = Axis { head: 0, tail: 0, tail_to: 0, tail_from: 0, gap: 0 };
    if extra > 0 {
        let at = (remap(offset, -100.0, 100.0, 0.0, src as f32) as i32).clamp(0, src);
        a.head = at;
        a.gap = at;
        a.tail_to = at + extra;
        a.tail = dst - a.tail_to;
        a.tail_from = src - a.tail;
    } else if extra == 0 {
        a.head = dst;
    } else {
        let at = (remap(offset, -100.0, 100.0, 0.0, dst as f32) as i32).clamp(0, dst);
        a.head = at;
        a.tail = dst - at;
        a.tail_to = at;
        a.tail_from = src - a.tail;
    }
    a
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let dim = |size: i32, change: i32, name: &str| {
        let v = size.saturating_add(change);
        if v > MAX_SIZE {
            c.warn(format!("The {name} {v} is too big, using {MAX_SIZE}."));
        }
        v.clamp(1, MAX_SIZE)
    };
    let w = dim(src.w, c.int(0), "width");
    let h = dim(src.h, c.int(1), "height");
    let mut out = Bitmap::new(w, h);
    if w == src.w && h == src.h {
        let n = out.px.len();
        out.px.copy_from_slice(&src.px[..n]);
        return Ok(out.into());
    }
    let x = axis(w, src.w, c.float(2));
    let y = axis(h, src.h, c.float(3));
    copy_rect(&mut out, 0, 0, src, 0, 0, x.head, y.head);
    copy_rect(&mut out, x.tail_to, 0, src, x.tail_from, 0, x.tail, y.head);
    copy_rect(&mut out, 0, y.tail_to, src, 0, y.tail_from, x.head, y.tail);
    copy_rect(&mut out, x.tail_to, y.tail_to, src, x.tail_from, y.tail_from, x.tail, y.tail);

    // repeat the column before the gap (or, at the left edge, the first column after it)
    let extra_w = w - src.w;
    if extra_w > 0 {
        let from = if x.gap > 0 { x.gap - 1 } else { extra_w };
        for row in out.px.chunks_exact_mut(w as usize) {
            let p = row.get(from as usize).copied().unwrap_or_default();
            row[x.gap as usize..(x.gap + extra_w) as usize].fill(p);
        }
    }
    let extra_h = h - src.h;
    if extra_h > 0 {
        let from = if y.gap > 0 { y.gap - 1 } else { extra_h };
        let w = w as usize;
        for j in 0..extra_h {
            if from < h {
                let start = from as usize * w;
                out.px.copy_within(start..start + w, (y.gap + j) as usize * w);
            }
        }
    }
    Ok(out.into())
}
