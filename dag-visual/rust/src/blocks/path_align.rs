//! Align: redraws shapes on a square or triangular grid, keeping the tags of their points.
use super::path_edit::common::*;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

// skew and unskew factors that turn a square grid into a triangular one
const SKEW: f32 = 0.366025403;
const UNSKEW: f32 = 0.211324865;

struct Grid {
    size: f32,
    angle: f32,
    /// 0: square, rectilinear; 1: square; 2: triangular, along the edges; 3: triangular
    mode: usize,
}

impl Grid {
    /// The nearest grid corner.
    fn cell(&self, p: Point) -> (i32, i32) {
        let (x, y) = rotate_point(p.x, p.y, self.angle);
        let size = self.size as f64;
        let (x, y) = (x as f64, y as f64);
        let (x, y) = if self.mode < 2 {
            (x / size, y / size)
        } else {
            let s = ((x + y) * UNSKEW as f64) as f32 as f64;
            ((x - s) / size, (y - s) / size)
        };
        // far beyond anything visible, and safe to subtract
        let round = |v: f64| (v as f32).round().clamp(-1e8, 1e8) as i32;
        (round(x), round(y))
    }
    /// Where a grid corner lies.
    fn position(&self, (x, y): (i32, i32)) -> Point {
        let (x, y) = (x as f32 as f64, y as f32 as f64);
        let size = self.size as f64;
        let s = if self.mode < 2 { 0.0 } else { ((x + y) * SKEW as f64) as f32 as f64 };
        let (x, y) = rotate_point(((x + s) * size) as f32, ((y + s) * size) as f32, -self.angle);
        pt(x, y)
    }
}

/// One subpath being drawn from corner to corner.
struct Line<'a> {
    grid: &'a Grid,
    /// The first of these is a move, the others are lines.
    points: Vec<(Point, String)>,
    closed: bool,
    first: (i32, i32),
    last: (i32, i32),
    /// Grid steps still allowed.
    budget: &'a mut usize,
}

impl Line<'_> {
    fn push(&mut self, cell: (i32, i32), tags: &str) {
        if let Some((_, existing)) = self.points.last_mut() {
            if cell == self.last {
                // no movement, so only the tags are added
                if !tags.is_empty() {
                    *existing = if existing.is_empty() { tags.to_string() } else { merge_tags(tags, existing) };
                }
                return;
            }
        }
        self.points.push((self.grid.position(cell), tags.to_string()));
        self.last = cell;
    }

    /// Walks the grid corners from the last one to `to` (Bresenham's line algorithm). The end
    /// points carry `begin` and `end`, the corners between them the tags the two have in common.
    fn run(&mut self, to: (i32, i32), begin: &str, end: &str) -> Result<(), String> {
        let (mut x, mut y) = self.last;
        let (dx, dy) = ((to.0 - x).abs() as i64, (to.1 - y).abs() as i64);
        let (sx, sy) = (if x > to.0 { -1 } else { 1 }, if y > to.1 { -1 } else { 1 });
        let wide = dx >= dy;
        let (long, short) = if wide { (dx, dy) } else { (dy, dx) };
        let count = long + 1;
        if count as u64 >= *self.budget as u64 {
            return Err(TOO_LARGE.into());
        }
        *self.budget -= count as usize;
        let middle = common_tags(begin, end);
        let mut d = 2 * short - long;
        for i in 0..count {
            if i == 0 && count >= 2 {
                self.push((x, y), begin);
            } else if !self.points.is_empty() && self.last == (x, y) {
                self.push((x, y), end);
            } else {
                if i > 0 {
                    let (lx, ly) = self.last;
                    // break diagonal steps into steps along the grid lines
                    if self.grid.mode == 0 && lx != x && ly != y {
                        self.push((lx, y), &middle);
                    } else if self.grid.mode == 2 && ((lx < x && ly < y) || (lx > x && ly > y)) {
                        self.push((x, ly), &middle);
                    }
                }
                self.push((x, y), if i + 1 == count { end } else { &middle });
            }
            let diagonal = d >= 0;
            d += if diagonal { 2 * (short - long) } else { 2 * short };
            if wide || diagonal {
                x += sx;
            }
            if !wide || diagonal {
                y += sy;
            }
        }
        Ok(())
    }

    fn close(&mut self) -> Result<(), String> {
        if self.points.len() < 2 {
            return Ok(());
        }
        let begin = self.points[self.points.len() - 1].1.clone();
        let end = self.points[0].1.clone();
        self.run(self.first, &begin, &end)?;
        // the way back ends on the first point: fold the two into one
        if self.last == self.first && self.points.len() > 1 {
            if let Some((_, tags)) = self.points.pop() {
                let first = &mut self.points[0].1;
                if first.is_empty() {
                    *first = tags;
                } else if !tags.is_empty() {
                    *first = merge_tags(first, &tags);
                }
            }
        }
        self.closed = true;
        Ok(())
    }

    fn append_to(self, out: &mut Vec<Segment>) {
        for (i, (p, tags)) in self.points.into_iter().enumerate() {
            out.push(if i == 0 { Segment::Move { p, tags } } else { Segment::Line { p, tags } });
        }
        if self.closed {
            out.push(Segment::Close);
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = flatten(c.paths(1, 1)?[0])?;

    // the slider is exponential: 0..100 covers grid steps of 0.02 to 0.25
    let size = clampf(2f32.powf(c.float(0) / 12.5) / 256.0, 0.0, 1.0);
    let size = remap(size, 0.0, 1.0, 0.02, 0.25);
    let mode = c.item(2);
    let mut rotation = c.float(1);
    if mode < 2 {
        rotation = (rotation as f64 * 0.9) as f32;
    } else {
        rotation = (rotation as f64 * 0.6) as f32;
        rotation += 15.0; // makes up for the skew
        rotation = fmodulo(rotation, 180.0);
    }
    let grid = Grid { size, angle: deg2rad(clampf(rotation, 0.0, 180.0)), mode };

    let mut budget = MAX_SEGMENTS / 2;
    let mut out = Path::default();
    for g in &src.groups {
        let mut aligned = empty_copy(g);
        let mut line: Option<Line> = None;
        for s in &g.segments {
            match s {
                Segment::Move { p, tags } => {
                    if let Some(l) = line.take() {
                        l.append_to(&mut aligned.segments);
                    }
                    let cell = grid.cell(*p);
                    let mut l = Line { grid: &grid, points: Vec::new(), closed: false, first: cell, last: cell, budget: &mut budget };
                    l.push(cell, tags);
                    line = Some(l);
                }
                Segment::Line { p, tags } => {
                    if let Some(l) = &mut line {
                        let begin = l.points.last().map_or(String::new(), |q| q.1.clone());
                        l.run(grid.cell(*p), &begin, tags)?;
                    }
                }
                Segment::Close => {
                    if let Some(mut l) = line.take() {
                        l.close()?;
                        l.append_to(&mut aligned.segments);
                    }
                }
                _ => {}
            }
        }
        if let Some(l) = line.take() {
            l.append_to(&mut aligned.segments);
        }
        out.groups.push(aligned);
    }
    Ok(out.into())
}
