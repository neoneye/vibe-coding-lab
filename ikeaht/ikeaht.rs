// Port of IkeaHT's integer permutation, Ctrl, packed slots and BackYard.
// Copyright 2026 Ashton Six
// SPDX-License-Identifier: Apache-2.0
// Adapted for this demo: u32 keys, u16 values, power-of-two front yard,
// synchronous overflow growth, fixed seeds and a single WebAssembly thread.
use rustc_hash::FxBuildHasher;
use std::cell::RefCell;
use std::collections::HashMap;
use std::hash::{BuildHasher, DefaultHasher, Hasher};

const fn scatter(mut x: u64) -> u64 {
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d049bb133111eb);
    x ^ (x >> 31)
}

const MASK: u32 = 0xffffff;
const MULT: u32 = scatter(42) as u32 | 1;
const FACTOR: u32 = 0x85ebca6b;
const fn inverse(x: u32) -> u32 {
    let mut y = 1u32;
    let mut i = 0;
    while i < 5 {
        y = y.wrapping_mul(2u32.wrapping_sub(x.wrapping_mul(y)));
        i += 1;
    }
    y
}
fn fold(x: u32) -> u32 {
    ((x as u64 >> 24).wrapping_mul(0x9e3779b97f4a7c15) >> 40) as u32
}
fn shuffle(x: u32) -> u32 {
    x ^ (x >> 12)
}

#[no_mangle]
pub extern "C" fn permute(k: u32) -> u32 {
    let mut x = k ^ (k >> 13);
    x ^= x >> 26;
    let lo = shuffle((x ^ fold(x)).wrapping_mul(MULT) & MASK);
    (x & !MASK) | shuffle(lo.wrapping_mul(FACTOR) & MASK)
}

#[no_mangle]
pub extern "C" fn recover(c: u32) -> u32 {
    let lo = shuffle(c & MASK).wrapping_mul(inverse(FACTOR)) & MASK;
    let lo = shuffle(lo).wrapping_mul(inverse(MULT)) & MASK;
    let x = (c & !MASK) | (lo ^ fold(c));
    x ^ (x >> 13)
}

const LIVE: u16 = 1 << 14;
const SUMMARY: u16 = 1 << 15;
#[derive(Clone, Default)]
#[repr(align(64))]
struct Ctrl([u16; 32]);

impl Ctrl {
    fn equal(&self, mask: u16, value: u16) -> u32 {
        #[cfg(target_feature = "simd128")]
        {
            use std::arch::wasm32::*;
            let part = |i| {
                // Each unaligned load covers eight lanes inside the block.
                let v = unsafe { v128_load(self.0.as_ptr().add(i).cast()) };
                i16x8_eq(v128_and(v, u16x8_splat(mask)), u16x8_splat(value))
            };
            let half = |n| i8x16_bitmask(i8x16_narrow_i16x8(part(n), part(n + 8))) as u32;
            half(0) | (half(16) << 16)
        }
        #[cfg(not(target_feature = "simd128"))]
        self.0
            .iter()
            .enumerate()
            .fold(0, |m, (i, x)| m | (((x & mask == value) as u32) << i))
    }
    fn matches(&self, q: u32) -> u32 {
        self.equal(SUMMARY - 1, LIVE | (q as u16 & (LIVE - 1)))
    }
    fn summary_index(q: u32) -> usize {
        ((q >> 3) & 31) as usize
    }
    fn maybe(&self, q: u32) -> bool {
        self.0[Self::summary_index(q)] & SUMMARY != 0
    }
}

// A deleted entry leaves continuation bits intact. A search may have
// passed a now empty lane on its way to the next group.
#[derive(Clone, Default)]
struct Group {
    tags: [u8; 15],
    continued: u8,
    entries: [(u32, u16); 15],
}
#[derive(Default)]
struct BackYard {
    groups: Vec<Group>,
    seed: u64,
    count: usize,
}
impl BackYard {
    fn target(&self, c: u32) -> (usize, u8, u8) {
        let h = scatter(c as u64 ^ self.seed);
        (h as usize, ((h >> 56) as u8).max(1), 1 << ((h >> 48) & 7))
    }
    fn find(&self, c: u32) -> Option<(usize, usize)> {
        let (home, tag, bit) = self.target(c);
        for n in 0..self.groups.len() {
            let j = home.wrapping_add(n) & (self.groups.len() - 1);
            let group = &self.groups[j];
            for i in 0..15 {
                if group.tags[i] == tag && group.entries[i].0 == c {
                    return Some((j, i));
                }
            }
            if group.continued & bit == 0 {
                break;
            }
        }
        None
    }
    fn insert_new(&mut self, c: u32, v: u16) {
        if self.count >= 13 * self.groups.len() {
            let size = (self.groups.len() * 2).max(1);
            let old = std::mem::replace(&mut self.groups, vec![Group::default(); size]);
            self.count = 0;
            self.seed = scatter(self.seed.wrapping_add(1));
            for group in old {
                for (i, (code, value)) in group.entries.into_iter().enumerate() {
                    if group.tags[i] != 0 {
                        self.insert_new(code, value);
                    }
                }
            }
        }
        let (home, tag, bit) = self.target(c);
        for n in 0..self.groups.len() {
            let j = home.wrapping_add(n) & (self.groups.len() - 1);
            let group = &mut self.groups[j];
            if let Some(i) = group.tags.iter().position(|&x| x == 0) {
                group.tags[i] = tag;
                group.entries[i] = (c, v);
                self.count += 1;
                return;
            }
            group.continued |= bit;
        }
        unreachable!()
    }
}

enum Location {
    Front(usize),
    Back(usize, usize),
}
struct Table {
    bits: u32,
    ctrl: Vec<Ctrl>,
    slots: Vec<[[u8; 3]; 32]>,
    back: Vec<BackYard>,
}
impl Table {
    fn new(bits: u32) -> Self {
        assert!((10..=18).contains(&bits));
        let size = 1usize << bits;
        Self {
            bits,
            ctrl: vec![Ctrl::default(); size],
            slots: vec![[[0; 3]; 32]; size],
            back: (0..size / 1024)
                .map(|i| BackYard {
                    seed: i as u64,
                    ..Default::default()
                })
                .collect(),
        }
    }
    fn bucket(&self, c: u32) -> usize {
        c as usize & (self.ctrl.len() - 1)
    }
    fn locate(&self, c: u32, mut mask: u32) -> Option<Location> {
        let b = self.bucket(c);
        let q = c >> self.bits;
        while mask != 0 {
            let lane = mask.trailing_zeros() as usize;
            if self.slots[b][lane][0] == (q >> 14) as u8 {
                return Some(Location::Front(lane));
            }
            mask &= mask - 1;
        }
        if self.ctrl[b].maybe(q) {
            return self.back[b >> 10]
                .find(c)
                .map(|(g, i)| Location::Back(g, i));
        }
        None
    }
    fn matches(&self, c: u32) -> u32 {
        self.ctrl[self.bucket(c)].matches(c >> self.bits)
    }
    fn read(&self, c: u32, mask: u32) -> Option<u16> {
        let b = self.bucket(c);
        Some(match self.locate(c, mask)? {
            Location::Front(i) => {
                let [_, lo, hi] = self.slots[b][i];
                u16::from_le_bytes([lo, hi])
            }
            Location::Back(g, i) => self.back[b >> 10].groups[g].entries[i].1,
        })
    }
    fn insert(&mut self, k: u32, v: u16) {
        let c = permute(k);
        let b = self.bucket(c);
        let q = c >> self.bits;
        let found = self.locate(c, self.matches(c));
        let ctrl = &mut self.ctrl[b];
        let back = &mut self.back[b >> 10];
        let i = match found {
            Some(Location::Back(g, i)) => {
                back.groups[g].entries[i].1 = v;
                return;
            }
            Some(Location::Front(i)) => i,
            None => {
                let free = ctrl.equal(LIVE, 0);
                if free == 0 {
                    ctrl.0[Ctrl::summary_index(q)] |= SUMMARY;
                    back.insert_new(c, v);
                    return;
                }
                free.trailing_zeros() as usize
            }
        };
        let [lo, hi] = v.to_le_bytes();
        self.slots[b][i] = [(q >> 14) as u8, lo, hi];
        ctrl.0[i] = (ctrl.0[i] & SUMMARY) | LIVE | (q as u16 & (LIVE - 1));
    }
    fn remove(&mut self, k: u32) {
        let c = permute(k);
        let b = self.bucket(c);
        match self.locate(c, self.matches(c)) {
            Some(Location::Front(i)) => self.ctrl[b].0[i] &= SUMMARY,
            Some(Location::Back(g, i)) => {
                let back = &mut self.back[b >> 10];
                back.groups[g].tags[i] = 0;
                back.count -= 1;
            }
            None => (),
        }
    }
    // Stage control reads ahead of suffix probes for up to 256 requests.
    fn read_wave(&self, keys: &[u32]) -> u32 {
        let mut probes = [(0, 0); 256];
        let mut sum = 0u32;
        for chunk in keys.chunks(256) {
            let wave = &mut probes[..chunk.len()];
            for (p, &k) in wave.iter_mut().zip(chunk) {
                let c = permute(k);
                *p = (c, self.matches(c));
            }
            for &(c, m) in wave.iter() {
                sum = sum.wrapping_add(self.read(c, m).unwrap_or(0) as u32);
            }
        }
        sum
    }
}

#[no_mangle]
pub extern "C" fn fnv(k: u32) -> u32 {
    k.to_le_bytes()
        .iter()
        .fold(2166136261, |h, &b| (h ^ b as u32).wrapping_mul(16777619))
}
fn standard(k: u32) -> u32 {
    let mut hasher = DefaultHasher::new();
    hasher.write_u32(k);
    hasher.finish() as u32
}
// All three baselines use std::collections::HashMap with identical inputs
// and reservations. Reuse each custom builder for its hash-only benchmark.
struct Maps {
    standard: HashMap<u32, u16>,
    fx: HashMap<u32, u16, FxBuildHasher>,
    ah: HashMap<u32, u16, ahash::RandomState>,
}
fn lookup_sum<S: BuildHasher>(map: &HashMap<u32, u16, S>, keys: &[u32]) -> u32 {
    keys.iter().fold(0u32, |acc, k| {
        acc.wrapping_add(map.get(k).copied().unwrap_or(0) as u32)
    })
}

#[derive(Default)]
struct State {
    keys: Vec<u32>,
    table: Option<Table>,
    maps: Option<Maps>,
}
thread_local! { static STATE:RefCell<State> = RefCell::new(State::default()); }
#[no_mangle]
pub extern "C" fn init(bits: u32, n: usize) -> *mut u32 {
    STATE.with_borrow_mut(|s| {
        s.table = Some(Table::new(bits));
        s.maps = None;
        s.keys.resize(n, 0);
        s.keys.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn build_maps() {
    STATE.with_borrow_mut(|s| {
        let n = s.keys.len();
        let mut maps = Maps {
            standard: HashMap::with_capacity(n),
            fx: HashMap::with_capacity_and_hasher(n, FxBuildHasher),
            ah: HashMap::with_capacity_and_hasher(n, ahash::RandomState::with_seeds(1, 2, 3, 4)),
        };
        for (i, &k) in s.keys.iter().enumerate() {
            let v = (i % 65535 + 1) as u16;
            s.table.as_mut().unwrap().insert(k, v);
            maps.standard.insert(k, v);
            maps.fx.insert(k, v);
            maps.ah.insert(k, v);
        }
        s.maps = Some(maps);
    })
}
#[no_mangle]
pub extern "C" fn put(k: u32, v: u16) {
    STATE.with_borrow_mut(|s| s.table.as_mut().unwrap().insert(k, v))
}
#[no_mangle]
pub extern "C" fn erase(k: u32) {
    STATE.with_borrow_mut(|s| s.table.as_mut().unwrap().remove(k))
}
// Return -1 for a miss so zero remains a valid value.
#[no_mangle]
pub extern "C" fn get(k: u32) -> i32 {
    STATE.with_borrow(|s| {
        let t = s.table.as_ref().unwrap();
        let c = permute(k);
        t.read(c, t.matches(c)).map(i32::from).unwrap_or(-1)
    })
}
#[no_mangle]
pub extern "C" fn control(b: usize) -> *const u16 {
    STATE.with_borrow(|s| s.table.as_ref().unwrap().ctrl[b].0.as_ptr())
}
#[no_mangle]
pub extern "C" fn slots(b: usize) -> *const u8 {
    STATE.with_borrow(|s| s.table.as_ref().unwrap().slots[b].as_ptr().cast())
}
#[no_mangle]
pub extern "C" fn batch(which: u32) -> u32 {
    STATE.with_borrow(|s| {
        let t = s.table.as_ref().unwrap();
        let maps = s.maps.as_ref().unwrap();
        let sum = |f: fn(u32) -> u32| s.keys.iter().fold(0u32, |acc, &k| acc.wrapping_add(f(k)));
        match which {
            0 => sum(standard),
            1 => sum(|k| fnv(k)),
            2 => sum(|k| permute(k)),
            3 => lookup_sum(&maps.standard, &s.keys),
            4 => t.read_wave(&s.keys),
            5 => hash_sum(maps.fx.hasher(), &s.keys),
            6 => hash_sum(maps.ah.hasher(), &s.keys),
            7 => lookup_sum(&maps.fx, &s.keys),
            8 => lookup_sum(&maps.ah, &s.keys),
            _ => unreachable!(),
        }
    })
}

fn hash_sum<S: BuildHasher>(builder: &S, keys: &[u32]) -> u32 {
    keys.iter()
        .fold(0u32, |acc, &k| acc.wrapping_add(builder.hash_one(k) as u32))
}
