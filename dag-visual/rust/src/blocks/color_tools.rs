//! Helpers shared by the colour blocks: lookup tables and per-pixel loops.
use crate::buffer::*;
use crate::ctx::Ctx;

pub type Lut = [u8; 256];

pub fn lut(f: impl FnMut(usize) -> u8) -> Lut {
    std::array::from_fn(f)
}

/// A new picture of the same size, one pixel from each source pixel.
#[inline(always)]
pub fn map_pixels(src: &Bitmap, f: impl FnMut(Pixel) -> Pixel) -> Bitmap {
    Bitmap { w: src.w, h: src.h, px: src.px.iter().copied().map(f).collect() }
}

/// Runs each channel through its own table.
pub fn apply_luts(src: &Bitmap, r: &Lut, g: &Lut, b: &Lut, a: &Lut) -> Bitmap {
    map_pixels(src, |p| Pixel { r: r[p.r as usize], g: g[p.g as usize], b: b[p.b as usize], a: a[p.a as usize] })
}

/// A new picture whose colours come from a costly function of red, green and blue; alpha is kept.
/// Recently seen colours are remembered, since pictures repeat them a lot.
#[inline(always)]
pub fn map_colors(src: &Bitmap, mut f: impl FnMut(Pixel) -> Pixel) -> Bitmap {
    const BITS: u32 = 15;
    // (colour + 1, answer)
    let mut cache = vec![(0u32, Pixel::default()); 1 << BITS];
    map_pixels(src, |p| {
        let rgb = p.value() & 0x00ff_ffff;
        let slot = &mut cache[(rgb.wrapping_mul(0x9E37_79B1) >> (32 - BITS)) as usize];
        if slot.0 != rgb + 1 {
            *slot = (rgb + 1, f(p));
        }
        Pixel { a: p.a, ..slot.1 }
    })
}

#[inline(always)]
pub fn gray(v: u8) -> Pixel {
    Pixel { r: v, g: v, b: v, a: v }
}

/// The inputs must all be as large as the first one.
pub fn same_size(c: &Ctx, inputs: &[&Bitmap]) -> Result<(), String> {
    if inputs.iter().any(|b| (b.w, b.h) != (inputs[0].w, inputs[0].h)) {
        return Err(format!("{} needs inputs of the same size.", c.label));
    }
    Ok(())
}

const SHIFT: u32 = 15;
const TABLE_END: f32 = 16.0;

/// A fast stand-in for a costly function from floats to bytes that never decreases for x >= 0
/// and is 0 at x = 0 (a power curve followed by rounding down, say).
/// It finds once the exact float at which each output value begins.
pub struct Steps {
    start: [f32; 257],
    first: Vec<u8>,
}

impl Steps {
    pub fn new(f: impl Fn(f32) -> u8) -> Steps {
        let mut start = [f32::INFINITY; 257];
        let top = f(f32::MAX);
        let mut lo = 0u32;
        for k in 1..=top {
            let mut hi = f32::MAX.to_bits();
            while lo < hi {
                let mid = lo + (hi - lo) / 2;
                if f(f32::from_bits(mid)) >= k {
                    hi = mid;
                } else {
                    lo = mid + 1;
                }
            }
            start[k as usize] = f32::from_bits(lo);
        }
        let mut k = 0usize;
        let first = (0..=(TABLE_END.to_bits() >> SHIFT))
            .map(|i| {
                let x = f32::from_bits(i << SHIFT);
                while k < 255 && start[k + 1] <= x {
                    k += 1;
                }
                k as u8
            })
            .collect();
        Steps { start, first }
    }

    /// Zero, negative numbers and NaN give 0.
    #[inline(always)]
    pub fn get(&self, x: f32) -> u8 {
        if !(x > 0.0) {
            return 0;
        }
        let i = (x.to_bits() >> SHIFT) as usize;
        let mut k = self.first[i.min(self.first.len() - 1)] as usize;
        while k < 255 && x >= self.start[k + 1] {
            k += 1;
        }
        k as u8
    }
}
