//! Pictures of buffers that aren't pictures (paths and meshes), and small versions of bitmaps.
use crate::blocks::gfx_rasterize::{draw, Look, View};
use crate::buffer::*;
use crate::raster::*;

const BACKGROUND: Pixel = Pixel { r: 46, g: 46, b: 48, a: 255 };
const PAPER: [f32; 4] = [0.93, 0.93, 0.92, 1.0];
/// Can be seen on the background and on the paper colour.
const INK: [f32; 4] = [0.27, 0.6, 0.95, 1.0];
const ALARM: [f32; 4] = [0.85, 0.2, 0.18, 1.0];

/// A bitmap to look at, for any buffer. `size` is the side of the picture for paths and meshes.
pub fn to_bitmap(b: &Buffer, size: i32) -> Bitmap {
    let size = size.clamp(1, 4096);
    match b {
        Buffer::Bitmap(b) => b.clone(),
        Buffer::Path(p) => path_picture(p, size),
        Buffer::Mesh(m) => mesh_picture(m, size),
    }
}

/// The shapes in their own colours, y up. Shapes without colours are light with a blue line.
fn path_picture(path: &Path, size: i32) -> Bitmap {
    let mut out = Bitmap::filled(size, size, BACKGROUND);
    let view = View::square(size, size);
    // a line stays visible in a small picture
    let stroke_width = (DEFAULT_STROKE_WIDTH * view.stroke_scale).max(1.0);
    let look = Look { fill: PAPER, stroke: INK, stroke_width, ignore_style: false, inspect: false };
    if draw(&mut out, path, &view, &look) == 0 {
        cross(&mut out);
    }
    out
}

/// A line from each grid point, in the direction in which the mesh moves it. y grows downwards, as in a bitmap.
fn mesh_picture(m: &Mesh, size: i32) -> Bitmap {
    /// More lines than this in a row can't be told apart.
    const MOST: i32 = 64;
    let mut out = Bitmap::filled(size, size, BACKGROUND);
    let n = m.components as usize;
    if m.sx < 2 || m.sy < 2 || n < 2 || m.data.len() < n * m.sx as usize * m.sy as usize {
        cross(&mut out);
        return out;
    }
    let side = size as f32;
    let zoom = side / 512.0;
    let padding = 40.0 * zoom;
    let place = |share: f32| padding + share * (side - 2.0 * padding);
    let step = |count: i32| (count - 1) / MOST + 1;
    let (step_x, step_y) = (step(m.sx), step(m.sy));
    let reach = |count: i32, step: i32| (512.0 / (count / step) as f32 * 0.8).clamp(10.0, 40.0) * zoom;
    let (reach_x, reach_y) = (reach(m.sx, step_x), reach(m.sy, step_y));

    let (mut lines, mut dots) = (Outline::new(), Outline::new());
    let r = (2.5 * zoom).max(0.8) as f64;
    for y in (0..m.sy).step_by(step_y as usize) {
        for x in (0..m.sx).step_by(step_x as usize) {
            let at = (y as usize * m.sx as usize + x as usize) * n;
            let (from_x, from_y) = (place(x as f32 / (m.sx - 1) as f32), place(y as f32 / (m.sy - 1) as f32));
            let (dx, dy) = (place((m.data[at] + 1.0) * 0.5) - from_x, place((m.data[at + 1] + 1.0) * 0.5) - from_y);
            let length = dx.hypot(dy);
            let (dx, dy) = if length > 0.5 * zoom { (dx / length, dy / length) } else { (0.0, 0.0) };
            let from = pt(from_x as f64, from_y as f64);
            lines.line(from, from + pt((dx * reach_x) as f64, (dy * reach_y) as f64));
            dots.rect(from.x - r, from.y - r, 2.0 * r, 2.0 * r);
        }
    }
    let mut canvas = Canvas::y_down(&mut out);
    canvas.stroke(&lines, &Pen::new((2.0 * zoom).max(0.8) as f64), PAPER);
    canvas.fill(&dots, Rule::NonZero, INK);
    out
}

/// There is nothing to see.
fn cross(out: &mut Bitmap) {
    let (w, h) = (out.w as f64, out.h as f64);
    let mut o = Outline::new();
    o.line(pt(0.0, 0.0), pt(w, h));
    o.line(pt(0.0, h), pt(w, 0.0));
    Canvas::y_down(out).stroke(&o, &Pen::new(w * 0.08), ALARM);
}

/// Box-filtered copy that fits in w x h; colours are weighted by alpha unless `opaque`.
pub fn thumbnail(b: &Bitmap, w: i32, h: i32, opaque: bool) -> Bitmap {
    let s = (w as f32 / b.w as f32).min(h as f32 / b.h as f32).min(1.0);
    let (tw, th) = (((b.w as f32 * s) as i32).max(1), ((b.h as f32 * s) as i32).max(1));
    let mut out = Bitmap::new(tw, th);
    // at most 4 x 4 samples per small pixel keeps this well under a millisecond
    for y in 0..th {
        let (y0, y1) = ((y as i64 * b.h as i64 / th as i64) as i32, (((y + 1) as i64 * b.h as i64 / th as i64) as i32).max(1));
        let sy = ((y1 - y0) / 4).max(1) as usize;
        for x in 0..tw {
            let (x0, x1) = ((x as i64 * b.w as i64 / tw as i64) as i32, (((x + 1) as i64 * b.w as i64 / tw as i64) as i32).max(1));
            let sx = ((x1 - x0) / 4).max(1) as usize;
            let (mut r, mut g, mut bl, mut a, mut n) = (0u32, 0u32, 0u32, 0u32, 0u32);
            for yy in (y0..y1.max(y0 + 1)).step_by(sy) {
                for xx in (x0..x1.max(x0 + 1)).step_by(sx) {
                    let p = b.at(xx, yy);
                    let k = if opaque { 255 } else { p.a as u32 };
                    r += p.r as u32 * k;
                    g += p.g as u32 * k;
                    bl += p.b as u32 * k;
                    a += k;
                    n += 1;
                }
            }
            out.px[(y * tw + x) as usize] = if a == 0 { Pixel::default() } else { Pixel::new((r / a) as i32, (g / a) as i32, (bl / a) as i32, (a / n) as i32) };
        }
    }
    out
}
