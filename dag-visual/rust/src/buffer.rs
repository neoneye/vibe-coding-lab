//! The three kinds of data that flow between blocks: bitmaps, meshes and vector paths.

/// 32-bit pixel, straight (not premultiplied) alpha, same byte order as the canvas ImageData.
#[repr(C)]
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub struct Pixel {
    pub r: u8,
    pub g: u8,
    pub b: u8,
    pub a: u8,
}

impl Pixel {
    /// Keeps the low 8 bits of each number; clamp first when a value may be out of range.
    #[inline(always)]
    pub fn new(r: i32, g: i32, b: i32, a: i32) -> Pixel {
        Pixel { r: r as u8, g: g as u8, b: b as u8, a: a as u8 }
    }
    #[inline(always)]
    pub fn value(self) -> u32 {
        u32::from_le_bytes([self.r, self.g, self.b, self.a])
    }
    #[inline(always)]
    pub fn from_value(v: u32) -> Pixel {
        let [r, g, b, a] = v.to_le_bytes();
        Pixel { r, g, b, a }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Bitmap {
    pub w: i32,
    pub h: i32,
    pub px: Vec<Pixel>,
}

impl Bitmap {
    /// Transparent black.
    pub fn new(w: i32, h: i32) -> Bitmap {
        let (w, h) = (w.max(1), h.max(1));
        Bitmap { w, h, px: vec![Pixel::default(); w as usize * h as usize] }
    }
    pub fn filled(w: i32, h: i32, p: Pixel) -> Bitmap {
        let (w, h) = (w.max(1), h.max(1));
        Bitmap { w, h, px: vec![p; w as usize * h as usize] }
    }
    #[inline(always)]
    pub fn at(&self, x: i32, y: i32) -> Pixel {
        self.px[y as usize * self.w as usize + x as usize]
    }
    #[inline(always)]
    pub fn row(&self, y: i32) -> &[Pixel] {
        let w = self.w as usize;
        &self.px[y as usize * w..(y as usize + 1) * w]
    }
    #[inline(always)]
    pub fn row_mut(&mut self, y: i32) -> &mut [Pixel] {
        let w = self.w as usize;
        &mut self.px[y as usize * w..(y as usize + 1) * w]
    }
}

/// A grid of vectors: `components` floats per point, sx * sy * sz points.
#[derive(Clone, Debug, PartialEq)]
pub struct Mesh {
    pub components: i32,
    pub sx: i32,
    pub sy: i32,
    pub sz: i32,
    pub data: Vec<f32>,
}

impl Mesh {
    pub fn new(components: i32, sx: i32, sy: i32, sz: i32) -> Mesh {
        Mesh { components, sx, sy, sz, data: vec![0.0; (components * sx * sy * sz).max(0) as usize] }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Point {
    pub x: f32,
    pub y: f32,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Segment {
    Move { p: Point, tags: String },
    Line { p: Point, tags: String },
    Close,
    Curve { p: Point, c1: Point, c2: Point, tags: String },
    Arc { p: Point, center: Point, radius: f32, tags: String },
}

/// One shape. `fill` and `stroke` are None when the shape leaves the choice to the block that draws it.
#[derive(Clone, Debug, PartialEq, Default)]
pub struct Group {
    pub tags: String,
    pub segments: Vec<Segment>,
    pub fill_defined: bool,
    pub filled: bool,
    pub fill: [f32; 4],
    pub stroke_defined: bool,
    pub show_stroke: bool,
    pub stroke: [f32; 4],
    pub stroke_width: f32,
}

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Path {
    pub groups: Vec<Group>,
}

/// On a 1000 x 1000 canvas the stroke is 10 pixels wide.
pub const DEFAULT_STROKE_WIDTH: f32 = 10.0 / 1000.0;

#[derive(Clone, Debug, PartialEq)]
pub enum Buffer {
    Bitmap(Bitmap),
    Mesh(Mesh),
    Path(Path),
}

impl From<Bitmap> for Buffer {
    fn from(b: Bitmap) -> Buffer {
        Buffer::Bitmap(b)
    }
}
impl From<Mesh> for Buffer {
    fn from(b: Mesh) -> Buffer {
        Buffer::Mesh(b)
    }
}
impl From<Path> for Buffer {
    fn from(b: Path) -> Buffer {
        Buffer::Path(b)
    }
}

// ---- a plain binary form, used by the checks ------------------------------------------------

struct Reader<'a> {
    d: &'a [u8],
    i: usize,
}
impl Reader<'_> {
    fn i(&mut self) -> i32 {
        let v = i32::from_le_bytes(self.d[self.i..self.i + 4].try_into().unwrap());
        self.i += 4;
        v
    }
    fn f(&mut self) -> f32 {
        f32::from_bits(self.i() as u32)
    }
    fn p(&mut self) -> Point {
        Point { x: self.f(), y: self.f() }
    }
    fn s(&mut self) -> String {
        let n = self.i() as usize;
        let s = String::from_utf8_lossy(&self.d[self.i..self.i + n]).into_owned();
        self.i += n;
        s
    }
    fn c(&mut self) -> [f32; 4] {
        [self.f(), self.f(), self.f(), self.f()]
    }
}

impl Buffer {
    pub fn kind(&self) -> i32 {
        match self {
            Buffer::Bitmap(_) => 1,
            Buffer::Mesh(_) => 2,
            Buffer::Path(_) => 3,
        }
    }

    pub fn from_bytes(d: &[u8]) -> Buffer {
        let mut r = Reader { d, i: 0 };
        match r.i() {
            1 => {
                let (w, h) = (r.i(), r.i());
                let px = d[r.i..].chunks_exact(4).map(|c| Pixel { r: c[0], g: c[1], b: c[2], a: c[3] }).collect();
                Buffer::Bitmap(Bitmap { w, h, px })
            }
            2 => {
                let (components, sx, sy, sz) = (r.i(), r.i(), r.i(), r.i());
                let n = (components * sx * sy * sz) as usize;
                let data = (0..n).map(|_| r.f()).collect();
                Buffer::Mesh(Mesh { components, sx, sy, sz, data })
            }
            _ => {
                let n = r.i();
                let mut groups = Vec::new();
                for _ in 0..n {
                    let mut g = Group { tags: r.s(), ..Default::default() };
                    g.fill_defined = r.i() != 0;
                    g.filled = r.i() != 0;
                    g.fill = r.c();
                    g.stroke_defined = r.i() != 0;
                    g.show_stroke = r.i() != 0;
                    g.stroke = r.c();
                    g.stroke_width = r.f();
                    for _ in 0..r.i() {
                        g.segments.push(match r.i() {
                            0 => Segment::Move { p: r.p(), tags: r.s() },
                            1 => Segment::Line { p: r.p(), tags: r.s() },
                            2 => Segment::Close,
                            3 => Segment::Curve { c1: r.p(), c2: r.p(), p: r.p(), tags: r.s() },
                            _ => Segment::Arc { p: r.p(), center: r.p(), radius: r.f(), tags: r.s() },
                        });
                    }
                    groups.push(g);
                }
                Buffer::Path(Path { groups })
            }
        }
    }
}
