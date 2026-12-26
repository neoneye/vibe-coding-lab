//! Daltonize: finds what a colour-blind viewer loses in a picture and moves it to colours that they can tell apart.
use super::gfx_bias::color_tools::map_colors;
use super::tools::*;
use crate::buffer::*;
use crate::ctx::*;

type M3 = [[f32; 3]; 3];
fn mul(m: &M3, v: [f32; 3]) -> [f32; 3] {
    std::array::from_fn(|i| m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2])
}
const TO_CONES: M3 = [[17.8824, 43.5161, 4.11935], [3.45565, 27.1554, 3.86714], [0.0299566, 0.184309, 1.46709]];
const FROM_CONES: M3 = [[0.080944447, -0.13050441, 0.11672109], [-0.010248534, 0.054019327, -0.11361471], [-0.00036529694, -0.0041216147, 0.69351140]];

pub fn eval(c: &Ctx) -> Out {
    let src = c.bitmap()?;
    let kind = c.item(0);
    let amount = c.float(1) * 0.01;
    let show = c.item(2);
    let seen = |v: [f32; 3]| {
        let [l, m, s] = mul(&TO_CONES, v);
        mul(
            &FROM_CONES,
            match kind {
                0 => [2.02344 * m - 2.52581 * s, m, s],
                1 => [l, 0.494207 * l + 1.24827 * s, s],
                _ => [l, m, -0.395913 * l + 0.801109 * m],
            },
        )
    };
    Ok(map_colors(src, |p| {
        let v = [p.r as f32, p.g as f32, p.b as f32];
        let see = seen(v);
        let lost: [f32; 3] = std::array::from_fn(|i| v[i] - see[i]);
        // Red and green go to the other two channels; a lost blue goes to red and green.
        let add = if kind == 2 { [lost[2] * 0.7, lost[2] * 0.7, 0.0] } else { [0.0, lost[0] * 0.7 + lost[1], lost[0] * 0.7 + lost[2]] };
        let fixed: [f32; 3] = std::array::from_fn(|i| (v[i] + add[i] * amount).clamp(0.0, 255.0));
        let q = match show {
            0 => fixed,
            1 => seen(fixed),
            _ => see,
        };
        let q = q.map(|v| byte(v.clamp(0.0, 255.0)));
        Pixel { r: q[0], g: q[1], b: q[2], a: p.a }
    })
    .into())
}
