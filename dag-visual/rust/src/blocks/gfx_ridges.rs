//! Ridge Lines: horizontal lines that rise where the picture is bright, and hide what is behind them.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let count = c.int(0).clamp(2, 400);
    let height = c.float(1);
    let thick = c.float(2).max(0.2) * 0.5;
    let smoothing = c.float(3);
    let own = c.item(4) == 1;
    let dark = c.item(5) == 1;
    let (line, back) = (color(c, 6), color(c, 7));
    let hide = c.item(8) == 0;
    let px = to_floats(src);
    let gap = h as f32 / count as f32;
    let mut z: Vec<[f32; 1]> = px.iter().map(|p| [if dark { 1.0 - tone(*p) } else { (tone(*p) - (1.0 - p[3] / 255.0)).max(0.0) }]).collect();
    soften(&mut z, w, h, smoothing.max(0.0));
    let mut out = vec![back; px.len()];
    let ys = |i: i32, x: i32| {
        let base = (i as f32 + 0.5) * gap;
        base - z[((base as i32).clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0] * height
    };
    for i in 0..count {
        let base = (i as f32 + 0.5) * gap;
        for x in 0..w {
            let y = ys(i, x);
            let slope = (ys(i, x + 1) - ys(i, x - 1)) * 0.5;
            let half = thick * (1.0 + slope * slope).sqrt().min(6.0);
            let ink = if own { px[((base as i32).min(h - 1) * w + x) as usize] } else { line };
            let end = if hide { base.max(y) + gap + thick } else { y + half + 1.0 };
            for j in ((y - half - 1.0).floor() as i32).max(0)..(end as i32 + 1).min(h) {
                let v = j as f32 + 0.5;
                let q = &mut out[(j * w + x) as usize];
                if hide {
                    *q = blend(*q, back, (v - y + 0.5).clamp(0.0, 1.0));
                }
                let on = ((y + half).min(j as f32 + 1.0) - (y - half).max(j as f32)).clamp(0.0, 1.0);
                if on > 0.0 {
                    *q = blend(*q, ink, on);
                }
            }
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
