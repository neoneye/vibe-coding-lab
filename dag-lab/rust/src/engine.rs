use std::collections::HashMap;

use crate::limiter::Limiter;
use crate::node::{flush, Ctx, Dsp, KeyState};
use crate::nodes::{make_node, TYPE_OUTPUT};

pub const MAX_FRAMES: usize = 4096;
const MAX_SLOTS: usize = 4;
const CROSSFADE_MS: f32 = 20.0;
const MAX_BAD: usize = 8;
/// Corner of the master-bus DC blocker (one-pole high-pass before the limiter).
const DC_BLOCK_HZ: f32 = 5.0;

type Link = Option<(u32, usize)>;
type Resolved = Option<(usize, usize)>;

struct Slot {
    cur: Link,
    cur_r: Resolved,
    /// Sources being faded out, with their weight at the start of the fade (weights sum
    /// to 1 together with the incoming source's 0). Rewiring mid-fade keeps the blend.
    olds: Vec<(Link, Resolved, f32)>,
    /// 0..1; 1 = crossfade finished.
    fade: f32,
}

struct Entry {
    id: u32,
    code: u32,
    dsp: Option<Box<dyn Dsp>>,
    outs: Vec<Vec<f32>>,
    slots: Vec<Slot>,
    inbufs: Vec<Vec<f32>>,
}

pub struct Engine {
    sr: f32,
    ctx: Ctx,
    entries: Vec<Entry>,
    limiter: Limiter,
    /// DC blocker: pole and the previous input/output sample.
    dc_r: f32,
    dc_x1: f32,
    dc_y1: f32,
    out: Vec<f32>,
    tap_sel: Option<(u32, usize)>,
    tap_buf: Vec<f32>,
    tap_len: usize,
    stats: Vec<f32>,
}

fn rd(b: &[f32], pos: &mut usize) -> Option<f32> {
    let v = *b.get(*pos)?;
    *pos += 1;
    Some(v)
}

struct Decoded {
    id: u32,
    code: u32,
    params: Vec<f32>,
    links: Vec<Link>,
}

fn decode(buf: &[f32]) -> Option<Vec<Decoded>> {
    let mut p = 0;
    if rd(buf, &mut p)? != 1.0 {
        return None;
    }
    let n = rd(buf, &mut p)? as usize;
    let mut v = Vec::new();
    for _ in 0..n {
        let id = rd(buf, &mut p)?;
        let code = rd(buf, &mut p)?;
        let pc = rd(buf, &mut p)? as usize;
        if id < 0.0 || code < 0.0 || pc > buf.len() {
            return None;
        }
        let mut params = Vec::with_capacity(pc);
        for _ in 0..pc {
            params.push(rd(buf, &mut p)?);
        }
        let sc = rd(buf, &mut p)? as usize;
        if sc > buf.len() {
            return None;
        }
        let mut links = Vec::with_capacity(sc);
        for _ in 0..sc {
            let s = rd(buf, &mut p)?;
            let o = rd(buf, &mut p)?;
            links.push(if s < 0.0 || o < 0.0 { None } else { Some((s as u32, o as usize)) });
        }
        v.push(Decoded { id: id as u32, code: code as u32, params, links });
    }
    Some(v)
}

impl Engine {
    pub fn new(sr: f32) -> Engine {
        Engine {
            sr,
            ctx: Ctx { sr, keys: KeyState { note: 48.0, ..KeyState::default() }, mic: vec![0.0; MAX_FRAMES] },
            entries: Vec::new(),
            limiter: Limiter::new(sr),
            dc_r: (-2.0 * std::f32::consts::PI * DC_BLOCK_HZ / sr).exp(),
            dc_x1: 0.0,
            dc_y1: 0.0,
            out: vec![0.0; MAX_FRAMES],
            tap_sel: None,
            tap_buf: vec![0.0; MAX_FRAMES],
            tap_len: 0,
            stats: vec![0.0; 2 + MAX_BAD],
        }
    }

    /// Decodes the graph command buffer; returns the number of nodes now in the graph
    /// (0 and the old graph kept when the buffer is malformed).
    pub fn set_graph(&mut self, buf: &[f32]) -> usize {
        let decoded = match decode(buf) {
            Some(d) => d,
            None => return 0,
        };
        let mut old: HashMap<u32, Entry> = self.entries.drain(..).map(|e| (e.id, e)).collect();
        let mut entries: Vec<Entry> = Vec::with_capacity(decoded.len());
        // id -> (position, output count) of nodes earlier in the buffer
        let mut earlier: HashMap<u32, (usize, usize)> = HashMap::new();
        for d in decoded {
            if earlier.contains_key(&d.id) {
                continue; // duplicate id: first wins
            }
            let (mut entry, created) = match old.remove(&d.id) {
                Some(e) if e.code == d.code => (e, false),
                _ => (self.new_entry(d.id, d.code, d.links.len()), true),
            };
            if let Some(dsp) = entry.dsp.as_mut() {
                for (i, v) in d.params.iter().enumerate() {
                    if v.is_finite() {
                        dsp.set_param(i, *v);
                    }
                }
            }
            for (k, slot) in entry.slots.iter_mut().enumerate() {
                let want = d.links.get(k).copied().flatten().filter(|(id, o)| {
                    earlier.get(id).map_or(false, |(_, n)| *o < *n)
                });
                if want != slot.cur {
                    if created {
                        // a new node starts settled on its links: no fade-in
                        slot.cur = want;
                    } else {
                        // weights now: old ones scale by (1 - fade), the current one is `fade`
                        let keep = 1.0 - slot.fade;
                        let mut olds: Vec<(Link, Resolved, f32)> = slot
                            .olds
                            .iter()
                            .map(|(l, _, w)| (*l, None, w * keep))
                            .collect();
                        olds.push((slot.cur, None, slot.fade));
                        olds.retain(|(_, _, w)| *w > 1e-4);
                        slot.olds = olds;
                        slot.cur = want;
                        slot.fade = 0.0;
                    }
                }
                let res = |l: Link| l.and_then(|(id, o)| earlier.get(&id).filter(|(_, n)| o < *n).map(|(p, _)| (*p, o)));
                slot.cur_r = res(slot.cur);
                for o in slot.olds.iter_mut() {
                    o.1 = res(o.0);
                }
            }
            earlier.insert(d.id, (entries.len(), entry.outs.len()));
            entries.push(entry);
        }
        self.entries = entries;
        self.entries.len()
    }

    fn new_entry(&self, id: u32, code: u32, link_count: usize) -> Entry {
        let (dsp, nouts, nslots) = match make_node(code, self.sr) {
            Some((d, o, s)) => (Some(d), o, s),
            None => (None, 0, link_count.min(MAX_SLOTS)),
        };
        let nslots = nslots.min(MAX_SLOTS);
        Entry {
            id,
            code,
            dsp,
            outs: (0..nouts).map(|_| vec![0.0; MAX_FRAMES]).collect(),
            // a freshly created slot starts settled (fade = 1): no fade-in on creation
            slots: (0..nslots)
                .map(|_| Slot { cur: None, cur_r: None, olds: Vec::new(), fade: 1.0 })
                .collect(),
            inbufs: (0..nslots).map(|_| vec![0.0; MAX_FRAMES]).collect(),
        }
    }

    pub fn set_param(&mut self, id: u32, index: usize, value: f32) {
        if let Some(e) = self.entries.iter_mut().find(|e| e.id == id) {
            if !value.is_finite() {
                return;
            }
            if let Some(d) = e.dsp.as_mut() {
                d.set_param(index, value);
            }
        }
    }

    pub fn note_on(&mut self, note: u32, velocity: f32, retrigger: bool) {
        let k = &mut self.ctx.keys;
        k.note = note as f32;
        k.velocity = velocity;
        k.gate = true;
        if retrigger {
            k.retrigger = true;
        }
    }

    pub fn note_off(&mut self) {
        self.ctx.keys.gate = false;
    }

    pub fn input_mut(&mut self) -> &mut [f32] {
        &mut self.ctx.mic[..]
    }

    pub fn set_tap(&mut self, id: u32, out: usize) {
        self.tap_sel = Some((id, out));
    }

    pub fn tap(&self) -> &[f32] {
        &self.tap_buf[..self.tap_len]
    }

    /// Test hook: a node's recursive state (see `Dsp::state`).
    #[cfg(test)]
    pub fn node_state(&self, id: u32) -> Vec<f32> {
        self.entries.iter().find(|e| e.id == id).and_then(|e| e.dsp.as_ref()).map_or(Vec::new(), |d| d.state())
    }

    pub fn stats(&self) -> &[f32] {
        &self.stats
    }

    pub fn process(&mut self, frames: usize) -> &[f32] {
        let frames = frames.min(MAX_FRAMES);
        let inc = 1.0 / (CROSSFADE_MS * 0.001 * self.sr);
        let mut bad = 0usize;
        for s in self.stats.iter_mut() {
            *s = 0.0;
        }
        for i in 0..self.entries.len() {
            let (left, rest) = self.entries.split_at_mut(i);
            let Entry { id, dsp, outs, slots, inbufs, .. } = &mut rest[0];
            let src = |r: (usize, usize)| &left[r.0].outs[r.1][..frames];
            for (slot, buf) in slots.iter_mut().zip(inbufs.iter_mut()) {
                let buf = &mut buf[..frames];
                if slot.fade >= 1.0 {
                    match slot.cur_r {
                        Some(r) => buf.copy_from_slice(src(r)),
                        None => buf.fill(0.0),
                    }
                } else {
                    let mut f = slot.fade;
                    for (k, o) in buf.iter_mut().enumerate() {
                        f = (f + inc).min(1.0);
                        let mut acc = slot.cur_r.map_or(0.0, |r| src(r)[k]) * f;
                        for (_, r, w) in slot.olds.iter() {
                            if let Some(r) = r {
                                acc += src(*r)[k] * w * (1.0 - f);
                            }
                        }
                        *o = acc;
                    }
                    slot.fade = f;
                    if f >= 1.0 {
                        slot.olds.clear();
                    }
                }
            }
            if let Some(d) = dsp.as_mut() {
                let ns = slots.len();
                let empty: &[f32] = &[];
                let mut refs: [&[f32]; MAX_SLOTS] = [empty; MAX_SLOTS];
                let mut conn = [false; MAX_SLOTS];
                for k in 0..ns {
                    refs[k] = &inbufs[k][..frames];
                    conn[k] = slots[k].cur_r.is_some();
                }
                d.process(&self.ctx, &refs[..ns], &conn[..ns], outs, frames);
                let mut flagged = false;
                for o in outs.iter_mut() {
                    for x in o[..frames].iter_mut() {
                        if !x.is_finite() {
                            *x = 0.0;
                            flagged = true;
                        }
                    }
                }
                if flagged {
                    if bad < MAX_BAD {
                        self.stats[2 + bad] = *id as f32;
                    }
                    bad += 1;
                }
            }
        }
        self.ctx.keys.retrigger = false;

        let out = &mut self.out[..frames];
        out.fill(0.0);
        for e in self.entries.iter().filter(|e| e.code == TYPE_OUTPUT) {
            if let Some(o) = e.outs.first() {
                for (d, s) in out.iter_mut().zip(&o[..frames]) {
                    *d += *s;
                }
            }
        }
        // Pitch, Gate or Envelope straight into an Output is DC: keep it off the speakers.
        for s in out.iter_mut() {
            let x = *s;
            let y = flush(x - self.dc_x1 + self.dc_r * self.dc_y1);
            self.dc_x1 = x;
            self.dc_y1 = y;
            *s = y;
        }
        self.limiter.process(out);
        self.stats[0] = out.iter().fold(0.0f32, |m, x| m.max(x.abs()));
        self.stats[1] = bad as f32;

        self.tap_len = frames;
        let mut found = false;
        if let Some((id, o)) = self.tap_sel {
            if let Some(e) = self.entries.iter().find(|e| e.id == id) {
                if let Some(b) = e.outs.get(o) {
                    self.tap_buf[..frames].copy_from_slice(&b[..frames]);
                    found = true;
                }
            }
        }
        if !found {
            self.tap_buf[..frames].fill(0.0);
        }
        &self.out[..frames]
    }
}
