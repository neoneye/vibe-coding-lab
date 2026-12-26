//! Deform: pushes the pixels of the first image around as told by the colours of the second.
use crate::blocks::gfx_transform::sample::{Sampler, TILE};
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

/// Which colours of the map give the x and y displacement.
struct Source {
    /// x is the average of two channels, or one channel twice.
    x: (usize, usize),
    y: Option<usize>,
}

fn source(mode: usize) -> Source {
    const R: usize = 0;
    const G: usize = 1;
    const B: usize = 2;
    let (x, y) = match mode {
        0 => ((R, R), Some(G)),
        1 => ((R, R), Some(B)),
        2 => ((G, G), Some(B)),
        3 => ((R, G), None),
        4 => ((R, B), None),
        5 => ((G, B), None),
        6 => ((R, R), None),
        7 => ((G, G), None),
        _ => ((B, B), None),
    };
    Source { x, y }
}

#[inline(always)]
fn rgb(p: Pixel) -> [u8; 3] {
    [p.r, p.g, p.b]
}

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (image, map) = (inputs[0], inputs[1]);
    if image.w != map.w || image.h != map.h {
        return Err("Deform needs two images of the same size.".into());
    }
    let amount = remap(c.float(0), -100.0, 100.0, -255.0, 255.0);
    let direction = remap(c.float(1), -180.0, 180.0, -1.0, 1.0);
    let adjust_x = remap(c.float(2), -100.0, 100.0, -32.0, 32.0);
    let adjust_y = remap(c.float(3), -100.0, 100.0, -32.0, 32.0);
    let mode = c.item(4);
    let from = source(mode);
    let pair = from.x.0 != from.x.1;
    let n = image.w as usize * image.h as usize;
    let map = &map.px[..n];

    // The average displacement is taken out, so that the image as a whole doesn't move.
    // (With two channels for x, the average and the pixels are scaled differently.)
    let single: [f32; 256] = std::array::from_fn(|v| v as f32 / 127.5 - 1.0);
    let (mut sum_x, mut sum_y) = (0.0f32, 0.0f32);
    match (pair, from.y) {
        (true, _) => {
            let sums: Vec<f32> = (0..511).map(|v| v as f32 / 255.0 - 1.0).collect();
            for &p in map {
                let q = rgb(p);
                sum_x += sums[q[from.x.0] as usize + q[from.x.1] as usize];
            }
        }
        (false, Some(y)) => {
            for &p in map {
                let q = rgb(p);
                sum_x += single[q[from.x.0] as usize];
                sum_y += single[q[y] as usize];
            }
        }
        (false, None) => {
            for &p in map {
                sum_x += single[rgb(p)[from.x.0] as usize];
            }
        }
    }
    let bias_x = -sum_x / n as f32;
    let bias_y = -sum_y / n as f32;

    let rads = (direction as f64 * std::f64::consts::PI) as f32;
    let (sin, cos) = (rads.sin(), rads.cos());
    let table_x: Vec<f32> = (0..511)
        .map(|v| {
            let value = if pair { v as f32 / 127.5 } else { (v / 2) as f32 / 127.5 };
            value - 1.0 + bias_x
        })
        .collect();
    let table_y: [f32; 256] = std::array::from_fn(|v| if from.y.is_some() { single[v] + bias_y } else { 0.0 });
    let channel_y = from.y.unwrap_or(0);

    let s = Sampler::new(image, 0);
    let mut out = Bitmap::new(image.w, image.h);
    let w = out.w as usize;
    for (y, (row, map_row)) in out.px.chunks_exact_mut(w).zip(map.chunks_exact(w)).enumerate() {
        for (x, (d, &p)) in row.iter_mut().zip(map_row).enumerate() {
            let q = rgb(p);
            let dx = table_x[q[from.x.0] as usize + q[from.x.1] as usize];
            let dy = table_y[q[channel_y] as usize];
            let px = (dx * cos - dy * sin) * amount - adjust_x;
            let py = (dx * sin + dy * cos) * amount - adjust_y;
            *d = s.bilinear::<TILE>(x as f32 + px, y as f32 + py);
        }
    }
    Ok(out.into())
}
