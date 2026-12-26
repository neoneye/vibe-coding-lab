//! Grid: an even mesh covering the image from -1 to 1, at full brightness.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} doesn't need any input.", c.label));
    }
    let sx = c.int(0).clamp(1, 1024) + 1;
    let sy = c.int(1).clamp(1, 1024) + 1;
    let mut mesh = Mesh::new(3, sx, sy, 1);
    for (i, p) in mesh.data.chunks_exact_mut(3).enumerate() {
        let (x, y) = (i as i32 % sx, i as i32 / sx);
        p[0] = remap(x as f32 / (sx - 1) as f32, 0.0, 1.0, -1.0, 1.0);
        p[1] = remap(y as f32 / (sy - 1) as f32, 0.0, 1.0, -1.0, 1.0);
        p[2] = 1.0;
    }
    Ok(mesh.into())
}
