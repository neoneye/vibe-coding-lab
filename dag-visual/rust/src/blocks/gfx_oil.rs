//! Oil Paint: brush strokes laid along the shapes of the picture, broad ones first and fine ones where it needs them.
use super::tools::*;
use crate::ctx::*;

/// The direction of the shapes at every fourth pixel, as the double angle.
fn flow(px: &[Rgba], w: i32, h: i32, radius: f32) -> impl Fn(f32, f32) -> (f32, f32) {
    let mut l: Vec<[f32; 1]> = px.iter().map(|p| [tone(*p)]).collect();
    soften(&mut l, w, h, 1.5);
    let at = |x: i32, y: i32| l[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
    let (gw, gh) = (w / 4 + 1, h / 4 + 1);
    let mut g: Vec<[f32; 4]> = (0..gw * gh)
        .map(|i| {
            let (x, y) = (i % gw * 4, i / gw * 4);
            let (dx, dy) = (at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2));
            // the blur keeps only positive numbers, so the two signs go separately
            let (a, b) = (dx * dx - dy * dy, 2.0 * dx * dy);
            [a.max(0.0), (-a).max(0.0), b.max(0.0), (-b).max(0.0)]
        })
        .collect();
    soften(&mut g, gw, gh, radius * 0.25);
    move |x, y| {
        let q = sample(&g, gw, gh, x * 0.25, y * 0.25);
        // across the steepest direction
        let a = (q[2] - q[3]).atan2(q[0] - q[1]) * 0.5 + std::f32::consts::FRAC_PI_2;
        let (s, c) = a.sin_cos();
        (c, s)
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let brush = c.float(0).max(2.0);
    let length = c.float(1) * 0.01;
    let detail = c.float(2) * 0.01;
    let vary = c.float(3) * 0.01;
    let thick = c.float(4) * 0.01;
    let bristle = c.float(5) * 0.01;
    let turn = c.float(6);
    let seed = c.int(7);
    let mut r = Rng::new(seed);
    let px = to_floats(src);
    let along = flow(&px, w, h, brush * 1.5);
    let mut paint = px.clone();
    soften(&mut paint, w, h, brush);
    let mut z = vec![0.0f32; px.len()];
    let mut near: Vec<(f32, f32, f32)> = Vec::new();
    let layers = 1 + (detail * 3.0).ceil().clamp(0.0, 3.0) as i32;
    for n in 0..layers {
        let size = (brush * 0.5f32.powi(n)).max(1.2);
        if n > 0 && size < 1.3 {
            break;
        }
        let mut look = px.clone();
        soften(&mut look, w, h, size * 0.45);
        let step = (size * 0.85).max(2.0);
        let (cols, rows) = ((w as f32 / step) as i32 + 1, (h as f32 / step) as i32 + 1);
        // strokes in random order, or the last ones would all lie on top
        let mut order: Vec<i32> = (0..cols * rows).collect();
        for i in (1..order.len()).rev() {
            order.swap(i, r.below(i as i32 + 1) as usize);
        }
        // a fine brush only touches what the broad one missed
        let limit = if n == 0 { -1.0 } else { 34.0 * (1.15 - detail) + 6.0 };
        // which places need a stroke is asked of the paint below this layer, so each stroke can be planned by itself
        let below = paint.clone();
        for i in order {
            let mut r = Rng::new(hash(seed.wrapping_add(n), i, 3) as i32);
            let (x, y) = (((i % cols) as f32 + r.unit()) * step, ((i / cols) as f32 + r.unit()) * step);
            let target = sample(&look, w, h, x, y);
            let now = sample(&below, w, h, x, y);
            let off = (0..3).map(|k| (target[k] - now[k]).abs()).sum::<f32>();
            if off < limit {
                continue;
            }
            let shade = (r.unit() - 0.5) * vary * 60.0;
            let hue = [r.unit() - 0.5, r.unit() - 0.5, r.unit() - 0.5].map(|v| v * vary * 30.0);
            let pen: Rgba = std::array::from_fn(|k| if k == 3 { target[3] } else { (target[k] + shade + hue[k]).clamp(0.0, target[3]) });
            // the stroke follows the shape until the colour no longer fits
            let half = size * 0.5 * (0.8 + 0.4 * r.unit());
            let hop = size * 0.7;
            let most = 1 + (length * 9.0 * (0.6 + 0.8 * r.unit())) as i32;
            let mut points = vec![(x, y)];
            let (mut qx, mut qy) = (x, y);
            let mut old: Option<(f32, f32)> = None;
            for _ in 0..most {
                let (mut dx, mut dy) = along(qx, qy);
                if turn != 0.0 {
                    let (s, c) = turn.to_radians().sin_cos();
                    (dx, dy) = (dx * c - dy * s, dx * s + dy * c);
                }
                match old {
                    Some(o) if o.0 * dx + o.1 * dy < 0.0 => (dx, dy) = (-dx, -dy),
                    None if r.next() & 1 == 0 => (dx, dy) = (-dx, -dy),
                    _ => {}
                }
                qx += dx * hop;
                qy += dy * hop;
                if qx < -size || qy < -size || qx > w as f32 + size || qy > h as f32 + size {
                    break;
                }
                let t = sample(&look, w, h, qx, qy);
                if points.len() > 2 && (0..3).map(|k| (t[k] - target[k]).abs()).sum::<f32>() > 70.0 {
                    break;
                }
                old = Some((dx, dy));
                points.push((qx, qy));
            }
            let id = r.next() as i32;
            let whole = (points.len() - 1) as f32 * hop + half;
            let low = |f: fn(&(f32, f32)) -> f32| points.iter().map(f).fold(f32::MAX, f32::min) - half - 1.0;
            let high = |f: fn(&(f32, f32)) -> f32| points.iter().map(f).fold(f32::MIN, f32::max) + half + 1.0;
            let (x0, x1) = ((low(|p| p.0) as i32).max(0), (high(|p| p.0) as i32).min(w - 1));
            let (y0, y1) = ((low(|p| p.1) as i32).max(0), (high(|p| p.1) as i32).min(h - 1));
            // the hairs of the brush: each leaves its own amount of paint
            let hairs: Vec<f32> = (0..18).map(|k| unit(hash(id, k, 5))).collect();
            // for each pixel the nearest place on the stroke: squared distance, way along it, and way across
            let wide = (x1 - x0 + 1).max(0) as usize;
            near.clear();
            near.resize(wide * (y1 - y0 + 1).max(0) as usize, (f32::MAX, 0.0, 0.0));
            for (k, q) in points.windows(2).enumerate() {
                let (dx, dy) = ((q[1].0 - q[0].0) / hop, (q[1].1 - q[0].1) / hop);
                let reach = half + 1.0;
                for yy in ((q[0].1.min(q[1].1) - reach) as i32).max(y0)..=((q[0].1.max(q[1].1) + reach) as i32).min(y1) {
                    for xx in ((q[0].0.min(q[1].0) - reach) as i32).max(x0)..=((q[0].0.max(q[1].0) + reach) as i32).min(x1) {
                        let best = &mut near[(yy - y0) as usize * wide + (xx - x0) as usize];
                        let (fx, fy) = (xx as f32, yy as f32);
                        let (ex, ey) = (fx - q[0].0, fy - q[0].1);
                        let t = (ex * dx + ey * dy).clamp(0.0, hop);
                        let (gx, gy) = (ex - dx * t, ey - dy * t);
                        let d = gx * gx + gy * gy;
                        if d < best.0 {
                            *best = (d, k as f32 * hop + t, gy * dx - gx * dy);
                        }
                    }
                }
            }
            for yy in y0..=y1 {
                for xx in x0..=x1 {
                    let best = near[(yy - y0) as usize * wide + (xx - x0) as usize];
                    if best.0 >= (half + 0.5) * (half + 0.5) {
                        continue;
                    }
                    let d = best.0.sqrt();
                    let across = (best.2 / half + 1.0) * 8.0;
                    let k = (across.max(0.0) as usize).min(16);
                    let hair = hairs[k] + (hairs[k + 1] - hairs[k]) * (across - k as f32).clamp(0.0, 1.0);
                    let t = best.1 / whole;
                    // towards the end the brush runs dry and the hairs show
                    let dry = 1.0 - smooth(0.55, 1.05, t + hair * 0.35 * bristle) * bristle.min(1.0);
                    let cover = (half + 0.5 - d).clamp(0.0, 1.0) * dry;
                    if cover <= 0.0 {
                        continue;
                    }
                    let i = (yy * w + xx) as usize;
                    let own = lit(pen, 1.0 + (hair - 0.5) * 0.22 * bristle);
                    paint[i] = blend(paint[i], own, cover);
                    // paint piles up at the sides of a stroke
                    let rim = (d / half).powi(4) * 0.5;
                    let height = (0.5 + hair * bristle * 0.8 + rim) * size.sqrt() * 0.5;
                    z[i] += (z[i] * 0.35 + height - z[i]) * cover;
                }
            }
        }
    }
    if thick > 0.0 {
        z.iter_mut().for_each(|v| *v *= thick);
        for (p, l) in paint.iter_mut().zip(relief(&z, w, h, 315.0, false)) {
            *p = lit(*p, 1.0 + (l - 1.0) * 0.8);
        }
    }
    Ok(to_bitmap(w, h, &paint).into())
}
