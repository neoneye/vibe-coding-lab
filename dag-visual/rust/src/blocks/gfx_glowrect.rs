//! Glow Rect: generates a rectangle with soft edges.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// Fills `out` with a soft-edged rectangle whose fade is `padding` pixels wide.
pub(super) fn render(out: &mut Bitmap, padding: i32, softness: f32, edge: Pixel, core: Pixel) {
    let (w, h) = (out.w as usize, out.h as usize);
    let sigma2 = (remap(softness, 0.0, 100.0, -9.75, 6.0) * 3.0f32.ln()).exp();
    let pad = padding as i64 as u64;
    let padf = padding as f32;
    let gauss = |sq: f32| (-(sq / (sigma2 + sigma2))).exp();
    // position across the fade (0 = inner end, 3 = outer edge), pixels from the nearer side,
    // and whether it is past the fade
    let fade = |i: usize, n: usize| -> (f32, u64, bool) {
        let rev = (n - 1 - i) as u64;
        let near = if i as u64 <= pad { i as u64 } else { rev };
        let inside = i as u64 > pad && rev > pad;
        ((1.0 - near as f32 / padf) * 3.0, near, inside)
    };
    let mix = |v: f32| {
        let ch = |a: u8, b: u8| (a as f32 + (b as f32 - a as f32) * (v - 0.0) / (1.0 - 0.0)) as i32;
        Pixel::new(ch(edge.r, core.r), ch(edge.g, core.g), ch(edge.b, core.b), ch(edge.a, core.a))
    };
    let columns: Vec<_> = (0..w).map(|x| fade(x, w)).collect();

    for y in 0..h {
        let (gy, key, inside_y) = fade(y, h);
        // the lower half mirrors the upper one
        let twin = h - 1 - y;
        if twin < y {
            let (_, key2, inside2) = fade(twin, h);
            if key == key2 && inside_y == inside2 {
                out.px.copy_within(twin * w..(twin + 1) * w, y * w);
                continue;
            }
        }
        let side = mix(gauss(gy * gy));
        let row = out.row_mut(y as i32);
        for x in 0..w {
            let (gx, key, inside_x) = columns[x];
            let mirror = w - 1 - x;
            row[x] = if inside_x {
                if inside_y { core } else { side }
            } else if mirror < x && columns[mirror].1 == key && !columns[mirror].2 {
                row[mirror]
            } else if inside_y {
                mix(gauss(gx * gx))
            } else {
                mix(gauss(gx * gx + gy * gy))
            };
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    let mut padding = c.int(2).clamp(1, MAX_SIZE);
    if padding * 2 > w {
        padding = w / 2;
    }
    if padding * 2 > h {
        padding = h / 2;
    }
    let mut out = Bitmap::new(w, h);
    render(&mut out, padding, c.float(3), c.pixel(4), c.pixel(5));
    Ok(out.into())
}
