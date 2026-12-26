//! Blendmap: the first input chooses, per channel and pixel, how to blend between the other inputs.
//! The two colours set which part of that chain black and white of the map reach.
use super::gfx_bias::color_tools::same_size;
use crate::buffer::*;
use crate::ctx::*;
use crate::mathx::lerp_clamped;

pub fn eval(c: &Ctx) -> Out {
    let inputs = c.bitmaps(3, 6)?;
    same_size(c, &inputs)?;
    let map = inputs[0];
    let layers = &inputs[1..];
    let n = layers.len();
    let (p, q) = (c.pixel(0), c.pixel(1));
    let scalar = 1.0 / (255.0 / (n - 1) as f32);
    let len = map.px.len();
    // The last layer is repeated, so "the layer after" always exists.
    let layers: [&[Pixel]; 8] = std::array::from_fn(|i| &layers[i.min(n - 1)].px[..len]);

    // For each channel and map value: the first of the two layers to blend, and how far.
    let ends = [(p.r, q.r), (p.g, q.g), (p.b, q.b), (p.a, q.a)];
    let picks: [[(u32, f32); 256]; 4] = ends.map(|(from, to)| {
        std::array::from_fn(|i| {
            let mix = lerp_clamped(i as f32 / 255.0, from as f32, to as f32) * scalar;
            let first = (mix.floor() as usize).min(n - 1);
            (first as u32, mix - first as f32)
        })
    });

    const CHUNK: usize = 256;
    let mut out = Bitmap::new(map.w, map.h);
    let (mut low, mut high, mut amount) = ([0u32; CHUNK], [0u32; CHUNK], [0.0f32; CHUNK]);
    for (chunk, (dest, from)) in out.px.chunks_mut(CHUNK).zip(map.px.chunks(CHUNK)).enumerate() {
        let mut words = [0u32; CHUNK];
        for (channel, pick) in picks.iter().enumerate() {
            let shift = 8 * channel as u32;
            for (i, m) in from.iter().enumerate() {
                let (first, t) = pick[(m.value() >> shift) as u8 as usize];
                let first = first as usize & 7;
                let at = chunk * CHUNK + i;
                low[i] = (layers[first][at].value() >> shift) & 255;
                high[i] = (layers[(first + 1) & 7][at].value() >> shift) & 255;
                amount[i] = t;
            }
            for i in 0..CHUNK {
                let a = low[i] as i32 as f32 / 255.0;
                let b = high[i] as i32 as f32 / 255.0;
                let v = a + (b - a) * amount[i];
                words[i] |= (((v * 255.0) as i32 as u32) & 255) << shift;
            }
        }
        for (d, v) in dest.iter_mut().zip(&words) {
            *d = Pixel::from_value(*v);
        }
    }
    Ok(out.into())
}
