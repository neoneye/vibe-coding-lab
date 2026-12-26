//! The functions the page calls. Buffers live here and are named by a handle.
use crate::buffer::*;
use crate::ctx::*;
use crate::{blocks, preview};
use std::cell::RefCell;
use std::rc::Rc;

#[derive(Default)]
struct State {
    buffers: Vec<Option<Rc<Buffer>>>,
    message: Vec<u8>,
    scratch: Vec<u32>,
    info: [i32; 8],
}
thread_local!(static STATE: RefCell<State> = RefCell::new(State::default()));

fn store(s: &mut State, b: Rc<Buffer>) -> i32 {
    for (i, slot) in s.buffers.iter_mut().enumerate() {
        if slot.is_none() {
            *slot = Some(b);
            return i as i32 + 1;
        }
    }
    s.buffers.push(Some(b));
    s.buffers.len() as i32
}
fn get(s: &State, h: i32) -> Option<Rc<Buffer>> {
    s.buffers.get((h - 1) as usize).cloned().flatten()
}

/// Room for `words` 32-bit words that the page can write arguments to.
#[no_mangle]
pub extern "C" fn scratch(words: i32) -> *mut u32 {
    STATE.with(|s| {
        let s = &mut *s.borrow_mut();
        s.scratch.resize(words.max(1) as usize, 0);
        s.scratch.as_mut_ptr()
    })
}

/// Evaluate a block. The scratch area holds `n_inputs` handles followed by the parameters.
/// Returns a new handle, or 0 with the reason in the message.
#[no_mangle]
pub extern "C" fn eval(uid: i32, n_inputs: i32, param_words: i32) -> i32 {
    let ctx = STATE.with(|s| {
        let s = &mut *s.borrow_mut();
        let n = n_inputs as usize;
        let inputs = (0..n).filter_map(|i| get(s, s.scratch[i] as i32)).collect();
        let bytes: Vec<u8> = s.scratch[n..n + param_words as usize].iter().flat_map(|w| w.to_le_bytes()).collect();
        Ctx { label: blocks::label(uid).to_string(), params: decode_params(&bytes), inputs, warnings: RefCell::new(Vec::new()) }
    });
    let out = blocks::eval(uid, &ctx);
    STATE.with(|s| {
        let s = &mut *s.borrow_mut();
        match out {
            Ok(b) => {
                s.message = ctx.warnings.borrow().join("\n").into_bytes();
                store(s, Rc::new(b))
            }
            Err(e) => {
                s.message = e.into_bytes();
                0
            }
        }
    })
}

#[no_mangle]
pub extern "C" fn message_ptr() -> *const u8 {
    STATE.with(|s| s.borrow().message.as_ptr())
}
#[no_mangle]
pub extern "C" fn message_len() -> i32 {
    STATE.with(|s| s.borrow().message.len() as i32)
}

/// An empty bitmap for the page to fill (a photo, or text drawn by the browser).
#[no_mangle]
pub extern "C" fn new_bitmap(w: i32, h: i32) -> i32 {
    STATE.with(|s| store(&mut s.borrow_mut(), Rc::new(Buffer::Bitmap(Bitmap::new(w, h)))))
}
#[no_mangle]
pub extern "C" fn release(h: i32) {
    STATE.with(|s| {
        if let Some(slot) = s.borrow_mut().buffers.get_mut((h - 1) as usize) {
            *slot = None;
        }
    })
}

/// Pointer to 8 integers: kind (1 bitmap, 2 mesh, 3 path), width, height, address of the data, bytes.
#[no_mangle]
pub extern "C" fn info(h: i32) -> *const i32 {
    STATE.with(|s| {
        let s = &mut *s.borrow_mut();
        s.info = [0; 8];
        if let Some(b) = get(s, h) {
            s.info[0] = b.kind();
            match &*b {
                Buffer::Bitmap(b) => {
                    s.info[1] = b.w;
                    s.info[2] = b.h;
                    s.info[3] = b.px.as_ptr() as usize as i32;
                    s.info[4] = b.px.len() as i32 * 4;
                }
                Buffer::Mesh(m) => {
                    s.info[1] = m.sx;
                    s.info[2] = m.sy;
                    s.info[4] = m.data.len() as i32 * 4;
                }
                Buffer::Path(p) => {
                    s.info[1] = p.groups.len() as i32;
                    s.info[2] = p.groups.iter().map(|g| g.segments.len() as i32).sum();
                }
            }
        }
        s.info.as_ptr()
    })
}

/// A picture of any buffer, as a new bitmap handle that fits in w x h. For a bitmap w = 0 means full size.
#[no_mangle]
pub extern "C" fn picture(h: i32, w: i32, hh: i32, opaque: i32) -> i32 {
    let Some(b) = STATE.with(|s| get(&s.borrow(), h)) else { return 0 };
    let out = match &*b {
        Buffer::Bitmap(b) if w > 0 => preview::thumbnail(b, w, hh, opaque != 0),
        other => preview::to_bitmap(other, if w > 0 { w.min(hh) } else { 512 }),
    };
    STATE.with(|s| store(&mut s.borrow_mut(), Rc::new(Buffer::Bitmap(out))))
}
