//! What a block sees while it is evaluated: its parameters and its inputs.
use crate::buffer::*;
use std::cell::RefCell;
use std::rc::Rc;

/// The longest side a block may produce.
pub const MAX_SIZE: i32 = 4096;

#[derive(Clone, Debug)]
pub enum Val {
    F(f32),
    I(i32),
    /// The position of the chosen entry in the block's list (not its id).
    Item(usize),
    Color([f32; 4]),
    S(String),
}

pub struct Ctx {
    pub label: String,
    pub params: Vec<Val>,
    pub inputs: Vec<Rc<Buffer>>,
    pub warnings: RefCell<Vec<String>>,
}

pub type Out = Result<Buffer, String>;

impl Ctx {
    pub fn float(&self, i: usize) -> f32 {
        match self.params.get(i) {
            Some(Val::F(v)) => *v,
            Some(Val::I(v)) => *v as f32,
            _ => 0.0,
        }
    }
    pub fn int(&self, i: usize) -> i32 {
        match self.params.get(i) {
            Some(Val::I(v)) => *v,
            Some(Val::F(v)) => *v as i32,
            Some(Val::Item(v)) => *v as i32,
            _ => 0,
        }
    }
    pub fn item(&self, i: usize) -> usize {
        self.int(i).max(0) as usize
    }
    pub fn color(&self, i: usize) -> [f32; 4] {
        match self.params.get(i) {
            Some(Val::Color(c)) => *c,
            _ => [0.0; 4],
        }
    }
    pub fn pixel(&self, i: usize) -> Pixel {
        let c = self.color(i);
        let q = |v: f32| (v.clamp(0.0, 1.0) * 255.0) as i32;
        Pixel::new(q(c[0]), q(c[1]), q(c[2]), q(c[3]))
    }
    pub fn string(&self, i: usize) -> &str {
        match self.params.get(i) {
            Some(Val::S(s)) => s,
            _ => "",
        }
    }
    pub fn warn(&self, s: impl Into<String>) {
        self.warnings.borrow_mut().push(s.into());
    }

    fn need(&self, min: usize, max: usize, kind: &str) -> String {
        if min == max {
            format!("{} needs {} {} input{}", self.label, min, kind, if min == 1 { "" } else { "s" })
        } else {
            format!("{} needs between {} and {} {} inputs", self.label, min, max, kind)
        }
    }
    fn count(&self, min: usize, max: usize, kind: &str) -> Result<usize, String> {
        let n = self.inputs.len();
        if n < min {
            return Err(format!("{}, but has {}.", self.need(min, max, kind), n));
        }
        if n > max {
            self.warn(format!("{} uses only the {} left-most inputs.", self.label, max));
        }
        Ok(n.min(max))
    }

    /// Between `min` and `max` bitmaps. Extra inputs are ignored with a warning.
    pub fn bitmaps(&self, min: usize, max: usize) -> Result<Vec<&Bitmap>, String> {
        let n = self.count(min, max, "bitmap")?;
        (0..n).map(|i| self.bitmap_at(i).ok_or_else(|| format!("{}, but input {} isn't a bitmap.", self.need(min, max, "bitmap"), i + 1))).collect()
    }
    pub fn bitmap(&self) -> Result<&Bitmap, String> {
        Ok(self.bitmaps(1, 1)?[0])
    }
    pub fn bitmap_at(&self, i: usize) -> Option<&Bitmap> {
        match self.inputs.get(i).map(|b| &**b) {
            Some(Buffer::Bitmap(b)) => Some(b),
            _ => None,
        }
    }
    pub fn meshes(&self, min: usize, max: usize) -> Result<Vec<&Mesh>, String> {
        let n = self.count(min, max, "mesh")?;
        (0..n).map(|i| self.mesh_at(i).ok_or_else(|| format!("{}, but input {} isn't a mesh.", self.need(min, max, "mesh"), i + 1))).collect()
    }
    pub fn mesh_at(&self, i: usize) -> Option<&Mesh> {
        match self.inputs.get(i).map(|b| &**b) {
            Some(Buffer::Mesh(b)) => Some(b),
            _ => None,
        }
    }
    pub fn paths(&self, min: usize, max: usize) -> Result<Vec<&Path>, String> {
        let n = self.count(min, max, "vector")?;
        (0..n).map(|i| self.path_at(i).ok_or_else(|| format!("{}, but input {} isn't a vector path.", self.need(min, max, "vector"), i + 1))).collect()
    }
    pub fn path_at(&self, i: usize) -> Option<&Path> {
        match self.inputs.get(i).map(|b| &**b) {
            Some(Buffer::Path(b)) => Some(b),
            _ => None,
        }
    }
}

/// Reads parameters from 32-bit words: a tag, then the value.
/// 0 = float, 1 = integer, 2 = item position, 3 = colour (4 floats), 4 = string (byte length, UTF-8 padded to 4).
pub fn decode_params(d: &[u8]) -> Vec<Val> {
    let word = |i: usize| -> i32 { d.get(i..i + 4).map_or(0, |b| i32::from_le_bytes(b.try_into().unwrap())) };
    let mut out = Vec::new();
    let mut i = 0;
    while i + 4 < d.len() + 1 && i + 8 <= d.len() {
        let tag = word(i);
        i += 4;
        match tag {
            0 => {
                out.push(Val::F(f32::from_bits(word(i) as u32)));
                i += 4;
            }
            1 => {
                out.push(Val::I(word(i)));
                i += 4;
            }
            2 => {
                out.push(Val::Item(word(i).max(0) as usize));
                i += 4;
            }
            3 => {
                let f = |k: usize| f32::from_bits(word(i + 4 * k) as u32);
                out.push(Val::Color([f(0), f(1), f(2), f(3)]));
                i += 16;
            }
            _ => {
                let n = word(i).max(0) as usize;
                i += 4;
                let end = (i + n).min(d.len());
                out.push(Val::S(String::from_utf8_lossy(&d[i.min(end)..end]).into_owned()));
                i += (n + 3) & !3;
            }
        }
    }
    out
}
