//! Plant: grows a figure by replacing letters with longer words again and again, and lets a turtle walk the result
//! (Lindenmayer systems). Each length of branch gets its own width and colour.
use super::path_edit::common::*;
use super::tools::{unit, Rng};
use crate::buffer::*;
use crate::ctx::*;

struct Kind {
    start: &'static str,
    rules: &'static [(char, &'static str)],
    angle: f32,
    heading: f32,
    rounds: i32,
}
const KINDS: [Kind; 9] = [
    Kind { start: "X", rules: &[('X', "F[+X][-X]FX"), ('F', "FF")], angle: 25.7, heading: 90.0, rounds: 7 },
    Kind { start: "X", rules: &[('X', "F-[[X]+X]+F[+FX]-X"), ('F', "FF")], angle: 22.5, heading: 78.0, rounds: 6 },
    Kind { start: "F", rules: &[('F', "FF-[-F+F+F]+[+F-F-F]")], angle: 22.5, heading: 90.0, rounds: 5 },
    Kind { start: "F", rules: &[('F', "F[+F]F[-F]F")], angle: 25.7, heading: 90.0, rounds: 6 },
    Kind { start: "F--F--F", rules: &[('F', "F+F--F+F")], angle: 60.0, heading: 0.0, rounds: 6 },
    Kind { start: "FX", rules: &[('X', "X+YF+"), ('Y', "-FX-Y")], angle: 90.0, heading: 0.0, rounds: 15 },
    Kind { start: "A", rules: &[('A', "+BF-AFA-FB+"), ('B', "-AF+BFB+FA-")], angle: 90.0, heading: 0.0, rounds: 8 },
    Kind { start: "F-G-G", rules: &[('F', "F-G+F+G-F"), ('G', "GG")], angle: 120.0, heading: 0.0, rounds: 8 },
    Kind { start: "[N]++[N]++[N]++[N]++[N]", rules: &[('M', "OF++PF----NF[-OF----MF]++"), ('N', "+OF--PF[---MF--NF]+"), ('O', "-MF++NF[+++OF++PF]-"), ('P', "--OF++++MF[+PF++++NF]--NF"), ('F', "")], angle: 36.0, heading: 0.0, rounds: 6 },
];

pub fn eval(c: &Ctx) -> Out {
    let kind = &KINDS[c.item(0).min(KINDS.len() - 1)];
    let rounds = c.int(1).clamp(0, kind.rounds);
    if c.int(1) > kind.rounds {
        c.warn(format!("{} uses {} rounds here, the most for this figure.", c.label, kind.rounds));
    }
    let angle = kind.angle + c.float(2);
    let chance = c.float(3) * 0.01;
    let bend = c.float(4) * 0.02;
    let width = c.float(5).max(0.0) * 0.001;
    let taper = (c.float(6) * 0.01).clamp(0.0, 1.0);
    let mix = |i: usize| {
        let p = c.pixel(i);
        [p.r, p.g, p.b, p.a].map(|v| v as f32 / 255.0)
    };
    let (trunk, tip) = (mix(7), mix(8));
    let mut r = Rng::new(c.int(9));
    let mut word: Vec<u8> = kind.start.bytes().collect();
    for _ in 0..rounds {
        let mut next = Vec::with_capacity(word.len() * 4);
        for &b in &word {
            match kind.rules.iter().find(|q| q.0 as u8 == b) {
                Some(q) => next.extend(q.1.bytes()),
                None => next.push(b),
            }
        }
        if next.len() > 4_000_000 {
            return Err(TOO_LARGE.into());
        }
        word = next;
    }
    // walk it: position, heading, how deep in brackets, and how far along this branch
    let (mut x, mut y, mut a, mut deep) = (0.0f32, 0.0f32, kind.heading, 0usize);
    let mut stack = Vec::new();
    let mut lines: Vec<(usize, Vec<Point>)> = vec![(0, vec![pt(0.0, 0.0)])];
    let mut points = 0;
    for &b in &word {
        match b {
            b'F' | b'G' => {
                let wild = (r.unit() - 0.5) * 2.0 * chance;
                a += wild * angle * 0.35 + bend * (a.to_radians().cos()) * -1.0;
                let long = 1.0 + (unit(r.next()) - 0.5) * chance * 0.8;
                x += a.to_radians().cos() * long;
                y += a.to_radians().sin() * long;
                lines.last_mut().unwrap().1.push(pt(x, y));
                points += 1;
                if points > MAX_SEGMENTS / 2 {
                    return Err(TOO_LARGE.into());
                }
            }
            b'+' => a += angle * (1.0 + (r.unit() - 0.5) * chance),
            b'-' => a -= angle * (1.0 + (r.unit() - 0.5) * chance),
            b'[' => {
                stack.push((x, y, a, deep));
                deep += 1;
                lines.push((deep, vec![pt(x, y)]));
            }
            b']' => {
                if let Some(s) = stack.pop() {
                    (x, y, a, deep) = s;
                    lines.push((deep, vec![pt(x, y)]));
                }
            }
            _ => {}
        }
    }
    lines.retain(|l| l.1.len() > 1);
    let all = || lines.iter().flat_map(|l| &l.1);
    let (x0, x1) = all().fold((f32::MAX, f32::MIN), |m, p| (m.0.min(p.x), m.1.max(p.x)));
    let (y0, y1) = all().fold((f32::MAX, f32::MIN), |m, p| (m.0.min(p.y), m.1.max(p.y)));
    let mut out = Path::default();
    if lines.is_empty() {
        return Ok(out.into());
    }
    // it fills the square and stands on its middle
    let k = 1.9 / (x1 - x0).max(y1 - y0).max(1e-6);
    let place = |p: &Point| pt((p.x - (x0 + x1) * 0.5) * k, (p.y - (y0 + y1) * 0.5) * k);
    let most = lines.iter().map(|l| l.0).max().unwrap_or(0);
    for level in 0..=most {
        let mut g = new_group(&format!("tag{}", (level + 1).min(5)));
        for (_, l) in lines.iter().filter(|l| l.0 == level) {
            // parts of one straight piece become a single line
            let mut last = l[0];
            g.segments.push(Segment::Move { p: place(&last), tags: String::new() });
            for (i, p) in l.iter().enumerate().skip(1) {
                let straight = l.get(i + 1).is_some_and(|q| {
                    let (ax, ay, bx, by) = (p.x - last.x, p.y - last.y, q.x - last.x, q.y - last.y);
                    (ax * by - ay * bx).abs() < 1e-4 * (bx * bx + by * by) && ax * (q.x - p.x) + ay * (q.y - p.y) > 0.0
                });
                if !straight {
                    g.segments.push(Segment::Line { p: place(p), tags: String::new() });
                    last = *p;
                }
            }
        }
        if g.segments.is_empty() {
            continue;
        }
        let t = if most == 0 { 0.0 } else { level as f32 / most as f32 };
        g.fill_defined = true;
        g.filled = false;
        g.stroke_defined = true;
        g.stroke = std::array::from_fn(|i| trunk[i] + (tip[i] - trunk[i]) * t);
        g.stroke_width = width * (1.0 - taper * 0.9 * t.sqrt());
        out.groups.push(g);
    }
    Ok(out.into())
}
