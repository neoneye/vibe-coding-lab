//! Bloom: bright parts spill light over their surroundings, as they do in a lens and in the eye.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let limit = c.float(0) * 0.01;
    let radius = c.float(1).max(0.0);
    let strength = c.float(2) * 0.01;
    let streak = c.item(3);
    let length = c.float(4);
    let tint = c.color(5);
    let only = c.item(6) == 1;
    let px = to_floats(src);
    let bright: Vec<[f32; 3]> = px
        .iter()
        .map(|p| {
            let m = p[0].max(p[1]).max(p[2]) / 255.0;
            // light above the limit counts more than its byte says
            let k = smooth(limit - 0.08, limit + 0.12, m);
            let k = k * m * m * 1.4;
            [p[0] * k * tint[0], p[1] * k * tint[1], p[2] * k * tint[2]]
        })
        .collect();
    let mut sum = vec![[0.0f32; 3]; px.len()];
    // three sizes together have a bright middle and wide skirts
    for (r, k) in [(0.25, 0.9), (0.7, 0.7), (2.0, 0.9)] {
        let mut b = bright.clone();
        soften(&mut b, w, h, radius * r);
        for (s, b) in sum.iter_mut().zip(&b) {
            for i in 0..3 {
                s[i] += b[i] * k;
            }
        }
    }
    let row = w as usize;
    if streak != 0 && length > 0.0 {
        // light that fades as it runs along a line, once in each direction
        let keep = (-3.0 / length).exp();
        let dirs: &[(i32, i32)] = match streak {
            1 => &[(1, 0)],
            2 => &[(1, 1), (1, -1)],
            _ => &[(1, 0), (0, 1)],
        };
        for &(dx, dy) in dirs {
            for sign in [1, -1] {
                let (dx, dy) = (dx * sign, dy * sign);
                let mut run = bright.clone();
                for n in 0..h {
                    let y = if dy < 0 { h - 1 - n } else { n };
                    for m in 0..w {
                        let x = if dx < 0 { w - 1 - m } else { m };
                        let (px, py) = (x - dx, y - dy);
                        if px >= 0 && py >= 0 && px < w && py < h {
                            let q = run[py as usize * row + px as usize];
                            let p = &mut run[y as usize * row + x as usize];
                            for i in 0..3 {
                                p[i] += q[i] * keep;
                            }
                        }
                    }
                }
                for (s, r) in sum.iter_mut().zip(&run) {
                    for i in 0..3 {
                        s[i] += r[i] * (1.0 - keep) * 2.0;
                    }
                }
            }
        }
    }
    let out: Vec<Rgba> = px
        .iter()
        .zip(&sum)
        .map(|(p, s)| {
            let base = if only { [0.0, 0.0, 0.0, 255.0] } else { *p };
            let g = s.map(|v| v * strength);
            let a = (base[3] + g[0].max(g[1]).max(g[2])).min(255.0);
            // added light rolls off towards white
            let q: Rgba = std::array::from_fn(|i| if i == 3 { a } else { (base[i] + (255.0 - base[i] * 0.85) * (1.0 - (-g[i] / 255.0).exp())).min(a) });
            q
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
