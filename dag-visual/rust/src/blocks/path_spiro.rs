//! Spirograph: the line a pen draws in a wheel that rolls inside or around a ring.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;

fn common_part(a: i32, b: i32) -> i32 {
    if b == 0 { a } else { common_part(b, a % b) }
}

pub fn eval(c: &Ctx) -> Out {
    let ring = c.int(0).clamp(3, 400);
    let wheel = c.int(1).clamp(1, 400);
    let pen = c.float(2) * 0.01;
    let outside = c.item(3) == 1;
    let size = c.float(4) * 0.01;
    let turn = c.float(5).to_radians();
    let tag = tag_name(c.item(6)).unwrap_or_else(|| "notag".into());
    // the pen is back where it began after this many times around the ring
    let rounds = wheel / common_part(ring, wheel);
    let (big, small) = (ring as f64, wheel as f64);
    let middle = if outside { big + small } else { big - small };
    let arm = small * pen as f64;
    let most = (middle.abs() + arm.abs()).max(1e-6);
    let scale = 0.95 * size as f64 / most;
    let steps = ((rounds as f64 * (24.0 + 14.0 * big / small)) as i32).clamp(24, 60_000);
    let at = |i: i32| {
        let a = i as f64 / steps as f64 * rounds as f64 * std::f64::consts::TAU;
        let b = if outside { a * middle / small } else { -a * middle / small };
        let (x, y) = (middle * a.cos() + arm * b.cos() * if outside { -1.0 } else { 1.0 }, middle * a.sin() + arm * b.sin() * if outside { -1.0 } else { 1.0 });
        let (s, k) = (turn as f64).sin_cos();
        pt(((x * k - y * s) * scale) as f32, ((x * s + y * k) * scale) as f32)
    };
    let mut g = new_group(&tag);
    // curves through the points, so that few of them are enough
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
    g.segments.push(Segment::Close);
    Ok(Path { groups: vec![g] }.into())
}
