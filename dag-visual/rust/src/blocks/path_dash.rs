//! Dash: breaks outlines into dashes or dots.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = flatten(c.paths(1, 1)?[0])?;
    let dash = c.float(0).max(0.5) * 0.002;
    let gap = c.float(1).max(0.0) * 0.002;
    let shift = c.float(2) * 0.01;
    let fit = c.item(3) == 0;
    let mut out = Path::default();
    let mut total = 0;
    for g in &src.groups {
        let mut d = empty_copy(g);
        // a dash has no inside
        d.fill_defined = true;
        d.filled = false;
        d.show_stroke = true;
        // the outline as separate lines of points
        let mut lines: Vec<(Vec<Point>, String)> = Vec::new();
        for s in &g.segments {
            match s {
                Segment::Move { p, tags } => lines.push((vec![*p], tags.clone())),
                Segment::Line { p, .. } | Segment::Curve { p, .. } | Segment::Arc { p, .. } => match lines.last_mut() {
                    Some(l) => l.0.push(*p),
                    None => lines.push((vec![*p], String::new())),
                },
                Segment::Close => {
                    if let Some(l) = lines.last_mut() {
                        let first = l.0[0];
                        l.0.push(first);
                        let next = (vec![first], l.1.clone());
                        lines.push(next);
                    }
                }
            }
        }
        for (points, tags) in &lines {
            let whole: f32 = points.windows(2).map(|q| (q[1].x - q[0].x).hypot(q[1].y - q[0].y)).sum();
            if whole <= 1e-6 {
                continue;
            }
            let mut step = dash + gap;
            if gap <= 0.0 {
                step = whole * 2.0;
            }
            // a whole number of dashes, so that the last one meets the first
            let k = if fit && gap > 0.0 { whole / step / (whole / step).round().max(1.0) } else { 1.0 };
            let (step, long) = (step * k, if gap <= 0.0 { step } else { dash * k });
            if total as f32 + whole / step * 2.0 > MAX_SEGMENTS as f32 {
                return Err(TOO_LARGE.into());
            }
            let mut at = (shift * step).rem_euclid(step);
            let mut down = at < long;
            if down {
                d.segments.push(Segment::Move { p: points[0], tags: tags.clone() });
            }
            for q in points.windows(2) {
                let l = (q[1].x - q[0].x).hypot(q[1].y - q[0].y);
                let mut done = 0.0f32;
                loop {
                    let left = if down { long - at } else { step - at };
                    if done + left > l {
                        at += l - done;
                        if down {
                            d.segments.push(Segment::Line { p: q[1], tags: tags.clone() });
                        }
                        break;
                    }
                    done += left.max(1e-6);
                    let t = (done / l).min(1.0);
                    let p = pt(q[0].x + (q[1].x - q[0].x) * t, q[0].y + (q[1].y - q[0].y) * t);
                    if down {
                        d.segments.push(Segment::Line { p, tags: tags.clone() });
                        at = long;
                    } else {
                        d.segments.push(Segment::Move { p, tags: tags.clone() });
                        at = 0.0;
                    }
                    down = !down;
                }
            }
        }
        total += d.segments.len();
        if total > MAX_SEGMENTS {
            return Err(TOO_LARGE.into());
        }
        out.groups.push(d);
    }
    Ok(out.into())
}
