//! Twirl: a whirlpool that turns the image more the further it is from the middle.
use crate::blocks::gfx_transform::sample::{by_edge_mode, Sampler};
use crate::blocks::gfx_transform::{aspect_scale, output_size};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

struct Job<'a> {
    src: Sampler<'a>,
    aspect: (f32, f32),
    zoom: f32,
    inv_radius: f32,
    rotate: f32,
    spiral: f32,
    offset: (f32, f32),
    center: (f32, f32),
    smooth: bool,
}

impl Job<'_> {
    /// Cosine and sine of the turn at a distance from the middle, scaled by the zoom.
    #[inline(always)]
    fn turn(&self, len: f32) -> (f32, f32) {
        let rad = ((self.rotate + self.spiral * len) as f64 * std::f64::consts::PI) as f32;
        let (s, c) = rad.sin_cos();
        (c * self.zoom, s * self.zoom)
    }
}

fn run<const M: u8>(job: &Job, out: &mut Bitmap) {
    let (dw2, dh2) = (out.w as f32 / 2.0, out.h as f32 / 2.0);
    // without a spiral the whole image turns by the same angle
    let fixed = if job.spiral == 0.0 { Some(job.turn(0.0)) } else { None };
    let w = out.w as usize;
    for (y, row) in out.px.chunks_exact_mut(w).enumerate() {
        let dy = (y as f32 - dh2) * job.aspect.1;
        for (x, d) in row.iter_mut().enumerate() {
            let dx = (x as f32 - dw2) * job.aspect.0;
            let (cr, sr) = match fixed {
                Some(t) => t,
                None => job.turn((dx * dx + dy * dy).sqrt() * job.zoom * job.inv_radius),
            };
            let mut u = dy * sr + dx * cr;
            let mut v = dy * cr - dx * sr;
            u += job.offset.0;
            v += job.offset.1;
            u += job.center.0;
            v += job.center.1;
            *d = if job.smooth { job.src.bilinear::<M>(u, v) } else { job.src.nearest::<M>(u, v) };
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = output_size(c);
    let centerx = remap(c.float(2), -100.0, 100.0, -1.0, 1.0);
    let centery = remap(c.float(3), -100.0, 100.0, -1.0, 1.0);
    let zoom = remap(c.float(4), -400.0, 400.0, -4.0, 4.0);
    let spiral = remap(c.float(5), -100.0, 100.0, -1.0, 1.0);
    let radius = c.float(6);
    let rotate = remap(c.float(7), -180.0, 180.0, -1.0, 1.0);
    let mode = c.item(8);
    let (sw2, sh2) = (src.w as f32 / 2.0, src.h as f32 / 2.0);
    let job = Job {
        src: Sampler::new(src, mode),
        aspect: aspect_scale(c.float(9) * 0.01),
        zoom: (zoom * 1.75f32.ln()).exp(),
        inv_radius: if radius > 0.0 { 1.0 / (radius + 0.5) } else { 0.0 },
        rotate,
        spiral,
        offset: (centerx * sw2, centery * sh2),
        center: (sw2, sh2),
        smooth: c.item(10) == 0,
    };
    let mut out = Bitmap::new(w, h);
    by_edge_mode!(mode, run(&job, &mut out));
    Ok(out.into())
}
