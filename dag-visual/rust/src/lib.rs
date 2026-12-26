//! Image engine for dag-visual. A block takes zero or more buffers and its parameters, and
//! returns one new buffer. The page decides what to evaluate and when; nothing here knows
//! about the grid.
pub mod blocks;
pub mod buffer;
pub mod ctx;
pub mod ffi;
pub mod mathx;
pub mod preview;
pub mod raster;
