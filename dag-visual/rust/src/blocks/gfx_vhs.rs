//! Video Tape: smeared colours, trembling lines and noise, like a worn cassette.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let bleed = c.float(0) * 0.01;
    let shift = c.float(1) * 0.01;
    let tremble = c.float(2) * 0.01;
    let snow = c.float(3) * 0.01;
    let track = c.float(4);
    let ghost = c.float(5) * 0.01;
    let sharp = c.float(6) * 0.01;
    let bottom = c.float(7) * 0.01;
    let seed = c.int(8);
    let k = w as f32 / 720.0;
    let line = (h as f32 / 480.0).max(1.0);
    let rows = w as usize;
    let (mut luma, mut ci, mut cq) = (vec![0.0f32; rows], vec![0.0f32; rows], vec![0.0f32; rows]);
    let mut out = Vec::with_capacity(src.px.len());
    let bar = h as f32 * (0.5 + track * 0.005);
    for y in 0..h {
        let row = (y as f32 / line) as i32;
        let v = y as f32 / h as f32;
        // how far this line has slipped
        let mut slip = (slopes(seed, row as f32 * 0.035, 0.5, 4096, 4096) * 5.0 + (unit(hash(seed + 1, row, 0)) - 0.5) * 2.2) * tremble * k;
        let near = 1.0 - ((y as f32 - bar).abs() / (h as f32 * 0.035)).min(1.0);
        let broken = near * near * (track > -100.0) as i32 as f32;
        slip += broken * (unit(hash(seed + 2, row, 0)) * 40.0 - 8.0) * k;
        let tail = smooth(1.0 - 0.035, 1.0, v) * bottom;
        slip += tail * tail * (70.0 + 30.0 * unit(hash(seed + 3, row, 0))) * k;
        let read = |x: f32| {
            let x = (x - slip).clamp(0.0, (w - 1) as f32);
            let (i, t) = (x as usize, x.fract());
            let (a, b) = (src.px[y as usize * rows + i], src.px[y as usize * rows + (i + 1).min(rows - 1)]);
            blend([a.r as f32, a.g as f32, a.b as f32], [b.r as f32, b.g as f32, b.b as f32], t)
        };
        // the tape keeps brightness in fair detail and colour only roughly
        let (mut i_low, mut q_low, mut l_low) = (0.0, 0.0, 0.0);
        let slow = 1.0 / (1.0 + bleed * 16.0 * k);
        let fast = 1.0 / (1.0 + bleed * 1.3 * k);
        for x in 0..rows {
            let p = read(x as f32);
            let l = p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114;
            if x == 0 {
                (l_low, i_low, q_low) = (l, p[0] - l, p[2] - l);
            }
            l_low += (l - l_low) * fast;
            i_low += (p[0] - l - i_low) * slow;
            q_low += (p[2] - l - q_low) * slow;
            luma[x] = l_low;
            ci[x] = i_low;
            cq[x] = q_low;
        }
        let noise_line = unit(hash(seed + 4, row, 0));
        for x in 0..rows {
            let mut l = luma[x];
            // the player sharpens too much, which leaves an echo beside every edge
            let before = luma[x.saturating_sub((3.0 * k).max(1.0) as usize)];
            l += (l - before) * sharp * 0.9;
            let far = luma[x.saturating_sub((26.0 * k) as usize)];
            l += (far - 128.0) * ghost * 0.22;
            let cx = (x as f32 - shift * 9.0 * k).clamp(0.0, (w - 1) as f32) as usize;
            let hue = 1.0 + (noise_line - 0.5) * 0.25 * bleed;
            let (mut a, mut b) = (ci[cx] * hue, cq[cx] / hue);
            let grain = unit(hash(seed + 5, (x as f32 / (2.2 * k).max(1.0)) as i32, row)) - 0.5;
            l += grain * snow * 46.0;
            a += (unit(hash(seed + 6, (x as f32 / (14.0 * k).max(1.0)) as i32, row)) - 0.5) * snow * 34.0;
            b += (unit(hash(seed + 7, (x as f32 / (14.0 * k).max(1.0)) as i32, row)) - 0.5) * snow * 34.0;
            // short white dashes where the tape has lost its coating
            let dash = unit(hash(seed + 8, (x as f32 / (30.0 * k).max(1.0)) as i32, row));
            let lost = broken * 0.75 + tail * 0.5 + if noise_line > 0.985 { snow } else { 0.0 };
            if dash < lost * 0.45 {
                let t = lost * (0.4 + 0.6 * unit(hash(seed + 9, x as i32, row)));
                l += (235.0 - l) * t.min(1.0);
                a *= 1.0 - t.min(1.0);
                b *= 1.0 - t.min(1.0);
            }
            l = 14.0 + l * 0.93;
            let alpha = src.px[y as usize * rows + x].a as f32;
            let g = l - (a * 0.299 + b * 0.114) / 0.587;
            let p = [l + a, g, l + b].map(|v| v.clamp(0.0, 255.0) * alpha / 255.0);
            out.push([p[0], p[1], p[2], alpha]);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
