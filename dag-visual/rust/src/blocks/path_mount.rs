//! Mount: places a copy of the right input (or a square) on every point of the left input that has
//! the chosen tag.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

fn square() -> Path {
    let r = 0.9;
    let mut g = new_group("notag");
    g.segments = vec![move_to(-r, -r, ""), line_to(r, -r, ""), line_to(r, r, ""), line_to(-r, r, ""), Segment::Close];
    Path { groups: vec![g] }
}

/// `scale_stroke` also scales the stroke width of the mounted copies.
pub fn mount(c: &Ctx, scale_stroke: bool) -> Out {
    let src = c.paths(1, 2)?;
    let dummy;
    let shape: &Path = match src.get(1) {
        Some(p) => p,
        None => {
            dummy = square();
            &dummy
        }
    };
    let tag = format!("tag{}", c.item(0) + 1);
    let zoom = clampf(c.float(2), 1.0, 100.0) * 0.01;
    let (sin, cos) = deg2rad(c.float(3)).sin_cos();

    let points: Vec<Point> = src[0]
        .groups
        .iter()
        .flat_map(|g| &g.segments)
        .filter_map(|s| match s {
            Segment::Move { p, tags } | Segment::Line { p, tags } | Segment::Curve { p, tags, .. } | Segment::Arc { p, tags, .. } => has_tag(tags, &tag).then_some(*p),
            Segment::Close => None,
        })
        .collect();

    // every copy costs its segments, and each shape in it something too
    let cost = segment_count(shape) + 4 * shape.groups.len();
    if points.len().saturating_mul(cost).saturating_add(segment_count(src[0])) > MAX_SEGMENTS {
        return Err(TOO_LARGE.into());
    }

    let mut copies = Vec::with_capacity(points.len() * shape.groups.len());
    for center in points {
        for g in &shape.groups {
            let mut out = empty_copy(g);
            if scale_stroke {
                out.stroke_width *= zoom;
            }
            out.segments = g
                .segments
                .iter()
                .map(|s| {
                    map_points(s, zoom, |p| {
                        let (x, y) = (p.x * zoom, p.y * zoom);
                        pt(x * cos - y * sin + center.x, x * sin + y * cos + center.y)
                    })
                })
                .collect();
            copies.push(out);
        }
    }
    let groups = match c.item(1) {
        // over the left input
        0 => [src[0].groups.clone(), copies].concat(),
        // under it
        1 => [copies, src[0].groups.clone()].concat(),
        _ => copies,
    };
    Ok(Path { groups }.into())
}

pub fn eval(c: &Ctx) -> Out {
    mount(c, true)
}
