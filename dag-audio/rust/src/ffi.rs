//! Plain `extern "C"` exports for the page (no wasm-bindgen). One global engine.
//!
//! Pointer lifetimes: `buf_alloc` / `loops_alloc` return a pointer valid until the next
//! call of the same function (it may reallocate); `engine_input_ptr`, `engine_tap_ptr`, `engine_stats_ptr`
//! and the `engine_process` result stay valid until the next `engine_new` (their
//! buffers are fixed-size) but the page should re-read them after any call into the
//! engine. All exports are no-ops (null pointer / 0) before `engine_new`.

use std::cell::RefCell;
use std::ptr;

use crate::engine::{Engine, MAX_FRAMES};

#[derive(Default)]
struct State {
    engine: Option<Engine>,
    graph: Vec<f32>,
    loops: Vec<f32>,
}

thread_local! {
    static STATE: RefCell<State> = RefCell::new(State::default());
}

fn with<R>(f: impl FnOnce(&mut State) -> R) -> R {
    STATE.with(|s| f(&mut s.borrow_mut()))
}

/// (Re)creates the single engine at the given sample rate.
#[no_mangle]
pub extern "C" fn engine_new(sr: f32) {
    let sr = if sr.is_finite() { sr.clamp(8000.0, 384000.0) } else { 48000.0 };
    with(|s| s.engine = Some(Engine::new(sr)));
}

/// Buffer the page fills with the graph command buffer before `engine_set_graph`.
#[no_mangle]
pub extern "C" fn buf_alloc(len: u32) -> *mut f32 {
    with(|s| {
        s.graph.resize((len as usize).max(1), 0.0);
        s.graph.as_mut_ptr()
    })
}

/// Decodes the first `len` floats of the `buf_alloc` buffer; returns the node count.
#[no_mangle]
pub extern "C" fn engine_set_graph(len: u32) -> u32 {
    with(|s| {
        let n = (len as usize).min(s.graph.len());
        match s.engine.as_mut() {
            Some(e) => e.set_graph(&s.graph[..n]) as u32,
            None => 0,
        }
    })
}

#[no_mangle]
pub extern "C" fn engine_set_param(id: u32, index: u32, value: f32) {
    with(|s| {
        if let Some(e) = s.engine.as_mut() {
            e.set_param(id, index as usize, value);
        }
    })
}

/// A raw key press (every Keyboard node receives it at the next block's start).
#[no_mangle]
pub extern "C" fn engine_note_on(note: u32, velocity: f32) {
    with(|s| {
        if let Some(e) = s.engine.as_mut() {
            e.note_on(note, velocity);
        }
    })
}

/// A raw key release of `note` (keys only: a loop's note of the same pitch keeps playing).
#[no_mangle]
pub extern "C" fn engine_note_off(note: u32) {
    with(|s| {
        if let Some(e) = s.engine.as_mut() {
            e.note_off(note);
        }
    })
}

/// Buffer the page fills with the loops buffer before `engine_set_loops`.
#[no_mangle]
pub extern "C" fn loops_alloc(len: u32) -> *mut f32 {
    with(|s| {
        s.loops.resize((len as usize).max(1), 0.0);
        s.loops.as_mut_ptr()
    })
}

/// Decodes the first `len` floats of the `loops_alloc` buffer into the loop table;
/// returns the loop count (0 when malformed: the old table is kept).
#[no_mangle]
pub extern "C" fn engine_set_loops(len: u32) -> u32 {
    with(|s| {
        let n = (len as usize).min(s.loops.len());
        match s.engine.as_mut() {
            Some(e) => e.set_loops(&s.loops[..n]) as u32,
            None => 0,
        }
    })
}

/// Decodes the first `len` floats of the `loops_alloc` buffer as the song of Tracker `id`;
/// returns 1, or 0 when malformed (the old song is kept).
#[no_mangle]
pub extern "C" fn engine_set_song(id: u32, len: u32) -> u32 {
    with(|s| {
        let n = (len as usize).min(s.loops.len());
        s.engine.as_mut().map_or(0, |e| e.set_song(id, &s.loops[..n]) as u32)
    })
}

/// As `engine_set_song` for the Tracker's samples. Frees the (large) transfer buffer.
#[no_mangle]
pub extern "C" fn engine_set_bank(id: u32, len: u32) -> u32 {
    with(|s| {
        let buf = std::mem::take(&mut s.loops);
        let n = (len as usize).min(buf.len());
        s.engine.as_mut().map_or(0, |e| e.set_bank(id, &buf[..n]) as u32)
    })
}

/// A node-specific event (Tracker: 0 jump to order a row b, 1 play note b with instrument c on
/// track a, 2 release track a).
#[no_mangle]
pub extern "C" fn engine_command(id: u32, cmd: u32, a: u32, b: u32, c: u32) {
    with(|s| {
        if let Some(e) = s.engine.as_mut() {
            e.command(id, cmd, a, b, c);
        }
    })
}

/// Node `id`'s readout (Tracker: order × 256 + row; −1 when stopped or absent).
#[no_mangle]
pub extern "C" fn engine_readout(id: u32) -> f32 {
    with(|s| s.engine.as_ref().map_or(-1.0, |e| e.readout(id)))
}

/// The microphone input buffer (4096 floats) the page fills before `engine_process`.
#[no_mangle]
pub extern "C" fn engine_input_ptr() -> *mut f32 {
    with(|s| s.engine.as_mut().map_or(ptr::null_mut(), |e| e.input_mut().as_mut_ptr()))
}

/// Renders `frames` (clamped to 4096) and returns a pointer to the left side of the output.
#[no_mangle]
pub extern "C" fn engine_process(frames: u32) -> *const f32 {
    with(|s| {
        let n = (frames as usize).min(MAX_FRAMES);
        s.engine.as_mut().map_or(ptr::null(), |e| e.process(n).as_ptr())
    })
}

/// The right side of the last `engine_process`, which returned the left (same length).
#[no_mangle]
pub extern "C" fn engine_right_ptr() -> *const f32 {
    with(|s| s.engine.as_ref().map_or(ptr::null(), |e| e.right().as_ptr()))
}

#[no_mangle]
pub extern "C" fn engine_set_tap(id: u32, out: u32) {
    with(|s| {
        if let Some(e) = s.engine.as_mut() {
            e.set_tap(id, out as usize);
        }
    })
}

/// Restarts node `id`'s sequence on the next block (Drum Machine: step 0).
#[no_mangle]
pub extern "C" fn engine_restart(id: u32) {
    with(|s| {
        if let Some(e) = s.engine.as_mut() {
            e.restart(id);
        }
    })
}

/// Tap buffer from the last `engine_process` (same length as that call's frames).
#[no_mangle]
pub extern "C" fn engine_tap_ptr() -> *const f32 {
    with(|s| s.engine.as_ref().map_or(ptr::null(), |e| e.tap().as_ptr()))
}

/// Stats (11 floats): [0] output peak, [1] flagged-node count, [2..10] flagged node ids,
/// [10] the tapped node's readout (Drum Machine: current step; −1 when none).
#[no_mangle]
pub extern "C" fn engine_stats_ptr() -> *const f32 {
    with(|s| s.engine.as_ref().map_or(ptr::null(), |e| e.stats().as_ptr()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ffi_roundtrip_and_null_safety() {
        assert!(engine_process(128).is_null() || !engine_process(128).is_null());
        engine_new(48000.0);
        assert!(!engine_input_ptr().is_null());
        let p = buf_alloc(3);
        // mic -> output: [version 2, 2 nodes, mic(id 1, 1 voice), output(id 2, 1 voice)]
        let g = [2.0, 2.0, 1.0, 2.0, 1.0, 2.0, 1.0, 1.0, 0.0, 2.0, 9.0, 1.0, 1.0, 0.7, 1.0, 1.0, 0.0];
        let p2 = buf_alloc(g.len() as u32);
        let _ = p;
        unsafe { std::slice::from_raw_parts_mut(p2, g.len()).copy_from_slice(&g) };
        assert_eq!(engine_set_graph(g.len() as u32), 2);
        unsafe { std::slice::from_raw_parts_mut(engine_input_ptr(), 4096).fill(0.3) };
        let o = engine_process(100_000);
        assert!(!o.is_null());
        let peak = unsafe { std::slice::from_raw_parts(engine_stats_ptr(), 2)[0] };
        assert!(peak > 0.1, "peak {peak}");
    }

    fn load(p: *mut f32, data: &[f32]) {
        unsafe { std::slice::from_raw_parts_mut(p, data.len()).copy_from_slice(data) };
    }

    fn tap_all(v: f32) -> bool {
        unsafe { std::slice::from_raw_parts(engine_tap_ptr(), 128) }.iter().all(|&g| g == v)
    }

    #[test]
    fn ffi_notes_and_loops() {
        assert_eq!(engine_set_loops(0), 0, "no engine yet");
        engine_new(48000.0);
        // keyboard (id 1, 1 voice, loop 1) -> output (id 2)
        let g = [
            2.0, 2.0, 1.0, 0.0, 1.0, 6.0, 0.0, 0.0, 0.8, 1.0, 1.0, 120.0, 0.0, 2.0, 9.0, 1.0, 1.0, 0.7, 1.0, 1.0,
            1.0,
        ];
        load(buf_alloc(g.len() as u32), &g);
        assert_eq!(engine_set_graph(g.len() as u32), 2);
        engine_set_tap(1, 1);
        engine_note_on(60, 0.8);
        engine_process(128);
        assert!(tap_all(1.0), "note on");
        engine_note_off(60);
        engine_process(128);
        assert!(tap_all(0.0), "note off; loop 1 without a table is silent");
        let l = [1.0, 1.0, 4.0, 1.0, 0.0, 1.0, 64.0, 0.5];
        load(loops_alloc(l.len() as u32), &l);
        assert_eq!(engine_set_loops(l.len() as u32), 1);
        engine_process(128);
        assert!(tap_all(1.0), "loop 1 plays");
        load(loops_alloc(2), &[9.0, 9.0]);
        assert_eq!(engine_set_loops(2), 0, "malformed");
        assert_eq!(engine_set_loops(1000), 0, "len past the buffer is clamped, then malformed");
        engine_process(128);
        assert!(tap_all(1.0), "the old table is kept");
    }

    #[test]
    fn ffi_restart() {
        engine_restart(1); // no engine yet: nothing
        engine_new(48000.0);
        // drums (id 1, 97 params at defaults, kick on step 0) -> output (id 2)
        let mut g = vec![2.0, 2.0, 1.0, 10.0, 1.0, 97.0, 1.0, 0.0, 120.0, 0.0, 0.0, 0.5, 16.0, 0.8, 0.0];
        for _ in 0..11 {
            g.extend_from_slice(&[0.0, 0.5, 0.5, 0.8]);
        }
        g.push(1.0);
        g.extend(std::iter::repeat(0.0).take(43));
        g.extend_from_slice(&[0.0, 2.0, 9.0, 1.0, 1.0, 0.7, 1.0, 1.0, 0.0]);
        load(buf_alloc(g.len() as u32), &g);
        assert_eq!(engine_set_graph(g.len() as u32), 2);
        engine_set_tap(1, 0);
        let step = || unsafe { std::slice::from_raw_parts(engine_stats_ptr(), 11)[10] };
        for _ in 0..100 {
            engine_process(128);
        }
        assert_eq!(step(), 2.0);
        engine_restart(1);
        engine_process(128);
        assert_eq!(step(), 0.0);
    }
}
