//! 3D Glasses: makes two views out of a picture and its depth, and prints them on top of each other.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let list = c.bitmaps(1, 2)?;
    let src = &*visible(list[0]);
    let (w, h) = (src.w, src.h);
    let amount = c.float(0) * 0.01 * w as f32 * 0.04;
    let screen = c.float(1) * 0.01;
    let from = c.item(2);
    let soft = c.float(3).max(0.0);
    let glasses = c.item(4);
    let gray = c.float(5) * 0.01;
    let px = to_floats(src);
    // 1 is close by
    let mut z: Vec<[f32; 1]> = (0..w * h)
        .map(|i| {
            let (x, y) = (i % w, i / w);
            [match (from, list.get(1)) {
                (0, Some(m)) => light(m.at((x * m.w / w).min(m.w - 1), (y * m.h / h).min(m.h - 1))),
                (1, _) => (y as f32 + 0.5) / h as f32,
                (2, _) => light(src.px[i as usize]),
                // without a second picture: the ground comes closer towards the lower edge, and bright things stand out
                _ => (y as f32 + 0.5) / h as f32 * 0.7 + light(src.px[i as usize]) * 0.3,
            }]
        })
        .collect();
    soften(&mut z, w, h, soft);
    let view = |side: f32| -> Vec<Rgba> {
        let mut out = Vec::with_capacity(px.len());
        // for each pixel of the view: how close the thing there is, and where in the picture it lies
        let mut line = vec![(-1.0f32, 0.0f32); w as usize];
        for y in 0..h {
            let row = &z[(y * w) as usize..((y + 1) * w) as usize];
            line.iter_mut().enumerate().for_each(|(x, l)| *l = (-1.0, x as f32));
            let to = |i: usize| i as f32 + side * (row[i][0] - screen) * amount;
            // the edges of the picture are stretched where something is missing
            let (first, last) = (to(0), to(w as usize - 1));
            for (x, l) in line.iter_mut().enumerate() {
                if (x as f32) <= first {
                    *l = (0.0, 0.0);
                } else if (x as f32) >= last {
                    *l = (0.0, (w - 1) as f32);
                }
            }
            for i in 1..w as usize {
                let (a, b) = (to(i - 1), to(i));
                let v = row[i][0];
                for x in (a.min(b).ceil().max(0.0) as i32)..=(a.max(b).floor().min((w - 1) as f32) as i32) {
                    let l = &mut line[x as usize];
                    if v >= l.0 {
                        let t = if (b - a).abs() > 1e-6 { (x as f32 - a) / (b - a) } else { 0.0 };
                        *l = (v, (i - 1) as f32 + t.clamp(0.0, 1.0));
                    }
                }
            }
            for l in &line {
                out.push(sample(&px, w, h, l.1, y as f32));
            }
        }
        out
    };
    let (left, right) = (view(0.5), view(-0.5));
    if glasses >= 3 {
        // side by side, for a viewer or for squinting
        let (a, b) = if glasses == 3 { (&left, &right) } else { (&right, &left) };
        if w * 2 > MAX_SIZE {
            return Err("Two views next to each other would be too wide. Make the picture smaller first.".into());
        }
        let mut out = Vec::with_capacity(px.len() * 2);
        for y in 0..h as usize {
            let r = y * w as usize..(y + 1) * w as usize;
            out.extend_from_slice(&a[r.clone()]);
            out.extend_from_slice(&b[r]);
        }
        return Ok(to_bitmap(w * 2, h, &out).into());
    }
    let out: Vec<Rgba> = left
        .iter()
        .zip(&right)
        .map(|(l, r)| {
            let g = |p: &Rgba| p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114;
            let (gl, gr) = (g(l), g(r));
            let m = |p: &Rgba, g: f32, k: usize| p[k] + (g - p[k]) * gray;
            // pure red on one side only is tiring, so it is lowered with the gray setting
            match glasses {
                0 => [m(l, gl, 0), m(r, gr, 1), m(r, gr, 2), l[3].max(r[3])],
                1 => [m(r, gr, 0), m(l, gl, 1), m(r, gr, 2), l[3].max(r[3])],
                _ => [m(l, gl, 0), m(l, gl, 1), m(r, gr, 2), l[3].max(r[3])],
            }
        })
        .collect();
    Ok(to_bitmap(w, h, &out).into())
}
