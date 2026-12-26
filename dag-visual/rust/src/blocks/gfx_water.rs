//! Water: drops fall on a shallow basin above the picture, and the ripples bend what lies below.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let drops = c.int(0).clamp(0, 500);
    let steps = c.int(2).clamp(0, 2000);
    let seed = c.int(6);
    // The ripples are computed on at most 512 points along the longest side.
    let k = (w.max(h) as f32 / 512.0).max(1.0);
    let (gw, gh) = (((w as f32 / k).ceil() as i32).max(3), ((h as f32 / k).ceil() as i32).max(3));
    let (gwu, ghu) = (gw as usize, gh as usize);
    let radius = (gw.max(gh) as f32 * c.float(1) * 0.0006).max(1.5);
    let keep = 1.0 - c.float(3) * 0.0005;
    let mut now = vec![0.0f32; gwu * ghu];
    let mut old = now.clone();

    for step in 0..steps {
        for i in 0..drops {
            if i * 160 / drops != step {
                continue;
            }
            let cx = unit(hash(seed, i, 1)) * gw as f32;
            let cy = unit(hash(seed, i, 2)) * gh as f32;
            let r = radius * (0.7 + 0.6 * unit(hash(seed, i, 3)));
            let reach = (r * 3.0) as i32 + 1;
            for y in (cy as i32 - reach).max(0)..(cy as i32 + reach).min(gh) {
                for x in (cx as i32 - reach).max(0)..(cx as i32 + reach).min(gw) {
                    let d = ((x as f32 - cx).powi(2) + (y as f32 - cy).powi(2)) / (r * r);
                    // A dent with a rim, so that no water is added.
                    let v = (d - 1.0) * (-d).exp() * r;
                    let i = y as usize * gwu + x as usize;
                    now[i] += v;
                    old[i] += v;
                }
            }
        }
        for y in 0..ghu {
            let row = y * gwu;
            let (up, down) = (y.max(1) * gwu - gwu, (y + 1).min(ghu - 1) * gwu);
            let (up, mid, down) = (&now[up..up + gwu], &now[row..row + gwu], &now[down..down + gwu]);
            let next = &mut old[row..row + gwu];
            let mut put = |x: usize, l: usize, r: usize| {
                let around = up[x] + down[x] + mid[l] + mid[r];
                next[x] = (mid[x] * 2.0 - next[x] + (around - 4.0 * mid[x]) * 0.25) * keep;
            };
            put(0, 0, 1);
            for x in 1..gwu - 1 {
                put(x, x - 1, x + 1);
            }
            put(gwu - 1, gwu - 2, gwu - 1);
        }
        std::mem::swap(&mut now, &mut old);
    }

    let mut slope = vec![[0.0f32; 2]; gwu * ghu];
    for y in 0..ghu {
        for x in 0..gwu {
            let at = |x: usize, y: usize| now[y.min(ghu - 1) * gwu + x.min(gwu - 1)];
            slope[y * gwu + x] = [(at(x + 1, y) - at(x.max(1) - 1, y)) * 0.5, (at(x, y + 1) - at(x, y.max(1) - 1)) * 0.5];
        }
    }
    let px = to_floats(src);
    let bend = c.float(4) * k * 0.6;
    let shine = c.float(5) * 8.0;
    let mut out = Bitmap::new(w, h);
    for y in 0..h {
        for (x, p) in out.row_mut(y).iter_mut().enumerate() {
            let s = sample(&slope, gw, gh, (x as f32 + 0.5) / k - 0.5, (y as f32 + 0.5) / k - 0.5);
            let mut q = sample(&px, w, h, x as f32 + s[0] * bend, y as f32 + s[1] * bend);
            let glint = (s[0] + s[1]) * 0.7;
            let a = q[3] / 255.0;
            let add = (glint * shine + glint.max(0.0).powi(2) * shine * 4.0) * a;
            for v in &mut q[..3] {
                *v = (*v + add).clamp(0.0, 255.0 * a);
            }
            *p = unpremultiply(q);
        }
    }
    Ok(out.into())
}
