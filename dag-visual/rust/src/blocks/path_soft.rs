//! Soft: rounds off the sharp corners of shapes with a pair of curves.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

/// Edges this short don't count as a side of a corner.
const MIN_EDGE: f32 = 0.0001;

struct Corner {
    p: Point,
    tags: String,
    /// Tags collected for the points where the curve starts and ends.
    tags_prev: String,
    tags_next: String,
    /// Angle between the edges: 0 is straight on. None next to an edge of no length.
    angle: Option<f32>,
    dist_prev: f32,
    dist_next: f32,
    sharp: bool,
    /// Nearest sharp point before and after.
    sharp_prev: usize,
    sharp_next: usize,
    /// How far from a sharp point its curve begins.
    radius: f32,
    swallowed: bool,
    /// The outermost point swallowed on each side.
    merged_prev: Option<usize>,
    merged_next: Option<usize>,
    cut: Point,
    cut_prev: Point,
    cut_next: Point,
}

const NONE: usize = usize::MAX;

fn corner(p: Point, tags: &str) -> Corner {
    Corner {
        p,
        tags: tags.to_string(),
        tags_prev: String::new(),
        tags_next: String::new(),
        angle: None,
        dist_prev: 0.0,
        dist_next: 0.0,
        sharp: false,
        sharp_prev: NONE,
        sharp_next: NONE,
        radius: 0.0,
        swallowed: false,
        merged_prev: None,
        merged_next: None,
        cut: p,
        cut_prev: p,
        cut_next: p,
    }
}

fn add_tags(list: &mut String, more: &str) {
    if list.is_empty() {
        *list = more.to_string();
    } else {
        *list = merge_tags(more, list);
    }
}

fn distance(a: Point, b: Point) -> f32 {
    let (x, y) = (b.x - a.x, b.y - a.y);
    (x * x + y * y).sqrt()
}

/// Where the line a-b crosses the circle, preferring the crossing that lies between a and b.
fn cut_line(a: Point, b: Point, center: Point, radius: f32) -> Option<Point> {
    let (dx, dy) = (b.x - a.x, b.y - a.y);
    let (ox, oy) = (a.x - center.x, a.y - center.y);
    let qa = dx * dx + dy * dy;
    let qb = 2.0 * (ox * dx + oy * dy);
    let qc = (ox * ox + oy * oy) - radius * radius;
    let discriminant = qb * qb - 4.0 * qa * qc;
    if discriminant < 0.0001 {
        return None;
    }
    let root = discriminant.sqrt();
    let at = |t: f32| pt(a.x + t * dx, a.y + t * dy);
    let first = at((-qb + root) / (2.0 * qa));
    let second = at((-qb - root) / (2.0 * qa));

    // between = inside the circle that has a-b as its diameter
    let (hx, hy) = ((a.x - b.x) * 0.5, (a.y - b.y) * 0.5);
    let (ex, ey) = ((a.x + b.x) * 0.5 - first.x, (a.y + b.y) * 0.5 - first.y);
    let between = ((ex * ex + ey * ey) as f64) < (hx * hx + hy * hy) as f64 + 0.0001;
    Some(if between { first } else { second })
}

struct Settings {
    tag: Option<String>,
    threshold: f32,
    radius: f32,
    softness: f32,
}

fn find_sharp_points(v: &mut [Corner], set: &Settings) {
    let n = v.len();
    let range = 0.005..=set.threshold + 0.01;
    for i in 0..n {
        let (p0, p1, p2) = (v[(i + n - 1) % n].p, v[i].p, v[(i + 1) % n].p);
        let (ax, ay) = (p1.x - p0.x, p1.y - p0.y);
        let (bx, by) = (p1.x - p2.x, p1.y - p2.y);
        let a = (ax * ax + ay * ay).sqrt();
        let b = (bx * bx + by * by).sqrt();
        let c = &mut v[i];
        c.dist_prev = a;
        c.dist_next = b;
        if (a * b) as f64 > 0.001 {
            c.angle = Some((std::f64::consts::PI - ((ax * bx + ay * by) / (a * b)).acos() as f64) as f32);
        }
        c.sharp = c.angle.is_some_and(|t| range.contains(&t))
            && set.threshold >= 0.1
            && c.dist_prev > MIN_EDGE
            && c.dist_next > MIN_EDGE
            && set.tag.as_deref().is_none_or(|t| has_tag(&c.tags, t));
    }
}

/// For every point, the nearest sharp point on either side.
fn link_sharp_points(v: &mut [Corner]) {
    let n = v.len();
    let Some(start) = v.iter().position(|c| c.sharp) else { return };
    // forwards
    let mut last = start;
    for k in 1..=n {
        let i = (start + k) % n;
        v[i].sharp_prev = last;
        if v[i].sharp {
            last = i;
        }
    }
    // backwards
    let mut next = start;
    for k in 1..=n {
        let i = (start + n - k) % n;
        v[i].sharp_next = next;
        if v[i].sharp {
            next = i;
        }
    }
}

/// A curve may use up to just under half of the way to the neighbouring sharp points.
fn assign_radius(v: &mut [Corner], radius: f32) {
    for i in 0..v.len() {
        if !v[i].sharp {
            continue;
        }
        v[i].radius = radius;
        let (a, b) = (v[i].sharp_prev, v[i].sharp_next);
        if a == i || b == i || a == NONE || b == NONE {
            continue;
        }
        let limit = (distance(v[a].p, v[i].p).min(distance(v[b].p, v[i].p)) as f64 * 0.49) as f32;
        if radius > limit {
            v[i].radius = limit;
        }
    }
}

/// Removes the points that the curves will cover, handing their tags to the curve.
fn swallow_points(v: &mut [Corner]) {
    let n = v.len();
    for forward in [true, false] {
        for k in 0..n {
            // forwards from each sharp point, then backwards from the far end
            let i = if forward { k } else { n - 1 - k };
            if v[i].swallowed || v[i].sharp {
                continue;
            }
            let s = if forward { v[i].sharp_prev } else { v[i].sharp_next };
            if s == NONE || s == i {
                continue;
            }
            let dist = distance(v[i].p, v[s].p);
            let radius = v[s].radius;
            if !(dist < radius) {
                continue;
            }
            let tags = std::mem::take(&mut v[i].tags);
            let corner = &mut v[s];
            if dist < radius / 2.0 {
                add_tags(&mut corner.tags, &tags);
            } else {
                add_tags(if forward { &mut corner.tags_next } else { &mut corner.tags_prev }, &tags);
            }
            if forward {
                corner.merged_next = Some(i);
            } else {
                corner.merged_prev = Some(i);
            }
            v[i].swallowed = true;
            v[i].tags = tags;
        }
    }
}

fn compute_cut_points(v: &mut [Corner], softness: f32) {
    let n = v.len();
    for i in 0..n {
        if !v[i].sharp {
            continue;
        }
        let (center, radius) = (v[i].p, v[i].radius);
        // `step` is the direction along the outline
        let cut = |merged: Option<usize>, step: usize| -> Point {
            match merged {
                // towards the neighbour
                None => {
                    let q = v[(i + step) % n].p;
                    let (mut dx, mut dy) = (center.x - q.x, center.y - q.y);
                    let len = (dx * dx + dy * dy).sqrt();
                    if len as f64 > 0.0001 {
                        dx /= len;
                        dy /= len;
                    }
                    pt(center.x - dx * radius, center.y - dy * radius)
                }
                // where the outline leaves the circle
                Some(j) => cut_line(v[j].p, v[(j + step) % n].p, center, radius).unwrap_or(center),
            }
        };
        let next = cut(v[i].merged_next, 1);
        let prev = cut(v[i].merged_prev, n - 1);
        let mid = pt((next.x + prev.x) * 0.5, (next.y + prev.y) * 0.5);
        let c = &mut v[i];
        c.cut = pt(lerp_clamped(softness, mid.x, c.p.x), lerp_clamped(softness, mid.y, c.p.y));
        c.cut_next = next;
        c.cut_prev = prev;
    }
}

/// A point of the triangle corner, curve start, curve end; u and v run over -1..1.
fn in_triangle(a: Point, b: Point, c: Point, u: f32, v: f32) -> Point {
    let u = remap(u, -1.0, 1.0, 0.0, 1.0);
    let v = remap(v, -1.0, 1.0, 0.0, 1.0);
    pt(lerp_clamped(v, a.x, lerp_clamped(u, b.x, c.x)), lerp_clamped(v, a.y, lerp_clamped(u, b.y, c.y)))
}

/// Rounds the collected points and appends them to the shape.
fn emit(v: &mut Vec<Corner>, set: &Settings, out: &mut Vec<Segment>) {
    let mut v = std::mem::take(v);
    if v.len() < 3 {
        for (i, c) in v.into_iter().enumerate() {
            let (p, tags) = (c.p, c.tags);
            out.push(if i == 0 { Segment::Move { p, tags } } else { Segment::Line { p, tags } });
        }
        return;
    }
    let ofs = remap(set.softness, -1.0, 1.0, -1.0, 1.0);
    let ofs2 = if ofs > 0.0 { remap(ofs, 0.0, 1.0, 0.3, 1.0) } else { 0.3 };
    let mut count = 0usize;
    for c in v.drain(..) {
        let start = |p: Point, tags: String| if count == 0 { Segment::Move { p, tags } } else { Segment::Line { p, tags } };
        if c.sharp {
            out.push(start(c.cut_prev, c.tags_prev));
            let shape = |u: f32, v: f32| in_triangle(c.p, c.cut_prev, c.cut_next, u, v);
            let middle = shape(0.0, ofs);
            out.push(Segment::Curve { p: middle, c1: shape(-1.0, ofs2), c2: shape(-0.66, ofs), tags: c.tags });
            out.push(Segment::Curve { p: c.cut_next, c1: shape(0.66, ofs), c2: shape(1.0, ofs2), tags: c.tags_next });
            count += 3;
        } else if !c.swallowed {
            out.push(start(c.p, c.tags));
            count += 1;
        }
    }
    if count > 2 {
        out.push(Segment::Close);
    }
}

fn round_corners(v: &mut [Corner], set: &Settings) {
    if v.len() < 3 {
        return;
    }
    find_sharp_points(v, set);
    link_sharp_points(v);
    assign_radius(v, set.radius);
    swallow_points(v);
    compute_cut_points(v, set.softness);
}

pub fn eval(c: &Ctx) -> Out {
    let src = flatten(c.paths(1, 1)?[0])?;
    let radius = c.float(2) * 0.08;
    let set = Settings {
        tag: tag_name(c.item(0)),
        threshold: deg2rad(clampf(c.float(1), 5.0, 180.0)),
        radius: (1.5f32.powf(radius) - 1.0) * 0.01,
        softness: clampf(c.float(3), -100.0, 100.0) * 0.01,
    };

    let mut out = Path::default();
    // points left over from a shape that wasn't emptied carry on into the next
    let mut points: Vec<Corner> = Vec::new();
    for g in &src.groups {
        let mut soft = empty_copy(g);
        for s in &g.segments {
            match s {
                Segment::Move { p, tags } | Segment::Line { p, tags } => points.push(corner(*p, tags)),
                Segment::Close => {
                    round_corners(&mut points, &set);
                    emit(&mut points, &set, &mut soft.segments);
                }
                _ => {}
            }
        }
        // an open shape is passed through
        emit(&mut points, &set, &mut soft.segments);
        out.groups.push(soft);
    }
    Ok(out.into())
}
