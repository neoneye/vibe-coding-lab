//! Disco: a grid of dots whose size follows the brightness of the input.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// Collects dots of a few radii and paints their union, each pixel once.
pub(super) struct Dots {
    w: i32,
    h: i32,
    /// For every pixel, how far a span starting there reaches.
    reach: Vec<i32>,
    /// Per radius, the half width of each row of the dot, from -radius to radius.
    shapes: Vec<Vec<i32>>,
}

/// Half widths of a filled Bresenham circle, row by row.
fn circle(radius: i32) -> Vec<i32> {
    let mut rows = vec![0; 2 * radius as usize + 1];
    let mut put = |dy: i32, half: i32| {
        if let Some(r) = rows.get_mut((dy + radius) as usize) {
            *r = (*r).max(half);
        }
    };
    let (mut i, mut j, mut d) = (-1, radius, 1 - radius);
    let (mut delta_e, mut delta_se) = (-1, 3 - 2 * radius);
    while j > i {
        delta_e += 2;
        i += 1;
        if d < 0 {
            d += delta_e;
            delta_se += 2;
        } else {
            d += delta_se;
            delta_se += 4;
            j -= 1;
        }
        put(j, i);
        put(-j, i);
        put(i, j);
        put(-i, j);
    }
    rows
}

impl Dots {
    pub(super) fn new(w: i32, h: i32) -> Dots {
        Dots { w, h, reach: vec![0; w as usize * h as usize], shapes: Vec::new() }
    }

    /// Adds a dot centred at (x, y), which must be inside the image.
    pub(super) fn add(&mut self, x: i32, y: i32, radius: i32) {
        // a dot this big covers the whole image anyway
        let radius = radius.min(self.w + self.h);
        if radius < 1 {
            return;
        }
        if self.shapes.len() <= radius as usize {
            self.shapes.resize(radius as usize + 1, Vec::new());
        }
        if self.shapes[radius as usize].is_empty() {
            self.shapes[radius as usize] = circle(radius);
        }
        let shape = &self.shapes[radius as usize];
        let top = y - radius;
        let first = (-top).max(0) as usize;
        let last = (self.h - top).clamp(0, 2 * radius + 1) as usize;
        for row in first..last {
            let half = shape[row];
            let from = (x - half).max(0);
            let to = (x + half).min(self.w);
            if from < to {
                let e = &mut self.reach[(top + row as i32) as usize * self.w as usize + from as usize];
                *e = (*e).max(to);
            }
        }
    }

    pub(super) fn paint(&self, out: &mut Bitmap, color: Pixel) {
        for (row, reach) in out.px.chunks_exact_mut(self.w as usize).zip(self.reach.chunks_exact(self.w as usize)) {
            let mut end = 0;
            for (x, (d, &r)) in row.iter_mut().zip(reach).enumerate() {
                end = end.max(r);
                if (x as i32) < end {
                    *d = color;
                }
            }
        }
    }
}

/// Calls `dot` for every grid point inside the image. The grid starts at the image centre and is
/// spanned by the steps `a` and `b`.
pub(super) fn grid(w: i32, h: i32, a: (f32, f32), b: (f32, f32), spread: f32, mut dot: impl FnMut(i32, i32)) {
    let (w2, h2) = (w / 2, h / 2);
    let diagonal = ((w2 as f32) * (w2 as f32) + (h2 as f32) * (h2 as f32)).sqrt();
    let n = ((diagonal * 2.0 / spread + 3.0).ceil() as i32).clamp(0, 4 * MAX_SIZE);
    let mut visit = |x: i32, y: i32| {
        if x >= 0 && y >= 0 && x < w && y < h {
            dot(x, y);
        }
    };
    let offsets: Vec<(i32, i32)> = (0..n).map(|i| ((i as f32 * a.0) as i32, (i as f32 * a.1) as i32)).collect();
    let mut line = |ox: i32, oy: i32| {
        for &(x, y) in &offsets {
            visit(ox.saturating_add(x), oy.saturating_add(y));
            visit(ox.saturating_sub(x), oy.saturating_sub(y));
        }
    };
    for i in 0..n {
        let x = (i as f32 * b.0) as i32;
        let y = (i as f32 * b.1) as i32;
        line(w2.saturating_add(x), h2.saturating_add(y));
        line(w2.saturating_sub(x), h2.saturating_sub(y));
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let hexagon = c.item(0) == 0;
    let angle = remap(c.float(1), -180.0, 180.0, 0.0, 2.0);
    let mut spread = c.float(2);
    if spread < 5.0 {
        spread = 5.0;
    }
    let mut size = c.float(3);
    if size < 2.0 {
        size = 2.0;
    }

    // dot radius for every brightness sum: none, then a ramp up to the full size
    let limit = (100.0 - c.float(6)) / 100.0;
    let hardness = (100.0 - c.float(7)) / 100.0;
    let width = (765.0 * hardness) as i32;
    let start = (765i32.saturating_sub(width) as f32 * limit) as i32;
    let mut radius = [0i32; 766];
    for (i, r) in radius.iter_mut().enumerate() {
        let i = i as i32;
        let t = if i <= start {
            0.0
        } else if i > start.saturating_add(width) {
            1.0
        } else {
            (i - start) as f32 / width as f32
        };
        *r = (t * size) as i32;
    }

    let rads = (angle as f64 * std::f64::consts::PI) as f32;
    let turn = (std::f64::consts::PI / if hexagon { 3.0 } else { 2.0 }) as f32;
    let other = rads + turn;
    let a = (rads.cos() * spread, rads.sin() * spread);
    let b = (other.cos() * spread, other.sin() * spread);

    let mut dots = Dots::new(src.w, src.h);
    grid(src.w, src.h, a, b, spread, |x, y| {
        let p = src.at(x, y);
        dots.add(x, y, radius[p.r as usize + p.g as usize + p.b as usize]);
    });
    let mut out = Bitmap::filled(src.w, src.h, c.pixel(4));
    dots.paint(&mut out, c.pixel(5));
    Ok(out.into())
}
