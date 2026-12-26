//! Quilt: a "nine block" patchwork of small polygons in a 3x3 grid, chosen by one number.
use super::path_edit::common::*;
use super::path_transform::zoom_factor;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::*;

/// The sixteen basic patches, each made of up to three polygons; corners lie on a grid of -2..2.
const PATCHES: [&[&[(i8, i8)]]; 16] = [
    &[],
    &[&[(0, -2), (2, -2), (2, 0)]],
    &[&[(0, -2), (2, 0), (0, 0)]],
    &[&[(0, 0), (2, 2), (-2, 2)]],
    &[&[(-2, 0), (2, 0), (0, 2)]],
    &[&[(0, -2), (2, -2), (2, 0), (0, 0)]],
    &[&[(-1, -1), (1, -1), (1, 1), (-1, 1)]],
    &[&[(-2, -2), (0, -2), (0, 0)], &[(0, 0), (2, 0), (2, 2)]],
    &[&[(-2, 0), (2, -2), (0, 2)]],
    &[&[(0, -2), (1, 0), (-1, 0)], &[(-2, 2), (-1, 0), (0, 2)], &[(0, 2), (1, 0), (2, 2)]],
    &[&[(2, -2), (0, 2), (-2, 2), (-2, 0)]],
    &[&[(0, -2), (2, -2), (2, 2), (0, 2)]],
    &[&[(0, -2), (2, 0), (0, 2), (-2, 0)]],
    &[&[(0, -2), (2, 2), (-2, 2)]],
    &[&[(-2, -2), (2, -2), (2, 2)]],
    &[&[(-2, -2), (2, -2), (2, 2), (-2, 2)]],
];

fn add_patch(path: &mut Path, patch: usize, degrees: f32, (px, py): (f32, f32), tag: &str, scale: f32) {
    let (sin, cos) = deg2rad(degrees).sin_cos();
    for polygon in PATCHES[patch] {
        let mut g = new_group(tag);
        for (i, &(x, y)) in polygon.iter().enumerate() {
            let x = x as f32 / 4.0 * scale;
            let y = -(y as f32) / 4.0 * scale;
            let (x, y) = ((x * cos - y * sin + px) / 3.0, (x * sin + y * cos + py) / 3.0);
            g.segments.push(if i == 0 { move_to(x, y, "outer") } else { line_to(x, y, "outer") });
        }
        g.segments.push(Segment::Close);
        path.groups.push(g);
    }
}

pub fn eval(c: &Ctx) -> Out {
    let index = c.int(0);
    let bits = |shift: i32, mask: i32| (index >> shift) & mask;
    let (corner, corner_turn) = (bits(0, 15) as usize, bits(4, 3));
    let (edge, edge_turn) = (bits(6, 15) as usize, bits(10, 3));

    let mut path = Path::default();
    let center = [0, 6, 12, 15][bits(12, 3) as usize];
    add_patch(&mut path, center, c.float(1), (0.0, 0.0), "tag1", zoom_factor(c.float(4)));

    let pos = zoom_factor(c.float(7));
    let turn = c.float(2) + (corner_turn * 90) as f32;
    let scale = zoom_factor(c.float(5));
    for (k, at) in [(-pos, -pos), (pos, -pos), (pos, pos), (-pos, pos)].into_iter().enumerate() {
        add_patch(&mut path, corner, turn + (k * 90) as f32, at, "tag2", scale);
    }

    let pos = zoom_factor(c.float(8));
    let turn = c.float(3) + (edge_turn * 90) as f32;
    let scale = zoom_factor(c.float(6));
    for (k, at) in [(-pos, 0.0), (0.0, -pos), (pos, 0.0), (0.0, pos)].into_iter().enumerate() {
        add_patch(&mut path, edge, turn + (k * 90) as f32, at, "tag3", scale);
    }
    Ok(path.into())
}
