//! Waveform: a histogram for each column, or each row, of the picture.
use crate::buffer::{Bitmap, Pixel};
use crate::ctx::*;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let columns = c.item(0) == 0;
    let size = c.int(1).clamp(1, MAX_SIZE);
    let (w, h) = if columns { (src.w, size) } else { (size, src.h) };
    let mut out = Bitmap::filled(w, h, c.pixel(2));
    let padding = c.int(4).clamp(0, w.min(h) / 4);
    grid(&mut out, columns, padding, c.int(5).min(100), rgba(c.pixel(3)));

    let mode = c.item(6);
    let separate = mode >= 2;
    let full = mode & 1 == 1;
    // where each value goes: the sum of the channels has 766 different values, a single channel 256
    let steps = if separate { 255 } else { 765 };
    let room = (size - 1 - padding * 2) as f32;
    let place: Vec<u32> = (0..=steps)
        .map(|v| {
            let v = v as f32 / steps as f32;
            let at = if columns { (1.0 - v) * room } else { v * room } + padding as f32;
            (at as i32).clamp(0, size - 1) as u32
        })
        .collect();

    // every hit adds 10, up to 255
    let mut hits = vec![Pixel::default(); out.px.len()];
    let hit = |v: &mut u8| *v = v.saturating_add(10);
    let stride = w as usize;
    for y in 0..src.h {
        for (x, p) in src.row(y).iter().enumerate() {
            let at = |v: usize| if columns { place[v] as usize * stride + x } else { y as usize * stride + place[v] as usize };
            if separate {
                hit(&mut hits[at(p.r as usize)].r);
                hit(&mut hits[at(p.g as usize)].g);
                hit(&mut hits[at(p.b as usize)].b);
            } else {
                hit(&mut hits[at(p.r as usize + p.g as usize + p.b as usize)].r);
            }
        }
    }
    for (d, n) in out.px.iter_mut().zip(&hits) {
        if n.value() == 0 {
            continue;
        }
        let n = if separate { [n.r, n.g, n.b] } else { [n.r; 3] };
        let [r, g, b] = if full { n.map(|v| if v > 0 { 255 } else { 0 }) } else { n };
        *d = Pixel { r, g, b, a: 255 };
    }
    Ok(out.into())
}

fn grid(out: &mut Bitmap, columns: bool, padding: i32, divisions: i32, color: [f32; 4]) {
    if divisions < 1 {
        return;
    }
    let (w, h) = (out.w as f32, out.h as f32);
    let (across, along) = if columns { (h, w) } else { (w, h) };
    let room = across - 2.0 * padding as f32;
    let mut o = Outline::new();
    for i in 0..=divisions {
        let v = if i == divisions { room - 0.5 } else { room * i as f32 / divisions as f32 };
        let at = ((padding as f32 + v).floor() + 0.5) as f64;
        let (a, b) = ((0.0, at), (along as f64, at));
        if columns {
            o.line(pt(a.0, a.1), pt(b.0, b.1));
        } else {
            o.line(pt(a.1, a.0), pt(b.1, b.0));
        }
    }
    Canvas::y_up(out).stroke(&o, &Pen::new(1.0), color);
}
