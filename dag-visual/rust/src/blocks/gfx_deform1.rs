//! Deform1: moves each pixel by whole steps given by the red and green of a second image.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (image, map) = (inputs[0], inputs[1]);
    if image.w != map.w || image.h != map.h {
        return Err("Deform1 needs two images of the same size.".into());
    }
    let (w, h) = (image.w, image.h);
    let mut out = Bitmap::new(w, h);
    // the step for each value of red and green, already wrapped into the image
    let step_x: [i32; 256] = std::array::from_fn(|v| (v as i32 - 128).rem_euclid(w));
    let step_y: [i32; 256] = std::array::from_fn(|v| (v as i32 - 128).rem_euclid(h));
    let source = &image.px[..out.px.len()];
    for (y, row) in out.px.chunks_exact_mut(w as usize).enumerate() {
        for (x, (d, p)) in row.iter_mut().zip(map.row(y as i32)).enumerate() {
            let mut sx = x as i32 + step_x[p.r as usize];
            if sx >= w {
                sx -= w;
            }
            let mut sy = y as i32 + step_y[p.g as usize];
            if sy >= h {
                sy -= h;
            }
            *d = source[sy as usize * w as usize + sx as usize];
        }
    }
    Ok(out.into())
}
