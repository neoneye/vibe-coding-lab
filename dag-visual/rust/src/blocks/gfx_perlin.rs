//! Perlin: tileable layered noise (fixed point simplex noise), coloured between two colours.
//!
//! Each octave is the blend of four samples of a noise plane, one tile apart, which makes the result wrap.
//! A row is rendered in spans that stay inside one simplex, so the gradient hashes are looked up once per span.
use crate::buffer::*;
use crate::ctx::*;

const PERM: [u8; 256] = [
    151, 160, 137, 91, 90, 15, 131, 13, 201, 95, 96, 53, 194, 233, 7, 225, 140, 36, 103, 30, 69, 142, 8, 99, 37, 240,
    21, 10, 23, 190, 6, 148, 247, 120, 234, 75, 0, 26, 197, 62, 94, 252, 219, 203, 117, 35, 11, 32, 57, 177, 33, 88,
    237, 149, 56, 87, 174, 20, 125, 136, 171, 168, 68, 175, 74, 165, 71, 134, 139, 48, 27, 166, 77, 146, 158, 231, 83,
    111, 229, 122, 60, 211, 133, 230, 220, 105, 92, 41, 55, 46, 245, 40, 244, 102, 143, 54, 65, 25, 63, 161, 1, 216,
    80, 73, 209, 76, 132, 187, 208, 89, 18, 169, 200, 196, 135, 130, 116, 188, 159, 86, 164, 100, 109, 198, 173, 186,
    3, 64, 52, 217, 226, 250, 124, 123, 5, 202, 38, 147, 118, 126, 255, 82, 85, 212, 207, 206, 59, 227, 47, 16, 58, 17,
    182, 189, 28, 42, 223, 183, 170, 213, 119, 248, 152, 2, 44, 154, 163, 70, 221, 153, 101, 155, 167, 43, 172, 9, 129,
    22, 39, 253, 19, 98, 108, 110, 79, 113, 224, 232, 178, 185, 112, 104, 218, 246, 97, 228, 251, 34, 242, 193, 238,
    210, 144, 12, 191, 179, 162, 241, 81, 51, 145, 235, 249, 14, 239, 107, 49, 192, 214, 31, 181, 199, 106, 157, 184,
    84, 204, 176, 115, 121, 50, 45, 127, 4, 150, 254, 138, 236, 205, 93, 222, 114, 67, 29, 24, 72, 243, 141, 128, 195,
    78, 66, 215, 61, 156, 180,
];

/// Squared radius of a corner's influence, 24 bit fraction.
const RADIUS: i32 = 10066329;
/// The unskew factor 1/6, 12 bit fraction.
const UNSKEW: i32 = 682;

#[inline(always)]
fn perm(i: usize) -> usize {
    PERM[i & 255] as usize
}

/// The gradient picked by a hash, as factors (-1, 0 or 1) of x, y and z.
const GRADIENTS: [[i32; 3]; 16] = {
    let mut t = [[0i32; 3]; 16];
    let mut h = 0;
    while h < 16 {
        let u = if h < 8 { 0 } else { 1 };
        let v = if h < 4 { 1 } else if h == 12 || h == 14 { 0 } else { 2 };
        t[h][u] += if h & 1 != 0 { -1 } else { 1 };
        t[h][v] += if h & 2 != 0 { -1 } else { 1 };
        h += 1;
    }
    t
};

/// The simplex cell (lattice origin, 16 bit fraction) that contains a point.
#[inline(always)]
fn cell(x: i32, y: i32, z: i32) -> (i32, i32, i32) {
    let s = x.wrapping_add(y).wrapping_add(z) / 3;
    let snap = |v: i32| v.wrapping_add(s) & !0xffff;
    (snap(x), snap(y), snap(z))
}

/// Noise at x = x0 + n * dx for every n of `out`, with y and z fixed. All coordinates have a 16 bit fraction.
fn noise_row(out: &mut [i32], x0: i32, dx: i32, y: i32, z: i32) {
    let w = out.len();
    let last = x0 as i64 + dx as i64 * (w as i64 - 1);
    let at = |n: usize| x0.wrapping_add((n as i32).wrapping_mul(dx));
    // Without overflow the cell coordinates only grow along the row, so runs can be searched for.
    // Very high frequencies do overflow; their pattern is computed point by point.
    if dx <= 0 || (x0 as i64).abs().max(last.abs()) + (y as i64).abs() + (z as i64).abs() >= 1 << 30 {
        for (n, o) in out.iter_mut().enumerate() {
            *o = noise_point(at(n), y, z);
        }
        return;
    }
    let mut n = 0;
    while n < w {
        let key = cell(at(n), y, z);
        let mut end = n + 1;
        if end < w && cell(at(end), y, z) == key {
            // gallop, then bisect: `lo` is inside the run, `hi` is past it
            let (mut lo, mut step) = (end, 2);
            let mut hi = w;
            while lo + step < w {
                if cell(at(lo + step), y, z) != key {
                    hi = lo + step;
                    break;
                }
                lo += step;
                step *= 2;
            }
            while hi - lo > 1 {
                let mid = (lo + hi) / 2;
                if cell(at(mid), y, z) == key {
                    lo = mid;
                } else {
                    hi = mid;
                }
            }
            end = hi;
        }
        let (i, j, k) = key;
        let t = i.wrapping_add(j).wrapping_add(k) / 6;
        // x0 of a pixel is (ux + (pixel - n) * dx) >> 4
        let ux = at(n).wrapping_sub(i.wrapping_sub(t));
        let fy = y.wrapping_sub(j.wrapping_sub(t)) >> 4;
        let fz = z.wrapping_sub(k.wrapping_sub(t)) >> 4;
        // The simplex changes where x0 passes y0 or z0.
        let cross = |v: i32| -> usize {
            if end - n < 2 {
                return end;
            }
            let need = v as i64 * 16 - ux as i64;
            let steps = if need <= 0 { 0 } else { (need + dx as i64 - 1) / dx as i64 };
            (n as i64 + steps).min(end as i64) as usize
        };
        let (a, b) = (cross(fy), cross(fz));
        let cuts = [a.min(b), a.max(b), end];
        let mut from = n;
        for &to in &cuts {
            if to <= from {
                continue;
            }
            let u = ux.wrapping_add(((from - n) as i32).wrapping_mul(dx));
            span(&mut out[from..to], u, dx, fy, fz, key);
            from = to;
        }
        n = end;
    }
}

/// One point of noise. Where the coordinates overflow, the falloff can be far outside its normal range,
/// so its powers are taken with 64 bits.
#[inline]
fn noise_point(x: i32, y: i32, z: i32) -> i32 {
    let (i, j, k) = cell(x, y, z);
    let t = i.wrapping_add(j).wrapping_add(k) / 6;
    let x0 = x.wrapping_sub(i.wrapping_sub(t)) >> 4;
    let y0 = y.wrapping_sub(j.wrapping_sub(t)) >> 4;
    let z0 = z.wrapping_sub(k.wrapping_sub(t)) >> 4;
    let (c1, c2) = simplex(x0, y0, z0);
    let mut sum = 0i32;
    for (n, c) in [[0, 0, 0], c1, c2, [1, 1, 1]].into_iter().enumerate() {
        let skew = n as i32 * UNSKEW;
        let p = [x0, y0, z0];
        let d: [i32; 3] = std::array::from_fn(|a| p[a].wrapping_sub(c[a] << 12).wrapping_add(skew));
        let budget = d.iter().fold(RADIUS, |b, &v| b.wrapping_sub(v.wrapping_mul(v)));
        if budget > 0 {
            let at = |v: i32, c: i32| ((v >> 16) & 255) as usize + c as usize;
            let g = GRADIENTS[perm(at(i, c[0]) + perm(at(j, c[1]) + perm(at(k, c[2])))) & 15];
            let dot = (0..3).fold(0i32, |sum, a| sum.wrapping_add(g[a].wrapping_mul(d[a])));
            let t1 = (budget >> 12) as u64;
            let t2 = (t1 * t1) >> 12;
            let t4 = t2.wrapping_mul(t2) >> 8;
            sum = sum.wrapping_add(t4.wrapping_mul(dot as u64) as i32);
        }
    }
    sum >> 7
}

/// The second and third corner of the simplex that holds a point, given its position in the cell.
#[inline(always)]
fn simplex(x0: i32, y0: i32, z0: i32) -> ([i32; 3], [i32; 3]) {
    if x0 >= y0 {
        if y0 >= z0 {
            ([1, 0, 0], [1, 1, 0])
        } else if x0 >= z0 {
            ([1, 0, 0], [1, 0, 1])
        } else {
            ([0, 0, 1], [1, 0, 1])
        }
    } else if y0 < z0 {
        ([0, 0, 1], [0, 1, 1])
    } else if x0 < z0 {
        ([0, 1, 0], [0, 1, 1])
    } else {
        ([0, 1, 0], [1, 1, 0])
    }
}

/// A run of pixels that all lie in the same simplex.
#[inline]
fn span(out: &mut [i32], ux: i32, dx: i32, y0: i32, z0: i32, (i, j, k): (i32, i32, i32)) {
    let x0 = ux >> 4;
    let (c1, c2) = simplex(x0, y0, z0);
    let base = [(i >> 16) as usize & 255, (j >> 16) as usize & 255, (k >> 16) as usize & 255];
    // per corner: offset of x, budget left after y and z, gradient factor of x, gradient part of y and z
    let corner = |c: [i32; 3], skew: i32| {
        let bx = skew - (c[0] << 12);
        let by = y0 - (c[1] << 12) + skew;
        let bz = z0 - (c[2] << 12) + skew;
        let hash = perm(base[0] + c[0] as usize + perm(base[1] + c[1] as usize + perm(base[2] + c[2] as usize)));
        let g = GRADIENTS[hash & 15];
        let budget = RADIUS.wrapping_sub(by.wrapping_mul(by)).wrapping_sub(bz.wrapping_mul(bz));
        (bx, budget, g[0], g[1].wrapping_mul(by).wrapping_add(g[2].wrapping_mul(bz)))
    };
    let q = [corner([0, 0, 0], 0), corner(c1, UNSKEW), corner(c2, 2 * UNSKEW), corner([1, 1, 1], 3 * UNSKEW)];
    let mut u = ux;
    for o in out.iter_mut() {
        let x = u >> 4;
        let mut sum = 0i32;
        for &(bx, budget, gx, rest) in &q {
            let xk = x.wrapping_add(bx);
            let t = budget.wrapping_sub(xk.wrapping_mul(xk)).max(0) >> 12;
            let t2 = t.wrapping_mul(t) >> 12;
            let t4 = t2.wrapping_mul(t2) >> 8;
            sum = sum.wrapping_add(t4.wrapping_mul(gx.wrapping_mul(xk).wrapping_add(rest)));
        }
        *o = sum >> 7;
        u = u.wrapping_add(dx);
    }
}

/// `a + t * (b - a)` with a 12 bit fraction for t.
#[inline(always)]
fn mix(t: i32, a: i32, b: i32) -> i32 {
    a.wrapping_add(t.wrapping_mul(b.wrapping_sub(a)) >> 12)
}

#[inline(always)]
fn fast_sin(mut x: f32) -> f32 {
    use std::f64::consts::PI;
    if (x as f64) < -PI {
        x = (x as f64 + 2.0 * PI) as f32;
    } else if (x as f64) > PI {
        x = (x as f64 - 2.0 * PI) as f32;
    }
    let b = (4.0 / PI) as f32;
    let c = (-4.0 / (PI * PI)) as f32;
    b * x + c * x * x.abs()
}

#[inline(always)]
fn fast_pow(a: f32, b: f32) -> f32 {
    const SCALE: f32 = (1 << 23) as f32;
    let x = (a.to_bits() as i32) as f32 * (1.0 / SCALE) - 127.0;
    let y = x - x.floor();
    let log2 = x + (y - y * y) * 0.346607;
    let i = b * log2;
    let y = i - i.floor();
    let y = (y - y * y) * 0.33971;
    f32::from_bits(((i + 127.0 - y) * SCALE) as i32 as u32)
}

struct Octave {
    x0: i32,
    dx: i32,
    ex: i32,
    y0: i32,
    dy: i32,
    ey: i32,
    z: i32,
}

pub fn eval(c: &Ctx) -> Out {
    let w = c.int(0).clamp(1, MAX_SIZE);
    let h = c.int(1).clamp(1, MAX_SIZE);
    c.bitmaps(0, 0)?;
    let mut bmp = Bitmap::new(w, h);
    if w < 2 || h < 2 {
        return Ok(bmp.into());
    }
    let seed = c.int(2) as f32 / 400.0;
    let frequency = (1i32 << c.int(3).clamp(0, 24)) as f32 * 0.375;
    let octaves = c.int(4).clamp(0, 8) as usize;
    let mode = c.item(5).min(3);
    let fadeoff = c.float(6) * 0.01;
    let amplify = c.float(7) * 0.01 * [0.6, 0.6, 0.5, 0.4][mode];
    let gamma = c.float(8) * 0.01;
    let (c0, c1) = (c.pixel(9), c.pixel(10));

    let plan: Vec<Octave> = (0..octaves)
        .map(|o| {
            let span = frequency * (1i32 << o) as f32;
            let extent = (span - -span) as f64;
            let nz = (o as i32 + 1) as f32 + seed * 1000.0;
            let lower = (-span * 65536.0) as i32;
            Octave {
                x0: lower,
                dx: (extent / (w as f64 - 0.5) * 65536.0) as i32,
                ex: (extent * 65536.0) as i32,
                y0: lower,
                dy: (extent / (h as f64 - 0.5) * 65536.0) as i32,
                ey: (extent * 65536.0) as i32,
                z: (nz * 65536.0) as i32,
            }
        })
        .collect();

    let wu = w as usize;
    let weights: Vec<i32> = (0..w).map(|x| (x * (4095 * 65536 / (w - 1))) >> 16).collect();
    let mut taps = [vec![0i32; wu], vec![0i32; wu], vec![0i32; wu], vec![0i32; wu]];
    let mut sum = vec![0f32; wu];
    for y in 0..h {
        let by = (y * (4095 * 65536 / (h - 1))) >> 16;
        sum.fill(0.0);
        let mut scale = 1.0f32;
        for (index, o) in plan.iter().enumerate() {
            let ny = o.y0.wrapping_add(y.wrapping_mul(o.dy));
            let top = ny.wrapping_add(o.ey);
            let right = o.x0.wrapping_add(o.ex);
            let [bl, br, tl, tr] = &mut taps;
            noise_row(bl, o.x0, o.dx, ny, o.z);
            noise_row(br, right, o.dx, ny, o.z);
            noise_row(tl, o.x0, o.dx, top, o.z);
            noise_row(tr, right, o.dx, top, o.z);
            // bl becomes the blended value
            for ((((v, &br), &tl), &tr), &bx) in bl.iter_mut().zip(br.iter()).zip(tl.iter()).zip(tr.iter()).zip(&weights) {
                *v = mix(by, mix(bx, tr, tl), mix(bx, br, *v));
            }
            let row = sum.iter_mut().zip(bl.iter()).map(|(s, &v)| (s, v as f32 / 65536.0));
            let subtract = fadeoff < 0.0 && index & 1 == 1;
            let wave = |v: f32| fast_sin((v as f64 * std::f64::consts::PI * 1.33f32 as f64) as f32);
            match mode {
                0 => row.for_each(|(s, v)| *s += v * scale),
                1 if subtract => row.for_each(|(s, v)| *s -= (v * scale).abs()),
                1 => row.for_each(|(s, v)| *s += (v * scale).abs()),
                2 => row.for_each(|(s, v)| *s += wave(v) * scale),
                _ if subtract => row.for_each(|(s, v)| *s -= ((v + wave(v)) * scale).abs()),
                _ => row.for_each(|(s, v)| *s += ((v + wave(v)) * scale).abs()),
            }
            scale *= fadeoff;
        }

        let signed = mode == 0 || mode == 2;
        let channel = |a: u8, b: u8| (a as f32, b as f32 - a as f32);
        let (r, g, b) = (channel(c0.r, c1.r), channel(c0.g, c1.g), channel(c0.b, c1.b));
        for (p, &s) in bmp.row_mut(y).iter_mut().zip(&sum) {
            let s = s * amplify;
            let mut v = if signed { (s - -1.0) / 2.0 } else { s };
            if v < 0.00001 {
                v = 0.00001;
            }
            let v = fast_pow(v, gamma);
            let q = |(from, range): (f32, f32)| (from + range * v).clamp(0.0, 255.0) as i32;
            *p = Pixel::new(q(r), q(g), q(b), 0);
        }
    }
    Ok(bmp.into())
}
