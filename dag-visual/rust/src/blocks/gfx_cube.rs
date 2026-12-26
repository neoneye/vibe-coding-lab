//! Cube: a textured box seen in perspective, with its reflection on a glossy floor.
//! The inputs are the front/back, left/right and top/bottom faces; missing ones reuse the first.
use crate::blocks::gfx_transform::output_size;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::{deg2rad, remap};

/// Six faces with four corners each: top, bottom, right, left, front, back.
struct Cube {
    xs: [f32; 24],
    ys: [f32; 24],
    zs: [f32; 24],
}

impl Cube {
    fn new(x: f32, y: f32, z: f32) -> Cube {
        #[rustfmt::skip]
        const CORNERS: [u8; 72] = [
            0, 1, 0,   1, 1, 0,   1, 1, 1,   0, 1, 1,
            0, 0, 1,   1, 0, 1,   1, 0, 0,   0, 0, 0,
            1, 1, 1,   1, 1, 0,   1, 0, 0,   1, 0, 1,
            0, 1, 0,   0, 1, 1,   0, 0, 1,   0, 0, 0,
            0, 1, 1,   1, 1, 1,   1, 0, 1,   0, 0, 1,
            1, 1, 0,   0, 1, 0,   0, 0, 0,   1, 0, 0,
        ];
        let pick = |i: usize, v: f32| if CORNERS[i] != 0 { v } else { -v };
        Cube {
            xs: std::array::from_fn(|i| pick(i * 3, x)),
            ys: std::array::from_fn(|i| pick(i * 3 + 1, y)),
            zs: std::array::from_fn(|i| pick(i * 3 + 2, z)),
        }
    }

    fn translate(&mut self, x: f32, y: f32, z: f32) {
        self.xs.iter_mut().for_each(|v| *v += x);
        self.ys.iter_mut().for_each(|v| *v += y);
        self.zs.iter_mut().for_each(|v| *v += z);
    }

    fn scale_depth(&mut self, z: f32) {
        self.zs.iter_mut().for_each(|v| *v *= z);
    }

    /// Pushes the faces into each other a little, to hide the soft edges between them.
    fn overlap(&mut self, by: f32) {
        for i in 0..4 {
            self.ys[i] -= by;
            self.ys[4 + i] += by;
            self.xs[8 + i] -= by;
            self.xs[12 + i] += by;
            self.zs[16 + i] -= by;
            self.zs[20 + i] += by;
        }
    }

    /// Rotation about a unit axis, in degrees.
    fn rotate(&mut self, angle: f32, x: f32, y: f32, z: f32) {
        let rads = (angle as f64 * std::f64::consts::PI / 180.0) as f32;
        let c = rads.cos();
        let omc = 1.0 - c;
        let s = rads.sin();
        let m = [
            x * x * omc + c, x * y * omc - z * s, x * z * omc + y * s,
            y * x * omc + z * s, y * y * omc + c, y * z * omc - x * s,
            z * x * omc - y * s, z * y * omc + x * s, z * z * omc + c,
        ];
        for i in 0..24 {
            let (a, b, d) = (self.xs[i], self.ys[i], self.zs[i]);
            self.xs[i] = m[0] * a + m[1] * b + m[2] * d;
            self.ys[i] = m[3] * a + m[4] * b + m[5] * d;
            self.zs[i] = m[6] * a + m[7] * b + m[8] * d;
        }
    }
}

/// A vertex on screen, with its depth and texture position.
#[derive(Clone, Copy)]
struct Vertex {
    x: f32,
    y: f32,
    z: f32,
    u: f32,
    v: f32,
}

/// An edge of a face as a*x + b*y + c, and its length. Used to soften the outline.
#[derive(Clone, Copy)]
struct Edge {
    a: f32,
    b: f32,
    c: f32,
    len: f32,
}

impl Edge {
    fn new(x0: f32, y0: f32, x1: f32, y1: f32) -> Edge {
        let a = y0 - y1;
        let b = x1 - x0;
        let c = -a * x0 - b * y0;
        let d = a * a + b * b;
        // a very short edge counts as distance zero everywhere
        if d < 0.01 {
            Edge { a: 0.0, b: 0.0, c: 0.0, len: 1.0 }
        } else {
            Edge { a, b, c, len: d.sqrt() }
        }
    }
}

/// Whether the face with these first three corners turns its back to the camera.
fn winding(p: &[Vertex; 3]) -> (f32, f32) {
    ((p[1].x - p[0].x) * (p[2].y - p[0].y), (p[2].x - p[0].x) * (p[1].y - p[0].y))
}

struct Rasterizer<'a> {
    tex: &'a Bitmap,
    out: &'a mut Bitmap,
    edges: [Edge; 4],
    /// Some for the reflection: brightness at the top and how it changes downwards.
    fade: Option<(f32, f32)>,
}

/// Changes of 1/z, u/z and v/z per pixel to the right.
#[derive(Clone, Copy)]
struct Gradient {
    iz: f32,
    uz: f32,
    vz: f32,
}

/// Where the left and right edges are on the current row.
struct Walk {
    xa: f32,
    xb: f32,
    iz: f32,
    uz: f32,
    vz: f32,
    dxa: f32,
    dxb: f32,
    diz: f32,
    duz: f32,
    dvz: f32,
}

impl Rasterizer<'_> {
    /// Perspective-correct texture mapping of one triangle.
    fn triangle(&mut self, t: [Vertex; 3]) {
        // far outside coordinates would take for ever
        if !t.iter().all(|p| p.x.abs() < 1.0e5 && p.y.abs() < 1.0e5) {
            return;
        }
        // x, y, 1/z, u/z, v/z, sorted from top to bottom
        let mut p = t.map(|p| {
            let iz = 1.0 / p.z;
            [p.x + 0.0, p.y + 0.0, iz, p.u * iz, p.v * iz]
        });
        if p[0][1] > p[1][1] {
            p.swap(0, 1);
        }
        if p[0][1] > p[2][1] {
            p.swap(0, 2);
        }
        if p[1][1] > p[2][1] {
            p.swap(1, 2);
        }
        let [[x1, y1, iz1, uz1, vz1], [x2, y2, iz2, uz2, vz2], [x3, y3, iz3, uz3, vz3]] = p;
        let (y1i, y2i, y3i) = (y1 as i32, y2 as i32, y3 as i32);
        // too thin to cover any pixels
        if (y1i == y2i && y1i == y3i) || (x1 as i32 == x2 as i32 && x1 as i32 == x3 as i32) {
            return;
        }
        let denom = (x3 - x1) * (y2 - y1) - (x2 - x1) * (y3 - y1);
        if denom == 0.0 {
            return;
        }
        let denom = 1.0 / denom;
        let across = |a1: f32, a2: f32, a3: f32| ((a3 - a1) * (y2 - y1) - (a2 - a1) * (y3 - y1)) * denom;
        let down = |a1: f32, a2: f32, a3: f32| ((a2 - a1) * (x3 - x1) - (a3 - a1) * (x2 - x1)) * denom;
        let g = Gradient { iz: across(iz1, iz2, iz3), uz: across(uz1, uz2, uz3), vz: across(vz1, vz2, vz3) };
        let (dizdy, duzdy, dvzdy) = (down(iz1, iz2, iz3), down(uz1, uz2, uz3), down(vz1, vz2, vz3));
        let dxdy1 = if y2 > y1 { (x2 - x1) / (y2 - y1) } else { 0.0 };
        let dxdy2 = if y3 > y1 { (x3 - x1) / (y3 - y1) } else { 0.0 };
        let dxdy3 = if y3 > y2 { (x3 - x2) / (y3 - y2) } else { 0.0 };
        // is the long edge on the right?
        let mut long_right = dxdy2 > dxdy1;
        if y1 == y2 {
            long_right = x1 > x2;
        }
        if y2 == y3 {
            long_right = x3 > x2;
        }
        let dy = 1.0 - (y1 - y1i as f32);
        let mut w = Walk { xa: 0.0, xb: 0.0, iz: 0.0, uz: 0.0, vz: 0.0, dxa: 0.0, dxb: 0.0, diz: 0.0, duz: 0.0, dvz: 0.0 };
        let left = |w: &mut Walk, slope: f32, dy: f32, x: f32, iz: f32, uz: f32, vz: f32| {
            w.dxa = slope;
            w.diz = slope * g.iz + dizdy;
            w.duz = slope * g.uz + duzdy;
            w.dvz = slope * g.vz + dvzdy;
            w.xa = x + dy * w.dxa;
            w.iz = iz + dy * w.diz;
            w.uz = uz + dy * w.duz;
            w.vz = vz + dy * w.dvz;
        };
        if !long_right {
            left(&mut w, dxdy2, dy, x1, iz1, uz1, vz1);
            if y1i < y2i {
                w.xb = x1 + dy * dxdy1;
                w.dxb = dxdy1;
                self.rows(&mut w, g, y1i, y2i);
            }
            if y2i < y3i {
                w.xb = x2 + (1.0 - (y2 - y2i as f32)) * dxdy3;
                w.dxb = dxdy3;
                self.rows(&mut w, g, y2i, y3i);
            }
        } else {
            w.dxb = dxdy2;
            w.xb = x1 + dy * w.dxb;
            if y1i < y2i {
                left(&mut w, dxdy1, dy, x1, iz1, uz1, vz1);
                self.rows(&mut w, g, y1i, y2i);
            }
            if y2i < y3i {
                let dy = 1.0 - (y2 - y2i as f32);
                left(&mut w, dxdy3, dy, x2, iz2, uz2, vz2);
                self.rows(&mut w, g, y2i, y3i);
            }
        }
    }

    fn rows(&mut self, w: &mut Walk, g: Gradient, from: i32, to: i32) {
        let (dw, dh) = (self.out.w, self.out.h);
        // rows below the picture are never drawn, nor is anything after them
        for y in from..to.min(dh) {
            if y >= 0 {
                let x1 = w.xa as i32;
                let x2 = (w.xb as i32).min(dw);
                let dx = 1.0 - (w.xa - x1 as f32);
                let mut iz = w.iz + dx * g.iz;
                let mut uz = w.uz + dx * g.uz;
                let mut vz = w.vz + dx * g.vz;
                // left of the picture only the stepping happens
                for _ in x1..x2.min(0) {
                    iz += g.iz;
                    uz += g.uz;
                    vz += g.vz;
                }
                let start = x1.max(0);
                if start < x2 {
                    let at = y as usize * dw as usize;
                    self.span(start, y, at + start as usize..at + x2 as usize, [iz, uz, vz], g);
                }
            }
            w.xa += w.dxa;
            w.xb += w.dxb;
            w.iz += w.diz;
            w.uz += w.duz;
            w.vz += w.dvz;
        }
    }

    fn span(&mut self, mut x: i32, y: i32, range: std::ops::Range<usize>, start: [f32; 3], g: Gradient) {
        let tex = self.tex;
        let (tw, th) = (tex.w, tex.h);
        let (umax, vmax) = (tw - 1, th - 1);
        let [mut iz, mut uz, mut vz] = start;
        let yf = y as f32;
        let by: [f32; 4] = std::array::from_fn(|i| self.edges[i].b * yf);
        let edges = self.edges;
        let fade = self.fade;
        for d in &mut self.out.px[range] {
            let z = 1.0 / iz;
            let u = uz * z;
            let v = vz * z;
            let u0 = u.floor() as i32;
            let v0 = v.floor() as i32;
            let (mu, mv) = (u - u0 as f32, v - v0 as f32);
            let ua = u0.clamp(0, umax) as usize;
            let ub = u0.wrapping_add(1).clamp(0, umax) as usize;
            let ra = v0.clamp(0, vmax) as usize * tw as usize;
            let rb = v0.wrapping_add(1).clamp(0, vmax) as usize * tw as usize;
            let quad = [tex.px[ra + ua], tex.px[ra + ub], tex.px[rb + ua], tex.px[rb + ub]];
            let mut c = crate::blocks::gfx_transform::sample::mix(quad, mu, mv);

            let xf = x as f32;
            let mut cover = 1.0f32;
            let mut blend = false;
            for (e, by) in edges.iter().zip(by) {
                let dist = (e.a * xf + by + e.c) / e.len;
                if dist < 2.0 {
                    cover *= if dist < 1.0 { 0.0 } else { dist - 1.0 };
                    blend = true;
                }
            }
            if let Some((top, slope)) = fade {
                let mut mul = top + v / th as f32 * slope;
                if mul < 0.0 {
                    mul = 0.0;
                }
                cover *= mul;
                blend = true;
            }
            if blend {
                let p = [d.r, d.g, d.b, d.a];
                for (c, p) in c.iter_mut().zip(p) {
                    *c *= cover;
                    *c += p as f32 * (1.0 - cover);
                    if *c > 254.0 {
                        *c = 254.5;
                    }
                }
            }
            *d = Pixel { r: c[0] as u8, g: c[1] as u8, b: c[2] as u8, a: c[3] as u8 };
            x += 1;
            iz += g.iz;
            uz += g.uz;
            vz += g.vz;
        }
    }
}

/// The four corners of one face on screen. The camera sits at the origin, looking down -z.
fn face(cube: &Cube, i: usize, half: (f32, f32), tex: &Bitmap) -> [Vertex; 4] {
    let (umax, vmax) = ((tex.w - 1) as f32, (tex.h - 1) as f32);
    let uv = [(umax, 0.0), (0.0, 0.0), (0.0, vmax), (umax, vmax)];
    std::array::from_fn(|k| {
        let j = i * 4 + k;
        let z = cube.zs[j];
        let c = if z < 0.0 { 1.0 / z } else { 0.0 };
        Vertex {
            x: (cube.xs[j] * c + 1.0) * half.0,
            y: (cube.ys[j] * c + 1.0) * half.1,
            z,
            u: uv[k].0,
            v: uv[k].1,
        }
    })
}

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(1, 3)?;
    let (w, h) = output_size(c);
    let rotate = remap(c.float(2), -180.0, 180.0, -1.0, 1.0);
    let tilt = remap(c.float(3), -120.0, 120.0, -0.666, 0.666);
    let perspective = remap(c.float(4), 0.0, 100.0, 0.0, 0.75);
    let width = remap(c.float(5), 0.0, 100.0, 0.0, 1.0);
    let height = remap(c.float(6), 0.0, 100.0, 0.0, 1.0);
    let depth = remap(c.float(7), 0.0, 100.0, 0.0, 1.0);
    let background = c.pixel(8);
    let offset = remap(c.float(9), 0.0, 200.0, -0.5, 2.0);
    let amount = remap(c.float(10), 0.0, 100.0, 0.0, 1.0);
    let falloff = remap(c.float(11), 0.0, 100.0, 0.0, 90.0);
    let refl_height = remap(c.float(12), 0.0, 200.0, 0.0, 2.0);
    let elevation = remap(c.float(13), 0.0, 100.0, 0.0, 1.0);
    let overlap = remap(c.float(14), 0.0, 100.0, 0.0, 0.03);

    let (mut ri, mut rs) = (0.0f32, 0.0f32);
    if falloff < 88.0 {
        ri = amount.clamp(0.0, 1.0);
        rs = deg2rad(falloff.clamp(0.0, 88.0)).tan();
        ri -= rs;
    }
    let half = (w as f32 / 2.0, h as f32 / 2.0);
    let lift = -elevation * half.1;

    let turn = |cube: &mut Cube| {
        cube.rotate(rotate * 180.0, 0.0, 1.0, 0.0);
        cube.rotate(tilt * 60.0, 1.0, 0.0, 0.0);
        cube.scale_depth(perspective);
        cube.translate(0.0, 0.0, -2.0);
    };
    let ch = height * refl_height;
    let mut mirror = Cube::new(width, -ch, depth);
    mirror.overlap(overlap);
    mirror.translate(0.0, -ch - height, 0.0);
    mirror.translate(0.0, overlap * 4.0, 0.0);
    mirror.translate(0.0, (-offset as f64 * ch as f64 * 0.5) as f32, 0.0);
    turn(&mut mirror);
    let mut solid = Cube::new(width, height, depth);
    solid.overlap(overlap);
    turn(&mut solid);

    // tilted so far that the underside shows: there is no reflection then
    let under = face(&solid, 1, half, inputs[0]);
    let (a, b) = winding(&[under[0], under[1], under[2]]);
    let show_mirror = a >= b;

    let textures = |i: usize| match i {
        0 | 1 => inputs.get(2).copied().unwrap_or(inputs[0]),
        2 | 3 => inputs.get(1).copied().unwrap_or(inputs[0]),
        _ => inputs[0],
    };
    let mut out = Bitmap::filled(w, h, background);
    // the reflection first (its four sides), then the cube on top
    for (cube, faces, is_mirror) in [(&mirror, 2..6, true), (&solid, 0..6, false)] {
        if is_mirror && !show_mirror {
            continue;
        }
        for i in faces {
            let tex = textures(i);
            let mut q = face(cube, i, half, tex);
            let (a, b) = winding(&[q[0], q[1], q[2]]);
            let hidden = if is_mirror { a < b } else { a >= b };
            if hidden {
                continue;
            }
            q.iter_mut().for_each(|p| p.y += lift);
            let edge = |from: Vertex, to: Vertex| Edge::new(from.x, from.y, to.x, to.y);
            let [p1, p2, p3, p4] = q;
            let edges = if is_mirror {
                [edge(p1, p2), edge(p2, p3), edge(p3, p4), edge(p4, p1)]
            } else {
                [edge(p2, p1), edge(p3, p2), edge(p4, p3), edge(p1, p4)]
            };
            let mut r = Rasterizer { tex, out: &mut out, edges, fade: is_mirror.then_some((ri, rs)) };
            r.triangle([p1, p2, p3]);
            r.triangle([p1, p4, p3]);
        }
    }
    Ok(out.into())
}
