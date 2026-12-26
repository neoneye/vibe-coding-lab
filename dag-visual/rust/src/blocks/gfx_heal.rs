//! Heal: fills a small box by blending the pixels on its edges, to remove an unwanted spot.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let offset_x = 0.0 + (1.0 - 0.0) * (c.float(0) - -100.0) / (100.0 - -100.0);
    let offset_y = 0.0 + (1.0 - 0.0) * (c.float(1) - -100.0) / (100.0 - -100.0);
    let area_w = c.int(2).clamp(0, 2 * MAX_SIZE);
    let area_h = c.int(3).clamp(0, 2 * MAX_SIZE);
    // In the order of the list: both directions, across, down, both with the box drawn, untouched.
    let mode = c.item(4);
    let heal = 0.0 + (1.0 - 0.0) * (c.float(5) - 0.0) / (100.0 - 0.0);

    let mut dest = src.clone();
    if mode >= 4 {
        return Ok(dest.into());
    }
    let w = src.w as usize;
    let (max_w, max_h) = (src.w - 1, src.h - 1);
    let aw = (area_w + 2).min(max_w);
    let ah = (area_h + 2).min(max_h);
    let x0 = ((offset_x * (max_w - aw) as f32) as i32).clamp(0, max_w - aw);
    let y0 = ((offset_y * (max_h - ah) as f32) as i32).clamp(0, max_h - ah);
    let (x1, y1) = ((x0 + aw) as usize, (y0 + ah) as usize);
    let (x0, y0) = (x0 as usize, y0 as usize);

    if aw > 2 && ah > 2 {
        for y in y0 + 1..y1 {
            let down = (y - y0) as f32 / (ah - 1) as f32;
            for x in x0 + 1..x1 {
                let across = (x - x0) as f32 / (aw - 1) as f32;
                let (top, bottom) = (dest.px[y0 * w + x], dest.px[y1 * w + x]);
                let (left, right) = (dest.px[y * w + x0], dest.px[y * w + x1]);
                let old = src.px[y * w + x];
                let channel = |t: u8, b: u8, l: u8, r: u8, o: u8| {
                    let lerp = |m: f32, a: f32, b: f32| a + (b - a) * m;
                    let tb = lerp(down, t as f32, b as f32);
                    let lr = lerp(across, l as f32, r as f32);
                    let target = match mode {
                        1 => lr,
                        2 => tb,
                        _ => (tb + lr) / 2.0,
                    };
                    lerp(heal, o as f32, target).max(0.0).min(255.0) as i32
                };
                dest.px[y * w + x] = Pixel::new(
                    channel(top.r, bottom.r, left.r, right.r, old.r),
                    channel(top.g, bottom.g, left.g, right.g, old.g),
                    channel(top.b, bottom.b, left.b, right.b, old.b),
                    channel(top.a, bottom.a, left.a, right.a, old.a),
                );
            }
        }
    }

    if mode == 3 {
        let red = Pixel::new(255, 0, 0, 255);
        for x in x0..=x1 {
            dest.px[y0 * w + x] = red;
            dest.px[y1 * w + x] = red;
        }
        for y in y0..=y1 {
            dest.px[y * w + x0] = red;
            dest.px[y * w + x1] = red;
        }
    }
    Ok(dest.into())
}
