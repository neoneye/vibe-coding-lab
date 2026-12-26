//! Text: a coloured background, the picture above it if there is one, and lettering on top.
//! The browser draws the letters and their shadow; they arrive as the last input.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(1, 2)?;
    let letters = inputs[inputs.len() - 1];
    let mut out = Bitmap::filled(letters.w, letters.h, c.pixel(8));
    if inputs.len() == 2 {
        let below = inputs[0];
        let w = below.w.min(out.w) as usize;
        for y in 0..below.h.min(out.h) as usize {
            let (o, b) = (y * out.w as usize, y * below.w as usize);
            out.px[o..o + w].copy_from_slice(&below.px[b..b + w]);
        }
    }
    // The colours are laid over what is there in proportion to the alpha of the letters, and so is alpha itself.
    let over = |s: u8, d: u8, a: i32| {
        let v = s as i32 * a + d as i32 * (255 - a) + 127;
        v / 255
    };
    for (d, s) in out.px.iter_mut().zip(&letters.px) {
        let a = s.a as i32;
        if a != 0 {
            *d = Pixel::new(over(s.r, d.r, a), over(s.g, d.g, a), over(s.b, d.b, a), over(255, d.a, a));
        }
    }
    Ok(Buffer::Bitmap(out))
}
