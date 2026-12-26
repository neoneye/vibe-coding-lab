//! Mix: combines two pictures of any sizes, with a choice of how alpha weighs the colours,
//! how the colours are combined, how the alpha is made and where the smaller picture sits.
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::remap;

const CHUNK: usize = 256;
const INV: f32 = 1.0 / 255.0;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(2, 2)?;
    let (left, right) = (inputs[0], inputs[1]);
    let percent = |i: usize| remap(c.float(i), 0.0, 200.0, 0.0, 2.0);
    let mix = Mix {
        scale_left: percent(0),
        scale_right: percent(1),
        scale_out: percent(2),
        transparency: c.item(3),
        color: c.item(4),
        alpha: c.item(5),
    };
    let align_x = remap(c.float(6), -100.0, 100.0, 0.0, 1.0);
    let align_y = remap(c.float(7), -100.0, 100.0, 0.0, 1.0);
    let overflow = c.item(8);

    let w = left.w.max(right.w);
    let h = left.h.max(right.h);
    let (left_x, right_x) = offsets(left.w, right.w, align_x, overflow);
    let (left_y, right_y) = offsets(left.h, right.h, align_y, overflow);

    let mut out = Bitmap::new(w, h);
    let mut left_line = vec![Pixel::default(); w as usize];
    let mut right_line = vec![Pixel::default(); w as usize];
    for y in 0..h {
        let l = line(left, left_x, (y as i64).saturating_sub(left_y), &mut left_line);
        let r = line(right, right_x, (y as i64).saturating_sub(right_y), &mut right_line);
        mix.row(l, r, out.row_mut(y));
    }
    Ok(out.into())
}

/// Position of both pictures along one axis. The longer one stays at 0.
fn offsets(left: i32, right: i32, align: f32, overflow: usize) -> (i64, i64) {
    let (long, short) = (left.max(right), left.min(right));
    let at = match overflow {
        0 => ((long - short) as f32 * align) as i64,
        1 => (long as f32 * align - (short / 2) as f32) as i64,
        _ => ((long + short) as f32 * align - short as f32) as i64,
    };
    if left > right { (0, at) } else { (at, 0) }
}

/// One output row's worth of a picture moved to (offset, row); outside it is transparent black.
fn line<'a>(src: &'a Bitmap, offset: i64, row: i64, buffer: &'a mut [Pixel]) -> &'a [Pixel] {
    let inside = row >= 0 && row < src.h as i64;
    if inside && offset == 0 && src.w as usize == buffer.len() {
        return src.row(row as i32);
    }
    buffer.fill(Pixel::default());
    if inside {
        let width = buffer.len() as i64;
        let from = offset.clamp(0, width);
        let to = offset.saturating_add(src.w as i64).clamp(0, width);
        if from < to {
            let start = (from - offset) as usize;
            let n = (to - from) as usize;
            buffer[from as usize..to as usize].copy_from_slice(&src.row(row as i32)[start..start + n]);
        }
    }
    buffer
}

struct Mix {
    scale_left: f32,
    scale_right: f32,
    scale_out: f32,
    transparency: usize,
    color: usize,
    alpha: usize,
}

/// A block of pixels being mixed, as packed words, with what alpha says about each side.
struct Block {
    left: [u32; CHUNK],
    right: [u32; CHUNK],
    weight_left: [f32; CHUNK],
    weight_right: [f32; CHUNK],
    out: [u32; CHUNK],
}

#[inline(always)]
fn alpha_of(v: u32) -> f32 {
    (v >> 24) as i32 as f32 * INV
}

#[inline(always)]
fn byte(v: f32) -> u32 {
    let v = if v > 1.0 { 1.0 } else if v < 0.0 { 0.0 } else { v };
    (v * 255.0) as i32 as u32
}

impl Block {
    #[inline(always)]
    fn weights(&mut self, f: impl Fn(f32, f32) -> (f32, f32)) {
        for i in 0..CHUNK {
            let (l, r) = f(alpha_of(self.left[i]), alpha_of(self.right[i]));
            self.weight_left[i] = l;
            self.weight_right[i] = r;
        }
    }

    #[inline(always)]
    fn alpha(&mut self, f: impl Fn(f32, f32) -> f32) {
        for i in 0..CHUNK {
            self.out[i] = byte(f(alpha_of(self.left[i]), alpha_of(self.right[i]))) << 24;
        }
    }

    #[inline(always)]
    fn colors(&mut self, mix: &Mix, f: impl Fn(f32, f32) -> f32) {
        for shift in [0u32, 8, 16] {
            for i in 0..CHUNK {
                let l = ((self.left[i] >> shift) & 255) as i32 as f32 * INV * mix.scale_left * self.weight_left[i];
                let r = ((self.right[i] >> shift) & 255) as i32 as f32 * INV * mix.scale_right * self.weight_right[i];
                self.out[i] |= byte(f(l, r) * mix.scale_out) << shift;
            }
        }
    }
}

impl Mix {
    fn row(&self, left: &[Pixel], right: &[Pixel], out: &mut [Pixel]) {
        let mut block =
            Block { left: [0; CHUNK], right: [0; CHUNK], weight_left: [0.0; CHUNK], weight_right: [0.0; CHUNK], out: [0; CHUNK] };
        for ((l, r), d) in left.chunks(CHUNK).zip(right.chunks(CHUNK)).zip(out.chunks_mut(CHUNK)) {
            for (to, p) in block.left.iter_mut().zip(l) {
                *to = p.value();
            }
            for (to, p) in block.right.iter_mut().zip(r) {
                *to = p.value();
            }
            self.block(&mut block);
            for (to, v) in d.iter_mut().zip(&block.out) {
                *to = Pixel::from_value(*v);
            }
        }
    }

    fn block(&self, b: &mut Block) {
        // How much of each side's colour takes part, given both alphas.
        match self.transparency {
            1 => b.weights(|l, r| (l, r)),
            2 => b.weights(|l, _| (l, 1.0 - l)),
            3 => b.weights(|_, r| (1.0 - r, r)),
            4 => b.weights(|_, r| (r, 1.0)),
            5 => b.weights(|_, r| (1.0 - r, 1.0)),
            6 => b.weights(|l, r| (l * r, 1.0)),
            7 => b.weights(|l, r| (l * (1.0 - r), 1.0)),
            8 => b.weights(|l, r| (l * r, (1.0 - l) * r)),
            9 => b.weights(|l, _| (1.0, l)),
            10 => b.weights(|l, _| (1.0, 1.0 - l)),
            11 => b.weights(|l, r| (1.0, l * r)),
            12 => b.weights(|l, r| (1.0, (1.0 - l) * r)),
            13 => b.weights(|l, r| (l * (1.0 - r), l * r)),
            14 => b.weights(|l, r| {
                let keep = 1.0 - l * r;
                (l * keep, r * keep)
            }),
            _ => b.weights(|_, _| (1.0, 1.0)),
        }
        match self.alpha {
            1 => b.alpha(|l, r| l * r),
            2 => b.alpha(|l, r| l + r * (1.0 - l)),
            3 => b.alpha(|l, _| l),
            4 => b.alpha(|_, r| r),
            _ => b.alpha(|l, r| l + r),
        }
        match self.color {
            1 => b.colors(self, |l, r| l * r),
            2 => b.colors(self, |l, r| (l - r).abs()),
            3 => b.colors(self, |l, r| l - r),
            4 => b.colors(self, |l, r| r - l),
            5 => b.colors(self, |l, r| if l > r { l } else { r }),
            6 => b.colors(self, |l, r| if l < r { l } else { r }),
            7 => b.colors(self, |l, r| l + r * (1.0 - l)),
            8 => b.colors(self, |l, r| l + r - 2.0 * l * r),
            _ => b.colors(self, |l, r| l + r),
        }
    }
}
