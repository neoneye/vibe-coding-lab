//! Transform (mesh): moves, zooms and rotates the image positions held in a mesh.
use crate::ctx::*;
use crate::mathx::deg2rad;

pub fn eval(c: &Ctx) -> Out {
    let src = c.meshes(1, 1)?[0];
    let mut out = src.clone();
    let n = src.components;
    if n < 2 {
        return Ok(out.into());
    }
    let (cx, cy) = (c.float(0), c.float(1));
    let scale = c.float(2).exp();
    let rad = deg2rad(c.float(3));
    let (cos, sin) = (rad.cos() * scale, rad.sin() * scale);
    for p in out.data.chunks_exact_mut(n as usize) {
        let x = p[0] - cx;
        let y = p[1] - cy;
        p[0] = cos * x + sin * y + cx;
        p[1] = -sin * x + cos * y + cy;
    }
    Ok(out.into())
}
