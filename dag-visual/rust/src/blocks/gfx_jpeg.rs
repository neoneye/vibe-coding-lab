//! Bad JPEG: what is left of a picture that was saved too small, too often, or got damaged on the way.
use super::tools::*;
use crate::ctx::*;

const LIGHT: [f32; 64] = [
    16., 11., 10., 16., 24., 40., 51., 61., 12., 12., 14., 19., 26., 58., 60., 55., 14., 13., 16., 24., 40., 57., 69., 56., 14., 17., 22., 29., 51., 87., 80., 62., 18., 22., 37., 56., 68., 109., 103., 77., 24., 35., 55., 64.,
    81., 104., 113., 92., 49., 64., 78., 87., 103., 121., 120., 101., 72., 92., 95., 98., 112., 100., 103., 99.,
];
const COLOR: [f32; 64] = [
    17., 18., 24., 47., 99., 99., 99., 99., 18., 21., 26., 66., 99., 99., 99., 99., 24., 26., 56., 99., 99., 99., 99., 99., 47., 66., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99.,
    99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99., 99.,
];

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let (w, h) = (src.w as usize, src.h as usize);
    let quality = c.float(0).clamp(1.0, 100.0);
    let block = c.int(1).clamp(1, 8) as usize;
    let smear = [1usize, 2, 4, 8][c.item(2).min(3)];
    let times = c.int(3).clamp(1, 20);
    let damage = c.float(4) * 0.01;
    let mut r = Rng::new(c.int(5));
    let scale = if quality < 50.0 { 50.0 / quality } else { 2.0 - quality * 0.02 };
    // one row for each wave of the cosine transform
    let waves: [[f32; 8]; 8] = std::array::from_fn(|k| std::array::from_fn(|i| ((i as f32 + 0.5) * k as f32 * std::f32::consts::PI / 8.0).cos() * if k == 0 { 0.125f32.sqrt() } else { 0.5 }));
    // larger blocks: the picture is worked on in a smaller size
    let (sw, sh) = (w.div_ceil(block), h.div_ceil(block));
    let mut planes: Vec<Vec<f32>> = vec![vec![0.0; sw * sh]; 3];
    for y in 0..sh {
        for x in 0..sw {
            let (mut s, mut n) = ([0.0f32; 3], 0.0);
            for j in y * block..((y + 1) * block).min(h) {
                for p in &src.px[j * w + x * block..j * w + ((x + 1) * block).min(w)] {
                    s = [s[0] + p.r as f32, s[1] + p.g as f32, s[2] + p.b as f32];
                    n += 1.0;
                }
            }
            let [r, g, b] = s.map(|v| v / n);
            planes[0][y * sw + x] = r * 0.299 + g * 0.587 + b * 0.114 - 128.0;
            planes[1][y * sw + x] = b * 0.5 - r * 0.1687 - g * 0.3313;
            planes[2][y * sw + x] = r * 0.5 - g * 0.4187 - b * 0.0813;
        }
    }
    for round in 0..times {
        // someone cut off a few pixels before saving again
        let (ox, oy) = if round == 0 { (0, 0) } else { ((round as usize * 3) % 8, (round as usize * 5) % 8) };
        for (k, p) in planes.iter_mut().enumerate() {
            let s = if k == 0 { 1 } else { smear };
            let (pw, ph) = (sw.div_ceil(s), sh.div_ceil(s));
            let mut q = vec![0.0f32; pw * ph];
            for y in 0..ph {
                for x in 0..pw {
                    let (mut t, mut n) = (0.0, 0.0);
                    for j in y * s..((y + 1) * s).min(sh) {
                        for i in x * s..((x + 1) * s).min(sw) {
                            t += p[j * sw + i];
                            n += 1.0;
                        }
                    }
                    q[y * pw + x] = t / n;
                }
            }
            let table: [f32; 64] = std::array::from_fn(|i| ((if k == 0 { LIGHT[i] } else { COLOR[i] }) * scale * (1.0 + round as f32 * 0.04)).clamp(1.0, 2000.0));
            // damage: the numbers of a block are stored as steps from the one before, so one error stays until the line ends
            let mut wrong = 0.0f32;
            for by in 0..(ph + oy).div_ceil(8) {
                wrong *= 0.3;
                for bx in 0..(pw + ox).div_ceil(8) {
                    let at = |i: usize, j: usize| ((by * 8 + j) as i32 - oy as i32, (bx * 8 + i) as i32 - ox as i32);
                    let mut a = [[0.0f32; 8]; 8];
                    for (j, row) in a.iter_mut().enumerate() {
                        for (i, v) in row.iter_mut().enumerate() {
                            let (y, x) = at(i, j);
                            *v = q[y.clamp(0, ph as i32 - 1) as usize * pw + x.clamp(0, pw as i32 - 1) as usize];
                        }
                    }
                    let mut t = [[0.0f32; 8]; 8];
                    for j in 0..8 {
                        for u in 0..8 {
                            t[j][u] = (0..8).map(|i| a[j][i] * waves[u][i]).sum();
                        }
                    }
                    let mut f = [[0.0f32; 8]; 8];
                    for v in 0..8 {
                        for u in 0..8 {
                            let s: f32 = (0..8).map(|j| t[j][u] * waves[v][j]).sum();
                            let m = table[v * 8 + u];
                            f[v][u] = (s / m).round() * m;
                        }
                    }
                    if damage > 0.0 && round == 0 {
                        if r.unit() < damage * 0.03 {
                            wrong += (r.unit() - 0.5) * if k == 0 { 900.0 } else { 1300.0 };
                        }
                        f[0][0] += wrong;
                        if r.unit() < damage * 0.02 {
                            f[(r.next() & 7) as usize][(r.next() & 7) as usize] += (r.unit() - 0.5) * 1400.0;
                        }
                    }
                    for u in 0..8 {
                        for j in 0..8 {
                            t[j][u] = (0..8).map(|v| f[v][u] * waves[v][j]).sum();
                        }
                    }
                    for j in 0..8 {
                        for i in 0..8 {
                            let (y, x) = at(i, j);
                            if y >= 0 && x >= 0 && (y as usize) < ph && (x as usize) < pw {
                                q[y as usize * pw + x as usize] = (0..8).map(|u| t[j][u] * waves[u][i]).sum::<f32>().clamp(-128.0, 127.0);
                            }
                        }
                    }
                }
            }
            for y in 0..sh {
                for x in 0..sw {
                    p[y * sw + x] = q[y / s * pw + x / s];
                }
            }
        }
    }
    let mut out = src.clone();
    for y in 0..h {
        for x in 0..w {
            let i = y / block * sw + x / block;
            let (l, u, v) = (planes[0][i] + 128.0, planes[1][i], planes[2][i]);
            let p = &mut out.px[y * w + x];
            (p.r, p.g, p.b) = (byte(l + 1.402 * v), byte(l - 0.3441 * u - 0.7141 * v), byte(l + 1.772 * u));
        }
    }
    Ok(out.into())
}
