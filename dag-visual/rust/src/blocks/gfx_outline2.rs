//! Outline2: finds edges with a Sobel filter or a contrast filter. The one pixel wide border stays transparent.
use crate::buffer::*;
use crate::ctx::*;

#[inline(always)]
fn channels(p: Pixel) -> [i32; 4] {
    [p.r as i32, p.g as i32, p.b as i32, p.a as i32]
}

#[inline(always)]
fn length(x: i32, y: i32) -> i32 {
    ((x * x + y * y) as f32).sqrt().min(255.0) as i32
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let algorithm = c.item(0);
    let threshold = c.int(1);
    let mut dest = Bitmap::new(src.w, src.h);
    if src.w < 3 || src.h < 3 {
        return Ok(dest.into());
    }
    let on = |v: i32| if v > threshold { 255 } else { 0 };
    let w = src.w as usize;
    for y in 1..src.h - 1 {
        let (above, here, below) = (src.row(y - 1), src.row(y), src.row(y + 1));
        let out = &mut dest.row_mut(y)[1..w - 1];
        let cells = out.iter_mut().zip(above.windows(3)).zip(here.windows(3)).zip(below.windows(3));
        for (((d, a), h), b) in cells {
            // The middle of the top and bottom rows is taken from the centre pixel.
            let p00 = channels(a[0]);
            let p01 = channels(h[1]);
            let p02 = channels(a[2]);
            let p10 = channels(h[0]);
            let p12 = channels(h[2]);
            let p20 = channels(b[0]);
            let p22 = channels(b[2]);
            let mut gx = [0i32; 4];
            let mut gy = [0i32; 4];
            let mut contrast = [0i32; 4];
            for k in 0..4 {
                gx[k] = (p00[k] + p10[k] * 2 + p20[k]) - (p02[k] + p12[k] * 2 + p22[k]);
                gy[k] = (p00[k] + p01[k] * 2 + p02[k]) - (p20[k] + p01[k] * 2 + p22[k]);
                contrast[k] = p01[k] * 6 - (p00[k] + p02[k] + p10[k] + p12[k] + p20[k] + p22[k]);
            }
            *d = match algorithm {
                0 => Pixel::new(length(gx[0], gy[0]), length(gx[1], gy[1]), length(gx[2], gy[2]), length(gx[3], gy[3])),
                1 => {
                    let v = length(gx.iter().sum::<i32>() / 4, gy.iter().sum::<i32>() / 4);
                    Pixel::new(v, v, v, v)
                }
                2 => Pixel::new(on(contrast[0]), on(contrast[1]), on(contrast[2]), on(contrast[3])),
                _ => {
                    let v = on(contrast.iter().sum());
                    Pixel::new(v, v, v, v)
                }
            };
        }
    }
    Ok(dest.into())
}
