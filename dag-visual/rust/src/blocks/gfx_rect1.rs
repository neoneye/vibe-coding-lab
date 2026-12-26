//! Rect1: tints a rectangle in the picture with one colour, and the rest with another.
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let mut out = c.bitmap()?.clone();
    let share = |i: usize| c.float(i) * 0.01;
    let (rect_w, rect_h) = (((out.w as f32 * share(0)) as i32).clamp(0, out.w), ((out.h as f32 * share(1)) as i32).clamp(0, out.h));
    let start = |align: f32, room: i32| ((align + 1.0) * room as f32 / 2.0) as i32;
    let x0 = start(share(2), out.w - rect_w).clamp(0, out.w - rect_w) as usize;
    let y0 = start(share(3), out.h - rect_h).clamp(0, out.h - rect_h);
    let (inside, outside) = (tables(c, 4), tables(c, 5));

    let x1 = x0 + rect_w as usize;
    for y in 0..out.h {
        let row = out.row_mut(y);
        if y >= y0 && y < y0 + rect_h {
            tint(&mut row[..x0], &outside);
            tint(&mut row[x0..x1], &inside);
            tint(&mut row[x1..], &outside);
        } else {
            tint(row, &outside);
        }
    }
    Ok(out.into())
}

/// The new value for each old value, for red, green, blue and alpha.
type Tables = [[u8; 256]; 4];

fn tables(c: &Ctx, param: usize) -> Tables {
    let p = c.pixel(param);
    let unit = 1.0f32 / 255.0;
    let alpha = p.a as f32 * unit;
    let keep = unit * (1.0 - alpha);
    let curve = |k: f32, add: f32| std::array::from_fn(|i| ((i as f32 * k + add).min(1.0) * 255.0) as u8);
    let color = |v: u8| v as f32 * unit * alpha;
    [curve(keep, color(p.r)), curve(keep, color(p.g)), curve(keep, color(p.b)), curve(unit, alpha)]
}

fn tint(row: &mut [crate::buffer::Pixel], t: &Tables) {
    for p in row {
        p.r = t[0][p.r as usize];
        p.g = t[1][p.g as usize];
        p.b = t[2][p.b as usize];
        p.a = t[3][p.a as usize];
    }
}
