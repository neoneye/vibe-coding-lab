//! Extract Texture: stretches a four-cornered area of an image into a flat rectangle.
//! "Inspect" shows the input with the chosen area drawn on it.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{lerp_clamped, remap};

#[derive(Clone, Copy)]
struct Corner {
    x: f32,
    y: f32,
}

fn between(t: f32, a: Corner, b: Corner) -> Corner {
    Corner { x: lerp_clamped(t, a.x, b.x), y: lerp_clamped(t, a.y, b.y) }
}

/// Corner coordinates run from -1 to 1 across the image.
fn to_pixel(b: &Bitmap, p: Corner) -> (i32, i32) {
    // far outside values are limited so that drawing the lines stays quick
    let f = |v: f32, size: i32| (remap(v, -1.0, 1.0, 0.0, (size - 1) as f32) as i32).clamp(-100_000, 100_000);
    (f(p.x, b.w), f(p.y, b.h))
}

fn plot(b: &mut Bitmap, x: i32, y: i32, p: Pixel) {
    if x >= 0 && x < b.w && y >= 0 && y < b.h {
        let i = y as usize * b.w as usize + x as usize;
        b.px[i] = p;
    }
}

fn line(b: &mut Bitmap, (x1, y1): (i32, i32), (x2, y2): (i32, i32)) {
    let dx = (x2 - x1).abs() as i64;
    let dy = (y2 - y1).abs() as i64;
    let steep = dx < dy;
    let (long, short) = if steep { (dy, dx) } else { (dx, dy) };
    let (sx, sy) = (if x1 > x2 { -1 } else { 1 }, if y1 > y2 { -1 } else { 1 });
    let mut d = 2 * short - long;
    let (mut x, mut y) = (x1, y1);
    for _ in 0..=long {
        plot(b, x, y, Pixel::new(255, 255, 255, 255));
        if d < 0 {
            d += 2 * short;
            if steep {
                y += sy;
            } else {
                x += sx;
            }
        } else {
            d += 2 * (short - long);
            x += sx;
            y += sy;
        }
    }
}

/// A small square frame with a dot in the middle.
fn marker(b: &mut Bitmap, at: Corner, color: Pixel) {
    let (x, y) = to_pixel(b, at);
    for j in -5..=5i32 {
        for i in -5..=5i32 {
            if i == 0 && j == 0 {
                plot(b, x, y, Pixel::new(255, 255, 255, 255));
            } else if i.abs() > 2 || j.abs() > 2 {
                plot(b, x + i, y + j, color);
            }
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let corner = |i: usize| Corner { x: c.float(i), y: c.float(i + 1) };
    let (tl, tr, bl, br) = (corner(1), corner(3), corner(5), corner(7));
    let dim = |i: usize, name: &str| {
        let v = c.int(i);
        if !(10..=MAX_SIZE).contains(&v) {
            c.warn(format!("The {name} {v} is out of range."));
        }
        v.clamp(10, MAX_SIZE)
    };
    let (dw, dh) = (dim(9, "width"), dim(10, "height"));

    if c.item(0) != 0 {
        let mut out = src.clone();
        marker(&mut out, tl, Pixel::new(255, 255, 0, 255));
        marker(&mut out, tr, Pixel::new(255, 0, 255, 255));
        marker(&mut out, bl, Pixel::new(0, 255, 255, 255));
        marker(&mut out, br, Pixel::new(170, 170, 170, 255));
        const LINES: i32 = 8;
        for (a0, a1, b0, b1) in [(tl, bl, tr, br), (tl, tr, bl, br)] {
            for i in 0..=LINES {
                let t = i as f32 / LINES as f32;
                let from = to_pixel(&out, between(t, a0, a1));
                let to = to_pixel(&out, between(t, b0, b1));
                line(&mut out, from, to);
            }
        }
        return Ok(out.into());
    }

    let mut out = Bitmap::new(dw, dh);
    let white = Pixel::new(255, 255, 255, 255);
    let (umax, vmax) = ((src.w - 1) as f32, (src.h - 1) as f32);
    // the top and bottom edges are the same for every row
    let edges: Vec<(Corner, Corner)> = (0..dw)
        .map(|x| {
            let t = x as f32 / (dw - 1) as f32;
            (between(t, tl, tr), between(t, bl, br))
        })
        .collect();
    for (y, row) in out.px.chunks_exact_mut(dw as usize).enumerate() {
        let t = y as f32 / (dh - 1) as f32;
        for (d, &(top, bottom)) in row.iter_mut().zip(&edges) {
            let u = lerp_clamped(t, top.x, bottom.x);
            let v = lerp_clamped(t, top.y, bottom.y);
            let x = remap(u, -1.0, 1.0, 0.0, umax) as i32;
            let y = remap(v, -1.0, 1.0, 0.0, vmax) as i32;
            *d = if x >= 0 && x < src.w && y >= 0 && y < src.h { src.at(x, y) } else { white };
        }
    }
    Ok(out.into())
}
