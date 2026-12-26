//! Bias: adds a constant to each of the four channels.
use crate::buffer::*;
use crate::ctx::*;

#[path = "color_tools.rs"]
pub mod color_tools;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let add: [i32; 4] = std::array::from_fn(|i| ((c.float(i) * 2.55) as i32).clamp(-255, 255));
    let up = add.map(|v| v.max(0) as u8);
    let down = add.map(|v| (-v).max(0) as u8);
    let out = color_tools::map_pixels(src, |p| Pixel {
        r: p.r.saturating_add(up[0]).saturating_sub(down[0]),
        g: p.g.saturating_add(up[1]).saturating_sub(down[1]),
        b: p.b.saturating_add(up[2]).saturating_sub(down[2]),
        a: p.a.saturating_add(up[3]).saturating_sub(down[3]),
    });
    Ok(out.into())
}
