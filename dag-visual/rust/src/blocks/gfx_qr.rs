//! QR Code: a text or a web address that phones can read. Written after the standard ISO/IEC 18004.
use super::tools::*;
use crate::ctx::*;

/// Correction bytes per block, and number of blocks, for the levels L, M, Q, H and the sizes 1 to 40.
const EXTRA: [[u8; 40]; 4] = [
    [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const BLOCKS: [[u8; 40]; 4] = [
    [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

/// Bits for data and correction together.
fn room(v: usize) -> usize {
    let mut n = (16 * v + 128) * v + 64;
    if v >= 2 {
        let a = v / 7 + 2;
        n -= (25 * a - 10) * a - 55;
        if v >= 7 {
            n -= 36;
        }
    }
    n
}
fn data_bytes(v: usize, level: usize) -> usize {
    room(v) / 8 - EXTRA[level][v - 1] as usize * BLOCKS[level][v - 1] as usize
}
fn times(a: u8, b: u8) -> u8 {
    let mut z = 0u32;
    for i in (0..8).rev() {
        z = (z << 1) ^ ((z >> 7) * 0x11D);
        z ^= (b as u32 >> i & 1) * a as u32;
    }
    z as u8
}
/// The bytes that let a reader repair damage (Reed-Solomon).
fn correction(data: &[u8], count: usize) -> Vec<u8> {
    let mut poly = vec![0u8; count];
    poly[count - 1] = 1;
    let mut root = 1u8;
    for _ in 0..count {
        for j in 0..count {
            poly[j] = times(poly[j], root);
            if j + 1 < count {
                poly[j] ^= poly[j + 1];
            }
        }
        root = times(root, 2);
    }
    let mut rest = vec![0u8; count];
    for b in data {
        let k = b ^ rest.remove(0);
        rest.push(0);
        rest.iter_mut().zip(&poly).for_each(|(r, p)| *r ^= times(*p, k));
    }
    rest
}

struct Code {
    n: usize,
    dark: Vec<bool>,
    fixed: Vec<bool>,
}
impl Code {
    fn set(&mut self, x: i32, y: i32, on: bool) {
        if x >= 0 && y >= 0 && (x as usize) < self.n && (y as usize) < self.n {
            let i = y as usize * self.n + x as usize;
            self.dark[i] = on;
            self.fixed[i] = true;
        }
    }
    fn info(&mut self, level: usize, mask: usize) {
        let d = ([1u32, 0, 3, 2][level] << 3) | mask as u32;
        let mut r = d;
        for _ in 0..10 {
            r = (r << 1) ^ ((r >> 9) * 0x537);
        }
        let b = (d << 10 | r) ^ 0x5412;
        let bit = |i: u32| b >> i & 1 == 1;
        let n = self.n as i32;
        for i in 0..6 {
            self.set(8, i, bit(i as u32));
        }
        self.set(8, 7, bit(6));
        self.set(8, 8, bit(7));
        self.set(7, 8, bit(8));
        for i in 9..15 {
            self.set(14 - i, 8, bit(i as u32));
        }
        for i in 0..8 {
            self.set(n - 1 - i, 8, bit(i as u32));
        }
        for i in 8..15 {
            self.set(8, n - 15 + i, bit(i as u32));
        }
        self.set(8, n - 8, true);
    }
    /// How hard the pattern is to read; the mask with the lowest value is used.
    fn penalty(&self) -> i32 {
        let n = self.n;
        let mut sum = 0;
        for turned in [false, true] {
            let at = |i: usize, j: usize| if turned { self.dark[i * n + j] } else { self.dark[j * n + i] };
            for j in 0..n {
                let mut run = 0;
                let mut last = false;
                for i in 0..n {
                    if i > 0 && at(i, j) == last {
                        run += 1;
                        if run == 5 { sum += 3 } else if run > 5 { sum += 1 }
                    } else {
                        run = 1;
                        last = at(i, j);
                    }
                }
                for i in 0..n.saturating_sub(10) {
                    let p: u32 = (0..11).fold(0, |a, k| a << 1 | at(i + k, j) as u32);
                    if p == 0b10111010000 || p == 0b00001011101 {
                        sum += 40;
                    }
                }
            }
        }
        for y in 0..n - 1 {
            for x in 0..n - 1 {
                let c = self.dark[y * n + x];
                if c == self.dark[y * n + x + 1] && c == self.dark[(y + 1) * n + x] && c == self.dark[(y + 1) * n + x + 1] {
                    sum += 3;
                }
            }
        }
        let dark = self.dark.iter().filter(|d| **d).count() as i32;
        let all = (n * n) as i32;
        sum + ((dark * 20 - all * 10).abs() + all - 1) / all * 10 - 10
    }
}
fn encode(text: &[u8], level: usize) -> Option<Code> {
    let bits_for = |v: usize| if v < 10 { 8 } else { 16 };
    let v = (1..=40).find(|v| 4 + bits_for(*v) + text.len() * 8 <= data_bytes(*v, level) * 8)?;
    let mut bits: Vec<bool> = Vec::new();
    let push = |value: u32, count: usize, bits: &mut Vec<bool>| (0..count).rev().for_each(|i| bits.push(value >> i & 1 == 1));
    push(4, 4, &mut bits);
    push(text.len() as u32, bits_for(v), &mut bits);
    for b in text {
        push(*b as u32, 8, &mut bits);
    }
    let full = data_bytes(v, level);
    let end = (full * 8 - bits.len()).min(4);
    push(0, end, &mut bits);
    while bits.len() % 8 != 0 {
        bits.push(false);
    }
    let mut data: Vec<u8> = bits.chunks(8).map(|c| c.iter().fold(0, |a, b| a << 1 | *b as u8)).collect();
    let mut pad = 0xEC;
    while data.len() < full {
        data.push(pad);
        pad ^= 0xEC ^ 0x11;
    }
    // split into blocks, which are then written one byte at a time in turn
    let (count, extra) = (BLOCKS[level][v - 1] as usize, EXTRA[level][v - 1] as usize);
    let all = room(v) / 8;
    let short = count - all % count;
    let long = all / count - extra;
    let mut parts: Vec<(Vec<u8>, Vec<u8>)> = Vec::new();
    let mut k = 0;
    for i in 0..count {
        let l = long + (i >= short) as usize;
        let d = data[k..k + l].to_vec();
        k += l;
        let e = correction(&d, extra);
        parts.push((d, e));
    }
    let mut stream = Vec::with_capacity(all);
    for i in 0..=long {
        parts.iter().for_each(|p| stream.extend(p.0.get(i)));
    }
    for i in 0..extra {
        parts.iter().for_each(|p| stream.push(p.1[i]));
    }
    let n = v * 4 + 17;
    let mut q = Code { n, dark: vec![false; n * n], fixed: vec![false; n * n] };
    let m = n as i32;
    for i in 0..m {
        q.set(6, i, i % 2 == 0);
        q.set(i, 6, i % 2 == 0);
    }
    for (cx, cy) in [(3, 3), (m - 4, 3), (3, m - 4)] {
        for dy in -4..=4i32 {
            for dx in -4..=4i32 {
                let d = dx.abs().max(dy.abs());
                q.set(cx + dx, cy + dy, d != 2 && d != 4);
            }
        }
    }
    if v >= 2 {
        let a = v / 7 + 2;
        let step = if v == 32 { 26 } else { (v * 4 + a * 2 + 1) / (a * 2 - 2) * 2 };
        let mut at: Vec<i32> = (0..a - 1).map(|i| m - 7 - (i * step) as i32).collect();
        at.push(6);
        at.reverse();
        for (i, y) in at.iter().enumerate() {
            for (j, x) in at.iter().enumerate() {
                if (i == 0 && j == 0) || (i == 0 && j == a - 1) || (i == a - 1 && j == 0) {
                    continue;
                }
                for dy in -2..=2i32 {
                    for dx in -2..=2i32 {
                        q.set(x + dx, y + dy, dx.abs().max(dy.abs()) != 1);
                    }
                }
            }
        }
    }
    if v >= 7 {
        let mut r = v as u32;
        for _ in 0..12 {
            r = (r << 1) ^ ((r >> 11) * 0x1F25);
        }
        let b = (v as u32) << 12 | r;
        for i in 0..18 {
            let on = b >> i & 1 == 1;
            let (a, c) = (m - 11 + i % 3, i / 3);
            q.set(a, c, on);
            q.set(c, a, on);
        }
    }
    q.info(level, 0);
    let mut i = 0;
    let mut right = m - 1;
    while right >= 1 {
        if right == 6 {
            right = 5;
        }
        for t in 0..m {
            for j in 0..2 {
                let x = right - j;
                let y = if (right + 1) & 2 == 0 { m - 1 - t } else { t };
                let k = (y * m + x) as usize;
                if !q.fixed[k] && i < stream.len() * 8 {
                    q.dark[k] = stream[i >> 3] >> (7 - (i & 7)) & 1 == 1;
                    i += 1;
                }
            }
        }
        right -= 2;
    }
    let flip = |q: &mut Code, mask: usize| {
        for y in 0..n {
            for x in 0..n {
                let on = match mask {
                    0 => (x + y) % 2 == 0,
                    1 => y % 2 == 0,
                    2 => x % 3 == 0,
                    3 => (x + y) % 3 == 0,
                    4 => (x / 3 + y / 2) % 2 == 0,
                    5 => x * y % 2 + x * y % 3 == 0,
                    6 => (x * y % 2 + x * y % 3) % 2 == 0,
                    _ => ((x + y) % 2 + x * y % 3) % 2 == 0,
                };
                let k = y * n + x;
                q.dark[k] ^= on && !q.fixed[k];
            }
        }
    };
    let mut best = (i32::MAX, 0);
    for mask in 0..8 {
        flip(&mut q, mask);
        q.info(level, mask);
        best = best.min((q.penalty(), mask));
        flip(&mut q, mask);
    }
    flip(&mut q, best.1);
    q.info(level, best.1);
    Some(q)
}

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let text = c.string(0);
    let size = c.int(1).clamp(16, MAX_SIZE);
    let level = c.item(2);
    let shape = c.item(3);
    let border = c.float(4).max(0.0);
    let (dark, back) = (color(c, 5), color(c, 6));
    let Some(q) = encode(text.as_bytes(), level) else {
        return Err("The text is too long for a QR code. Shorten it, or choose a lower Repair setting.".into());
    };
    let n = q.n as i32;
    let cell = size as f32 / (n as f32 + border * 2.0);
    if cell < 2.0 {
        c.warn("The squares are smaller than 2 pixels. Raise Size, or shorten the text.");
    }
    if border < 4.0 {
        c.warn("Phones expect a border of 4 squares around the code.");
    }
    if tone(dark) > tone(back) {
        c.warn("Many phones can only read a dark code on a bright ground.");
    }
    let at = |x: i32, y: i32| x >= 0 && y >= 0 && x < n && y < n && q.dark[(y * n + x) as usize];
    // the three large squares in the corners stay whole
    let corner = |x: i32, y: i32| (x < 7 || x >= n - 7) && y < 7 || x < 7 && y >= n - 7;
    let on = |u: f32, v: f32| -> bool {
        let (x, y) = (u.floor() as i32, v.floor() as i32);
        let (a, b) = (u - x as f32 - 0.5, v - y as f32 - 0.5);
        if shape == 0 {
            return at(x, y);
        }
        if corner(x, y) {
            // rounded frame with a rounded square inside
            let (cx, cy) = (if x < 7 { 3.5 } else { n as f32 - 3.5 }, if y < 7 { 3.5 } else { n as f32 - 3.5 });
            let (dx, dy) = ((u - cx).abs(), (v - cy).abs());
            let round = |half: f32, r: f32| { let (p, q) = ((dx - half + r).max(0.0), (dy - half + r).max(0.0)); p.hypot(q) <= r && dx <= half && dy <= half };
            return round(3.5, 1.8) && !round(2.5, 1.1) || round(1.5, 0.8);
        }
        if shape == 1 {
            return at(x, y) && a.hypot(b) < 0.44;
        }
        // rounded outside corners where nothing is next to them, filled inside corners
        let (sx, sy) = (if a < 0.0 { -1 } else { 1 }, if b < 0.0 { -1 } else { 1 });
        if at(x, y) {
            at(x + sx, y) || at(x, y + sy) || a.hypot(b) < 0.5
        } else {
            at(x + sx, y) && at(x, y + sy) && at(x + sx, y + sy) && (0.5 - a.abs()).min(0.5 - b.abs()) < 0.25 && (a.abs() - 0.25).min(b.abs() - 0.25) > 0.0 && (0.25 - (0.5 - a.abs())).hypot(0.25 - (0.5 - b.abs())) > 0.25
        }
    };
    let mut out = Vec::with_capacity((size * size) as usize);
    let k = 1.0 / cell;
    for y in 0..size {
        for x in 0..size {
            let mut t = 0;
            for j in 0..4 {
                for i in 0..4 {
                    t += on((x as f32 + (i as f32 + 0.5) * 0.25) * k - border, (y as f32 + (j as f32 + 0.5) * 0.25) * k - border) as i32;
                }
            }
            out.push(blend(back, dark, t as f32 / 16.0));
        }
    }
    Ok(to_bitmap(size, size, &out).into())
}
