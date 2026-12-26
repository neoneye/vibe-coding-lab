//! Box: draws a rectangle on the picture. It can have round corners, a border, and its own colours inside and outside.
use crate::buffer::Bitmap;
use crate::ctx::*;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let mut out = c.bitmap()?.clone();
    let (w, h) = (out.w as f64, out.h as f64);
    let share = |i: usize, scale: f32| (c.float(i) / scale) as f64;
    let (box_w, box_h) = (share(0, 100.0), share(1, 100.0));
    let (align_x, align_y) = (share(2, 200.0) + 0.5, 0.5 - share(3, 200.0));
    let line_width = c.float(5).clamp(0.0, 40.0) as f64;
    // -100 draws the border inside the box, 100 outside
    let border_position = -share(10, 200.0);

    let padding = c.int(9) as f64;
    let (inner_w, inner_h) = (w - 2.0 * padding, h - 2.0 * padding);
    let (bw, bh) = (box_w * inner_w, box_h * inner_h);
    // the box covers whole pixels; without a size it shrinks to the lower left corner
    let empty = !(bw > 0.0 && bh > 0.0);
    let snapped = |from: f64, size: f64| if empty { (0.0, 0.0) } else { (from.floor(), (from + size).ceil()) };
    let (x0, x1) = snapped(padding + align_x * (inner_w - bw), bw);
    let (y0, y1) = snapped(padding + align_y * (inner_h - bh), bh);
    let inset = line_width * border_position;
    let (rx, ry, rw, rh) = (x0 + inset, y0 + inset, x1 - x0 - 2.0 * inset, y1 - y0 - 2.0 * inset);

    let mut shape = Outline::new();
    shape.round_rect(rx, ry, rw, rh, c.float(4) as f64, c.int(11) as u32);
    paint(&mut out, &shape, line_width, rgba(c.pixel(6)), rgba(c.pixel(7)), rgba(c.pixel(8)));
    Ok(out.into())
}

/// Fills the shape, then everything around it, and then draws its border.
pub fn paint(out: &mut Bitmap, shape: &Outline, line_width: f64, border: [f32; 4], inside: [f32; 4], outside: [f32; 4]) {
    let mut around = Outline::new();
    around.rect(0.0, 0.0, out.w as f64, out.h as f64);
    around.append(shape);
    let mut canvas = Canvas::y_up(out);
    canvas.fill(shape, Rule::NonZero, inside);
    canvas.fill(&around, Rule::EvenOdd, outside);
    if line_width >= 0.01 {
        canvas.stroke(shape, &Pen::new(line_width), border);
    }
}
