//! Fit: shrinks an image to fit inside a box, averaging the pixels that are merged. It never enlarges.
use crate::blocks::gfx_transform::sample::copy_rect;
use crate::buffer::*;
use crate::ctx::*;

/// For each output position, the source positions it covers and how much of each.
struct Spans {
    parts: Vec<(usize, f64)>,
    ends: Vec<usize>,
}

impl Spans {
    fn new(dst: i32, src: i32) -> Spans {
        let mut parts = Vec::new();
        let mut ends = Vec::with_capacity(dst as usize);
        for i in 0..dst {
            let s1 = i as f64 * src as f64 / dst as f64;
            let s2 = (i + 1) as f64 * src as f64 / dst as f64;
            let mut s = s1;
            loop {
                let portion = if s.trunc() == s1.trunc() {
                    let p = (1.0 - (s - s.trunc())).min(s2 - s1);
                    s = s.trunc();
                    p
                } else if s == s2.trunc() {
                    s2 - s2.trunc()
                } else {
                    1.0
                };
                parts.push(((s as usize).min(src as usize - 1), portion));
                s += 1.0;
                if !(s < s2) {
                    break;
                }
            }
            ends.push(parts.len());
        }
        Spans { parts, ends }
    }

    fn get(&self, i: usize) -> &[(usize, f64)] {
        let start = if i == 0 { 0 } else { self.ends[i - 1] };
        &self.parts[start..self.ends[i]]
    }
}

fn shrink(out: &mut Bitmap, dx: i32, dy: i32, w: i32, h: i32, src: &Bitmap) {
    let xs = Spans::new(w, src.w);
    let ys = Spans::new(h, src.h);
    for y in 0..h {
        let rows = ys.get(y as usize);
        let line = &mut out.row_mut(dy + y)[dx as usize..(dx + w) as usize];
        for (x, d) in line.iter_mut().enumerate() {
            let columns = xs.get(x);
            let mut sum = [0.0f64; 4];
            let mut area = 0.0f64;
            for &(sy, yp) in rows {
                let row = src.row(sy as i32);
                for &(sx, xp) in columns {
                    let part = xp * yp;
                    let p = row[sx];
                    sum[0] += p.r as f64 * part;
                    sum[1] += p.g as f64 * part;
                    sum[2] += p.b as f64 * part;
                    sum[3] += p.a as f64 * part;
                    area += part;
                }
            }
            if area != 0.0 {
                sum = sum.map(|v| v / area);
            }
            // `as u8` also clamps rounding overshoot to 255
            *d = Pixel { r: sum[0] as u8, g: sum[1] as u8, b: sum[2] as u8, a: sum[3] as u8 };
        }
    }
}

fn desired(c: &Ctx, i: usize, name: &str) -> i32 {
    let v = c.int(i);
    if v < 10 {
        c.warn(format!("The {name} {v} is too small, using 10."));
    } else if v > MAX_SIZE {
        c.warn(format!("The {name} {v} is too big, using {MAX_SIZE}."));
    }
    v.clamp(10, MAX_SIZE)
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (want_w, want_h) = (desired(c, 0, "width"), desired(c, 1, "height"));
    let padding = c.int(4).clamp(-(MAX_SIZE), MAX_SIZE);
    let (mut fit_w, mut fit_h) = (src.w, src.h);
    let avail_w = (want_w - 2 * padding) as f32;
    let avail_h = (want_h - 2 * padding) as f32;
    if avail_w >= 1.0 && avail_h >= 1.0 {
        let image = src.w as f32 / src.h as f32;
        if image >= avail_w / avail_h {
            fit_w = avail_w as i32;
            fit_h = (avail_w / image) as i32;
        } else {
            fit_w = (avail_h * image) as i32;
            fit_h = avail_h as i32;
        }
    }
    // only ever make images smaller
    if fit_w >= src.w || fit_h >= src.h {
        fit_w = src.w;
        fit_h = src.h;
    }
    let (w, h) = if c.item(2) == 1 { (fit_w.max(10), fit_h.max(10)) } else { (want_w, want_h) };
    let (w, h) = (w.min(MAX_SIZE), h.min(MAX_SIZE));
    let mut out = Bitmap::filled(w, h, c.pixel(3));
    let thumb_w = if fit_w < 1 || fit_w > w { w } else { fit_w };
    let thumb_h = if fit_h < 1 || fit_h > h { h } else { fit_h };
    let (dx, dy) = ((w - thumb_w) / 2, (h - thumb_h) / 2);
    if thumb_w == src.w && thumb_h == src.h {
        copy_rect(&mut out, dx, dy, src, 0, 0, thumb_w, thumb_h);
    } else {
        shrink(&mut out, dx, dy, thumb_w, thumb_h, src);
    }
    Ok(out.into())
}
