//! Distance: shows how far each pixel is from the edge of the bright or dark areas, as intensity.
use crate::buffer::*;
use crate::ctx::*;

/// Sweeps the picture to and fro, letting every pixel take a shorter offset from a diagonal neighbour.
fn by_offsets(src: &Bitmap, dest: &mut Bitmap, level: i32) {
    let (w, h) = (src.w as usize, src.h as usize);
    // For every pixel: (dx, dy) to the nearest dark pixel found so far.
    let mut d: Vec<[u32; 2]> = src
        .px
        .iter()
        .map(|p| if p.r as i32 + p.g as i32 + p.b as i32 >= level { [255; 2] } else { [0; 2] })
        .collect();
    let square = |v: [u32; 2]| v[0] * v[0] + v[1] * v[1];
    for sweep in 1..=100 {
        if w < 3 || h < 3 {
            break;
        }
        let backwards = sweep & 1 == 1;
        let mut changed = false;
        for row in 1..h - 1 {
            let y = if backwards { h - 1 - row } else { row };
            for col in 1..w - 1 {
                let x = if backwards { w - 1 - col } else { col };
                let i = y * w + x;
                let mut best = d[i];
                let mut least = square(best);
                if least == 0 {
                    continue;
                }
                let mut found = false;
                for n in [i - w - 1, i - w + 1, i + w - 1, i + w + 1] {
                    let v = [d[n][0] + 1, d[n][1] + 1];
                    let s = square(v);
                    if s < least {
                        (best, least, found) = (v, s, true);
                    }
                }
                if found {
                    d[i] = best;
                    changed = true;
                }
            }
        }
        if !changed {
            break;
        }
    }

    let mut lut = vec![0u8; 32000];
    for (i, l) in lut.iter_mut().enumerate().skip(1) {
        let v = (i as f32).sqrt() * 3.0 + 50.0;
        let mut g = (v / 255.0).powf(0.45);
        g -= 0.5;
        g *= 2.18;
        g += 0.5;
        g += -0.02;
        *l = ((g.max(0.0).min(1.0) * 255.0) as i32).min(255) as u8;
    }
    for (o, &v) in dest.px.iter_mut().zip(&d) {
        let s = square(v) as usize;
        let i = if s < 32000 { lut[s] } else { 255 } as i32;
        *o = Pixel::new(i, i, i, i);
    }
}

/// Repeatedly sets every inner pixel to one more than its smallest neighbour, unless a neighbour is zero.
fn by_growing(src: &Bitmap, dest: &mut Bitmap, level: i32, invert: bool) {
    let (w, h) = (src.w as usize, src.h as usize);
    let (on, off) = if invert { (1, 0) } else { (0, 1) };
    let mut v: Vec<i32> = src.px.iter().map(|p| if p.r as i32 + p.g as i32 + p.b as i32 >= level { on } else { off }).collect();
    if w >= 3 && h >= 3 {
        let mut vertical = vec![0i32; w];
        let mut rest = vec![0i32; w];
        // A row only needs another look when it or a row next to it changed since its last visit.
        let mut changed = vec![true; h];
        for _ in 0..101 {
            let mut any = false;
            for y in 1..h - 1 {
                // changed[y - 1] is from this round, the others are from the previous one.
                if !(changed[y - 1] || changed[y] || changed[y + 1]) {
                    continue;
                }
                {
                    let (above, below) = (&v[(y - 1) * w..y * w], &v[(y + 1) * w..(y + 2) * w]);
                    for ((m, &a), &b) in vertical.iter_mut().zip(above).zip(below) {
                        *m = a.min(b);
                    }
                }
                let row = &mut v[y * w..(y + 1) * w];
                for x in 1..w - 1 {
                    rest[x] = vertical[x - 1].min(vertical[x]).min(vertical[x + 1]).min(row[x + 1]).min(1_000_000);
                }
                let mut moved = false;
                let mut left = row[0];
                for x in 1..w - 1 {
                    let least = rest[x].min(left);
                    let new = if least == 0 { row[x] } else { least + 1 };
                    moved |= new != row[x];
                    row[x] = new;
                    left = new;
                }
                changed[y] = moved;
                any |= moved;
            }
            // The outer rows never change.
            changed[0] = false;
            changed[h - 1] = false;
            if !any {
                break;
            }
        }
    }
    for (o, &v) in dest.px.iter_mut().zip(&v) {
        *o = Pixel::new(v, v, v, v);
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let algorithm = c.item(0);
    let mode = c.item(1);
    let level = (1.0 + (764.0 - 1.0) * (c.float(2) - 0.0) / (1.0 - 0.0)) as i32;
    let mut dest = Bitmap::new(src.w, src.h);
    if algorithm == 0 {
        by_offsets(src, &mut dest, level);
    } else {
        by_growing(src, &mut dest, level, mode & 1 == 1);
    }
    Ok(dest.into())
}
