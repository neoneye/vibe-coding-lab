//! Glitch: blocks in the wrong place, colours apart and repeated lines, like a damaged file.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let amount = c.float(0) * 0.01;
    let far = c.float(1) * 0.01 * w as f32;
    let size = c.int(2).clamp(2, 400);
    let split = c.float(3) * w as f32 / 1000.0;
    let stuck = c.float(4) * 0.01;
    let swap = c.float(5) * 0.01;
    let lines = c.float(6) * 0.01;
    let seed = c.int(7);
    let mut r = Rng::new(seed);
    let row = w as usize;
    let mut px = src.px.clone();
    // bands that slid sideways
    let mut y = 0;
    while y < h {
        let tall = (size as f32 * (0.15 + r.unit() * r.unit() * 2.2)) as i32 + 1;
        let end = (y + tall).min(h);
        if r.unit() < amount * 0.75 {
            let by = ((r.unit() + r.unit() - 1.0) * far) as i32;
            for yy in y..end {
                px[yy as usize * row..(yy as usize + 1) * row].rotate_right(by.rem_euclid(w) as usize);
            }
        }
        y = end;
    }
    // blocks copied from elsewhere, some with their colours mixed up
    let blocks = (amount * 60.0 * (r.unit() + 0.5)) as i32;
    for _ in 0..blocks {
        let (bw, bh) = (size * (1 + r.below(6)), (size / 2 * (1 + r.below(3))).max(1));
        let (x, y) = (r.below(w) / size * size, r.below(h) / size * size);
        let (fx, fy) = ((x as f32 + (r.unit() - 0.5) * far * 2.0) as i32, y + r.below(size * 4 + 1) - size * 2);
        let kind = if r.unit() < swap { 1 + r.below(4) } else { 0 };
        for j in 0..bh.min(h - y) {
            for i in 0..bw.min(w - x) {
                let p = src.px[(fy + j).rem_euclid(h) as usize * row + (fx + i).rem_euclid(w) as usize];
                px[(y + j) as usize * row + (x + i) as usize] = match kind {
                    0 => p,
                    1 => Pixel { r: p.g, g: p.b, b: p.r, a: p.a },
                    2 => Pixel { r: 255 - p.r, g: 255 - p.g, b: 255 - p.b, a: p.a },
                    3 => Pixel { r: 0, g: p.g, b: p.g, a: p.a },
                    _ => Pixel { r: p.r & 0xc0, g: p.g & 0xc0, b: p.b | 0x80, a: p.a },
                };
            }
        }
    }
    // a pixel that is repeated to the end of its block
    for _ in 0..(stuck * 40.0) as i32 {
        let (x, y) = (r.below(w), r.below(h));
        let (long, tall) = ((r.unit() * r.unit() * w as f32) as i32, 1 + r.below(size));
        for j in y..(y + tall).min(h) {
            let p = px[j as usize * row + x as usize];
            for i in x..(x + long).min(w) {
                px[j as usize * row + i as usize] = p;
            }
        }
    }
    let mut out = px.clone();
    for y in 0..h {
        let band = y / size.max(1);
        // the colours drift apart by a different amount in each band
        let k = if split == 0.0 { 0 } else { (split * (0.6 + 0.8 * unit(hash(seed + 1, band, 0)))) as i32 };
        let dark = if lines > 0.0 && y % 3 == 2 { 1.0 - lines * 0.6 } else { 1.0 };
        for x in 0..w {
            let i = y as usize * row;
            let a = px[i + (x - k).clamp(0, w - 1) as usize];
            let m = px[i + x as usize];
            let b = px[i + (x + k).clamp(0, w - 1) as usize];
            let f = |v: u8| (v as f32 * dark) as u8;
            out[i + x as usize] = Pixel { r: f(a.r), g: f(m.g), b: f(b.b), a: m.a.max(a.a.min(b.a)) };
        }
    }
    Ok(Bitmap { w, h, px: out }.into())
}
