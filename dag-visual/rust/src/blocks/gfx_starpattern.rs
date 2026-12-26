//! Star Pattern: the star patterns of old tiled walls, drawn from the middles of the edges of a grid.
use super::tools::*;
use crate::ctx::*;
use crate::raster::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let grid = c.item(2);
    let step = c.float(3).max(12.0) as f64;
    let angle = (c.float(4) as f64).clamp(5.0, 85.0).to_radians();
    let width = c.float(5).max(0.0) as f64;
    let rim = c.float(6).max(0.0) as f64;
    let (star, second, ground, band, edge) = (c.color(7), c.color(8), c.color(9), c.color(10), c.color(11));
    let turn = (c.float(12) as f64).to_radians();
    let pi = std::f64::consts::PI;
    // the polygons of one patch of the grid: middle, half of the inner width, number of edges, direction of the first
    let r3 = 3f64.sqrt();
    let (cell, polygons): ([(f64, f64); 2], Vec<(f64, f64, f64, i32, f64)>) = match grid {
        0 => ([(step, 0.0), (0.0, step)], vec![(0.0, 0.0, step * 0.5, 4, 0.0)]),
        1 => ([(step, 0.0), (step * 0.5, step * r3 * 0.5)], vec![(0.0, 0.0, step * 0.5, 6, 0.0)]),
        2 => {
            let e = step / (1.0 + 2f64.sqrt());
            ([(step, 0.0), (0.0, step)], vec![(0.0, 0.0, step * 0.5, 8, 0.0), (step * 0.5, step * 0.5, e * 0.5, 4, pi / 4.0)])
        }
        3 => {
            let e = step / (2.0 + r3);
            let t = e / (2.0 * r3);
            // the triangles between three neighbours point up and down
            ([(step, 0.0), (step * 0.5, step * r3 * 0.5)], vec![(0.0, 0.0, step * 0.5, 12, 0.0), (step * 0.5, step * r3 / 6.0, t, 3, pi / 2.0), (step, step * r3 / 3.0, t, 3, -pi / 2.0)])
        }
        _ => {
            // hexagons, squares and triangles
            let e = step / (1.0 + r3);
            let mut v = vec![(0.0, 0.0, e * r3 * 0.5, 6, 0.0)];
            for k in 0..3 {
                let a = k as f64 * pi / 3.0;
                v.push((step * 0.5 * a.cos(), step * 0.5 * a.sin(), e * 0.5, 4, a));
            }
            let t = e / (2.0 * r3);
            v.push((step * 0.5, step * r3 / 6.0, t, 3, -pi / 2.0));
            v.push((step, step * r3 / 3.0, t, 3, pi / 2.0));
            ([(step, 0.0), (step * 0.5, step * r3 * 0.5)], v)
        }
    };
    let reach = (w as f64).hypot(h as f64) * 0.5 + step * 2.0;
    let (s, k) = turn.sin_cos();
    let put = |x: f64, y: f64| pt(w as f64 * 0.5 + x * k - y * s, h as f64 * 0.5 + x * s + y * k);
    let most = polygons.iter().map(|p| p.3).max().unwrap_or(0);
    let (mut large, mut small) = (Outline::new(), Outline::new());
    let rows = (reach / cell[1].1).ceil() as i32 + 1;
    for j in -rows..=rows {
        let left = cell[1].0 * j as f64;
        let (a, b) = (((-reach - left) / step).floor() as i32 - 1, ((reach - left) / step).ceil() as i32);
        for i in a..=b {
            let (x0, y0) = (left + i as f64 * step, cell[1].1 * j as f64);
            for &(px, py, apothem, n, first) in &polygons {
                let (x, y) = (x0 + px, y0 + py);
                let q = put(x, y);
                let m = apothem * 2.5;
                if q.x < -m || q.y < -m || q.x > w as f64 + m || q.y > h as f64 + m {
                    continue;
                }
                // from the middle of each edge two lines leave at the angle; neighbours meet at the inner corner
                let part = pi / n as f64;
                let inner = apothem * angle.cos() / (angle - part).cos();
                let o = if n == most { &mut large } else { &mut small };
                for e in 0..n {
                    let a = first + e as f64 * 2.0 * part;
                    let p = put(x + apothem * a.cos(), y + apothem * a.sin());
                    if e == 0 { o.move_to(p) } else { o.line_to(p) }
                    let b = a + part;
                    o.line_to(put(x + inner * b.cos(), y + inner * b.sin()));
                }
                o.close();
            }
        }
    }
    let mut bm = crate::buffer::Bitmap::filled(w, h, unpremultiply(ground.map(|v| v * 255.0)));
    let mut canvas = Canvas::y_down(&mut bm);
    canvas.fill(&large, Rule::NonZero, star);
    canvas.fill(&small, Rule::NonZero, second);
    if width > 0.0 {
        large.append(&small);
        if rim > 0.0 {
            canvas.stroke(&large, &Pen::new(width + rim * 2.0), edge);
        }
        canvas.stroke(&large, &Pen::new(width), band);
    }
    Ok(bm.into())
}
