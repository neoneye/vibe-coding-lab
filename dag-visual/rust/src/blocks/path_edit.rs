//! Edit: a hand-written vector. Commands are M x,y (move), L x,y (line), C x1,y1 x2,y2 x,y (curve)
//! and Z (close the shape); T name tags the next point, and S starts a shape with the pending tags.
use crate::buffer::*;
use crate::ctx::*;

#[path = "path_common.rs"]
pub mod common;
use common::*;

/// Commands after this many are ignored.
const MAX_COMMANDS: usize = 1000;

struct Scanner<'a> {
    text: &'a str,
    pos: usize,
}

impl<'a> Scanner<'a> {
    fn rest(&self) -> &'a str {
        self.text[self.pos..].trim_start()
    }
    fn advance(&mut self, rest_after: &str) {
        self.pos = self.text.len() - rest_after.len();
    }
    /// Takes the ASCII character `c`, upper or lower case, if it comes next.
    fn take(&mut self, c: u8) -> bool {
        let r = self.rest();
        let found = r.as_bytes().first().is_some_and(|b| b.eq_ignore_ascii_case(&c));
        if found {
            self.advance(&r[1..]);
        }
        found
    }
    /// Takes everything up to the next character in `stop`.
    fn take_until(&mut self, stop: &[char]) -> &'a str {
        let r = self.rest();
        let end = r.find(stop).unwrap_or(r.len());
        if end > 0 {
            self.advance(&r[end..]);
        }
        &r[..end]
    }
    /// A decimal number such as -1, .5 or 2e-3.
    fn number(&mut self) -> Option<f32> {
        let r = self.rest();
        let b = r.as_bytes();
        let digits = |mut i: usize| {
            while b.get(i).is_some_and(u8::is_ascii_digit) {
                i += 1;
            }
            i
        };
        let start = matches!(b.first(), Some(b'+' | b'-')) as usize;
        let mut end = digits(start);
        let mut count = end - start;
        if b.get(end) == Some(&b'.') {
            let after = digits(end + 1);
            count += after - end - 1;
            end = after;
        }
        if count == 0 {
            return None;
        }
        if matches!(b.get(end), Some(b'e' | b'E')) {
            let sign = matches!(b.get(end + 1), Some(b'+' | b'-')) as usize;
            let after = digits(end + 1 + sign);
            if after > end + 1 + sign {
                end = after;
            }
        }
        let value: f32 = r[..end].parse().ok()?;
        self.advance(&r[end..]);
        value.is_finite().then_some(value)
    }
    /// "x,y", the comma being optional.
    fn point(&mut self, command: char) -> Result<Point, String> {
        let coordinate = |s: &mut Scanner| {
            s.number().ok_or_else(|| {
                let near: String = s.rest().chars().take(12).collect();
                if near.is_empty() {
                    format!("Path: the text ends where {command} needs a number.")
                } else {
                    format!("Path: {command} needs a number where it says \"{near}\".")
                }
            })
        };
        let x = coordinate(self)?;
        self.take(b',');
        let y = coordinate(self)?;
        Ok(pt(x, y))
    }
}

pub fn eval(c: &Ctx) -> Out {
    let text = c.string(0);
    let mut s = Scanner { text: text.split('\0').next().unwrap_or(""), pos: 0 };
    let mut path = Path::default();
    let mut group: Option<Group> = None;
    let mut tags: Option<String> = None;
    let (mut unknown, mut orphan) = (None, None);
    let mut commands = 0;
    while !s.rest().is_empty() {
        if commands > MAX_COMMANDS {
            c.warn(format!("Path: only the first {MAX_COMMANDS} commands are used."));
            break;
        }
        commands += 1;
        if s.take(b'T') {
            let word = s.take_until(&[' ']);
            if !word.is_empty() {
                tags = Some(match tags {
                    Some(t) => merge_tags(&t, word),
                    None => word.to_string(),
                });
            }
        } else if s.take(b'S') {
            if group.is_none() {
                group = Some(new_group(&tags.take().unwrap_or_default()));
            }
        } else if s.take(b'M') {
            let p = s.point('M')?;
            let g = group.get_or_insert_with(|| new_group("notag"));
            g.segments.push(Segment::Move { p, tags: tags.take().unwrap_or_default() });
        } else if s.take(b'L') {
            let p = s.point('L')?;
            match &mut group {
                Some(g) => g.segments.push(Segment::Line { p, tags: tags.take().unwrap_or_default() }),
                None => orphan = Some('L'),
            }
        } else if s.take(b'C') {
            let c1 = s.point('C')?;
            let c2 = s.point('C')?;
            let p = s.point('C')?;
            match &mut group {
                Some(g) => g.segments.push(Segment::Curve { p, c1, c2, tags: tags.take().unwrap_or_default() }),
                None => orphan = Some('C'),
            }
        } else if s.take(b'Z') {
            match group.take() {
                Some(mut g) => {
                    g.segments.push(Segment::Close);
                    g.fill = [1.0, 0.0, 0.0, 1.0];
                    path.groups.push(g);
                }
                None => orphan = Some('Z'),
            }
        } else {
            let word = s.take_until(&['T', 'C', 'L', 'M', 'Z', ' ']);
            if word.is_empty() {
                break;
            }
            unknown.get_or_insert_with(|| word.chars().take(12).collect::<String>());
        }
    }
    if let Some(word) = unknown {
        c.warn(format!("Path: \"{word}\" isn't a command and was skipped."));
    }
    if let Some(command) = orphan {
        c.warn(format!("Path: {command} before the first M was skipped."));
    }
    if group.is_some() {
        c.warn("Path: the last shape isn't closed with Z, so it was left out.");
    }
    Ok(path.into())
}
