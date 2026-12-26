//! Cell 1D: a Wolfram cellular automaton, one generation per row.
//! In the optional input very bright pixels force a cell off and very dark ones force it on.
use crate::buffer::*;
use crate::ctx::*;

// cell states besides 0 (dead) and 1 (alive)
const FORCE_DEAD: u8 = 3;
const FORCE_ALIVE: u8 = 4;

pub fn eval(c: &Ctx) -> Out {
    let (mut w, mut h) = (c.int(0).clamp(1, MAX_SIZE), c.int(1).clamp(1, MAX_SIZE));
    let input = if c.inputs.is_empty() { None } else { Some(c.bitmap()?) };
    if let Some(src) = input {
        (w, h) = (src.w.clamp(1, MAX_SIZE), src.h.clamp(1, MAX_SIZE));
    }
    let rule = c.int(2) as u32;
    let (wu, hu) = (w as usize, h as usize);
    let mut cells = vec![0u8; wu * hu];
    match input {
        Some(src) => {
            for y in 0..h.min(src.h) {
                for (cell, p) in cells[y as usize * wu..][..wu].iter_mut().zip(src.row(y)) {
                    let sum = p.r as i32 + p.g as i32 + p.b as i32 - 381;
                    *cell = if sum > 300 {
                        FORCE_DEAD
                    } else if sum < -300 {
                        FORCE_ALIVE
                    } else {
                        0
                    };
                }
            }
        }
        None => cells[wu / 2] = 1,
    }
    if wu > 2 {
        for y in 0..hu - 1 {
            let (above, below) = cells[y * wu..(y + 2) * wu].split_at_mut(wu);
            for (out, n) in below[1..wu - 1].iter_mut().zip(above.windows(3)) {
                // forced cells can push the pattern past the eight rule bits, where the rule is empty
                let pattern = n[0] as u32 * 4 + n[1] as u32 * 2 + n[2] as u32;
                *out = match *out {
                    FORCE_DEAD => 0,
                    FORCE_ALIVE => 1,
                    _ => ((rule & (1 << pattern)) != 0) as u8,
                };
            }
        }
    }
    let px = cells.iter().map(|&v| if v > 0 { Pixel::default() } else { Pixel::new(255, 255, 255, 255) }).collect();
    Ok(Bitmap { w, h, px }.into())
}
