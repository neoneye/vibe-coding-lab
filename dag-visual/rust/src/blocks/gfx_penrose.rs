//! Penrose Tiles: two rhombs that cover the plane without ever repeating.
use super::tools::*;
use crate::ctx::*;
use crate::raster::*;

type P = (f64, f64);
fn toward(a: P, b: P) -> P {
    const K: f64 = 0.618_033_988_749_894_9;
    (a.0 + (b.0 - a.0) * K, a.1 + (b.1 - a.1) * K)
}

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let want = c.float(2).max(6.0) as f64;
    let paint = c.item(3);
    let (one, two, line) = (c.color(4), c.color(5), c.color(6));
    let width = c.float(7) as f64;
    let vary = c.float(8) * 0.01;
    let turn = (c.float(9) as f64).to_radians();
    let (ox, oy) = (w as f64 * (0.5 - c.float(10) as f64 * 0.02), h as f64 * (0.5 - c.float(11) as f64 * 0.02));
    let seed = c.int(12);
    // ten large triangles around the middle are divided until the tiles are small enough
    let far = [(0.0, 0.0), (w as f64, 0.0), (0.0, h as f64), (w as f64, h as f64)].iter().map(|p| (p.0 - ox).hypot(p.1 - oy)).fold(1.0, f64::max) * 1.12;
    let phi = 1.618_033_988_749_895f64;
    let rounds = ((far / want).ln() / phi.ln()).ceil().max(0.0) as i32;
    let r = want * phi.powi(rounds);
    let mut list: Vec<(bool, P, P, P)> = (0..10)
        .map(|i| {
            let at = |k: i32| { let a = k as f64 * std::f64::consts::PI / 10.0 + turn; (ox + r * a.cos(), oy + r * a.sin()) };
            let (b, c) = (at(2 * i - 1), at(2 * i + 1));
            if i % 2 == 0 { (false, (ox, oy), c, b) } else { (false, (ox, oy), b, c) }
        })
        .collect();
    let seen = |a: P, b: P, c: P| {
        let (x0, x1) = (a.0.min(b.0).min(c.0), a.0.max(b.0).max(c.0));
        let (y0, y1) = (a.1.min(b.1).min(c.1), a.1.max(b.1).max(c.1));
        let m = want;
        x1 > -m && y1 > -m && x0 < w as f64 + m && y0 < h as f64 + m
    };
    for _ in 0..rounds {
        let mut next = Vec::with_capacity(list.len() * 3);
        for (thick, a, b, c) in list {
            let mut add = |t: bool, a: P, b: P, c: P| if seen(a, b, c) { next.push((t, a, b, c)) };
            if !thick {
                let p = toward(b, a);
                let p = (a.0 + b.0 - p.0, a.1 + b.1 - p.1);
                add(false, c, p, b);
                add(true, p, c, a);
            } else {
                let (q, r) = (toward(b, a), toward(b, c));
                add(true, r, c, a);
                add(true, q, r, b);
                add(false, r, q, a);
            }
        }
        list = next;
    }
    let mut bm = crate::buffer::Bitmap::filled(w, h, unpremultiply(one.map(|v| v * 255.0)));
    let mut canvas = Canvas::y_down(&mut bm);
    let p = |q: P| pt(q.0, q.1);
    for (thick, a, b, c) in &list {
        // half of a rhomb; the other half lies behind the line from B to C
        let mid = ((b.0 + c.0) * 0.5, (b.1 + c.1) * 0.5);
        let mut ink = match paint {
            0 => if *thick { one } else { two },
            _ => {
                // one shade for each of the five directions, which looks like steps
                let a = ((c.1 - b.1).atan2(c.0 - b.0) - turn) / std::f64::consts::PI * 5.0;
                let k = (a.round() as i32).rem_euclid(5) as f32 / 4.0;
                std::array::from_fn(|i| one[i] + (two[i] - one[i]) * k)
            }
        };
        if vary > 0.0 {
            let k = 1.0 + (unit(hash(seed, (mid.0 * 2.0).round() as i32, (mid.1 * 2.0).round() as i32)) - 0.5) * vary;
            (0..3).for_each(|i| ink[i] = (ink[i] * k).min(1.0));
        }
        let mut o = Outline::new();
        o.move_to(p(*a));
        o.line_to(p(*b));
        o.line_to(p(*c));
        o.close();
        canvas.fill(&o, Rule::NonZero, ink);
        // closes the hair line between two neighbours
        canvas.stroke(&o, &Pen::round(0.9), ink);
    }
    if width > 0.0 {
        let mut o = Outline::new();
        for (_, a, b, c) in &list {
            o.move_to(p(*c));
            o.line_to(p(*a));
            o.line_to(p(*b));
        }
        canvas.stroke(&o, &Pen::round(width), line);
    }
    Ok(bm.into())
}
