//! Repeat: despite its name this block changes fill and stroke, exactly like Style.
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    super::path_style::restyle(c, 0.001)
}
