//! Sharp: boosts the difference between each pixel and its neighbours, then applies contrast and brightness.
use crate::buffer::*;
use crate::ctx::*;

/// Weights of the centre, the four direct neighbours and the four diagonal ones.
pub(super) fn filter_weights(mode: usize) -> [i16; 3] {
    match mode {
        1 => [8, -1, -1],
        2 => [4, -2, 1],
        3 => [12, -2, -1],
        _ => [4, -1, 0],
    }
}

/// Writes a row into `line` as bytes, with `reach` extra pixels on both sides.
pub(super) fn extend_row(line: &mut [u8], row: &[Pixel], reach: usize, tile: bool) {
    let w = row.len() as isize;
    for (i, d) in line.chunks_exact_mut(4).enumerate() {
        let x = i as isize - reach as isize;
        let x = if tile { x.rem_euclid(w) } else { x.clamp(0, w - 1) };
        let p = row[x as usize];
        d.copy_from_slice(&[p.r, p.g, p.b, p.a]);
    }
}

/// The filter response for every byte, from three rows extended by `reach` pixels.
pub(super) fn convolve_row(sums: &mut [i16], above: &[u8], here: &[u8], below: &[u8], reach: usize, k: [i16; 3]) {
    let n = sums.len();
    let step = reach * 4;
    let [wc, wd, wx] = k;
    let (al, am, ar) = (&above[..n], &above[step..step + n], &above[2 * step..2 * step + n]);
    let (hl, hm, hr) = (&here[..n], &here[step..step + n], &here[2 * step..2 * step + n]);
    let (bl, bm, br) = (&below[..n], &below[step..step + n], &below[2 * step..2 * step + n]);
    for i in 0..n {
        let cross = am[i] as i16 + hl[i] as i16 + hr[i] as i16 + bm[i] as i16;
        let corner = al[i] as i16 + ar[i] as i16 + bl[i] as i16 + br[i] as i16;
        sums[i] = wc * hm[i] as i16 + wd * cross + wx * corner;
    }
}

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let weights = filter_weights(c.item(0));
    let mut scale = -2.0 + (2.0 - -2.0) * (c.float(1) - -200.0) / (200.0 - -200.0);
    let tile = c.item(2) == 0;
    let contrast = 0.0 + (2.0 - 0.0) * (c.float(3) - -100.0) / (100.0 - -100.0);
    let brightness = -255.0 + (255.0 - -255.0) * (c.float(4) - -100.0) / (100.0 - -100.0);
    let reach = c.int(5).clamp(0, 8) as usize + 1;

    if src.w < 3 || src.h < 3 {
        return Ok(src.clone().into());
    }
    // Squared, keeping the sign, for finer control near zero.
    scale *= scale.abs();

    let (w, h) = (src.w as usize, src.h as usize);
    let mut dest = Bitmap::new(src.w, src.h);
    let len = (w + 2 * reach) * 4;
    let mut lines = vec![0u8; len * 3];
    let mut sums = vec![0i16; w * 4];
    let mut out = vec![0u8; w * 4];
    for y in 0..h {
        let pick = |d: isize| {
            let v = y as isize + d;
            let v = if tile { v.rem_euclid(h as isize) } else { v.clamp(0, h as isize - 1) };
            src.row(v as i32)
        };
        let (above, rest) = lines.split_at_mut(len);
        let (here, below) = rest.split_at_mut(len);
        extend_row(above, pick(-(reach as isize)), reach, tile);
        extend_row(here, pick(0), reach, tile);
        extend_row(below, pick(reach as isize), reach, tile);
        convolve_row(&mut sums, above, here, below, reach, weights);
        let centre = &here[reach * 4..reach * 4 + w * 4];
        for ((o, &s), &p) in out.iter_mut().zip(&sums).zip(centre) {
            let v = p as f32 + s as f32 * scale;
            let v = (v - 127.0) * contrast + 127.0 + brightness;
            *o = v.max(0.0).min(255.0) as i32 as u8;
        }
        for (d, v) in dest.px[y * w..(y + 1) * w].iter_mut().zip(out.chunks_exact(4)) {
            *d = Pixel { r: v[0], g: v[1], b: v[2], a: v[3] };
        }
    }
    Ok(dest.into())
}
