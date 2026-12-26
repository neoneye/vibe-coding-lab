//! Style2: like Style, but the stroke width is used as it is, not in thousandths.
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    super::path_style::restyle(c, 1.0)
}
