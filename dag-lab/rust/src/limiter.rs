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
    pub fn process(&mut self, buf: &mut [f32]) {
        for s in buf.iter_mut() {
            let a = s.abs();
            self.gain += (1.0 - self.gain) * self.rel;
            if a * self.gain > CEILING {
                self.gain = CEILING / a;
            }
            *s = (*s * self.gain).clamp(-1.0, 1.0);
        }
    }
}
