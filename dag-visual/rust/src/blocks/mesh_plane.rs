//! Plane: a mesh that draws the image as a floor or ceiling in perspective, darkening with distance.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// Where the line through a and b crosses the line through c and d, or (0, 0) when they don't.
fn intersect(a: (f32, f32), b: (f32, f32), c: (f32, f32), d: (f32, f32)) -> (f32, f32) {
    let num = (a.1 - c.1) * (d.0 - c.0) - (a.0 - c.0) * (d.1 - c.1);
    if num == 0.0 {
        return (0.0, 0.0);
    }
    let denom = (b.0 - a.0) * (d.1 - c.1) - (b.1 - a.1) * (d.0 - c.0);
    if denom == 0.0 {
        return (0.0, 0.0);
    }
    let r = num / denom;
    (a.0 + r * (b.0 - a.0), a.1 + r * (b.1 - a.1))
}

fn distance(a: (f32, f32), b: (f32, f32)) -> f32 {
    let x = if a.0 > b.0 { a.0 - b.0 } else { b.0 - a.0 };
    let y = if a.1 > b.1 { a.1 - b.1 } else { b.1 - a.1 };
    (x * x + y * y).sqrt()
}

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} doesn't need any input.", c.label));
    }
    let sx = c.int(0).clamp(2, 1024);
    let sy = c.int(1).clamp(2, 1024);
    let (near, far) = (c.float(2), c.float(3));
    // the plane: a point (z, y) and the second point that sets its slope
    let origin = (c.float(4), c.float(5));
    let direction = (c.float(6), c.float(7));
    let angle = remap(15.0, 0.0, 360.0, 0.0, (2.0 * std::f64::consts::PI) as f32);
    let mut mesh = Mesh::new(3, sx, sy, 1);
    for (i, p) in mesh.data.chunks_exact_mut(3).enumerate() {
        let (x, y) = (i as i32 % sx, i as i32 / sx);
        let px = x as f32 / (sx - 1) as f32;
        let py = y as f32 / (sy - 1) as f32;
        // a ray from the camera, and where it meets the plane
        let turn_x = remap(x as f32, 0.0, (sx - 1) as f32, angle, -angle);
        let turn_y = remap(y as f32, 0.0, (sy - 1) as f32, angle, -angle);
        let camera = (0.0, py);
        let hit = intersect(camera, (0.0 + turn_y.cos(), py + turn_y.sin()), origin, direction);
        let along = distance(origin, hit);
        let u = px + along * turn_x.sin();
        let v = along;
        let mut depth = distance(camera, hit);
        if depth > far {
            depth = far;
        }
        let mut light = 1.0;
        if depth > near {
            light = remap(depth, near, far, 1.0, 0.0);
        }
        p[0] = remap(u, 0.0, 1.0, -1.0, 1.0);
        p[1] = remap(v, 0.0, 1.0, -1.0, 1.0);
        p[2] = light;
    }
    Ok(mesh.into())
}
