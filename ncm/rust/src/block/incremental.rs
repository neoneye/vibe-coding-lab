//! Single-token causal inference with a bounded key/value cache.
use super::{Block, Rope, Seg, F};
use crate::ops::{attn_fwd, axpy, gelu_fwd, layernorm_fwd, linear_fwd, rmsnorm_fwd};

/// Use a fresh cache per sequence and per depth, even for weight-tied layers.
#[derive(Clone, Default)]
pub struct Cache {
    keys: Vec<F>,
    values: Vec<F>,
}

impl Block {
    /// Append one position and attend only from that position. Cache pre-RoPE
    /// keys so the rotary indices can slide back together when the window fills.
    pub fn step(&self, x: &mut [F], cache: &mut Cache, window: usize, rope: &Rope) {
        let c = self.width;
        let hd = c / self.heads;
        let h = layernorm_fwd(x, &self.ln1g.w, Some(&self.ln1b.w), c);
        let q = linear_fwd(&h, &self.wq.w, Some(&self.bq.w), c, c);
        let k = linear_fwd(&h, &self.wk.w, Some(&self.bk.w), c, c);
        let v = linear_fwd(&h, &self.wv.w, Some(&self.bv.w), c, c);
        let q = rmsnorm_fwd(&q, &self.qn.w, hd);
        let k = rmsnorm_fwd(&k, &self.kn.w, hd);
        assert!(window > 0 && cache.keys.len() <= c * window);
        if cache.keys.len() == c * window {
            cache.keys.drain(..c);
            cache.values.drain(..c);
        }
        let pos = cache.keys.len() / c;
        cache.keys.extend(k);
        cache.values.extend(v);

        // A single query segment reuses the full forward pass's RoPE and softmax.
        let mut queries = vec![0.0; pos * c];
        queries.extend(q);
        let last = Seg {
            start: pos,
            len: 1,
            prefix: pos,
        };
        let (a, _) = attn_fwd(
            &queries,
            &cache.keys,
            &cache.values,
            1,
            pos + 1,
            self.heads,
            hd,
            &[last],
            Some(rope),
        );
        let out = linear_fwd(&a[pos * c..], &self.wo.w, Some(&self.bo.w), c, c);
        axpy(1.0, &out, x);
        let h = layernorm_fwd(x, &self.ln2g.w, Some(&self.ln2b.w), c);
        let h = linear_fwd(&h, &self.wfc.w, Some(&self.bfc.w), c, 4 * c);
        let out = linear_fwd(&gelu_fwd(&h), &self.wpr.w, Some(&self.bpr.w), 4 * c, c);
        axpy(1.0, &out, x);
    }
}
