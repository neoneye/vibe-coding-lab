//! Solid: a picture filled with one colour.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    if !c.inputs.is_empty() {
        c.warn(format!("{} doesn't need any input. It will be ignored.", c.label));
    }
    Ok(Bitmap::filled(w, h, c.pixel(2)).into())
}
