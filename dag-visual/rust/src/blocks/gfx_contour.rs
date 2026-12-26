//! Contour Lines: lines of equal height, as on a map.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let count = c.int(0).clamp(1, 200) as f32;
    let width = c.float(1).max(0.1);
    let every = c.int(2).clamp(0, 20);
    let smoothing = c.float(3).max(0.0);
    let shift = c.float(4) * 0.01;
    let areas = c.item(5);
    let line = color(c, 6);
    let (low, high) = (color(c, 7), color(c, 8));
    let shade = c.float(9) * 0.01;
    let px = to_floats(src);
    let mut z: Vec<[f32; 1]> = px.iter().map(|p| [tone(*p) * count]).collect();
    // even a little smoothing hides the steps of a picture with 256 shades
    soften(&mut z, w, h, smoothing + 1.0);
    let light = if shade > 0.0 {
        let k = w.max(h) as f32 * 0.12 / count;
        relief(&z.iter().map(|v| v[0] * k).collect::<Vec<_>>(), w, h, 315.0, false)
    } else {
        Vec::new()
    };
    let at = |x: i32, y: i32| z[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let v = z[i][0] + shift;
            let g = (at(x + 1, y) - at(x - 1, y)).hypot(at(x, y + 1) - at(x, y - 1)) * 0.5;
            let mut p = match areas {
                0 => blend(low, high, (z[i][0] / count).clamp(0.0, 1.0)),
                1 => blend(low, high, (v.floor() / (count - 1.0).max(1.0)).clamp(0.0, 1.0)),
                2 => px[i],
                _ => [0.0; 4],
            };
            if shade > 0.0 && areas != 3 {
                p = lit(p, 1.0 + (light[i] - 1.0) * shade * 1.6);
            }
            let n = v.round();
            // the distance to the line in pixels; on flat ground there is none
            let d = (v - n).abs() / g.max(1e-4);
            let thick = if every > 0 && (n as i32).rem_euclid(every) == 0 { width * 2.0 } else { width };
            let on = (thick * 0.5 - d + 0.5).clamp(0.0, 1.0) * thick.min(1.0) * smooth(0.0006, 0.003, g);
            out.push(over(line.map(|v| v * on), p));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
