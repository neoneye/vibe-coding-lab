//! Grain: the noise of film or paper, which keeps smooth areas from looking synthetic.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (src.w, src.h);
    let amount = c.float(0) * 1.28;
    let coarse = c.float(1).max(1.0);
    let even = c.item(2) == 1;
    let hue = c.float(3) * 0.01;
    let film = c.item(4) == 0;
    let seed = c.int(5);
    let one = |h: u32| {
        if even {
            return (unit(h) - 0.5) * 2.0;
        }
        // The sum of four random numbers is close to a bell curve.
        let b = h.to_le_bytes();
        (b[0] as f32 + b[1] as f32 + b[2] as f32 + b[3] as f32 - 510.0) / 148.0 * 0.58
    };
    let cell = |x: i32, y: i32| -> Rgba {
        let n = hash(seed, x, y);
        std::array::from_fn(|k| one(mix32(n.wrapping_add(k as u32 * 0x9E37_79B1))))
    };
    let (gw, gh) = ((w as f32 / coarse).ceil() as i32 + 2, (h as f32 / coarse).ceil() as i32 + 2);
    let mut grid: Vec<Rgba> = Vec::with_capacity((gw * gh) as usize);
    for y in 0..gh {
        for x in 0..gw {
            grid.push(cell(x, y));
        }
    }
    // Mixing neighbours makes the noise weaker; this brings it back.
    let gain = if coarse > 1.0 { 1.0 + 0.5 * (coarse - 1.0).min(1.0) } else { 1.0 };
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for (x, o) in out.row_mut(y).iter_mut().enumerate() {
            let p = src.at(x as i32, y);
            let n = if coarse > 1.0 { sample(&grid, gw, gh, x as f32 / coarse, y as f32 / coarse) } else { grid[(y * gw) as usize + x] };
            let l = light(p);
            // Film shows its grain most in the middle tones.
            let k = amount * gain * if film { 0.25 + 3.0 * l * (1.0 - l) } else { 1.0 };
            let f = |v: u8, i: usize| byte((v as f32 + (n[3] + (n[i] - n[3]) * hue) * k).clamp(0.0, 255.0));
            *o = Pixel { r: f(p.r, 0), g: f(p.g, 1), b: f(p.b, 2), a: p.a };
        }
    }
    Ok(out.into())
}
