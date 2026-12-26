//! Draws vector shapes on bitmaps with smooth edges: filled outlines, stroked lines and soft shadows.
//!
//! * Coordinates are in pixels. A [`Canvas`] either has y pointing up from the lower left corner
//!   (as in PostScript, and as the path blocks see the world) or down from the upper left corner.
//! * The coverage of a pixel is the exact area of the shape inside it.
//! * A bitmap keeps straight alpha, but what is drawn here is added as `src * a + dst * (1 - a)` for
//!   all four channels. On an opaque background that is ordinary painting. On a transparent
//!   background the result is a premultiplied picture, and so the edge of a shape turns darker.
//!   Saved documents count on this.
use crate::buffer::{Bitmap, Pixel, Segment};

#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Pt {
    pub x: f64,
    pub y: f64,
}
#[inline(always)]
pub fn pt(x: f64, y: f64) -> Pt {
    Pt { x, y }
}
impl std::ops::Add for Pt {
    type Output = Pt;
    #[inline(always)]
    fn add(self, o: Pt) -> Pt {
        pt(self.x + o.x, self.y + o.y)
    }
}
impl std::ops::Sub for Pt {
    type Output = Pt;
    #[inline(always)]
    fn sub(self, o: Pt) -> Pt {
        pt(self.x - o.x, self.y - o.y)
    }
}
impl std::ops::Mul<f64> for Pt {
    type Output = Pt;
    #[inline(always)]
    fn mul(self, k: f64) -> Pt {
        pt(self.x * k, self.y * k)
    }
}
impl Pt {
    #[inline(always)]
    fn dot(self, o: Pt) -> f64 {
        self.x * o.x + self.y * o.y
    }
    #[inline(always)]
    fn cross(self, o: Pt) -> f64 {
        self.x * o.y - self.y * o.x
    }
    fn len(self) -> f64 {
        self.dot(self).sqrt()
    }
    /// The unit vector to the left of this direction (with y up), or None for a zero vector.
    fn normal(self) -> Option<Pt> {
        let l = self.len();
        (l > TINY).then(|| pt(-self.y / l, self.x / l))
    }
    fn finite(self) -> bool {
        self.x.is_finite() && self.y.is_finite()
    }
}

/// Shorter lines than this have no direction.
const TINY: f64 = 1e-3;
/// How far a flattened curve may be from the true one, in pixels.
const FLATNESS: f64 = 0.02;
/// Control points of a circle's quarter.
const KAPPA: f64 = 0.552_284_749_830_793_6;

// ---- outlines -----------------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Cmd {
    Move(Pt),
    Line(Pt),
    /// First control point, second control point, end.
    Curve(Pt, Pt, Pt),
    Close,
}

/// Lines and curves in pixel coordinates.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Outline {
    pub cmds: Vec<Cmd>,
    start: Pt,
    cur: Pt,
    open: bool,
}

impl Outline {
    pub fn new() -> Outline {
        Outline::default()
    }
    pub fn is_empty(&self) -> bool {
        self.cmds.is_empty()
    }
    /// Points that aren't numbers are left out; far away points are moved to where they still can be drawn.
    fn sane(p: Pt) -> Option<Pt> {
        const FAR: f64 = 1e6;
        p.finite().then(|| pt(p.x.clamp(-FAR, FAR), p.y.clamp(-FAR, FAR)))
    }
    pub fn move_to(&mut self, p: Pt) {
        let Some(p) = Self::sane(p) else { return };
        self.cmds.push(Cmd::Move(p));
        self.start = p;
        self.cur = p;
        self.open = true;
    }
    /// A line or curve after `close` starts where the closed part started.
    fn begin(&mut self, p: Pt) {
        if !self.open {
            let p = if self.cmds.is_empty() { p } else { self.start };
            self.move_to(p);
        }
    }
    pub fn line_to(&mut self, p: Pt) {
        let Some(p) = Self::sane(p) else { return };
        self.begin(p);
        self.cmds.push(Cmd::Line(p));
        self.cur = p;
    }
    pub fn curve_to(&mut self, c1: Pt, c2: Pt, p: Pt) {
        let (Some(c1), Some(c2), Some(p)) = (Self::sane(c1), Self::sane(c2), Self::sane(p)) else { return };
        self.begin(c1);
        self.cmds.push(Cmd::Curve(c1, c2, p));
        self.cur = p;
    }
    pub fn close(&mut self) {
        if self.open {
            self.cmds.push(Cmd::Close);
            self.cur = self.start;
            self.open = false;
        }
    }
    /// Rounds the corner on the way from the current point via `corner` towards `to`: a line to where the
    /// circle starts, and an arc to where it leaves for `to`.
    pub fn arc_to(&mut self, corner: Pt, to: Pt, radius: f64) {
        if self.cmds.is_empty() {
            return self.move_to(corner);
        }
        let (n1, n2) = ((corner - self.cur).normal(), (to - corner).normal());
        let (Some(n1), Some(n2)) = (n1, n2) else { return self.line_to(corner) };
        let (u1, u2) = (pt(n1.y, -n1.x), pt(n2.y, -n2.x));
        let (sin, cos) = (u1.cross(u2), u1.dot(u2));
        if sin.abs() < 1e-7 || radius == 0.0 || !radius.is_finite() {
            return self.line_to(corner);
        }
        let turn = sin.atan2(cos);
        let side = turn.signum();
        let reach = radius * (turn.abs() * 0.5).tan();
        let from = corner - u1 * reach;
        self.line_to(from);
        // the centre lies on the side we turn to
        let center = from + n1 * (radius * side);
        let steps = (turn.abs() / (std::f64::consts::FRAC_PI_2 + 1e-9)).ceil().max(1.0);
        let step = turn / steps;
        let handle = radius * (4.0 / 3.0) * (step.abs() * 0.25).tan();
        let rotated = |v: Pt, a: f64| pt(v.x * a.cos() - v.y * a.sin(), v.x * a.sin() + v.y * a.cos());
        for i in 0..steps as i32 {
            let (a, b) = (step * i as f64, step * (i + 1) as f64);
            let at = |t: f64| center + rotated(from - center, t);
            self.curve_to(at(a) + rotated(u1, a) * handle, at(b) - rotated(u1, b) * handle, at(b));
        }
    }
    pub fn line(&mut self, a: Pt, b: Pt) {
        self.move_to(a);
        self.line_to(b);
    }
    pub fn rect(&mut self, x: f64, y: f64, w: f64, h: f64) {
        self.move_to(pt(x, y));
        self.line_to(pt(x + w, y));
        self.line_to(pt(x + w, y + h));
        self.line_to(pt(x, y + h));
        self.close();
    }
    /// The ellipse inside a rectangle.
    pub fn oval(&mut self, x: f64, y: f64, w: f64, h: f64) {
        let (rx, ry) = (w * 0.5, h * 0.5);
        let (cx, cy) = (x + rx, y + ry);
        let (kx, ky) = (rx * KAPPA, ry * KAPPA);
        self.move_to(pt(cx + rx, cy));
        self.curve_to(pt(cx + rx, cy + ky), pt(cx + kx, cy + ry), pt(cx, cy + ry));
        self.curve_to(pt(cx - kx, cy + ry), pt(cx - rx, cy + ky), pt(cx - rx, cy));
        self.curve_to(pt(cx - rx, cy - ky), pt(cx - kx, cy - ry), pt(cx, cy - ry));
        self.curve_to(pt(cx + kx, cy - ry), pt(cx + rx, cy - ky), pt(cx + rx, cy));
        self.close();
    }
    /// A rectangle where some corners are round. The bits of `corners`, with y up:
    /// 1 upper left, 2 lower left, 4 lower right, 8 upper right.
    pub fn round_rect(&mut self, x: f64, y: f64, w: f64, h: f64, radius: f64, corners: u32) {
        if !(w > 0.0 && h > 0.0) {
            return;
        }
        if !(radius > 0.0) || corners & 15 == 0 {
            return self.rect(x, y, w, h);
        }
        let r = radius.min(w.min(h) * 0.5);
        let c = [pt(x, y + h), pt(x, y), pt(x + w, y), pt(x + w, y + h)];
        self.move_to(pt(x + w * 0.5, y + h));
        for i in 0..4 {
            if corners >> i & 1 != 0 {
                self.arc_to(c[i], c[(i + 1) % 4], r);
            } else {
                self.line_to(c[i]);
            }
        }
        self.close();
    }
    pub fn append(&mut self, o: &Outline) {
        self.cmds.extend(&o.cmds);
        (self.start, self.cur, self.open) = (o.start, o.cur, o.open);
    }
    /// Appends path segments. `map` turns a path position into pixels; the radius of an arc is in pixels already.
    pub fn segments(&mut self, segments: &[Segment], map: impl Fn(crate::buffer::Point) -> Pt) {
        for s in segments {
            match s {
                Segment::Move { p, .. } => self.move_to(map(*p)),
                Segment::Line { p, .. } => self.line_to(map(*p)),
                Segment::Close => self.close(),
                Segment::Curve { p, c1, c2, .. } => self.curve_to(map(*c1), map(*c2), map(*p)),
                Segment::Arc { p, center, radius, .. } => self.arc_to(map(*center), map(*p), *radius as f64),
            }
        }
    }
    pub fn transformed(&self, t: &Affine) -> Outline {
        let mut o = Outline::new();
        for c in &self.cmds {
            match *c {
                Cmd::Move(p) => o.move_to(t.apply(p)),
                Cmd::Line(p) => o.line_to(t.apply(p)),
                Cmd::Curve(a, b, p) => o.curve_to(t.apply(a), t.apply(b), t.apply(p)),
                Cmd::Close => o.close(),
            }
        }
        o
    }
    /// Left, top, right, bottom of all points, control points included.
    pub fn bounds(&self) -> Option<(f64, f64, f64, f64)> {
        let mut b: Option<(f64, f64, f64, f64)> = None;
        let mut add = |p: Pt| {
            b = Some(b.map_or((p.x, p.y, p.x, p.y), |b| (b.0.min(p.x), b.1.min(p.y), b.2.max(p.x), b.3.max(p.y))));
        };
        for c in &self.cmds {
            match *c {
                Cmd::Move(p) | Cmd::Line(p) => add(p),
                Cmd::Curve(p, q, r) => [p, q, r].into_iter().for_each(&mut add),
                Cmd::Close => {}
            }
        }
        b
    }
}

/// x' = a x + c y + tx, y' = b x + d y + ty
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Affine {
    pub a: f64,
    pub b: f64,
    pub c: f64,
    pub d: f64,
    pub tx: f64,
    pub ty: f64,
}
impl Affine {
    /// Scales, then rotates counter-clockwise (with y up), then moves.
    pub fn place(scale: f64, radians: f64, tx: f64, ty: f64) -> Affine {
        let (s, c) = radians.sin_cos();
        Affine { a: scale * c, b: scale * s, c: -scale * s, d: scale * c, tx, ty }
    }
    #[inline(always)]
    pub fn apply(&self, p: Pt) -> Pt {
        pt(self.a * p.x + self.c * p.y + self.tx, self.b * p.x + self.d * p.y + self.ty)
    }
}

// ---- flattening ---------------------------------------------------------------------------------

struct Cubic(Pt, Pt, Pt, Pt);
impl Cubic {
    fn at(&self, t: f64) -> Pt {
        let u = 1.0 - t;
        self.0 * (u * u * u) + self.1 * (3.0 * u * u * t) + self.2 * (3.0 * u * t * t) + self.3 * (t * t * t)
    }
    /// The direction at t. At an end where the control points coincide it is the direction towards the next one.
    fn direction(&self, t: f64) -> Pt {
        let u = 1.0 - t;
        let d = (self.1 - self.0) * (u * u) + (self.2 - self.1) * (2.0 * u * t) + (self.3 - self.2) * (t * t);
        if d.len() > TINY {
            d
        } else if t < 0.5 {
            [self.2 - self.0, self.3 - self.0].into_iter().find(|d| d.len() > TINY).unwrap_or(d)
        } else {
            [self.3 - self.1, self.3 - self.0].into_iter().find(|d| d.len() > TINY).unwrap_or(d)
        }
    }
    fn pieces(&self) -> usize {
        let d = |a: Pt, b: Pt, c: Pt| (a - b * 2.0 + c).len();
        let m = d(self.0, self.1, self.2).max(d(self.1, self.2, self.3));
        ((6.0 * m / (8.0 * FLATNESS)).sqrt().ceil() as usize).clamp(1, 400)
    }
}

/// Calls `f(from, to)` for all sides of the filled shape; open parts are closed.
fn flatten_fill(o: &Outline, f: &mut impl FnMut(Pt, Pt)) {
    let (mut start, mut cur) = (Pt::default(), Pt::default());
    for c in &o.cmds {
        match *c {
            Cmd::Move(p) => {
                f(cur, start);
                start = p;
                cur = p;
            }
            Cmd::Line(p) => {
                f(cur, p);
                cur = p;
            }
            Cmd::Curve(a, b, p) => {
                let q = Cubic(cur, a, b, p);
                let n = q.pieces();
                for i in 1..n {
                    let next = q.at(i as f64 / n as f64);
                    f(cur, next);
                    cur = next;
                }
                f(cur, p);
                cur = p;
            }
            Cmd::Close => {
                f(cur, start);
                cur = start;
            }
        }
    }
    f(cur, start);
}

// ---- strokes ------------------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Join {
    /// Pointed, but cut off where the point would be longer than this many line widths.
    Miter(f64),
    Bevel,
    Round,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Cap {
    Butt,
    Round,
    Square,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pen {
    pub width: f64,
    pub join: Join,
    pub cap: Cap,
}
impl Pen {
    /// Pointed corners, and lines that end exactly at their end points.
    pub fn new(width: f64) -> Pen {
        Pen { width, join: Join::Miter(10.0), cap: Cap::Butt }
    }
    pub fn round(width: f64) -> Pen {
        Pen { width, join: Join::Round, cap: Cap::Round }
    }
}

/// A straight piece of a line. The vectors point to its left side, at its start and at its end.
#[derive(Clone, Copy)]
struct Piece {
    a: Pt,
    b: Pt,
    na: Pt,
    nb: Pt,
    /// The next piece belongs to the same curve.
    smooth: bool,
}

/// Turns lines into the outline of the ink. The union of all pieces and corners has winding number 1 or more.
///
/// There is one exception: when a curve bends more sharply than half the pen's width, its inner side runs backwards
/// and takes one off the winding number. A tiny circle that is drawn with a broad pen gets a hole in the middle.
/// Saved documents contain such rings.
struct Stroker<'a, F: FnMut(Pt, Pt)> {
    pen: Pen,
    half: f64,
    pieces: Vec<Piece>,
    right: Vec<Pt>,
    emit: &'a mut F,
}

impl<F: FnMut(Pt, Pt)> Stroker<'_, F> {
    fn line(&mut self, a: Pt, b: Pt) {
        if let Some(n) = (b - a).normal() {
            let n = n * self.half;
            self.pieces.push(Piece { a, b, na: n, nb: n, smooth: false });
        }
    }

    fn curve(&mut self, q: &Cubic) {
        if (q.1 - q.0).len() + (q.2 - q.1).len() + (q.3 - q.2).len() < TINY {
            return;
        }
        // a wide pen needs more pieces than the curve itself
        let max_turn = (8.0 * FLATNESS / self.half.max(FLATNESS)).sqrt().min(0.5);
        let n = q.pieces().max(2);
        let first = self.pieces.len();
        let (mut t0, mut p0, mut d0) = (0.0, q.0, q.direction(0.0));
        for i in 1..=n {
            let t1 = i as f64 / n as f64;
            let (p1, d1) = (if i == n { q.3 } else { q.at(t1) }, q.direction(t1));
            self.curve_piece(q, (t0, p0, d0), (t1, p1, d1), max_turn, 7);
            (t0, p0, d0) = (t1, p1, d1);
        }
        for p in &mut self.pieces[first..] {
            p.smooth = true;
        }
        if self.pieces.len() > first {
            self.pieces.last_mut().unwrap().smooth = false;
        }
    }

    fn curve_piece(&mut self, q: &Cubic, a: (f64, Pt, Pt), b: (f64, Pt, Pt), max_turn: f64, depth: i32) {
        let turn = a.2.cross(b.2).atan2(a.2.dot(b.2)).abs();
        if turn > max_turn && depth > 0 {
            let t = (a.0 + b.0) * 0.5;
            let m = (t, q.at(t), q.direction(t));
            self.curve_piece(q, a, m, max_turn, depth - 1);
            self.curve_piece(q, m, b, max_turn, depth - 1);
            return;
        }
        let d = b.1 - a.1;
        let Some(own) = d.normal() else { return };
        let own = own * self.half;
        let na = a.2.normal().map_or(own, |n| n * self.half);
        let nb = b.2.normal().map_or(own, |n| n * self.half);
        self.pieces.push(Piece { a: a.1, b: b.1, na, nb, smooth: true });
    }

    /// Points on the outer side of a corner, between p + n1 and p + n2.
    fn outer(join: Join, half: f64, p: Pt, n1: Pt, n2: Pt, out: &mut impl FnMut(Pt)) {
        out(p + n1);
        let h2 = half * half;
        let cos = n1.dot(n2) / h2;
        match join {
            Join::Miter(limit) if 2.0 <= (1.0 + cos) * limit * limit && cos > -0.999_999 => out(p + (n1 + n2) * (1.0 / (1.0 + cos))),
            Join::Round => Self::fan(half, p, n1, n1.cross(n2).atan2(n1.dot(n2)), out),
            _ => {}
        }
        out(p + n2);
    }

    /// Points on the circle around p, strictly between p + n and the same turned by `angle`.
    fn fan(half: f64, p: Pt, n: Pt, angle: f64, out: &mut impl FnMut(Pt)) {
        let steps = (angle.abs() / (8.0 * FLATNESS / half.max(FLATNESS)).sqrt().min(1.0)).ceil().min(400.0) as i32;
        for i in 1..steps {
            let (s, c) = (angle * i as f64 / steps as f64).sin_cos();
            out(p + pt(n.x * c - n.y * s, n.x * s + n.y * c));
        }
    }

    fn finish(&mut self, closed: bool) {
        if self.pieces.is_empty() {
            return;
        }
        let n = self.pieces.len();
        self.right.clear();
        let (pen, half) = (self.pen, self.half);
        let mut first: Option<Pt> = None;
        let mut last = Pt::default();
        let emit = &mut *self.emit;
        let mut left = |p: Pt| {
            if first.is_some() {
                emit(last, p);
            } else {
                first = Some(p);
            }
            last = p;
        };
        let right = &mut self.right;
        if !closed {
            left(self.pieces[0].a + self.pieces[0].na);
            right.push(self.pieces[0].a - self.pieces[0].na);
        }
        for i in 0..n {
            let (p, q) = (self.pieces[i], self.pieces[(i + 1) % n]);
            if i + 1 == n && !closed {
                break;
            }
            let (at, n1, n2) = (p.b, p.nb, q.na);
            if (n1 - n2).len() < 1e-9 * half {
                left(at + n1);
                right.push(at - n1);
                continue;
            }
            let join = if p.smooth { Join::Bevel } else { pen.join };
            // the inner side goes through the corner itself
            if n1.cross(n2) > 0.0 {
                left(at + n1);
                left(at);
                left(at + n2);
                Self::outer(join, half, at, n1 * -1.0, n2 * -1.0, &mut |p| right.push(p));
            } else {
                Self::outer(join, half, at, n1, n2, &mut left);
                right.push(at - n1);
                right.push(at);
                right.push(at - n2);
            }
        }
        if closed {
            if let Some(first) = first {
                emit(last, first);
            }
            for i in (0..right.len()).rev() {
                emit(right[i], right[(i + right.len() - 1) % right.len()]);
            }
        } else {
            let e = self.pieces[n - 1];
            // out along the left side, around the end, back along the right side, around the start
            left(e.b + e.nb);
            Self::cap(pen.cap, half, e.b, e.nb, &mut left);
            left(e.b - e.nb);
            for p in right.iter().rev() {
                left(*p);
            }
            let s = self.pieces[0];
            Self::cap(pen.cap, half, s.a, s.na * -1.0, &mut left);
            left(s.a + s.na);
        }
        self.pieces.clear();
    }

    fn cap(cap: Cap, half: f64, p: Pt, n: Pt, out: &mut impl FnMut(Pt)) {
        match cap {
            Cap::Butt => {}
            Cap::Round => Self::fan(half, p, n, -std::f64::consts::PI, out),
            Cap::Square => {
                let along = pt(n.y, -n.x);
                out(p + n + along);
                out(p - n + along);
            }
        }
    }
}

fn flatten_stroke(o: &Outline, pen: &Pen, f: &mut impl FnMut(Pt, Pt)) {
    let half = pen.width * 0.5;
    if !(half > 0.0) || !half.is_finite() {
        return;
    }
    let mut s = Stroker { pen: *pen, half, pieces: Vec::new(), right: Vec::new(), emit: f };
    let (mut start, mut cur) = (Pt::default(), Pt::default());
    for c in &o.cmds {
        match *c {
            Cmd::Move(p) => {
                s.finish(false);
                start = p;
                cur = p;
            }
            Cmd::Line(p) => {
                s.line(cur, p);
                cur = p;
            }
            Cmd::Curve(a, b, p) => {
                s.curve(&Cubic(cur, a, b, p));
                cur = p;
            }
            Cmd::Close => {
                s.line(cur, start);
                s.finish(true);
                cur = start;
            }
        }
    }
    s.finish(false);
}

// ---- coverage -----------------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Rule {
    NonZero,
    EvenOdd,
}

/// A side of the shape, from y0 down to y1 (y grows from row to row). For a level edge y0 = y1, the winding is 0
/// and `slope` is its length.
#[derive(Clone, Copy)]
struct Edge {
    y0: f64,
    y1: f64,
    x0: f64,
    slope: f64,
    winding: i32,
}
impl Edge {
    #[inline(always)]
    fn x(&self, y: f64) -> f64 {
        self.x0 + (y - self.y0) * self.slope
    }
}

/// An edge inside one band of a row: its x at the top and at the bottom.
#[derive(Clone, Copy)]
struct Slab {
    top: f64,
    bottom: f64,
    winding: i32,
}

/// Collects edges, then finds how much of each pixel is inside.
///
/// Where edges meet, a row is cut into bands so that no edge starts, ends or crosses another one inside a band.
/// In a band the winding number tells which edges separate inside from outside, and the area next to those is exact.
struct Scanner {
    w: usize,
    h: usize,
    edges: Vec<Edge>,
}

impl Scanner {
    fn new(w: i32, h: i32) -> Scanner {
        Scanner { w: w.max(0) as usize, h: h.max(0) as usize, edges: Vec::new() }
    }

    #[inline]
    fn add(&mut self, a: Pt, b: Pt) {
        // a fine grid for y keeps the number of bands in a row bounded
        const GRID: f64 = 1024.0;
        let (ya, yb) = ((a.y * GRID).round() / GRID, (b.y * GRID).round() / GRID);
        if ya.max(yb) <= 0.0 || ya.min(yb) >= self.h as f64 || !(ya - yb).is_finite() {
            return;
        }
        if ya == yb {
            // a level edge has no area next to it, but it joins what is to its left and right
            if ya.fract() != 0.0 && a.x != b.x {
                self.edges.push(Edge { y0: ya, y1: ya, x0: a.x.min(b.x), slope: (b.x - a.x).abs(), winding: 0 });
            }
            return;
        }
        let slope = (b.x - a.x) / (yb - ya);
        self.edges.push(if ya < yb { Edge { y0: ya, y1: yb, x0: a.x, slope, winding: 1 } } else { Edge { y0: yb, y1: ya, x0: b.x, slope, winding: -1 } });
    }

    /// Calls `row(y, from, to, changes)` for the rows that are touched. The running sum of `changes[from..to]`
    /// is the coverage 0..1 of the pixels; the slice is cleared afterwards.
    fn run(mut self, rule: Rule, mut row: impl FnMut(usize, usize, usize, &[f32])) {
        self.edges.sort_unstable_by(|a, b| a.y0.total_cmp(&b.y0));
        let Some(first) = self.edges.first() else { return };
        let mut y = first.y0.max(0.0) as usize;
        let mut next = 0;
        let mut active: Vec<Edge> = Vec::new();
        let mut cuts: Vec<f64> = Vec::new();
        let mut slabs: Vec<Slab> = Vec::new();
        let mut spans: Vec<(f64, f64, Edge)> = Vec::new();
        let mut acc = Accumulator { w: self.w as f64, changes: vec![0.0; self.w + 2], from: usize::MAX, to: 0 };
        while y < self.h {
            let (top, bottom) = (y as f64, y as f64 + 1.0);
            active.retain(|e| e.y1 > top);
            while next < self.edges.len() && self.edges[next].y0 < bottom {
                if self.edges[next].y1 > top {
                    active.push(self.edges[next]);
                }
                next += 1;
            }
            if active.is_empty() {
                if next >= self.edges.len() {
                    break;
                }
                y = self.edges[next].y0 as usize;
                continue;
            }
            // Where no edge passes a certain x inside this row, the parts to the left and to the right of it can be
            // looked at one by one: the winding number is the same all the way down between them.
            spans.clear();
            spans.extend(active.iter().map(|e| {
                let (a, b) = if e.winding == 0 { (e.x0, e.x0 + e.slope) } else { (e.x(e.y0.max(top)), e.x(e.y1.min(bottom))) };
                (a.min(b), a.max(b), *e)
            }));
            if spans.len() > 1 {
                spans.sort_unstable_by(|p, q| p.0.total_cmp(&q.0));
            }
            let (mut i, mut winding) = (0, 0);
            while i < spans.len() {
                let (mut end, mut hi) = (i + 1, spans[i].1);
                // two edges that share a point may miss each other by a rounding error
                while end < spans.len() && spans[end].0 <= hi + 1e-6 {
                    hi = hi.max(spans[end].1);
                    end += 1;
                }
                winding = Self::part(&spans[i..end], top, bottom, winding, rule, &mut cuts, &mut slabs, &mut acc);
                i = end;
            }
            let (from, to) = (acc.from, acc.to.min(self.w));
            if from < to {
                row(y, from, to, &acc.changes[from..to]);
            }
            if from <= acc.to {
                acc.changes[from.min(self.w + 1)..(acc.to + 2).min(self.w + 2)].fill(0.0);
            }
            (acc.from, acc.to) = (usize::MAX, 0);
            y += 1;
        }
    }

    /// Edges that may touch each other in the row from `top` to `bottom`. `winding` is the winding number to the left
    /// of them, the result is the one to the right.
    #[allow(clippy::too_many_arguments)]
    fn part(edges: &[(f64, f64, Edge)], top: f64, bottom: f64, winding: i32, rule: Rule, cuts: &mut Vec<f64>, slabs: &mut Vec<Slab>, acc: &mut Accumulator) -> i32 {
        if let [(_, _, e)] = edges {
            if e.y0 <= top && e.y1 >= bottom {
                let out = winding + e.winding;
                acc.pass(e.x(top), e.x(bottom), 1.0, winding, out, rule);
                return out;
            }
        }
        cuts.clear();
        for (_, _, e) in edges {
            if e.y0 > top {
                cuts.push(e.y0);
            }
            if e.y1 < bottom {
                cuts.push(e.y1);
            }
        }
        if !cuts.is_empty() {
            cuts.sort_unstable_by(f64::total_cmp);
            cuts.dedup();
        }
        cuts.push(bottom);
        let (mut a, mut out) = (top, winding);
        for &b in cuts.iter() {
            out = Self::band(edges, a, b, winding, rule, slabs, acc);
            a = b;
        }
        out
    }

    /// The part of a row between a and b, where no edge begins or ends.
    fn band(edges: &[(f64, f64, Edge)], mut a: f64, b: f64, winding: i32, rule: Rule, slabs: &mut Vec<Slab>, acc: &mut Accumulator) -> i32 {
        const THIN: f64 = 1.0 / 64.0;
        let mut out = winding;
        while a < b {
            slabs.clear();
            slabs.extend(edges.iter().map(|e| &e.2).filter(|e| e.y0 <= a && e.y1 >= b).map(|e| Slab { top: e.x(a), bottom: e.x(b), winding: e.winding }));
            if slabs.is_empty() {
                return winding;
            }
            slabs.sort_unstable_by(|p, q| p.top.total_cmp(&q.top).then(p.bottom.total_cmp(&q.bottom)));
            // the first crossing is between neighbours
            let mut t = 1.0f64;
            for i in 1..slabs.len() {
                let (p, q) = (slabs[i - 1], slabs[i]);
                if p.bottom > q.bottom {
                    let gap = q.top - p.top;
                    t = t.min(gap / (gap + p.bottom - q.bottom));
                }
            }
            let mut end = b;
            if t < 1.0 {
                end = (a + (b - a) * t).max(a + THIN).min(b);
                if end < b {
                    let k = (end - a) / (b - a);
                    for s in slabs.iter_mut() {
                        s.bottom = s.top + (s.bottom - s.top) * k;
                    }
                }
                slabs.sort_unstable_by(|p, q| (p.top + p.bottom).total_cmp(&(q.top + q.bottom)));
            }
            out = winding;
            for s in slabs.iter() {
                let next = out + s.winding;
                acc.pass(s.top, s.bottom, end - a, out, next, rule);
                out = next;
            }
            a = end;
        }
        out
    }
}

impl Rule {
    #[inline(always)]
    fn inside(self, winding: i32) -> bool {
        match self {
            Rule::NonZero => winding != 0,
            Rule::EvenOdd => winding & 1 != 0,
        }
    }
}

/// How the coverage changes from pixel to pixel along a row.
struct Accumulator {
    w: f64,
    changes: Vec<f32>,
    from: usize,
    to: usize,
}
impl Accumulator {
    /// An edge with these winding numbers to its left and right.
    #[inline(always)]
    fn pass(&mut self, a: f64, b: f64, height: f64, left: i32, right: i32, rule: Rule) {
        let (was, is) = (rule.inside(left), rule.inside(right));
        if was != is {
            self.add(a, b, if is { height as f32 } else { -height as f32 });
        }
    }
    /// Everything to the right of a line gets `height` more. The line goes from x = a to x = b while y grows by |height|.
    #[inline]
    fn add(&mut self, a: f64, b: f64, height: f32) {
        let (mut lo, mut hi) = if a < b { (a, b) } else { (b, a) };
        let mut height = height;
        if lo >= self.w {
            self.to = self.w as usize;
            return;
        }
        if hi <= 0.0 {
            self.changes[0] += height;
            self.from = 0;
            self.to = self.to.max(1);
            return;
        }
        if lo < 0.0 || hi > self.w {
            let per_x = height as f64 / (hi - lo);
            if lo < 0.0 {
                self.changes[0] += (-lo * per_x) as f32;
                lo = 0.0;
            }
            if hi > self.w {
                hi = self.w;
                self.to = self.w as usize;
            }
            height = ((hi - lo) * per_x) as f32;
        }
        let i = lo as usize;
        let end = hi.ceil() as usize;
        self.from = self.from.min(i);
        self.to = self.to.max(end + 1);
        let c = &mut self.changes[i..];
        if end <= i + 1 {
            let mid = ((lo + hi) * 0.5 - i as f64) as f32;
            c[0] += height * (1.0 - mid);
            c[1] += height * mid;
            return;
        }
        let n = end - i;
        let per_x = (1.0 / (hi - lo)) as f32;
        let start = 1.0 - (lo - i as f64) as f32;
        let stop = (hi - (end - 1) as f64) as f32;
        let first = 0.5 * per_x * start * start;
        let last = 0.5 * per_x * stop * stop;
        c[0] += height * first;
        if n == 2 {
            c[1] += height * (1.0 - first - last);
        } else {
            let second = per_x * (start + 0.5);
            c[1] += height * (second - first);
            for v in &mut c[2..n - 1] {
                *v += height * per_x;
            }
            c[n - 1] += height * (1.0 - second - (n - 3) as f32 * per_x - last);
        }
        c[n] += height * last;
    }
}

// ---- painting -----------------------------------------------------------------------------------

/// x / 255, rounded, for 0 <= x <= 65025.
#[inline(always)]
fn div255(x: u32) -> u32 {
    let x = x + 128;
    (x + (x >> 8)) >> 8
}

/// A colour multiplied by its alpha.
type Premul = [u32; 4];

fn premultiply(c: [f32; 4]) -> Premul {
    let a = c[3].clamp(0.0, 1.0);
    let q = |v: f32| (v.clamp(0.0, 1.0) * a * 255.0 + 0.5) as u32;
    [q(c[0]), q(c[1]), q(c[2]), (a * 255.0 + 0.5) as u32]
}
#[inline(always)]
fn scaled(c: Premul, k: u32) -> Premul {
    [div255(c[0] * k), div255(c[1] * k), div255(c[2] * k), div255(c[3] * k)]
}
#[inline(always)]
fn over(d: &mut Pixel, s: Premul) {
    let k = 255 - s[3];
    d.r = (s[0] + div255(d.r as u32 * k)).min(255) as u8;
    d.g = (s[1] + div255(d.g as u32 * k)).min(255) as u8;
    d.b = (s[2] + div255(d.b as u32 * k)).min(255) as u8;
    d.a = (s[3] + div255(d.a as u32 * k)).min(255) as u8;
}
#[inline]
fn over_run(row: &mut [Pixel], s: Premul) {
    if s[3] == 255 {
        row.fill(Pixel::new(s[0] as i32, s[1] as i32, s[2] as i32, 255));
    } else {
        for d in row {
            over(d, s);
        }
    }
}

fn paint_row(row: &mut [Pixel], changes: &[f32], color: Premul) {
    const RUN: usize = 16;
    let mut sum = 0.0f32;
    let mut paint = |row: &mut [Pixel], changes: &[f32]| {
        for (d, c) in row.iter_mut().zip(changes) {
            sum += c;
            let k = (sum * 255.0 + 0.5) as u32;
            if k > 0 {
                over(d, scaled(color, k.min(255)));
            }
        }
        (sum * 255.0 + 0.5) as u32
    };
    let mut cover = 0;
    let mut rows = row.chunks_exact_mut(RUN);
    let mut runs = changes.chunks_exact(RUN);
    for (row, changes) in rows.by_ref().zip(runs.by_ref()) {
        if changes.iter().fold(0, |a, v| a | v.to_bits()) == 0 {
            if cover > 0 {
                over_run(row, scaled(color, cover.min(255)));
            }
        } else {
            cover = paint(row, changes);
        }
    }
    paint(rows.into_remainder(), runs.remainder());
}

/// A stored colour as red, green, blue and straight alpha, 0..1.
pub fn rgba(p: Pixel) -> [f32; 4] {
    [p.r, p.g, p.b, p.a].map(|v| v as f32 / 255.0)
}

/// Draws on a bitmap. Colours are red, green, blue and straight alpha, 0..1.
pub struct Canvas<'a> {
    bitmap: &'a mut Bitmap,
    /// Position of the bitmap's upper left corner, and the direction of y.
    left: f64,
    top: f64,
    up: bool,
}

impl<'a> Canvas<'a> {
    /// The origin is the lower left corner, y grows upwards.
    pub fn y_up(bitmap: &'a mut Bitmap) -> Canvas<'a> {
        let top = bitmap.h as f64;
        Canvas { bitmap, left: 0.0, top, up: true }
    }
    /// The origin is the upper left corner, y grows downwards.
    pub fn y_down(bitmap: &'a mut Bitmap) -> Canvas<'a> {
        Canvas { bitmap, left: 0.0, top: 0.0, up: false }
    }

    pub fn fill(&mut self, o: &Outline, rule: Rule, color: [f32; 4]) {
        let mut s = Scanner::new(self.bitmap.w, self.bitmap.h);
        let map = self.to_rows();
        flatten_fill(o, &mut |a, b| s.add(map(a), map(b)));
        self.paint(s, rule, color);
    }

    /// The whole outline is inked in one go: where its lines overlap, a transparent colour isn't added twice.
    pub fn stroke(&mut self, o: &Outline, pen: &Pen, color: [f32; 4]) {
        let mut s = Scanner::new(self.bitmap.w, self.bitmap.h);
        let map = self.to_rows();
        flatten_stroke(o, pen, &mut |a, b| s.add(map(a), map(b)));
        self.paint(s, Rule::NonZero, color);
    }

    fn to_rows(&self) -> impl Fn(Pt) -> Pt {
        let (left, top, up) = (self.left, self.top, self.up);
        move |p| pt(p.x - left, if up { top - p.y } else { p.y - top })
    }

    fn paint(&mut self, s: Scanner, rule: Rule, color: [f32; 4]) {
        let color = premultiply(color);
        if color[3] > 0 {
            s.run(rule, |y, from, to, changes| paint_row(&mut self.bitmap.row_mut(y as i32)[from..to], changes, color));
        }
    }
}

// ---- shadows ------------------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Shadow {
    /// To the right and up, in pixels. Rounded to whole pixels, at most 500.
    pub dx: f64,
    pub dy: f64,
    /// How far the shadow reaches beyond the shape, in pixels. At most 100.
    pub blur: f64,
    pub color: [f32; 4],
}

impl Shadow {
    /// The blur is a Gaussian that is cut off at this many pixels, two standard deviations.
    fn radius(&self) -> usize {
        if self.blur < 0.5 || !self.blur.is_finite() { 0 } else { self.blur.min(100.0).ceil() as usize }
    }
    /// Right and down.
    fn offset(&self) -> (i32, i32) {
        let q = |v: f64| if v.is_finite() { v.clamp(-500.0, 500.0).round() as i32 } else { 0 };
        (q(self.dx), -q(self.dy))
    }
    /// How much larger than the canvas a layer must be so that things outside still cast their shadow into it.
    pub fn margin(&self) -> i32 {
        let (x, y) = self.offset();
        x.abs().max(y.abs()) + self.radius() as i32
    }
    /// Weight of the middle, then of its neighbours. All together they add up to 1.
    fn kernel(&self) -> Vec<f32> {
        let r = self.radius();
        if r == 0 {
            return vec![1.0];
        }
        let s = r as f64 * 0.5;
        let k: Vec<f64> = (0..=r).map(|i| (-((i * i) as f64) / (2.0 * s * s)).exp()).collect();
        let sum = k[0] + 2.0 * k[1..].iter().sum::<f64>();
        k.iter().map(|v| (v / sum) as f32).collect()
    }
}

/// A picture that will be laid on a canvas, with colours multiplied by alpha.
pub struct Layer {
    pub bitmap: Bitmap,
    /// Where its upper left corner goes, y down.
    pub x: i32,
    pub y: i32,
}

impl Layer {
    /// An empty layer for shapes inside `bounds` (left, bottom, right, top with y up) on a canvas of w x h.
    /// It reaches `margin` pixels beyond the canvas. None if nothing would be seen.
    pub fn new(w: i32, h: i32, bounds: (f64, f64, f64, f64), margin: i32) -> Option<Layer> {
        let q = |v: f64, max: i32| (v.clamp(-1e6, 1e6) as i32).clamp(-margin, max + margin);
        let (x0, x1) = (q(bounds.0.floor(), w), q(bounds.2.ceil(), w));
        let (y0, y1) = (q((h as f64 - bounds.3).floor(), h), q((h as f64 - bounds.1).ceil(), h));
        (x0 < x1 && y0 < y1).then(|| Layer { bitmap: Bitmap::new(x1 - x0, y1 - y0), x: x0, y: y0 })
    }
    /// Draws in the coordinates of the canvas below, which is `h` pixels high; y up.
    pub fn canvas(&mut self, h: i32) -> Canvas<'_> {
        Canvas { left: self.x as f64, top: (h - self.y) as f64, up: true, bitmap: &mut self.bitmap }
    }
    /// Lays the shadow and then the layer on `dst`.
    pub fn draw(&self, dst: &mut Bitmap, shadow: Option<&Shadow>) {
        draw_with_shadow(dst, &self.bitmap, self.x, self.y, shadow);
    }
}

/// Lays `src` (colours multiplied by alpha) on `dst` with its corner at x, y (y down), and its shadow below it.
pub fn draw_with_shadow(dst: &mut Bitmap, src: &Bitmap, x: i32, y: i32, shadow: Option<&Shadow>) {
    let (dw, dh) = (dst.w as i64, dst.h as i64);
    if let Some(s) = shadow {
        let color = premultiply(s.color);
        let kernel = s.kernel();
        let r = kernel.len() as i64 - 1;
        let (ox, oy) = s.offset();
        // the part of dst that the shadow can reach
        let (sx, sy) = (x as i64 + ox as i64, y as i64 + oy as i64);
        let (x0, x1) = ((sx - r).max(0), (sx + src.w as i64 + r).min(dw));
        let (y0, y1) = ((sy - r).max(0), (sy + src.h as i64 + r).min(dh));
        if color[3] > 0 && x0 < x1 && y0 < y1 {
            let mut blur = Blur::new(src, &kernel, (x0 - sx) as i32, (x1 - x0) as usize);
            for yy in y0..y1 {
                let cover = blur.row((yy - sy) as i32);
                for (d, &a) in dst.row_mut(yy as i32)[x0 as usize..x1 as usize].iter_mut().zip(cover) {
                    if a > 0 {
                        over(d, scaled(color, a as u32));
                    }
                }
            }
        }
    }
    let (x0, x1) = ((x as i64).max(0), (x as i64 + src.w as i64).min(dw));
    let (y0, y1) = ((y as i64).max(0), (y as i64 + src.h as i64).min(dh));
    if x0 >= x1 {
        return;
    }
    for yy in y0..y1 {
        let from = &src.row((yy - y as i64) as i32)[(x0 - x as i64) as usize..];
        for (d, s) in dst.row_mut(yy as i32)[x0 as usize..x1 as usize].iter_mut().zip(from) {
            // a colour without any alpha isn't there
            if s.a > 0 {
                over(d, [s.r as u32, s.g as u32, s.b as u32, s.a as u32]);
            }
        }
    }
}

/// Blurred alpha of a bitmap, row by row from top to bottom. Outside the bitmap it is transparent.
struct Blur<'a> {
    src: &'a Bitmap,
    kernel: &'a [f32],
    /// The rows start at this column of the bitmap.
    x: i32,
    w: usize,
    /// Rows that are blurred sideways already; row i sits at i modulo the kernel's length.
    ring: Vec<Vec<f32>>,
    held: Vec<i32>,
    padded: Vec<f32>,
    sum: Vec<f32>,
    out: Vec<u8>,
}
impl<'a> Blur<'a> {
    fn new(src: &'a Bitmap, kernel: &'a [f32], x: i32, w: usize) -> Blur<'a> {
        let n = kernel.len() * 2 - 1;
        Blur { src, kernel, x, w, ring: vec![vec![0.0; w]; n], held: vec![i32::MIN; n], padded: vec![0.0; w + n], sum: vec![0.0; w], out: vec![0; w] }
    }
    /// Makes sure that the ring holds row y, and says where.
    fn sideways(&mut self, y: i32) -> usize {
        let i = y as usize % self.ring.len();
        if self.held[i] == y {
            return i;
        }
        self.held[i] = y;
        let r = self.kernel.len() - 1;
        self.padded.fill(0.0);
        // padded[0] is column x - r of the bitmap
        let first = self.x - r as i32;
        let (from, skip) = (first.max(0) as usize, (-first).max(0) as usize);
        let row = self.src.row(y);
        for (d, p) in self.padded.iter_mut().skip(skip).zip(row.iter().skip(from)) {
            *d = p.a as f32;
        }
        let out = &mut self.ring[i][..];
        let n = out.len();
        for (d, v) in out.iter_mut().zip(&self.padded[r..]) {
            *d = v * self.kernel[0];
        }
        for (k, &weight) in self.kernel.iter().enumerate().skip(1) {
            let (a, b) = (&self.padded[r - k..][..n], &self.padded[r + k..][..n]);
            for ((d, a), b) in out.iter_mut().zip(a).zip(b) {
                *d += (a + b) * weight;
            }
        }
        i
    }
    fn row(&mut self, y: i32) -> &[u8] {
        let r = self.kernel.len() as i32 - 1;
        self.sum.fill(0.5);
        for k in -r..=r {
            let from = y + k;
            if from >= 0 && from < self.src.h {
                let i = self.sideways(from);
                let weight = self.kernel[k.unsigned_abs() as usize];
                for (d, v) in self.sum.iter_mut().zip(&self.ring[i]) {
                    *d += v * weight;
                }
            }
        }
        for (d, v) in self.out.iter_mut().zip(&self.sum) {
            *d = *v as u8;
        }
        &self.out[..self.w]
    }
}
