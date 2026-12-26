//! Four Corners: puts a picture onto any flat surface in another one, or takes one off and straightens it.
use super::tools::*;
use crate::ctx::*;

type M = [f64; 9];
/// The map that takes the corners of a unit square to four points, clockwise from the top left.
fn square_to(q: [(f64, f64); 4]) -> M {
    let [(x0, y0), (x1, y1), (x2, y2), (x3, y3)] = q;
    let (dx1, dx2, dx3) = (x1 - x2, x3 - x2, x0 - x1 + x2 - x3);
    let (dy1, dy2, dy3) = (y1 - y2, y3 - y2, y0 - y1 + y2 - y3);
    let d = dx1 * dy2 - dx2 * dy1;
    let d = if d.abs() < 1e-9 { 1e-9 } else { d };
    let (g, h) = ((dx3 * dy2 - dx2 * dy3) / d, (dx1 * dy3 - dx3 * dy1) / d);
    [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1.0]
}
fn invert(m: M) -> M {
    let [a, b, c, d, e, f, g, h, i] = m;
    let t = [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
    let k = a * t[0] + b * t[3] + c * t[6];
    let k = if k.abs() < 1e-12 { 1e-12 } else { k };
    t.map(|v| v / k)
}
fn apply(m: &M, x: f64, y: f64) -> Option<(f64, f64)> {
    let w = m[6] * x + m[7] * y + m[8];
    // behind the eye there is nothing
    if w <= 1e-9 {
        return None;
    }
    Some(((m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w))
}

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let straighten = c.item(8) == 1;
    let grid = c.item(10) == 1;
    let shade = c.float(9) * 0.01;
    let back = list.get(1).filter(|_| !straighten).map(|b| visible(b));
    let (w, h) = back.as_ref().map_or((src.w, src.h), |b| (b.w, b.h));
    let base = back.as_ref().map(|b| to_floats(b));
    // only the broad light and shade; the grain of the wall belongs to the wall
    let mut below: Vec<[f32; 1]> = base.iter().flatten().map(|p| [tone(*p)]).collect();
    if shade > 0.0 && !below.is_empty() {
        soften(&mut below, w, h, w.max(h) as f32 * 0.02);
    }
    let q: [(f64, f64); 4] = std::array::from_fn(|i| (c.float(i * 2) as f64 * 0.01 * w as f64, c.float(i * 2 + 1) as f64 * 0.01 * h as f64));
    let px = to_floats(src);
    let (sw, sh) = (src.w as f64, src.h as f64);
    if straighten {
        // the result is as large as the longer sides of the shape
        let long = |a: (f64, f64), b: (f64, f64)| (a.0 - b.0).hypot(a.1 - b.1);
        let (ow, oh) = (long(q[0], q[1]).max(long(q[3], q[2])).round().clamp(2.0, 4096.0), long(q[0], q[3]).max(long(q[1], q[2])).round().clamp(2.0, 4096.0));
        let m = square_to(q);
        let mut out = Vec::with_capacity((ow * oh) as usize);
        for y in 0..oh as i32 {
            for x in 0..ow as i32 {
                // never smaller than in the photo, so one sample is enough
                let place = apply(&m, (x as f64 + 0.5) / ow, (y as f64 + 0.5) / oh);
                out.push(place.map_or([0.0; 4], |(u, v)| sample(&px, src.w, src.h, u as f32 - 0.5, v as f32 - 0.5)));
            }
        }
        return Ok(to_bitmap(ow as i32, oh as i32, &out).into());
    }
    let m = invert(square_to(q));
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let mut sum = [0.0f32; 4];
            // more samples where the picture gets small
            let here = apply(&m, x as f64 + 0.5, y as f64 + 0.5);
            let step = |b: Option<(f64, f64)>| here.zip(b).map_or(1.0, |(a, b)| ((a.0 - b.0) * sw).hypot((a.1 - b.1) * sh));
            let n = (step(apply(&m, x as f64 + 1.5, y as f64 + 0.5)).max(step(apply(&m, x as f64 + 0.5, y as f64 + 1.5))).ceil() as i32 + 1).clamp(2, 6);
            let deep = |u: f64, k: f64| u > k && u < 1.0 - k;
            // inside and not made smaller: a single sample is sharper
            let n = if n == 2 && here.is_some_and(|(u, v)| deep(u, 1.5 / sw) && deep(v, 1.5 / sh)) { 1 } else { n };
            for i in 0..n * n {
                let (ex, ey) = (((i % n) as f64 + 0.5) / n as f64, ((i / n) as f64 + 0.5) / n as f64);
                if let Some((u, v)) = apply(&m, x as f64 + ex, y as f64 + ey) {
                    if u >= 0.0 && v >= 0.0 && u < 1.0 && v < 1.0 {
                        let mut t = sample(&px, src.w, src.h, (u * sw) as f32 - 0.5, (v * sh) as f32 - 0.5);
                        if grid {
                            let line = |t: f64| (t * 8.0 - (t * 8.0).round()).abs() < 0.03;
                            if line(u) || line(v) {
                                t = blend(t, [255.0, 60.0, 60.0, 255.0], 0.8);
                            }
                        }
                        (0..4).for_each(|k| sum[k] += t[k]);
                    }
                }
            }
            let mut p = sum.map(|v| v / (n * n) as f32);
            if let Some(b) = &base {
                let i = (y * w + x) as usize;
                let b = b[i];
                // the light on the wall falls on the picture too
                p = lit(p, 1.0 + (below[i][0] * 1.7 - 1.0) * shade);
                p = over(p, b);
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
