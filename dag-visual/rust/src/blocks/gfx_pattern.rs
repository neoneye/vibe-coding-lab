//! Pattern: test pictures (checkerboard, lines, colour bars and two old-school effects).
use crate::buffer::*;
use crate::ctx::*;

const WHITE: Pixel = Pixel { r: 255, g: 255, b: 255, a: 0 };
const BLACK: Pixel = Pixel { r: 0, g: 0, b: 0, a: 0 };

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    if !c.inputs.is_empty() {
        c.warn(format!("{} doesn't need any input. It will be ignored.", c.label));
    }
    let mut out = Bitmap::new(w, h);
    match c.item(2).min(5) {
        0 => fill(&mut out, |x, y| if (x + y) & 1 == 0 { WHITE } else { BLACK }),
        1 => fill(&mut out, |_, y| if y & 1 == 0 { WHITE } else { BLACK }),
        2 => fill(&mut out, |x, _| if x & 1 == 0 { WHITE } else { BLACK }),
        3 => colour_bars(&mut out),
        4 => bands(&mut out),
        _ => rings(&mut out),
    }
    Ok(out.into())
}

#[inline(always)]
fn fill(out: &mut Bitmap, f: impl Fn(usize, usize) -> Pixel) {
    let w = out.w as usize;
    for (y, row) in out.px.chunks_exact_mut(w).enumerate() {
        for (x, p) in row.iter_mut().enumerate() {
            *p = f(x, y);
        }
    }
}

fn colour_bars(out: &mut Bitmap) {
    const BARS: [(u8, u8, u8); 7] =
        [(255, 255, 255), (255, 255, 0), (0, 255, 255), (0, 255, 0), (255, 0, 255), (255, 0, 0), (0, 0, 255)];
    let w = out.w as usize;
    let narrow = w / 7;
    if narrow == 0 {
        out.px.fill(WHITE);
        return;
    }
    let first = w - 6 * narrow;
    let row: Vec<Pixel> = (0..w)
        .map(|x| {
            let bar = if x < first { 0 } else { 1 + (x - first) / narrow };
            let (r, g, b) = BARS[bar.min(6)];
            Pixel { r, g, b, a: 0 }
        })
        .collect();
    out.px.chunks_exact_mut(w).for_each(|d| d.copy_from_slice(&row));
}

/// Diagonal stripes switching direction in blocks, in four bands: red, green, blue and grey.
fn bands(out: &mut Bitmap) {
    let (w, h) = (out.w, out.h);
    fill(out, |x, y| {
        let (x, y) = (x as i32, y as i32);
        let block = ((((x >> 3) * (y >> 3)) >> 4) & 7) > 1;
        let set = (((if block { x + y } else { x - y }) >> 3) & 1) as u8;
        let ramp = (x * 127 / w) as u8;
        let level = if set == 1 { ramp } else { ramp.wrapping_add(128) };
        let (r, g, b) = if y < h / 4 {
            (level, 0, 0)
        } else if y < h / 2 {
            (0, level, 0)
        } else if y < h - h / 4 {
            (0, 0, level)
        } else {
            (level, level, level)
        };
        Pixel { r, g, b, a: 255 }
    });
}

/// A 7 x 7 x 5 colour cube indexed by x times y.
fn rings(out: &mut Bitmap) {
    let mut table = [WHITE; 256];
    table[..5].fill(BLACK);
    for i in 0..245 {
        let (r, g, b) = (i / 35, i / 5 % 7, i % 5);
        table[i + 5] = Pixel::new((r * 255 / 6) as i32, (g * 255 / 6) as i32, (b * 255 / 5) as i32, 0);
    }
    table[250] = BLACK;
    fill(out, |x, y| table[((x / 2) * (y / 2)) & 255]);
}
