/// Envelope inside the one-node voices (Chord Saw, FM Voice): the Envelope node's shape, a linear
/// attack from the current level, then exponential decay and release that cover 99 % in their time.
/// `next` also slews the velocity over 2 ms, so a new note over a ringing one does not click.
pub struct Adsr {
    sr: f32,
    attack: f32,
    decay: f32,
    sustain: f32,
    release: f32,
    dc: f32,
    rc: f32,
    level: f32,
    rising: bool,
    gate: bool,
    vel: f32,
}

fn coef(t: f32, sr: f32) -> f32 {
    1.0 - (0.01f32.ln() / (t.max(0.001) * sr)).exp()
}

impl Adsr {
    pub fn new(sr: f32, attack: f32, decay: f32, sustain: f32, release: f32) -> Adsr {
        let (dc, rc) = (coef(decay, sr), coef(release, sr));
        Adsr { sr, attack, decay, sustain, release, dc, rc, level: 0.0, rising: false, gate: false, vel: 1.0 }
    }
    /// 0 attack, 1 decay, 2 sustain, 3 release (seconds, sustain 0..1).
    pub fn set(&mut self, index: usize, v: f32) {
        match index {
            0 => self.attack = v.clamp(0.001, 5.0),
            1 => {
                self.decay = v.clamp(0.001, 5.0);
                self.dc = coef(self.decay, self.sr);
            }
            2 => self.sustain = v.clamp(0.0, 1.0),
            _ => {
                self.release = v.clamp(0.001, 10.0);
                self.rc = coef(self.release, self.sr);
            }
        }
    }
    /// Feeds one sample of gate and velocity; true on the sample a note starts.
    #[inline]
    pub fn trigger(&mut self, gate: f32, vel: f32) -> bool {
        let g = gate >= 0.5;
        let start = g && !self.gate;
        if start {
            self.rising = true;
            if self.level < 1e-4 {
                self.vel = vel;
            }
        } else if !g {
            self.rising = false;
        }
        self.gate = g;
        let step = 1.0 / (0.002 * self.sr);
        self.vel += (vel - self.vel).clamp(-step, step);
        if self.rising {
            self.level += 1.0 / (self.attack * self.sr).max(1.0);
            if self.level >= 1.0 {
                self.level = 1.0;
                self.rising = false;
            }
        } else if g {
            self.level += (self.sustain - self.level) * self.dc;
        } else {
            self.level -= self.level * self.rc;
            if self.level < 1e-5 {
                self.level = 0.0;
            }
        }
        start
    }
    /// The level without velocity.
    pub fn level(&self) -> f32 {
        self.level
    }
    /// What the voice is multiplied by.
    pub fn gain(&self) -> f32 {
        self.level * self.vel
    }
    pub fn idle(&self) -> bool {
        self.level == 0.0 && !self.gate
    }
}
