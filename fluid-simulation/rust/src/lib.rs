//! The heavy loops of the particle liquid: finding neighbours, pressure, drag, heat and colour.
//! All memory is static; the page reads and writes the arrays through the pointers from `ptr`.
#![no_std]
use core::arch::wasm32::*;
use core::ptr::addr_of_mut;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { unreachable() }

const MAXP: usize = 24000;
const MAXPAIR: usize = MAXP * 26;
const MAXCELL: usize = 60000;
/// Arrays that belong to a particle and move with it when the particles are put in the order of the cells.
const CARRIED: usize = 15;
const X: usize = 0; const Y: usize = 1; const VX: usize = 2; const VY: usize = 3; const OX: usize = 4; const OY: usize = 5;
const C: usize = 6; const T: usize = 7; const M: usize = 9; const TH: usize = 10; const AG: usize = 11; const P: usize = 13;
/// Arrays that are worked out anew at every step.
const RHO: usize = 15; const SUM: usize = 16; const GX: usize = 17; const DEAD: usize = 18;
const NARR: usize = 19;

static mut A: [[f32; MAXP]; NARR] = [[0.0; MAXP]; NARR];
static mut TMP: [f32; MAXP] = [0.0; MAXP];
static mut TO: [u32; MAXP] = [0; MAXP];
static mut START: [u32; MAXCELL + 1] = [0; MAXCELL + 1];
/// Two particles near each other: which, how near (1 touching, 0 at the radius), and the direction from a to b.
#[derive(Clone, Copy)]
#[repr(C)]
struct Pair { a: u32, b: u32, t: f32, x: f32, y: f32 }
static mut PAIRS: [Pair; MAXPAIR] = [Pair { a: 0, b: 0, t: 0.0, x: 0.0, y: 0.0 }; MAXPAIR];
static mut SUMS: [v128; MAXP] = [f32x4(0.0, 0.0, 0.0, 0.0); MAXP];
static mut AT: [v128; MAXP] = [f32x4(0.0, 0.0, 0.0, 0.0); MAXP];
static mut NP: usize = 0;

#[inline(always)]
fn a(k: usize) -> *mut f32 { unsafe { addr_of_mut!(A[k]) as *mut f32 } }
macro_rules! arr { ($n:ident) => { addr_of_mut!($n) as *mut _ }; }
/// Goes through the pairs from four places at once. Neighbours in the list share a particle, so each would have to
/// wait for the one before it; pairs from far apart do not, and the processor works on them side by side.
macro_rules! each_pair { ($np:expr, $k:ident, $body:block) => {{
    let part = $np / 4;
    for q in 0..part { for lane in 0..4 { let $k = lane * part + q; $body } }
    for $k in part * 4..$np { $body }
}}; }
#[inline(always)]
fn clampi(v: i32, lo: i32, hi: i32) -> usize { (if v < lo { lo } else if v > hi { hi } else { v }) as usize }

#[no_mangle] pub extern "C" fn ptr(k: usize) -> *mut f32 { a(k) }
#[no_mangle] pub extern "C" fn ptr_start() -> *mut u32 { arr!(START) }
#[no_mangle] pub extern "C" fn pairs() -> usize { unsafe { NP } }

/// Counting sort into cells of the size `cell`, then every pair closer than `cell`. After the sort the
/// three cells left to right of a particle are one run in memory, so two runs per particle find all pairs.
/// Returns the number of living particles.
#[no_mangle]
pub unsafe extern "C" fn sort(n: usize, cell: f32, gw: usize, gh: usize) -> usize {
    let inv = 1.0 / cell;
    let (start, to): (*mut u32, *mut u32) = (arr!(START), arr!(TO));
    let nc = gw * gh;
    for c in 0..=nc { *start.add(c) = 0; }
    let (x, y, dead) = (a(X), a(Y), a(DEAD));
    let mut live = 0;
    for i in 0..n {
        if *dead.add(i) != 0.0 { *to.add(i) = u32::MAX; continue; }
        let cx = clampi(f32x4_extract_lane::<0>(f32x4_floor(f32x4_splat(*x.add(i) * inv))) as i32 + 2, 1, gw as i32 - 2);
        let cy = clampi(f32x4_extract_lane::<0>(f32x4_floor(f32x4_splat((*y.add(i) + 30.0) * inv))) as i32 + 1, 1, gh as i32 - 2);
        let c = cy * gw + cx;
        *to.add(i) = c as u32;
        *start.add(c + 1) += 1;
        live += 1;
    }
    for c in 0..nc { *start.add(c + 1) += *start.add(c); }
    for i in 0..n {
        let c = *to.add(i);
        if c == u32::MAX { continue; }
        let s = start.add(c as usize);
        *to.add(i) = *s;
        *s += 1;
    }
    let mut c = nc;
    while c > 0 { *start.add(c) = *start.add(c - 1); c -= 1; }
    *start = 0;
    let tmp: *mut f32 = arr!(TMP);
    for k in 0..CARRIED {
        let v = a(k);
        for i in 0..n { let t = *to.add(i); if t != u32::MAX { *tmp.add(t as usize) = *v.add(i); } }
        core::ptr::copy_nonoverlapping(tmp, v, live);
    }
    for i in 0..n { *dead.add(i) = 0.0; }
    find_pairs(cell, gw, gh);
    live
}

unsafe fn find_pairs(cell: f32, gw: usize, gh: usize) {
    let (x, y) = (a(X), a(Y));
    let start: *mut u32 = arr!(START);
    let ps: *mut Pair = arr!(PAIRS);
    let h2 = cell * cell;
    let vh = f32x4_splat(h2);
    let mut np = 0usize;
    for cy in 1..gh - 1 { for cx in 1..gw - 1 {
        let c = cy * gw + cx;
        let (i0, i1) = (*start.add(c) as usize, *start.add(c + 1) as usize);
        if i0 == i1 { continue; }
        let e0 = *start.add(c + 2) as usize;
        let (b0, b1) = (*start.add(c + gw - 1) as usize, *start.add(c + gw + 2) as usize);
        for i in i0..i1 {
            if np + 600 > MAXPAIR { NP = np; return; }
            let (xi, yi) = (f32x4_splat(*x.add(i)), f32x4_splat(*y.add(i)));
            let room = np + 500;
            for run in 0..2 {
                let (mut j, end) = if run == 0 { (i + 1, e0) } else { (b0, b1) };
                while j < end {
                    let dx = f32x4_sub(v128_load(x.add(j) as *const v128), xi);
                    let dy = f32x4_sub(v128_load(y.add(j) as *const v128), yi);
                    let d2 = f32x4_add(f32x4_mul(dx, dx), f32x4_mul(dy, dy));
                    let mut m = i32x4_bitmask(f32x4_lt(d2, vh)) as u32;
                    let left = end - j;
                    if left < 4 { m &= (1 << left) - 1; }
                    // written without a branch: a candidate out of reach is overwritten by the next one
                    for b in 0..4 {
                        let o = &mut *ps.add(np);
                        o.a = i as u32; o.b = (j + b) as u32;
                        np += (m & 1) as usize; m >>= 1;
                    }
                    if np > room { break; }
                    j += 4;
                }
            }
        }
    }}
    NP = np;
}

/// Pressure. The density of a particle is the sum of t^2 over its neighbours, with t = 1 at the particle and 0
/// at the radius; a second sum of t^3 grows steeply and keeps neighbours from piling up. Each particle pushes or
/// pulls until its density is `rho0`, the more softly the larger `soft` is, and carries a share `keep` of its
/// pressure over from the step before. Within a pair the lighter one moves further.
#[no_mangle]
pub unsafe extern "C" fn solve(n: usize, r: f32, rho0: f32, soft: f32, near: f32, tension: f32, keep: f32, apart: f32, pull: f32) {
    let (x, y, m, c) = (a(X), a(Y), a(M), a(C));
    let (rho, p) = (a(RHO), a(P));
    let ps: *mut Pair = arr!(PAIRS);
    // side by side in memory: density, near density, sum of directions (sum); place, pressure, mass (at)
    let (sum, at): (*mut v128, *mut v128) = (arr!(SUMS), arr!(AT));
    for i in 0..n { *sum.add(i) = f32x4_splat(0.0); *at.add(i) = f32x4(*x.add(i), *y.add(i), 0.0, *m.add(i)); }
    let inv = 1.0 / r;
    let np = NP;
    let flip = f32x4(1.0, 1.0, -1.0, -1.0);
    each_pair!(np, k, {
        let o = &mut *ps.add(k);
        let (i, j) = (o.a as usize, o.b as usize);
        let d = f32x4_sub(*at.add(j), *at.add(i));
        let (dx, dy) = (f32x4_extract_lane::<0>(d), f32x4_extract_lane::<1>(d));
        let d = f32_sqrt(dx * dx + dy * dy);
        // no branch here: which pairs have drifted out of reach is random, and a wrong guess costs more than the sum
        let t = f32_max(1.0 - d * inv, 0.0);
        let q = 1.0 / (d + 1e-9);
        let (ux, uy) = (dx * q, dy * q);
        o.t = t; o.x = ux; o.y = uy;
        let add = f32x4_mul(f32x4_splat(t), f32x4(t, t * t, ux, uy));
        *sum.add(i) = f32x4_add(*sum.add(i), add);
        *sum.add(j) = f32x4_add(*sum.add(j), f32x4_mul(add, flip));
    });
    // lambda of the density constraint rho/rho0 = 1, in lengths: a displacement along a pair is (l_i + l_j) * t
    let g = 2.0 * inv / rho0;                        // gradient of the constraint per unit of t
    let base = g * g * rho0;
    let nk = near * r * 0.12;
    for i in 0..n {
        let s = *sum.add(i);
        let (d, gx, gy) = (f32x4_extract_lane::<0>(s), f32x4_extract_lane::<2>(s), f32x4_extract_lane::<3>(s));
        *rho.add(i) = d;
        let e = d / rho0 - 1.0;
        let e = if e < 0.0 { f32_max(e * pull, -0.25) } else { e };
        let q = *p.add(i) * keep + e / (g * g * (d + gx * gx + gy * gy) + base * soft + 1e-9);
        let q = if q < 0.0 && e > 0.0 { 0.0 } else { q };
        *p.add(i) = q;
        // pressure and near pressure of this particle, ready to be multiplied by t and t^2
        *sum.add(i) = f32x4(q * g, f32x4_extract_lane::<1>(s) * nk, 0.0, 0.0);
    }
    let maxd = 0.25 * r;
    let tk = tension * r * 0.10;
    let far = apart * r;
    each_pair!(np, k, {
        let o = &*ps.add(k);
        let (t, i, j) = (o.t, o.a as usize, o.b as usize);
        let q = f32x4_add(*sum.add(i), *sum.add(j));
        let mut d = ((f32x4_extract_lane::<0>(q) - tk) + (f32x4_extract_lane::<1>(q) + tk) * t) * t;
        if apart > 0.0 && f32_abs(*c.add(i) - *c.add(j)) > 0.5 { d += far * t; }
        d = f32_max(f32_min(d, maxd), -maxd);
        let (vi, vj) = (*at.add(i), *at.add(j));
        let (mi, mj) = (f32x4_extract_lane::<3>(vi), f32x4_extract_lane::<3>(vj));
        let w = mj / (mi + mj);
        let u = f32x4(o.x, o.y, 0.0, 0.0);
        *at.add(i) = f32x4_sub(vi, f32x4_mul(u, f32x4_splat(d * w)));
        *at.add(j) = f32x4_add(vj, f32x4_mul(u, f32x4_splat(d * (1.0 - w))));
    });
    for i in 0..n { let v = *at.add(i); *x.add(i) = f32x4_extract_lane::<0>(v); *y.add(i) = f32x4_extract_lane::<1>(v); }
}

/// Velocity and place after gravity, for a step of `dt` ticks.
#[no_mangle]
pub unsafe extern "C" fn predict(n: usize, gx: f32, gy: f32, keep: f32, dt: f32) {
    let (x, y, vx, vy, ox, oy) = (a(X), a(Y), a(VX), a(VY), a(OX), a(OY));
    for i in 0..n {
        let (u, v) = ((*vx.add(i) + gx * dt) * keep, (*vy.add(i) + gy * dt) * keep);
        *vx.add(i) = u; *vy.add(i) = v;
        *ox.add(i) = *x.add(i); *oy.add(i) = *y.add(i);
        *x.add(i) += u * dt; *y.add(i) += v * dt;
    }
}
/// The velocity that follows from where the particle ended up.
#[no_mangle]
pub unsafe extern "C" fn velocity(n: usize, dt: f32) {
    let (x, y, vx, vy, ox, oy) = (a(X), a(Y), a(VX), a(VY), a(OX), a(OY));
    let inv = 1.0 / dt;
    for i in 0..n { *vx.add(i) = (*x.add(i) - *ox.add(i)) * inv; *vy.add(i) = (*y.add(i) - *oy.add(i)) * inv; }
}
#[no_mangle]
pub unsafe extern "C" fn limit(n: usize, max: f32, middle: f32) {
    let (x, y, vx, vy) = (a(X), a(Y), a(VX), a(VY));
    for i in 0..n {
        let s2 = *vx.add(i) * *vx.add(i) + *vy.add(i) * *vy.add(i);
        if !(s2 < 1e12) { *x.add(i) = middle; *y.add(i) = -2.0; *vx.add(i) = 0.0; *vy.add(i) = 0.0; *a(P).add(i) = 0.0; *a(T).add(i) = 0.0; continue; }
        if s2 > max * max { let f = max / f32_sqrt(s2); *vx.add(i) *= f; *vy.add(i) *= f; }
    }
}

/// Drag between neighbours. `sig` and `bq` act on two particles that approach each other, the thickness TH on any
/// difference in velocity. Done pair by pair, back and forth, so it is stable at any strength.
#[no_mangle]
pub unsafe extern "C" fn drag(sig: f32, bq: f32, sweeps: usize, thick: u32) {
    let (vx, vy, m, th, ag) = (a(VX), a(VY), a(M), a(TH), a(AG));
    let ps: *mut Pair = arr!(PAIRS);
    let np = NP;
    for s in 0..sweeps { each_pair!(np, kk, {
        let k = if s & 1 == 1 { np - 1 - kk } else { kk };
        let t = (*ps.add(k)).t;
        let (i, j) = ((*ps.add(k)).a as usize, (*ps.add(k)).b as usize);
        let (mut ax, mut ay) = (*vx.add(j) - *vx.add(i), *vy.add(j) - *vy.add(i));
        let w = *m.add(j) / (*m.add(i) + *m.add(j));
        let (mut ix, mut iy) = (0.0f32, 0.0f32);     // change of the difference in velocity
        if s == 0 {
            let (ux, uy) = ((*ps.add(k)).x, (*ps.add(k)).y);
            let u = f32_max(-(ax * ux + ay * uy), 0.0);
            *ag.add(i) += u * t; *ag.add(j) += u * t;
            let f = f32_min(t * (sig * u + bq * u * u), u);
            ix = f * ux; iy = f * uy; ax += ix; ay += iy;
        }
        if thick != 0 {
            let tt = f32_min(2.0 * t, 1.0);
            let c = (*th.add(i) + *th.add(j)) * 0.5 * tt;
            ix -= c * ax; iy -= c * ay;
        }
        *vx.add(i) -= ix * w; *vy.add(i) -= iy * w; *vx.add(j) += ix * (1.0 - w); *vy.add(j) += iy * (1.0 - w);
    }) }
}

/// Light liquid between heavy neighbours is lifted and the other way round. Pressure does this too, but packed
/// particles jam like sand when the difference is a few per cent, so this adds to it.
#[no_mangle]
pub unsafe extern "C" fn sift(n: usize, gx: f32, gy: f32) {
    let (m, vx, vy, s, w) = (a(M), a(VX), a(VY), a(GX), a(SUM));
    let ps: *mut Pair = arr!(PAIRS);
    for i in 0..n { *s.add(i) = 0.0; *w.add(i) = 0.0; }
    for k in 0..NP {
        let t = (*ps.add(k)).t;
        if t <= 0.0 { continue; }
        let (i, j) = ((*ps.add(k)).a as usize, (*ps.add(k)).b as usize);
        *s.add(i) += t * *m.add(j); *s.add(j) += t * *m.add(i); *w.add(i) += t; *w.add(j) += t;
    }
    for i in 0..n {
        if *w.add(i) < 1.2 { continue; }              // a drop in the air
        let e = 1.0 - *s.add(i) / (*w.add(i) * *m.add(i));
        let e = if e > 0.12 { 0.12 } else if e < -0.12 { -0.12 } else { e };
        *vx.add(i) += gx * e; *vy.add(i) += gy * e;
    }
}

/// Two liquids that do not mix, finely stirred: a lone drop of one kind changes places with a neighbour of the
/// other kind when that brings the heavier one down. `gx, gy` is the direction of gravity.
#[no_mangle]
pub unsafe extern "C" fn trade(n: usize, gx: f32, gy: f32, rate: f32, seed: u32) {
    let (m, c, tm, s, w) = (a(M), a(C), a(T), a(GX), a(SUM));
    let ps: *mut Pair = arr!(PAIRS);
    for i in 0..n { *s.add(i) = 0.0; *w.add(i) = 1e-6; }
    for k in 0..NP {
        let t = (*ps.add(k)).t;
        if t <= 0.0 { continue; }
        let (i, j) = ((*ps.add(k)).a as usize, (*ps.add(k)).b as usize);
        if f32_abs(*c.add(i) - *c.add(j)) < 0.5 { *s.add(i) += t; *s.add(j) += t; }
        *w.add(i) += t; *w.add(j) += t;
    }
    let mut r = seed | 1;
    for k in 0..NP {
        if (*ps.add(k)).t <= 0.0 { continue; }
        let (i, j) = ((*ps.add(k)).a as usize, (*ps.add(k)).b as usize);
        if f32_abs(*c.add(i) - *c.add(j)) < 0.5 { continue; }
        let down = (*ps.add(k)).x * gx + (*ps.add(k)).y * gy;          // is j below i?
        if (*m.add(i) - *m.add(j)) * down <= 0.0 { continue; }
        // the one that is mostly among strangers has to be one of the two
        let (li, lj) = (*s.add(i) / *w.add(i), *s.add(j) / *w.add(j));
        if (if li < lj { li } else { lj }) > 0.5 { continue; }
        r ^= r << 13; r ^= r >> 17; r ^= r << 5;
        if (r & 0xffff) as f32 > 65536.0 * rate * f32_abs(down) { continue; }
        core::ptr::swap(c.add(i), c.add(j)); core::ptr::swap(tm.add(i), tm.add(j)); core::ptr::swap(m.add(i), m.add(j));
    }
}

/// Colour (`mix`) and heat pass between neighbours; what one gives the other gets.
#[no_mangle]
pub unsafe extern "C" fn exchange(mix: f32, heat: f32) {
    let (c, tm) = (a(C), a(T));
    let ps: *mut Pair = arr!(PAIRS);
    for k in 0..NP {
        let t = (*ps.add(k)).t;
        if t <= 0.0 { continue; }
        let (i, j) = ((*ps.add(k)).a as usize, (*ps.add(k)).b as usize);
        let d = mix * t * (*c.add(j) - *c.add(i)); *c.add(i) += d; *c.add(j) -= d;
        let d = heat * t * (*tm.add(j) - *tm.add(i)); *tm.add(i) += d; *tm.add(j) -= d;
    }
}
#[inline(always)] fn f32_sqrt(v: f32) -> f32 { f32x4_extract_lane::<0>(f32x4_sqrt(f32x4_splat(v))) }
#[inline(always)] fn f32_abs(v: f32) -> f32 { f32x4_extract_lane::<0>(f32x4_abs(f32x4_splat(v))) }
#[inline(always)] fn f32_min(a: f32, b: f32) -> f32 { f32x4_extract_lane::<0>(f32x4_min(f32x4_splat(a), f32x4_splat(b))) }
#[inline(always)] fn f32_max(a: f32, b: f32) -> f32 { f32x4_extract_lane::<0>(f32x4_max(f32x4_splat(a), f32x4_splat(b))) }
