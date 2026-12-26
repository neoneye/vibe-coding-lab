//! Reflex: a fading mirror image below the picture, as on a water surface.
use crate::blocks::gfx_transform::sample::copy_rect;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let top = c.float(0) * 0.01;
    let bottom = c.float(1) * 0.01;
    let spacing = c.int(2).clamp(0, MAX_SIZE);
    let height = c.int(3).clamp(1, MAX_SIZE);
    let with_original = c.item(4) == 0;
    let (sw, sh) = (src.w.min(MAX_SIZE), src.h.min(MAX_SIZE));
    let h = if c.item(4) == 1 { height } else { sh + spacing + height };
    let mut out = Bitmap::new(sw, h.clamp(1, MAX_SIZE));
    let mut dy0 = 0;
    if with_original {
        copy_rect(&mut out, 0, 0, src, 0, 0, sw, sh);
        dy0 = sh + spacing;
    }
    let lines = height.min(sh);
    for y in 0..lines.min(out.h - dy0) {
        let intensity = remap(y as f32, 0.0, (lines - 1) as f32, top, bottom);
        let mut fade = [0u8; 256];
        for (v, f) in fade.iter_mut().enumerate() {
            *f = (v as f32 / 255.0 * intensity * 255.0) as u8;
        }
        let line = src.row(src.h - 1 - y);
        for (d, p) in out.row_mut(y + dy0).iter_mut().zip(line) {
            *d = Pixel { r: fade[p.r as usize], g: fade[p.g as usize], b: fade[p.b as usize], a: fade[p.a as usize] };
        }
    }
    Ok(out.into())
}
