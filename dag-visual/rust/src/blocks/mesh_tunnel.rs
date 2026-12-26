//! Tunnel: bends a mesh so that the image lines the inside of a tube, fading to dark at the far end.
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.meshes(1, 1)?[0];
    if src.components != 3 {
        return Err(format!("{} needs a mesh with 3 values per point.", c.label));
    }
    let (zoom, level, near, far) = (c.float(0), c.float(1), c.float(2), c.float(3));
    let mut range = far - near;
    if range < 0.001 {
        range = 0.001;
    }
    let mut out = src.clone();
    for p in out.data.chunks_exact_mut(3) {
        let (x, y) = (p[0] - 0.0, p[1] - 0.0);
        let radius = (x * x + y * y).sqrt();
        let (angle, depth) = if radius > 0.01 { ((x / radius).acos(), level / radius) } else { (0.0, 0.0) };
        p[2] = ((radius - near) / range).clamp(0.0, 1.0);
        p[0] = depth * zoom;
        p[1] = angle / (std::f32::consts::PI * 2.0);
    }
    Ok(out.into())
}
