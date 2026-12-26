//! Fire: the old demo effect. Heat moves up one row at a time, mixes with its neighbours and cools unevenly.
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

pub fn eval(c: &Ctx) -> Out {
    let fuel = if c.inputs.is_empty() { None } else { Some(visible(c.bitmap()?)) };
    let (w, h) = fuel.as_ref().map_or_else(|| size(c), |b| (b.w, b.h));
    let steps = c.int(2).clamp(0, 1000);
    let heat = c.float(3) * 0.01;
    let cell = c.int(7).clamp(1, 32);
    let seed = c.int(10);
    let (gw, gh) = ((w + cell - 1) / cell, (h + cell - 1) / cell);
    let (gwu, ghu) = (gw as usize, gh as usize);
    let cooling = c.float(4) * 0.05 / (gh.min(gw * 2) as f32);
    let wind = c.float(5) * 0.01;
    let bump = gw.min(gh) as f32 * (0.015 + c.float(6) * 0.0016);

    // What burns: the bright parts of the input, or the ground.
    let mut source = vec![0.0f32; gwu * ghu];
    if let Some(b) = &fuel {
        for (i, s) in source.iter_mut().enumerate() {
            let (x0, y0) = ((i as i32 % gw) * cell, (i as i32 / gw) * cell);
            let (x1, y1) = ((x0 + cell).min(w), (y0 + cell).min(h));
            let mut sum = 0.0;
            for y in y0..y1 {
                sum += b.row(y)[x0 as usize..x1 as usize].iter().map(|p| light(*p) * p.a as f32).sum::<f32>();
            }
            *s = sum / 255.0 / ((x1 - x0) * (y1 - y0)) as f32 * heat;
        }
    } else {
        source[(ghu - 1) * gwu..].fill(heat);
    }

    // The uneven cooling drifts upwards with the flames; that is what makes tongues of them.
    let rows = gh + steps + 1;
    let mut cool = vec![0.0f32; gwu * rows as usize];
    for y in 0..rows {
        for x in 0..gw {
            let (fx, fy) = (x as f32 / bump, y as f32 / (bump * 1.7));
            let n = noise(seed, fx, fy) * 0.65 + noise(seed + 1, fx * 2.3, fy * 2.3) * 0.35;
            cool[y as usize * gwu + x as usize] = n * n * n * 5.0 * cooling;
        }
    }

    let mut t = vec![0.0f32; gwu * (ghu + 2)];
    let (shift, part) = (wind.floor() as i32, wind - wind.floor());
    let columns: Vec<[usize; 4]> = (0..gw).map(|x| std::array::from_fn(|k| (x - shift - 2 + k as i32).rem_euclid(gw) as usize)).collect();
    for step in 0..steps {
        for y in 0..ghu {
            let (above, below) = t.split_at_mut((y + 1) * gwu);
            let row = &mut above[y * gwu..];
            let (one, two) = below.split_at(gwu);
            let chill = &cool[(y + step as usize) * gwu..][..gwu];
            let fuel = &source[y * gwu..][..gwu];
            for x in 0..gwu {
                let i = columns[x];
                let (a, b) = (one[i[0]] + one[i[1]] + one[i[2]] + two[i[1]], one[i[1]] + one[i[2]] + one[i[3]] + two[i[2]]);
                let v = (b + (a - b) * part) * 0.25 - chill[x];
                let flicker = 0.7 + 0.3 * unit(hash(seed, x as i32, y as i32 * 4099 + step));
                row[x] = v.max(fuel[x] * flicker);
            }
        }
        // Heat keeps coming from below the picture when the ground burns.
        if fuel.is_none() {
            for x in 0..gwu * 2 {
                t[ghu * gwu + x] = heat * (0.5 + 0.5 * unit(hash(seed, x as i32, step)));
            }
        }
    }

    let tone = c.item(8);
    let clear = c.item(9) == 1;
    let ramp: Vec<Pixel> = (0..1024)
        .map(|i| {
            let v = i as f32 / 1023.0 * 3.0;
            let (hot, warm, core) = (v.min(1.0), (v - 0.75).clamp(0.0, 1.4) / 1.4, (v - 2.0).clamp(0.0, 1.0));
            let rgb = match tone {
                0 => [hot, warm, core],
                1 => [core, warm, hot],
                2 => [core, hot, warm * 0.7],
                3 => [hot, core, warm],
                _ => [v / 3.0; 3],
            };
            let most = rgb[0].max(rgb[1]).max(rgb[2]);
            let k = if clear && most > 0.0 { 255.0 / most } else { 255.0 };
            Pixel { r: byte(rgb[0] * k), g: byte(rgb[1] * k), b: byte(rgb[2] * k), a: if clear { byte(most * 255.0) } else { 255 } }
        })
        .collect();
    let field: Vec<[f32; 1]> = t[..gwu * ghu].iter().map(|v| [*v]).collect();
    let mut out = Bitmap::new(w, h);
    let k = 1.0 / cell as f32;
    for y in 0..h {
        let fy = (y as f32 + 0.5) * k - 0.5;
        for (x, p) in out.row_mut(y).iter_mut().enumerate() {
            let v = sample(&field, gw, gh, (x as f32 + 0.5) * k - 0.5, fy)[0];
            *p = ramp[((v * 1023.0) as usize).min(1023)];
        }
    }
    Ok(out.into())
}
