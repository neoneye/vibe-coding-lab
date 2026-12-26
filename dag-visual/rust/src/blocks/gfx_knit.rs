//! Knit: rows of stitches in wool, in one colour, with a pattern, or in the colours of a picture.
use super::tools::*;
use crate::ctx::*;

/// Rows of a small pattern, repeated from left to right. 0 is the first colour.
const NORDIC: [&str; 24] = [
    "000000000000", "010001000100", "111011101110", "010001000100", "000000000000", "222222222222", "000000000000", "000001000000",
    "010011100100", "011001001100", "001101011000", "110010100110", "011101110111", "110010100110", "001101011000", "011001001100",
    "010011100100", "000001000000", "000000000000", "222222222222", "000000000000", "020202020202", "202020202020", "000000000000",
];

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let wide = c.float(2).max(3.0);
    let pattern = c.item(3);
    let depth = c.float(4) * 0.01;
    let fuzz = c.float(5) * 0.01;
    let wool = [color(c, 6), color(c, 7), color(c, 8)];
    let seed = c.int(10);
    let step = [1.0, 1.0, 8.0, 12.0][pattern.min(3)];
    let cols = (w as f32 / wide / step).round().max(1.0) * step;
    let up = [1.0, 12.0, 8.0, 24.0][pattern.min(3)];
    let rows = (h as f32 / wide / 0.78 / up).round().max(1.0) * up;
    let (sx, sy) = (cols / w as f32, rows / h as f32);
    let small = picture.as_ref().map(|p| {
        let mut px = to_floats(p);
        soften(&mut px, w, h, wide * 0.5);
        px
    });
    let yarn = |i: i32, j: i32| -> Rgba {
        if let Some(px) = &small {
            return sample(px, w, h, (i as f32 + 0.5) / sx, (j as f32 + 0.5) / sy);
        }
        let (i, j) = (i.rem_euclid(cols as i32), j.rem_euclid(rows as i32));
        wool[match pattern {
            0 => 0,
            1 => [0, 0, 0, 0, 1, 1, 2, 2, 1, 1, 0, 0][(j % 12) as usize],
            2 => {
                let k = i % 8;
                [0, 0, 1, 1, 2, 2, 0, 0][((if k < 4 { k } else { 7 - k } + j) % 8) as usize]
            }
            _ => (NORDIC[(j % 24) as usize].as_bytes()[(i % 12) as usize] - b'0') as usize,
        }]
    };
    let mut out = Vec::with_capacity((w * h) as usize);
    let mut z = Vec::with_capacity((w * h) as usize);
    let (lean_c, lean_s) = (0.42f32.cos(), 0.42f32.sin());
    for y in 0..h {
        for x in 0..w {
            let (tx, ty) = ((x as f32 + 0.5) * sx, (y as f32 + 0.5) * sy);
            let i = tx as i32;
            let j = ty as i32;
            let side = if tx - i as f32 > 0.5 { 1.0 } else { -1.0 };
            let (mut best, mut row, mut ply) = (-1.0f32, j, 0.0);
            // each half of a stitch is a leaning oval that reaches into the row below
            for k in -1..=1 {
                let dx = (tx - i as f32 - 0.5 - side * 0.245) * side;
                let dy = (ty - (j + k) as f32 - 0.5) * 0.78;
                let along = dy * lean_c - dx * lean_s;
                let across = dy * lean_s + dx * lean_c;
                let q = (along / 0.66).powi(2) + (across / 0.255).powi(2);
                if q < 1.0 {
                    let rise = (1.0 - q).sqrt() + along * 0.5;
                    if rise > best {
                        best = rise;
                        row = j + k;
                        ply = (along * 3.2 - across * 2.6) * std::f32::consts::TAU + side;
                    }
                }
            }
            let fine = if wide >= 7.0 { ply.sin() } else { 0.0 };
            let speck = unit(hash(seed, x, y)) - 0.5;
            let dark = if best < 0.0 { 0.35 } else { (0.72 + best * 0.4).min(1.06) };
            out.push(lit(yarn(i, row), dark * (1.0 + fuzz * (fine * 0.14 + speck * 0.35))));
            z.push((best.max(0.0) + fine * 0.05) * wide * 0.4 * depth);
        }
    }
    for (p, l) in out.iter_mut().zip(relief(&z, w, h, c.float(9), true)) {
        *p = lit(*p, 0.35 + l * 0.65);
    }
    Ok(to_bitmap(w, h, &out).into())
}
