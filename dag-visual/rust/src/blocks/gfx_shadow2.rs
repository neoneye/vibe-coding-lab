//! Shadow2: an emboss effect that lights the slopes of the picture from a chosen direction.
//! The result is shifted two rows up, and the border stays transparent.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let rad = |v: f32| v as f64 * std::f64::consts::PI / 180.0;
    let (azimuth, elevation) = (rad(c.float(0)), rad(c.float(1)));
    let depth = c.int(2).max(1);
    if src.w < 3 || src.h < 3 {
        return Ok(src.clone().into());
    }
    let (w, h) = (src.w as usize, src.h as usize);
    let mut dest = Bitmap::new(src.w, src.h);

    const LENGTH: f64 = 255.9;
    let lx = (azimuth.cos() * elevation.cos() * LENGTH) as i32;
    let ly = (azimuth.sin() * elevation.cos() * LENGTH) as i32;
    let lz = (elevation.sin() * LENGTH) as i32;
    // The z part of the surface normal; a greater depth makes slopes count for more.
    let nz = (6 * 255) / depth;
    let nz2 = nz.wrapping_mul(nz);
    let nzlz = nz.wrapping_mul(lz);

    let grey: Vec<i32> = src.px.iter().map(|p| p.r as i32 + p.g as i32 + p.b as i32).collect();
    for y in 0..h - 3 {
        let (a, b, cc) = (&grey[y * w..][..w], &grey[(y + 1) * w..][..w], &grey[(y + 2) * w..][..w]);
        let out = &mut dest.px[(y + 1) * w + 1..(y + 1) * w + w - 1];
        let texture = &src.px[(y + 3) * w + 1..(y + 3) * w + w - 1];
        let cells = out.iter_mut().zip(texture).zip(a.windows(3)).zip(b.windows(3)).zip(cc.windows(3));
        for ((((d, t), a), b), cc) in cells {
            let nx = (a[0] + b[0] + cc[0]) - (a[2] + b[2] + cc[2]);
            let ny = (cc[0] + cc[1] + cc[2]) - (a[0] + a[1] + a[2]);
            let shade = if nx == 0 && ny == 0 {
                lz
            } else {
                let dot = nx * lx + ny * ly + nzlz;
                if dot < 0 {
                    0
                } else {
                    (dot as f64 / ((nx * nx + ny * ny + nz2) as f64).sqrt()) as i32
                }
            };
            *d = Pixel::new((t.r as i32 * shade) >> 8, (t.g as i32 * shade) >> 8, (t.b as i32 * shade) >> 8, t.a as i32);
        }
    }
    Ok(dest.into())
}
