//! Pixel Sort: rows of pixels put in order, wherever they are neither too dark nor too bright.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let dir = c.item(0);
    let by = c.item(1);
    let (low, high) = (c.float(2) * 0.01, c.float(3) * 0.01);
    let most = c.int(4).max(2) as usize;
    let ragged = c.float(5) * 0.01;
    let chance = c.float(6) * 0.01;
    let mut r = Rng::new(c.int(7));
    let upright = dir >= 2;
    let (long, count) = if upright { (h, w) } else { (w, h) };
    let at = |n: i32, i: i32| if upright { (i * w + n) as usize } else { (n * w + i) as usize };
    let hue = |p: Pixel| {
        let (a, b, c) = (p.r as i32, p.g as i32, p.b as i32);
        let (most, least) = (a.max(b).max(c), a.min(b).min(c));
        let d = (most - least).max(1) as f32;
        (if most == a { (b - c) as f32 / d + 6.0 } else if most == b { (c - a) as f32 / d + 8.0 } else { (a - b) as f32 / d + 10.0 }) % 6.0 / 6.0
    };
    let key = |p: Pixel| match by {
        0 => light(p),
        1 => hue(p),
        _ => {
            let (most, least) = (p.r.max(p.g).max(p.b) as f32, p.r.min(p.g).min(p.b) as f32);
            if most > 0.0 { (most - least) / most } else { 0.0 }
        }
    };
    let mut out = src.clone();
    let mut run: Vec<(u32, Pixel)> = Vec::new();
    for n in 0..count {
        let mut i = 0;
        while i < long {
            let start = i;
            let limit = (most as f32 * (1.0 - ragged * r.unit())).max(2.0) as usize;
            run.clear();
            while i < long && run.len() < limit {
                let p = src.px[at(n, i)];
                let l = light(p);
                if l < low || l > high {
                    break;
                }
                // whole numbers keep equal pixels in their order, and sort faster
                run.push(((key(p) * 65535.0) as u32, p));
                i += 1;
            }
            if run.len() > 1 && r.unit() < chance {
                run.sort_by_key(|q| q.0);
                if dir & 1 == 1 {
                    run.reverse();
                }
                for (k, q) in run.iter().enumerate() {
                    out.px[at(n, start + k as i32)] = q.1;
                }
            }
            if i == start {
                i += 1;
            }
        }
    }
    Ok(out.into())
}
