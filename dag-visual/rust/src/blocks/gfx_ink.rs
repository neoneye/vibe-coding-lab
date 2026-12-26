//! Ink Drawing: lines and black areas, as drawn with a brush. The lines follow the shapes.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let width = c.float(0).max(0.4);
    let detail = c.float(1) * 0.01;
    let black = c.float(2) * 0.01;
    let hard = c.float(3) * 0.01;
    let flow = c.float(4).max(0.0);
    let (ink, paper) = (color(c, 5), color(c, 6));
    let keep = c.float(7) * 0.01;
    let px = to_floats(src);
    let l: Vec<[f32; 1]> = px.iter().map(|p| [tone(*p)]).collect();
    let (mut a, mut b) = (l.clone(), l.clone());
    soften(&mut a, w, h, width);
    soften(&mut b, w, h, width * 1.7);
    // the direction along the outlines, averaged over the surroundings
    let n = |x: i32, y: i32| a[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
    let mut t: Vec<[f32; 4]> = (0..w * h)
        .map(|i| {
            let (x, y) = (i % w, i / w);
            let (gx, gy) = (n(x + 1, y) - n(x - 1, y), n(x, y + 1) - n(x, y - 1));
            // the blur only takes positive numbers
            [gx * gx, gy * gy, gx * gy + 1.0, 0.0]
        })
        .collect();
    soften(&mut t, w, h, width * 2.0 + 2.0);
    // the direction in which the brightness changes least
    let along: Vec<(f32, f32)> = if flow > 0.0 {
        t.iter()
            .map(|[xx, yy, xy, _]| {
                let (s, c) = (0.5 * (2.0 * (xy - 1.0)).atan2(xx - yy)).sin_cos();
                (-s, c)
            })
            .collect()
    } else {
        Vec::new()
    };
    let sharp = 1.0 + detail * 24.0;
    let e: Vec<[f32; 1]> = a.iter().zip(&b).map(|(a, b)| [(1.0 + sharp) * a[0] - sharp * b[0] + 4.0]).collect();
    let steps = (flow / 1.5).ceil() as i32;
    let limit = black * 0.9 + 0.02;
    let slope = 1.5 + hard * hard * 60.0;
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let mut v = e[i][0];
            if steps > 0 {
                let mut all = 1.0;
                for side in [1.0f32, -1.0] {
                    let (mut u, mut q) = (x as f32, y as f32);
                    let mut last = (0.0f32, 0.0f32);
                    for k in 1..=steps {
                        let j = ((q + 0.5) as i32).clamp(0, h - 1) * w + ((u + 0.5) as i32).clamp(0, w - 1);
                        let (mut dx, mut dy) = along[j as usize];
                        if k == 1 {
                            (dx, dy) = (dx * side, dy * side);
                        } else if dx * last.0 + dy * last.1 < 0.0 {
                            (dx, dy) = (-dx, -dy);
                        }
                        last = (dx, dy);
                        u += dx * 1.5;
                        q += dy * 1.5;
                        let g = 1.0 - k as f32 / (steps + 1) as f32;
                        v += sample(&e, w, h, u, q)[0] * g;
                        all += g;
                    }
                }
                v /= all;
            }
            let v = v - 4.0;
            let v = if v >= limit { 1.0 } else { 1.0 + ((v - limit) * slope).tanh() };
            let base = if keep > 0.0 { blend(paper, over(px[i], paper), keep) } else { paper };
            out.push(blend(ink, base, v.clamp(0.0, 1.0)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
