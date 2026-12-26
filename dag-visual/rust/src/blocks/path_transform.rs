//! Transform: zooms, stretches, rotates, moves and mirrors all shapes, or the shapes with a tag.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

/// Zoom slider value to factor: 100 steps are a factor of 1.75.
pub fn zoom_factor(v: f32) -> f32 {
    (v * 0.01 * 1.75f32.ln()).exp()
}

/// Transforms the points of the shapes that have the tag chosen in parameter 0, and scales their
/// stroke width by `stroke`.
pub fn transform_shapes(c: &Ctx, src: &Path, stroke: f32, arc: f32, f: impl Fn(Point) -> Point) -> Path {
    let tag = tag_name(c.item(0));
    let groups = src.groups.iter().map(|g| {
        let mut out = empty_copy(g);
        out.stroke_width *= stroke;
        out.segments = if tag.as_deref().is_some_and(|t| !has_tag(&g.tags, t)) {
            g.segments.clone()
        } else {
            g.segments.iter().map(|s| map_points(s, arc, &f)).collect()
        };
        out
    });
    Path { groups: groups.collect() }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.paths(1, 1)?[0];
    let zoom = zoom_factor(c.float(1));
    let (sin, cos) = deg2rad(c.float(2)).sin_cos();
    let (cx, cy) = (c.float(3) * 0.01, c.float(4) * 0.01);
    let aspect = c.float(5) * 0.01;
    let flip = c.item(6);
    let (fx, fy) = (if flip & 1 != 0 { -1.0 } else { 1.0 }, if flip & 2 != 0 { -1.0 } else { 1.0 });

    let percent = clampf(remap(aspect, -1.0, 1.0, 0.0, 1.0), 0.05, 0.95);
    let angle = interpolate_cosine(percent, 0.0, (std::f64::consts::PI * 0.5) as f32);
    let zx = ((zoom * angle.cos()) as f64 * std::f64::consts::SQRT_2) as f32;
    let zy = ((zoom * angle.sin()) as f64 * std::f64::consts::SQRT_2) as f32;

    // stroke width and arc radius follow the zoom, not the aspect
    let out = transform_shapes(c, src, zoom, zoom, |p| {
        let (x, y) = (p.x * zx, p.y * zy);
        pt((x * cos - y * sin + cx) * fx, (x * sin + y * cos + cy) * fy)
    });
    Ok(out.into())
}

/// Eases from `a` to `b` along half a cosine wave.
pub fn interpolate_cosine(t: f32, a: f32, b: f32) -> f32 {
    if t <= 0.0 {
        return a;
    }
    if t >= 1.0 {
        return b;
    }
    let amount = ((1.0 - (t as f64 * std::f64::consts::PI).cos()) * 0.5) as f32;
    a + (b - a) * amount
}
