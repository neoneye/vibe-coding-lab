//! Disco1: a grid of white dots whose size follows the red channel of the input.
use super::gfx_disco::{grid, Dots};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::deg2rad;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let hexagon = c.item(0) != 1;
    let angle = c.float(1);
    let mut spread = c.float(2);
    if spread < 2.0 {
        spread = 2.0;
    }
    let size = (c.float(3) as i32).max(2);

    let first = deg2rad(angle);
    let second = deg2rad(angle + if hexagon { 60.0 } else { 90.0 });
    let a = (first.cos() * spread, first.sin() * spread);
    let b = (second.cos() * spread, second.sin() * spread);

    let mut dots = Dots::new(src.w, src.h);
    grid(src.w, src.h, a, b, spread, |x, y| dots.add(x, y, (src.at(x, y).r as i32).min(size)));
    let mut out = Bitmap::new(src.w, src.h);
    dots.paint(&mut out, Pixel::from_value(0xffff_ffff));
    Ok(out.into())
}
