//! Outline: Canny edge detection (blur, gradient, thinning of the ridges, then tracing with two thresholds).
//! Any of the intermediate steps can be shown instead of the result.
use super::gfx_blur3::gaussian_kernel;
use crate::buffer::*;
use crate::ctx::*;

/// Greyscale values convolved with a 5x5 Gaussian and truncated; the two pixel wide border is zero.
fn smooth(grey: &[f32], w: usize, h: usize, sigma: f32) -> Vec<i32> {
    let (kernel, sum) = gaussian_kernel(5, sigma);
    let divisor = if sum > 0.001 { 1.0 / sum } else { 1.0 };
    let mut out = vec![0i32; w * h];
    let n = w - 4;
    let mut acc = vec![0.0f32; n];
    for y in 2..h - 2 {
        acc.fill(0.0);
        for (j, weights) in kernel.chunks_exact(5).enumerate() {
            let row = &grey[(y + j - 2) * w..][..w];
            for (i, &k) in weights.iter().enumerate() {
                for (a, &v) in acc.iter_mut().zip(&row[i..i + n]) {
                    *a += v * k;
                }
            }
        }
        for (o, a) in out[y * w + 2..y * w + w - 2].iter_mut().zip(&acc) {
            *o = (*a * divisor) as i32;
        }
    }
    out
}

/// The gradient direction as 1, 2, 3, 4 for about 0, 45, 90 and 135 degrees; 0 when there is hardly a gradient.
#[inline(always)]
fn direction(dx: i32, dy: i32) -> u8 {
    if dx * dx + dy * dy < 26 {
        return 0;
    }
    // Fold into the upper half plane.
    let (dx, dy) = if dy < 0 || (dy == 0 && dx < 0) { (-dx, -dy) } else { (dx, dy) };
    if dy == 0 {
        return 1;
    }
    const T: f64 = 0.414_213_562_373_095_03; // tan(22.5 degrees)
    let (x, y) = (dx as f64, dy as f64);
    if x > 0.0 {
        if y < x * T {
            1
        } else if y * T < x {
            2
        } else {
            3
        }
    } else if -x < y * T {
        3
    } else if y > -x * T {
        4
    } else {
        1
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let show = c.item(0);
    let sigma = c.float(1);
    let high = c.float(2);
    let low = c.float(3);
    let (w, h) = (src.w as usize, src.h as usize);
    let mut dest = Bitmap::new(src.w, src.h);
    if w < 5 || h < 5 {
        return Ok(dest.into());
    }
    let grey: Vec<f32> = src.px.iter().map(|p| ((p.r as i32 + p.g as i32 + p.b as i32) / 3) as f32).collect();
    let smoothed = smooth(&grey, w, h, sigma);
    let paint = |dest: &mut Bitmap, f: &dyn Fn(usize) -> i32| {
        for (i, d) in dest.px.iter_mut().enumerate() {
            let v = f(i).clamp(0, 255);
            *d = Pixel::new(v, v, v, v);
        }
    };
    if show == 1 {
        paint(&mut dest, &|i| smoothed[i]);
        return Ok(dest.into());
    }

    let mut dx = vec![0i32; w * h];
    let mut dy = vec![0i32; w * h];
    for y in 1..h - 1 {
        let (a, b, cc) = (&smoothed[(y - 1) * w..][..w], &smoothed[y * w..][..w], &smoothed[(y + 1) * w..][..w]);
        let cells = dx[y * w + 1..y * w + w - 1].iter_mut().zip(&mut dy[y * w + 1..y * w + w - 1]);
        for (((gx, gy), (a, b)), cc) in cells.zip(a.windows(3).zip(b.windows(3))).zip(cc.windows(3)) {
            *gx = (a[2] - a[0]) + 2 * (b[2] - b[0]) + (cc[2] - cc[0]);
            *gy = (cc[0] + 2 * cc[1] + cc[2]) - (a[0] + 2 * a[1] + a[2]);
        }
    }
    if show == 2 {
        paint(&mut dest, &|i| dx[i] + 128);
        return Ok(dest.into());
    }
    if show == 3 {
        paint(&mut dest, &|i| dy[i] + 128);
        return Ok(dest.into());
    }

    let gradient: Vec<f32> = dx.iter().zip(&dy).map(|(&x, &y)| ((x * x + y * y) as f32).sqrt()).collect();
    if show == 4 {
        paint(&mut dest, &|i| gradient[i] as i32 + 120);
        return Ok(dest.into());
    }

    let mut dir = vec![0u8; w * h];
    for y in 1..h - 1 {
        for i in y * w + 1..y * w + w - 1 {
            dir[i] = direction(dx[i], dy[i]);
        }
    }
    if show == 5 {
        for (d, &v) in dest.px.iter_mut().zip(&dir) {
            let g = v as i32 * 51;
            *d = if v == 0 { Pixel::new(255, 0, 0, 0) } else { Pixel::new(g, g, g, g) };
        }
        return Ok(dest.into());
    }

    // Keep only pixels that are at least as strong as both neighbours across the edge.
    let mut ridge = vec![false; w * h];
    for y in 1..h - 1 {
        for i in y * w + 1..y * w + w - 1 {
            let step = match dir[i] {
                0 => continue,
                1 => 1,
                2 => w + 1,
                3 => w,
                _ => w - 1,
            };
            let centre = gradient[i] as i32;
            ridge[i] = centre >= gradient[i + step] as i32 && centre >= gradient[i - step] as i32;
        }
    }
    if show == 6 {
        paint(&mut dest, &|i| if ridge[i] { 255 } else { 0 });
        return Ok(dest.into());
    }

    // Start at strong ridge pixels and follow connected ridge pixels that are not too weak.
    let mut edge = vec![false; w * h];
    let mut stack: Vec<(usize, usize)> = Vec::new();
    for y in 1..h - 1 {
        for x in 1..w - 1 {
            let i = y * w + x;
            if !ridge[i] || gradient[i] < high {
                continue;
            }
            edge[i] = true;
            stack.push((x, y));
            while let Some((sx, sy)) = stack.pop() {
                for py in sy - 1..=sy + 1 {
                    for px in sx - 1..=sx + 1 {
                        if px == 0 || py == 0 || px >= w - 1 || py >= h - 1 {
                            continue;
                        }
                        let n = py * w + px;
                        if edge[n] || !ridge[n] || gradient[n] < low {
                            continue;
                        }
                        edge[n] = true;
                        stack.push((px, py));
                    }
                }
            }
        }
    }
    paint(&mut dest, &|i| if edge[i] { 255 } else { 0 });
    Ok(dest.into())
}
