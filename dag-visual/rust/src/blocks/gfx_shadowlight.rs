//! Shadows Highlights: brightens what lies in the shade and tames what is too bright, each on its own.
use super::gfx_clarity::{relight, surroundings};
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (up, down) = (c.float(0) * 0.01, c.float(1) * 0.01);
    let reach = c.float(2) * 0.01;
    let vivid = c.float(4) * 0.01;
    let (l, base) = surroundings(src, c.float(3).max(1.0));
    let mut out = src.clone();
    for (i, p) in out.px.iter_mut().enumerate() {
        let b = base[i].clamp(0.0, 1.0);
        let dark = 1.0 - smooth(0.0, 0.15 + reach * 0.8, b);
        let bright = smooth(0.85 - reach * 0.8, 1.0, b);
        // a power curve lifts the dark and leaves black black
        let power = 2f32.powf(-up * dark * 1.3 + down * bright * 1.6);
        let whole = b.max(0.004).powf(power);
        let v = whole + (l[i] - b) * (1.0 + 0.25 * up.abs() * dark) * (whole / b.max(0.02)).clamp(0.6, 1.8);
        *p = relight(*p, l[i], v, vivid);
    }
    Ok(out.into())
}
