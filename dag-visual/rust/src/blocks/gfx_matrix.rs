//! Matrix: a convolution with a kernel typed as text, one row of numbers per line. The picture wraps around.
use crate::buffer::*;
use crate::ctx::*;

/// Largest kernel that can be typed, per side.
const LIMIT: usize = 40;

/// The length of the number at the start of `s`, or 0.
fn number_length(s: &[u8]) -> usize {
    let digits = |mut i: usize| {
        while i < s.len() && s[i].is_ascii_digit() {
            i += 1;
        }
        i
    };
    let sign = matches!(s.first(), Some(b'+' | b'-')) as usize;
    let mut end = digits(sign);
    let mut count = end - sign;
    if s.get(end) == Some(&b'.') {
        let after = digits(end + 1);
        count += after - end - 1;
        end = after;
    }
    if count == 0 {
        return 0;
    }
    if matches!(s.get(end), Some(b'e' | b'E')) {
        let start = end + 1 + matches!(s.get(end + 1), Some(b'+' | b'-')) as usize;
        let after = digits(start);
        if after > start {
            end = after;
        }
    }
    end
}

/// Width, height and entries of the typed kernel; None when the text can't be read as numbers.
fn parse(text: &str) -> Option<(usize, usize, Vec<f32>)> {
    let s = text.as_bytes();
    let mut grid = vec![0.0f32; LIMIT * LIMIT];
    let (mut x, mut y, mut w, mut h) = (0, 0, 0, 0);
    let mut i = 0;
    for _ in 0..=2000 {
        while i < s.len() && matches!(s[i], b' ' | b'\t' | b',') {
            i += 1;
        }
        if i >= s.len() {
            break;
        }
        if s[i] == b'\n' {
            y += 1;
            x = 0;
            i += 1;
            continue;
        }
        let n = number_length(&s[i..]);
        if n == 0 {
            return None;
        }
        let value: f32 = text.get(i..i + n)?.parse().ok()?;
        i += n;
        if x >= LIMIT {
            x = 0;
        }
        if y >= LIMIT {
            y = 0;
        }
        w = w.max(x + 1);
        h = h.max(y + 1);
        grid[y * LIMIT + x] = value;
        x += 1;
    }
    if w == 0 || h == 0 {
        return None;
    }
    let packed = (0..w * h).map(|k| grid[k / w * LIMIT + k % w]).collect();
    Some((w, h, packed))
}

/// Rotates the kernel around its centre, spreading each entry over the four cells it lands between.
fn rotate(w: usize, h: usize, kernel: &[f32], rad: f32) -> (usize, usize, Vec<f32>) {
    let (cr, sr) = ((-rad).cos(), (-rad).sin());
    let (ca, sa) = (rad.cos().abs() as f64, rad.sin().abs() as f64);
    let size = |v: f64| ((v - 0.001f32 as f64) as f32).ceil().max(1.0) as usize;
    let rw = size(w as f64 * ca + h as f64 * sa);
    let rh = size(w as f64 * sa + h as f64 * ca);
    let mut out = vec![0.0f32; rw * rh];
    let (rw2, rh2) = (rw as f32 * 0.5 - 0.5, rh as f32 * 0.5 - 0.5);
    let (w2, h2) = (w as f32 * 0.5 - 0.5, h as f32 * 0.5 - 0.5);
    for (n, &value) in kernel.iter().enumerate() {
        let (dx, dy) = ((n % w) as f32 - w2, (n / w) as f32 - h2);
        let u = dy * sr + dx * cr + rw2;
        let v = dy * cr - dx * sr + rh2;
        let (u0, v0) = (u.floor() as i32, v.floor() as i32);
        let (mu, mv) = (u - u0 as f32, v - v0 as f32);
        for (cu, cv, a, b) in [
            (u0, v0, 1.0 - mu, 1.0 - mv),
            (u0 + 1, v0, mu, 1.0 - mv),
            (u0, v0 + 1, 1.0 - mu, mv),
            (u0 + 1, v0 + 1, mu, mv),
        ] {
            if cu >= 0 && cv >= 0 && (cu as usize) < rw && (cv as usize) < rh {
                out[cv as usize * rw + cu as usize] += value * a * b;
            }
        }
    }
    (rw, rh, out)
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let turn = -1.0 + (1.0 - -1.0) * (c.float(1) - -180.0) / (180.0 - -180.0);
    let mut scale = c.float(2) * 0.01;
    let mut bias = c.float(3) * 0.01;

    let (mw, mh, typed) =
        parse(c.string(0)).unwrap_or_else(|| (3, 3, vec![1.0, 2.0, 1.0, 2.0, -12.0, 2.0, 1.0, 2.0, 1.0]));
    let rad = (turn as f64 * std::f64::consts::PI) as f32;
    let (mw, mh, kernel) = rotate(mw, mh, &typed, rad);

    let mut sum = 0.0f32;
    for &v in &kernel {
        sum += v;
    }
    let mut norm = if (sum - 0.0).abs() > 0.05 { 1.0 / sum } else { 1.0 };
    // Beyond 100 % contrast and brightness grow much faster.
    if scale < -1.0 || scale > 1.0 {
        scale *= scale.abs();
        scale *= scale.abs();
    }
    norm *= scale;
    bias *= bias.abs();
    bias *= bias.abs();
    bias *= 255.0;

    let (w, h) = (src.w as usize, src.h as usize);
    let cx = (w as isize - (mw / 2) as isize).rem_euclid(w as isize) as usize;
    let cy = (h as isize - (mh / 2) as isize).rem_euclid(h as isize) as usize;

    // Every row, shifted and extended so that entry x + i is the sample for column x and kernel column i.
    let ext = (w + mw - 1) * 4;
    let mut rows = vec![0u8; ext * h];
    for (line, row) in rows.chunks_exact_mut(ext).zip(src.px.chunks_exact(w)) {
        for (t, d) in line.chunks_exact_mut(4).enumerate() {
            let p = row[(cx + t) % w];
            d.copy_from_slice(&[p.r, p.g, p.b, p.a]);
        }
    }
    // Entries of zero add nothing.
    let taps: Vec<(usize, usize, f32)> =
        kernel.iter().enumerate().filter(|(_, &v)| v != 0.0).map(|(n, &v)| (n % mw, n / mw, v)).collect();

    let n = w * 4;
    let mut dest = Bitmap::new(src.w, src.h);
    let mut acc = vec![0.0f32; n];
    for (y, out) in dest.px.chunks_exact_mut(w).enumerate() {
        acc.fill(0.0);
        let tap = |&(i, j, k): &(usize, usize, f32)| (&rows[(y + cy + j) % h * ext + i * 4..][..n], k);
        let mut groups = taps.chunks_exact(4);
        for g in &mut groups {
            let (a, ka) = tap(&g[0]);
            let (b, kb) = tap(&g[1]);
            let (cc, kc) = tap(&g[2]);
            let (d, kd) = tap(&g[3]);
            for x in 0..n {
                acc[x] = acc[x] + a[x] as f32 * ka + b[x] as f32 * kb + cc[x] as f32 * kc + d[x] as f32 * kd;
            }
        }
        for t in groups.remainder() {
            let (a, k) = tap(t);
            for (s, &v) in acc.iter_mut().zip(a) {
                *s += v as f32 * k;
            }
        }
        for (d, a) in out.iter_mut().zip(acc.chunks_exact(4)) {
            let q = |v: f32| ((v * norm + bias) as i32).clamp(0, 255);
            *d = Pixel::new(q(a[0]), q(a[1]), q(a[2]), q(a[3]));
        }
    }
    Ok(dest.into())
}
