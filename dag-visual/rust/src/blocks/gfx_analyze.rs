//! Analyze: shows histograms, vectorscopes and waveforms of an image.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{hsv_to_rgb, rgb_to_hsv};

fn counts(src: &Bitmap) -> [[u32; 256]; 4] {
    let mut t = [[0u32; 256]; 4];
    for p in &src.px {
        t[0][p.r as usize] += 1;
        t[1][p.g as usize] += 1;
        t[2][p.b as usize] += 1;
        t[3][p.a as usize] += 1;
    }
    t
}

/// Column heights from 0 to `top`, each widened to the tallest of its neighbours.
fn heights(t: &[u32; 256], top: f32) -> [usize; 256] {
    let min = *t.iter().min().unwrap_or(&0) as f32;
    let max = *t.iter().max().unwrap_or(&0) as f32;
    std::array::from_fn(|x| {
        let left = if x == 0 { 0 } else { t[x - 1] };
        let right = if x == 255 { 0 } else { t[x + 1] };
        let v = left.max(t[x]).max(right) as f32;
        (0.0 + (top - 0.0) * (v - min) / (max - min)) as usize & 255
    })
}

/// The three colour histograms on top of each other, with outlines.
fn histogram_combined(src: &Bitmap) -> Bitmap {
    let mut out = Bitmap::new(512, 512);
    let totals = counts(src);
    let colors: [([u8; 3], [u8; 3]); 3] = [([255, 0, 0], [151, 0, 0]), ([0, 255, 0], [0, 128, 0]), ([50, 50, 255], [0, 0, 234])];
    let add = |d: &mut Pixel, c: [u8; 3]| {
        d.r = d.r.saturating_add(c[0]);
        d.g = d.g.saturating_add(c[1]);
        d.b = d.b.saturating_add(c[2]);
    };
    for (t, (line, fill)) in totals.iter().zip(colors) {
        let mut last = 0;
        for (x, &n) in heights(t, 255.0).iter().enumerate() {
            let at = |row: usize| row * 512 + x;
            add(&mut out.px[at(255 - n)], line);
            for row in 1..n {
                add(&mut out.px[at(255 - n + row)], fill);
            }
            let edge = n.saturating_sub(1);
            if x > 0 {
                for row in 255 - last.max(edge)..255 - last.min(edge) {
                    add(&mut out.px[at(row) - 1], line);
                }
            }
            last = edge;
        }
    }
    out
}

/// Red, green, blue and alpha histograms in four quarters.
fn histogram_separate(src: &Bitmap) -> Bitmap {
    let mut out = Bitmap::new(512, 512);
    let totals = counts(src);
    for (k, t) in totals.iter().enumerate() {
        let origin = (k / 2) * 256 * 512 + (k % 2) * 256;
        for x in 0..256 {
            // a scale of four brightness steps below the columns
            let v = [30, 85, 170, 255][x >> 6];
            let c = match k {
                0 => Pixel::new(v, 0, 0, 0),
                1 => Pixel::new(0, v, 0, 0),
                2 => Pixel::new(0, 0, v, 0),
                _ => Pixel::new(v, v, v, 0),
            };
            for row in 241..256 {
                out.px[origin + row * 512 + x] = c;
            }
        }
        for (x, &n) in heights(t, 240.0).iter().enumerate() {
            let n = n.min(240);
            let count = n + 1;
            for i in 0..count {
                let v = (255.0 + (40.0 - 255.0) * i as f32 / count as f32) as u8;
                out.px[origin + (240 - n + i) * 512 + x] = Pixel { r: v, g: v, b: v, a: v };
            }
        }
    }
    out
}

/// Hue gives the direction from the centre and saturation the distance.
fn vectorscope(src: &Bitmap, size: i32, full_value: bool) -> Bitmap {
    let mut out = Bitmap::new(size, size);
    let n = size as usize;
    let half = size as f32 * 0.5;
    let mut sum = vec![0.0f32; n * n];
    for p in &src.px {
        let [hue, sat, val] = rgb_to_hsv(p.r as f32 / 255.0, p.g as f32 / 255.0, p.b as f32 / 255.0);
        let angle = ((-hue) as f64 * std::f64::consts::PI * 2.0) as f32;
        let value = if full_value { 1.0 } else { val };
        let x = half + angle.cos() * sat * half;
        let y = half + angle.sin() * sat * half;
        let (x0, y0) = (x.floor() as i32, y.floor() as i32);
        let (x1, y1) = (x.ceil() as i32, y.ceil() as i32);
        let (mx, my) = (x - x0 as f32, y - y0 as f32);
        let c = |v: i32| v.clamp(0, size - 1) as usize;
        let (x0, y0, x1, y1) = (c(x0), c(y0), c(x1), c(y1));
        sum[y0 * n + x0] += value * mx * my;
        sum[y0 * n + x1] += value * (1.0 - mx) * my;
        sum[y1 * n + x0] += value * mx * (1.0 - my);
        sum[y1 * n + x1] += value * (1.0 - mx) * (1.0 - my);
    }
    for (i, (d, &s)) in out.px.iter_mut().zip(&sum).enumerate() {
        if s == 0.0 {
            continue;
        }
        let log = (s + 1.0).ln().clamp(0.0, 8.0);
        let fx = ((i % n) as f32 - half) / half;
        let fy = ((i / n) as f32 - half) / half;
        let dist = (fx * fx + fy * fy).sqrt();
        let v = log / 8.0;
        let hue = (fy.atan2(-fx) as f64 / (2.0 * std::f64::consts::PI) + 0.5) as f32;
        let rgb = hsv_to_rgb(hue, dist, v);
        *d = Pixel { r: (rgb[0] * 255.0) as u8, g: (rgb[1] * 255.0) as u8, b: (rgb[2] * 255.0) as u8, a: (v * 255.0) as u8 };
    }
    out
}

/// A brightness histogram for every column, or for every row.
fn waveform(src: &Bitmap, size: i32, columns: bool) -> Bitmap {
    let (w, h) = if columns { (src.w, size) } else { (size, src.h) };
    let mut out = Bitmap::new(w, h);
    let mut hits = vec![0u32; w as usize * h as usize];
    for y in 0..src.h {
        for (x, p) in src.row(y).iter().enumerate() {
            let level = (p.r as f32 + p.g as f32 + p.b as f32) / 765.0;
            let (tx, ty) = if columns {
                (x, ((1.0 - level) * (h - 1) as f32) as usize)
            } else {
                ((level * (w - 1) as f32) as usize, y as usize)
            };
            hits[ty * w as usize + tx] += 1;
        }
    }
    for (d, &n) in out.px.iter_mut().zip(&hits) {
        let v = n.saturating_mul(10).min(255) as u8;
        *d = Pixel { r: v, g: v, b: v, a: v };
    }
    out
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let size = c.int(1).clamp(1, MAX_SIZE);
    let out = match c.item(0) {
        0 => histogram_combined(src),
        1 => histogram_separate(src),
        2 => vectorscope(src, size.min(2048), false),
        3 => vectorscope(src, size.min(2048), true),
        4 => waveform(src, size, true),
        _ => waveform(src, size, false),
    };
    Ok(out.into())
}
