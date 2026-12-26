//! Transform: moves, zooms, rotates and stretches an image.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;
use sample::{by_edge_mode, Sampler};

#[path = "geom_sample.rs"]
pub mod sample;

/// 1 / cos(45 degrees), so an aspect of zero scales both axes by one.
const ASPECT_NORMALIZATION: f64 = 1.41421356237309;

/// Scale factors for x and y for an aspect setting in -1..1.
pub fn aspect_scale(aspect: f32) -> (f32, f32) {
    let mut percent = remap(aspect, -1.0, 1.0, 0.0, 1.0);
    if (percent as f64) < 0.05 {
        percent = 0.05;
    }
    if percent as f64 > 0.95 {
        percent = 0.95;
    }
    // cosine interpolation between 0 and 90 degrees
    let amount = ((1.0 - (percent as f64 * std::f64::consts::PI).cos()) * 0.5) as f32;
    let quarter = (std::f64::consts::PI * 0.5) as f32;
    let rad = 0.0 + (quarter - 0.0) * amount;
    (
        (rad.cos() as f64 * ASPECT_NORMALIZATION) as f32,
        (rad.sin() as f64 * ASPECT_NORMALIZATION) as f32,
    )
}

/// The output size asked for by the first two parameters.
pub fn output_size(c: &Ctx) -> (i32, i32) {
    (c.int(0).clamp(1, MAX_SIZE), c.int(1).clamp(1, MAX_SIZE))
}

struct Job<'a> {
    src: Sampler<'a>,
    aspect: (f32, f32),
    cr: f32,
    sr: f32,
    offset: (f32, f32),
    center: (f32, f32),
    smooth: bool,
}

fn run<const M: u8>(job: &Job, out: &mut Bitmap) {
    let (dw2, dh2) = (out.w as f32 / 2.0, out.h as f32 / 2.0);
    let columns: Vec<(f32, f32)> = (0..out.w)
        .map(|x| {
            let dx = (x as f32 - dw2) * job.aspect.0;
            (dx * job.cr, dx * job.sr)
        })
        .collect();
    let w = out.w as usize;
    for (y, row) in out.px.chunks_exact_mut(w).enumerate() {
        let dy = (y as f32 - dh2) * job.aspect.1;
        let (ys, yc) = (dy * job.sr, dy * job.cr);
        let at = |&(xc, xs): &(f32, f32)| {
            let mut u = ys + xc;
            let mut v = yc - xs;
            u += job.offset.0;
            v += job.offset.1;
            u += job.center.0;
            v += job.center.1;
            (u, v)
        };
        if job.smooth {
            for (d, col) in row.iter_mut().zip(&columns) {
                let (u, v) = at(col);
                *d = job.src.bilinear::<M>(u, v);
            }
        } else {
            for (d, col) in row.iter_mut().zip(&columns) {
                let (u, v) = at(col);
                *d = job.src.nearest::<M>(u, v);
            }
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = output_size(c);
    let centerx = remap(c.float(2), -100.0, 100.0, -1.0, 1.0);
    let centery = remap(c.float(3), -100.0, 100.0, -1.0, 1.0);
    let zoom = remap(c.float(4), -400.0, 400.0, -4.0, 4.0);
    let rotate = remap(c.float(5), -180.0, 180.0, -1.0, 1.0);
    let mode = c.item(6);
    let aspect = aspect_scale(c.float(7) * 0.01);
    let zoom0 = (zoom * 1.75f32.ln()).exp();
    let rad = (rotate as f64 * std::f64::consts::PI) as f32;
    let (sw2, sh2) = (src.w as f32 / 2.0, src.h as f32 / 2.0);
    let job = Job {
        src: Sampler::new(src, mode),
        aspect,
        cr: rad.cos() * zoom0,
        sr: rad.sin() * zoom0,
        offset: (centerx * sw2, centery * sh2),
        center: (sw2, sh2),
        smooth: c.item(8) == 0,
    };
    let mut out = Bitmap::new(w, h);
    by_edge_mode!(mode, run(&job, &mut out));
    Ok(out.into())
}
