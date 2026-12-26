//! Engraving: shades made of lines that swell in dark places and bend around the shapes, as on banknotes.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let gap = c.float(0).max(2.0);
    let style = c.item(1);
    let turn = c.float(2).to_radians();
    let bend = c.float(3) * 0.01;
    let punch = 1.0 + c.float(4) * 0.02;
    let own = c.item(5) == 1;
    let (ink, paper) = (color(c, 6), color(c, 7));
    let px = to_floats(src);
    let mut fine: Vec<[f32; 1]> = px.iter().map(|p| [tone(*p)]).collect();
    let mut wide = fine.clone();
    soften(&mut fine, w, h, gap * 0.25);
    soften(&mut wide, w, h, gap * 1.6);
    let mut smear = Vec::new();
    if own {
        smear = px.clone();
        soften(&mut smear, w, h, gap * 0.5);
    }
    let (sin, cos) = turn.sin_cos();
    let (cx, cy) = (w as f32 * 0.5, h as f32 * 0.5);
    let mut out = Vec::with_capacity(px.len());
    // how much of this pixel a line covers whose middle lies at a whole number
    let line = |phase: f32, amount: f32| {
        let d = (phase - phase.round()).abs() * gap;
        let half = amount * gap * 0.5;
        if amount >= 0.995 { 1.0 } else { (half - d + 0.5).clamp(0.0, 1.0) * (half * 2.5).min(1.0) }
    };
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let dark = 1.0 - (0.5 + (fine[i][0] - 0.5) * punch).clamp(0.0, 1.0);
            let lift = wide[i][0] * bend * 7.0;
            let (dx, dy) = (x as f32 + 0.5 - cx, y as f32 + 0.5 - cy);
            let (u, v) = (dx * cos + dy * sin, dy * cos - dx * sin);
            let k = match style {
                0 => line(v / gap + lift, dark * 0.95),
                1 => {
                    // a second set of lines joins in where it gets darker
                    let a = line(v / gap + lift, (dark * 1.25).min(0.8));
                    let b = line(u / gap + lift, ((dark - 0.38) * 1.35).clamp(0.0, 0.85));
                    let c = line((u + v) * 0.7071 / gap + lift, ((dark - 0.68) * 1.8).clamp(0.0, 0.9));
                    1.0 - (1.0 - a) * (1.0 - b) * (1.0 - c)
                }
                2 => line(dx.hypot(dy) / gap + lift, dark * 0.95),
                _ => line((v + (u / (gap * 9.0)).sin() * gap * 2.2) / gap + lift, dark * 0.95),
            };
            let pen = if own { lit(over(smear[i], paper), 0.8) } else { ink };
            out.push(blend(paper, over(pen, paper), k));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
