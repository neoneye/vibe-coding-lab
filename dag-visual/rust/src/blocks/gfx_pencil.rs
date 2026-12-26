//! Pencil: outlines and hatching on grained paper.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let line = c.float(0) * 0.01;
    let radius = c.float(1).max(0.5);
    let shade = c.float(2) * 0.01;
    let long = c.float(3).max(2.0);
    let turn = c.float(4);
    let grain = c.float(5) * 0.01;
    let own = c.item(6) == 1;
    let (pen, paper) = (color(c, 7), color(c, 8));
    let seed = c.int(9);
    let px = to_floats(src);
    let l: Vec<[f32; 1]> = px.iter().map(|p| [tone(*p)]).collect();
    let mut near = l.clone();
    soften(&mut near, w, h, radius * 0.35);
    let mut far = l.clone();
    soften(&mut far, w, h, radius * 1.3);
    let mut calm = l;
    soften(&mut calm, w, h, 2.5);
    let mut tint = Vec::new();
    if own {
        tint = px.clone();
        soften(&mut tint, w, h, 3.0);
    }
    // strokes: noise that is long in one direction and as thin as a lead in the other
    let hatch: Vec<(f32, f32)> = [0.0f32, 32.0, -48.0].iter().map(|a| (turn + a).to_radians().sin_cos()).collect();
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let (fx, fy) = (x as f32, y as f32);
            let tooth = noise(seed + 50, fx * 0.9, fy * 0.9) * 0.6 + unit(hash(seed + 51, x, y)) * 0.4;
            let edge = ((far[i][0] - near[i][0]) / far[i][0].max(0.08)).max(0.0);
            let mut ink = smooth(0.03, 0.5, edge * (0.5 + line * 0.7)) * line.min(1.2) * 0.85;
            let mut dark = (1.0 - calm[i][0]).max(0.0);
            if own {
                // a bright but strong colour needs pigment too
                let t = tint[i];
                dark = dark.max(1.0 - (t[0].min(t[1]).min(t[2]) + 255.0 - t[3]) / 255.0 * 1.05);
            }
            for (n, &(s, c)) in hatch.iter().enumerate() {
                // each direction joins in at a darker shade
                let need = [0.06, 0.4, 0.68][n];
                if dark <= need {
                    break;
                }
                let (u, v) = (fx * c + fy * s, fy * c - fx * s);
                let bow = v + (u / long * 0.7).sin() * 1.6;
                let lane = bow * 0.55;
                let a = noise(seed + n as i32, u / long + unit(hash(seed + 7, lane as i32, n as i32)) * 9.0, lane);
                let k = ((dark - need) * 1.5).min(1.0);
                // light pressure where it is bright, and strokes that run into each other where it is dark
                ink += smooth(0.75 - k * 0.7, 1.1 - k * 0.35, a) * shade * (0.2 + k * 0.42);
            }
            // the lead only touches the high spots of the paper
            let rough = tooth * grain;
            let touch = (ink * smooth(rough * 0.9 - 0.35, rough * 0.9 + 0.3, ink + 0.1)).min(1.0);
            let color = if own { over(lit(tint[i], 0.88), paper) } else { pen };
            let sheet = lit(paper, 1.0 - grain * 0.05 * tooth);
            out.push(blend(sheet, over(color, sheet), touch.min(0.94)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
