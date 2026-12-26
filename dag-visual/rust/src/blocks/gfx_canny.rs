//! Canny: thin, connected outlines. Weak edges are kept only when they lead to a strong one.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let (weak, strong) = (c.float(1) * 0.004, c.float(2) * 0.004);
    let (weak, strong) = (weak.min(strong), weak.max(strong));
    let mut px: Vec<[f32; 4]> = src.px.iter().map(|p| premultiply(*p).map(|v| v / 255.0)).collect();
    soften(&mut px, w, h, c.float(0));
    // The slope in the channel where it is steepest, so that edges between equally bright colours count too.
    let at = |x: i32, y: i32| px[(y.clamp(0, h - 1) * w + x.clamp(0, w - 1)) as usize];
    let mut slope = vec![[0.0f32; 3]; px.len()];
    for y in 0..h {
        for x in 0..w {
            let n = [at(x - 1, y - 1), at(x, y - 1), at(x + 1, y - 1), at(x - 1, y), at(x + 1, y), at(x - 1, y + 1), at(x, y + 1), at(x + 1, y + 1)];
            let mut best = [0.0f32; 3];
            for k in 0..4 {
                let gx = (n[2][k] + 2.0 * n[4][k] + n[7][k] - n[0][k] - 2.0 * n[3][k] - n[5][k]) * 0.25;
                let gy = (n[5][k] + 2.0 * n[6][k] + n[7][k] - n[0][k] - 2.0 * n[1][k] - n[2][k]) * 0.25;
                let m = gx.hypot(gy);
                if m > best[0] {
                    best = [m, gx, gy];
                }
            }
            slope[(y * w + x) as usize] = best;
        }
    }
    let steep = |x: i32, y: i32| if x < 0 || y < 0 || x >= w || y >= h { 0.0 } else { slope[(y * w + x) as usize][0] };
    // 1 = weak, 2 = part of a line.
    let mut mark = vec![0u8; px.len()];
    let mut todo = Vec::new();
    for y in 0..h {
        for x in 0..w {
            let i = (y * w + x) as usize;
            let [m, gx, gy] = slope[i];
            if m < weak || m <= 0.0 {
                continue;
            }
            // Keep the pixel only when it is the top of the ridge across the edge.
            let (dx, dy) = (gx / m, gy / m);
            let step = |v: f32| if v > 0.3827 { 1 } else if v < -0.3827 { -1 } else { 0 };
            let (i1, j1) = (step(dx), step(dy));
            if m > steep(x - i1, y - j1) && m >= steep(x + i1, y + j1) {
                mark[i] = 1;
                if m >= strong {
                    mark[i] = 2;
                    todo.push((x, y));
                }
            }
        }
    }
    while let Some((x, y)) = todo.pop() {
        for j in (y - 1).max(0)..=(y + 1).min(h - 1) {
            for i in (x - 1).max(0)..=(x + 1).min(w - 1) {
                let k = (j * w + i) as usize;
                if mark[k] == 1 {
                    mark[k] = 2;
                    todo.push((i, j));
                }
            }
        }
    }
    let (line, back) = (c.pixel(3), c.pixel(4));
    Ok(Bitmap { w, h, px: mark.iter().map(|m| if *m == 2 { line } else { back }).collect() }.into())
}
