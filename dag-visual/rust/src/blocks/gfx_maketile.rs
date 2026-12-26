//! Make Tile: cross-fades the left and top edges with the far side so the result tiles without seams.
use crate::buffer::*;
use crate::ctx::*;

/// Mix from a to b, for t in 0..1.
#[inline(always)]
fn lerp(t: f32, a: f32, b: f32) -> f32 {
    if t <= 0.0 {
        a
    } else if t >= 1.0 {
        b
    } else {
        a + (b - a) * t
    }
}

#[inline(always)]
fn channels(f: impl Fn(fn(&Pixel) -> u8) -> u8) -> Pixel {
    Pixel { r: f(|p| p.r), g: f(|p| p.g), b: f(|p| p.b), a: f(|p| p.a) }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let dim = |i: usize, name: &str| {
        let v = c.int(i);
        if !(10..=MAX_SIZE).contains(&v) {
            c.warn(format!("The {name} {v} is out of range."));
        }
        v.clamp(10, MAX_SIZE)
    };
    let (dw, dh) = (dim(0, "width"), dim(1, "height"));
    let (fade_x, fade_y) = (c.int(4), c.int(5));
    let (sw, sh) = (src.w, src.h);
    // where the top left corner of the output lies in the input
    let ssx = c.int(2).saturating_add((dw - sw) / 2).saturating_neg();
    let ssy = c.int(3).saturating_add((dh - sh) / 2).saturating_neg();
    let mut out = Bitmap::new(dw, dh);
    let step_x = dw % sw;
    let step_y = dh % sh;
    let columns: Vec<(usize, usize)> = (0..dw)
        .map(|x| {
            let sx = (x + ssx.rem_euclid(sw)).rem_euclid(sw);
            (sx as usize, ((sx + step_x) % sw) as usize)
        })
        .collect();
    let faded = (fade_x.clamp(0, dw)) as usize;
    for (y, row) in out.px.chunks_exact_mut(dw as usize).enumerate() {
        let y = y as i32;
        let sy = (y + ssy.rem_euclid(sh)).rem_euclid(sh);
        let line = src.row(sy);
        let far_line = src.row((sy + step_y) % sh);
        if y < fade_y {
            let v = y as f32 / fade_y as f32;
            for (x, (d, &(sx, far_x))) in row.iter_mut().zip(&columns).enumerate() {
                let (p, below) = (line[sx], far_line[sx]);
                *d = if x < faded {
                    let hmix = 1.0 - x as f32 / fade_x as f32;
                    let vmix = 1.0 - v;
                    let (side, corner) = (line[far_x], far_line[far_x]);
                    channels(|f| {
                        let a = lerp(hmix, f(&p) as f32, f(&side) as f32);
                        let b = lerp(hmix, f(&below) as f32, f(&corner) as f32);
                        lerp(vmix, a, b) as u8
                    })
                } else {
                    channels(|f| lerp(v, f(&below) as f32, f(&p) as f32) as u8)
                };
            }
        } else {
            for (d, &(sx, _)) in row.iter_mut().zip(&columns) {
                *d = line[sx];
            }
            for (x, (d, &(sx, far_x))) in row.iter_mut().zip(&columns).take(faded).enumerate() {
                let (p, side) = (line[sx], line[far_x]);
                let t = x as f32 / fade_x as f32;
                *d = channels(|f| lerp(t, f(&side) as f32, f(&p) as f32) as u8);
            }
        }
    }
    Ok(out.into())
}
