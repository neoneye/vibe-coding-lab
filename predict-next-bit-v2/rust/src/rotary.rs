//! Rotation tables shared by every loop and by batch and cached attention.
use super::{Config, Layout, Task};
use ncm::ops::Rope;
use std::rc::Rc;

pub(super) struct Rotary {
    // The first retained token can move through a byte as the KV window slides.
    windows: Vec<Rc<Rope>>,
    // Random padding retains 1..7 bits from byte zero. Byte one always starts
    // at its own coordinates, regardless of how many inputs were skipped.
    partial: Vec<Rc<Rope>>,
}

impl Rotary {
    pub fn new(layout: &Layout, c: &Config, steps: usize) -> Self {
        let dim = c.width / c.heads;
        let axis = |n, pairs| Rope::new(&(0..n).collect::<Vec<_>>(), 2 * pairs, 10000.);
        let half = dim / 2;
        if !c.rope_2d {
            return Self {
                windows: vec![Rc::new(axis(steps, half))],
                partial: Vec::new(),
            };
        }
        // Split whole rotary pairs so neither axis ever rotates the other's
        // components. Each axis has its own frequency ladder.
        let stride = steps / c.bytes;
        let bytes = axis(c.bytes + 1, half.div_ceil(2));
        let slots = axis(stride, half / 2);
        let table = |positions: &[(usize, usize)]| {
            let mut rope = Rope {
                half,
                cos: Vec::with_capacity(positions.len() * half),
                sin: Vec::with_capacity(positions.len() * half),
            };
            for &(byte, slot) in positions {
                for (axis, pos) in [(&bytes, byte), (&slots, slot)] {
                    let range = pos * axis.half..(pos + 1) * axis.half;
                    rope.cos.extend_from_slice(&axis.cos[range.clone()]);
                    rope.sin.extend_from_slice(&axis.sin[range]);
                }
            }
            Rc::new(rope)
        };

        // The second coordinate identifies the prediction, even when the
        // execution order is shuffled. Each retry follows its own direct bit.
        let slot = |i: usize| i + i.saturating_sub(layout.aux) * layout.retry as usize;
        let mut positions = Vec::with_capacity(steps + stride);
        for byte in 0..=c.bytes {
            for &i in &layout.order {
                positions.push((byte, slot(i)));
                if layout.retry && i >= layout.aux {
                    positions.push((byte, slot(i) + 1));
                }
            }
        }
        // Whole-byte shifts add a constant rotation to all queries and keys
        // and cancel in their dot products. Only the within-byte offset matters.
        let windows = (0..stride)
            .map(|start| table(&positions[start..start + steps]))
            .collect();
        let mut partial = Vec::new();
        if c.random_padding {
            for keep in 1..8 {
                let mut rows = Vec::with_capacity(steps);
                if layout.split {
                    // Match Chunk::prime: one context input per retained bit.
                    for k in 0..keep {
                        rows.push((0, slot(layout.aux + k / 2)));
                    }
                } else {
                    for &i in &layout.order {
                        if matches!(layout.tasks[i], Task::Bit(k) if (k as usize) < keep) {
                            rows.push((0, slot(i)));
                            if layout.retry {
                                rows.push((0, slot(i) + 1));
                            }
                        }
                    }
                }
                rows.extend_from_slice(&positions[stride..steps]);
                partial.push(table(&rows));
            }
        }
        Self { windows, partial }
    }

    pub fn window(&self, dropped: usize) -> &Rc<Rope> {
        &self.windows[dropped % self.windows.len()]
    }

    pub fn training(&self, keep: u8) -> &Rc<Rope> {
        if keep < 8 && !self.partial.is_empty() {
            &self.partial[keep as usize - 1]
        } else {
            &self.windows[0]
        }
    }
}
