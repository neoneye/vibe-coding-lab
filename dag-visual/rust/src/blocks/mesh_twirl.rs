//! Twirl (mesh): turns the points of a mesh by an amount that grows with their distance from the centre.
use crate::ctx::*;
use crate::mathx::deg2rad;

pub fn eval(c: &Ctx) -> Out {
    let src = c.meshes(1, 1)?[0];
    if src.components != 3 {
        return Err(format!("{} needs a mesh with 3 values per point.", c.label));
    }
    let angle = deg2rad(c.float(0));
    let zoom = (c.float(1) * 1.75f32.ln()).exp();
    let (linear, exponential) = (c.float(2), c.float(3));
    let mut out = src.clone();
    for p in out.data.chunks_exact_mut(3) {
        let (x, y) = (p[0], p[1]);
        let radius = (x * x + y * y).sqrt();
        let amount = radius * linear + radius.exp() * exponential;
        let (cos, sin) = ((angle + amount).cos(), (angle + amount).sin());
        p[0] = (x * cos - y * sin) * zoom;
        p[1] = (x * sin + y * cos) * zoom;
    }
    Ok(out.into())
}
