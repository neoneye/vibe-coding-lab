//! Light1: lights a material image using a normal map (left input is the material, right the normal map).
use crate::buffer::*;
use crate::ctx::*;

fn normalize(v: [f32; 3]) -> [f32; 3] {
    let len = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
    if len > 0.0001 {
        [v[0] / len, v[1] / len, v[2] / len]
    } else {
        v
    }
}

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (material, normals) = (inputs[0], inputs[1]);
    if material.w != normals.w || material.h != normals.h {
        return Err("Light1 needs both its inputs to have the same size.".into());
    }
    let light = normalize([c.float(0) * 0.01, c.float(1) * 0.01, c.float(2) * 0.01]);
    let bump = c.float(3);
    let power = c.float(4) + 0.000001;
    let mut half = light;
    half[2] += 1.0;
    let half = normalize(half);
    let channels = |i: usize| {
        let p = c.pixel(i);
        [p.r as f32, p.g as f32, p.b as f32]
    };
    let (ambient, diffuse, specular) = (channels(5), channels(6), channels(7));

    let mut out = Bitmap::new(material.w, material.h);
    let mut last = u32::MAX;
    let (mut shade, mut shine) = ([0.0f32; 3], [0.0f32; 3]);
    for ((d, &t), &n) in out.px.iter_mut().zip(&material.px).zip(&normals.px) {
        let key = n.value() & 0x00ff_ffff;
        if key != last {
            last = key;
            let v = normalize([n.b as f32 - 127.5, n.g as f32 - 127.5, (n.r as f32 - 127.5) / (0.01 + bump)]);
            let dot = |l: [f32; 3]| v[0] * l[0] + v[1] * l[1] + v[2] * l[2];
            let mut df = dot(light);
            if df < 0.0 {
                df = 0.0;
            }
            let mut sf = dot(half);
            if sf < 0.0 {
                sf = 0.0;
            }
            let sf = sf.powf(power);
            for k in 0..3 {
                shade[k] = (ambient[k] + df * diffuse[k]) / 256.0;
                shine[k] = sf * specular[k];
            }
        }
        let q = |v: u8, k: usize| ((v as f32 * shade[k] + shine[k]) as i32).clamp(0, 255) as u8;
        *d = Pixel { r: q(t.r, 0), g: q(t.g, 1), b: q(t.b, 2), a: t.a };
    }
    Ok(out.into())
}
