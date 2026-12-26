//! Frequencies: takes a picture apart into fine and coarse waves, and leaves some of them out.
use super::tools::*;
use crate::ctx::*;

type Z = [f32; 2];
/// Fourier transform of a line whose length is a power of two.
fn fft(a: &mut [Z], back: bool, wheel: &[Z]) {
    let n = a.len();
    let bits = n.trailing_zeros();
    for i in 0..n {
        let j = i.reverse_bits() >> (usize::BITS - bits.max(1));
        if bits > 0 && i < j {
            a.swap(i, j);
        }
    }
    let mut len = 2;
    while len <= n {
        let (half, step) = (len / 2, n / len);
        for s in (0..n).step_by(len) {
            for k in 0..half {
                let t = wheel[k * step];
                let t = if back { [t[0], -t[1]] } else { t };
                let (u, v) = (a[s + k], a[s + k + half]);
                let v = [v[0] * t[0] - v[1] * t[1], v[0] * t[1] + v[1] * t[0]];
                a[s + k] = [u[0] + v[0], u[1] + v[1]];
                a[s + k + half] = [u[0] - v[0], u[1] - v[1]];
            }
        }
        len *= 2;
    }
}
fn wheel(n: usize) -> Vec<Z> {
    (0..n / 2).map(|k| (-std::f32::consts::TAU * k as f32 / n as f32).sin_cos()).map(|(s, c)| [c, s]).collect()
}
fn plane(a: &mut Vec<Z>, w: usize, h: usize, back: bool) {
    let mut turned = vec![[0.0; 2]; w * h];
    for (src, dst, w, h) in [(0, 1, w, h), (1, 0, h, w)] {
        let t = wheel(w);
        let (s, d): (&mut Vec<Z>, &mut Vec<Z>) = if src < dst { (a, &mut turned) } else { (&mut turned, a) };
        for y in 0..h {
            fft(&mut s[y * w..(y + 1) * w], back, &t);
        }
        for y0 in (0..h).step_by(16) {
            for x in 0..w {
                for y in y0..(y0 + 16).min(h) {
                    d[x * h + y] = s[y * w + x];
                }
            }
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = &*visible(c.bitmap()?);
    let (w, h) = (src.w, src.h);
    let show = c.item(0);
    let (from, to) = (c.float(1) * 0.01, c.float(2) * 0.01);
    let (from, to) = (from.min(to), from.max(to));
    let soft = (c.float(3) * 0.01).max(0.002);
    let gain = c.float(4) * 0.01;
    let clean = c.float(5) * 0.01;
    let next = |n: i32| (n as usize).next_power_of_two().max(2);
    let (fw, fh) = (next(w), next(h));
    // the space next to the picture is filled with its mirror image, or its edges would count as detail
    let fold = |i: usize, n: i32, full: usize| {
        let i = i as i32;
        if i < n {
            i
        } else {
            let over = i - n;
            let gap = full as i32 - n;
            if over < gap / 2 { (n - 1 - over).max(0) } else { (gap - 1 - over).clamp(0, n - 1) }
        }
    };
    let px = to_floats(src);
    let mut one = Vec::with_capacity(fw * fh);
    let mut two = Vec::with_capacity(fw * fh);
    for y in 0..fh {
        let row = fold(y, h, fh) * w;
        for x in 0..fw {
            let p = px[(row + fold(x, w, fw)) as usize];
            one.push([p[0], p[1]]);
            two.push([p[2], p[3]]);
        }
    }
    plane(&mut one, fw, fh, false);
    plane(&mut two, fw, fh, false);
    // 0 is the mean of the picture and 1 is black and white pixels side by side
    let far = |i: usize, n: usize| (if i * 2 > n { n - i } else { i }) as f32 * 2.0 / n as f32;
    let share = |x: usize, y: usize| {
        let r = (far(x, fw).hypot(far(y, fh)) / std::f32::consts::SQRT_2).min(1.0).sqrt();
        let a = if from <= 0.0 { 1.0 } else { smooth(from - soft * 0.5, from + soft * 0.5, r) };
        let b = if to >= 1.0 { 1.0 } else { 1.0 - smooth(to - soft * 0.5, to + soft * 0.5, r) };
        a * b
    };
    let mut keep: Vec<f32> = (0..fw * fh).map(|i| share(i % fw, i / fw)).collect();
    if clean > 0.0 {
        // a printed screen or a moire is a few strong points among weak neighbours
        let size: Vec<[f32; 1]> = (0..fw * fh).map(|i| [((one[i][0] * one[i][0] + one[i][1] * one[i][1] + two[i][0] * two[i][0] + two[i][1] * two[i][1]).sqrt() + 1.0).ln()]).collect();
        let mut near = size.clone();
        soften(&mut near, fw as i32, fh as i32, 12.0);
        let mut cut: Vec<[f32; 1]> = (0..fw * fh)
            .map(|i| {
                let r = far(i % fw, fw).hypot(far(i / fw, fh));
                [if r < 0.09 { 0.0 } else { smooth(1.0, 1.7, size[i][0] - near[i][0]) }]
            })
            .collect();
        soften(&mut cut, fw as i32, fh as i32, 2.0);
        keep.iter_mut().zip(&cut).for_each(|(k, c)| *k *= 1.0 - (c[0] * 6.0).min(1.0) * clean.min(1.0));
    }
    if show == 1 {
        // the waves themselves, with the coarse ones in the middle
        let most = (one[0][0].hypot(one[0][1]) + 1.0).ln();
        let mut out = Vec::with_capacity(px.len());
        for y in 0..h {
            for x in 0..w {
                let (u, v) = ((x as usize * fw / w as usize + fw / 2) % fw, (y as usize * fh / h as usize + fh / 2) % fh);
                let i = v * fw + u;
                // two colours are packed into one transform, so both halves are added
                let j = (fh - v) % fh * fw + (fw - u) % fw;
                let f = |a: &[Z]| ((a[i][0] + a[j][0]).hypot(a[i][1] - a[j][1]) * 0.5, (a[i][1] + a[j][1]).hypot(a[j][0] - a[i][0]) * 0.5);
                let ((r, g), (b, _)) = (f(&one), f(&two));
                let k = 0.15 + 0.85 * keep[i];
                out.push([r, g, b, 0.0].map(|v| ((v + 1.0).ln() / most * 1.25 - 0.32).clamp(0.0, 1.0) * 255.0 * k));
                out.last_mut().unwrap()[3] = 255.0;
            }
        }
        return Ok(to_bitmap(w, h, &out).into());
    }
    for (i, k) in keep.iter().enumerate() {
        one[i] = one[i].map(|v| v * k);
        two[i] = two[i].map(|v| v * k);
    }
    // what lost its mean is shown around a middle gray
    let lost = 1.0 - keep[0];
    plane(&mut one, fw, fh, true);
    plane(&mut two, fw, fh, true);
    let inv = 1.0 / (fw * fh) as f32;
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h as usize {
        for x in 0..w as usize {
            let i = y * fw + x;
            let a = if lost > 0.0 { px[y * w as usize + x][3] } else { (two[i][1] * inv).clamp(0.0, 255.0) };
            let f = |v: f32| ((v * inv - 127.5 * (1.0 - lost)) * gain + 127.5 * (1.0 - lost) + 127.5 * lost * a / 255.0).clamp(0.0, a);
            out.push([f(one[i][0]), f(one[i][1]), f(two[i][0]), a]);
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
