//! Mix: puts the shapes of two vectors into one, each moved by its own offset.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.paths(2, 2)?;
    if segment_count(src[0]) + segment_count(src[1]) > MAX_SEGMENTS {
        return Err(TOO_LARGE.into());
    }
    let offset = |i: usize| (c.float(i) as f64 * 0.01) as f32;
    let moved = |path: &Path, x: f32, y: f32| -> Vec<Group> {
        let shift = |g: &Group| {
            let mut out = empty_copy(g);
            out.segments = g.segments.iter().map(|s| map_points(s, 1.0, |p| pt(p.x + x, p.y + y))).collect();
            out
        };
        path.groups.iter().map(shift).collect()
    };
    let left = moved(src[0], offset(1), offset(2));
    let right = moved(src[1], offset(3), offset(4));
    // the shapes drawn last end up on top
    let (mut groups, top) = if c.item(0) == 0 { (right, left) } else { (left, right) };
    groups.extend(top);
    Ok(Path { groups }.into())
}
