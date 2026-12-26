//! Helpers shared by the newer blocks: random numbers, noise, premultiplied colours, blurring and distances.
use crate::buffer::*;
use crate::ctx::*;
use std::borrow::Cow;

/// Premultiplied colour, 0 to 255 in every channel.
pub type Rgba = [f32; 4];

pub fn mix32(mut h: u32) -> u32 {
    h ^= h >> 16;
    h = h.wrapping_mul(0x85eb_ca6b);
    h ^= h >> 13;
    h = h.wrapping_mul(0xc2b2_ae35);
    h ^ (h >> 16)
}
/// A random number that depends only on the seed and the position.
#[inline(always)]
pub fn hash(seed: i32, x: i32, y: i32) -> u32 {
    let a = mix32((seed as u32).wrapping_mul(0x9E37_79B1) ^ 0x5bd1_e995);
    let b = mix32(a ^ (x as u32).wrapping_mul(0x27d4_eb2f));
    mix32(b.wrapping_add((y as u32).wrapping_mul(0x1656_67b1)))
}
/// 0 <= result < 1.
#[inline(always)]
pub fn unit(h: u32) -> f32 {
    (h >> 8) as f32 / 16_777_216.0
}

pub struct Rng(u32);
impl Rng {
    pub fn new(seed: i32) -> Rng {
        Rng(hash(seed, 17, 71) | 1)
    }
    #[inline(always)]
    pub fn next(&mut self) -> u32 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 17;
        self.0 ^= self.0 << 5;
        self.0
    }
    #[inline(always)]
    pub fn unit(&mut self) -> f32 {
        unit(self.next())
    }
    /// 0 <= result < n.
    #[inline(always)]
    pub fn below(&mut self, n: i32) -> i32 {
        ((self.next() as u64 * n.max(1) as u64) >> 32) as i32
    }
}

/// Smooth noise between 0 and 1, one bump per unit.
pub fn noise(seed: i32, x: f32, y: f32) -> f32 {
    let (xf, yf) = (x.floor(), y.floor());
    let (xi, yi) = (xf as i32, yf as i32);
    let s = |t: f32| t * t * (3.0 - 2.0 * t);
    let (u, v) = (s(x - xf), s(y - yf));
    let g = |i: i32, j: i32| unit(hash(seed, xi + i, yi + j));
    let (a, b) = (g(0, 0) + (g(1, 0) - g(0, 0)) * u, g(0, 1) + (g(1, 1) - g(0, 1)) * u);
    a + (b - a) * v
}

pub fn no_input(c: &Ctx) {
    if !c.inputs.is_empty() {
        c.warn(format!("{} doesn't need any input. It will be ignored.", c.label));
    }
}
/// The size from the first two settings.
pub fn size(c: &Ctx) -> (i32, i32) {
    (c.int(0).clamp(1, MAX_SIZE), c.int(1).clamp(1, MAX_SIZE))
}

/// Some blocks, such as Perlin, leave alpha at 0 in a picture that is meant to be seen. Such a picture is taken as
/// opaque. One that is the same transparent colour all over really is empty.
pub fn visible(b: &Bitmap) -> Cow<'_, Bitmap> {
    if b.px.iter().any(|p| p.a != 0) || b.px.iter().all(|p| *p == b.px[0]) {
        return Cow::Borrowed(b);
    }
    Cow::Owned(Bitmap { w: b.w, h: b.h, px: b.px.iter().map(|p| Pixel { a: 255, ..*p }).collect() })
}

/// Brightness of a pixel, 0 to 1.
#[inline(always)]
pub fn light(p: Pixel) -> f32 {
    (p.r as f32 * 0.299 + p.g as f32 * 0.587 + p.b as f32 * 0.114) * (1.0 / 255.0)
}
#[inline(always)]
pub fn premultiply(p: Pixel) -> Rgba {
    let a = p.a as f32 * (1.0 / 255.0);
    [p.r as f32 * a, p.g as f32 * a, p.b as f32 * a, p.a as f32]
}
#[inline(always)]
pub fn byte(v: f32) -> u8 {
    (v + 0.5) as u8
}
#[inline(always)]
pub fn unpremultiply(c: Rgba) -> Pixel {
    let k = if c[3] > 0.0 { 255.0 / c[3] } else { 0.0 };
    Pixel { r: byte(c[0] * k), g: byte(c[1] * k), b: byte(c[2] * k), a: byte(c[3]) }
}
pub fn to_floats(b: &Bitmap) -> Vec<Rgba> {
    b.px.iter().map(|p| premultiply(*p)).collect()
}
pub fn to_bitmap(w: i32, h: i32, px: &[Rgba]) -> Bitmap {
    Bitmap { w, h, px: px.iter().map(|c| unpremultiply(*c)).collect() }
}
/// A colour setting as a premultiplied colour.
pub fn color(c: &Ctx, i: usize) -> Rgba {
    premultiply(c.pixel(i))
}
#[inline(always)]
pub fn blend<const N: usize>(a: [f32; N], b: [f32; N], t: f32) -> [f32; N] {
    std::array::from_fn(|i| a[i] + (b[i] - a[i]) * t)
}
/// `a` on top of `b`, both premultiplied.
#[inline(always)]
pub fn over(a: Rgba, b: Rgba) -> Rgba {
    let k = 1.0 - a[3] * (1.0 / 255.0);
    std::array::from_fn(|i| a[i] + b[i] * k)
}

/// Reads between pixels; (0, 0) is the middle of the first one. Outside, the edge continues.
#[inline(always)]
pub fn sample<const N: usize>(px: &[[f32; N]], w: i32, h: i32, x: f32, y: f32) -> [f32; N] {
    let x = x.max(0.0).min((w - 1) as f32);
    let y = y.max(0.0).min((h - 1) as f32);
    let (xi, yi) = (x as i32, y as i32);
    let (u, v) = (x - xi as f32, y - yi as f32);
    let i = yi as usize * w as usize + xi as usize;
    let dx = (xi + 1 < w) as usize;
    let dy = if yi + 1 < h { w as usize } else { 0 };
    let (a, b, c, d) = (px[i], px[i + dx], px[i + dy], px[i + dy + dx]);
    std::array::from_fn(|k| {
        let t = a[k] + (b[k] - a[k]) * u;
        let m = c[k] + (d[k] - c[k]) * u;
        t + (m - t) * v
    })
}
/// The same, but the picture repeats.
#[inline(always)]
pub fn sample_tiled(px: &[Rgba], w: i32, h: i32, x: f32, y: f32) -> Rgba {
    let (xf, yf) = (x.floor(), y.floor());
    let (u, v) = (x - xf, y - yf);
    let (x0, y0) = ((xf as i32).rem_euclid(w), (yf as i32).rem_euclid(h));
    let x1 = if x0 + 1 == w { 0 } else { x0 + 1 };
    let y1 = if y0 + 1 == h { 0 } else { y0 + 1 };
    let at = |x: i32, y: i32| px[y as usize * w as usize + x as usize];
    blend(blend(at(x0, y0), at(x1, y0), u), blend(at(x0, y1), at(x1, y1), u), v)
}

/// Three box blurs in a row look like a soft lens. The radius may be a fraction.
pub fn soften<const N: usize>(px: &mut Vec<[f32; N]>, w: i32, h: i32, radius: f32) {
    if radius < 0.05 {
        return;
    }
    let (w, h) = (w as usize, h as usize);
    let mut turned = vec![[0.0; N]; px.len()];
    rows(px, &mut turned, w, h, radius);
    rows(&turned, px, h, w, radius);
}
/// Blurs along the rows and turns the picture, so that a second call does the columns.
fn rows<const N: usize>(src: &[[f32; N]], dst: &mut [[f32; N]], w: usize, h: usize, radius: f32) {
    // Each of the three passes gets a share of the radius.
    let radius = radius * 0.6;
    let ri = radius.floor() as i32;
    let edge = radius - ri as f32;
    let inv = 1.0 / (2.0 * radius + 1.0);
    let last = w as i32 - 1;
    let (mut a, mut b) = (vec![[0.0; N]; w], vec![[0.0; N]; w]);
    for y in 0..h {
        a.copy_from_slice(&src[y * w..(y + 1) * w]);
        for _ in 0..3 {
            let get = |x: i32| a[x.clamp(0, last) as usize];
            let mut sum = [0.0f32; N];
            for x in -ri..=ri {
                let p = get(x);
                for k in 0..N {
                    sum[k] += p[k];
                }
            }
            for x in 0..=last {
                let (next, before, first) = (get(x + ri + 1), get(x - ri - 1), get(x - ri));
                for k in 0..N {
                    b[x as usize][k] = ((sum[k] + edge * (next[k] + before[k])) * inv).max(0.0);
                    sum[k] += next[k] - first[k];
                }
            }
            std::mem::swap(&mut a, &mut b);
        }
        for x in 0..w {
            dst[x * h + y] = a[x];
        }
    }
}

/// For every pixel inside, how far it is to the nearest pixel outside (0 outside). The border of the picture
/// counts as inside. Exact, after Felzenszwalb and Huttenlocher.
pub fn distance_inside(inside: &[bool], w: i32, h: i32) -> Vec<f32> {
    const FAR: f32 = 1e12;
    let (w, h) = (w as usize, h as usize);
    let mut d: Vec<f32> = inside.iter().map(|&i| if i { FAR } else { 0.0 }).collect();
    let n = w.max(h);
    let (mut f, mut v, mut z) = (vec![0.0f32; n], vec![0usize; n], vec![0.0f32; n + 1]);
    let mut line = |d: &mut [f32], start: usize, step: usize, n: usize| {
        for i in 0..n {
            f[i] = d[start + i * step];
        }
        let mut k = 0usize;
        v[0] = 0;
        z[0] = -FAR;
        z[1] = FAR;
        for q in 1..n {
            loop {
                let p = v[k];
                let s = ((f[q] - f[p]) + (q * q) as f32 - (p * p) as f32) / (2 * (q - p)) as f32;
                if s <= z[k] && k > 0 {
                    k -= 1;
                    continue;
                }
                if s <= z[k] {
                    v[0] = q;
                    z[1] = FAR;
                } else {
                    k += 1;
                    v[k] = q;
                    z[k] = s;
                    z[k + 1] = FAR;
                }
                break;
            }
        }
        k = 0;
        for q in 0..n {
            while k + 1 < n && z[k + 1] < q as f32 {
                k += 1;
            }
            let e = q as f32 - v[k] as f32;
            d[start + q * step] = e * e + f[v[k]];
        }
    };
    for x in 0..w {
        line(&mut d, x, w, h);
    }
    for y in 0..h {
        line(&mut d, y * w, 1, w);
    }
    let most = (w + h) as f32;
    d.iter().map(|v| v.sqrt().min(most)).collect()
}
