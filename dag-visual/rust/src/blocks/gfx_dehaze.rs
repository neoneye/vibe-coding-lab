//! Dehaze: takes away the veil that haze lays over distant things, or lays one over them.
use super::tools::*;
use crate::ctx::*;

/// The smallest (or largest) value within `r` pixels, along the rows and then along the columns.
fn least(v: &[f32], w: usize, h: usize, r: usize) -> Vec<f32> {
    let line = |v: &[f32], w: usize, h: usize| {
        let mut out = vec![0.0f32; v.len()];
        let mut queue: Vec<usize> = Vec::with_capacity(w);
        for y in 0..h {
            let s = &v[y * w..(y + 1) * w];
            queue.clear();
            let mut head = 0;
            for x in 0..w + r {
                if x < w {
                    while queue.len() > head && s[*queue.last().unwrap()] >= s[x] {
                        queue.pop();
                    }
                    queue.push(x);
                }
                if x >= r {
                    while queue[head] + r < x - r {
                        head += 1;
                    }
                    // turned, so that a second call does the columns
                    out[(x - r) * h + y] = s[queue[head]];
                }
            }
        }
        out
    };
    let t = line(v, w, h);
    line(&t, h, w)
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (src.w as usize, src.h as usize);
    let amount = c.float(0) * 0.01;
    let radius = c.float(1).max(1.0);
    let sky = c.float(2) * 0.01;
    let auto = c.item(3) == 0;
    let own = c.pixel(4);
    // in clear air every place has something dark or colourful nearby
    let dark: Vec<f32> = src.px.iter().map(|p| p.r.min(p.g).min(p.b) as f32 / 255.0).collect();
    let dark = least(&dark, w, h, radius as usize);
    let mut air = [own.r, own.g, own.b].map(|v| v as f32 / 255.0);
    if auto {
        // the colour of the haze is that of the places without anything dark
        let mut t = [0u32; 256];
        dark.iter().for_each(|v| t[(v * 255.0) as usize] += 1);
        let (mut cut, mut n) = (255, 0);
        while cut > 0 && n < (dark.len() / 500).max(1) as u32 {
            n += t[cut];
            cut -= 1;
        }
        let (mut sum, mut all) = ([0.0f64; 3], 0.0f64);
        for (p, d) in src.px.iter().zip(&dark) {
            if (d * 255.0) as usize > cut {
                [p.r, p.g, p.b].iter().zip(&mut sum).for_each(|(v, s)| *s += *v as f64);
                all += 255.0;
            }
        }
        if all > 0.0 {
            air = sum.map(|v| (v / all) as f32);
        }
    }
    let top = air[0].max(air[1]).max(air[2]).max(0.05);
    // how thick the haze is, brought back to the outlines of the picture
    let mut m: Vec<[f32; 4]> = src
        .px
        .iter()
        .zip(&dark)
        .map(|(p, d)| {
            let (l, d) = (light(*p), (d / top).min(1.0));
            [l, d, l * l, l * d]
        })
        .collect();
    soften(&mut m, src.w, src.h, radius * 2.5);
    let mut ab: Vec<[f32; 2]> = m
        .iter()
        .map(|q| {
            let a = (q[3] - q[0] * q[1]) / ((q[2] - q[0] * q[0]).max(0.0) + 0.0015);
            // both are kept positive for the blur
            [a + 8.0, q[1] - a * q[0] + 8.0]
        })
        .collect();
    soften(&mut ab, src.w, src.h, radius * 2.5);
    let mut out = src.clone();
    for (p, q) in out.px.iter_mut().zip(&ab) {
        let l = light(*p);
        let thick = ((q[0] - 8.0) * l + q[1] - 8.0).clamp(0.0, 1.0);
        let v = [p.r, p.g, p.b].map(|v| v as f32 / 255.0);
        let v: [f32; 3] = if amount >= 0.0 {
            let t = (1.0 - thick * amount * 0.95).max(0.12 + sky * 0.5);
            std::array::from_fn(|i| (v[i] - air[i]) / t + air[i])
        } else {
            let t = (amount * (0.35 + thick * 2.2)).exp();
            std::array::from_fn(|i| v[i] * t + air[i] * (1.0 - t))
        };
        (p.r, p.g, p.b) = (byte(v[0] * 255.0), byte(v[1] * 255.0), byte(v[2] * 255.0));
    }
    Ok(out.into())
}
