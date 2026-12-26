//! Arrow: draws an arrow with a straight or bent tail, a border and a soft shadow.
use super::gfx_shadow::shadow_params;
use crate::ctx::*;
use crate::mathx::remap;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    let mut out = c.bitmap()?.clone();
    let (w, h) = (out.w, out.h);
    let shape = outline(c, w as f32, h as f32);
    let border_size = c.float(19) as f64;

    let draw = |canvas: &mut Canvas| {
        canvas.fill(&shape, Rule::NonZero, rgba(c.pixel(0)));
        if border_size > 0.2 {
            canvas.stroke(&shape, &Pen::new(border_size), rgba(c.pixel(18)));
        }
    };
    if c.item(13) != 0 {
        draw(&mut Canvas::y_up(&mut out));
        return Ok(out.into());
    }

    // The arrow and its border cast one shadow together, so they are drawn on a layer of their own first.
    let mut shadow = shadow_params(c, 14, 17);
    shadow.color = rgba(c.pixel(17));
    let Some(b) = shape.bounds() else { return Ok(out.into()) };
    let reach = border_size.max(0.0) * 5.0 + 1.0; // the longest point of a corner
    let bounds = (b.0 - reach, b.1 - reach, b.2 + reach, b.3 + reach);
    if let Some(mut layer) = Layer::new(w, h, bounds, shadow.margin()) {
        draw(&mut layer.canvas(h));
        layer.draw(&mut out, Some(&shadow));
    }
    Ok(out.into())
}

/// The arrow in pixels, y up.
///
/// It is first built in its own units: the head points to the left with its tip at 0,0 and has the height 6.
///
/// ```text
///           B
///         ***
///       *****          D1               D2
///     ******C*****************************************D
///   ***************************************************
/// A****************************************************
///   ***************************************************
///     ******F*****************************************E
///       *****          F2               F1
///         ***
///           G
/// ```
fn outline(c: &Ctx, w: f32, h: f32) -> Outline {
    let unit = |i: usize| c.float(i) / 100.0;
    let place = |i: usize| (c.float(i) + 100.0) / 200.0;
    let side = w.max(h);
    // positions as a share of the longest side
    let (kx, ky) = (w / side, h / side);
    let (head_x, head_y) = (place(1) * kx, place(2) * ky);
    let (dx, dy) = (place(3) * kx - head_x, place(4) * ky - head_y);
    let length = dx.hypot(dy);

    let bend = unit(8);
    let turn = bend * std::f32::consts::PI / 3.0;
    let (inner, outer) = (unit(9) * 0.5, unit(10) * 0.5);
    let (upper_pull, lower_pull) = if bend < 0.0 { (outer, inner) } else { (inner, outer) };
    let head = remap(unit(11), -1.0, 1.0, 1.0, 10.0);
    let barb = unit(12) * head * 0.5;
    let total = remap(unit(5), 0.0, 1.0, 10.0, 90.0);
    let tail = total - head;
    let (front, back) = (unit(6) * 3.0, unit(7) * 3.0);

    // the far end of the tail swings by one angle, and is itself turned by twice that angle
    let (end_x, end_y) = (head + tail * turn.cos(), tail * turn.sin());
    let (sin, cos) = (turn * 2.0).sin_cos();
    let p = |x: f32, y: f32| pt(x as f64, y as f64);
    let at_end = |x: f32, y: f32| p(x * cos - y * sin + end_x, x * sin + y * cos + end_y);

    let mut o = Outline::new();
    o.move_to(p(0.0, 0.0));
    o.line_to(p(head + barb, 3.0));
    o.line_to(p(head, front));
    o.curve_to(p(head + tail * upper_pull, front), at_end(-tail * upper_pull, back), at_end(0.0, back));
    o.line_to(at_end(0.0, -back));
    o.curve_to(at_end(-tail * lower_pull, -back), p(head + tail * lower_pull, -front), p(head, -front));
    o.line_to(p(head + barb, -3.0));
    o.close();

    // turn it so that the middle of the tail's end is where the user wants it
    let angle = dy.atan2(dx) - end_y.atan2(end_x);
    o.transformed(&Affine::place((length * side / total) as f64, angle as f64, (head_x * side) as f64, (head_y * side) as f64))
}
