# DAG LAB synth — Math node (two inputs, one operation)

Date: 2026-12-05. Builds on the synth as shipped in `dag-lab/` (Rust/wasm engine, per-voice nodes, Drum Machine).
Short design (small change).

## Intent

The owner wants a building block that combines two signals with one operation (multiply, divide with ÷0 → 0,
subtract, add, max, min, average, √(A² + B²), etc.), for **both sound and control**: ring modulation and
waveshaping on audio, and steering pitch, envelopes and levels. Every signal in the synth is a per-sample
stream (audio, envelope level, Keyboard pitch in Hz), so one node covers both.

## Approaches (owner picked 1)

1. **One Math node with an Operation menu — chosen.** One Add-menu entry, slots A and B, an Operation picker
   like the Oscillator's Wave menu; Rust DSP per sample and per voice.
2. One node per operation — clear grid labels, but 10+ Add-menu entries and rewiring to change your mind.
3. A typed formula node — most flexible, but needs a parser in the engine, typos give silence/NaN, and it works
   against the tweak-don't-type style of the loops and presets. Dropped.

## The node (my calls unless noted)

- Type `math`, label **Math**, category control, slots **A, B** (filled left to right like every node), one
  output. Per-voice like Amp/Filter: in a Keyboard column it runs once per voice.
- **Operation** menu (param, default Multiply), in this order:
  Add `A + B` · Subtract `A − B` · Multiply `A × B` · Divide `A ÷ B` (B = 0 → 0, owner) · Min · Max ·
  Average `(A + B) / 2` · Length `√(A² + B²)` · Difference `|A − B|` · Modulo `A mod B` (floored, wraps
  into [0, B); B = 0 → 0) · Greater `A > B → 1, else 0` · Less `A < B → 1, else 0` ·
  Power `sign(A)·|A|^B` (a waveshaper: B < 1 fattens, B > 1 thins; 0^negative → 0).
- **B when unplugged:** a **B value** knob stands in (default 1, so a new Math node under a signal with
  Multiply passes it through unchanged). Wide range so it can be a gain (0.5), an offset in Hz (100) or a
  threshold; the number box takes typed values. Smoothed so turning it never clicks. A unplugged reads 0.
- Switching Operation while audio runs crossfades the old and new result over ~10 ms (edits never click).
- Safety: a non-finite result (NaN, ∞) gives 0; subnormals flushed; no clamp on the value (control signals may
  be large); the limiter behind Output protects the speakers as today.
- Grid label shows the formula, e.g. `Math · A × B`, `Math · A × 0.5` when B is the knob.
- Scope readout: the output reads as audio (no Hz unit); builder may let it follow A's kind (Pitch × 2 reads Hz)
  if that is a small change.

## Non-goals

More than two inputs, typed formulas, single-input functions (abs, sin, clip) as separate nodes — later if wanted.

## Testing

cargo: every operation against a reference over a table of A/B values incl. B = 0, negatives, ±large; non-finite
→ 0; operation switch and B-knob moves without a step (level measured, not only sample steps); per-voice under
the Keyboard. test.mjs: type/params/labels; wasm seam (Osc × Osc ring-mod peak, Pitch × 2 doubles an
oscillator's frequency, unplugged B uses the knob). Browser: add it, switch operations while playing, 520 px
inspector; Firefox unchecked if it can't be launched.

## Left to the builder

B-value range and scale, the crossfade length, how the label abbreviates long formulas, README wording.
