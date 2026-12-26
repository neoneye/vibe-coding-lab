//! Stripe: parallel coloured bars, with widths given as a list of numbers.
use super::path_edit::common::*;
use super::path_transform::zoom_factor;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

/// A whole number written in full: decimal, 0x hexadecimal or 0 octal. None otherwise.
fn whole_number(s: &str) -> Option<i32> {
    let t = s.trim_start_matches([' ', '\t', '\n', '\x0b', '\x0c', '\r']);
    let (negative, t) = match t.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, t.strip_prefix('+').unwrap_or(t)),
    };
    let (radix, digits) = if let Some(hex) = t.strip_prefix("0x").or_else(|| t.strip_prefix("0X")) {
        (16, hex)
    } else if t.len() > 1 && t.starts_with('0') {
        (8, &t[1..])
    } else {
        (10, t)
    };
    if digits.is_empty() || !digits.chars().all(|d| d.is_digit(radix)) {
        return None;
    }
    let v = i32::from_str_radix(digits, radix).ok()?;
    Some(if negative { -v } else { v })
}

/// Two to eight bar widths, each 1..100.
fn widths(text: &str) -> Vec<i32> {
    let mut out: Vec<i32> = text
        .trim_matches([' ', '\n', '\t', '\r'])
        .split(' ')
        .take(8)
        .map(|part| {
            let n = if part.len() <= 3 { whole_number(part) } else { None };
            n.filter(|n| (1..=100).contains(n)).unwrap_or(1)
        })
        .collect();
    while out.len() < 2 {
        out.push(50);
    }
    out
}

pub fn eval(c: &Ctx) -> Out {
    let mut pattern = widths(c.string(0));
    let repeat = clampi(c.int(1), 1, 1000);
    let length = c.float(2).max(1.0);
    let rad = deg2rad(180.0 + c.float(4));
    let scale_y = (0.001 * zoom_factor(c.float(3)) as f64) as f32;

    let mut colors: Vec<[f32; 4]> = (5..13)
        .map(|i| {
            let p = c.pixel(i);
            [p.r, p.g, p.b, p.a].map(|v| v as f32 / 255.0)
        })
        .collect();

    // ping pong: walk back through the inner bars, with their colours
    if c.item(13) == 1 {
        let n = pattern.len();
        colors.truncate(n);
        for i in (1..n - 1).rev() {
            pattern.push(pattern[i]);
            colors.push(colors[i]);
        }
    }

    let total = pattern.iter().sum::<i32>() as f32 * repeat as f32;
    let x0 = remap(length, 0.0, 100.0, 0.01, -4.0);
    let x1 = remap(length, 0.0, 100.0, 0.01, 4.0);
    let (sin, cos) = rad.sin_cos();

    let mut path = Path::default();
    let mut y = (-total as f64 * 0.5) as i32;
    for _ in 0..repeat {
        for (i, &width) in pattern.iter().enumerate() {
            // neighbouring bars overlap by one unit on each side
            let y0 = y.saturating_sub(1) as f32 * scale_y;
            y = y.saturating_add(width);
            let y1 = y.saturating_add(1) as f32 * scale_y;
            let turn = |x: f32, y: f32| pt(x * cos - y * sin, x * sin + y * cos);

            let mut g = new_group(&format!("tag{}", i + 1));
            g.segments.push(Segment::Move { p: turn(x0, y0), tags: String::new() });
            for p in [turn(x1, y0), turn(x1, y1), turn(x0, y1)] {
                g.segments.push(Segment::Line { p, tags: String::new() });
            }
            g.segments.push(Segment::Close);
            g.fill_defined = true;
            g.fill = colors[i];
            g.stroke_defined = true;
            g.show_stroke = false;
            g.stroke_width = 0.0;
            path.groups.push(g);
        }
    }
    Ok(path.into())
}
