//! Two-dimensional complex Fourier transform for sizes 2^a·3^b (Stockham, radix 4, 3 and 2).
//! Eight columns at a time are copied to a small buffer, transformed there and written back
//! transposed, so every inner loop runs over eight neighbours in memory.

const L: usize = 8;
type V = [f32; L];

pub struct Fft {
    pub n: usize,
    factors: Vec<usize>,
    /// cos and −sin of 2πk/n
    c: Vec<f32>,
    s: Vec<f32>,
    ar: Vec<V>,
    ai: Vec<V>,
    br: Vec<V>,
    bi: Vec<V>,
    tr: Vec<f32>,
    ti: Vec<f32>,
}

macro_rules! each { ($l:ident, $($body:tt)*) => { for $l in 0..L { $($body)* } }; }

impl Fft {
    pub fn new(n: usize) -> Fft {
        let mut f = Vec::new();
        let mut m = n;
        while m % 4 == 0 { f.push(4); m /= 4; }
        while m % 2 == 0 { f.push(2); m /= 2; }
        while m % 3 == 0 { f.push(3); m /= 3; }
        assert!(m == 1 && n % L == 0, "unsupported size");
        let ang = |k: usize| 2.0 * std::f64::consts::PI * k as f64 / n as f64;
        Fft {
            n, factors: f,
            c: (0..n).map(|k| ang(k).cos() as f32).collect(),
            s: (0..n).map(|k| -ang(k).sin() as f32).collect(),
            ar: vec![[0.0; L]; n], ai: vec![[0.0; L]; n], br: vec![[0.0; L]; n], bi: vec![[0.0; L]; n],
            tr: vec![0.0; n * n], ti: vec![0.0; n * n],
        }
    }
    /// Forward (e^{−ikx}), scaled by 1/n².
    pub fn forward(&mut self, re: &mut [f32], im: &mut [f32]) {
        self.both(re, im);
        let k = 1.0 / (self.n * self.n) as f32;
        for v in re.iter_mut() { *v *= k; }
        for v in im.iter_mut() { *v *= k; }
    }
    /// Inverse (e^{+ikx}), unscaled: the same transform with the two parts swapped.
    pub fn inverse(&mut self, re: &mut [f32], im: &mut [f32]) {
        self.both(im, re);
    }
    fn both(&mut self, re: &mut [f32], im: &mut [f32]) {
        let mut tr = std::mem::take(&mut self.tr);
        let mut ti = std::mem::take(&mut self.ti);
        self.columns(re, im, &mut tr, &mut ti);
        self.columns(&tr, &ti, re, im);
        self.tr = tr;
        self.ti = ti;
    }
    /// Transform every column of `re, im`; the result comes out transposed.
    fn columns(&mut self, re: &[f32], im: &[f32], or: &mut [f32], oi: &mut [f32]) {
        let n = self.n;
        for x in (0..n).step_by(L) {
            for y in 0..n {
                let o = y * n + x;
                self.ar[y].copy_from_slice(&re[o..o + L]);
                self.ai[y].copy_from_slice(&im[o..o + L]);
            }
            let (mut m, mut s) = (n, 1);
            for f in 0..self.factors.len() {
                let r = self.factors[f];
                match r {
                    4 => pass4(m, s, n, &self.c, &self.s, &self.ar, &self.ai, &mut self.br, &mut self.bi),
                    2 => pass2(m, s, n, &self.c, &self.s, &self.ar, &self.ai, &mut self.br, &mut self.bi),
                    _ => pass3(m, s, n, &self.c, &self.s, &self.ar, &self.ai, &mut self.br, &mut self.bi),
                }
                std::mem::swap(&mut self.ar, &mut self.br);
                std::mem::swap(&mut self.ai, &mut self.bi);
                m /= r;
                s *= r;
            }
            for l in 0..L {
                let o = (x + l) * n;
                let (a, b) = (&mut or[o..o + n], &mut oi[o..o + n]);
                for y in 0..n { a[y] = self.ar[y][l]; b[y] = self.ai[y][l]; }
            }
        }
    }
}

#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn pass4(m: usize, s: usize, n: usize, c: &[f32], sn: &[f32], xr: &[V], xi: &[V], yr: &mut [V], yi: &mut [V]) {
    let q = m / 4;
    let (xr, xi, yr, yi) = (&xr[..n], &xi[..n], &mut yr[..n], &mut yi[..n]);
    for p in 0..q {
        let t = p * (n / m);
        let (w1, v1, w2, v2, w3, v3) = (c[t], sn[t], c[2 * t], sn[2 * t], c[3 * t], sn[3 * t]);
        for j in 0..s {
            let i = j + s * p;
            let (ar, ai) = (xr[i], xi[i]);
            let (br, bi) = (xr[i + s * q], xi[i + s * q]);
            let (cr, ci) = (xr[i + 2 * s * q], xi[i + 2 * s * q]);
            let (dr, di) = (xr[i + 3 * s * q], xi[i + 3 * s * q]);
            let o = j + s * 4 * p;
            let (mut r0, mut i0, mut r1, mut i1) = ([0.0; L], [0.0; L], [0.0; L], [0.0; L]);
            let (mut r2, mut i2, mut r3, mut i3) = ([0.0; L], [0.0; L], [0.0; L], [0.0; L]);
            each!(l,
                let (pr, pi) = (ar[l] + cr[l], ai[l] + ci[l]);
                let (qr, qi) = (br[l] + dr[l], bi[l] + di[l]);
                let (ur, ui) = (ar[l] - cr[l], ai[l] - ci[l]);
                // −i (b − d)
                let (vr, vi) = (bi[l] - di[l], dr[l] - br[l]);
                r0[l] = pr + qr; i0[l] = pi + qi;
                let (a, b) = (ur + vr, ui + vi);
                r1[l] = a * w1 - b * v1; i1[l] = a * v1 + b * w1;
                let (a, b) = (pr - qr, pi - qi);
                r2[l] = a * w2 - b * v2; i2[l] = a * v2 + b * w2;
                let (a, b) = (ur - vr, ui - vi);
                r3[l] = a * w3 - b * v3; i3[l] = a * v3 + b * w3;
            );
            yr[o] = r0; yi[o] = i0; yr[o + s] = r1; yi[o + s] = i1;
            yr[o + 2 * s] = r2; yi[o + 2 * s] = i2; yr[o + 3 * s] = r3; yi[o + 3 * s] = i3;
        }
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn pass2(m: usize, s: usize, n: usize, c: &[f32], sn: &[f32], xr: &[V], xi: &[V], yr: &mut [V], yi: &mut [V]) {
    let q = m / 2;
    for p in 0..q {
        let t = p * (n / m);
        let (w, v) = (c[t], sn[t]);
        for j in 0..s {
            let i = j + s * p;
            let (ar, ai, br, bi) = (xr[i], xi[i], xr[i + s * q], xi[i + s * q]);
            let o = j + s * 2 * p;
            each!(l,
                yr[o][l] = ar[l] + br[l]; yi[o][l] = ai[l] + bi[l];
                let (a, b) = (ar[l] - br[l], ai[l] - bi[l]);
                yr[o + s][l] = a * w - b * v; yi[o + s][l] = a * v + b * w;
            );
        }
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn pass3(m: usize, s: usize, n: usize, c: &[f32], sn: &[f32], xr: &[V], xi: &[V], yr: &mut [V], yi: &mut [V]) {
    let q = m / 3;
    const H: f32 = 0.866_025_4;
    for p in 0..q {
        let t = p * (n / m);
        let (w1, v1, w2, v2) = (c[t], sn[t], c[2 * t], sn[2 * t]);
        for j in 0..s {
            let i = j + s * p;
            let (ar, ai, br, bi, cr, ci) = (xr[i], xi[i], xr[i + s * q], xi[i + s * q], xr[i + 2 * s * q], xi[i + 2 * s * q]);
            let o = j + s * 3 * p;
            each!(l,
                let (pr, pi) = (br[l] + cr[l], bi[l] + ci[l]);
                let (ur, ui) = (ar[l] - 0.5 * pr, ai[l] - 0.5 * pi);
                let (vr, vi) = (H * (bi[l] - ci[l]), H * (cr[l] - br[l]));
                yr[o][l] = ar[l] + pr; yi[o][l] = ai[l] + pi;
                let (a, b) = (ur + vr, ui + vi);
                yr[o + s][l] = a * w1 - b * v1; yi[o + s][l] = a * v1 + b * w1;
                let (a, b) = (ur - vr, ui - vi);
                yr[o + 2 * s][l] = a * w2 - b * v2; yi[o + 2 * s][l] = a * v2 + b * w2;
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn matches_the_sum_and_inverts() {
        for n in [16usize, 24, 48, 96, 128, 192] {
            let mut f = Fft::new(n);
            let mut re = vec![0.0; n * n];
            let mut im = vec![0.0; n * n];
            // one plane wave lands in one cell
            for y in 0..n { for x in 0..n {
                let a = 2.0 * std::f64::consts::PI * (3 * x + (n - 2) * y) as f64 / n as f64;
                re[y * n + x] = a.cos() as f32; im[y * n + x] = a.sin() as f32;
            } }
            let keep = (re.clone(), im.clone());
            f.forward(&mut re, &mut im);
            for y in 0..n { for x in 0..n {
                let want = if x == 3 && y == n - 2 { 1.0 } else { 0.0 };
                assert!((re[y * n + x] - want).abs() < 1e-4 && im[y * n + x].abs() < 1e-4, "n {n} at {x},{y}");
            } }
            f.inverse(&mut re, &mut im);
            for i in 0..n * n { assert!((re[i] - keep.0[i]).abs() < 1e-4 && (im[i] - keep.1[i]).abs() < 1e-4); }
        }
    }
}
