pub const CEILING: f32 = 0.8913;

/// Peak limiter: instant attack, ~50 ms release, followed by a hard clip at +-1.
pub struct Limiter {
    gain: f32,
    rel: f32,
}

impl Limiter {
    pub fn new(sr: f32) -> Limiter {
        Limiter { gain: 1.0, rel: 1.0 - (-1.0 / (0.05 * sr)).exp() }
    }
    /// Both sides get the same gain, so a peak on one does not move the picture.
    pub fn process(&mut self, left: &mut [f32], right: &mut [f32]) {
        for (l, r) in left.iter_mut().zip(right.iter_mut()) {
            let a = l.abs().max(r.abs());
            self.gain += (1.0 - self.gain) * self.rel;
            if a * self.gain > CEILING {
                self.gain = CEILING / a;
            }
            *l = (*l * self.gain).clamp(-1.0, 1.0);
            *r = (*r * self.gain).clamp(-1.0, 1.0);
        }
    }
}
