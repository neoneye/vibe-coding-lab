//! Light: Makes an image appear to have a natural depth. Accepts up to 4 inputs, from left to right: BumpMap, Ambient, Diffuse, Specular.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

const HALF_PI_INVERSE: f32 = (1.0 / (std::f64::consts::PI / 2.0)) as f32;

struct Light {
    /// Normal-map components per byte value: x from blue, y from green, z from red.
    nxy: [f32; 256],
    nz: [f32; 256],
    light: [f32; 3],
    half: [f32; 3],
    ambient: [f32; 3],
    diffuse: [f32; 3],
    specular: [f32; 3],
    power: f32,
    scale: f32,
    bias: f32,
}

#[inline(always)]
fn unit(p: Pixel) -> [f32; 3] {
    const K: f32 = 1.0 / 255.0;
    [p.r as f32 * K, p.g as f32 * K, p.b as f32 * K]
}

fn normalize(v: [f32; 3]) -> [f32; 3] {
    let len = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
    if len > 0.0 {
        let inv = 1.0 / len;
        [v[0] * inv, v[1] * inv, v[2] * inv]
    } else {
        v
    }
}

impl Light {
    /// Diffuse and specular strength of one normal-map pixel; zero means facing away.
    #[inline(always)]
    fn factors(&self, p: Pixel) -> (f32, f32) {
        let n = normalize([self.nxy[p.b as usize], self.nxy[p.g as usize], self.nz[p.r as usize]]);
        let dot = |v: [f32; 3]| n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
        let d = dot(self.light);
        let s = dot(self.half);
        (if d > 0.0 { d } else { 0.0 }, if s > 0.0 { s.powf(self.power) } else { 0.0 })
    }

    fn render<const AMB: bool, const DIF: bool, const SPEC: bool>(&self, out: &mut [Pixel], normal: &[Pixel], amb: &[Pixel], dif: &[Pixel], spec: &[Pixel]) {
        // Neighbouring normals are often identical, so the last result is kept.
        let mut last = u32::MAX;
        let (mut df, mut sf) = (0.0, 0.0);
        for (i, (d, &np)) in out.iter_mut().zip(normal).enumerate() {
            let key = np.value() & 0x00ff_ffff;
            if key != last {
                last = key;
                (df, sf) = self.factors(np);
            }
            let mut alpha = 255;
            let mut c = self.ambient;
            if AMB {
                let m = amb[i];
                alpha = m.a;
                let u = unit(m);
                c = [u[0] * self.ambient[0], u[1] * self.ambient[1], u[2] * self.ambient[2]];
            }
            if df > 0.0 {
                let u = if DIF { unit(dif[i]) } else { [1.0; 3] };
                for k in 0..3 {
                    c[k] += if DIF { u[k] * (self.diffuse[k] * df) } else { self.diffuse[k] * df };
                }
            }
            if sf != 0.0 {
                let u = if SPEC { unit(spec[i]) } else { [1.0; 3] };
                for k in 0..3 {
                    c[k] += if SPEC { u[k] * (self.specular[k] * sf) } else { self.specular[k] * sf };
                }
            }
            let q = |v: f32| {
                let v = v * self.scale + self.bias;
                let v = if v < 0.0 { 0.0 } else if v > 1.0 { 1.0 } else { v };
                (v * 255.0) as i32 as u8
            };
            *d = Pixel { r: q(c[0]), g: q(c[1]), b: q(c[2]), a: alpha };
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(1, 4)?;
    let (w, h) = (inputs[0].w, inputs[0].h);
    if inputs.iter().any(|b| b.w != w || b.h != h) {
        return Err("Light needs all its inputs to have the same size.".into());
    }

    let direction = remap(c.float(0), -180.0, 180.0, -0.5, 1.5);
    let elevation = remap(c.float(1), -90.0, 90.0, -0.5, 0.5);

    // exponential towards the ends, -8..8
    let bend = remap(c.float(2), -100.0, 100.0, -1.0, 1.0).asin() * HALF_PI_INVERSE;
    let powered = (bend.abs() * 4.0).powf(1.5);
    let bend = if bend > 0.0 { powered } else { -powered };

    // 0, 100, 200 become 0, 1, 4
    let exponential = |v: f32| {
        let t = remap(v, 0.0, 200.0, 0.0, 2.0);
        2.0f32.powf(t + 1.0) - (2.0 + t)
    };
    let (ambient_scale, diffuse_scale, specular_scale) = (exponential(c.float(3)), exponential(c.float(4)), exponential(c.float(5)));

    let mut power = 400.0 * 2000.0f32.powf(-remap(c.float(6), 0.0, 100.0, 0.0, 1.0));
    if power <= f32::EPSILON {
        power = 0.000001;
    }
    let scale = exponential(c.float(7));
    let bias = remap(c.float(8), -100.0, 100.0, -1.0, 1.0).asin() * HALF_PI_INVERSE * 3.0;

    let angle = |v: f32| (v as f64 * std::f64::consts::PI) as f32;
    let (dir, elev) = (angle(direction), angle(elevation));
    let position = [dir.cos() * elev.sin(), dir.sin() * elev.sin(), if elev.cos() < 0.0 { 0.0 } else { elev.cos() }];
    let light = normalize(position);
    let mut half = light;
    half[2] = (half[2] as f64 + 0.00001) as f32;
    let half = normalize(half);

    let color = |i: usize, s: f32| {
        let u = unit(c.pixel(i));
        [u[0] * s, u[1] * s, u[2] * s]
    };
    let mut l = Light {
        nxy: [0.0; 256],
        nz: [0.0; 256],
        light,
        half,
        ambient: color(9, ambient_scale),
        diffuse: color(10, diffuse_scale),
        specular: color(11, specular_scale),
        power,
        scale,
        bias,
    };
    for i in 0..256 {
        let v = i as f32 * (1.0 / 255.0) - 0.5;
        l.nxy[i] = v * bend;
        l.nz[i] = v;
    }

    let mut out = Bitmap::new(w, h);
    let px = |i: usize| -> &[Pixel] { inputs.get(i).map_or(&[], |b| &b.px) };
    let (o, n) = (&mut out.px[..], px(0));
    match inputs.len() {
        1 => l.render::<false, false, false>(o, n, px(1), px(2), px(3)),
        2 => l.render::<true, false, false>(o, n, px(1), px(2), px(3)),
        3 => l.render::<true, true, false>(o, n, px(1), px(2), px(3)),
        _ => l.render::<true, true, true>(o, n, px(1), px(2), px(3)),
    }
    Ok(out.into())
}
