//! Slice: cuts out one of the nine parts of an image (corners, edges, centre),
//! or shows all nine pulled apart.
use crate::blocks::gfx_transform::sample::copy_rect;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (sw, sh) = (src.w, src.h);
    // list position: 0 shows everything, 1..9 are the parts, row by row
    let part = c.item(0).min(9);
    let bw = c.int(1).clamp(1, 1000);
    let bh = c.int(2).clamp(1, 1000);
    let (w, h) = if part == 0 {
        (
            if bw * 2 >= sw { bw * 2 + 1 } else { sw + 2 },
            if bh * 2 >= sh { bh * 2 + 1 } else { sh + 2 },
        )
    } else {
        let p = part - 1;
        (
            if p % 3 == 1 { sw - 2 * bw } else { bw },
            if p / 3 == 1 { sh - 2 * bh } else { bh },
        )
    };
    let (w, h) = (w.clamp(1, MAX_SIZE), h.clamp(1, MAX_SIZE));
    let mut out = Bitmap::filled(w, h, Pixel::new(255, 0, 0, 0));

    let bw = c.int(1).clamp(0, 1000);
    let bh = c.int(2).clamp(0, 1000);
    let (cap_w, cap_h) = (sw.min(w), sh.min(h));
    // sizes and positions of the three columns and the three rows
    let widths = [bw.min(cap_w), (sw - bw * 2).clamp(0, cap_w), bw.min(cap_w)];
    let heights = [bh.min(cap_h), (sh - bh * 2).clamp(0, cap_h), bh.min(cap_h)];
    let from_x = [0, (sw - widths[1]) / 2, sw - widths[2]];
    let from_y = [0, (sh - heights[1]) / 2, sh - heights[2]];
    let (to_x, to_y) = if part == 0 {
        ([0, widths[0] + 1, w - widths[2]], [0, heights[0] + 1, h - heights[2]])
    } else {
        ([0, (w - widths[1]) / 2, w - widths[2]], [0, (h - heights[1]) / 2, h - heights[2]])
    };
    for p in 0..9 {
        if part != 0 && p != part - 1 {
            continue;
        }
        let (i, j) = (p % 3, p / 3);
        // a part that doesn't fit is left out
        if to_x[i] + widths[i] <= w && to_y[j] + heights[j] <= h && to_x[i] >= 0 && to_y[j] >= 0 {
            copy_rect(&mut out, to_x[i], to_y[j], src, from_x[i], from_y[j], widths[i], heights[j]);
        }
    }
    Ok(out.into())
}
