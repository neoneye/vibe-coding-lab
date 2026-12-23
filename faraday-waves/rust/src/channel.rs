//! Linear capillary-gravity waves in a walled channel, with the page's saturation and streaming model.
//! The same arithmetic as FaradayCore.stepPhi, stepEta and stepMean, row by row over the liquid only.

/// Indices into the parameter block.
pub const P_DX: usize = 0;
pub const P_DT: usize = 1;
pub const P_NPER: usize = 2; // steps in one drive period
pub const P_A: usize = 3;
pub const P_SIG: usize = 4;
pub const P_NU: usize = 5;
pub const P_GW: usize = 6;
pub const P_K3: usize = 7;
pub const P_KD: usize = 8;
pub const P_H: usize = 9;
pub const P_AE: usize = 10;
pub const P_DTM: usize = 11;
pub const P_AMP: usize = 12;
pub const P_PUSH: usize = 13;
pub const P_DRAG: usize = 14;
pub const P_DRAG3: usize = 15;
pub const P_NUM: usize = 16;
pub const P_KEEP: usize = 17;
pub const P_MEAN: usize = 18; // steps between two updates of the slow flow
pub const P_JAC: usize = 19; // pressure sweeps per update
pub const N_PAR: usize = 24;

const G0: f32 = 9810.0;

pub struct Channel {
    nx: usize,
    ny: usize,
    // every grid has a border of one solid cell, so neighbours never leave the array
    w: usize,
    eta: Vec<f32>,
    phi: Vec<f32>,
    e2: Vec<f32>,
    ux: Vec<f32>,
    uy: Vec<f32>,
    p: Vec<f32>,
    dye: Vec<f32>,
    bx: Vec<f32>,
    by: Vec<f32>,
    mask: Vec<f32>,
    amp: Vec<f32>,
    fx: Vec<f32>,
    fy: Vec<f32>,
    t1: Vec<f32>,
    t2: Vec<f32>,
    div: Vec<f32>,
    out: Vec<f32>,
    pub par: [f32; N_PAR],
    /// runs of cells that hold liquid: (first, length)
    spans: Vec<(usize, usize)>,
    step: usize,
    dyed: bool,
    io: Vec<f32>,
}

impl Channel {
    pub fn new(nx: usize, ny: usize) -> Channel {
        let w = nx + 2;
        let n = w * (ny + 2);
        let z = || vec![0.0f32; n];
        Channel {
            nx, ny, w,
            eta: z(), phi: z(), e2: z(), ux: z(), uy: z(), p: z(), dye: z(), bx: z(), by: z(), mask: z(), amp: z(),
            fx: z(), fy: z(), t1: z(), t2: z(), div: z(),
            out: vec![0.0; nx * ny * 4],
            par: [0.0; N_PAR],
            spans: Vec::new(),
            step: 0,
            dyed: false,
            io: vec![0.0; nx * ny * 11],
        }
    }
    pub fn ptr(&mut self, which: usize) -> *mut f32 {
        let n = self.nx * self.ny;
        match which {
            0..=10 => self.io[which * n..].as_mut_ptr(),
            11 => self.par.as_mut_ptr(),
            _ => self.out.as_mut_ptr(),
        }
    }
    /// Take the grids the page wrote (nx × ny, no border).
    pub fn ready(&mut self) {
        let (nx, ny, w) = (self.nx, self.ny, self.w);
        let n = nx * ny;
        let mut to: [&mut Vec<f32>; 11] = [
            &mut self.eta, &mut self.phi, &mut self.e2, &mut self.ux, &mut self.uy, &mut self.p, &mut self.dye,
            &mut self.bx, &mut self.by, &mut self.mask, &mut self.amp,
        ];
        for (k, g) in to.iter_mut().enumerate() {
            for j in 0..ny {
                let a = k * n + j * nx;
                g[(j + 1) * w + 1..(j + 1) * w + 1 + nx].copy_from_slice(&self.io[a..a + nx]);
            }
        }
        self.spans.clear();
        for j in 1..=ny {
            let mut i = 1;
            while i <= nx {
                if self.mask[j * w + i] == 0.0 { i += 1; continue; }
                let a = i;
                let mut b = i;
                // short solid gaps are cheaper to compute through (the mask keeps them at zero)
                while i <= nx && i - b < 8 { if self.mask[j * w + i] != 0.0 { b = i; } i += 1; }
                self.spans.push((j * w + a, b - a + 1));
                i = b + 1;
            }
        }
        self.step = 0;
        self.dyed = self.dye.iter().any(|&d| d > 0.0);
        self.faces();
    }
    /// The slow flow on the cell faces, zero at walls: it only changes in `mean`.
    fn faces(&mut self) {
        let w = self.w;
        let c = 0.25 / self.par[P_DX].max(1e-9);
        for y in 0..=self.ny {
            for x in 0..=self.nx {
                let i = y * w + x;
                self.fx[i] = c * (self.ux[i] + self.ux[i + 1]) * self.mask[i] * self.mask[i + 1];
                self.fy[i] = c * (self.uy[i] + self.uy[i + w]) * self.mask[i] * self.mask[i + w];
            }
        }
    }
    pub fn steps(&mut self, n: usize) {
        let every = self.par[P_MEAN] as usize;
        let nper = self.par[P_NPER] as usize;
        for _ in 0..n {
            let ph = (self.step % nper) as f32 / nper as f32 * std::f32::consts::TAU;
            let g = G0 + self.par[P_A] * ph.cos();
            self.step_phi(g);
            self.step_eta();
            self.step += 1;
            if every > 0 && self.step % every == 0 { self.mean(); }
        }
    }
    fn step_phi(&mut self, g: f32) {
        let w = self.w;
        let q = &self.par;
        let inv2 = 1.0 / (q[P_DX] * q[P_DX]);
        let half = 0.5 / q[P_DX];
        for &(a, n) in &self.spans {
            phi_row(
                &mut self.t1[a..a + n], &self.eta[a - w..a + n + w], &self.phi[a - w..a + n + w], &self.mask[a - w..a + n + w],
                &self.ux[a..a + n], &self.uy[a..a + n], w,
                [g, q[P_K3], q[P_SIG] * inv2, 2.0 * q[P_NU] * inv2, 2.0 * q[P_GW], q[P_KD], q[P_DT], half],
            );
        }
        std::mem::swap(&mut self.phi, &mut self.t1);
    }
    fn step_eta(&mut self) {
        let w = self.w;
        let q = &self.par;
        let inv2 = 1.0 / (q[P_DX] * q[P_DX]);
        for &(a, n) in &self.spans {
            eta_row(
                &mut self.t1[a..a + n], &mut self.e2[a..a + n], &self.eta[a - w..a + n + w], &self.phi[a - w..a + n + w],
                &self.mask[a - w..a + n + w], &self.fx[a - 1..a + n], &self.fy[a - w..a + n], w,
                [-q[P_H] * inv2, 2.0 * q[P_NU] * inv2, q[P_DT], q[P_AE]],
            );
        }
        std::mem::swap(&mut self.eta, &mut self.t1);
    }
    fn mean(&mut self) {
        let w = self.w;
        let q = self.par;
        let (inv2, inv, dtm) = (1.0 / (q[P_DX] * q[P_DX]), 1.0 / q[P_DX], q[P_DTM]);
        for &(a, n) in &self.spans {
            for i in a..a + n {
                let (u, v, e, m) = (self.ux[i], self.uy[i], self.e2[i], self.mask[i]);
                let lu = self.ux[i - 1] + self.ux[i + 1] + self.ux[i - w] + self.ux[i + w] - 4.0 * u;
                let lv = self.uy[i - 1] + self.uy[i + 1] + self.uy[i - w] + self.uy[i + w] - 4.0 * v;
                let dr = q[P_DRAG] * (0.2 + 0.8 * self.amp[i]) + q[P_DRAG3] * (u * u + v * v);
                let am = q[P_AMP] * self.amp[i] * e;
                let k = m / (1.0 + dtm * dr);
                self.t1[i] = (u + dtm * (am * u + q[P_PUSH] * e * self.bx[i] + q[P_NUM] * inv2 * lu)) * k;
                self.t2[i] = (v + dtm * (am * v + q[P_PUSH] * e * self.by[i] + q[P_NUM] * inv2 * lv)) * k;
            }
        }
        // projection: ∇²P = ∇·U with solid walls, then U −= ∇P. The arrays are zero in the walls.
        let c = 0.5 * inv * q[P_DX] * q[P_DX];
        for &(a, n) in &self.spans {
            for i in a..a + n {
                self.div[i] = (self.t1[i + 1] - self.t1[i - 1] + self.t2[i + w] - self.t2[i - w]) * c;
            }
        }
        std::mem::swap(&mut self.ux, &mut self.t1);
        std::mem::swap(&mut self.uy, &mut self.t2);
        for _ in 0..q[P_JAC] as usize {
            for &(a, n) in &self.spans {
                jac_row(&mut self.t1[a..a + n], &self.p[a - w..a + n + w], &self.mask[a - w..a + n + w], &self.div[a..a + n], w);
            }
            std::mem::swap(&mut self.p, &mut self.t1);
        }
        for &(a, n) in &self.spans {
            for i in a..a + n {
                let (p, m) = (&self.p, &self.mask);
                let c = p[i];
                let gx = (m[i + 1] * (p[i + 1] - c) - m[i - 1] * (p[i - 1] - c)) * 0.5 * inv;
                let gy = (m[i + w] * (p[i + w] - c) - m[i - w] * (p[i - w] - c)) * 0.5 * inv;
                self.ux[i] = (self.ux[i] - gx) * m[i];
                self.uy[i] = (self.uy[i] - gy) * m[i];
            }
        }
        // t1 and t2 are reused by the waves, which rely on zeros in the walls
        for &(a, n) in &self.spans {
            for i in a..a + n { self.t1[i] = 0.0; self.t2[i] = 0.0; }
        }
        self.faces();
        if self.dyed { self.carry_dye(dtm * inv, q[P_KEEP]); }
    }
    /// Carry the dye along the flow (semi-Lagrangian); a wall mirrors the cell's own value.
    fn carry_dye(&mut self, k: f32, keep: f32) {
        let w = self.w;
        for &(a, n) in &self.spans {
            for i in a..a + n {
                if self.mask[i] == 0.0 { continue; }
                let own = self.dye[i];
                let (dx, dy) = ((-self.ux[i] * k).clamp(-0.99, 0.99), (-self.uy[i] * k).clamp(-0.99, 0.99));
                let (ix, iy) = (dx.floor(), dy.floor());
                let (fx, fy) = (dx - ix, dy - iy);
                let c = (i as isize + ix as isize + iy as isize * w as isize) as usize;
                let at = |j: usize| if self.mask[j] > 0.0 { self.dye[j] } else { own };
                let lo = at(c) + (at(c + 1) - at(c)) * fx;
                let hi = at(c + w) + (at(c + w + 1) - at(c + w)) * fx;
                self.t2[i] = (lo + (hi - lo) * fy) * keep;
            }
        }
        std::mem::swap(&mut self.dye, &mut self.t2);
        for &(a, n) in &self.spans { for i in a..a + n { self.t2[i] = 0.0; } }
    }
    /// 0 add dye, 1 clear dye, 2 kick the surface
    pub fn brush(&mut self, mode: i32, cx: f32, cy: f32, r: f32, amt: f32) {
        let dx = self.par[P_DX];
        for j in 0..self.ny {
            for i in 0..self.nx {
                let k = (j + 1) * self.w + i + 1;
                if self.mask[k] == 0.0 { continue; }
                let d = ((i as f32 - cx).powi(2) + (j as f32 - cy).powi(2)).sqrt() * dx;
                let g = (-d * d / (r * r)).exp();
                match mode {
                    0 => { self.dye[k] = (self.dye[k] + amt * g).min(1.0); self.dyed = true; }
                    1 => self.dye[k] = 0.0,
                    _ => self.eta[k] += amt * g * (d * 1.7).cos(),
                }
            }
        }
        if mode == 1 { self.dyed = false; }
    }
    pub fn at(&self, x: usize, y: usize) -> f32 { self.eta[(y + 1) * self.w + x + 1] }
    pub fn pack(&mut self) {
        let n = self.nx * self.ny;
        for j in 0..self.ny {
            let a = (j + 1) * self.w + 1;
            for i in 0..self.nx {
                let (k, o) = (a + i, j * self.nx + i);
                self.out[o * 4] = self.eta[k];
                self.out[o * 4 + 1] = self.dye[k];
                self.out[o * 4 + 2] = self.ux[k];
                self.out[o * 4 + 3] = self.uy[k];
                self.io[2 * n + o] = self.e2[k];
            }
        }
    }
}

// The rows below take slices that start one row above the first cell: cell i is at i + w.
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn phi_row(out: &mut [f32], eta: &[f32], phi: &[f32], m: &[f32], ux: &[f32], uy: &[f32], w: usize, k: [f32; 8]) {
    let n = out.len();
    let [g, k3, sig, nu, gw, kd, dt, half] = k;
    macro_rules! rows { ($s:ident) => { (&$s[w..w + n], &$s[w - 1..w - 1 + n], &$s[w + 1..w + 1 + n], &$s[0..n], &$s[2 * w..2 * w + n]) }; }
    let (e, el, er, ed, eu) = rows!(eta);
    let (p, pl, pr, pd, pu) = rows!(phi);
    let (mc, ml, mr, md, mu) = rows!(m);
    let (ux, uy) = (&ux[..n], &uy[..n]);
    for i in 0..n {
        let (c, f) = (e[i], p[i]);
        let le = ml[i] * (el[i] - c) + mr[i] * (er[i] - c) + md[i] * (ed[i] - c) + mu[i] * (eu[i] - c);
        let (l, r, d, u) = (ml[i] * (pl[i] - f), mr[i] * (pr[i] - f), md[i] * (pd[i] - f), mu[i] * (pu[i] - f));
        let e2 = c * c;
        let rhs = sig * le + nu * (l + r + d + u) - c * (g + k3 * e2) - (gw + kd * e2) * f - half * (ux[i] * (r - l) + uy[i] * (u - d));
        out[i] = (f + dt * rhs) * mc[i];
    }
}
#[inline(never)]
#[allow(clippy::too_many_arguments)]
fn eta_row(out: &mut [f32], e2: &mut [f32], eta: &[f32], phi: &[f32], m: &[f32], fx: &[f32], fy: &[f32], w: usize, k: [f32; 4]) {
    let n = out.len();
    let [h, nu, dt, ae] = k;
    macro_rules! rows { ($s:ident) => { (&$s[w..w + n], &$s[w - 1..w - 1 + n], &$s[w + 1..w + 1 + n], &$s[0..n], &$s[2 * w..2 * w + n]) }; }
    let (e, el, er, ed, eu) = rows!(eta);
    let (p, pl, pr, pd, pu) = rows!(phi);
    let (mc, ml, mr, md, mu) = rows!(m);
    let (fl, fr) = (&fx[0..n], &fx[1..1 + n]);
    let (fd, fu) = (&fy[0..n], &fy[w..w + n]);
    let e2 = &mut e2[..n];
    for i in 0..n {
        let (c, f) = (e[i], p[i]);
        let lp = ml[i] * (pl[i] - f) + mr[i] * (pr[i] - f) + md[i] * (pd[i] - f) + mu[i] * (pu[i] - f);
        let le = ml[i] * (el[i] - c) + mr[i] * (er[i] - c) + md[i] * (ed[i] - c) + mu[i] * (eu[i] - c);
        let adv = fr[i] * (er[i] + c) - fl[i] * (el[i] + c) + fu[i] * (eu[i] + c) - fd[i] * (ed[i] + c);
        let en = (c + dt * (h * lp + nu * le - adv)) * mc[i];
        out[i] = en;
        e2[i] += ae * (en * en - e2[i]);
    }
}
#[inline(never)]
fn jac_row(out: &mut [f32], p: &[f32], m: &[f32], div: &[f32], w: usize) {
    let n = out.len();
    let (c, l, r, d, u) = (&p[w..w + n], &p[w - 1..w - 1 + n], &p[w + 1..w + 1 + n], &p[0..n], &p[2 * w..2 * w + n]);
    let (mc, ml, mr, md, mu) = (&m[w..w + n], &m[w - 1..w - 1 + n], &m[w + 1..w + 1 + n], &m[0..n], &m[2 * w..2 * w + n]);
    let div = &div[..n];
    for i in 0..n {
        let f = c[i];
        out[i] = mc[i] * (f + 0.25 * (ml[i] * (l[i] - f) + mr[i] * (r[i] - f) + md[i] * (d[i] - f) + mu[i] * (u[i] - f) - div[i]));
    }
}
