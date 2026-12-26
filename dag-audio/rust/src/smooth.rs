/// One-pole parameter smoother. The first `set_target` after `new`/`init` snaps to the
/// value (a node starts AT its params), later ones glide.
pub struct Smoothed {
    cur: f32,
    target: f32,
    coef: f32,
    fresh: bool,
}

impl Smoothed {
    pub fn new(sr: f32, ms: f32) -> Smoothed {
        let coef = 1.0 - (-1.0 / (ms * 0.001 * sr)).exp();
        Smoothed { cur: 0.0, target: 0.0, coef, fresh: true }
    }
    /// Set a default; the next `set_target` still snaps.
    pub fn init(mut self, v: f32) -> Smoothed {
        self.cur = v;
        self.target = v;
        self.fresh = true;
        self
    }
    pub fn set_target(&mut self, v: f32) {
        self.target = v;
        if self.fresh {
            self.cur = v;
            self.fresh = false;
        }
    }
    /// The current (smoothed) value.
    pub fn value(&self) -> f32 {
        self.cur
    }
    #[inline]
    pub fn next(&mut self) -> f32 {
        let d = self.target - self.cur;
        // land exactly on the target: the tail of a glide to 0 would stay subnormal
        self.cur = if d.abs() < crate::node::FLUSH_BELOW { self.target } else { self.cur + d * self.coef };
        self.cur
    }
}
