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

// ---- textures --------------------------------------------------------------------------------

/// Noise made of slopes, about -1 to 1, which repeats after `px` by `py` units.
#[inline]
pub fn slopes(seed: i32, x: f32, y: f32, px: i32, py: i32) -> f32 {
    let (xf, yf) = (x.floor(), y.floor());
    let (u, v) = (x - xf, y - yf);
    let (x0, y0) = ((xf as i32).rem_euclid(px), (yf as i32).rem_euclid(py));
    let x1 = if x0 + 1 == px { 0 } else { x0 + 1 };
    let y1 = if y0 + 1 == py { 0 } else { y0 + 1 };
    let g = |i: i32, j: i32, dx: f32, dy: f32| {
        let h = hash(seed, i, j);
        ((h & 0xffff) as f32 / 32767.5 - 1.0) * dx + ((h >> 16) as f32 / 32767.5 - 1.0) * dy
    };
    let ease = |t: f32| t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
    let (s, t) = (ease(u), ease(v));
    let (a, b) = (g(x0, y0, u, v), g(x1, y0, u - 1.0, v));
    let (c, d) = (g(x0, y1, u, v - 1.0), g(x1, y1, u - 1.0, v - 1.0));
    let (a, c) = (a + (b - a) * s, c + (d - c) * s);
    (a + (c - a) * t) * 1.7
}
/// Several sizes of `slopes` on top of each other. Every size is half of the one before.
pub fn layers(seed: i32, x: f32, y: f32, px: i32, py: i32, count: i32, gain: f32) -> f32 {
    let (mut sum, mut k, mut all, mut f) = (0.0, 1.0, 0.0, 1);
    for i in 0..count.clamp(1, 12) {
        sum += slopes(seed.wrapping_add(i * 57), x * f as f32, y * f as f32, px.max(1) * f, py.max(1) * f) * k;
        all += k * k;
        k *= gain;
        f *= 2;
    }
    sum / all.sqrt()
}
/// A smooth function of the position, computed at every `step`-th pixel and drawn between them.
pub fn coarse<const N: usize>(w: i32, h: i32, step: i32, f: impl Fn(f32, f32) -> [f32; N]) -> impl Fn(i32, i32) -> [f32; N] {
    let (cw, ch) = (w / step + 2, h / step + 2);
    let grid: Vec<[f32; N]> = (0..cw * ch).map(|i| f((i % cw * step) as f32, (i / cw * step) as f32)).collect();
    let k = 1.0 / step as f32;
    move |x, y| sample(&grid, cw, ch, x as f32 * k, y as f32 * k)
}
pub fn smooth(a: f32, b: f32, x: f32) -> f32 {
    let t = ((x - a) / (b - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// How a surface is lit whose heights are given in pixels: 1 where it is flat, less in the shade. The light comes
/// from `direction`, where 0 is the top and 90 is the right.
pub fn relief(z: &[f32], w: i32, h: i32, direction: f32, tiled: bool) -> Vec<f32> {
    let turn = direction.to_radians();
    let (lx, ly) = (turn.sin(), -turn.cos());
    let row = w as usize;
    let next = |i: i32, n: i32| if i + 1 < n { i + 1 } else if tiled { 0 } else { i };
    let prev = |i: i32, n: i32| if i > 0 { i - 1 } else if tiled { n - 1 } else { i };
    let mut out = Vec::with_capacity(z.len());
    for y in 0..h {
        let (a, b, m) = (prev(y, h) as usize * row, next(y, h) as usize * row, y as usize * row);
        for x in 0..w {
            let dx = (z[m + next(x, w) as usize] - z[m + prev(x, w) as usize]) * 0.5;
            let dy = (z[b + x as usize] - z[a + x as usize]) * 0.5;
            out.push(((1.0 - dx * lx - dy * ly) / (1.0 + dx * dx + dy * dy).sqrt()).max(0.0));
        }
    }
    out
}
/// A colour in that light. More than 1 moves it towards white.
#[inline(always)]
pub fn lit(c: Rgba, light: f32) -> Rgba {
    if light <= 1.0 {
        return [c[0] * light, c[1] * light, c[2] * light, c[3]];
    }
    let t = ((light - 1.0) * 0.6).min(1.0);
    blend(c, [c[3]; 4], t)
}

/// The size and the picture of a block that can work with or without an input.
pub fn canvas<'a>(c: &'a Ctx) -> Result<(i32, i32, Option<Cow<'a, Bitmap>>), String> {
    if c.inputs.is_empty() {
        let (w, h) = size(c);
        return Ok((w, h, None));
    }
    let b = visible(c.bitmap()?);
    Ok((b.w, b.h, Some(b)))
}

/// Points scattered over a plane that repeats, one in each cell of a grid.
pub struct Cells {
    cols: i32,
    rows: i32,
    points: Vec<(f32, f32)>,
    /// The points around the place that was asked for last.
    around: [(usize, f32, f32); 25],
    last: (i32, i32),
}
pub struct Near {
    /// Distances to the nearest and the second nearest point, and to the border between them.
    pub first: f32,
    pub second: f32,
    pub edge: f32,
    /// The same, but rounded where three cells meet.
    pub round: f32,
    /// Which point it is, and where it lies from here.
    pub id: usize,
    pub to: (f32, f32),
}
impl Cells {
    /// `scatter` is 0 for a regular grid and 1 for a random one.
    pub fn new(seed: i32, cols: i32, rows: i32, scatter: f32) -> Cells {
        let (cols, rows) = (cols.clamp(1, 2048), rows.clamp(1, 2048));
        let points = (0..cols * rows)
            .map(|i| {
                let h = hash(seed, i % cols, i / cols);
                (0.5 + ((h & 0xffff) as f32 / 65536.0 - 0.5) * scatter, 0.5 + ((h >> 16) as f32 / 65536.0 - 0.5) * scatter)
            })
            .collect();
        Cells { cols, rows, points, around: [(0, 0.0, 0.0); 25], last: (i32::MIN, 0) }
    }
    /// Moves every point. `f` gets the point and answers with a place that must lie in the same cell of the grid.
    pub fn shift(&mut self, f: impl Fn(f32, f32) -> (f32, f32)) {
        for (k, p) in self.points.iter_mut().enumerate() {
            let (i, j) = ((k as i32 % self.cols) as f32, (k as i32 / self.cols) as f32);
            let q = f(i + p.0, j + p.1);
            *p = ((q.0 - i).clamp(0.0, 1.0), (q.1 - j).clamp(0.0, 1.0));
        }
    }
    #[inline(always)]
    fn point(&self, i: i32, j: i32) -> (usize, f32, f32) {
        let k = (j.rem_euclid(self.rows) * self.cols + i.rem_euclid(self.cols)) as usize;
        let p = self.points[k];
        (k, i as f32 + p.0, j as f32 + p.1)
    }
    /// One cell of the grid is one unit wide and high.
    #[inline]
    pub fn at(&mut self, x: f32, y: f32) -> Near {
        let (xi, yi) = (x.floor() as i32, y.floor() as i32);
        if self.last != (xi, yi) {
            self.last = (xi, yi);
            self.around = std::array::from_fn(|n| self.point(xi + n as i32 % 5 - 2, yi + n as i32 / 5 - 2));
        }
        let (mut a, mut b, mut best) = (1e9f32, 1e9f32, 0);
        for (n, &(_, px, py)) in self.around.iter().enumerate() {
            let (dx, dy) = (px - x, py - y);
            let d = dx * dx + dy * dy;
            if d < a {
                b = a;
                a = d;
                best = n;
            } else if d < b {
                b = d;
            }
        }
        let (id, px, py) = self.around[best];
        let (mx, my) = (px - x, py - y);
        let (mut edge, mut sum) = (1e9f32, 0.0f32);
        for (n, &(_, px, py)) in self.around.iter().enumerate() {
            let (dx, dy) = (px - x, py - y);
            let (ex, ey) = (dx - mx, dy - my);
            let l = ex * ex + ey * ey;
            if n != best && l > 1e-8 {
                let e = ((mx + dx) * ex + (my + dy) * ey) * 0.5 / l.sqrt();
                edge = edge.min(e);
                let q = 1.0 / (e * e + 1e-6);
                sum += q * q;
            }
        }
        Near { first: a.sqrt(), second: b.sqrt(), edge: edge.max(0.0), round: 1.0 / sum.sqrt().sqrt(), id, to: (mx, my) }
    }
}

// ---- colours of a picture ---------------------------------------------------------------------

/// The colours that stand for a picture best: the box of colours with the largest spread is halved again and again.
pub fn main_colors(b: &Bitmap, count: usize) -> Vec<[f32; 3]> {
    let step = (b.px.len() / 40_000).max(1) | 1;
    let mut all: Vec<[u8; 3]> = b.px.iter().step_by(step).filter(|p| p.a > 127).map(|p| [p.r, p.g, p.b]).collect();
    if all.is_empty() {
        all.push([0; 3]);
    }
    let spread = |s: &[[u8; 3]]| {
        let mut best = (0.0f32, 0);
        for k in 0..3 {
            let mean = s.iter().map(|p| p[k] as f32).sum::<f32>() / s.len() as f32;
            let sum = s.iter().map(|p| (p[k] as f32 - mean).powi(2)).sum::<f32>() * [0.5, 1.0, 0.35][k];
            if sum > best.0 {
                best = (sum, k);
            }
        }
        best
    };
    let mut boxes = vec![(0usize, all.len(), spread(&all))];
    while boxes.len() < count.max(1) {
        let (i, &(from, to, (sum, k))) = boxes.iter().enumerate().max_by(|a, b| a.1 .2 .0.total_cmp(&b.1 .2 .0)).unwrap();
        if sum <= 0.0 {
            break;
        }
        let part = &mut all[from..to];
        part.sort_unstable_by_key(|p| p[k]);
        // cut at the mean, which keeps small groups of rare colours apart
        let mean = part.iter().map(|p| p[k] as f64).sum::<f64>() / part.len() as f64;
        let cut = part.partition_point(|p| p[k] as f64 <= mean).clamp(1, part.len() - 1);
        let (a, b) = (spread(&part[..cut]), spread(&part[cut..]));
        boxes[i] = (from, from + cut, a);
        boxes.push((from + cut, to, b));
    }
    let mut out: Vec<[f32; 3]> = boxes
        .iter()
        .map(|&(from, to, _)| {
            let mut s = [0.0f64; 3];
            all[from..to].iter().for_each(|p| (0..3).for_each(|k| s[k] += p[k] as f64));
            s.map(|v| (v / (to - from) as f64) as f32)
        })
        .collect();
    out.sort_by(|a, b| (a[0] * 0.3 + a[1] * 0.6 + a[2] * 0.1).total_cmp(&(b[0] * 0.3 + b[1] * 0.6 + b[2] * 0.1)));
    out
}
/// Which of the colours is most like this one.
#[inline]
pub fn closest(colors: &[[f32; 3]], p: [f32; 3]) -> usize {
    let mut best = (f32::MAX, 0);
    for (i, c) in colors.iter().enumerate() {
        let d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
        // the eye is most exact in green, and how exact it is in red and blue depends on the red
        let r = (p[0] + c[0]) * (0.5 / 256.0);
        let e = (2.0 + r) * d[0] * d[0] + 4.0 * d[1] * d[1] + (3.0 - r) * d[2] * d[2];
        if e < best.0 {
            best = (e, i);
        }
    }
    best.1
}
/// Smooths a picture without blurring its outlines, which leaves patches like those of a brush: of eight soft
/// spots around a pixel, the ones that are most even count.
pub fn patches(px: &[Rgba], w: i32, h: i32, radius: f32) -> Vec<Rgba> {
    if radius < 0.3 {
        return px.to_vec();
    }
    let mut a: Vec<[f32; 5]> = px
        .iter()
        .map(|p| {
            let l = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
            [p[0], p[1], p[2], p[3], l * l]
        })
        .collect();
    soften(&mut a, w, h, radius * 0.5);
    let off: Vec<(f32, f32)> = (0..8).map(|i| (i as f32 * std::f32::consts::FRAC_PI_4).sin_cos()).map(|(s, c)| (c * radius * 0.75, s * radius * 0.75)).collect();
    let mut out = Vec::with_capacity(px.len());
    for y in 0..h {
        for x in 0..w {
            let (mut sum, mut all) = ([0.0f32; 4], 0.0f32);
            for &(dx, dy) in &off {
                let (sx, sy) = (((x as f32 + dx + 0.5) as i32).clamp(0, w - 1), ((y as f32 + dy + 0.5) as i32).clamp(0, h - 1));
                let q = a[sy as usize * w as usize + sx as usize];
                let l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11;
                let v = 1.0 / (1.5 + (q[4] - l * l).max(0.0));
                let k = v * v * v;
                for i in 0..4 {
                    sum[i] += q[i] * k;
                }
                all += k;
            }
            out.push(sum.map(|v| v / all));
        }
    }
    out
}
/// Brightness of a premultiplied colour, 0 to 1. What is transparent counts as white paper.
#[inline(always)]
pub fn tone(p: Rgba) -> f32 {
    ((p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114 + 255.0 - p[3]) * (1.0 / 255.0)).clamp(0.0, 1.0)
}

/// A rounded surface over a shape: how high it is at each pixel, 0 outside and up to `width` pixels inside.
/// `mask` holds 0 to 1. `round` is 0 for a straight slope and 1 for a quarter circle.
pub fn dome(mask: &[f32], w: i32, h: i32, width: f32, round: f32) -> Vec<f32> {
    let inside: Vec<bool> = mask.iter().map(|m| *m > 0.5).collect();
    let far = if inside.iter().all(|v| *v) {
        // nothing to be far from but the edge of the picture
        (0..w * h).map(|i| { let (x, y) = (i % w, i / w); (x.min(y).min(w - 1 - x).min(h - 1 - y) + 1) as f32 }).collect()
    } else {
        distance_inside(&inside, w, h)
    };
    let mut z: Vec<[f32; 1]> = far
        .iter()
        .zip(mask)
        .map(|(d, m)| {
            let t = ((d - 0.5 + (m - 0.5).min(0.5)) / width).clamp(0.0, 1.0);
            [(t + ((1.0 - (1.0 - t) * (1.0 - t)).sqrt() - t) * round) * width]
        })
        .collect();
    soften(&mut z, w, h, (width * 0.12).clamp(0.7, 6.0));
    z.iter().map(|v| v[0]).collect()
}
/// What counts as the shape in a picture: its opaque parts or its bright parts.
pub fn shape_of(b: &Bitmap, bright: bool) -> Vec<f32> {
    b.px.iter().map(|p| if bright { smooth(0.35, 0.65, light(*p) * p.a as f32 / 255.0) } else { p.a as f32 / 255.0 }).collect()
}
