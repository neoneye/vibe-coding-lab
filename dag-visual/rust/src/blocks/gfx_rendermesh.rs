//! Render Mesh: redraws an image through a grid that says, for each corner of a cell,
//! where in the image to look and how bright to make it.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

fn invert(p: &mut Pixel) {
    let f = |v: u8| if v > 128 { 0 } else { 255 };
    *p = Pixel { r: f(p.r), g: f(p.g), b: f(p.b), a: f(p.a) };
}

pub fn eval(c: &Ctx) -> Out {
    if c.inputs.len() < 2 {
        return Err(format!("{} needs a mesh and an image.", c.label));
    }
    let (Some(mesh), Some(image)) = (c.mesh_at(0), c.bitmap_at(1)) else {
        return Err(format!("{} needs a mesh on the left and an image on the right.", c.label));
    };
    if c.inputs.len() > 2 {
        c.warn(format!("{} uses only the 2 left-most inputs.", c.label));
    }
    let (w, h) = (image.w, image.h);
    let mut out = Bitmap::filled(w, h, Pixel::new(127, 127, 127, 127));
    let (cols, rows) = (mesh.sx - 1, mesh.sy - 1);
    let points = mesh.sx.max(0) as usize * mesh.sy.max(0) as usize;
    if cols < 2 || rows < 2 || mesh.components != 3 || mesh.data.len() < points * 3 {
        return Ok(out.into());
    }
    let (cell_w, cell_h) = (w / cols, h / rows);
    let (umax, vmax) = ((w - 1) as f32, (h - 1) as f32);
    let source = &image.px[..out.px.len()];
    let point = |i: i32, j: i32| {
        let o = (j as usize * mesh.sx as usize + i as usize) * 3;
        let p = &mesh.data[o..o + 3];
        [remap(p[0], -1.0, 1.0, 0.0, 1.0), remap(p[1], -1.0, 1.0, 0.0, 1.0), p[2]]
    };
    // values along the top and bottom of a cell, for each column in it
    let mut top = vec![[0.0f32; 3]; cell_w as usize];
    let mut bottom = top.clone();
    if cell_w > 0 && cell_h > 0 {
        for j in 0..rows {
            for i in 0..cols {
                let (a, b) = (point(i, j), point(i + 1, j));
                let (d, e) = (point(i, j + 1), point(i + 1, j + 1));
                for (ci, (t, u)) in top.iter_mut().zip(bottom.iter_mut()).enumerate() {
                    let x = ci as f32 / cell_w as f32;
                    *t = std::array::from_fn(|k| a[k] + (b[k] - a[k]) * x);
                    *u = std::array::from_fn(|k| d[k] + (e[k] - d[k]) * x);
                }
                for cj in 0..cell_h {
                    let y = cj as f32 / cell_h as f32;
                    let start = (j * cell_h + cj) as usize * w as usize + (i * cell_w) as usize;
                    let line = &mut out.px[start..start + cell_w as usize];
                    for (d, (t, u)) in line.iter_mut().zip(top.iter().zip(&bottom)) {
                        let [rx, ry, shade] = std::array::from_fn(|k| t[k] + (u[k] - t[k]) * y);
                        let sx = ((rx * umax) as i32).rem_euclid(w);
                        let sy = ((ry * vmax) as i32).rem_euclid(h);
                        let mut p = source[sy as usize * w as usize + sx as usize];
                        let lit = |v: u8| (v as f32 * shade) as u32 as u8;
                        p.r = lit(p.r);
                        p.g = lit(p.g);
                        p.b = lit(p.b);
                        *d = p;
                    }
                }
            }
        }
    }
    if c.item(0) != 0 {
        for j in 1..rows {
            out.row_mut(j * cell_h).iter_mut().for_each(invert);
        }
        for i in 1..cols {
            out.px[(i * cell_w) as usize..].iter_mut().step_by(w as usize).for_each(invert);
        }
    }
    Ok(out.into())
}
