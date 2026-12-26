//! Spot: a spotlight that makes an image appear to have depth. The brightness slopes of the left
//! input bend the lookup into the light image on the right.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// For every pixel of `src`, reads `map` at the matching position (moved by the centre),
/// pushed sideways and up or down by `offset`, which gets the brightness differences `n`
/// pixels apart (right minus left, below minus above). Positions outside `map` become transparent.
pub(super) fn displace(src: &Bitmap, map: &Bitmap, n: i32, center: (i32, i32), offset: impl Fn(i32, i32) -> (i32, i64)) -> Bitmap {
    let (w, h) = (src.w, src.h);
    let (mw, mh) = (map.w as i64, map.h as i64);
    let x0 = (map.w / 2 - w / 2) as i64 - center.0 as i64;
    let y0 = (map.h / 2 - h / 2) as i64 - center.1 as i64;
    let last_row = mw * (mh - 1);
    let sums: Vec<i32> = src.px.iter().map(|p| p.r as i32 + p.g as i32 + p.b as i32).collect();
    let still = offset(0, 0);
    let mut out = Bitmap::new(w, h);
    let n = n.clamp(0, w.max(h));
    for y in 0..h {
        let row = y as usize * w as usize;
        let inner_row = y - n >= 0 && y + n < h;
        let base = mw * (y0 + y as i64);
        for (x, d) in out.row_mut(y).iter_mut().enumerate() {
            let x = x as i32;
            let (dx, dy) = if inner_row && x - n >= 0 && x + n < w {
                let i = row + x as usize;
                let (across, down) = (n as usize, n as usize * w as usize);
                offset(sums[i + across] - sums[i - across], sums[i + down] - sums[i - down])
            } else {
                still
            };
            let xx = x0 + x as i64 + dx as i64;
            let yy = base + dy;
            if xx >= 0 && xx < mw && yy >= 0 && yy <= last_row {
                *d = map.px[(xx + yy) as usize];
            }
        }
    }
    out
}

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (src, map) = (inputs[0], inputs[1]);
    let scale = remap(c.float(2), -200.0, 200.0, -2.0, 2.0);
    let cx = (remap(c.float(0), -150.0, 150.0, -1.5, 1.5) * (src.w / 2) as f32) as i32;
    let cy = (remap(c.float(1), -150.0, 150.0, -1.5, 1.5) * (src.h / 2) as f32) as i32;
    let mw = map.w as i64;
    // the offsets are kept in 16 signed bits
    let short = |d: i32| (scale * d as f32) as i32 as i16 as i32;
    Ok(displace(src, map, c.int(3), (cx, cy), |a, b| (short(a), short(b) as i64 * mw)).into())
}
