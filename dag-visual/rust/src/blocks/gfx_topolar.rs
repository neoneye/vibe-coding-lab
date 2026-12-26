//! To Polar: wraps the columns of the output around a point in the source, and the rows outwards from it.
use crate::blocks::gfx_transform::output_size;
use crate::blocks::gfx_transform::sample::{by_edge_mode, Sampler};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

struct Job<'a> {
    src: Sampler<'a>,
    center: (f32, f32),
    zoom: f32,
    phase: f32,
    mirror: bool,
}

fn run<const M: u8>(job: &Job, out: &mut Bitmap) {
    use std::f64::consts::PI;
    let (dw, dh) = (out.w, out.h);
    let columns: Vec<(f32, f32)> = (0..dw)
        .map(|x| {
            let mut rads = ((x as f32 * 2.0) as f64 * PI / dw as f32 as f64) as f32;
            rads += job.phase;
            (rads.cos(), rads.sin())
        })
        .collect();
    for (y, row) in out.px.chunks_exact_mut(dw as usize).enumerate() {
        let y = y as i32;
        // the mirrored form is easy to use as a sphere map
        let mut dist = y as f32;
        if job.mirror && y > dh / 2 {
            dist = (dh - 1 - y) as f32;
        }
        dist *= job.zoom;
        for (d, &(cos, sin)) in row.iter_mut().zip(&columns) {
            *d = job.src.bilinear::<M>(cos * dist + job.center.0, sin * dist + job.center.1);
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = output_size(c);
    let centerx = remap(c.float(2), -100.0, 100.0, 0.0, 1.0);
    let centery = remap(c.float(3), -100.0, 100.0, 0.0, 1.0);
    let zoom = remap(c.float(4), -400.0, 400.0, -4.0, 4.0);
    let mode = c.item(5);
    let phase = remap(c.float(6), -100.0, 100.0, 0.0, 1.0);
    let job = Job {
        src: Sampler::new(src, mode),
        center: (src.w as f32 * centerx, src.h as f32 * centery),
        zoom: (zoom * 1.75f32.ln()).exp(),
        phase: ((phase * 2.0) as f64 * std::f64::consts::PI) as f32,
        mirror: c.item(7) != 0,
    };
    let mut out = Bitmap::new(w, h);
    by_edge_mode!(mode, run(&job, &mut out));
    Ok(out.into())
}
