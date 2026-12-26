//! Color Balance: shifts the colours of the dark, middle and bright parts separately.
use super::tools::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let shift: [[f32; 3]; 3] = std::array::from_fn(|k| std::array::from_fn(|i| c.float(k * 3 + i) * 0.01));
    let keep = c.item(9) == 0;
    // how much each brightness belongs to the dark, the middle and the bright parts
    let table: Vec<[f32; 3]> = (0..256)
        .map(|i| {
            let v = i as f32 / 255.0;
            let (dark, bright) = (1.0 - smooth(0.0, 0.62, v), smooth(0.38, 1.0, v));
            let middle = 1.0 - (2.0 * v - 1.0).powi(2);
            std::array::from_fn(|i| shift[0][i] * dark * 0.32 + shift[1][i] * middle * 0.32 + shift[2][i] * bright * 0.32)
        })
        .collect();
    let mut out = src.clone();
    for p in &mut out.px {
        let l = light(*p);
        let t = table[(l * 255.0 + 0.5) as usize];
        let mut v = [p.r as f32 / 255.0 + t[0], p.g as f32 / 255.0 + t[1], p.b as f32 / 255.0 + t[2]];
        if keep {
            let d = l - (v[0] * 0.299 + v[1] * 0.587 + v[2] * 0.114);
            v = v.map(|v| v + d);
        }
        (p.r, p.g, p.b) = (byte(v[0] * 255.0), byte(v[1] * 255.0), byte(v[2] * 255.0));
    }
    Ok(out.into())
}
