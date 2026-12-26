//! Gear: a cog wheel with curved tooth tips and roots.
use super::path_edit::common::*;
use super::path_transform::interpolate_cosine;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;
use std::f64::consts::PI as PI64;

pub fn eval(c: &Ctx) -> Out {
    let teeth = clampi(c.int(0), 3, 1000);
    let tooth_height = 1.0 - c.float(1) * 0.01;
    let spacing = 1.0 - c.float(2) * 0.01;
    let outer_width = c.float(3) * 0.01;
    let ease = |i: usize, a, b| interpolate_cosine(remap(c.float(i), -100.0, 100.0, 0.0, 1.0), a, b);
    let inner_curve = ease(4, 0.5, 1.5);
    let outer_curve = ease(5, 0.5, 1.5);
    let tooth_phase = ease(6, -0.5, 0.5);
    let tag = tag_name(c.item(7)).unwrap_or_else(|| "notag".into());

    let outer = 0.9f32;
    let inner = outer * tooth_height;
    let denom = (2.0 * PI64 / teeth as f32 as f64) as f32;
    let extra = (1.5 * PI64) as f32;

    let mut g = new_group(&tag);
    for i in 0..teeth {
        // a point at a phase given in teeth, at some radius
        let at = |phase: f64, radius: f32| {
            let radians = (i as f32 + phase as f32) * denom + extra;
            pt(radius * radians.cos(), radius * radians.sin())
        };
        let (width, phase, space) = (outer_width as f64, tooth_phase as f64, spacing as f64);

        let tags = "outer".to_string();
        let p = at(-width * 0.5 + phase, outer);
        g.segments.push(if i == 0 { Segment::Move { p, tags } } else { Segment::Line { p, tags } });
        g.segments.push(Segment::Curve {
            p: at((outer_width as f64 * 0.5 + phase) as f32 as f64, outer),
            c1: at(phase - width * 0.166666, outer * outer_curve),
            c2: at(phase + width * 0.166666, outer * outer_curve),
            tags: "outer".into(),
        });
        g.segments.push(Segment::Line { p: at(0.5 - space * 0.5, inner), tags: "inner".into() });
        g.segments.push(Segment::Curve {
            p: at(0.5 + space * 0.5, inner),
            c1: at(0.5 - space * 0.166666, inner * inner_curve),
            c2: at(0.5 + space * 0.166666, inner * inner_curve),
            tags: "inner".into(),
        });
    }
    g.segments.push(Segment::Close);
    Ok(Path { groups: vec![g] }.into())
}
