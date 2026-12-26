//! Transform2: zooms, rotates and moves shapes, leaving the stroke width alone.
use super::path_edit::common::pt;
use super::path_transform::{transform_shapes, zoom_factor};
use crate::ctx::*;
use crate::mathx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.paths(1, 1)?[0];
    let zoom = zoom_factor(c.float(1));
    let (sin, cos) = deg2rad(c.float(2)).sin_cos();
    let (cx, cy) = (c.float(3) * 0.01, c.float(4) * 0.01);
    let out = transform_shapes(c, src, 1.0, zoom, |p| {
        let (x, y) = (p.x * zoom, p.y * zoom);
        pt(x * cos - y * sin + cx, x * sin + y * cos + cy)
    });
    Ok(out.into())
}
