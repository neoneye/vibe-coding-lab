//! Halftone: shades of colour made of dots or lines that vary in size, as in print.
use super::tools::*;
use crate::ctx::*;

/// How many places of a cell are darker than a level, so that a tone covers exactly its share of the paper.
struct Screen {
    shape: usize,
    ranks: Vec<f32>,
}
impl Screen {
    fn raw(shape: usize, u: f32, v: f32) -> f32 {
        let t = std::f32::consts::TAU;
        match shape {
            0 => 0.5 + 0.25 * ((u * t).cos() + (v * t).cos()),
            1 => 0.5 + 0.5 * (v * t).cos(),
            2 => 1.0 - (u - u.floor() - 0.5).abs() - (v - v.floor() - 0.5).abs(),
            _ => {
                let (a, b) = ((u - u.floor() - 0.5).abs(), (v - v.floor() - 0.5).abs());
                1.0 - 2.0 * a.max(b)
            }
        }
    }
    fn new(shape: usize) -> Screen {
        let mut all: Vec<f32> = (0..64 * 64).map(|i| Screen::raw(shape, (i % 64) as f32 / 64.0 + 0.0078, (i / 64) as f32 / 64.0 + 0.0078)).collect();
        all.sort_unstable_by(f32::total_cmp);
        let n = all.len();
        let ranks = (0..=256).map(|k| 1.0 - all.partition_point(|v| *v < k as f32 / 256.0) as f32 / n as f32).collect();
        Screen { shape, ranks }
    }
    /// 0 where ink comes first and 1 where it comes last.
    #[inline(always)]
    fn at(&self, u: f32, v: f32) -> f32 {
        let q = (Screen::raw(self.shape, u, v).clamp(0.0, 1.0)) * 255.99;
        let i = q as usize;
        self.ranks[i] + (self.ranks[i + 1] - self.ranks[i]) * (q - i as f32)
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let size = c.float(0).max(2.0);
    let mode = c.item(1);
    let turn = c.float(3);
    let punch = 1.0 + c.float(4) * 0.02;
    let shift = c.float(5);
    let (ink, paper) = (color(c, 6), color(c, 7));
    let screen = Screen::new(c.item(2));
    let mut px = to_floats(src);
    soften(&mut px, w, h, size * 0.22);
    // each ink has its own angle, which avoids coarse patterns where the inks meet
    let inks: Vec<(f32, Rgba, (f32, f32))> = if mode == 0 {
        vec![
            (0.0, [255.0, 232.0, 20.0, 255.0], (0.6, -0.8)),
            (15.0, [0.0, 158.0, 226.0, 255.0], (-0.9, 0.3)),
            (75.0, [226.0, 20.0, 126.0, 255.0], (0.7, 0.7)),
            (45.0, [28.0, 26.0, 28.0, 255.0], (0.0, 0.0)),
        ]
    } else {
        vec![(45.0, ink, (0.0, 0.0))]
    };
    let turns: Vec<(f32, f32)> = inks.iter().map(|i| (i.0 + turn).to_radians().sin_cos()).collect();
    // how fast the pattern changes from one pixel to the next
    let edge = (2.2 / size).min(1.0);
    let bend = |v: f32| (0.5 + (v - 0.5) * punch).clamp(0.0, 1.0);
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let mut p = paper;
            for (n, (i, t)) in inks.iter().zip(&turns).enumerate() {
                let (dx, dy) = (i.2 .0 * shift, i.2 .1 * shift);
                let (fx, fy) = (x as f32 + 0.5 - dx, y as f32 + 0.5 - dy);
                let q = if shift == 0.0 || mode != 0 { px[(y * w + x) as usize] } else { sample(&px, w, h, x as f32 - dx, y as f32 - dy) };
                let amount = if mode == 0 {
                    let white = 255.0 - q[3];
                    let k = [q[0], q[1], q[2]].map(|v| 1.0 - (v + white) / 255.0);
                    let black = k[0].min(k[1]).min(k[2]);
                    let black = black * black;
                    let own = |v: f32| ((v - black) / (1.0 - black).max(0.01)).clamp(0.0, 1.0);
                    bend([own(k[2]), own(k[0]), own(k[1]), black][n])
                } else {
                    bend(1.0 - tone(q))
                };
                let (u, v) = ((fx * t.1 + fy * t.0) / size, (fy * t.1 - fx * t.0) / size);
                let rank = screen.at(u, v);
                // no ink at all for white and full ink for black, in spite of the soft edge
                let cover = ((amount * (1.0 + edge) - rank - edge * 0.5) / edge + 0.5).clamp(0.0, 1.0);
                if cover > 0.0 {
                    p = if mode == 0 {
                        let f: Rgba = std::array::from_fn(|k| if k == 3 { p[3].max(cover * 255.0) } else { p[k] * (1.0 - cover + cover * i.1[k] / 255.0) });
                        f
                    } else {
                        blend(p, over(i.1, p), cover)
                    };
                }
            }
            out.push(p);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
