//! Two engines for the Faraday waves page, both in plain f32 loops that the compiler turns into SIMD.
//!
//! `channel`: the page's channel model (see FaradayCore in index.html), restricted to the liquid cells.
//! `bath`: the quasi-potential equations of Zhang & Viñals (1997) for an open bath, by Fourier transforms.
//!
//! One of each lives in static memory; the page runs them in a Web Worker.

pub mod bath;
pub mod channel;
pub mod fft;

use bath::Bath;
use channel::Channel;

static mut CHANNEL: Option<Channel> = None;
static mut BATH: Option<Bath> = None;

#[allow(static_mut_refs)]
fn channel() -> &'static mut Channel {
    unsafe { CHANNEL.as_mut().unwrap() }
}
#[allow(static_mut_refs)]
fn bath() -> &'static mut Bath {
    unsafe { BATH.as_mut().unwrap() }
}

/// Channel parameters, in the order the page writes them.
#[no_mangle]
pub extern "C" fn ch_new(nx: usize, ny: usize) {
    unsafe { CHANNEL = Some(Channel::new(nx, ny)) }
}
/// Address of one of the channel's grids: 0 η, 1 φ, 2 ⟨η²⟩, 3 Ux, 4 Uy, 5 P, 6 dye, 7 push x, 8 push y,
/// 9 mask, 10 where waves amplify the flow, 11 the parameter block, 12 the packed output (η, dye, Ux, Uy).
#[no_mangle]
pub extern "C" fn ch_ptr(which: usize) -> *mut f32 {
    channel().ptr(which)
}
/// Call after filling the grids.
#[no_mangle]
pub extern "C" fn ch_ready() {
    channel().ready()
}
#[no_mangle]
pub extern "C" fn ch_steps(n: usize) {
    channel().steps(n)
}
#[no_mangle]
pub extern "C" fn ch_brush(mode: i32, cx: f32, cy: f32, r: f32, amt: f32) {
    channel().brush(mode, cx, cy, r, amt)
}
#[no_mangle]
pub extern "C" fn ch_pack() {
    channel().pack()
}
/// η at one cell, for the oscilloscope.
#[no_mangle]
pub extern "C" fn ch_at(x: usize, y: usize) -> f32 {
    channel().at(x, y)
}

/// `n` cells for the calculation, `m` for the picture.
#[no_mangle]
pub extern "C" fn ba_new(n: usize, m: usize) {
    unsafe { BATH = Some(Bath::new(n, m)) }
}
/// 0 η, 1 φ, 2 the parameter block, 3 the packed output (η, 0, 0, 0) on the picture grid.
#[no_mangle]
pub extern "C" fn ba_ptr(which: usize) -> *mut f32 {
    bath().ptr(which)
}
#[no_mangle]
pub extern "C" fn ba_ready() {
    bath().ready()
}
#[no_mangle]
pub extern "C" fn ba_setup() {
    bath().setup()
}
#[no_mangle]
pub extern "C" fn ba_steps(n: usize) {
    bath().steps(n)
}
#[no_mangle]
pub extern "C" fn ba_poke(cx: f32, cy: f32, r: f32, amt: f32) {
    bath().poke(cx, cy, r, amt)
}
/// η at one point (fractions of the box), for the oscilloscope.
#[no_mangle]
pub extern "C" fn ba_at(x: f32, y: f32) -> f32 {
    bath().at(x, y)
}
/// Bring η back to the grid; returns the largest |η| (NaN when the run has blown up).
#[no_mangle]
pub extern "C" fn ba_pack() -> f32 {
    bath().pack()
}
