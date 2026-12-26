//! Stripe: a tile of stripes at any angle; the pattern is a list of stripe widths.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// Longest pattern, in pixels, that is kept.
const MAX_PATTERN: usize = 1 << 20;

/// A width of at most two characters, read like a C number (a leading 0 means octal).
fn stripe_width(s: &str) -> Option<usize> {
    if s.len() > 2 {
        return None;
    }
    let mut t = s.trim_start_matches([' ', '\t', '\n', '\r', '\x0b', '\x0c']);
    let negative = t.starts_with('-');
    if t.starts_with('-') || t.starts_with('+') {
        t = &t[1..];
    }
    let radix = if t.starts_with('0') { 8 } else { 10 };
    if t.starts_with('+') {
        return None;
    }
    let n = u32::from_str_radix(t, radix).ok()?;
    (!negative && (1..=99).contains(&n)).then_some(n as usize)
}

/// One colour per pixel of the repeating pattern. Words that aren't a width from 1 to 99
/// become a single see-through red pixel.
pub(super) fn color_pattern(text: &str, odd: Pixel, even: Pixel) -> Vec<Pixel> {
    let mut out = Vec::new();
    let text = text.trim_matches([' ', '\n', '\t', '\r']);
    for (i, word) in text.split(' ').enumerate() {
        match stripe_width(word) {
            Some(n) => out.resize(out.len() + n, if i % 2 == 1 { even } else { odd }),
            None => out.push(Pixel::new(255, 0, 0, 0)),
        }
        if out.len() >= MAX_PATTERN {
            break;
        }
    }
    out
}

pub fn eval(c: &Ctx) -> Out {
    if !c.inputs.is_empty() {
        c.warn(format!("{} uses no inputs.", c.label));
    }
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    let angle = c.float(2);
    let phase = remap(c.float(3), -100.0, 100.0, -1.0, 1.0);
    let pattern = color_pattern(c.string(4), c.pixel(5), c.pixel(6));
    let mode = c.item(7);
    let len = pattern.len() as i32;

    let rad = (remap(angle, -180.0, 180.0, 0.0, 2.0) as f64 * std::f64::consts::PI) as f32;
    let (mut cr, mut sr) = (rad.cos(), rad.sin());
    // exact at both ends of the range
    if !(-179.99..=179.99).contains(&angle) {
        (cr, sr) = (1.0, 0.0);
    }
    let shift = len as f32 * phase;

    let mut out = Bitmap::new(w, h);
    let xs: Vec<f32> = (0..w).map(|x| (x - w / 2) as f32 * cr).collect();
    for y in 0..h {
        let ys = (y - h / 2) as f32 * sr;
        let row = out.row_mut(y);
        if mode == 0 {
            for (d, &xc) in row.iter_mut().zip(&xs) {
                let v = xc + ys + shift;
                let floor = v.floor();
                let i = (floor as i32).rem_euclid(len);
                let next = if i + 1 == len { 0 } else { i + 1 };
                let (p, q) = (pattern[i as usize], pattern[next as usize]);
                *d = if p == q {
                    p
                } else {
                    let t = v - floor;
                    let mix = |a: u8, b: u8| (a as f32 + (b as f32 - a as f32) * t) as u8;
                    Pixel { r: mix(p.r, q.r), g: mix(p.g, q.g), b: mix(p.b, q.b), a: mix(p.a, q.a) }
                };
            }
        } else if mode == 1 {
            for (d, &xc) in row.iter_mut().zip(&xs) {
                let v = xc + ys + shift;
                *d = pattern[(v as i32).rem_euclid(len) as usize];
            }
        }
    }
    Ok(out.into())
}
