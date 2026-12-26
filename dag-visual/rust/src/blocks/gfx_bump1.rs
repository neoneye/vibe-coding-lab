//! Bump1: a spotlight that makes an image appear to have depth, using the left input as the
//! height map and the right input as the light.
use super::gfx_spot::displace;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (src, map) = (inputs[0], inputs[1]);
    let scale = c.float(2);
    let mw = map.w;
    let offset = |a: i32, b: i32| {
        // slopes point the other way than in Spot; x keeps 11 signed bits, the row offset 21
        let dx = (scale * a.wrapping_neg() as f32) as i32;
        let dy = (scale * b.wrapping_neg() as f32) as i32;
        ((dx << 21) >> 21, (dy.wrapping_mul(mw) << 11 >> 11) as i64)
    };
    Ok(displace(src, map, c.int(3), (c.int(0), c.int(1)), offset).into())
}
