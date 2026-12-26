//! Mount2: like Mount, but the copies keep the stroke width of the shape.
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    super::path_mount::mount(c, false)
}
