//! Zoom Blur: a radial blur made by repeatedly blending each pixel with a slightly zoomed-in position of the
//! picture being built, working outwards from the centre.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let zoom = c.float(0) * 0.01;
    let srcmix = c.float(1) * 0.01;
    let fx = 0.0 + (1.0 - 0.0) * (c.float(2) - -100.0) / (100.0 - -100.0);
    let fy = 0.0 + (1.0 - 0.0) * (c.float(3) - -100.0) / (100.0 - -100.0);

    let (w, h) = (src.w, src.h);
    let mut dest = src.clone();
    let srcmix16 = ((srcmix * 65536.0) as i32).clamp(0, 65535);
    let cx = ((fx * (w - 1) as f32) as i32).clamp(0, w - 1);
    let cy = ((fy * (h - 1) as f32) as i32).clamp(0, h - 1);

    let m = 65536 - srcmix16;
    let m2 = m >> 1;
    let ws = 65536 - m;
    let zoom16 = (zoom * 65536.0) as i32;
    let add16 = (cx as f32 * (1.0 - zoom) * 65536.0) as i32;
    let wu = w as usize;
    let last = dest.px.len() as isize - 1;

    // For every column: the sample column left of the zoomed position, and the fraction beyond it.
    let columns: Vec<(isize, i32)> = (0..w)
        .map(|x| {
            let x16 = x.wrapping_mul(zoom16).wrapping_add(add16);
            ((x16 >> 16) as isize, x16 & 0xffff)
        })
        .collect();

    // Lower half first, then upper half; in each, rightwards first, then leftwards.
    for (top, left) in [(false, false), (false, true), (true, false), (true, true)] {
        let mut y = if top { cy - 1 } else { cy };
        while if top { y > 0 } else { y < h - 1 } {
            let fsy = (y - cy) as f32 * zoom + cy as f32;
            let sy = (fsy as i32).clamp(0, h - 1);
            let fy16 = ((fsy - sy as f32) * 65536.0) as i32;
            let row = y as usize * wu;
            let sample_row = sy as isize * wu as isize - left as isize;

            let mut blend = |x: i32, to: usize| {
                let (xi, fx16) = columns[x as usize];
                let at = sample_row + xi;
                let get = |i: isize| dest.px[i.clamp(0, last) as usize];
                let (a, b) = (get(at), get(at + 1));
                let (cc, d) = (get(at + wu as isize), get(at + wu as isize + 1));
                let s = src.px[row + x as usize];
                let mxy = fy16.wrapping_mul(fx16.wrapping_mul(m2) >> 16) >> 15;
                let mx = fx16.wrapping_mul(m2) >> 15;
                let my = fy16.wrapping_mul(m2) >> 15;
                let wa = m + mxy - mx - my;
                let wb = mx - mxy;
                let wc = my - mxy;
                let mix = |a: u8, b: u8, c: u8, d: u8, s: u8| {
                    (a as i32 * wa + b as i32 * wb + c as i32 * wc + d as i32 * mxy + s as i32 * ws) >> 16
                };
                dest.px[to] = Pixel::new(
                    mix(a.r, b.r, cc.r, d.r, s.r),
                    mix(a.g, b.g, cc.g, d.g, s.g),
                    mix(a.b, b.b, cc.b, d.b, s.b),
                    mix(a.a, b.a, cc.a, d.a, s.a),
                );
            };
            if left {
                // The result lands one column left of the column that is read from the source.
                for x in (2..=cx).rev() {
                    blend(x, row + x as usize - 1);
                }
            } else {
                for x in cx..w - 1 {
                    blend(x, row + x as usize);
                }
            }
            y += if top { -1 } else { 1 };
        }
    }
    Ok(dest.into())
}
