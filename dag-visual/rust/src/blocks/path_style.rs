//! Style: sets the fill and stroke of all shapes, or of the shapes with a tag.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;

fn color(c: &Ctx, i: usize) -> [f32; 4] {
    let p = c.pixel(i);
    [p.r, p.g, p.b, p.a].map(|v| v as f32 / 255.0)
}

/// `width_scale` converts the Stroke Width slider to the units of the vector.
pub fn restyle(c: &Ctx, width_scale: f32) -> Out {
    let src = c.paths(1, 1)?[0];
    let tag = tag_name(c.item(0));
    let mut out: Path = src.clone();
    for g in out.groups.iter_mut() {
        if tag.as_deref().is_some_and(|t| !has_tag(&g.tags, t)) {
            continue;
        }
        match c.item(1) {
            1 => {
                g.fill_defined = true;
                g.filled = true;
                g.fill = color(c, 2);
            }
            2 => {
                g.fill_defined = true;
                g.filled = false;
            }
            _ => {}
        }
        match c.item(3) {
            1 => {
                g.stroke_defined = true;
                g.show_stroke = true;
                g.stroke = color(c, 4);
                g.stroke_width = c.float(5) * width_scale;
            }
            2 => {
                g.stroke_defined = true;
                g.show_stroke = false;
            }
            _ => {}
        }
    }
    Ok(out.into())
}

pub fn eval(c: &Ctx) -> Out {
    restyle(c, 0.001)
}
