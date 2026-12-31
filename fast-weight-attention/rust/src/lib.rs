//! Recurrent Falcon updates (Zhang et al., arXiv:2608.27763, §4).
//! The small, fixed feature maps and the character decoder are specific to this demo.
use std::cell::RefCell;
use std::collections::VecDeque;

const D: usize = 32;
const V: usize = 16;
const MAX_WINDOW: usize = 8;
const EPS: f64 = 1e-6;
type Key = [f64; D];
type Value = [f64; V];
type State = [Value; D];

fn dot<const N: usize>(a: &[f64; N], b: &[f64; N]) -> f64 {
    a.iter().zip(b).map(|(x, y)| x * y).sum()
}

// Stable sign codes indexed by actual Unicode scalars, independent of vocabulary order.
fn code<const N: usize>(mut seed: u64) -> [f64; N] {
    seed = seed.wrapping_add(0x9e3779b97f4a7c15);
    seed = (seed ^ (seed >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    seed = (seed ^ (seed >> 27)).wrapping_mul(0x94d049bb133111eb);
    seed ^= seed >> 31;
    let scale = (N as f64).sqrt().recip();
    std::array::from_fn(|i| if seed >> i & 1 == 0 { -scale } else { scale })
}

fn key(chars: &VecDeque<u32>) -> Key {
    code(chars.iter().fold(1_u64, |h, &c| {
        h.wrapping_mul(1114113).wrapping_add(c as u64 + 1)
    }))
}

fn read(s: &State, q: &Key) -> Value {
    let mut result = [0.; V];
    for (row, x) in s.iter().zip(q) {
        for j in 0..V {
            result[j] += x * row[j];
        }
    }
    result
}

// XXᵀ and XᵀX share nonzero eigenvalues. Diagonalize the smaller Gram
// matrix by cyclic Jacobi rotations, including repeated or orthogonal keys.
fn curvature(pairs: &VecDeque<(Key, Value)>) -> f64 {
    let n = pairs.len();
    let mut a = [[0.; MAX_WINDOW]; MAX_WINDOW];
    for i in 0..n {
        for j in 0..=i {
            a[i][j] = dot(&pairs[i].0, &pairs[j].0) / n as f64;
            a[j][i] = a[i][j];
        }
    }
    for _ in 0..24 {
        let mut done = true;
        for i in 0..n {
            for j in i + 1..n {
                let b = a[i][j];
                if b.abs() < 1e-13 {
                    continue;
                }
                done = false;
                let tau = (a[j][j] - a[i][i]) / (2. * b);
                let t = tau.signum() / (tau.abs() + (1. + tau * tau).sqrt());
                let c = (1. + t * t).sqrt().recip();
                let s = c * t;
                a[i][i] -= t * b;
                a[j][j] += t * b;
                a[i][j] = 0.;
                a[j][i] = 0.;
                for k in 0..n {
                    if k == i || k == j {
                        continue;
                    }
                    let (u, v) = (a[k][i], a[k][j]);
                    a[k][i] = c * u - s * v;
                    a[k][j] = s * u + c * v;
                    a[i][k] = a[k][i];
                    a[j][k] = a[k][j];
                }
            }
        }
        if done {
            break;
        }
    }
    (0..n).map(|i| a[i][i]).fold(0., f64::max)
}

#[derive(Clone, Copy, Default)]
struct Rule {
    additive: bool,
    per_column: bool,
    window: usize,
    beta: f64,
    lambda: f64,
    context: usize,
    same_step: bool,
}

#[derive(Clone, Default)]
struct Memory {
    rule: Rule,
    state: State,
    change: State,
    pairs: VecDeque<(Key, Value)>,
    prefix: VecDeque<u32>,
    query: Key,
    output: Value,
    eta: Value,
    norm: f64,
}

impl Memory {
    fn write(&mut self, x: Key, y: Value) {
        let r = self.rule;
        if self.pairs.len() == r.window {
            self.pairs.pop_front();
        }
        self.pairs.push_back((x, y));
        let n = self.pairs.len() as f64;
        self.norm = if !r.additive && r.window > 1 {
            curvature(&self.pairs)
        } else {
            self.pairs.iter().map(|(x, _)| dot(x, x)).sum::<f64>() / n
        };
        for j in 0..V {
            let gain = if r.per_column {
                0.25 + 0.75 * j as f64 / (V - 1) as f64
            } else {
                1.
            };
            self.eta[j] = r.beta * gain / (self.norm + r.lambda + EPS);
        }
        // Every pair sees the same pre-update S, including rehearsed examples.
        let mut gradient = [[0.; V]; D];
        for (x, y) in &self.pairs {
            let prediction = if r.additive {
                [0.; V]
            } else {
                read(&self.state, x)
            };
            for i in 0..D {
                for j in 0..V {
                    gradient[i][j] += x[i] * (y[j] - prediction[j]);
                }
            }
        }
        for i in 0..D {
            for j in 0..V {
                self.change[i][j] =
                    self.eta[j] * (gradient[i][j] / n - r.lambda * self.state[i][j]);
                self.state[i][j] += self.change[i][j];
            }
        }
    }

    fn observe(&mut self, ch: u32) {
        let first = self.prefix.is_empty();
        let previous = self.query;
        if self.prefix.len() == self.rule.context {
            self.prefix.pop_front();
        }
        self.prefix.push_back(ch);
        self.query = key(&self.prefix);
        if !first {
            self.write(
                if self.rule.same_step {
                    self.query
                } else {
                    previous
                },
                code(ch as u64),
            );
        }
        self.output = read(&self.state, &self.query);
    }

    fn predict(&self, values: &[Value], log_probs: &mut [f64]) -> usize {
        let mut best = 0;
        for (i, y) in values.iter().enumerate() {
            log_probs[i] = 5. * dot(&self.output, y);
            if log_probs[i] > log_probs[best] {
                best = i;
            }
        }
        let max = log_probs[best];
        // Preserve the log probability even for extremely confident mistakes.
        let log_sum = log_probs.iter().map(|p| (*p - max).exp()).sum::<f64>().ln();
        for p in log_probs {
            *p = (*p - max) - log_sum;
        }
        best
    }
}

#[derive(Default)]
struct Demo {
    model: Memory,
    alphabet: Vec<u32>,
    values: Vec<Value>,
    log_probs: Vec<f64>,
    sample: Vec<u32>,
}
thread_local! { static DEMO: RefCell<Demo> = RefCell::default(); }

#[no_mangle]
pub extern "C" fn reset(
    mode: usize,
    beta: f64,
    lambda: f64,
    window: usize,
    context: usize,
    same: bool,
) {
    DEMO.with_borrow_mut(|d| {
        *d = Demo::default();
        d.model.rule = Rule {
            additive: mode >= 3,
            per_column: mode % 3 == 1,
            beta,
            lambda,
            window: if mode % 3 == 2 {
                window.clamp(1, MAX_WINDOW)
            } else {
                1
            },
            context: context.clamp(1, 6),
            same_step: same,
        };
    });
}
#[no_mangle]
pub extern "C" fn register(ch: u32) {
    DEMO.with_borrow_mut(|d| {
        d.alphabet.push(ch);
        d.values.push(code(ch as u64));
        d.log_probs.push(0.);
    });
}
#[no_mangle]
pub extern "C" fn step(ch: u32) -> usize {
    DEMO.with_borrow_mut(|d| {
        d.model.observe(ch);
        d.model.predict(&d.values, &mut d.log_probs)
    })
}
#[no_mangle]
pub extern "C" fn scale() -> f64 {
    DEMO.with_borrow(|d| d.model.norm)
}

// Views into the current instance. JS reads them synchronously before mutating it.
#[no_mangle]
pub extern "C" fn data(which: usize) -> *const f64 {
    DEMO.with_borrow(|d| match which {
        0 => d.log_probs.as_ptr(),
        1 => d.model.state.as_ptr().cast(),
        2 => d.model.change.as_ptr().cast(),
        _ => d.model.eta.as_ptr(),
    })
}

#[no_mangle]
pub extern "C" fn generate(count: usize) -> *const u32 {
    DEMO.with_borrow_mut(|d| {
        let mut copy = d.model.clone();
        let mut log_probs = d.log_probs.clone();
        d.sample.clear();
        for _ in 0..count.min(128) {
            let best = copy.predict(&d.values, &mut log_probs);
            let ch = d.alphabet[best];
            d.sample.push(ch);
            copy.observe(ch);
        }
        d.sample.as_ptr()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    fn memory() -> Memory {
        Memory {
            rule: Rule {
                beta: 0.8,
                lambda: 0.1,
                window: 1,
                context: 2,
                ..Rule::default()
            },
            ..Memory::default()
        }
    }
    fn near(a: f64, b: f64) {
        assert!((a - b).abs() < 1e-10, "{a} vs {b}");
    }

    #[test]
    fn shifted_write_and_current_read() {
        let mut m = memory();
        m.observe(65);
        let x = m.query;
        assert_eq!(m.eta, [0.; V]);
        assert!(m.pairs.is_empty());
        m.observe(66);
        assert_eq!(m.pairs[0], (x, code(66)));
        let eta = 0.8 / (1.1 + EPS);
        for j in 0..V {
            near(m.output[j], dot(&x, &m.query) * eta * code::<V>(66)[j]);
        }
    }

    #[test]
    fn two_updates_in_all_six_modes() {
        let mut x = [0.; D];
        x[0] = 2.;
        for additive in [false, true] {
            for mode in 0..3 {
                let mut m = memory();
                m.rule.per_column = mode == 1;
                m.rule.window = if mode == 2 { 4 } else { 1 };
                m.rule.additive = additive;
                m.write(x, [1.; V]);
                m.write(x, [3.; V]);
                for j in 0..V {
                    let beta = if mode == 1 {
                        0.8 * (0.25 + 0.05 * j as f64)
                    } else {
                        0.8
                    };
                    let eta = beta / (4.1 + EPS);
                    let old = 2. * eta;
                    let target = if mode == 2 { 2. } else { 3. };
                    let residual = if additive { target } else { target - 2. * old };
                    near(m.state[0][j], old * (1. - eta * 0.1) + eta * 2. * residual);
                    near(m.change[0][j], m.state[0][j] - old);
                }
            }
        }
    }

    #[test]
    fn spectral_normalization_and_eviction() {
        let mut m = memory();
        m.rule.window = 2;
        let mut x = [0.; D];
        x[0] = 1.;
        let mut y = [0.; D];
        y[1] = 1.;
        m.write(x, [1.; V]);
        m.write(y, [1.; V]);
        near(m.norm, 0.5);
        y[0] = 1.;
        m.write(y, [1.; V]);
        near(m.norm, (3. + 5_f64.sqrt()) / 4.);
        assert_eq!(m.pairs[0].0[1], 1.);
        m.write(y, [1.; V]);
        near(m.norm, 2.);
    }

    #[test]
    fn sliding_additive_uses_mean_energy() {
        let mut m = memory();
        m.rule.additive = true;
        m.rule.window = 8;
        m.write([1.; D], [1.; V]);
        m.write([0.; D], [0.; V]);
        near(m.norm, D as f64 / 2.);
    }
}
