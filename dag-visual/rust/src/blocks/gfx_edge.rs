//! Paper Edge: gives a picture a torn, burnt, cut or perforated edge and a shadow.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let kind = c.item(0);
    let margin = c.float(1).max(0.0);
    let border = c.float(2).max(0.0);
    let rough = c.float(3) * 0.01;
    let paper = color(c, 4);
    let shadow = c.float(5) * 0.01;
    let far = c.float(6).max(0.0);
    let sides = c.item(7);
    let seed = c.int(8);
    let px = to_floats(src);
    let (fw, fh) = (w as f32, h as f32);
    // how far inside the paper a place is; sides that are left alone count as far away
    let use_side = |s: usize| match sides {
        1 => s == 1,
        2 => s == 0,
        3 => s >= 2,
        _ => true,
    };
    let inset = |x: f32, y: f32, m: f32| {
        let mut d = 1e6f32;
        for (s, v) in [y - m, fh - m - y, x - m, fw - m - x].into_iter().enumerate() {
            if use_side(s) {
                d = d.min(v);
            }
        }
        d
    };
    let ragged = |s: i32, x: f32, y: f32, k: f32| {
        // large bites, small ones and single fibres
        (noise(seed + s, x * 0.016 * k, y * 0.016 * k) - 0.5) * 22.0 + (noise(seed + s + 1, x * 0.06 * k, y * 0.06 * k) - 0.5) * 10.0 + (noise(seed + s + 2, x * 0.24 * k, y * 0.24 * k) - 0.5) * 5.0 + (noise(seed + s + 3, x * 0.8, y * 0.8) - 0.5) * 2.0
    };
    let gauge = (border * 0.9).max(5.0);
    let mut out: Vec<Rgba> = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let p = px[(y * w + x) as usize];
            let (fx, fy) = (x as f32 + 0.5, y as f32 + 0.5);
            out.push(match kind {
                1 => {
                    // a stamp: half circles along a white border
                    let d = inset(fx, fy, margin);
                    let hole = |v: f32, long: f32| {
                        let n = ((long - margin * 2.0) / gauge).round().max(1.0);
                        let s = (long - margin * 2.0) / n;
                        let t = (v - margin) / s;
                        (t - t.round()) * s
                    };
                    let mut cut = 1e6f32;
                    let (a, b) = (hole(fx, fw), hole(fy, fh));
                    for (s, v, t) in [(0, fy - margin, a), (1, fh - margin - fy, a), (2, fx - margin, b), (3, fw - margin - fx, b)] {
                        if use_side(s) {
                            cut = cut.min(v.hypot(t) - gauge * 0.29);
                        }
                    }
                    let on = (d + 0.5).clamp(0.0, 1.0) * (cut + 0.5).clamp(0.0, 1.0);
                    let inner = (d - border - gauge * 0.4 + 0.5).clamp(0.0, 1.0);
                    blend(paper, over(p, paper), inner).map(|v| v * on)
                }
                2 => {
                    // burnt: a hole that ate its way in, soot, then brown paper
                    let d = inset(fx, fy, margin + border * 0.4) + ragged(0, fx, fy, 0.8) * rough * 1.6;
                    let on = (d + 0.5).clamp(0.0, 1.0);
                    let t = (d / (border * 1.6).max(1.0)).clamp(0.0, 1.0);
                    let q = over(p, paper);
                    let brown = [q[0] * 0.62, q[1] * 0.40, q[2] * 0.20, 255.0];
                    let q = blend(brown, q, smooth(0.25, 1.0, t));
                    let soot = smooth(0.0, 0.42, t + (noise(seed + 8, fx * 0.1, fy * 0.1) - 0.5) * 0.16);
                    let ash = (unit(hash(seed, x, y)) - 0.4).max(0.0) * 50.0 * (1.0 - soot);
                    [q[0] * soot + ash, q[1] * soot + ash, q[2] * soot + ash, 255.0].map(|v| v.min(255.0) * on)
                }
                3 => {
                    // cut with zigzag scissors
                    let zig = |v: f32| { let t = v / gauge; ((t - t.floor()) * 2.0 - 1.0).abs() * gauge * 0.5 };
                    let mut d = 1e6f32;
                    for (s, v, t) in [(0, fy, fx), (1, fh - fy, fx), (2, fx, fy), (3, fw - fx, fy)] {
                        if use_side(s) {
                            d = d.min(v - margin - zig(t));
                        }
                    }
                    let on = (d * 0.7 + 0.5).clamp(0.0, 1.0);
                    let inner = (inset(fx, fy, margin + border + gauge * 0.5) + 0.5).clamp(0.0, 1.0);
                    blend(paper, over(p, paper), inner).map(|v| v * on)
                }
                _ => {
                    // torn: the print ends before the paper does, and the paper is thin at its edge
                    let d = inset(fx, fy, margin + rough * 14.0) + ragged(0, fx, fy, 1.0) * rough;
                    let e = d - border * (1.0 + (1.3 * noise(seed + 20, fx * 0.03, fy * 0.03) - 0.65) * rough.min(1.0)) + ragged(30, fx, fy, 1.7) * rough * 0.35;
                    let on = (d + 0.5).clamp(0.0, 1.0);
                    let inner = (e + 0.5).clamp(0.0, 1.0);
                    let fibre = 0.93 + (noise(seed + 40, fx * 0.5, fy * 0.5) - 0.5) * 0.16 - (1.0 - (d / 3.0).min(1.0)) * 0.10;
                    let edge = lit(paper, fibre);
                    let mut q = blend(edge, over(p, paper), inner);
                    if inner >= 1.0 && e < 2.0 {
                        q = lit(q, 0.9);
                    }
                    q.map(|v| v * on)
                }
            });
        }
    }
    if shadow > 0.0 {
        let mut mask: Vec<[f32; 1]> = out.iter().map(|p| [p[3]]).collect();
        soften(&mut mask, w, h, far * 0.8 + 0.5);
        for y in 0..h {
            for x in 0..w {
                let p = &mut out[(y * w + x) as usize];
                if p[3] < 255.0 {
                    let (u, v) = (x as f32 - far * 0.5, y as f32 - far * 0.8);
                    let a = if u < 0.0 || v < 0.0 { 0.0 } else { sample(&mask, w, h, u, v)[0] * shadow };
                    *p = over(*p, [0.0, 0.0, 0.0, a]);
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
