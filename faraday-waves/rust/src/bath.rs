//! Faraday waves in an open bath: the quasi-potential equations of Zhang & Viñals (J. Fluid Mech. 336,
//! 1997, eqs 2.22 and 2.23), third order in the wave height, with the finite-depth operator
//! D = k tanh(kH) of Craig & Sulem in place of |k|. Lengths are in 1/k₀ and times in 1/ω₀, the
//! wavenumber and angular frequency of the wave that answers at half the main drive frequency.
//!
//! The linear part (waves and viscosity) is advanced exactly for every wavenumber; the products
//! and the shaking use second-order Adams-Bashforth. Products are cut at two thirds of the grid's
//! largest wavenumber. The box is periodic: a piece of an endless bath.
//!
//! The equations hold for low waves. Shaken hard they grow without limit where a real liquid would
//! throw off drops, so crests above |h| = BRAKE_FROM lose energy to an extra damping.

use crate::fft::Fft;

pub const B_WAVES: usize = 0; // wavelengths across the periodic box
pub const B_GRAV: usize = 1; // G₀ = g k₀ / ω₀²
pub const B_CAP: usize = 2; // Γ₀ = σ k₀³ / (ρ ω₀²)
pub const B_GAMMA: usize = 3; // γ = 2 ν k₀² / ω₀
pub const B_DEPTH: usize = 4; // k₀ H
pub const B_NPER: usize = 5; // steps per main drive period (π in these units)
pub const B_ACC: usize = 6; // shaking: peak acceleration · k₀ / ω₀²
pub const B_RATIO: usize = 7; // second drive frequency / main one
pub const B_MIX: usize = 8; // χ: cos χ of the main one, sin χ of the second
pub const B_PSI: usize = 9; // phase of the second
pub const N_PAR: usize = 16;

const BRAKE_FROM: f32 = 0.45;
const BRAKE: f32 = 15.0;

/// The rows ky = 0..=cut of a spectrum of a real field; the rest is its mirror image.
struct Half { re: Vec<f32>, im: Vec<f32> }

pub struct Bath {
    n: usize,
    cut: usize,
    fft: Fft,
    /// size of the picture grid, finer than the grid of the calculation
    m: usize,
    fine: Fft,
    zm: (Vec<f32>, Vec<f32>),
    pub par: [f32; N_PAR],
    /// η, φ
    io: Vec<f32>,
    out: Vec<f32>,
    h: Half,
    p: Half,
    // the previous step's right-hand sides, already advanced by one step
    mh: Half,
    mp: Half,
    nh: Half,
    np: Half,
    kx: Vec<f32>,
    d: Vec<f32>,
    k2: Vec<f32>,
    l11: Vec<f32>,
    l12: Vec<f32>,
    l21: Vec<f32>,
    z: [(Vec<f32>, Vec<f32>); 8],
    dt: f64,
    step: u64,
    first: bool,
}

impl Bath {
    pub fn new(n: usize, m: usize) -> Bath {
        let cut = n / 3;
        let len = (cut + 1) * n;
        let half = || Half { re: vec![0.0; len], im: vec![0.0; len] };
        let v = || vec![0.0f32; len];
        Bath {
            n, cut, fft: Fft::new(n), m, fine: Fft::new(m), zm: (vec![0.0; m * m], vec![0.0; m * m]), par: [0.0; N_PAR],
            io: vec![0.0; 2 * n * n], out: vec![0.0; 4 * m * m],
            h: half(), p: half(), mh: half(), mp: half(), nh: half(), np: half(),
            kx: vec![0.0; n], d: v(), k2: v(), l11: v(), l12: v(), l21: v(),
            z: std::array::from_fn(|_| (vec![0.0; n * n], vec![0.0; n * n])),
            dt: 0.0, step: 0, first: true,
        }
    }
    pub fn ptr(&mut self, which: usize) -> *mut f32 {
        let n = self.n * self.n;
        match which {
            0 | 1 => self.io[which * n..].as_mut_ptr(),
            2 => self.par.as_mut_ptr(),
            _ => self.out.as_mut_ptr(),
        }
    }
    /// Tables for the current parameters.
    pub fn setup(&mut self) {
        let (n, q) = (self.n, self.par);
        self.dt = std::f64::consts::PI / q[B_NPER] as f64;
        let dk = 1.0 / q[B_WAVES] as f64;
        for x in 0..n { self.kx[x] = (if x <= n / 2 { x as f64 } else { x as f64 - n as f64 } * dk) as f32; }
        for y in 0..=self.cut {
            for x in 0..n {
                let i = y * n + x;
                let mx = if x <= n / 2 { x as f64 } else { x as f64 - n as f64 };
                let r2 = mx * mx + (y * y) as f64;
                if r2 > (self.cut * self.cut) as f64 {
                    self.d[i] = 0.0; self.k2[i] = 0.0; self.l11[i] = 0.0; self.l12[i] = 0.0; self.l21[i] = 0.0;
                    continue;
                }
                let k2 = r2 * dk * dk;
                let k = k2.sqrt();
                let d = k * (k * q[B_DEPTH] as f64).tanh();
                let spring = q[B_GRAV] as f64 + q[B_CAP] as f64 * k2;
                let w = (spring * d).sqrt();
                let e = (-(q[B_GAMMA] as f64) * k2 * self.dt).exp();
                self.d[i] = d as f32;
                self.k2[i] = k2 as f32;
                self.l11[i] = (e * (w * self.dt).cos()) as f32;
                let s = if w > 0.0 { (w * self.dt).sin() / w } else { self.dt };
                self.l12[i] = (e * d * s) as f32;
                self.l21[i] = (-e * spring * s) as f32;
            }
        }
    }
    /// Take η and φ from the page's grids.
    pub fn ready(&mut self) {
        self.setup();
        let n2 = self.n * self.n;
        self.z[0].0.copy_from_slice(&self.io[0..n2]);
        self.z[0].1.copy_from_slice(&self.io[n2..2 * n2]);
        let z = &mut self.z[0];
        self.fft.forward(&mut z.0, &mut z.1);
        split(self.n, self.cut, &self.z[0], &mut self.h, &mut self.p);
        self.trim();
        self.step = 0;
        self.first = true;
    }
    /// Drop what the grid cannot carry, and any change of the liquid's volume.
    fn trim(&mut self) {
        for (i, &k2) in self.k2.iter().enumerate() {
            if k2 == 0.0 { self.h.re[i] = 0.0; self.h.im[i] = 0.0; self.p.re[i] = 0.0; self.p.im[i] = 0.0; }
        }
    }
    pub fn steps(&mut self, count: usize) {
        for _ in 0..count { self.one(); }
    }
    fn one(&mut self) {
        let (n, cut, q) = (self.n, self.cut, self.par);
        let n2 = n * n;
        // the slopes, the vertical speed w = Dφ and ∇²φ on the grid
        {
            let (h, p, kx, d, k2) = (&self.h, &self.p, &self.kx, &self.d, &self.k2);
            let dk = 1.0 / q[B_WAVES];
            join(n, cut, &mut self.z[0], h, p, |i, x, _, a, b, c, e| { let k = kx[x]; let _ = i; (-k * b, k * a, -k * e, k * c) });
            join(n, cut, &mut self.z[1], h, p, |_, _, y, a, b, c, e| { let k = y as f32 * dk; (-k * b, k * a, -k * e, k * c) });
            join(n, cut, &mut self.z[2], h, p, |i, _, _, a, b, c, e| (a, b, -k2[i] * c, -k2[i] * e));
            join(n, cut, &mut self.z[3], h, p, |i, _, _, _, _, c, e| (d[i] * c, d[i] * e, c, e));
        }
        for z in &mut self.z[0..4] { self.fft.inverse(&mut z.0, &mut z.1); }
        // h w and h² w / 2
        {
            let (a, b) = self.z.split_at_mut(4);
            let (h, w) = (&a[2].0[..n2], &a[3].0[..n2]);
            let (r, s) = (&mut b[0].0[..n2], &mut b[0].1[..n2]);
            for i in 0..n2 { let t = h[i] * w[i]; r[i] = t; s[i] = 0.5 * h[i] * t; }
            self.fft.forward(&mut b[0].0, &mut b[0].1);
        }
        split(n, cut, &self.z[4], &mut self.nh, &mut self.np);
        {
            // W = D(h w), and the first two terms of the height equation
            let (d, k2) = (&self.d, &self.k2);
            join(n, cut, &mut self.z[4], &self.nh, &self.np, |i, _, _, a, b, _, _| (d[i] * a, d[i] * b, 0.0, 0.0));
            for i in 0..d.len() {
                self.nh.re[i] = -d[i] * self.nh.re[i] - k2[i] * self.np.re[i];
                self.nh.im[i] = -d[i] * self.nh.im[i] - k2[i] * self.np.im[i];
            }
            let z = &mut self.z[4];
            self.fft.inverse(&mut z.0, &mut z.1);
        }
        let t = self.step as f64 * self.dt;
        let (chi, r) = (q[B_MIX] as f64, q[B_RATIO] as f64);
        let shake = (q[B_ACC] as f64 * (chi.cos() * (2.0 * t).cos() + chi.sin() * (2.0 * r * t + q[B_PSI] as f64).cos())) as f32;
        {
            let (a, b) = self.z.split_at_mut(5);
            let (hx, fx) = (&a[0].0[..n2], &a[0].1[..n2]);
            let (hy, fy) = (&a[1].0[..n2], &a[1].1[..n2]);
            let (h, lf) = (&a[2].0[..n2], &a[2].1[..n2]);
            let (w, f) = (&a[3].0[..n2], &a[3].1[..n2]);
            let ww = &a[4].0[..n2];
            let (b0, b1) = b.split_at_mut(1);
            let (ax, ay) = (&mut b0[0].0[..n2], &mut b0[0].1[..n2]);
            let (b1, b2) = b1.split_at_mut(1);
            let (c, e) = (&mut b1[0].0[..n2], &mut b1[0].1[..n2]);
            let (sx, sy) = (&mut b2[0].0[..n2], &mut b2[0].1[..n2]);
            let cap = 0.5 * q[B_CAP];
            let low = BRAKE_FROM * BRAKE_FROM;
            for i in 0..n2 {
                ax[i] = h[i] * fx[i];
                ay[i] = h[i] * fy[i];
                let hl = h[i] * lf[i];
                c[i] = h[i] * (ww[i] + 0.5 * hl);
                e[i] = 0.5 * (w[i] * w[i] - fx[i] * fx[i] - fy[i] * fy[i]) - w[i] * (hl + ww[i]) 
                    - shake * h[i] - BRAKE * (h[i] * h[i] - low).max(0.0) * f[i];
                let g = cap * (hx[i] * hx[i] + hy[i] * hy[i]);
                sx[i] = g * hx[i];
                sy[i] = g * hy[i];
            }
        }
        for z in &mut self.z[5..8] { self.fft.forward(&mut z.0, &mut z.1); }
        {
            let dk = 1.0 / q[B_WAVES];
            for y in 0..=cut {
                let ky = y as f32 * dk;
                add_rhs(n, y, ky, &self.kx, &self.d, &self.z[5], &self.z[6], &self.z[7], &mut self.nh, &mut self.np);
            }
        }
        // exact linear step, Adams-Bashforth for the rest
        let dt = self.dt as f32;
        let (c0, c1) = if self.first { (dt, 0.0) } else { (1.5 * dt, -0.5 * dt) };
        self.first = false;
        advance(&mut self.h.re, &mut self.p.re, &mut self.mh.re, &mut self.mp.re, &self.nh.re, &self.np.re, &self.l11, &self.l12, &self.l21, c0, c1);
        advance(&mut self.h.im, &mut self.p.im, &mut self.mh.im, &mut self.mp.im, &self.nh.im, &self.np.im, &self.l11, &self.l12, &self.l21, c0, c1);
        self.step += 1;
    }
    /// Bring η and φ back to the grid of the calculation.
    fn unpack(&mut self) {
        let n2 = self.n * self.n;
        join(self.n, self.cut, &mut self.z[0], &self.h, &self.p, |_, _, _, a, b, c, e| (a, b, c, e));
        let z = &mut self.z[0];
        self.fft.inverse(&mut z.0, &mut z.1);
        self.io[..n2].copy_from_slice(&z.0);
        self.io[n2..].copy_from_slice(&z.1);
    }
    /// The surface at one point, summed wave by wave (x and y as fractions of the box).
    pub fn at(&self, x: f32, y: f32) -> f32 {
        let tau = std::f32::consts::TAU;
        let n = self.n;
        let turn = |a: f32| { let b = (a - a.floor()) * tau; (b.cos(), b.sin()) };
        let cx: Vec<(f32, f32)> = (0..n).map(|i| turn((if i <= n / 2 { i as f32 } else { i as f32 - n as f32 }) * x)).collect();
        let mut sum = 0.0;
        for j in 0..=self.cut {
            let (cy, sy) = turn(j as f32 * y);
            let (mut a, mut b) = (0.0, 0.0);
            for i in 0..n {
                let (hr, hi) = (self.h.re[j * n + i], self.h.im[j * n + i]);
                a += hr * cx[i].0 - hi * cx[i].1;
                b += hr * cx[i].1 + hi * cx[i].0;
            }
            sum += (a * cy - b * sy) * if j == 0 { 1.0 } else { 2.0 };
        }
        sum
    }
    /// Push the surface with a small round dimple (centre and radius in cells).
    pub fn poke(&mut self, cx: f32, cy: f32, r: f32, amt: f32) {
        self.unpack();
        let (n, n2) = (self.n, self.n * self.n);
        for y in 0..n {
            for x in 0..n {
                let d2 = ((x as f32 - cx).powi(2) + (y as f32 - cy).powi(2)) / (r * r);
                self.io[y * n + x] += amt * (1.0 - d2) * (-d2).exp();
            }
        }
        self.z[0].0.copy_from_slice(&self.io[0..n2]);
        self.z[0].1.copy_from_slice(&self.io[n2..2 * n2]);
        let z = &mut self.z[0];
        self.fft.forward(&mut z.0, &mut z.1);
        split(self.n, self.cut, &self.z[0], &mut self.h, &mut self.p);
        self.trim();
    }
    /// The surface on the finer picture grid (exact, by padding the spectrum), and the largest |η|.
    pub fn pack(&mut self) -> f32 {
        self.unpack();
        let (n, m) = (self.n, self.m);
        let (zr, zi) = (&mut self.zm.0, &mut self.zm.1);
        zr.fill(0.0);
        zi.fill(0.0);
        for y in 0..=self.cut {
            for x in 0..n {
                let far = if x <= n / 2 { x } else { m + x - n };
                let (a, b) = (self.h.re[y * n + x], self.h.im[y * n + x]);
                if a == 0.0 && b == 0.0 { continue; }
                zr[y * m + far] = a;
                zi[y * m + far] = b;
                if y > 0 {
                    let j = (m - y) * m + (m - far) % m;
                    zr[j] = a;
                    zi[j] = -b;
                }
            }
        }
        self.fine.inverse(zr, zi);
        let (mut top, mut sum) = (0.0f32, 0.0f32);
        for (o, &v) in self.out.chunks_exact_mut(4).zip(zr.iter()) {
            o[0] = v;
            top = top.max(v.abs());
            sum += v;
        }
        if sum.is_finite() { top } else { f32::NAN }
    }
}

/// Spectra of two real fields a, b from the transform of a + ib.
#[inline(never)]
fn split(n: usize, cut: usize, z: &(Vec<f32>, Vec<f32>), a: &mut Half, b: &mut Half) {
    for y in 0..=cut {
        let (o, m) = (y * n, ((n - y) % n) * n);
        for x in 0..n {
            let j = m + (n - x) % n;
            let i = o + x;
            let (zr, zi, cr, ci) = (z.0[i], z.1[i], z.0[j], z.1[j]);
            a.re[i] = 0.5 * (zr + cr);
            a.im[i] = 0.5 * (zi - ci);
            b.re[i] = 0.5 * (zi + ci);
            b.im[i] = 0.5 * (cr - zr);
        }
    }
}
/// The transform of a + ib from two half spectra; `f` turns (h, φ) at a mode into (a, b).
#[inline(always)]
fn join<F: Fn(usize, usize, usize, f32, f32, f32, f32) -> (f32, f32, f32, f32)>(n: usize, cut: usize, z: &mut (Vec<f32>, Vec<f32>), h: &Half, p: &Half, f: F) {
    let (zr, zi) = (&mut z.0, &mut z.1);
    // rows between the cut and its mirror image stay empty
    zr[(cut + 1) * n..(n - cut) * n].fill(0.0);
    zi[(cut + 1) * n..(n - cut) * n].fill(0.0);
    for y in 0..=cut {
        let o = y * n;
        let (up, down) = zr.split_at_mut(if y == 0 { n } else { (n - y) * n });
        let (upi, downi) = zi.split_at_mut(if y == 0 { n } else { (n - y) * n });
        let (hr, hi, pr, pi) = (&h.re[o..o + n], &h.im[o..o + n], &p.re[o..o + n], &p.im[o..o + n]);
        let (ur, ui) = (&mut up[o..o + n], &mut upi[o..o + n]);
        if y == 0 {
            for x in 0..n {
                let (ar, ai, br, bi) = f(o + x, x, y, hr[x], hi[x], pr[x], pi[x]);
                ur[x] = ar - bi; ui[x] = ai + br;
            }
        } else {
            let (dr, di) = (&mut down[..n], &mut downi[..n]);
            for x in 0..n {
                let (ar, ai, br, bi) = f(o + x, x, y, hr[x], hi[x], pr[x], pi[x]);
                ur[x] = ar - bi; ui[x] = ai + br;
                let j = if x == 0 { 0 } else { n - x };
                dr[j] = ar + bi; di[j] = br - ai;
            }
        }
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn add_rhs(n: usize, y: usize, ky: f32, kx: &[f32], d: &[f32], za: &(Vec<f32>, Vec<f32>), zc: &(Vec<f32>, Vec<f32>), zs: &(Vec<f32>, Vec<f32>), nh: &mut Half, np: &mut Half) {
    let (o, m) = (y * n, ((n - y) % n) * n);
    let get = |z: &(Vec<f32>, Vec<f32>), i: usize, j: usize| {
        let (zr, zi, cr, ci) = (z.0[i], z.1[i], z.0[j], z.1[j]);
        (0.5 * (zr + cr), 0.5 * (zi - ci), 0.5 * (zi + ci), 0.5 * (cr - zr))
    };
    for x in 0..n {
        let i = o + x;
        let j = m + if x == 0 { 0 } else { n - x };
        let (ar, ai, br, bi) = get(za, i, j);
        let (cr, ci, er, ei) = get(zc, i, j);
        let (sr, si, tr, ti) = get(zs, i, j);
        nh.re[i] += kx[x] * ai + ky * bi + d[i] * cr;
        nh.im[i] += -kx[x] * ar - ky * br + d[i] * ci;
        np.re[i] = er + kx[x] * si + ky * ti;
        np.im[i] = ei - kx[x] * sr - ky * tr;
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn advance(h: &mut [f32], p: &mut [f32], mh: &mut [f32], mp: &mut [f32], nh: &[f32], np: &[f32], l11: &[f32], l12: &[f32], l21: &[f32], c0: f32, c1: f32) {
    let n = h.len();
    let (p, mh, mp, nh, np) = (&mut p[..n], &mut mh[..n], &mut mp[..n], &nh[..n], &np[..n]);
    let (l11, l12, l21) = (&l11[..n], &l12[..n], &l21[..n]);
    for i in 0..n {
        let a = h[i] + c0 * nh[i] + c1 * mh[i];
        let b = p[i] + c0 * np[i] + c1 * mp[i];
        h[i] = l11[i] * a + l12[i] * b;
        p[i] = l21[i] * a + l11[i] * b;
        mh[i] = l11[i] * nh[i] + l12[i] * np[i];
        mp[i] = l21[i] * nh[i] + l11[i] * np[i];
    }
}
