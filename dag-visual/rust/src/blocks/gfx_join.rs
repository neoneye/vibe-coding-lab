//! Join: lays several pictures out next to each other along a line at any angle.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

struct Placed {
    w: f32,
    h: f32,
    /// Size of the upright box around this picture, spacing included, once turned.
    bound_w: f32,
    bound_h: f32,
    x: i64,
    y: i64,
}

pub fn eval(c: &Ctx) -> Out {
    if c.inputs.is_empty() {
        return Err(format!("{} needs at least 1 bitmap input.", c.label));
    }
    let inputs = c.bitmaps(1, c.inputs.len())?;
    let radians = deg2rad(c.float(0));
    let align = clampf(remap(c.float(1), -100.0, 100.0, 0.0, 1.0), 0.0, 1.0);
    let spacing = c.int(2) as f32;
    let padding = c.int(3) as i64;

    let (boxes, width, height) = layout(&inputs, radians, align, spacing, padding);
    let w = width.clamp(1, MAX_SIZE as i64) as i32;
    let h = height.clamp(1, MAX_SIZE as i64) as i32;

    let mut out = Bitmap::filled(w, h, c.pixel(4));
    for (src, place) in inputs.iter().zip(&boxes) {
        let (x, y) = (place.x, place.y);
        // A picture that doesn't fit entirely is left out.
        if x >= 0 && y >= 0 && x.saturating_add(src.w as i64) <= w as i64 && y.saturating_add(src.h as i64) <= h as i64 {
            let (x, y) = (x as usize, y as i32);
            for sy in 0..src.h {
                out.row_mut(y + sy)[x..x + src.w as usize].copy_from_slice(src.row(sy));
            }
        }
    }
    Ok(out.into())
}

/// Where each picture goes, and the size of the canvas that holds them all.
fn layout(inputs: &[&Bitmap], radians: f32, align: f32, spacing: f32, padding: i64) -> (Vec<Placed>, i64, i64) {
    let mut boxes: Vec<Placed> = inputs
        .iter()
        .map(|b| {
            let (w, h) = (b.w as f32, b.h as f32);
            let (bound_w, bound_h) = bounding_box_of_rotated_box(w + spacing, h + spacing, radians);
            Placed { w, h, bound_w, bound_h, x: 0, y: 0 }
        })
        .collect();

    let mut total_w = 0.0f32;
    let mut total_h = 0.0f32;
    for b in &boxes {
        total_w += b.bound_w;
        total_h = total_h.max(b.bound_h);
    }
    let (canvas_w, canvas_h) = bounding_box_of_rotated_box(total_w, total_h, -radians);

    // Place the boxes along a horizontal line, closing gaps, then turn the whole line.
    let mut last_end = 0.0f32;
    let mut previous: Option<Rect> = None;
    for b in boxes.iter_mut() {
        let mut end = last_end + b.bound_w;
        let x = last_end + b.bound_w * 0.5;
        let y = (total_h - b.bound_h) * align + b.bound_h * 0.5;
        let mut rect = Rect { cx: x, cy: y, w: b.w + spacing, h: b.h + spacing };
        if let Some(prev) = &previous {
            if let Some(gap) = removable_gap(prev, &rect, -radians) {
                rect.cx -= gap;
                end = rect.cx + b.bound_w / 2.0;
            }
        }
        let (rx, ry) = rotate_point(rect.cx - total_w / 2.0, rect.cy - total_h / 2.0, radians);
        b.x = (rx + canvas_w / 2.0 - b.w / 2.0).floor() as i64;
        b.y = (ry + canvas_h / 2.0 - b.h / 2.0).floor() as i64;
        last_end = end;
        previous = Some(rect);
    }

    let (mut x0, mut y0, mut x1, mut y1) = (i64::MAX, i64::MAX, i64::MIN, i64::MIN);
    for b in &boxes {
        x0 = x0.min(b.x);
        y0 = y0.min(b.y);
        x1 = x1.max(b.x.saturating_add(b.w as i64 - 1));
        y1 = y1.max(b.y.saturating_add(b.h as i64 - 1));
    }
    for b in boxes.iter_mut() {
        b.x = b.x.saturating_sub(x0).saturating_add(padding);
        b.y = b.y.saturating_sub(y0).saturating_add(padding);
    }
    let size = |lo: i64, hi: i64| hi.saturating_sub(lo).saturating_add(1 + padding * 2);
    let (w, h) = (size(x0, x1), size(y0, y1));
    (boxes, w, h)
}

struct Rect {
    cx: f32,
    cy: f32,
    w: f32,
    h: f32,
}

/// A line a*x + b*y + c = 0.
#[derive(Clone, Copy)]
struct Line {
    a: f32,
    b: f32,
    c: f32,
}

impl Line {
    fn through(p: (f32, f32), q: (f32, f32)) -> Line {
        let (vx, vy) = (q.0 - p.0, q.1 - p.1);
        let (a, b) = (vy, -vx);
        Line { a, b, c: -(a * q.0 + b * q.1) }
    }
    fn distance(&self, x: f32, y: f32) -> f32 {
        let length = (self.a * self.a + self.b * self.b).sqrt();
        if length < 0.00001 {
            return f32::NAN;
        }
        (self.a * x + self.b * y + self.c).abs() / length
    }
    /// Where the line crosses the x axis, or 0 when it never does.
    fn crossing(&self) -> f32 {
        let x = -(self.c / self.a);
        if x.is_finite() { x } else { 0.0 }
    }
    fn crosses_x_axis(&self) -> bool {
        (self.a * 100.0 + self.b * 0.0).abs() > 0.1
    }
}

/// The left, right, top and bottom edges of a turned rectangle.
fn edges(r: &Rect, radians: f32) -> [Line; 4] {
    let (w, h) = (r.w / 2.0, r.h / 2.0);
    let corner = |x: f32, y: f32| {
        let (x, y) = rotate_point(x, y, radians);
        (x + r.cx, y + r.cy)
    };
    let (tl, tr, bl, br) = (corner(-w, h), corner(w, h), corner(-w, -h), corner(w, -h));
    [Line::through(tl, bl), Line::through(tr, br), Line::through(tl, tr), Line::through(bl, br)]
}

/// How far the second rectangle can move left towards the first, or None when they can never touch.
fn removable_gap(first: &Rect, second: &Rect, radians: f32) -> Option<f32> {
    let height = |r: &Rect| bounding_box_of_rotated_box(r.w, r.h, radians).1;
    let (h0, h1) = (height(first), height(second));
    if first.cy + h0 / 2.0 < second.cy - h1 / 2.0 || first.cy - h0 / 2.0 > second.cy + h1 / 2.0 {
        return None;
    }

    let [left0, right0, top0, bottom0] = edges(first, radians);
    let [left1, right1, top1, bottom1] = edges(second, radians);
    // The pair of facing edges nearest to each other, sideways and vertically.
    let use_left = left0.distance(second.cx, second.cy) < right0.distance(second.cx, second.cy);
    let use_top = top0.distance(second.cx, second.cy) < bottom0.distance(second.cx, second.cy);
    let (side0, side1) = if use_left { (left0, right1) } else { (right0, left1) };
    let (level0, level1) = if use_top { (top0, bottom1) } else { (bottom0, top1) };

    let dx = first.cx - second.cx;
    let dy = first.cy - second.cy;
    let limit = (dx * dx + dy * dy).sqrt() + 5.0;

    let gap = |from: Line, to: Line| {
        if !from.crosses_x_axis() {
            return (false, 0.0);
        }
        let d = to.crossing() - from.crossing();
        (!(d.abs() > limit), d)
    };
    let (side_good, side) = gap(side0, side1);
    let (level_good, level) = gap(level0, level1);

    let result = match (side_good, level_good) {
        (true, true) => side.max(level).abs(),
        (true, false) => side.abs(),
        (false, true) => level.abs(),
        (false, false) => 0.0,
    };
    if result.is_nan() {
        return None;
    }
    Some(if result > limit || result > 1000.0 { 0.0 } else { result })
}
