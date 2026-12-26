//! Lightmap: a ball that is bright in the center and gets darker with the distance from it.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let (w, h) = (512, 512);
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        let dy = (y - h / 2) as f32;
        for (x, d) in out.row_mut(y).iter_mut().enumerate() {
            let dx = (x as i32 - w / 2) as f32;
            let v = (255 - (dx * dx + dy * dy).sqrt() as i32).max(0);
            *d = Pixel::new(v, v, v, v);
        }
    }
    Ok(out.into())
}
