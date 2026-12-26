//! Random Cells: a cellular automaton with chance. Every line follows from the one above it: the number of living
//! cells above a cell decides how likely it is to live.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let cell = c.int(2).clamp(1, 64);
    let seed = c.int(8);
    let chance: [f32; 4] = std::array::from_fn(|i| c.float(4 + i) * 0.01);
    let (gw, gh) = ((w + cell - 1) / cell, (h + cell - 1) / cell);
    let n = gw as usize;
    let mut row: Vec<u8> = (0..gw)
        .map(|x| match c.item(3) {
            0 => (x == gw / 2) as u8,
            1 => (unit(hash(seed, x, -1)) < 0.5) as u8,
            _ => 1,
        })
        .collect();
    let colors = [c.pixel(9), c.pixel(10)];
    let mut out = Bitmap::new(w, h);
    for y in 0..gh {
        for j in y * cell..((y + 1) * cell).min(h) {
            for (x, p) in out.row_mut(j).iter_mut().enumerate() {
                *p = colors[row[x / cell as usize] as usize];
            }
        }
        row = (0..n)
            .map(|x| {
                let above = row[(x + n - 1) % n] + row[x] + row[(x + 1) % n];
                (unit(hash(seed, x as i32, y)) < chance[above as usize]) as u8
            })
            .collect();
    }
    Ok(out.into())
}
