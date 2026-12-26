//! Rough: draws outlines as if by a quick hand: shaky, and more than once.
use super::path_edit::common::*;
use super::tools::{hash, noise, unit};
use crate::buffer::*;
use crate::ctx::*;

/// The outlines of a group as lists of points that lie close together, and whether each is closed.
pub fn lines(g: &Group, step: f32) -> Result<Vec<(Vec<Point>, bool, String)>, String> {
    let mut out: Vec<(Vec<Point>, bool, String)> = Vec::new();
    let mut total = 0usize;
    let mut run = |l: &mut Vec<Point>, to: Point| -> Result<(), String> {
        let from = *l.last().unwrap();
        let n = (((to.x - from.x).hypot(to.y - from.y) / step).ceil()).clamp(1.0, 4000.0) as i32;
        total += n as usize;
        if total > MAX_SEGMENTS {
            return Err(TOO_LARGE.into());
        }
        l.extend((1..=n).map(|i| {
            let t = i as f32 / n as f32;
            pt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)
        }));
        Ok(())
    };
    for s in &g.segments {
        match s {
            Segment::Move { p, tags } => out.push((vec![*p], false, tags.clone())),
            Segment::Line { p, .. } | Segment::Curve { p, .. } | Segment::Arc { p, .. } => match out.last_mut() {
                Some(l) => run(&mut l.0, *p)?,
                None => out.push((vec![*p], false, String::new())),
            },
            Segment::Close => {
                if let Some(l) = out.last_mut() {
                    let first = l.0[0];
                    run(&mut l.0, first)?;
                    l.1 = true;
                    let next = (vec![first], false, l.2.clone());
                    out.push(next);
                }
            }
        }
    }
    out.retain(|l| l.0.len() > 1);
    Ok(out)
}

pub fn eval(c: &Ctx) -> Out {
    let src = flatten(c.paths(1, 1)?[0])?;
    let shake = c.float(0) * 0.0006;
    let long = c.float(1).max(1.0) * 0.002;
    let times = c.int(2).clamp(1, 5);
    let open = c.float(3) * 0.01;
    let seed = c.int(4);
    let mut out = Path::default();
    for (n, g) in src.groups.iter().enumerate() {
        let shapes = lines(g, (long * 0.25).clamp(0.004, 0.05))?;
        for round in 0..times {
            let mut d = empty_copy(g);
            if round > 0 {
                // only the first round is filled
                d.fill_defined = true;
                d.filled = false;
            }
            for (k, (points, closed, tags)) in shapes.iter().enumerate() {
                let s = hash(seed, n as i32 * 64 + k as i32, round) as i32 >> 8;
                let whole: f32 = points.windows(2).map(|q| (q[1].x - q[0].x).hypot(q[1].y - q[0].y)).sum();
                let loops = (whole / long).max(1.0);
                // the whole line is also a little off
                let (ox, oy) = ((unit(hash(s, 1, 1)) - 0.5) * shake * 1.2, (unit(hash(s, 2, 1)) - 0.5) * shake * 1.2);
                let gap = *closed && open > 0.0 && (round > 0 || times == 1 && g.fill_defined && !g.filled);
                let mut at = 0.0f32;
                for (i, p) in points.iter().enumerate() {
                    if i > 0 {
                        at += (p.x - points[i - 1].x).hypot(p.y - points[i - 1].y);
                    }
                    let t = at / whole.max(1e-6);
                    // a closed line has to come back to where it began, unless the hand misses it
                    let off = |m: i32| {
                        let a = (noise(s + m, t * loops, 0.5) - 0.5) + (noise(s + m + 9, t * loops * 3.1, 0.5) - 0.5) * 0.35;
                        if *closed && !gap {
                            let b = (noise(s + m, t * loops - loops, 0.5) - 0.5) + (noise(s + m + 9, (t * loops - loops) * 3.1, 0.5) - 0.5) * 0.35;
                            let e = ((t - 0.85) / 0.15).clamp(0.0, 1.0);
                            a + (b - a) * e
                        } else {
                            a
                        }
                    };
                    let miss = if gap { (t - 0.5) * open * 0.06 } else { 0.0 };
                    let q = pt(p.x + ox + off(3) * shake * 2.0 + miss, p.y + oy + off(5) * shake * 2.0 - miss);
                    d.segments.push(if i == 0 { Segment::Move { p: q, tags: tags.clone() } } else { Segment::Line { p: q, tags: tags.clone() } });
                }
                if *closed && !gap {
                    d.segments.push(Segment::Close);
                }
            }
            out.groups.push(d);
        }
    }
    if out.groups.iter().map(|g| g.segments.len()).sum::<usize>() > MAX_SEGMENTS {
        return Err(TOO_LARGE.into());
    }
    Ok(out.into())
}
