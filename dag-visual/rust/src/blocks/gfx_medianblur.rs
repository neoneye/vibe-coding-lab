//! Median Blur: picks, for every pixel, a value by rank (or between darkest and brightest) from its 3x3 neighbourhood.
//! The one pixel wide border stays transparent.
use crate::buffer::*;
use crate::ctx::*;

/// Pixels sorted side by side.
const N: usize = 16;

/// Comparators of a sorting network for nine values.
const NETWORK: [(usize, usize); 25] = [
    (0, 1), (3, 4), (6, 7), (1, 2), (4, 5), (7, 8), (0, 1), (3, 4), (6, 7), (0, 3), (3, 6), (0, 3), (1, 4),
    (4, 7), (1, 4), (2, 5), (5, 8), (2, 5), (1, 3), (5, 7), (2, 6), (4, 6), (2, 4), (2, 3), (5, 6),
];

#[inline(always)]
fn brightness(p: Pixel) -> u16 {
    p.r as u16 + p.g as u16 + p.b as u16
}

fn insertion_sort(a: &mut [u16]) {
    for m in 1..a.len() {
        let mut l = m;
        while l > 0 && a[l - 1] >> 4 > a[l] >> 4 {
            a.swap(l, l - 1);
            l -= 1;
        }
    }
}

/// An unstable quicksort by brightness, which only finishes the parts that hold rank `lo` or `hi`.
/// Pixels of equal brightness but different colour end up in an order that depends on exactly these steps,
/// and that order is visible in the result.
fn quick_select(a: &mut [u16], lo: usize, hi: usize) {
    let n = a.len();
    if n <= 7 {
        insertion_sort(a);
        return;
    }
    // The pivot is the median of the first, middle and last.
    let mid = n / 2;
    let (x, y, z) = ((a[0] >> 4), (a[mid] >> 4), (a[n - 1] >> 4));
    let mid = if x < y {
        if y < z { mid } else if x < z { n - 1 } else { 0 }
    } else if y > z {
        mid
    } else if x < z {
        0
    } else {
        n - 1
    };
    a.swap(0, mid);
    let pivot = a[0] >> 4;
    let (mut pa, mut pb) = (1isize, 1isize);
    let (mut pc, mut pd) = (n as isize - 1, n as isize - 1);
    let mut swapped = false;
    loop {
        while pb <= pc && (a[pb as usize] >> 4) <= pivot {
            if (a[pb as usize] >> 4) == pivot {
                swapped = true;
                a.swap(pa as usize, pb as usize);
                pa += 1;
            }
            pb += 1;
        }
        while pb <= pc && (a[pc as usize] >> 4) >= pivot {
            if (a[pc as usize] >> 4) == pivot {
                swapped = true;
                a.swap(pc as usize, pd as usize);
                pd -= 1;
            }
            pc -= 1;
        }
        if pb > pc {
            break;
        }
        a.swap(pb as usize, pc as usize);
        swapped = true;
        pb += 1;
        pc -= 1;
    }
    let n_i = n as isize;
    let d = pa.min(pb - pa);
    for i in 0..d {
        a.swap(i as usize, (pb - d + i) as usize);
    }
    let d = (pd - pc).min(n_i - pd - 1);
    for i in 0..d {
        a.swap((pb + i) as usize, (n_i - d + i) as usize);
    }
    if !swapped {
        insertion_sort(a);
        return;
    }
    let less = (pb - pa) as usize;
    let more = (pd - pc) as usize;
    let inside = |start: usize, len: usize| len > 1 && ((start..start + len).contains(&lo) || (start..start + len).contains(&hi));
    if inside(0, less) {
        quick_select(&mut a[..less], lo, hi);
    }
    if inside(n - more, more) {
        let start = n - more;
        quick_select(&mut a[start..], lo.wrapping_sub(start), hi.wrapping_sub(start));
    }
}

/// Calls `pick(low, high)` with the pixels at ranks `rank` and `rank + 1` (both `rank` when `two` is false).
fn ranked(src: &Bitmap, dest: &mut Bitmap, rank: usize, two: bool, pick: impl Fn(Pixel, Pixel) -> Pixel) {
    let (w, h) = (src.w as usize, src.h as usize);
    let mut bright = vec![0u16; w * h];
    for (b, &p) in bright.iter_mut().zip(&src.px) {
        *b = brightness(p) << 4;
    }
    let second = if two { rank + 1 } else { rank };
    let offset: [usize; 9] = std::array::from_fn(|k| k / 3 * w + k % 3);
    for y in 1..h - 1 {
        let mut x = 1;
        while x < w - 1 {
            let count = N.min(w - 1 - x);
            let mut v = [[0u16; N]; 9];
            for (k, lane) in v.iter_mut().enumerate() {
                let start = (y + k / 3 - 1) * w + x + k % 3 - 1;
                lane[..count].copy_from_slice(&bright[start..start + count]);
                for e in lane.iter_mut() {
                    *e |= k as u16;
                }
            }
            for &(i, j) in &NETWORK {
                let (a, b) = (v[i], v[j]);
                for l in 0..N {
                    v[i][l] = a[l].min(b[l]);
                    v[j][l] = a[l].max(b[l]);
                }
            }
            // Lanes where some neighbouring rank has the same brightness need a closer look.
            let mut tied = [false; N];
            for r in [rank, second] {
                for other in [r.wrapping_sub(1), r + 1] {
                    if other < 9 {
                        let (p, q) = (v[r], v[other]);
                        for l in 0..N {
                            tied[l] |= p[l] >> 4 == q[l] >> 4;
                        }
                    }
                }
            }
            for l in 0..count {
                let base = (y - 1) * w + x + l - 1;
                let at = |k: usize| src.px[base + offset[(v[k][l] & 15) as usize]];
                // The pixel at a rank is certain when every pixel of the same brightness looks the same.
                let certain = |r: usize, p: Pixel| {
                    let b = v[r][l] >> 4;
                    let mut i = r;
                    while i > 0 && v[i - 1][l] >> 4 == b {
                        i -= 1;
                        if at(i) != p {
                            return false;
                        }
                    }
                    let mut i = r + 1;
                    while i < 9 && v[i][l] >> 4 == b {
                        if at(i) != p {
                            return false;
                        }
                        i += 1;
                    }
                    true
                };
                let mut lo = at(rank);
                let mut hi = at(second);
                if tied[l] && !(certain(rank, lo) && (!two || certain(second, hi))) {
                    let mut a = [0u16; 9];
                    for (k, e) in a.iter_mut().enumerate() {
                        *e = bright[base + offset[k]] | k as u16;
                    }
                    quick_select(&mut a, rank, second);
                    let pixel = |v: u16| src.px[base + offset[(v & 15) as usize]];
                    lo = pixel(a[rank]);
                    hi = pixel(a[second]);
                }
                dest.px[y * w + x + l] = pick(lo, hi);
            }
            x += count;
        }
    }
}

/// Every channel moves from the smallest towards the largest value of the neighbourhood.
fn min_max(src: &Bitmap, dest: &mut Bitmap, mix: f32) {
    let (w, h) = (src.w as usize, src.h as usize);
    let mut step = [0u8; 256];
    for (d, s) in step.iter_mut().enumerate() {
        *s = (d as f32 * mix) as i32 as u8;
    }
    let mut lo = vec![[0u8; 4]; w];
    let mut hi = vec![[0u8; 4]; w];
    for y in 1..h - 1 {
        let (a, b, c) = (src.row(y as i32 - 1), src.row(y as i32), src.row(y as i32 + 1));
        for ((((lo, hi), a), b), c) in lo.iter_mut().zip(hi.iter_mut()).zip(a).zip(b).zip(c) {
            let (a, b, c) = (a.value().to_le_bytes(), b.value().to_le_bytes(), c.value().to_le_bytes());
            for k in 0..4 {
                lo[k] = a[k].min(b[k]).min(c[k]);
                hi[k] = a[k].max(b[k]).max(c[k]);
            }
        }
        let out = &mut dest.px[y * w + 1..y * w + w - 1];
        for ((d, l), m) in out.iter_mut().zip(lo.windows(3)).zip(hi.windows(3)) {
            let mut v = [0u8; 4];
            for k in 0..4 {
                let min = l[0][k].min(l[1][k]).min(l[2][k]);
                let max = m[0][k].max(m[1][k]).max(m[2][k]);
                v[k] = min.wrapping_add(step[(max - min) as usize]);
            }
            *d = Pixel { r: v[0], g: v[1], b: v[2], a: v[3] };
        }
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let algorithm = c.item(0);
    let mix = c.float(1) * 0.01;
    let mix = if mix > 0.0 { mix.min(1.0) } else { 0.0 };
    let mut dest = Bitmap::new(src.w, src.h);
    if src.w < 3 || src.h < 3 {
        return Ok(dest.into());
    }
    match algorithm {
        0 => {
            let rank = ((mix * 8.0) as i32).clamp(0, 8) as usize;
            ranked(src, &mut dest, rank, false, |p, _| p);
        }
        1 => {
            let index = mix * 8.0;
            let rank = ((index - 0.0001).floor() as i32).clamp(0, 7) as usize;
            let t = index - index.floor();
            // A zero fraction never looks at the higher rank.
            ranked(src, &mut dest, rank, t != 0.0, |p, q| {
                let l = |a: u8, b: u8| (a as f32 + (b as f32 - a as f32) * t) as i32;
                Pixel::new(l(p.r, q.r), l(p.g, q.g), l(p.b, q.b), l(p.a, q.a))
            });
        }
        _ => min_max(src, &mut dest, mix),
    }
    Ok(dest.into())
}
