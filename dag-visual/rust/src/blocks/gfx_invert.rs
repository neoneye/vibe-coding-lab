//! Invert: each output channel can be kept, inverted, turned on or off, or taken from another channel.
use super::gfx_bias::color_tools::map_pixels;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    // Sources: off, on, then red, red inverted, green, green inverted and so on.
    const PICK: [[usize; 10]; 4] = [
        [2, 3, 1, 0, 4, 5, 6, 7, 8, 9],
        [4, 5, 1, 0, 2, 3, 6, 7, 8, 9],
        [6, 7, 1, 0, 2, 3, 4, 5, 8, 9],
        [8, 9, 1, 0, 2, 3, 4, 5, 6, 7],
    ];
    // Per output channel: the bit position to read, which bits to keep and which to flip.
    let ops: [(u32, u32, u32); 4] = std::array::from_fn(|i| match PICK[i][c.item(i).min(9)] {
        0 => (0, 0, 0),
        1 => (0, 0, 255),
        k => (((k as u32 - 2) / 2) * 8, 255, if k % 2 == 1 { 255 } else { 0 }),
    });
    let [r, g, b, a] = ops;
    let out = map_pixels(src, |p| {
        let v = p.value();
        let take = |(from, keep, flip): (u32, u32, u32)| ((v >> from) & keep) ^ flip;
        Pixel::from_value(take(r) | take(g) << 8 | take(b) << 16 | take(a) << 24)
    });
    Ok(out.into())
}
