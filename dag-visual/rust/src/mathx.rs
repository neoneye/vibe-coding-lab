//! Small helpers shared by the blocks.
pub const PI: f32 = std::f32::consts::PI;

#[inline(always)]
pub fn clampf(v: f32, lo: f32, hi: f32) -> f32 {
    if v < lo { lo } else if v > hi { hi } else { v }
}
#[inline(always)]
pub fn clampi(v: i32, lo: i32, hi: i32) -> i32 {
    if v < lo { lo } else if v > hi { hi } else { v }
}
/// Map a value in the range a..b to c..d.
#[inline(always)]
pub fn remap(v: f32, a: f32, b: f32, c: f32, d: f32) -> f32 {
    c + (d - c) * (v - a) / (b - a)
}
#[inline(always)]
pub fn lerp(t: f32, a: f32, b: f32) -> f32 {
    a + (b - a) * t
}
#[inline(always)]
pub fn lerp_clamped(t: f32, a: f32, b: f32) -> f32 {
    if t <= 0.0 { a } else if t >= 1.0 { b } else { a + (b - a) * t }
}
/// Remainder that is never negative.
#[inline(always)]
pub fn modulo(v: i32, max: i32) -> i32 {
    if v >= 0 { v % max } else { (max - 1) - ((-v - 1) % max) }
}
/// Floating-point remainder; for a negative value it lies in 0 < r <= max.
#[inline(always)]
pub fn fmodulo(v: f32, max: f32) -> f32 {
    if v >= 0.0 { v.abs() % max } else { max - v.abs() % max }
}
pub fn deg2rad(d: f32) -> f32 {
    ((d * 2.0) as f64 * std::f64::consts::PI / 360.0) as f32
}
/// Counter-clockwise.
pub fn rotate_point(x: f32, y: f32, rad: f32) -> (f32, f32) {
    let (s, c) = (rad.sin(), rad.cos());
    (x * c - y * s, x * s + y * c)
}
pub fn bounding_box_of_rotated_box(w: f32, h: f32, rad: f32) -> (f32, f32) {
    let (x, y) = (w * 0.5, h * 0.5);
    let (x0, y0) = rotate_point(x, y, rad);
    let (x1, y1) = rotate_point(x, -y, rad);
    (x0.abs().max(x1.abs()) * 2.0, y0.abs().max(y1.abs()) * 2.0)
}
pub fn rgb_to_hsv(r: f32, g: f32, b: f32) -> [f32; 3] {
    let mn = r.min(g).min(b);
    let mx = r.max(g).max(b);
    let d = mx - mn;
    if d == 0.0 {
        return [0.0, 0.0, mx];
    }
    let f = |c: f32| ((((mx - c) as f64 / 6.0) + (d as f64 / 2.0)) / d as f64) as f32;
    let (rd, gd, bd) = (f(r), f(g), f(b));
    let mut h = if r == mx {
        bd - gd
    } else if g == mx {
        (1.0 / 3.0 + rd as f64 - bd as f64) as f32
    } else {
        (2.0 / 3.0 + gd as f64 - rd as f64) as f32
    };
    if h < 0.0 {
        h += 1.0;
    }
    if h > 1.0 {
        h -= 1.0;
    }
    [h, d / mx, mx]
}
pub fn hsv_to_rgb(h: f32, s: f32, v: f32) -> [f32; 3] {
    let vh = h * 6.0;
    let i = vh.floor() as i32;
    let f = vh - i as f32;
    let a = v * (1.0 - s);
    let b = v * (1.0 - s * f);
    let c = v * (1.0 - s * (1.0 - f));
    match i {
        0 => [v, c, a],
        1 => [b, v, a],
        2 => [a, v, c],
        3 => [a, b, v],
        4 => [c, a, v],
        _ => [v, a, b],
    }
}
