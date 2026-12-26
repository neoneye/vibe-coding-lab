//! Rasterize: draws a vector path, on a plain background or on the picture from the second input.
use crate::buffer::{Bitmap, Path, Point, Segment};
use crate::ctx::*;
use crate::raster::*;

mod letters;

pub fn eval(c: &Ctx) -> Out {
    let side = c.int(0);
    let (path, mut out) = inputs(c, side, side, 1)?;
    let look = Look::from_params(c, 2, 5);
    let view = View::square(out.w, out.h);
    draw(&mut out, path, &view, &look);
    Ok(out.into())
}

/// The path, and the bitmap to draw it on: a copy of the second input, or a new one with the colour in parameter `background`.
pub fn inputs(c: &Ctx, w: i32, h: i32, background: usize) -> Result<(&Path, Bitmap), String> {
    if c.inputs.len() < 2 {
        let size = |v: i32| v.clamp(1, MAX_SIZE);
        return Ok((c.paths(1, 1)?[0], Bitmap::filled(size(w), size(h), c.pixel(background))));
    }
    if c.inputs.len() > 2 {
        c.warn(format!("{} uses only the 2 left-most inputs.", c.label));
    }
    let path = c.path_at(0).ok_or_else(|| format!("The first input of {} must be a vector path.", c.label))?;
    let bitmap = c.bitmap_at(1).ok_or_else(|| format!("The second input of {} must be a bitmap.", c.label))?;
    Ok((path, bitmap.clone()))
}

/// Where the square from -1,-1 to 1,1 goes, in pixels with y up.
pub struct View {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    /// Pixels per unit of a shape's own stroke width.
    pub stroke_scale: f32,
}
impl View {
    /// The largest square in the middle.
    pub fn square(w: i32, h: i32) -> View {
        let side = w.min(h).max(10) as f32;
        View { x: (w as f32 - side) * 0.5, y: (h as f32 - side) * 0.5, w: side, h: side, stroke_scale: side * 2.0 }
    }
    fn map(&self, p: Point) -> Pt {
        pt((self.x + self.w * (p.x + 1.0) / 2.0) as f64, (self.y + self.h * (p.y + 1.0) / 2.0) as f64)
    }
}

/// How to draw shapes that don't have their own colours.
pub struct Look {
    pub fill: [f32; 4],
    pub stroke: [f32; 4],
    /// In pixels.
    pub stroke_width: f32,
    /// Draw all shapes in these colours, even those that have their own.
    pub ignore_style: bool,
    /// Show the points and their names.
    pub inspect: bool,
}
impl Look {
    /// Reads fill colour, stroke colour and stroke width from `first` on, and the mode.
    pub fn from_params(c: &Ctx, first: usize, mode: usize) -> Look {
        let mode = c.item(mode);
        Look {
            fill: rgba(c.pixel(first)),
            stroke: rgba(c.pixel(first + 1)),
            stroke_width: c.float(first + 2),
            ignore_style: mode != 0,
            inspect: mode == 2,
        }
    }
}

/// Draws all shapes, and returns how many fills and strokes there were.
pub fn draw(out: &mut Bitmap, path: &Path, view: &View, look: &Look) -> usize {
    let mut canvas = Canvas::y_up(out);
    let mut drawn = 0;
    for g in &path.groups {
        let mut shape = Outline::new();
        shape.segments(&g.segments, |p| view.map(p));
        if shape.is_empty() {
            continue;
        }
        let own_fill = g.fill_defined && !look.ignore_style;
        if !own_fill || g.filled {
            canvas.fill(&shape, Rule::NonZero, if own_fill { g.fill } else { look.fill });
            drawn += 1;
        }
        let own_stroke = g.stroke_defined && !look.ignore_style;
        let (color, width) = if own_stroke { (g.stroke, g.stroke_width * view.stroke_scale) } else { (look.stroke, look.stroke_width) };
        if (!own_stroke || g.show_stroke) && width >= 0.3 {
            canvas.stroke(&shape, &Pen::new(width as f64), color);
            drawn += 1;
        }
    }
    if look.inspect {
        inspect(&mut canvas, path, view);
    }
    drawn
}

/// Writes the name of each point in green, and draws a red ring around points and control points.
fn inspect(canvas: &mut Canvas, path: &Path, view: &View) {
    const RED: [f32; 4] = [251.0 / 255.0, 0.0, 7.0 / 255.0, 1.0];
    const GREEN: [f32; 4] = [34.0 / 255.0, 1.0, 6.0 / 255.0, 1.0];
    for s in path.groups.iter().flat_map(|g| &g.segments) {
        match s {
            Segment::Move { p, tags } | Segment::Line { p, tags } | Segment::Curve { p, tags, .. } | Segment::Arc { p, tags, .. } => letters::draw(canvas, tags, view.map(*p), GREEN),
            Segment::Close => {}
        }
    }
    /// A tangle of more rings than this is drawn in portions, which is a lot faster.
    const TOGETHER: usize = 4;
    for g in &path.groups {
        let mut rings: Vec<Outline> = Vec::new();
        let mut count = 0;
        let mut ring = |p: &Point| {
            let p = view.map(*p);
            if count % TOGETHER == 0 {
                rings.push(Outline::new());
            }
            count += 1;
            rings.last_mut().unwrap().oval(p.x - 6.0, p.y - 6.0, 12.0, 12.0);
        };
        for s in &g.segments {
            match s {
                Segment::Move { p, .. } | Segment::Line { p, .. } => ring(p),
                Segment::Curve { p, c1, c2, .. } => [p, c1, c2].into_iter().for_each(&mut ring),
                Segment::Arc { p, center, .. } => [p, center].into_iter().for_each(&mut ring),
                Segment::Close => {}
            }
        }
        for r in &rings {
            canvas.stroke(r, &Pen::new(2.0), RED);
        }
    }
}
