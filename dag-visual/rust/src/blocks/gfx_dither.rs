//! Dither: few colours, mixed by the eye from neighbouring dots.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

fn hex(list: &[u32]) -> Vec<[f32; 3]> {
    list.iter().map(|c| [(c >> 16 & 255) as f32, (c >> 8 & 255) as f32, (c & 255) as f32]).collect()
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let method = c.item(1);
    let block = c.int(2).clamp(1, 64);
    let strength = c.float(3) * 0.01;
    let count = c.int(4).clamp(2, 64) as usize;
    let punch = 1.0 + c.float(5) * 0.01;
    let rgb = |i: usize| {
        let p = c.pixel(i);
        [p.r as f32, p.g as f32, p.b as f32]
    };
    let colors = match c.item(0) {
        0 => vec![rgb(6), rgb(7)],
        1 => (0..count.min(16)).map(|i| blend(rgb(6), rgb(7), i as f32 / (count.min(16) - 1) as f32)).collect(),
        2 => main_colors(src, count),
        3 => hex(&[0x0f380f, 0x306230, 0x8bac0f, 0x9bbc0f]),
        4 => hex(&[0x000000, 0xffffff, 0x813338, 0x75cec8, 0x8e3c97, 0x56ac4d, 0x2e2c9b, 0xedf171, 0x8e5029, 0x553800, 0xc46c71, 0x4a4a4a, 0x7b7b7b, 0xa9ff9f, 0x706deb, 0xb2b2b2]),
        5 => hex(&[0x000000, 0x0000aa, 0x00aa00, 0x00aaaa, 0xaa0000, 0xaa00aa, 0xaa5500, 0xaaaaaa, 0x555555, 0x5555ff, 0x55ff55, 0x55ffff, 0xff5555, 0xff55ff, 0xffff55, 0xffffff]),
        6 => hex(&[0x000000, 0x55ffff, 0xff55ff, 0xffffff]),
        _ => hex(&[0x000000, 0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff, 0x00ffff, 0xffffff]),
    };
    let (gw, gh) = (((w + block - 1) / block) as usize, ((h + block - 1) / block) as usize);
    // the mean of every block of pixels
    let mut grid = vec![[0.0f32; 4]; gw * gh];
    for y in 0..h {
        for x in 0..w {
            let p = premultiply(src.px[(y * w + x) as usize]);
            let q = &mut grid[(y / block) as usize * gw + (x / block) as usize];
            (0..4).for_each(|i| q[i] += p[i]);
        }
    }
    let mut show = vec![Pixel::default(); gw * gh];
    // how far apart the colours are, which is how strong an even pattern must be
    let step = {
        let mut sum = 0.0;
        for (i, a) in colors.iter().enumerate() {
            let near = colors.iter().enumerate().filter(|(j, _)| *j != i).map(|(_, b)| (0..3).map(|k| (a[k] - b[k]).abs()).fold(0.0, f32::max)).fold(f32::MAX, f32::min);
            sum += if near == f32::MAX { 0.0 } else { near };
        }
        sum / colors.len() as f32
    };
    let bayer = |x: usize, y: usize| {
        let mut v = 0;
        for b in 0..3 {
            let (i, j) = (x >> b & 1, y >> b & 1);
            v = v << 2 | (i ^ j) << 1 | j;
        }
        (v as f32 + 0.5) / 64.0 - 0.5
    };
    const FLOYD: &[(i32, i32, f32)] = &[(1, 0, 7.0 / 16.0), (-1, 1, 3.0 / 16.0), (0, 1, 5.0 / 16.0), (1, 1, 1.0 / 16.0)];
    const ATKINSON: &[(i32, i32, f32)] = &[(1, 0, 0.125), (2, 0, 0.125), (-1, 1, 0.125), (0, 1, 0.125), (1, 1, 0.125), (0, 2, 0.125)];
    let spread = if method == 0 { FLOYD } else { ATKINSON };
    let area = |x: usize, y: usize| ((block.min(w - x as i32 * block)) * (block.min(h - y as i32 * block))) as f32;
    let mut wrong = vec![[0.0f32; 3]; gw * gh];
    for y in 0..gh {
        // every other line runs backwards, which avoids slanted worms
        let back = y & 1 == 1;
        for n in 0..gw {
            let x = if back { gw - 1 - n } else { n };
            let i = y * gw + x;
            let q = grid[i].map(|v| v / area(x, y));
            if q[3] < 127.5 {
                continue;
            }
            let own: [f32; 3] = std::array::from_fn(|k| (127.5 + (q[k] * 255.0 / q[3] - 127.5) * punch).clamp(0.0, 255.0));
            let want: [f32; 3] = match method {
                0 | 1 => std::array::from_fn(|k| own[k] + wrong[i][k] * strength),
                2 => own.map(|v| v + bayer(x, y) * step * strength),
                3 => own.map(|v| v + (unit(hash(5, x as i32, y as i32)) - 0.5) * step * strength),
                _ => own,
            };
            let found = colors[closest(&colors, want.map(|v| v.clamp(0.0, 255.0)))];
            show[i] = Pixel { r: byte(found[0]), g: byte(found[1]), b: byte(found[2]), a: 255 };
            if method < 2 {
                let e: [f32; 3] = std::array::from_fn(|k| (want[k] - found[k]).clamp(-160.0, 160.0));
                for &(dx, dy, k) in spread {
                    let (px, py) = (x as i32 + if back { -dx } else { dx }, y + dy as usize);
                    if px >= 0 && (px as usize) < gw && py < gh {
                        let t = &mut wrong[py * gw + px as usize];
                        (0..3).for_each(|j| t[j] += e[j] * k);
                    }
                }
            }
        }
    }
    let px = (0..w * h).map(|i| show[(i / w / block) as usize * gw + (i % w / block) as usize]).collect();
    Ok(Bitmap { w, h, px }.into())
}
