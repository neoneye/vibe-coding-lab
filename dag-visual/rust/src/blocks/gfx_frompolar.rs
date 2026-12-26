//! From Polar: bends an image into a ring, its width going around the centre and its height outwards.
use crate::blocks::gfx_transform::output_size;
use crate::blocks::gfx_transform::sample::{by_edge_mode, Sampler};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

struct Job<'a> {
    src: Sampler<'a>,
    src_w: f32,
    center: (f32, f32),
    zoom: f32,
    phase: f32,
}

fn run<const M: u8>(job: &Job, out: &mut Bitmap) {
    let w = out.w as usize;
    for (y, row) in out.px.chunks_exact_mut(w).enumerate() {
        let dy = y as f32 - job.center.1;
        for (x, d) in row.iter_mut().enumerate() {
            let dx = x as f32 - job.center.0;
            let mut turn = (dy.atan2(dx) as f64 / (std::f64::consts::PI * 2.0)) as f32;
            let dist = (dx * dx + dy * dy).sqrt() * job.zoom;
            turn += job.phase;
            if turn < 0.0 {
                turn += 1.0;
            }
            if turn > 1.0 {
                turn -= 1.0;
            }
            *d = job.src.bilinear::<M>(turn * job.src_w, dist);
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
    let job = Job {
        src: Sampler::new(src, mode),
        src_w: src.w as f32,
        center: (w as f32 * centerx, h as f32 * centery),
        zoom: (zoom * 1.75f32.ln()).exp(),
        phase: remap(c.float(6), -100.0, 100.0, 0.0, 1.0),
    };
    let mut out = Bitmap::new(w, h);
    by_edge_mode!(mode, run(&job, &mut out));
    Ok(out.into())
}
