//! Hidden Picture: a pattern that repeats from left to right. Looked at with both eyes, a shape stands out from it.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let strip = c.float(0).clamp(16.0, 400.0);
    let depth = c.float(1) * 0.01;
    let soft = c.float(2).max(0.0);
    let cross = c.item(3) == 1;
    let dot = c.int(4).clamp(1, 32);
    let guide = c.item(5) == 0;
    let inks = [color(c, 6), color(c, 7), color(c, 8)];
    let seed = c.int(9);
    let mut z: Vec<[f32; 1]> = src.px.iter().map(|p| [light(*p) * p.a as f32 / 255.0]).collect();
    soften(&mut z, w, h, soft);
    let pattern = list.get(1).map(|b| {
        let b = visible(b);
        (to_floats(&b), b.w, b.h)
    });
    let wide = strip.ceil() as i32;
    let tile = |x: i32, y: i32| -> Rgba {
        match &pattern {
            Some((p, pw, ph)) => {
                // one strip of the pattern, as wide as the distance between the eyes' views
                let k = *pw as f32 / wide as f32;
                sample_tiled(p, *pw, *ph, (x as f32 + 0.5) * k - 0.5, (y as f32 + 0.5) * k - 0.5)
            }
            None => {
                let q = hash(seed, x / dot, y / dot);
                inks[(q % 3) as usize]
            }
        }
    };
    let mut out = vec![[0.0f32; 4]; (w * h) as usize];
    let mut from = vec![0.0f32; w as usize];
    for y in 0..h {
        // where the colour of each pixel comes from, as a place in the first strip
        for x in 0..w {
            let v = z[(y * w + x) as usize][0];
            let v = if cross { 1.0 - v } else { v };
            // things that are closer repeat after a shorter distance
            let apart = strip * (1.0 - depth * 0.32 * v);
            let s = x as f32 - apart;
            from[x as usize] = if s < 0.0 {
                x as f32
            } else {
                let i = s as usize;
                let f = s - i as f32;
                let (a, b) = (from[i], from[(i + 1).min(x as usize)]);
                // at the seam between two strips there is nothing to mix
                if (b - a).abs() < 3.0 { a + (b - a) * f } else if f < 0.5 { a } else { b }
            };
        }
        for x in 0..w {
            let s = from[x as usize];
            let o = &mut out[(y * w + x) as usize];
            *o = if pattern.is_some() {
                let i = s.floor();
                blend(tile(i as i32, y), tile(i as i32 + 1, y), s - i)
            } else {
                tile((s + 0.5) as i32, y)
            };
            if o[3] < 255.0 {
                *o = over(*o, [255.0; 4]);
            }
        }
    }
    if guide {
        // two dots, one strip apart: when they become three, the eyes are right
        let r = (h as f32 * 0.012).clamp(3.0, 12.0);
        for side in [-0.5f32, 0.5] {
            let (cx, cy) = (w as f32 * 0.5 + side * strip, h as f32 - r * 3.0);
            for y in ((cy - r - 2.0) as i32).max(0)..((cy + r + 3.0) as i32).min(h) {
                for x in ((cx - r - 2.0) as i32).max(0)..((cx + r + 3.0) as i32).min(w) {
                    let d = (x as f32 + 0.5 - cx).hypot(y as f32 + 0.5 - cy);
                    let o = &mut out[(y * w + x) as usize];
                    *o = blend(*o, [255.0; 4], (r + 2.0 - d + 0.5).clamp(0.0, 1.0));
                    *o = blend(*o, [20.0, 20.0, 24.0, 255.0], (r - d + 0.5).clamp(0.0, 1.0));
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
