//! Maze: passages without loops, so that exactly one way joins any two places.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    no_input(c);
    let (w, h) = size(c);
    let wide = c.int(2).clamp(3, 400);
    let method = c.item(3);
    let show = c.item(4);
    let wall = (c.float(5) * 0.01).clamp(0.02, 0.9);
    let (wall_color, floor, way) = (color(c, 6), color(c, 7), color(c, 8));
    let mut r = Rng::new(c.int(9));
    let (cols, rows) = ((w / wide).max(1), (h / wide).max(1));
    let n = (cols * rows) as usize;
    // bit 0: open to the right, bit 1: open downwards
    let mut open = vec![0u8; n];
    let step = |i: usize, d: i32| -> Option<usize> {
        let (x, y) = (i as i32 % cols, i as i32 / cols);
        let (x, y) = (x + [1, 0, -1, 0][d as usize], y + [0, 1, 0, -1][d as usize]);
        (x >= 0 && y >= 0 && x < cols && y < rows).then(|| (y * cols + x) as usize)
    };
    fn join(open: &mut [u8], a: usize, b: usize) {
        let (a, b) = (a.min(b), a.max(b));
        open[a] |= if b == a + 1 { 1 } else { 2 };
    }
    if cols == 1 {
        (0..n - 1).for_each(|i| open[i] = 2);
    } else {
        let mut seen = vec![false; n];
        let first = r.below(n as i32) as usize;
        let mut live = vec![first];
        seen[first] = true;
        while !live.is_empty() {
            // the newest cell gives long passages, a random one many short ones
            let at = match method {
                0 => live.len() - 1,
                1 => r.below(live.len() as i32) as usize,
                _ => if r.below(4) == 0 { r.below(live.len() as i32) as usize } else { live.len() - 1 },
            };
            let i = live[at];
            let from = r.below(4);
            let next = (0..4).filter_map(|k| step(i, (from + k * if from & 1 == 0 { 1 } else { 3 }) & 3)).find(|&j| !seen[j]);
            match next {
                Some(j) => {
                    seen[j] = true;
                    join(&mut open, i, j);
                    live.push(j);
                }
                None => {
                    live.swap_remove(at);
                    if method != 1 && at + 1 < live.len() {
                        // keep the order of the rest
                        live[at..].rotate_left(1);
                    }
                }
            }
        }
    }
    let free = |i: usize, d: i32| -> Option<usize> {
        let j = step(i, d)?;
        let (a, b) = (i.min(j), i.max(j));
        (open[a] & if d & 1 == 0 && b == a + 1 { 1 } else { 2 } != 0).then_some(j)
    };
    // steps from the entrance, at the top left, and the way to the exit
    let mut far = vec![u32::MAX; n];
    let mut queue = vec![0usize];
    far[0] = 0;
    let mut head = 0;
    while head < queue.len() {
        let i = queue[head];
        head += 1;
        for d in 0..4 {
            if let Some(j) = free(i, d) {
                if far[j] == u32::MAX {
                    far[j] = far[i] + 1;
                    queue.push(j);
                }
            }
        }
    }
    let most = far.iter().max().copied().unwrap_or(1).max(1) as f32;
    let mut on_way = vec![false; n];
    let mut i = n - 1;
    on_way[i] = true;
    while far[i] > 0 {
        let Some(j) = (0..4).filter_map(|d| free(i, d)).find(|&j| far[j] < far[i]) else { break };
        i = j;
        on_way[i] = true;
    }
    let half = (wall * wide as f32 * 0.5).max(0.5);
    let (left, top) = ((w - cols * wide) / 2, (h - rows * wide) / 2);
    let shades: Vec<Rgba> = far.iter().map(|&f| blend(way, floor, (f as f32 / most).sqrt())).collect();
    let mut out = Vec::with_capacity((w * h) as usize);
    for y in 0..h {
        for x in 0..w {
            let (px, py) = (x - left, y - top);
            if px < 0 || py < 0 || px >= cols * wide || py >= rows * wide {
                out.push(wall_color);
                continue;
            }
            let (i, j) = (px / wide, py / wide);
            let id = (j * cols + i) as usize;
            let (u, v) = ((px % wide) as f32 + 0.5, (py % wide) as f32 + 0.5);
            let s = wide as f32;
            // how far into the wall this pixel lies, on each side
            let mut inside = 0.0f32;
            let (sx, sy) = (if u < s * 0.5 { 2 } else { 0 }, if v < s * 0.5 { 3 } else { 1 });
            let (ex, ey) = (u.min(s - u), v.min(s - v));
            let (a, b) = (free(id, sx).is_none(), free(id, sy).is_none());
            if a {
                inside = inside.max(half - ex + 0.5);
            }
            if b {
                inside = inside.max(half - ey + 0.5);
            }
            if !a && !b {
                // the end of a wall that comes from another cell
                inside = inside.max((half - ex + 0.5).min(half - ey + 0.5));
            }
            let mut ground = if show == 2 { shades[id] } else { floor };
            if show == 1 && on_way[id] {
                let room = (s * 0.5 - half) * 0.4;
                let (cx, cy) = (u - s * 0.5, v - s * 0.5);
                let mut d = cx.hypot(cy);
                for k in 0..4 {
                    if free(id, k).is_some_and(|j| on_way[j]) {
                        let (along, across) = if k & 1 == 0 { (cx, cy) } else { (cy, cx) };
                        let along = if k < 2 { along } else { -along };
                        d = d.min(if along > 0.0 { across.abs() } else { cx.hypot(cy) });
                    }
                }
                ground = blend(floor, way, (room.max(0.5) - d + 0.5).clamp(0.0, 1.0));
            }
            out.push(blend(ground, wall_color, inside.clamp(0.0, 1.0)));
        }
    }
    Ok(to_bitmap(w, h, &out).into())
}
