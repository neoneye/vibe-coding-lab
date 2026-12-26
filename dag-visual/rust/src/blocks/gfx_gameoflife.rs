//! Game of Life: runs a number of generations on a wrapping grid. Pixels brighter than mid grey start alive.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let generations = c.int(0).clamp(0, 25);
    let highlife = c.item(1) == 1;
    let (w, h) = (src.w as usize, src.h as usize);
    if w < 3 || h < 3 {
        return Ok(src.clone().into());
    }
    let mut cells: Vec<u8> = src.px.iter().map(|p| (p.r as u32 + p.g as u32 + p.b as u32 > 381) as u8).collect();
    let mut next = vec![0u8; w * h];
    // three neighbouring rows, each with one wrapped cell at both ends
    let mut rows = [vec![0u8; w + 2], vec![0u8; w + 2], vec![0u8; w + 2]];
    let born_at_6 = highlife as u8;
    for _ in 0..generations {
        for (y, out) in next.chunks_exact_mut(w).enumerate() {
            for (k, row) in rows.iter_mut().enumerate() {
                let from = &cells[(y + h + k - 1) % h * w..][..w];
                row[1..=w].copy_from_slice(from);
                row[0] = from[w - 1];
                row[w + 1] = from[0];
            }
            let [above, here, below] = &rows;
            let neighbours = above.windows(3).zip(here.windows(3)).zip(below.windows(3));
            for (o, ((a, b), c)) in out.iter_mut().zip(neighbours) {
                let n = a[0] + a[1] + a[2] + b[0] + b[2] + c[0] + c[1] + c[2];
                let born = (n == 3) as u8 | (born_at_6 & (n == 6) as u8);
                let survives = (n == 2) as u8 | (n == 3) as u8;
                *o = (b[1] & survives) | ((b[1] ^ 1) & born);
            }
        }
        std::mem::swap(&mut cells, &mut next);
    }
    let px = cells.iter().map(|&v| Pixel::from_value(v as u32 * 0x00ff_ffff)).collect();
    Ok(Bitmap { w: src.w, h: src.h, px }.into())
}
