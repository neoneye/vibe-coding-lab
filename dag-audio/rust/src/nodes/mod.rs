pub mod abyss;
pub mod adsr;
pub mod amp;
pub mod breath;
pub mod analog;
pub mod chordsaw;
pub mod compressor;
pub mod delay;
pub mod desk;
pub mod dist;
pub mod drums;
pub mod drumvoice;
pub mod ensemble;
pub mod envelope;
pub mod filter;
pub mod fm;
pub mod glitch;
pub mod grains;
pub mod guitar;
pub mod guitaramp;
pub mod keyboard;
pub mod math;
pub mod mic;
pub mod mix;
pub mod oscillator;
pub mod output;
pub mod phaser;
pub mod piano;
pub mod pluck;
pub mod pump;
pub mod quant;
pub mod rain;
pub mod reverb;
pub mod sampler;
pub mod sandstorm;
pub mod sax;
pub mod seq;
pub mod sh;
pub mod slew;
pub mod soundbox;
pub mod speech;
pub mod squash;
pub mod sweep;
pub mod comb;
pub mod gateroom;
pub mod hit;
pub mod smash;
pub mod space;
pub mod track;
pub mod tracker;
pub mod vocoder;
pub mod vowel;
pub mod wavetable;
pub mod whale;
#[cfg(test)]
pub mod testkit;
#[cfg(test)]
pub mod test_node;

use crate::node::Dsp;

pub const TYPE_KEYBOARD: u32 = 0;
pub const TYPE_OSC: u32 = 1;
pub const TYPE_MIC: u32 = 2;
pub const TYPE_ENV: u32 = 3;
pub const TYPE_AMP: u32 = 4;
pub const TYPE_MIX: u32 = 5;
pub const TYPE_FILTER: u32 = 6;
pub const TYPE_COMP: u32 = 7;
pub const TYPE_REVERB: u32 = 8;
pub const TYPE_OUTPUT: u32 = 9;
pub const TYPE_DRUMS: u32 = 10;
pub const TYPE_MATH: u32 = 11;
pub const TYPE_SH: u32 = 14;
pub const TYPE_DELAY: u32 = 12;
pub const TYPE_SEQ: u32 = 13;
pub const TYPE_QUANT: u32 = 15;
pub const TYPE_DIST: u32 = 16;
pub const TYPE_SLEW: u32 = 17;
pub const TYPE_TRACKER: u32 = 18;
pub const TYPE_GET_TRACK: u32 = 19;
// 20 is the page's Get Sample: it only says which sample a Sampler plays and never reaches the engine
pub const TYPE_SAMPLER: u32 = 21;
pub const TYPE_DRUM_VOICE: u32 = 22;
pub const TYPE_CHORD_SAW: u32 = 23;
pub const TYPE_FM: u32 = 24;
pub const TYPE_PLUCK: u32 = 25;
pub const TYPE_VOWEL: u32 = 26;
pub const TYPE_PHASER: u32 = 27;
pub const TYPE_ANALOG: u32 = 28;
pub const TYPE_ENSEMBLE: u32 = 29;
pub const TYPE_SPACE: u32 = 30;
pub const TYPE_GLITCH: u32 = 31;
pub const TYPE_DESK: u32 = 32;
pub const TYPE_HIT: u32 = 33;
pub const TYPE_SMASH: u32 = 34;
pub const TYPE_GATE_ROOM: u32 = 35;
pub const TYPE_COMB: u32 = 36;
pub const TYPE_SAX: u32 = 37;
pub const TYPE_WHALE: u32 = 38;
pub const TYPE_ABYSS: u32 = 39;
pub const TYPE_RAIN: u32 = 40;
pub const TYPE_SOUND_BOX: u32 = 41;
pub const TYPE_SPEECH: u32 = 42;
pub const TYPE_VOCODER: u32 = 43;
pub const TYPE_WAVETABLE: u32 = 44;
pub const TYPE_GRAINS: u32 = 45;
pub const TYPE_PUMP: u32 = 46;
pub const TYPE_SQUASH: u32 = 47;
pub const TYPE_SWEEP: u32 = 48;
pub const TYPE_SANDSTORM: u32 = 49;
pub const TYPE_PIANO: u32 = 50;
pub const TYPE_GUITAR: u32 = 51;
pub const TYPE_GUITAR_AMP: u32 = 52;
pub const TYPE_BREATH: u32 = 53;
#[cfg(test)]
pub const TYPE_TEST: u32 = 99;

/// Returns (node, output count, slot count); `None` for codes not implemented (the
/// engine then treats the node as absent: its outputs read as zeros). `voice` is the voice
/// index the instance runs (Sample & Hold seeds its random values from it; the test node reports it).
pub fn make_node(type_code: u32, sr: f32, voice: usize) -> Option<(Box<dyn Dsp>, usize, usize)> {
    match type_code {
        TYPE_KEYBOARD => Some((Box::new(keyboard::Keyboard::new(sr)), 3, 0)),
        TYPE_OSC => Some((Box::new(oscillator::Oscillator::new(sr)), 1, 2)),
        TYPE_MIC => Some((Box::new(mic::Mic::new(sr)), 1, 0)),
        TYPE_ENV => Some((Box::new(envelope::Envelope::new(sr)), 1, 2)),
        TYPE_AMP => Some((Box::new(amp::Amp::new(sr)), 1, 2)),
        TYPE_MIX => Some((Box::new(mix::Mix::new(sr)), 1, 4)),
        TYPE_FILTER => Some((Box::new(filter::Filter::new(sr)), 4, 2)),
        TYPE_COMP => Some((Box::new(compressor::Compressor::new(sr)), 2, 2)),
        TYPE_REVERB => Some((Box::new(reverb::Reverb::new(sr)), 2, 1)),
        // Output keeps one internal (volume-scaled) output that the engine sums.
        TYPE_OUTPUT => Some((Box::new(output::Output::new(sr)), 1, 1)),
        TYPE_DRUMS => Some((Box::new(drums::DrumMachine::new(sr)), drums::OUTPUTS, 0)),
        TYPE_MATH => Some((Box::new(math::Math::new(sr)), 1, 2)),
        TYPE_SH => Some((Box::new(sh::SampleHold::new(sr, voice)), 1, 2)),
        TYPE_QUANT => Some((Box::new(quant::Quantizer::new(sr)), 1, 1)),
        TYPE_DIST => Some((Box::new(dist::Distortion::new(sr)), 1, 1)),
        TYPE_DELAY => Some((Box::new(delay::Delay::new(sr)), 2, 2)),
        TYPE_SEQ => Some((Box::new(seq::StepSeq::new(sr)), 3, 1)),
        TYPE_SLEW => Some((Box::new(slew::Slew::new(sr)), 1, 1)),
        TYPE_TRACKER => Some((Box::new(tracker::Tracker::new(sr)), tracker::OUTPUTS, 0)),
        TYPE_GET_TRACK => Some((Box::new(track::GetTrack::new()), 6, 5)),
        TYPE_SAMPLER => Some((Box::new(sampler::Sampler::new(sr)), 1, 4)),
        TYPE_DRUM_VOICE => Some((Box::new(drumvoice::DrumVoice::new(sr)), 1, 3)),
        TYPE_CHORD_SAW => Some((Box::new(chordsaw::ChordSaw::new(sr)), 1, 4)),
        TYPE_FM => Some((Box::new(fm::Fm::new(sr)), 1, 5)),
        TYPE_PLUCK => Some((Box::new(pluck::Pluck::new(sr)), 1, 4)),
        TYPE_VOWEL => Some((Box::new(vowel::Vowel::new(sr)), 1, 2)),
        TYPE_PHASER => Some((Box::new(phaser::Phaser::new(sr)), 1, 2)),
        TYPE_ANALOG => Some((Box::new(analog::Analog::new(sr)), 1, 4)),
        TYPE_ENSEMBLE => Some((Box::new(ensemble::Ensemble::new(sr)), 3, 1)),
        TYPE_SPACE => Some((Box::new(space::Space::new(sr)), 3, 2 * space::SOURCES)),
        TYPE_GLITCH => Some((Box::new(glitch::Glitch::new(sr)), 1, 3)),
        TYPE_HIT => Some((Box::new(hit::Hit::new(sr)), 1, 4)),
        TYPE_SMASH => Some((Box::new(smash::Smash::new(sr)), 1, 1)),
        TYPE_GATE_ROOM => Some((Box::new(gateroom::GateRoom::new(sr)), 3, 2)),
        TYPE_SAX => Some((Box::new(sax::Sax::new(sr)), 1, 4)),
        TYPE_WHALE => Some((Box::new(whale::Whale::new(sr)), 1, 4)),
        TYPE_ABYSS => Some((Box::new(abyss::Abyss::new(sr)), 3, 2)),
        TYPE_RAIN => Some((Box::new(rain::Rain::new(sr)), 3, 4)),
        TYPE_COMB => Some((Box::new(comb::Comb::new(sr)), 3, 2)),
        TYPE_SOUND_BOX => Some((Box::new(soundbox::SoundBox::new(sr)), 3, 4)),
        TYPE_SPEECH => Some((Box::new(speech::Speech::new(sr)), 1, 5)),
        TYPE_VOCODER => Some((Box::new(vocoder::Vocoder::new(sr)), 3, 2)),
        TYPE_WAVETABLE => Some((Box::new(wavetable::Wavetable::new(sr)), 3, 4)),
        TYPE_GRAINS => Some((Box::new(grains::Grains::new(sr)), 3, 4)),
        TYPE_PUMP => Some((Box::new(pump::Pump::new(sr)), 4, 3)),
        TYPE_SQUASH => Some((Box::new(squash::Squash::new(sr)), 3, 2)),
        TYPE_SWEEP => Some((Box::new(sweep::Sweep::new(sr)), 3, 3)),
        TYPE_SANDSTORM => Some((Box::new(sandstorm::Sandstorm::new(sr)), 3, 4)),
        TYPE_PIANO => Some((Box::new(piano::Piano::new(sr)), 1, 4)),
        TYPE_GUITAR => Some((Box::new(guitar::Guitar::new(sr)), 1, 4)),
        TYPE_BREATH => Some((Box::new(breath::Breath::new(sr)), 1, 4)),
        TYPE_GUITAR_AMP => Some((Box::new(guitaramp::GuitarAmp::new(sr)), 1, 1)),
        // Desk plays on the speakers itself: the engine sums its two outputs, left and right.
        TYPE_DESK => Some((Box::new(desk::Desk::new(sr)), 2, 2 * desk::CHANNELS)),
        #[cfg(test)]
        TYPE_TEST => Some((Box::new(test_node::TestNode::new(sr, voice)), 1, 0)),
        _ => None,
    }
}
