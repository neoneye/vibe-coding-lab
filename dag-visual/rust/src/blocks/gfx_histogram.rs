//! Histogram: shows how often each brightness occurs, for red, green and blue.
use crate::buffer::{Bitmap, Pixel};
use crate::ctx::*;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (c.int(0).clamp(1, MAX_SIZE), c.int(1).clamp(1, MAX_SIZE));
    let mut out = Bitmap::filled(w, h, c.pixel(3));
    let (pad_x, pad_y) = (c.int(5).clamp(0, w / 4), c.int(6).clamp(0, h / 4));
    grid(&mut out, c.item(2), rgba(c.pixel(4)), pad_x, pad_y);

    let share = shares(src, c.item(7), c.item(8) == 1, c.float(9) * 0.01);
    let (inner_w, inner_h) = (w - 2 * pad_x, h - 2 * pad_y);
    // the row where the bar of each channel begins, for every column
    let tops: Vec<[i32; 3]> = (0..inner_w)
        .map(|x| {
            let level = if inner_w > 1 { ((x as f32 * 255.0 / (inner_w - 1) as f32) as usize).min(255) } else { 0 };
            std::array::from_fn(|k| ((1.0 - share[k][level]) * inner_h as f32) as i32)
        })
        .collect();
    for y in 0..inner_h {
        let row = &mut out.row_mut(y + pad_y)[pad_x as usize..];
        for (d, t) in row.iter_mut().zip(&tops) {
            if y < t[0].min(t[1]).min(t[2]) {
                continue;
            }
            // a transparent line on top of each bar
            *d = if t.contains(&y) {
                Pixel::default()
            } else {
                let on = |k: usize| if y > t[k] { 255 } else { 0 };
                Pixel::new(on(0), on(1), on(2), 255)
            };
        }
    }
    Ok(out.into())
}

/// How often each value occurs, scaled so that the most frequent one becomes `magnify`.
fn shares(src: &Bitmap, ignore: usize, per_channel: bool, magnify: f32) -> [[f32; 256]; 3] {
    let mut count = [[0u32; 256]; 3];
    for p in &src.px {
        count[0][p.r as usize] += 1;
        count[1][p.g as usize] += 1;
        count[2][p.b as usize] += 1;
    }
    for t in &mut count {
        if ignore & 1 != 0 {
            t[0] = 0;
        }
        if ignore & 2 != 0 {
            t[255] = 0;
        }
    }
    let most = count.map(|t| *t.iter().max().unwrap());
    let all = *most.iter().max().unwrap();
    std::array::from_fn(|k| {
        let m = if per_channel { most[k] } else { all };
        let scale = if m > 0 { magnify / m as f32 } else { 1.0 };
        count[k].map(|v| v as f32 * scale)
    })
}

fn grid(out: &mut Bitmap, mode: usize, color: [f32; 4], pad_x: i32, pad_y: i32) {
    let (w, h) = (out.w, out.h);
    let (x0, y0) = (pad_x as f64 - 1.0, pad_y as f64 - 1.0);
    let step = |i: i32, size: i32, pad: i32| ((size - 2 * pad + 1) * i / 4) as f64 + 0.5;
    let mut o = Outline::new();
    for i in 0..=4 {
        if mode & 1 != 0 {
            let y = y0 + step(i, h, pad_y);
            o.line(pt(x0, y), pt((w - pad_x) as f64, y));
        }
        if mode & 2 != 0 {
            let x = x0 + step(i, w, pad_x);
            o.line(pt(x, y0), pt(x, (h - pad_y + 1) as f64));
        }
    }
    Canvas::y_up(out).stroke(&o, &Pen::new(1.0), color);
}
