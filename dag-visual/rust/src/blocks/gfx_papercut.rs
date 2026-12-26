//! Paper Cut: sheets of coloured paper on top of each other, each with a hole cut into it.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let sheets = c.int(0).clamp(2, 16) as usize;
    let smoothing = c.float(1).max(0.0);
    let depth = c.float(2).max(0.0);
    let shade = c.float(3) * 0.01;
    let top_dark = c.item(4) == 1;
    let colors = c.item(5);
    let (first, last) = (color(c, 6), color(c, 7));
    let turn = c.float(8).to_radians();
    let grain = c.float(9) * 0.01;
    let px = to_floats(src);
    let mut z: Vec<[f32; 1]> = px.iter().map(|p| [if top_dark { 1.0 - tone(*p) } else { tone(*p) }]).collect();
    soften(&mut z, w, h, smoothing);
    // thresholds that give every sheet about the same area, half way, so that dull pictures work too
    let mut sorted: Vec<f32> = z.iter().step_by(11).map(|v| v[0]).collect();
    sorted.sort_unstable_by(f32::total_cmp);
    let (lo, hi) = (sorted[sorted.len() / 100], sorted[sorted.len() * 99 / 100]);
    let level = |k: usize| {
        let t = k as f32 / sheets as f32;
        (lo + (hi - lo) * t) * 0.5 + sorted[((sorted.len() - 1) as f32 * t) as usize] * 0.5
    };
    let limits: Vec<f32> = (0..sheets).map(level).collect();
    let sheet_of = |v: f32| limits.iter().rposition(|l| v >= *l).unwrap_or(0);
    let inks: Vec<Rgba> = if colors == 1 {
        let mut sums = vec![[0.0f32; 5]; sheets];
        for (p, v) in px.iter().zip(&z) {
            let q = &mut sums[sheet_of(v[0])];
            (0..4).for_each(|k| q[k] += p[k]);
            q[4] += 1.0;
        }
        sums.iter().map(|q| { let k = 255.0 / q[3].max(1.0); [q[0] * k, q[1] * k, q[2] * k, 255.0] }).collect()
    } else {
        (0..sheets).map(|k| blend(first, last, k as f32 / (sheets - 1) as f32)).collect()
    };
    let edge = |v: f32, x: i32, y: i32, limit: f32| {
        // as wide as one pixel, however steep the picture is there
        let f = |x: i32, y: i32| z[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
        let g = (f(x + 1, y) - f(x - 1, y)).hypot(f(x, y + 1) - f(x, y - 1)) * 0.5;
        ((v - limit) / g.max(1e-5) + 0.5).clamp(0.0, 1.0)
    };
    let (ox, oy) = (turn.sin() * depth * 0.7, -turn.cos() * depth * 0.7);
    let mut out = vec![inks[0]; px.len()];
    for part in (1..sheets).collect::<Vec<_>>().chunks(4) {
        let mut mask: Vec<[f32; 4]> = (0..w * h)
            .map(|i| {
                let v = z[i as usize][0];
                std::array::from_fn(|k| part.get(k).map_or(0.0, |s| edge(v, i % w, i / w, limits[*s])))
            })
            .collect();
        let sharp = mask.clone();
        if shade > 0.0 {
            soften(&mut mask, w, h, depth * 0.8 + 0.6);
        }
        for y in 0..h {
            for x in 0..w {
                let i = (y * w + x) as usize;
                let s = if shade > 0.0 { sample(&mask, w, h, x as f32 + ox, y as f32 + oy) } else { [0.0; 4] };
                for (k, sheet) in part.iter().enumerate() {
                    let on = sharp[i][k];
                    if on < 1.0 && s[k] > 0.0 {
                        let q = &mut out[i];
                        let t = 1.0 - s[k] * shade * 0.85;
                        *q = [q[0] * t, q[1] * t, q[2] * t, q[3]];
                    }
                    if on > 0.0 {
                        out[i] = blend(out[i], inks[*sheet], on);
                    }
                }
            }
        }
    }
    if grain > 0.0 {
        for (i, q) in out.iter_mut().enumerate() {
            let (x, y) = ((i as i32 % w) as f32, (i as i32 / w) as f32);
            let g = noise(3, x * 0.7, y * 0.7) + noise(4, x * 0.23, y * 0.31) - 1.0;
            *q = lit(*q, 1.0 + g * grain * 0.22);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
