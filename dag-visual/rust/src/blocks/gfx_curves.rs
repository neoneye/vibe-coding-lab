//! Curves: five handles that bend the brightness curve, with a smooth line between them.
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let channel = c.item(0);
    let y: Vec<f32> = (0..5).map(|i| (i as f32 * 0.25 + c.float(1 + i) * 0.005).clamp(0.0, 1.0)).collect();
    // slopes that never let the curve swing beyond its handles
    let d: Vec<f32> = y.windows(2).map(|q| (q[1] - q[0]) * 4.0).collect();
    let mut m = [d[0], 0.0, 0.0, 0.0, d[3]];
    for i in 1..4 {
        m[i] = if d[i - 1] * d[i] <= 0.0 { 0.0 } else { 2.0 * d[i - 1] * d[i] / (d[i - 1] + d[i]) };
    }
    let curve = |x: f32| {
        let i = ((x * 4.0) as usize).min(3);
        let t = x * 4.0 - i as f32;
        let (t2, t3) = (t * t, t * t * t);
        (y[i] * (2.0 * t3 - 3.0 * t2 + 1.0) + m[i] * 0.25 * (t3 - 2.0 * t2 + t) + y[i + 1] * (3.0 * t2 - 2.0 * t3) + m[i + 1] * 0.25 * (t3 - t2)).clamp(0.0, 1.0)
    };
    let table: Vec<u8> = (0..256).map(|i| (curve(i as f32 / 255.0) * 255.0 + 0.5) as u8).collect();
    let mut out = src.clone();
    for p in &mut out.px {
        let t = |v: u8| table[v as usize];
        *p = match channel {
            0 => Pixel { r: t(p.r), g: t(p.g), b: t(p.b), a: p.a },
            1 => {
                // the same change for all three keeps the hue
                let l = super::tools::light(*p);
                let k = if l > 0.0 { curve(l) / l } else { 0.0 };
                let add = if l > 0.0 { 0.0 } else { curve(0.0) * 255.0 };
                let v = [p.r, p.g, p.b].map(|v| v as f32 * k + add);
                let over = v[0].max(v[1]).max(v[2]);
                let gray = curve(l) * 255.0;
                let s = if over > 255.0 && over > gray { ((255.0 - gray) / (over - gray)).clamp(0.0, 1.0) } else { 1.0 };
                let [r, g, b] = v.map(|v| (gray + (v - gray) * s + 0.5).clamp(0.0, 255.0) as u8);
                Pixel { r, g, b, a: p.a }
            }
            2 => Pixel { r: t(p.r), ..*p },
            3 => Pixel { g: t(p.g), ..*p },
            4 => Pixel { b: t(p.b), ..*p },
            _ => Pixel { a: t(p.a), ..*p },
        };
    }
    Ok(out.into())
}
