//! Thinning: peels a shape layer by layer until lines of one pixel remain (Zhang and Suen's method).
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w as usize, src.h as usize);
    let limit = c.float(1) * 0.01;
    let dark = c.item(0) == 1;
    let amount = c.float(2) * 0.01;
    // One empty pixel all around saves the checks at the edge.
    let row = w + 2;
    let mut on = vec![0u8; row * (h + 2)];
    for y in 0..h {
        for x in 0..w {
            let p = src.px[y * w + x];
            on[(y + 1) * row + x + 1] = (p.a > 127 && (light(p) > limit) != dark) as u8;
        }
    }
    let around = [-(row as isize), 1 - row as isize, 1, row as isize + 1, row as isize, row as isize - 1, -1, -(row as isize) - 1];
    // Which of the 256 neighbourhoods lose their middle, for each half of a round.
    let table: [[bool; 256]; 2] = std::array::from_fn(|half| {
        std::array::from_fn(|n| {
            let b = |i: usize| (n >> (i % 8)) & 1;
            let count = (0..8).map(b).sum::<usize>();
            let turns = (0..8).filter(|&i| b(i) == 0 && b(i + 1) == 1).count();
            let (one, two) = if half == 0 { (b(0) * b(2) * b(4), b(2) * b(4) * b(6)) } else { (b(0) * b(2) * b(6), b(0) * b(4) * b(6)) };
            (2..=6).contains(&count) && turns == 1 && one == 0 && two == 0
        })
    });
    let mut live: Vec<usize> = (0..on.len()).filter(|&i| on[i] == 1).collect();
    // The round in which a pixel goes; what never goes is the skeleton.
    let mut gone = vec![0u32; on.len()];
    let mut round = 0;
    loop {
        round += 1;
        let before = live.len();
        for t in &table {
            let drop: Vec<usize> = live
                .iter()
                .copied()
                .filter(|&i| {
                    let mut n = 0;
                    for (k, d) in around.iter().enumerate() {
                        n |= (on[(i as isize + d) as usize] as usize) << k;
                    }
                    t[n]
                })
                .collect();
            for i in drop {
                on[i] = 0;
                gone[i] = round;
            }
            live.retain(|&i| on[i] == 1);
        }
        if live.len() == before {
            break;
        }
    }
    let keep_from = (amount * round as f32).ceil() as u32;
    let (line, back) = (c.pixel(3), c.pixel(4));
    let mut out = Bitmap::new(src.w, src.h);
    for y in 0..h {
        for x in 0..w {
            let i = (y + 1) * row + x + 1;
            out.px[y * w + x] = if on[i] == 1 || gone[i] > keep_from { line } else { back };
        }
    }
    Ok(out.into())
}
