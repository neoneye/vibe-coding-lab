//! Guilloche: nets of fine curved lines, as on banknotes and certificates.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let band = c.item(0) == 1;
    let count = c.int(1).clamp(1, 200);
    let petals = c.int(2).clamp(1, 60) as f64;
    let (inner, outer) = (c.float(3) as f64 * 0.01, c.float(4) as f64 * 0.01);
    let wave = c.float(5) as f64 * 0.01;
    let twist = c.float(6) as f64 * 0.01;
    let fine = c.int(7).clamp(0, 200) as f64;
    let small = c.float(8) as f64 * 0.01;
    let tag = tag_name(c.item(9)).unwrap_or_else(|| "notag".into());
    let tau = std::f64::consts::TAU;
    let steps = ((petals * 26.0).max(fine * 14.0) as i32).clamp(160, 3000);
    if count as usize * steps as usize > MAX_SEGMENTS {
        return Err(TOO_LARGE.into());
    }
    let mut g = new_group(&tag);
    for n in 0..count {
        let k = if count > 1 { n as f64 / count as f64 } else { 0.0 };
        // every line is the one before, moved on by a small part of a wave
        let phase = k * tau * (1.0 + twist * 3.0);
        let line = |t: f64| -> (f64, f64) {
            let a = t * tau;
            let v = (a * petals + phase).sin() * wave + (a * fine - phase * 2.0).sin() * small * 0.3;
            let spread = (k - 0.5) * (1.0 - wave.min(1.0)) * 1.0;
            let across = (0.5 + (v * 0.5 + spread)).clamp(-0.5, 1.5);
            (a, across)
        };
        let at = |i: i32| {
            let t = i as f64 / steps as f64;
            if band {
                let (_, v) = line(t);
                let high = (outer - inner).abs() * 0.5;
                pt(((t * 2.0 - 1.0) * 0.98) as f32, ((v - 0.5) * 2.0 * high) as f32)
            } else {
                let (a, v) = line(t);
                let r = (inner + (outer - inner) * v) * 0.95;
                pt((r * a.cos()) as f32, (r * a.sin()) as f32)
            }
        };
        g.segments.push(Segment::Move { p: at(0), tags: String::new() });
        for i in 0..steps {
            let (p0, p1, p2, p3) = (at(i - 1), at(i), at(i + 1), at(i + 2));
            g.segments.push(Segment::Curve {
                p: p2,
                c1: pt(p1.x + (p2.x - p0.x) / 6.0, p1.y + (p2.y - p0.y) / 6.0),
                c2: pt(p2.x - (p3.x - p1.x) / 6.0, p2.y - (p3.y - p1.y) / 6.0),
                tags: String::new(),
            });
        }
        if !band {
            g.segments.push(Segment::Close);
        }
    }
    Ok(Path { groups: vec![g] }.into())
}
