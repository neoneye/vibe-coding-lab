//! Helpers for the blocks that move pixels around: sampling between pixels and copying rectangles.
use crate::buffer::{Bitmap, Pixel};

/// What a sample outside the image gives. These are also the positions in the "Mode" lists.
pub const TILE: u8 = 0;
pub const CLAMP: u8 = 1;
pub const BORDER: u8 = 2;

/// Calls a function that is generic over the edge mode, for the entry chosen in a "Mode" list.
macro_rules! by_edge_mode {
    ($mode:expr, $f:ident($($arg:expr),*)) => {
        match $mode {
            0 => $f::<{ crate::blocks::gfx_transform::sample::TILE }>($($arg),*),
            1 => $f::<{ crate::blocks::gfx_transform::sample::CLAMP }>($($arg),*),
            _ => $f::<{ crate::blocks::gfx_transform::sample::BORDER }>($($arg),*),
        }
    };
}
pub(crate) use by_edge_mode;

/// Reads an image at any position.
#[derive(Clone, Copy)]
pub struct Sampler<'a> {
    px: &'a [Pixel],
    w: i32,
    h: i32,
    border: Pixel,
}

impl<'a> Sampler<'a> {
    /// `mode` is the position in the list Tile, Clamp, Black, Gray, White.
    pub fn new(src: &'a Bitmap, mode: usize) -> Sampler<'a> {
        let border = match mode {
            3 => Pixel::new(127, 127, 127, 127),
            4 => Pixel::new(255, 255, 255, 255),
            _ => Pixel::default(),
        };
        let (w, h) = (src.w.max(1), src.h.max(1));
        Sampler { px: &src.px[..w as usize * h as usize], w, h, border }
    }

    #[inline(always)]
    fn get<const M: u8>(&self, x: i32, y: i32) -> Pixel {
        let (x, y) = match M {
            TILE => (x.rem_euclid(self.w), y.rem_euclid(self.h)),
            CLAMP => (x.clamp(0, self.w - 1), y.clamp(0, self.h - 1)),
            _ => {
                if x < 0 || y < 0 || x >= self.w || y >= self.h {
                    return self.border;
                }
                (x, y)
            }
        };
        self.px[y as usize * self.w as usize + x as usize]
    }

    #[inline(always)]
    pub fn nearest<const M: u8>(&self, u: f32, v: f32) -> Pixel {
        self.get::<M>(u.floor() as i32, v.floor() as i32)
    }

    /// The four pixels around (u, v) and the position between them.
    #[inline(always)]
    pub fn quad<const M: u8>(&self, u: f32, v: f32) -> ([Pixel; 4], f32, f32) {
        let u0 = u.floor() as i32;
        let v0 = v.floor() as i32;
        let (mu, mv) = (u - u0 as f32, v - v0 as f32);
        let quad = if (u0 as u32) < (self.w - 1) as u32 && (v0 as u32) < (self.h - 1) as u32 {
            let w = self.w as usize;
            let i = v0 as usize * w + u0 as usize;
            let top = &self.px[i..i + 2];
            let bottom = &self.px[i + w..i + w + 2];
            [top[0], top[1], bottom[0], bottom[1]]
        } else {
            let (u1, v1) = (u0.wrapping_add(1), v0.wrapping_add(1));
            [self.get::<M>(u0, v0), self.get::<M>(u1, v0), self.get::<M>(u0, v1), self.get::<M>(u1, v1)]
        };
        (quad, mu, mv)
    }

    #[inline(always)]
    pub fn bilinear<const M: u8>(&self, u: f32, v: f32) -> Pixel {
        let (q, mu, mv) = self.quad::<M>(u, v);
        let c = mix(q, mu, mv);
        Pixel { r: c[0] as u8, g: c[1] as u8, b: c[2] as u8, a: c[3] as u8 }
    }
}

/// Bilinear mix of four pixels, per channel, before rounding.
#[inline(always)]
pub fn mix(q: [Pixel; 4], u: f32, v: f32) -> [f32; 4] {
    let ch = |a: u8, b: u8, c: u8, d: u8| {
        let (a, c) = (a as f32, c as f32);
        let top = a + (b as f32 - a) * u;
        let bottom = c + (d as f32 - c) * u;
        top + (bottom - top) * v
    };
    let [p, q1, r, s] = q;
    [ch(p.r, q1.r, r.r, s.r), ch(p.g, q1.g, r.g, s.g), ch(p.b, q1.b, r.b, s.b), ch(p.a, q1.a, r.a, s.a)]
}

/// Copies a w x h rectangle. Parts that fall outside either image are left out.
pub fn copy_rect(dst: &mut Bitmap, dx: i32, dy: i32, src: &Bitmap, sx: i32, sy: i32, w: i32, h: i32) {
    let (mut dx, mut dy, mut sx, mut sy, mut w, mut h) = (dx, dy, sx, sy, w, h);
    let left = (-dx).max(-sx).max(0);
    let top = (-dy).max(-sy).max(0);
    dx += left;
    sx += left;
    w -= left;
    dy += top;
    sy += top;
    h -= top;
    w = w.min(dst.w - dx).min(src.w - sx);
    h = h.min(dst.h - dy).min(src.h - sy);
    if w <= 0 || h <= 0 {
        return;
    }
    let n = w as usize;
    for j in 0..h {
        let from = &src.row(sy + j)[sx as usize..sx as usize + n];
        dst.row_mut(dy + j)[dx as usize..dx as usize + n].copy_from_slice(from);
    }
}
