//! Trace: turns the bright or the opaque parts of a picture into vector shapes.
use super::path_edit::common::*;
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

/// Drops points that lie closer to the line between their neighbours than `slack` (Ramer, Douglas and Peucker).
fn thin(points: &[(f32, f32)], slack: f32, keep: &mut Vec<(f32, f32)>) {
    let mut stay = vec![false; points.len()];
    let mut stack = vec![(0, points.len() - 1)];
    (stay[0], stay[points.len() - 1]) = (true, true);
    while let Some((a, b)) = stack.pop() {
        if b <= a + 1 {
            continue;
        }
        let (p, q) = (points[a], points[b]);
        let (dx, dy) = (q.0 - p.0, q.1 - p.1);
        let l = dx.hypot(dy);
        let far = |i: usize| {
            let (ex, ey) = (points[i].0 - p.0, points[i].1 - p.1);
            if l < 1e-6 { ex.hypot(ey) } else { (ex * dy - ey * dx).abs() / l }
        };
        let (i, d) = (a + 1..b).map(|i| (i, far(i))).fold((a, 0.0), |m, v| if v.1 > m.1 { v } else { m });
        if d > slack {
            stay[i] = true;
            stack.push((a, i));
            stack.push((i, b));
        }
    }
    keep.extend(points.iter().zip(&stay).filter(|(_, s)| **s).map(|(p, _)| *p));
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let mode = c.item(0);
    let limit = c.float(1) * 0.01;
    let blur = c.float(2).max(0.0);
    let slack = c.float(3).max(0.0);
    let round = (c.float(4) * 0.01).clamp(0.0, 1.0);
    let least = c.float(5).max(0.0);
    let tag = tag_name(c.item(6)).unwrap_or_else(|| "notag".into());
    let mut v: Vec<[f32; 1]> = src
        .px
        .iter()
        .map(|p| {
            [match mode {
                0 => light(*p) * p.a as f32 / 255.0,
                1 => 1.0 - light(*p) * p.a as f32 / 255.0 - (1.0 - p.a as f32 / 255.0),
                _ => p.a as f32 / 255.0,
            }]
        })
        .collect();
    soften(&mut v, w, h, blur);
    // a frame of empty pixels closes every shape
    let get = |x: i32, y: i32| if x < 0 || y < 0 || x >= w || y >= h { -limit.max(0.01) } else { v[(y * w + x) as usize][0] - limit };
    // crossings on the lines between pixel centres: one number for each such line
    let row = (w + 1) as usize;
    let cell = |x: i32, y: i32| (y + 1) as usize * row + (x + 1) as usize;
    // each square of four pixels leads the outline from one of its sides to another, with the shape on the left
    let mut to = vec![[u8::MAX; 4]; row * (h + 1) as usize];
    for y in -1..h {
        for x in -1..w {
            let (a, b, d, e) = (get(x, y) > 0.0, get(x + 1, y) > 0.0, get(x, y + 1) > 0.0, get(x + 1, y + 1) > 0.0);
            // sides: 0 top, 1 right, 2 bottom, 3 left. The outline enters by one and leaves by the other.
            let t = &mut to[cell(x, y)];
            let mut go = |from: usize, side: u8| t[from] = side;
            match (a, b, e, d) {
                (false, false, false, false) | (true, true, true, true) => {}
                (true, false, false, false) => go(3, 0),
                (false, true, false, false) => go(0, 1),
                (false, false, true, false) => go(1, 2),
                (false, false, false, true) => go(2, 3),
                (true, true, false, false) => go(3, 1),
                (false, true, true, false) => go(0, 2),
                (false, false, true, true) => go(1, 3),
                (true, false, false, true) => go(2, 0),
                (true, true, true, false) => go(3, 2),
                (false, true, true, true) => go(0, 3),
                (true, false, true, true) => go(1, 0),
                (true, true, false, true) => go(2, 1),
                (true, false, true, false) => {
                    go(3, 0);
                    go(1, 2);
                }
                (false, true, false, true) => {
                    go(0, 1);
                    go(2, 3);
                }
            }
        }
    }
    let mut g = new_group(&tag);
    let half = (if c.item(7) == 0 { w.max(h) } else { w.min(h) }) as f32 * 0.5;
    let place = |p: (f32, f32)| pt((p.0 + 0.5 - w as f32 * 0.5) / half, (h as f32 * 0.5 - p.1 - 0.5) / half);
    let mut line = Vec::new();
    let mut few = Vec::new();
    for sy in -1..h {
        for sx in -1..w {
            for start in 0..4 {
                if to[cell(sx, sy)][start] == u8::MAX {
                    continue;
                }
                line.clear();
                let (mut x, mut y, mut from) = (sx, sy, start);
                loop {
                    let t = &mut to[cell(x, y)][from];
                    let side = *t;
                    if side == u8::MAX {
                        break;
                    }
                    *t = u8::MAX;
                    let cut = |a: f32, b: f32| (a / (a - b)).clamp(0.0, 1.0);
                    let (fx, fy) = (x as f32, y as f32);
                    // where it leaves, and by which side it enters the next square
                    let (p, next) = match side {
                        0 => ((fx + cut(get(x, y), get(x + 1, y)), fy), (x, y - 1, 2)),
                        1 => ((fx + 1.0, fy + cut(get(x + 1, y), get(x + 1, y + 1))), (x + 1, y, 3)),
                        2 => ((fx + cut(get(x, y + 1), get(x + 1, y + 1)), fy + 1.0), (x, y + 1, 0)),
                        _ => ((fx, fy + cut(get(x, y), get(x, y + 1))), (x - 1, y, 1)),
                    };
                    line.push(p);
                    (x, y, from) = next;
                    if x < -1 || y < -1 || x >= w || y >= h {
                        break;
                    }
                }
                if line.len() < 3 {
                    continue;
                }
                let area: f32 = (0..line.len()).map(|i| { let (a, b) = (line[i], line[(i + 1) % line.len()]); a.0 * b.1 - b.0 * a.1 }).sum::<f32>() * 0.5;
                if area.abs() < least {
                    continue;
                }
                // open the ring at its two most distant points, or a straight side could vanish
                let far = (0..line.len()).max_by(|&a, &b| {
                    let d = |i: usize| (line[i].0 - line[0].0).powi(2) + (line[i].1 - line[0].1).powi(2);
                    d(a).total_cmp(&d(b))
                }).unwrap();
                few.clear();
                line.push(line[0]);
                thin(&line[..=far], slack, &mut few);
                few.pop();
                thin(&line[far..], slack, &mut few);
                few.pop();
                let n = few.len();
                if n < 3 {
                    continue;
                }
                g.segments.push(Segment::Move { p: place(few[0]), tags: String::new() });
                // a corner stays a corner, and a gentle bend becomes a curve
                let slope = |i: usize| {
                    let (a, b, d) = (few[(i + n - 1) % n], few[i], few[(i + 1) % n]);
                    let (u, v) = ((b.0 - a.0, b.1 - a.1), (d.0 - b.0, d.1 - b.1));
                    let (lu, lv) = (u.0.hypot(u.1).max(1e-6), v.0.hypot(v.1).max(1e-6));
                    let (tx, ty) = (u.0 / lu + v.0 / lv, u.1 / lu + v.1 / lv);
                    let along = (u.0 * v.0 + u.1 * v.1) / (lu * lv);
                    let l = tx.hypot(ty).max(1e-6);
                    (along > 1.0 - round * 1.2).then_some((tx / l, ty / l))
                };
                for i in 0..n {
                    let (a, b) = (few[i], few[(i + 1) % n]);
                    let long = |i: usize| { let (a, b) = (few[i % n], few[(i + 1) % n]); (b.0 - a.0).hypot(b.1 - a.1) };
                    // a long side next to a short one stays straight, except near its end
                    let l = long(i) / 3.0;
                    let (la, lb) = (l.min(long(i + n - 1) * 0.8), l.min(long(i + 1) * 0.8));
                    let (sa, sb) = (slope(i), slope((i + 1) % n));
                    if sa.is_none() && sb.is_none() {
                        g.segments.push(Segment::Line { p: place(b), tags: String::new() });
                        continue;
                    }
                    let straight = ((b.0 - a.0) / 3.0, (b.1 - a.1) / 3.0);
                    let c1 = sa.map_or((a.0 + straight.0, a.1 + straight.1), |t| (a.0 + t.0 * la, a.1 + t.1 * la));
                    let c2 = sb.map_or((b.0 - straight.0, b.1 - straight.1), |t| (b.0 - t.0 * lb, b.1 - t.1 * lb));
                    g.segments.push(Segment::Curve { p: place(b), c1: place(c1), c2: place(c2), tags: String::new() });
                }
                g.segments.push(Segment::Close);
                if g.segments.len() > MAX_SEGMENTS {
                    return Err(TOO_LARGE.into());
                }
            }
        }
    }
    Ok(Path { groups: vec![g] }.into())
}
