//! Flow: smears noise or a picture along flowing lines, which gives hair, brushed metal or a painted sky.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let (w, h, picture) = canvas(c)?;
    let field = c.item(2);
    let size = c.float(3).max(8.0);
    let length = c.float(4).clamp(0.0, 200.0);
    let grain = c.float(5).max(1.0);
    let strands = c.float(6) * 0.01;
    let turn = c.float(7).to_radians();
    let (one, two) = (color(c, 8), color(c, 9));
    let seed = c.int(10);
    let px = picture.as_ref().map(|p| to_floats(p));
    let edges = if let (Some(px), 1) = (&px, field) {
        // the direction of the shapes in the picture, as a double angle in four positive parts
        let mut l: Vec<[f32; 1]> = px.iter().map(|p| [tone(*p)]).collect();
        soften(&mut l, w, h, 1.5);
        let at = |x: i32, y: i32| l[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize][0];
        let (gw, gh) = (w / 4 + 1, h / 4 + 1);
        let mut g: Vec<[f32; 4]> = (0..gw * gh)
            .map(|i| {
                let (x, y) = (i % gw * 4, i / gw * 4);
                let (dx, dy) = (at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2));
                let (a, b) = (dx * dx - dy * dy, 2.0 * dx * dy);
                [a.max(0.0), (-a).max(0.0), b.max(0.0), (-b).max(0.0)]
            })
            .collect();
        soften(&mut g, gw, gh, size * 0.05);
        Some((g, gw, gh))
    } else {
        None
    };
    let (mx, my) = (w as f32 * 0.5, h as f32 * 0.5);
    let k = 1.0 / size;
    let angle = coarse(w, h, 4, |x, y| {
        let a = match (&edges, field) {
            (Some((g, gw, gh)), _) => {
                let q = sample(g, *gw, *gh, x * 0.25, y * 0.25);
                (q[2] - q[3]).atan2(q[0] - q[1]) * 0.5 + std::f32::consts::FRAC_PI_2
            }
            (_, 2) => (y - my).atan2(x - mx) + std::f32::consts::FRAC_PI_2,
            (_, 3) => 0.0,
            _ => layers(seed + 5, x * k, y * k, 4096, 4096, 2, 0.4) * 3.6,
        } + turn;
        // the double angle can be mixed without a jump, since a line has no front
        let (s, c) = (a * 2.0).sin_cos();
        [c, s]
    });
    let way: Vec<(f32, f32)> = (0..w * h)
        .map(|i| {
            let [c, s] = angle(i % w, i / w);
            let (s, c) = (s.atan2(c) * 0.5).sin_cos();
            (c, s)
        })
        .collect();
    // every grain gets its own brightness
    let cell = 1.0 / grain;
    let dots: Vec<f32> = (0..w * h).map(|i| unit(hash(seed, ((i % w) as f32 * cell) as i32, ((i / w) as f32 * cell) as i32))).collect();
    let hop = (length / 24.0).clamp(1.0, 3.5);
    let steps = (length * 0.5 / hop).ceil() as i32;
    let mut out = Vec::with_capacity(dots.len());
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let mut sum = dots[i];
            let mut tint = px.as_ref().map_or([0.0; 4], |p| p[i]);
            let mut n = 1.0;
            for sign in [1.0f32, -1.0] {
                let (mut fx, mut fy) = (x as f32 + 0.5, y as f32 + 0.5);
                let (mut ox, mut oy) = (way[i].0 * sign, way[i].1 * sign);
                for _ in 0..steps {
                    fx += ox * hop;
                    fy += oy * hop;
                    if fx < 0.0 || fy < 0.0 || fx >= w as f32 || fy >= h as f32 {
                        break;
                    }
                    let j = fy as usize * w as usize + fx as usize;
                    sum += dots[j];
                    n += 1.0;
                    if let Some(p) = &px {
                        (0..4).for_each(|k| tint[k] += p[j][k]);
                    }
                    let (dx, dy) = way[j];
                    let same = if dx * ox + dy * oy < 0.0 { -1.0 } else { 1.0 };
                    (ox, oy) = (dx * same, dy * same);
                }
            }
            // the mean of many grains is nearly gray, so the contrast is brought back
            let v = (sum / n - 0.5) * (n / grain.max(1.0)).max(1.0).sqrt() * 1.5;
            out.push(if px.is_some() { lit(tint.map(|t| t / n), 1.0 + v * strands * 0.6) } else { blend(one, two, (0.5 + v * strands * 0.7).clamp(0.0, 1.0)) });
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
