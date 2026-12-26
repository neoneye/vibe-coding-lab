//! Kaleidoscope: folds one slice of an image around a point, with optional ripples and spiral.
use crate::blocks::gfx_transform::output_size;
use crate::blocks::gfx_transform::sample::{by_edge_mode, Sampler};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{remap, PI};

/// Bends a slice: the zoom as a function of the position across it, chosen by a factor in -2..2.
#[derive(Clone, Copy)]
struct Bend {
    factor: f32,
    t: f32,
}

impl Bend {
    fn new(factor: f32) -> Bend {
        let shift = if factor < -1.0 {
            2.0
        } else if factor < 0.0 {
            1.0
        } else if factor < 1.0 {
            0.0
        } else {
            -1.0
        };
        let v = factor + shift;
        Bend { factor, t: ((1.0 - (v as f64 * std::f64::consts::PI).cos()) * 0.5) as f32 }
    }

    #[inline(always)]
    fn zoom(&self, at: f32) -> f32 {
        // the undeformed case needs no trigonometry
        if self.factor >= 0.0 && self.factor < 1.0 && self.t == 0.0 {
            return 0.0;
        }
        let angle = (at as f64 * std::f64::consts::PI * 2.0) as f32;
        let mut zoom1 = ((1.0 + angle.cos()) as f64 * -0.5) as f32;
        zoom1 *= zoom1;
        let mut zoom2 = zoom1 * zoom1;
        zoom1 = (zoom1 as f64 - 0.5) as f32;
        zoom2 = (zoom2 as f64 - 0.5) as f32;
        zoom1 = (zoom1 as f64 * 0.333) as f32;
        zoom2 = (zoom2 as f64 * 0.333) as f32;
        let (a, b) = if self.factor < -1.0 {
            (-zoom2, -zoom1)
        } else if self.factor < 0.0 {
            (-zoom1, 0.0)
        } else if self.factor < 1.0 {
            (0.0, zoom1)
        } else {
            (zoom1, zoom2)
        };
        a + (b - a) * self.t
    }
}

struct Job<'a> {
    src: Sampler<'a>,
    zoom: f32,
    slices: f32,
    rads_per_slice: f32,
    rads_min: f32,
    source: (f32, f32),
    bend_half: Bend,
    bend_full: Bend,
    ripple: f32,
    ripple_rad: f32,
    skew: f32,
    spiral: f32,
    rotate: f32,
}

fn run<const M: u8>(job: &Job, out: &mut Bitmap) {
    let dw = out.w as usize;
    let cx = (out.w - 1) as f32 * 0.5;
    let cy = (out.h - 1) as f32 * 0.5;
    let inv_turn = (1.0f32 as f64 / (std::f64::consts::PI * 2.0)) as f32;
    let spiralling = (job.spiral as f64) < -0.001 || job.spiral as f64 > 0.001;
    let rippling = (job.ripple as f64) < -0.001 || job.ripple as f64 > 0.001;
    // distance from the centre and angle in turns, for one row
    let mut polar = vec![(0.0f32, 0.0f32); dw];
    for (iy, row) in out.px.chunks_exact_mut(dw).enumerate() {
        // the left half is computed and mirrored to the right
        for ix in 0..(dw + 1) / 2 {
            let x = ix as f32 - cx;
            let y = cy - iy as f32;
            let mut length = (x * x + y * y).sqrt();
            let rads = y.atan2(x) * inv_turn;
            let mirrored = if y > 0.0 { 0.5 - rads } else { -(0.5 + rads) };
            let mut left = rads + job.rotate;
            let mut right = mirrored + job.rotate;
            if spiralling {
                let twist = ((length as f64 * 0.0045) as f32).exp() * job.spiral;
                left += twist;
                right += twist;
            }
            if rippling {
                let wave = (length * job.ripple_rad).sin() as f64 * 0.1 * job.ripple as f64 + 1.0;
                length = (length as f64 * wave) as f32;
            }
            length *= job.zoom;
            polar[ix] = (length, left);
            polar[dw - 1 - ix] = (length, right);
        }
        for (d, &(length, rads)) in row.iter_mut().zip(&polar) {
            let mut at = rads - rads.floor();
            at *= job.slices;
            let frac = at - at.floor();
            // position across the slice, going there and back again
            let across = if frac > job.skew {
                remap(frac, job.skew, 1.0, 1.0, 0.0)
            } else {
                remap(frac, 0.0, job.skew, 0.0, 1.0)
            };
            let zoom = job.bend_half.zoom(frac) + job.bend_full.zoom(across) + 1.0;
            let r = length * zoom;
            let rad = -(job.rads_per_slice * across + job.rads_min);
            let (sin, cos) = rad.sin_cos();
            *d = job.src.bilinear::<M>(r * cos + job.source.0, r * sin + job.source.1);
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = output_size(c);
    let pie_zoom = remap(c.float(2), -400.0, 400.0, -4.0, 4.0);
    let slices = c.int(3).saturating_add(1).max(1);
    let begin = remap(c.float(4), 0.0, 180.0, 0.0, PI);
    let end = remap(c.float(5), 0.0, 180.0, 0.0, PI);
    let source_x = remap(c.float(6), -100.0, 100.0, 0.0, 1.0);
    let source_y = remap(c.float(7), -100.0, 100.0, 0.0, 1.0);
    let scaled = |i: usize, k: f64| (c.float(i) as f64 * k) as f32;
    let ripple_length = remap(c.float(11), 0.0, 100.0, 0.1, 1.0);
    let ripple_decay = scaled(12, 0.01);
    let mode = c.item(16);
    let inv_turn = (1.0f32 as f64 / (std::f64::consts::PI * 2.0)) as f32;
    let job = Job {
        src: Sampler::new(src, mode),
        zoom: (pie_zoom * 1.75f32.ln()).exp(),
        slices: slices as f32,
        rads_per_slice: end - begin,
        rads_min: if end < begin { end } else { begin },
        source: (source_x * src.w as f32, source_y * src.h as f32),
        bend_half: Bend::new(scaled(8, 0.01)),
        bend_full: Bend::new(scaled(9, 0.01)),
        ripple: scaled(10, 0.01),
        ripple_rad: (4.0f32.powf(ripple_decay) as f64 * 0.1 * ripple_length as f64) as f32,
        skew: remap(c.float(13), -100.0, 100.0, 0.0, 1.0),
        spiral: scaled(14, 0.001) * inv_turn,
        rotate: remap(c.float(15), -180.0, 180.0, -PI, PI) * inv_turn,
    };
    let mut out = Bitmap::new(w, h);
    by_edge_mode!(mode, run(&job, &mut out));
    Ok(out.into())
}
