//! Main Colors: finds the colours that stand for a picture, and draws it with them or shows them as a card.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let count = c.int(0).clamp(2, 32) as usize;
    let show = c.item(1);
    let flat = c.float(2).max(0.0);
    let by_share = c.item(3) == 1;
    let part = c.float(4) * 0.01;
    let gap = c.float(5).max(0.0) as i32;
    let paper = color(c, 6);
    let px = to_floats(src);
    let mut colors = main_colors(src, count);
    // a few rounds move each colour to the middle of what it stands for
    let step = (src.px.len() / 20_000).max(1) | 1;
    let some: Vec<[f32; 3]> = src.px.iter().step_by(step).filter(|p| p.a > 127).map(|p| [p.r as f32, p.g as f32, p.b as f32]).collect();
    let mut share = vec![0.0f32; colors.len()];
    for _ in 0..6 {
        let mut sums = vec![[0.0f32; 4]; colors.len()];
        for p in &some {
            let q = &mut sums[closest(&colors, *p)];
            (0..3).for_each(|k| q[k] += p[k]);
            q[3] += 1.0;
        }
        for (i, q) in sums.iter().enumerate() {
            share[i] = q[3];
            if q[3] > 0.0 {
                colors[i] = [q[0] / q[3], q[1] / q[3], q[2] / q[3]];
            }
        }
    }
    let mut order: Vec<usize> = (0..colors.len()).collect();
    if by_share {
        order.sort_by(|a, b| share[*b].total_cmp(&share[*a]));
    }
    let all: f32 = share.iter().sum::<f32>().max(1.0);
    let mut picture = if show != 1 {
        let soft = patches(&px, w, h, flat);
        soft.iter()
            .map(|p| {
                if p[3] <= 0.0 {
                    return [0.0; 4];
                }
                let k = 255.0 / p[3];
                let q = colors[closest(&colors, [p[0] * k, p[1] * k, p[2] * k])];
                let a = p[3] / 255.0;
                [q[0] * a, q[1] * a, q[2] * a, p[3]]
            })
            .collect()
    } else {
        Vec::new()
    };
    if show == 0 {
        return Ok(to_bitmap(w, h, &picture).into());
    }
    if show == 3 {
        picture = px;
    }
    // the card with the colours, on its own or below the picture
    let high = if show == 1 { h } else { ((h as f32 * part) as i32).max(4) };
    let mut card = vec![paper; (w * high) as usize];
    let room = (w - gap * (order.len() as i32 + 1)).max(order.len() as i32) as f32;
    let mut x = 0.0f32;
    for (n, i) in order.iter().enumerate() {
        let wide = if by_share { share[*i] / all * room } else { room / order.len() as f32 };
        let (a, b) = (x.round() as i32 + gap * (n as i32 + 1), (x + wide).round() as i32 + gap * (n as i32 + 1));
        x += wide;
        let q = colors[*i];
        for y in gap..high - gap {
            for x in a.max(0)..b.min(w) {
                card[(y * w + x) as usize] = [q[0], q[1], q[2], 255.0];
            }
        }
    }
    if show == 1 {
        return Ok(to_bitmap(w, high, &card).into());
    }
    let high = high.min(MAX_SIZE - h).max(0);
    picture.extend_from_slice(&card[..(w * high) as usize]);
    Ok(to_bitmap(w, h + high, &picture).into())
}
