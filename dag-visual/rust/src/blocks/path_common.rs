//! What the vector blocks share: new shapes, lists of tags, and turning curves into straight lines.
use crate::buffer::*;

/// The most segments one vector may hold, so that chains of blocks can't freeze the page.
pub const MAX_SEGMENTS: usize = 500_000;

pub const TOO_LARGE: &str = "The vector has too many segments. Use fewer points or a smaller shape.";

/// A shape that leaves fill and stroke to the block that draws it.
pub fn new_group(tags: &str) -> Group {
    Group {
        tags: tags.to_string(),
        segments: Vec::new(),
        fill_defined: false,
        filled: true,
        fill: [1.0; 4],
        stroke_defined: false,
        show_stroke: true,
        stroke: [0.5; 4],
        stroke_width: 3.0,
    }
}

/// The same shape settings, without the segments.
pub fn empty_copy(g: &Group) -> Group {
    Group {
        tags: g.tags.clone(),
        segments: Vec::new(),
        fill_defined: g.fill_defined,
        filled: g.filled,
        fill: g.fill,
        stroke_defined: g.stroke_defined,
        show_stroke: g.show_stroke,
        stroke: g.stroke,
        stroke_width: g.stroke_width,
    }
}

pub fn pt(x: f32, y: f32) -> Point {
    Point { x, y }
}
pub fn move_to(x: f32, y: f32, tags: &str) -> Segment {
    Segment::Move { p: pt(x, y), tags: tags.to_string() }
}
pub fn line_to(x: f32, y: f32, tags: &str) -> Segment {
    Segment::Line { p: pt(x, y), tags: tags.to_string() }
}

/// "tag1" for the first entry after "-", and so on.
pub fn tag_name(item: usize) -> Option<String> {
    (item > 0).then(|| format!("tag{item}"))
}

pub fn has_tag(list: &str, tag: &str) -> bool {
    list.split(' ').any(|t| t == tag)
}

/// Applies `f` to every point of a segment, control points and arc centres included.
pub fn map_points(s: &Segment, radius_scale: f32, f: impl Fn(Point) -> Point) -> Segment {
    match s {
        Segment::Move { p, tags } => Segment::Move { p: f(*p), tags: tags.clone() },
        Segment::Line { p, tags } => Segment::Line { p: f(*p), tags: tags.clone() },
        Segment::Close => Segment::Close,
        Segment::Curve { p, c1, c2, tags } => Segment::Curve { p: f(*p), c1: f(*c1), c2: f(*c2), tags: tags.clone() },
        Segment::Arc { p, center, radius, tags } => Segment::Arc { p: f(*p), center: f(*center), radius: radius * radius_scale, tags: tags.clone() },
    }
}

pub fn segment_count(p: &Path) -> usize {
    p.groups.iter().map(|g| g.segments.len()).sum()
}

// ---- tag lists --------------------------------------------------------------------------------
// Tags are words separated by spaces. When two lists are merged, the order of the words follows
// a hash table, so that a given pair of lists always gives the same text.

fn hash(s: &str) -> u64 {
    let c: Vec<u16> = s.encode_utf16().collect();
    let n = c.len();
    let mut r = n as u64;
    let four = |r: u64, q: &[u16]| {
        r.wrapping_mul(67503105)
            .wrapping_add(q[0] as u64 * 16974593)
            .wrapping_add(q[1] as u64 * 66049)
            .wrapping_add(q[2] as u64 * 257)
            .wrapping_add(q[3] as u64)
    };
    if n <= 96 {
        let mut chunks = c.chunks_exact(4);
        for q in &mut chunks {
            r = four(r, q);
        }
        for &x in chunks.remainder() {
            r = r.wrapping_mul(257).wrapping_add(x as u64);
        }
    } else {
        for part in [&c[..32], &c[n / 2 - 16..n / 2 + 16], &c[n - 32..]] {
            for q in part.chunks_exact(4) {
                r = four(r, q);
            }
        }
    }
    r.wrapping_add(r << (n & 31))
}

struct WordSet<'a> {
    size: usize,
    used: usize,
    table: Vec<Option<(u64, &'a str)>>,
}

impl<'a> WordSet<'a> {
    fn sizes(i: usize) -> (usize, usize) {
        const SIZE: [usize; 11] = [0, 3, 7, 13, 23, 41, 71, 127, 191, 251, 383];
        const CAPACITY: [usize; 11] = [0, 3, 6, 11, 19, 32, 52, 85, 118, 155, 237];
        match SIZE.get(i) {
            Some(&s) => (s, CAPACITY[i]),
            None => ((383usize << (i - 10).min(20)) + 1, 237usize << (i - 10).min(20)),
        }
    }
    fn with_capacity(n: usize) -> WordSet<'a> {
        let mut size = 0;
        while Self::sizes(size).1 < n {
            size += 1;
        }
        WordSet { size, used: 0, table: vec![None; Self::sizes(size).0] }
    }
    /// The slot that holds the word, or the free one where it belongs. None: the table is full.
    fn slot(&self, h: u64, word: &str) -> Option<usize> {
        let n = self.table.len();
        let start = (h % n.max(1) as u64) as usize;
        (0..n).map(|i| (start + i) % n).find(|&i| self.table[i].is_none_or(|(_, w)| w == word))
    }
    fn contains(&self, word: &str) -> bool {
        self.slot(hash(word), word).is_some_and(|i| self.table[i].is_some())
    }
    fn add(&mut self, word: &'a str) {
        let h = hash(word);
        if self.contains(word) {
            return;
        }
        if self.used >= Self::sizes(self.size).1 {
            self.size += 1;
            let old = std::mem::replace(&mut self.table, vec![None; Self::sizes(self.size).0]);
            for (h, w) in old.into_iter().flatten() {
                if let Some(i) = self.slot(h, w) {
                    self.table[i] = Some((h, w));
                }
            }
        }
        if let Some(i) = self.slot(h, word) {
            self.table[i] = Some((h, word));
            self.used += 1;
        }
    }
    fn of(list: &'a str) -> WordSet<'a> {
        let words: Vec<&str> = list.split(' ').take(MAX_WORDS).collect();
        let mut set = WordSet::with_capacity(words.len());
        words.into_iter().for_each(|w| set.add(w));
        set
    }
    fn words(&self) -> impl Iterator<Item = &'a str> + '_ {
        self.table.iter().flatten().map(|&(_, w)| w).filter(|w| !w.is_empty())
    }
}

/// Longer lists than this are cut off.
const MAX_WORDS: usize = 200;

/// Every word of both lists, each once.
pub fn merge_tags(list: &str, more: &str) -> String {
    let mut set = WordSet::of(list);
    more.split(' ').take(MAX_WORDS).for_each(|w| set.add(w));
    let words: Vec<&str> = set.words().collect();
    if words.is_empty() { list.to_string() } else { words.join(" ") }
}

/// The words that the two lists have in common.
pub fn common_tags(a: &str, b: &str) -> String {
    let (a, b) = (WordSet::of(a), WordSet::of(b));
    a.words().filter(|w| b.contains(w)).collect::<Vec<_>>().join(" ")
}

// ---- flattening -------------------------------------------------------------------------------

/// How far a straight piece may stray from its curve.
const FLATNESS: f64 = 0.001;

/// The same vector with every curve replaced by straight lines. The pieces of a curve are equally
/// spaced in its parameter, a power of two of them, and the curve's tags go on its end point.
pub fn flatten(path: &Path) -> Result<Path, &'static str> {
    let mut total = 0;
    let mut last = Point::default();
    let mut out = Path::default();
    for g in &path.groups {
        let mut flat = empty_copy(g);
        for s in &g.segments {
            match s {
                Segment::Move { p, .. } | Segment::Line { p, .. } => {
                    last = *p;
                    flat.segments.push(s.clone());
                }
                Segment::Close => flat.segments.push(Segment::Close),
                Segment::Curve { p, c1, c2, tags } => {
                    let q = [last, *c1, *c2, *p].map(|v| (v.x as f64, v.y as f64));
                    let bend = |a: (f64, f64), b: (f64, f64), c: (f64, f64)| (a.0 - 2.0 * b.0 + c.0).hypot(a.1 - 2.0 * b.1 + c.1);
                    let size = 0.75 * bend(q[0], q[1], q[2]).max(bend(q[1], q[2], q[3]));
                    let mut n = 1usize;
                    while n < 1 << 17 && size > FLATNESS * (n * n) as f64 {
                        n *= 2;
                    }
                    if total + flat.segments.len() + n > MAX_SEGMENTS {
                        return Err(TOO_LARGE);
                    }
                    for i in 1..n {
                        let t = i as f64 / n as f64;
                        let u = 1.0 - t;
                        let w = [u * u * u, 3.0 * u * u * t, 3.0 * u * t * t, t * t * t];
                        let x = w[0] * q[0].0 + w[1] * q[1].0 + w[2] * q[2].0 + w[3] * q[3].0;
                        let y = w[0] * q[0].1 + w[1] * q[1].1 + w[2] * q[2].1 + w[3] * q[3].1;
                        flat.segments.push(Segment::Line { p: pt(x as f32, y as f32), tags: String::new() });
                    }
                    flat.segments.push(Segment::Line { p: *p, tags: tags.clone() });
                    last = *p;
                }
                // no block makes arcs
                Segment::Arc { p, tags, .. } => {
                    flat.segments.push(Segment::Line { p: *p, tags: tags.clone() });
                    last = *p;
                }
            }
        }
        total += flat.segments.len();
        if total > MAX_SEGMENTS {
            return Err(TOO_LARGE);
        }
        out.groups.push(flat);
    }
    Ok(out)
}
