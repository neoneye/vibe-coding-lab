// Procedural sound effects via Web Audio, and the soundtrack, music.mp3. The
// music plays through a plain audio element: routed into Web Audio it would be
// silent when the page is opened as a file.
// Browsers block audio until a user gesture, so unlock() is called from the
// first click/keydown (wired up in game.js).
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var ctx = null;
    var master = null;
    var muted = false;
    var MUSIC_VOL = 0.4;   // under the explosions
    var music = null;

    function ensureCtx() {
        if (ctx) return true;
        var AC = (typeof window.AudioContext !== 'undefined' && window.AudioContext) ||
                 (typeof window.webkitAudioContext !== 'undefined' && window.webkitAudioContext);
        if (!AC) return false;
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // an iPhone then plays it with the silent switch on, too
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.35;
        master.connect(ctx.destination);
        return true;
    }

    // Called on every click and key press; starts the music if it should play
    // and does not yet.
    function playMusic() {
        if (muted || typeof window.Audio === 'undefined') return;
        if (document.hidden) return;
        if (!music) {
            music = new window.Audio('music.mp3');
            music.loop = true;
            music.volume = MUSIC_VOL;
            // the game stands still in a hidden tab, so the music waits too
            document.addEventListener('visibilitychange', function () {
                if (document.hidden) music.pause();
                else playMusic();
            });
        }
        if (music.paused && !music.error) {
            var started = music.play();
            if (started) started.catch(function () { /* not allowed yet, or no file */ });
        }
    }

    function unlock() {
        playMusic();
        if (!ensureCtx()) return;
        if (ctx.state === 'suspended') ctx.resume();
    }

    function setMuted(m) {
        muted = !!m;
        if (master) master.gain.value = muted ? 0 : 0.35;
        if (muted && music) music.pause();
        else playMusic();
        return muted;
    }

    function toggleMute() {
        return setMuted(!muted);
    }

    // The battle behind the title makes no noise.
    var hushed = false;
    function hush(on) { hushed = !!on; }

    function ready() {
        return ctx && ctx.state === 'running' && !muted && !hushed;
    }

    // Shared noise buffer (1s of white noise), created once.
    var noiseBuf = null;
    function noiseSource() {
        if (!noiseBuf) {
            noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            var data = noiseBuf.getChannelData(0);
            for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        }
        var src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        return src;
    }

    // Filtered noise burst: the body of every bang.
    function noiseBurst(startFreq, endFreq, dur, gain) {
        var t = ctx.currentTime;
        var src = noiseSource();
        var filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(startFreq, t);
        filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
        var g = ctx.createGain();
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(filter).connect(g).connect(master);
        src.start(t);
        src.stop(t + dur);
    }

    // Sine sweep: sub-bass boom / whistle blip.
    function sweep(startFreq, endFreq, dur, gain, type) {
        var t = ctx.currentTime;
        var osc = ctx.createOscillator();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(startFreq, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
        var g = ctx.createGain();
        g.gain.setValueAtTime(gain, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g).connect(master);
        osc.start(t);
        osc.stop(t + dur);
    }

    function playFire() {
        if (!ready()) return;
        noiseBurst(2500, 300, 0.18, 0.5);   // muzzle hiss
        sweep(220, 70, 0.15, 0.4, 'triangle'); // launch thump
    }

    // size: weapon blast radius (22..75). Bigger radius = deeper, longer boom.
    function playExplosion(size, isDirt) {
        if (!ready()) return;
        var k = Math.min(1.6, size / 45);
        if (isDirt) {
            noiseBurst(500, 60, 0.35, 0.6); // muffled earthy thud
            sweep(90, 40, 0.3, 0.5);
            return;
        }
        noiseBurst(1800 * k, 50, 0.5 + 0.45 * k, 0.9);      // blast crack + rumble
        sweep(120 * Math.max(0.8, k), 28, 0.55 + 0.4 * k, 0.8); // sub boom
        noiseBurst(6000, 900, 0.1, 0.35);                    // initial snap
        if (size > 90) { noiseBurst(320, 30, 3.2, 0.8); sweep(55, 18, 2.6, 0.8); } // and it goes on
    }

    function playSplit() {
        if (!ready()) return;
        sweep(900, 1600, 0.12, 0.25, 'square'); // MIRV separation blip
    }

    function playDrive() {
        if (!ready()) return;
        sweep(62, 48, 0.14, 0.16, 'sawtooth'); // one chug of the engine
        noiseBurst(350, 120, 0.1, 0.12);       // treads
    }

    function playBurn() {
        if (!ready()) return;
        noiseBurst(500 + Math.random() * 500, 120, 0.3, 0.24);              // roar
        if (Math.random() < 0.4) sweep(70, 35, 0.3, 0.2);                   // rumble
        if (Math.random() < 0.7) noiseBurst(6500, 2500, 0.03, 0.14);        // crackle
    }

    // how a hazard begins
    function playHazard(kind) {
        if (!ready()) return;
        if (kind === 'storm') noiseBurst(300, 60, 1.2, 0.5);
        if (kind === 'quake') { sweep(60, 24, 1.8, 0.9); noiseBurst(220, 40, 1.6, 0.8); }
        if (kind === 'twister') noiseBurst(900, 250, 0.9, 0.3);
        if (kind === 'hole') { sweep(30, 170, 0.6, 0.5); sweep(900, 60, 0.7, 0.15); }
        if (kind === 'frost') { noiseBurst(9000, 2500, 0.9, 0.3); sweep(2600, 900, 0.8, 0.08); }
        if (kind === 'flood') { noiseBurst(1400, 300, 1.6, 0.6); sweep(80, 45, 1.2, 0.4); }
        if (kind === 'volcano') { sweep(40, 70, 1.7, 0.8); noiseBurst(140, 260, 1.7, 0.8); }
        if (kind === 'swarm') { noiseBurst(3000, 800, 0.25, 0.4); sweep(300, 900, 0.4, 0.12, 'square'); }
        if (kind === 'beam') sweep(180, 1500, 1.1, 0.2);
        if (kind === 'piano') sweep(1900, 420, 1.7, 0.16);               // it whistles on the way down
        if (kind === 'meteors') { noiseBurst(180, 900, 1.4, 0.4); sweep(60, 110, 1.4, 0.3); }
        if (kind === 'swap') { sweep(300, 2400, 0.8, 0.14); sweep(2400, 300, 0.8, 0.14); }
    }

    // and how it goes on: a sound every so often, overlapping
    var EVERY = { storm: 0.16, quake: 0.13, twister: 0.12, hole: 0.14, frost: 0.2, flood: 0.15, volcano: 0.14, swarm: 0.09, beam: 0.1, piano: 9, meteors: 0.22, swap: 9 };
    function playHazardOn(hz, dt) {
        hz.soundT = (hz.soundT || 0) - dt;
        if (hz.soundT > 0 || !ready()) return;
        hz.soundT = EVERY[hz.kind];
        var s = hz.kind === 'twister' || hz.kind === 'hole' ? hz.strength : 1;
        if (hz.kind === 'storm') noiseBurst(5200, 3600, 0.3, 0.035); // rain
        if (hz.kind === 'quake') { noiseBurst(160 + Math.random() * 120, 40, 0.35, 0.5); sweep(48, 26, 0.3, 0.35); }
        if (hz.kind === 'twister') noiseBurst(500 + 500 * Math.abs(Math.sin(hz.t * 2.3)), 350, 0.34, 0.2 * s + 0.01);
        if (hz.kind === 'frost' && hz.t < 1.6) sweep(1800 + Math.random() * 2600, 1500, 0.08, 0.05); // crackling
        if (hz.kind === 'flood') noiseBurst(700 + Math.random() * 500, 350, 0.35, hz.t < 4.6 ? 0.26 : 0.1);
        if (hz.kind === 'volcano') { noiseBurst(170 + Math.random() * 80, 60, 0.4, 0.4); sweep(42, 30, 0.35, 0.3); }
        if (hz.kind === 'meteors' && hz.rocks.length) noiseBurst(1500, 260, 0.3, 0.22);
        if (hz.kind === 'swarm') sweep(230 + Math.random() * 160, 260, 0.12, 0.012 + 0.003 * hz.drones.length, 'sawtooth');
        if (hz.kind === 'beam' && hz.strength > 0) { sweep(110, 105, 0.2, 0.3 * hz.strength + 0.01, 'sawtooth'); noiseBurst(4200, 1500, 0.18, 0.2 * hz.strength + 0.01); }
        if (hz.kind === 'hole') { sweep(44 + Math.random() * 6, 36, 0.4, 0.4 * s + 0.01); noiseBurst(260, 90, 0.3, 0.12 * s + 0.01); }
    }

    function playThunder() {
        if (!ready()) return;
        noiseBurst(9000, 1200, 0.12, 0.8);  // crack
        noiseBurst(900, 45, 1.5, 0.8);      // roll
        sweep(90, 28, 1.1, 0.5);
    }

    function playDrill() {
        if (!ready()) return;
        sweep(95 + Math.random() * 20, 70, 0.1, 0.14, 'sawtooth');
        noiseBurst(600, 180, 0.1, 0.14);
    }

    function playFreeze() {
        if (!ready()) return;
        sweep(3200, 1400, 0.25, 0.12);
        noiseBurst(8000, 4000, 0.15, 0.25);
    }

    function playErupt() {
        if (!ready()) return;
        noiseBurst(500 + Math.random() * 300, 70, 0.45, 0.5);
        sweep(85, 35, 0.35, 0.45);
    }

    function playPop() {
        if (!ready()) return;
        noiseBurst(3500, 500, 0.09, 0.28);
        sweep(240, 90, 0.08, 0.16, 'square');
    }

    // the old machines let go
    function playLaunch(kind) {
        if (!ready()) return;
        if (kind === 'cannon') {
            noiseBurst(3200, 120, 0.35, 0.9);
            sweep(130, 34, 0.45, 0.9);
            noiseBurst(500, 60, 0.9, 0.4);
        } else if (kind === 'bow') {
            for (var i = 0; i < 4; i++) sweep(340 + Math.random() * 120, 120, 0.1 + 0.03 * i, 0.12, 'triangle');
            noiseBurst(4200, 1500, 0.7, 0.16);          // a flight of arrows
        } else if (kind === 'ballista') {
            sweep(210, 70, 0.16, 0.45, 'triangle');     // twang
            sweep(420, 140, 0.1, 0.2, 'sawtooth');
            noiseBurst(1800, 500, 0.14, 0.3);
        } else {
            sweep(90, 55, 0.22, 0.4, 'triangle');       // creak and slap of the arm
            noiseBurst(900, 200, 0.16, 0.5);
            noiseBurst(500, 900, 0.4, 0.12);            // swing
        }
    }

    function playThud(power) {
        if (!ready()) return;
        var k = Math.min(1, power / 300);
        noiseBurst(300 + 500 * (1 - k), 60, 0.1 + 0.25 * k, 0.1 + 0.6 * k);
        sweep(120 - 50 * k, 35, 0.1 + 0.2 * k, 0.08 + 0.6 * k);
    }

    // A dropped piano: most of the keys at once, and the strings after them.
    function playPiano() {
        if (!ready()) return;
        [55, 58.3, 73.4, 98, 104, 138.6, 185, 196, 277, 311, 415, 622].forEach(function (f, i) {
            sweep(f, f * 0.994, 1.6 + 1.6 / (1 + i * 0.4), 0.13, i % 3 ? 'triangle' : 'sawtooth');
        });
        noiseBurst(2600, 90, 0.5, 0.9);
        sweep(80, 30, 0.4, 0.8);
    }

    function playSqueak() {
        if (!ready()) return;
        sweep(720 + Math.random() * 160, 1900, 0.07, 0.2, 'sawtooth');
        var up = 1500 + Math.random() * 300;
        setTimeout(function () { if (ready()) sweep(up, 640, 0.13, 0.16, 'sawtooth'); }, 75);
    }

    function playZap() {
        if (!ready()) return;
        sweep(4200, 60, 0.4, 0.4, 'sawtooth');
        noiseBurst(9000, 500, 0.5, 0.6);
        sweep(70, 30, 0.6, 0.6);
    }

    function playSlide() {
        if (!ready()) return;
        noiseBurst(700 + Math.random() * 400, 240, 0.3, 0.14);
    }

    function playDeath() {
        if (!ready()) return;
        sweep(400, 45, 0.7, 0.5, 'sawtooth'); // falling whine
        noiseBurst(1200, 80, 0.6, 0.6);
    }

    SE.audio = {
        hush: hush,
        unlock: unlock,
        toggleMute: toggleMute,
        setMuted: setMuted,
        music: function () { return music; },
        playFire: playFire,
        playExplosion: playExplosion,
        playSplit: playSplit,
        playDrive: playDrive,
        playBurn: playBurn,
        playHazard: playHazard,
        playHazardOn: playHazardOn,
        playThunder: playThunder,
        playDrill: playDrill,
        playFreeze: playFreeze,
        playLaunch: playLaunch,
        playThud: playThud,
        playErupt: playErupt,
        playPop: playPop,
        playPiano: playPiano,
        playSqueak: playSqueak,
        playZap: playZap,
        playSlide: playSlide,
        playDeath: playDeath
    };
})(window.SE);
