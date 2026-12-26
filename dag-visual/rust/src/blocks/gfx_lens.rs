//! Lens: a fish-eye glass ball laid over an image, bending what lies under it as glass would.
use crate::blocks::gfx_transform::aspect_scale;
use crate::blocks::gfx_transform::sample::{by_edge_mode, mix, Sampler};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{lerp_clamped, remap};

const LUT_SIZE: usize = 16384;
const LUT_MASK: usize = LUT_SIZE - 1;
const LUT_SCALE: f32 = 16381.0;

// entries of the "Output" list
const EVERYTHING: usize = 0;
const LENS: usize = 2;
const BACK: usize = 4;
const ONLY_BACK: usize = 5;
const HEIGHTMAP: usize = 6;

/// Height of the ball and how far the source point is scaled, both by squared distance from the centre.
fn tables(refraction: f32, bend: f32, shape: f32, zoom_inner: f32, zoom_outer: f32) -> (Vec<f32>, Vec<f32>) {
    let mut height = vec![0.0f32; LUT_SIZE];
    let mut scale = vec![0.0f32; LUT_SIZE];
    for i in 0..LUT_SIZE - 2 {
        let dist = (i as f32 / (LUT_SIZE - 2) as f32).sqrt();
        let sphere = (1.0 - dist * dist).sqrt();
        let dome = ((dist as f64 * std::f64::consts::PI) as f32).cos() * 0.5 + 0.5;
        let z = lerp_clamped(shape, sphere, dome);
        let normal = z.atan2(dist);
        // Snell's law gives the angle inside the glass
        let a0 = (std::f64::consts::FRAC_PI_2 - normal as f64) as f32;
        let a1 = (((1.0 / refraction * a0.sin() + 1.0) % 2.0) - 1.0).asin();
        let mut diff = a0 - a1;
        diff *= bend;
        diff *= z;
        let mut to = dist - diff.tan();
        to *= lerp_clamped(z, zoom_outer, zoom_inner);
        if dist > 0.000001 {
            to /= dist;
        } else {
            to = 0.0;
        }
        height[i + 1] = z;
        scale[i + 1] = to;
    }
    for t in [&mut height, &mut scale] {
        t[0] = t[1];
        t[LUT_SIZE - 1] = t[LUT_SIZE - 2];
    }
    (height, scale)
}

#[inline(always)]
fn cubic(t: &[f32], i: usize, mu: f32) -> f32 {
    let (y0, y1, y2, y3) = (t[i & LUT_MASK], t[(i + 1) & LUT_MASK], t[(i + 2) & LUT_MASK], t[(i + 3) & LUT_MASK]);
    let mu2 = mu * mu;
    let a0 = y3 - y2 - y0 + y1;
    let a1 = y0 - y1 - a0;
    let a2 = y2 - y0;
    a0 * mu * mu2 + a1 * mu2 + a2 * mu + y1
}

struct Job<'a> {
    image: &'a Bitmap,
    src: Sampler<'a>,
    output: usize,
    height: Vec<f32>,
    scale: Vec<f32>,
    bend: f32,
    center: (f32, f32),
    radius: f32,
    /// Turn to the lens' own axes, and back.
    into: [f32; 4],
    back: [f32; 4],
}

fn run<const M: u8>(job: &Job, out: &mut Bitmap) {
    let (w, h) = (out.w, out.h);
    let radius2 = job.radius * job.radius;
    let rim2 = (job.radius - 1.0) * (job.radius - 1.0);
    let lut_factor = LUT_SCALE / radius2;
    let flip_back = job.output == BACK || job.output == ONLY_BACK;
    let flip_ball = job.output >= LENS && job.output <= ONLY_BACK;
    let outside_black = Pixel::default();
    let outside_white = Pixel::new(255, 255, 255, 0);
    for (y, row) in out.px.chunks_exact_mut(w as usize).enumerate() {
        let y = y as i32;
        let ty = if flip_back { h - 1 - y } else { y };
        let dy = ty as f32 - job.center.1;
        let (dy_x, dy_y) = (dy * job.into[0], dy * job.into[2]);
        let source_row = job.image.row(ty);
        for (x, d) in row.iter_mut().enumerate() {
            let tx = if flip_back { w - 1 - x as i32 } else { x as i32 };
            let dx = tx as f32 - job.center.0;
            let mut ox = dy_x + dx * job.into[1];
            let mut oy = dy_y - dx * job.into[3];
            let len2 = ox * ox + oy * oy;
            if len2 >= radius2 {
                *d = match job.output {
                    EVERYTHING | LENS | BACK => source_row[tx as usize],
                    HEIGHTMAP if !(job.bend > 0.0) => outside_white,
                    _ => outside_black,
                };
                continue;
            }
            if flip_ball {
                ox = -ox;
                oy = -oy;
            }
            let at = len2 * lut_factor;
            let floor = at.floor();
            let (i, mu) = (floor as i32 as usize, at - floor);
            if job.output == HEIGHTMAP {
                let z = cubic(&job.height, i, mu);
                let v = if job.bend > 0.0 { (255.0 * z) as i32 } else { (255.0 - 255.0 * z) as i32 };
                *d = Pixel::new(v, v, v, 255);
                continue;
            }
            let scale = cubic(&job.scale, i, mu);
            let mut px = oy * job.back[0] + ox * job.back[1];
            let mut py = oy * job.back[2] - ox * job.back[3];
            px *= scale;
            py *= scale;
            let (quad, mu, mv) = job.src.quad::<M>(px + job.center.0, py + job.center.1);
            let mut v = mix(quad, mu, mv);
            // a soft edge one pixel wide
            if len2 > rim2 {
                let cover = job.radius - len2.sqrt();
                let p = source_row[tx as usize];
                for (v, p) in v.iter_mut().zip([p.r, p.g, p.b, p.a]) {
                    let p = p as f32;
                    *v = p + (*v - p) * cover;
                }
            }
            *d = Pixel { r: v[0] as u8, g: v[1] as u8, b: v[2] as u8, a: v[3] as u8 };
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let image = c.bitmap()?;
    let centerx = remap(c.float(0), -100.0, 100.0, -1.0, 1.0);
    let centery = remap(c.float(1), -100.0, 100.0, -1.0, 1.0);
    let radius = remap(c.float(2), 0.0, 400.0, 0.0, 1.0);
    let (aspect_x, aspect_y) = aspect_scale(c.float(3) * 0.01);
    let rotate = remap(c.float(4), -180.0, 180.0, -1.0, 1.0);
    let mut bend = remap(c.float(5), -100.0, 100.0, -1.0, 1.0);
    let mut refraction = remap(c.float(6), 100.0, 500.0, 1.0, 5.0);
    let zoom_inner = remap(c.float(7), -200.0, 200.0, -2.0, 2.0);
    let zoom_outer = remap(c.float(8), -200.0, 200.0, -2.0, 2.0);
    let shape = remap(c.float(9), 0.0, 100.0, 0.0, 1.0);
    let output = c.item(10);
    let mode = c.item(11);

    if refraction < 0.0001 {
        refraction = 0.0001;
    }
    let inv = |a: f32| if a > 0.001 { 1.0 / a } else { 1.0 };
    let (inv_x, inv_y) = (inv(aspect_x), inv(aspect_y));
    let zoom_inner = (2.0 * zoom_inner * 1.75f32.ln()).exp();
    let zoom_outer = (zoom_outer * 1.75f32.ln()).exp();
    let (w, h) = (image.w, image.h);
    let (half_w, half_h) = (w as f32 / 2.0, h as f32 / 2.0);
    let radius = ((radius * 2.0f32.ln()).exp() - 1.0) * w.max(h) as f32;
    let (mut cx, mut cy) = (centerx * half_w, centery * half_h);
    if output == BACK || output == ONLY_BACK {
        cx = -cx;
        cy = -cy;
    }
    bend *= bend * bend;
    let (height, scale) = tables(refraction, bend, shape, zoom_inner, zoom_outer);
    let rad = (rotate as f64 * std::f64::consts::PI) as f32;
    let (sin, cos) = (rad.sin(), rad.cos());
    let job = Job {
        image,
        src: Sampler::new(image, mode),
        output,
        height,
        scale,
        bend,
        center: (cx + half_w, cy + half_h),
        radius,
        into: [sin * aspect_x, cos * aspect_x, cos * aspect_y, sin * aspect_y],
        back: [-sin * inv_y, cos * inv_x, cos * inv_y, -sin * inv_x],
    };
    let mut out = Bitmap::new(w, h);
    by_edge_mode!(mode, run(&job, &mut out));
    Ok(out.into())
}
