// The painted battlefield: one WebGL2 picture in linear light, under the game's
// own canvas, which then only carries names, numbers and the aim. It reads the
// round (game.js) and never changes it. Without WebGL2 and half-float targets
// SE.paint.ok is false and the plain picture is drawn instead.
//
// Order of a frame: clouds, the still world (sky, mountains, ground) with the
// lights of everything that burns, scenery and grass, tanks and machines (3D,
// drawn into a sheet of tiles), shots and dirt, explosions as volumes, liquid
// and whatever bends the picture, fire, glow, the last pass.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    var W = 960, H = 600, G = SE.paintGlsl, M = SE.paintModels, T3 = M.math;
    var VIEW = 40;             // half width of a tile, in the units of the models
    var TILE = 384, COLS = 5, ROWS = 3;
    var FAR = [1500, 900];
    var BIT = 12;              // floats of one bit

    var gl = null, canvas = null, PR = {}, vao = null, TX = {}, RT = null, BUF = {}, MESH = {};
    var U = {};                // uniforms every pass may ask for
    var S = null;              // the round being shown, see ground()
    var fire = null;
    var time = 0, frameNo = 0, quality = 2, slowFrames = 0, fastFrames = 0, lastSize = '';
    var cols = new Float32Array(W * 3 * 4);
    var tanks = new Map();     // tank -> what only the picture remembers of it
    var bits = [], volumes = [], flashes = [], heats = [], rays = [], blows = [], splashes = [], pianos = [];
    var paths = [];            // where shots have been, for the ribbons behind them
    var shock = null, flash = 0, drift = 0, wind = 0, storm = { next: 3, t: 9, x: 480, path: null };
    var calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function rand(a, b) { return a + Math.random() * (b - a); }
    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function mix(a, b, k) { return a + (b - a) * k; }
    function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    function pin(i) { var n = Math.sin(i * 127.1 + 11.7) * 43758.5453; return n - Math.floor(n); }
    function times(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
    function big() { return SE.look.tankSize; } // tanks are drawn this much larger than the rules think
    // The metal in the fire, as in the shaders (firegl.js). 5: every blast draws its own.
    var FIRES = ['natural', 'copper', 'blue', 'violet', 'white', 'mixed'];
    function metal() { var k = FIRES.indexOf(SE.look.fire); return k === 5 ? 0 : k; }
    function hue(c, k) {
        if (!k) return c;
        var r = c[0], g = c[1], b = c[2];
        return k === 1 ? [b * 1.3 + g * 0.16, r, g * 0.42 + b * 0.3] : k === 2 ? [g * 0.2 + b * 0.5, g * 0.85 + r * 0.06, r * 1.25] : k === 3 ? [r * 0.72, g * 0.22 + b * 0.5, r * 1.05] : [r * 0.82, r * 0.87, r * 0.95];
    }
    function at(x) { var hm = S.hm; return hm[clamp(Math.round(x), 0, W - 1)]; }
    function slopeAt(x, r) { return (at(x + r) - at(x - r)) / (2 * r); }

    // ------------------------------------------------------------- WebGL

    function shader(type, src) {
        var s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
            var log = gl.getShaderInfoLog(s) || '', n = +(/ERROR: \d+:(\d+)/.exec(log) || [])[1];
            throw new Error(log + '\n' + src.split('\n').slice(Math.max(0, n - 2), n + 1).join('\n'));
        }
        return s;
    }

    // Samplers get a unit each at once, so that two kinds never share one.
    function program(name, vs, fs) {
        var id = gl.createProgram(), list = [], units = 0;
        gl.attachShader(id, shader(gl.VERTEX_SHADER, vs));
        try { gl.attachShader(id, shader(gl.FRAGMENT_SHADER, fs)); } catch (e) { throw new Error(name + ': ' + e.message); }
        gl.linkProgram(id);
        if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(id));
        gl.useProgram(id);
        for (var i = 0, n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i < n; i++) {
            var u = gl.getActiveUniform(id, i), loc = gl.getUniformLocation(id, u.name);
            var e = { name: u.name.replace(/\[0\]$/, ''), loc: loc, type: u.type, many: u.size > 1 };
            if (u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_3D) { e.unit = units++; gl.uniform1i(loc, e.unit); }
            list.push(e);
        }
        var at_ = {};
        list.forEach(function (u) { at_[u.name] = u; });
        return { id: id, list: list, at: at_ };
    }

    function put(u, v) {
        switch (u.type) {
            case gl.FLOAT: if (u.many) gl.uniform1fv(u.loc, v); else gl.uniform1f(u.loc, v); break;
            case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
            case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
            case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
            case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
            case gl.INT: gl.uniform1i(u.loc, v); break;
            default:
                gl.activeTexture(gl.TEXTURE0 + u.unit);
                gl.bindTexture(u.type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.tex || v);
        }
    }
    function use(name, extra) {
        var p = PR[name];
        gl.useProgram(p.id);
        for (var i = 0; i < p.list.length; i++) {
            var u = p.list[i], v = extra && extra[u.name] !== undefined ? extra[u.name] : U[u.name];
            if (v !== undefined && v !== null) put(u, v);
        }
        return p;
    }

    function texture(w, h, inner, format, type, filter, wrap, data) {
        var t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        if (w) gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data || null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
        return t;
    }
    function target(w, h, bytes) {
        w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
        var t = bytes ? texture(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR) : texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR);
        var f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no half-float targets');
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return { tex: t, fbo: f, w: w, h: h };
    }
    function drop(t) { if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } }
    function sheet(old, canvas2d, mips) { // a 2D canvas as a texture
        if (old) gl.deleteTexture(old);
        var t = texture(0, 0, 0, 0, 0, gl.LINEAR);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas2d);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        if (mips) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        return t;
    }
    function into(t) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
        gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
    }
    function full(name, to, extra) {
        into(to);
        use(name, extra);
        gl.bindVertexArray(vao);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function blend(on) {
        if (!on) { gl.disable(gl.BLEND); return; }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    // Instances of a quad (or a blade): `parts` attributes of four floats each.
    function batch(parts) {
        var b = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0, size: 0, parts: parts };
        gl.bindVertexArray(b.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
        for (var i = 0; i < parts; i++) {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, 4, gl.FLOAT, false, parts * 16, i * 16);
            gl.vertexAttribDivisor(i, 1);
        }
        gl.bindVertexArray(null);
        return b;
    }
    function fill(b, list) {
        b.n = list.length / (4 * b.parts);
        if (!b.n) return;
        var data = list instanceof Float32Array ? list : new Float32Array(list);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
        if (data.byteLength > b.size) { gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); b.size = data.byteLength; } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    }
    function instances(name, b, verts, extra) {
        if (!b.n) return;
        use(name, extra);
        gl.bindVertexArray(b.vao);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, verts, b.n);
    }

    function init(below) {
        if (canvas) return api.ok;
        canvas = document.createElement('canvas');
        canvas.id = 'paintCanvas';
        below.parentNode.insertBefore(canvas, below);
        canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); api.ok = false; canvas.style.display = 'none'; if (api.lost) api.lost(); });
        try {
            gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
            if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('no WebGL2 with float targets');
            vao = gl.createVertexArray();
            Object.keys(G.full).forEach(function (k) { PR[k] = program(k, G.VS, G.full[k]); });
            Object.keys(G.pair).forEach(function (k) { PR[k] = program(k, G.pair[k][0], G.pair[k][1]); });
            PR.bend = program('bend', G.VS, bendSource());
            noises();
            TX.cols = texture(W, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
            TX.water = texture(W, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
            TX.black = texture(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST, 0, new Uint8Array(4));
            BUF.back = batch(3); BUF.front = batch(3); BUF.over = batch(3); BUF.volume = batch(2); BUF.scenery = batch(3); BUF.stamp = batch(3); BUF.grass = batch(1);
            atlas();
            fire = SE.makeFireGl();
            fire.initInside(gl, W, H);
            blend(false);
            api.ok = true;
        } catch (e) {
            console.info('plain picture:', e.message);
            api.why = e.message;
            canvas.style.display = 'none';
        }
        return api.ok;
    }

    // The hazards of spectacle.js and the sea, brighter than 1 and seen through the camera.
    function bendSource() {
        return SE.spectacle.FS
            .replace('precision highp float;', 'precision highp float;\nprecision highp sampler2D;')
            .replace('vec3 scene(vec2 p) { return texture(uScene, vec2(p.x, FRAME.y - p.y) / FRAME).rgb; }',
                G.CAMERA + G.NOISE.replace(/float hash\([\s\S]*$/, '') + G.COLUMNS + 'uniform vec3 uSunCol, uAmbSea;\n' +
                'vec3 scene(vec2 p) { return texture(uScene, clamp(toScreen(p), 0.001, 0.999)).rgb; }\n' + G.SEA)
            .replace('vec2 p = vec2(vUv.x, 1.0 - vUv.y) * FRAME;', 'vec2 p = toWorld(vUv);')
            .replace('  if (holed) {\n    vec2 e = rot(0.17)', '  if (uSea.w > 0.5) col = seaOver(p, col);\n  if (holed) {\n    vec2 e = rot(0.17)')
            .replace('o = vec4(clamp(col, 0.0, 1.0) * cover, cover);', 'o = vec4(col, 1.0);');
    }

    function noises() {
        TX.n2 = texture(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, gl.REPEAT);
        var f = gl.createFramebuffer(), n = 96;
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, TX.n2, 0);
        gl.viewport(0, 0, 512, 512);
        gl.bindVertexArray(vao);
        use('noise2');
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, TX.n2);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        TX.n3 = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_3D, TX.n3);
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        ['S', 'T', 'R'].forEach(function (a) { gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + a], gl.REPEAT); });
        gl.viewport(0, 0, n, n);
        for (var z = 0; z < n; z++) {
            gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, TX.n3, 0, z);
            use('noise3', { uZ: (z + 0.5) / n });
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.deleteFramebuffer(f);
        U.uN2 = TX.n2;
        U.uN3 = TX.n3;
    }

    // The sheet the tanks are drawn into, with smooth edges.
    function atlas() {
        var w = TILE * COLS, h = TILE * ROWS;
        RT = RT || {};
        RT.atlas = target(w, h);
        var most = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), n = Math.min(4, most && most.length ? most[0] : 0);
        var f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, c);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
        gl.bindRenderbuffer(gl.RENDERBUFFER, d);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no smooth half-float target');
        RT.smooth = { fbo: f, w: w, h: h };
    }

    function mesh(name) {
        if (MESH[name]) return MESH[name];
        var data = new Float32Array(M.MAKE[name]()), m = { vao: gl.createVertexArray(), n: data.length / 6 };
        gl.bindVertexArray(m.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        [0, 1].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); });
        gl.bindVertexArray(null);
        return (MESH[name] = m);
    }

    // The targets that follow the size of the picture.
    function resize(px) {
        var w = Math.round(W * px), h = Math.round(H * px), key = w + 'x' + h;
        if (key === lastSize) return;
        lastSize = key;
        canvas.width = w;
        canvas.height = h;
        ['a', 'b', 'half', 'ray'].forEach(function (k) { drop(RT[k]); });
        (RT.down || []).concat(RT.up || []).forEach(drop);
        RT.a = target(w, h);
        RT.b = target(w, h);
        RT.half = target(w / 2, h / 2);
        RT.ray = target(w / 4, h / 4);
        RT.down = []; RT.up = [];
        for (var i = 0, k = 2; i < 6; i++, k *= 2) { RT.down.push(target(w / k, h / k)); if (i < 5) RT.up.push(target(w / k, h / k)); }
    }

    // ------------------------------------------------------------- a new round

    function lot(name, rng) {
        var v = SE.look[name], list = SE.rules.LOOKS[name].pick;
        // always one draw, so that a seed gives the same scenery whatever is chosen
        var r = rng(), any = list[Math.floor(r * (list.length - 1))][0];
        return v === 'random' ? any : v;
    }

    // r: {hm (with strata, sea and start), tanks, seed}
    function ground(r) {
        if (!api.ok) return;
        var rng = SE.mulberry32((r.seed || 1) * 7 + 3), th = SE.paintThemes;
        var weather = lot('weather', rng), sky = lot('sky', rng), kind = lot('ground', rng);
        if (SE.look.sky === 'random' && weather === 'aurora') sky = 'night';
        if (SE.look.sky === 'random' && SE.look.weather === 'random' && SE.look.ground === 'random' && rng() < 0.7) {
            var trio = th.TRIOS[Math.floor(rng() * th.TRIOS.length)];
            sky = trio[0]; weather = trio[1]; kind = trio[2];
        }
        // what came later is only dealt when the seed is dealt too, so that an old link shows its old picture
        var also = SE.mulberry32((r.seed || 1) * 13 + 5);
        if (SE.look.sky === 'random' && SE.look.weather === 'random' && SE.look.ground === 'random' && !SE.env.seed && also() < 0.42) {
            var more = th.MORE[Math.floor(also() * th.MORE.length)];
            sky = more[0]; weather = more[1]; kind = more[2];
        }
        if (r.first && SE.look.sky === 'random' && SE.look.weather === 'random' && SE.look.ground === 'random') { more = th.FIRST[(r.seed || 1) % th.FIRST.length]; sky = more[0]; weather = more[1]; kind = more[2]; }
        S = { hm: r.hm, seed: r.seed || 1, char: new Float32Array(W), flame: new Float32Array(W), go: new Float32Array(W), hour: th.START[sky], hourTo: th.START[sky], frogs: [], crows: [], old: [], sky: th.SKIES[sky], weather: th.WEATHERS[weather], land: th.GROUNDS[kind], names: { sky: sky, weather: weather, ground: kind },
            start: Float64Array.from(r.hm), grass: new Float32Array(W).fill(1), heat: new Float32Array(W), scenery: [] };
        tanks.clear();
        clean();
        storm = { next: rand(1.5, 4), t: 9, x: 480, path: null };
        light();
        fillColumns(null);
        // what is in the ground
        var amount = SE.look.relics, relics = SE.paintProps.buried(S.start, r.hm.strata, amount, rng, 2);
        TX.relic = sheet(TX.relic, relics.c.canvas);
        TX.relicH = sheet(TX.relicH, relics.h.canvas);
        // the ground itself
        var L = S.land, k = Math.min(2.5, 2);
        if (!RT.rough) {
            RT.rough = target(W * k, H * k);
            RT.g0 = target(W * k, H * k, true);
            RT.g1 = target(W * k, H * k, true);
            gl.bindFramebuffer(gl.FRAMEBUFFER, RT.g0.fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, RT.g1.tex, 0);
            RT.far = target(FAR[0], FAR[1]); RT.farWas = target(FAR[0], FAR[1]); RT.farNext = target(FAR[0], FAR[1]);
        }
        blend(false);
        Object.assign(U, { uKind: L.id, uSoilA: L.soil[0], uSoilB: L.soil[1], uRockA: L.rock[0], uRockB: L.rock[1], uVein: L.vein, uStone: L.stone, uSeed: [rng() * 900, rng() * 900],
            uTopA: L.top[0], uTopB: L.top[1], uTip: L.tip, uMagmaA: L.magma[0], uMagmaB: L.magma[1], uRelic: TX.relic, uRelicH: TX.relicH, uG0: RT.g0, uG1: RT.g1, uFar: RT.far });
        full('bakeHeight', RT.rough);
        gl.bindFramebuffer(gl.FRAMEBUFFER, RT.g0.fbo);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        full('bakeColour', RT.g0, { uHeight: RT.rough, uPx: k });
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
        mountains(rng);
        scenery(r, rng);
        blades(rng);
        crows();
        fire.reset();
        S.fresh = 6; // frames in which the clouds have no memory
    }

    function mountains(rng) {
        var L = S.land;
        S.farSeed = rng() * 40;
        TX.city = sheet(TX.city, SE.paintProps.town(rng));
        into(RT.far);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // in strips, so that a slow card does not choke on it
        for (var i = 0; i < 10; i++) { farStrip(RT.far, farLook(), i, 10); gl.flush(); }
        S.farAt = sunNow(); S.farJob = null; S.farMix = 1;
    }
    function farLook() {
        var L = S.land;
        return { uRockA: L.far[0], uRockB: L.far[1], uCap: L.cap, uCapLine: L.capLine, uTall: L.tall, uSeedM: S.farSeed, uHazeK: (S.sky.id === 8 ? 0.002 : 0.012) + (S.sky.id === 8 ? 0.01 : 0.05) * SE.look.haze, uCity: TX.city, uCityOn: L.town,
            uSunDir: U.uSunDir, uSunCol: U.uSunCol, uAmb: U.uAmb, uHaze: U.uHaze };
    }
    function farStrip(to, look, i, n) {
        into(to);
        use('mountains', look);
        gl.bindVertexArray(vao);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, Math.floor(FAR[1] * i / n), FAR[0], Math.ceil(FAR[1] / n) + 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
    }
    function sunNow() { return U.uSunDir.concat(U.uSunCol, U.uHaze); }
    // When the hour changes the mountains are lit again, a strip a frame, and the new light fades in.
    function farAgain(dt) {
        if (S.farMix < 1) { S.farMix = Math.min(1, S.farMix + dt / 1.6); return; }
        if (S.farJob) {
            farStrip(RT.farNext, S.farJob.look, S.farJob.i++, 36);
            if (S.farJob.i < 36) return;
            var was = RT.farWas;
            RT.farWas = RT.far; RT.far = RT.farNext; RT.farNext = was;
            U.uFar = RT.far;
            S.farAt = S.farJob.at; S.farJob = null; S.farMix = 0;
            return;
        }
        var d = 0, now = sunNow();
        now.forEach(function (v, i) { d += Math.abs(v - S.farAt[i]) * (i < 3 ? 1 : 0.7); });
        if (d > 0.12) { into(RT.farNext); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); S.farJob = { look: farLook(), at: now, i: 0 }; }
    }

    // What the sky, the weather and the sliders make of the light.
    function light() {
        var k = SE.look.day === 'still' ? S.sky : SE.paintThemes.skyAt(S.hour), w = S.weather, L = SE.look, dim = w.dim === undefined ? 1 : w.dim;
        var x = k.across === undefined ? 70 + 820 * L.sunSide : -40 + 1040 * k.across;
        var v = [(x - 480) / 520, clamp((470 - k.y) / 380, 0.16, 1.1), 0.42], len = Math.hypot(v[0], v[1], v[2]);
        Object.assign(U, {
            uZen: times(k.zen, mix(1, dim, 0.6)), uMid: times(k.mid, mix(1, dim, 0.7)), uHor: times(k.hor, mix(1, dim, 0.65)), uSunCol: times(k.sun, dim), uSun: [x, k.y, k.size, v[1]],
            uSunDir: [v[0] / len, v[1] / len, v[2] / len], uStars: k.stars, uSkyKind: k.id, uAmb: times(k.amb, mix(1, dim, 0.3)), uHaze: times(k.haze, mix(1, dim, 0.4)), uCloudAmb: k.cloud,
            uSun2: k.sun2 ? [960 - x * 0.8, k.sun2.y, k.sun2.size, 1] : [0, 0, 0, 0], uSun2Col: k.sun2 ? k.sun2.col : [0, 0, 0],
            uCover: L.clouds > 0 ? clamp(0.18 + 0.75 * L.clouds + w.cover, 0.05, 1) : (w.drops || w.flakes ? 0.5 : 0), uDark: w.dark, uHazeK: L.haze * (k.id === 8 ? 0.25 : 1.6), uFog: (w.fog || 0) * (0.55 + 0.45 * Math.min(1, L.haze * 1.6)), uHue: metal(), uFilm: Math.max(0, ['none', 'newsreel', 'comic', 'woodcut', 'night', 'heat', 'tape'].indexOf(L.film)), uAurora: w.aurora || 0, uSand: w.sand || 0,
            uWet: w.wet || 0, uSnowy: w.snowy || S.land.snowy || 0, uGlowK: L.glow, uAmbSea: k.amb, uDirt: S.land.dirt
        });
    }

    function scenery(r, rng) {
        var fallen = (SE.look.wrecks && r.fallen || []).slice(-6);
        var set = SE.paintProps.standing(S.names.ground, rng, 4, fallen), sheepCell = set.sheep, n = Math.round(SE.look.scenery * 30), i, tries = 0;
        var near = mix(1.15, 0.42, SE.look.scenery); // how much room each one gets
        TX.props = sheet(TX.props, set.ink.c.canvas, true);
        TX.propsH = sheet(TX.propsH, set.ink.h.canvas, true);
        S.cells = set.cells;
        var taken = (r.tanks || []).map(function (t) { return { x: t.x, w: 50 }; });
        function free(x, w) {
            return x > 14 && x < W - 14 && Math.abs(slopeAt(x, 7)) < 0.95 && !(S.hm.sea && at(x) > S.hm.sea.y - 4) && !taken.some(function (t) { return Math.abs(t.x - x) < (t.w + w) / 2; });
        }
        fallen.forEach(function (f, j) {
            var cell = set.cells[set.graves + j], best = null;
            for (var d = 0; d < 260 && best === null; d += 6) [1, -1].forEach(function (s) { if (best === null && free(f.x + s * d, 26)) best = f.x + s * d; });
            if (best === null) return;
            taken.push({ x: best, w: 26 });
            S.scenery.push({ c: set.graves + j, x: best, y: at(best), s: 1, flip: false, turn: (pin(j + f.x) - 0.5) * 0.22, burnt: 0, wait: 0 });
            // and what is left of the tank, next to it
            var wx = null;
            for (d = 30; d < 200 && wx === null; d += 7) [1, -1].forEach(function (s) { if (wx === null && free(best + s * d, 46)) wx = best + s * d; });
            if (wx === null || S.old.length > 3) return;
            taken.push({ x: wx, w: 50 });
            S.old.push({ x: wx, country: f.country, dir: pin(wx) < 0.5 ? 1 : -1, a: pin(wx + 3), y: at(wx) });
        });
        S.sheepCell = sheepCell; S.frogCell = set.frog;
        var sheep = SE.look.scenery > 0 ? 1 + Math.round(SE.look.scenery * 3) : 0;
        for (i = 0; i < n + sheep && tries < 900; tries++) {
            var c = i < n ? Math.floor(rng() * sheepCell) : sheepCell, cell = set.cells[c], x = rng() * W, s = 0.8 + 0.35 * rng(), flip = rng() < 0.5, lean = rng();
            if (!free(x, cell.w * s * near)) continue;
            taken.push({ x: x, w: cell.w * s * near });
            S.scenery.push({ c: c, x: x, y: at(x), s: s, flip: flip && !/sign|board|graves/.test(cell.name), turn: (lean - 0.5) * 0.12, burnt: 0, sheep: i >= n, plant: /oak|pine|dead|burnt|shroom|tendril|eye|lolly/.test(cell.name), wait: rng() * 9 });
            i++;
        }
    }

    function blades(rng) {
        var b = S.land.blade, n = Math.round(b[0]), list = new Float32Array(n * 4);
        for (var i = 0; i < n; i++) {
            var x = (i + rng()) / n * W, tuft = 0.45 + 1.1 * Math.pow(0.5 + 0.5 * Math.sin(x * 0.071 + 3 * Math.sin(x * 0.023)), 2);
            list.set([x, b[1] * tuft * (0.5 + 0.8 * rng()), rng(), i % 3 / 2], i * 4);
        }
        fill(BUF.grass, list);
        U.uTall = 1; U.uWide = b[2]; U.uTipGlow = b[3];
    }

    // The columns of the ground for the shaders, once a frame.
    function fillColumns(game) {
        var hm = S.hm, st = hm.strata, o = 0, x, flood = null, water = SE.spectacle.water;
        if (game) game.hazards.forEach(function (h) { if (h.kind === 'flood') flood = h; });
        for (x = 0; x < W; x++, o += 4) {
            if (Math.abs(hm[x] - S.start[x]) > 2.5) S.grass[x] = 0;
            cols[o] = hm[x];
            cols[o + 1] = (hm[Math.min(W - 1, x + 3)] - hm[Math.max(0, x - 3)]) / 6;
            cols[o + 2] = Math.max(S.char[x], game ? game.scorch[x] : 0);
            cols[o + 3] = S.grass[x];
        }
        for (x = 0; x < W; x++, o += 4) { cols[o] = st.mid[x]; cols[o + 1] = st.deep[x]; cols[o + 2] = game ? game.frost[x] : 0; cols[o + 3] = S.start[x]; }
        for (x = 0; x < W; x++, o += 4) { cols[o] = S.heat[x]; cols[o + 1] = flood ? water[x * 4] : 0; cols[o + 2] = flood ? water[x * 4 + 1] : 0; cols[o + 3] = 0; }
        gl.bindTexture(gl.TEXTURE_2D, TX.cols);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, 3, gl.RGBA, gl.FLOAT, cols);
        U.uCols = TX.cols;
    }

    // ------------------------------------------------------------- what happens

    function bit(o) {
        if (bits.length > 2600) bits.splice(0, 60);
        bits.push(Object.assign({ t: 0, vx: 0, vy: 0, size: 2, life: 1, seed: Math.random(), a: 0, va: 0, hot: 0 }, o));
    }

    // Something went off at x, y. kind: 'fire' (default), 'dirt', 'stone', 'small'
    // id: the weapon, for what only that one throws about.
    function blast(x, y, r, kind, id) {
        if (!api.ok || !S) return;
        var big = kind !== 'dirt' && kind !== 'stone' && r >= 68, dirt = kind === 'dirt' || kind === 'stone';
        var gy = x >= 0 && x < W ? at(x) : y, much = SE.look.debris, i, a, v, mh = SE.look.fire === 'mixed' ? Math.floor(Math.random() * 5) : metal();
        volumes.push({ x: x, y: Math.min(y, gy) + (big ? r * 0.2 : dirt ? 4 : r * 0.12), r: big ? r * 0.94 : Math.max(16, r) * (dirt ? 1.35 : 1.5), t: 0, kind: big ? 1 : dirt ? 2 : 0,
            hue: mh, seed: Math.random(), speed: big ? 0.95 : clamp(Math.sqrt(46 / Math.max(14, r)), 0.75, 1.5), life: big ? 9 : 2.7 });
        if (volumes.length > G.VOLUMES) volumes.shift();
        if (!dirt) flashes.push({ x: x, y: y - r * 0.4, z: 40 + r * 0.5, reach: 90 + r * (big ? 8 : 6), col: hue([3.6, 1.7, 0.62], mh), k: big ? 3.2 : 1.7, t: 0, life: big ? 4.5 : 0.75, rise: big ? r * 0.5 : 0 });
        heats.push({ x: x, y: y - r * 0.6, r: r * 2.1, k: dirt ? 0 : 1, t: 0, life: big ? 6 : 1.8 });
        blows.push({ x: x, y: y, r: 0, speed: 380 + r * 3, reach: 40 + r * 4, push: clamp(r / 34, 0.4, 2.4), t: 0 });
        if (r > 28) shock = { x: x, y: y, t: 0, k: clamp(r / 60, 0.4, 1.5) };
        if (big && !calm) flash = Math.max(flash, clamp(r / 150, 0.4, 0.7));
        SE.spectacle.ring(x, y, clamp(r * 0.11, 2, 13), 0.45 + r * 0.005);
        // hot rock at the bottom of the hole
        for (i = Math.max(0, Math.ceil(x - r)); i <= Math.min(W - 1, x + r); i++) {
            var u = 1 - Math.abs(i - x) / r;
            if (!dirt) S.heat[i] = Math.min(1, S.heat[i] + Math.pow(u, 0.6) * clamp(r / 45, 0.35, 1));
        }
        // the ground flies
        var L = S.land, n = Math.round(clamp(r * 1.6, 12, 170) * much);
        for (i = 0; i < n; i++) {
            a = -Math.PI / 2 + (Math.random() + Math.random() - 1) * 1.15;
            v = (90 + r * 3.6) * (0.35 + 0.85 * Math.random());
            bit({ k: 'clod', x: x + rand(-0.5, 0.5) * r, y: gy - rand(0, 5), vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(0.8, 1.9) * (Math.random() < 0.12 ? 2.1 : 1) * clamp(0.75 + r / 130, 0.8, 1.6),
                life: rand(3, 8), col: times(L.dirt, rand(0.5, 1.4)), a: rand(0, 6), va: rand(-14, 14), hot: !dirt && Math.random() < 0.3 ? rand(0.4, 1) : 0, tail: Math.random() < 0.13 });
        }
        for (i = 0; i < (dirt ? 0 : Math.round(r * 1.1 * much)); i++) {
            a = rand(-Math.PI, 0);
            v = (120 + r * 4.5) * Math.random();
            bit({ k: 'ember', x: x, y: y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(0.6, 1.5), life: rand(0.5, big ? 4.5 : 1.9), col: hue([3.2, rand(0.8, 1.5), 0.22], mh) });
        }
        for (i = 0; i < Math.round((dirt ? 9 : 5) * much * clamp(r / 40, 0.5, 2.5)); i++) {
            bit({ k: 'smoke', x: x + rand(-0.7, 0.7) * r, y: gy - rand(0, 8), vx: rand(-1, 1) * r * 1.4, vy: -rand(4, 26), size: rand(0.18, 0.36) * r + 4, life: rand(1.6, 4.5), col: dirt ? times(L.dirt, 1.1) : mixed([0.10, 0.09, 0.085], L.dirt, 0.4), va: rand(-0.4, 0.4), dense: 0.5 });
        }
        if (S.hm.sea && gy > S.hm.sea.y) splash(x, r);
        if (id) flavour(id, x, y, r, gy, much, mh);
        startle(x, y, r);
        // what stood there
        S.scenery.forEach(function (q) {
            var dx = q.x - x, d = Math.hypot(dx, q.y - 8 - y);
            if (q.sheep) {
                if (d < r * 1.9 + 14) { // sheep are made of something else
                    q.fly = { vx: (dx >= 0 ? 1 : -1) * rand(40, 100 + r), vy: -rand(170, 230 + r * 1.5), va: rand(-11, 11) };
                    q.burnt = Math.min(0.55, q.burnt + 0.25);
                }
                return;
            }
            if (d < r * 1.08 && !dirt) {
                q.gone = true;
                var cell = S.cells[q.c];
                for (i = 0; i < 12 * much; i++) bit({ k: 'clod', x: q.x + rand(-0.4, 0.4) * cell.w, y: q.y - rand(0, cell.h), vx: dx * 2 + rand(-120, 120), vy: -rand(60, 260), size: rand(0.9, 2.2), life: rand(2, 6), col: q.plant ? [0.13, 0.08, 0.04] : [0.33, 0.24, 0.18], a: rand(0, 6), va: rand(-16, 16), hot: rand(-0.5, 0.8), long: Math.random() < 0.5 });
            } else if (d < r * 2.2) {
                q.shove = (dx >= 0 ? 1 : -1) * (1 - d / (r * 2.2)) * (q.plant ? 0.75 : 0.4);
                if (!dirt) q.burnt = Math.max(q.burnt, 1.25 - d / (r * 2.2) * 1.1);
                if (q.plant && !dirt && d < r * 1.7) q.flames = rand(3, 7);
            }
        });
        for (i = Math.max(0, Math.floor(x - r * 1.35)); i <= Math.min(W - 1, x + r * 1.35); i++) if (!dirt) S.grass[i] *= smooth(r * 0.9, r * 1.35, Math.abs(i - x));
        if (!dirt) { kindle(x - r * 1.4 - 2); kindle(x + r * 1.4 + 2); }
    }
    // What only this weapon throws about.
    function flavour(id, x, y, r, gy, much, mh) {
        var i, a, v, n;
        function ring(n, speed, size, col, life) { // sparks all round, like a firework
            for (i = 0; i < n * much; i++) { a = i / n * 6.283 + rand(-0.06, 0.06); v = speed * rand(0.82, 1.05); bit({ k: 'ember', x: x, y: y - 5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: size, life: life * rand(0.7, 1.2), col: hue(col, mh) }); }
        }
        if (id === 'babyMissile') ring(26, 250, 0.8, [3.4, 2.6, 1.3], 0.5);
        else if (id === 'mirv') { ring(34, 330, 1.1, [3.2, 1.9, 0.5], 0.9); ring(18, 190, 1.4, [3.2, 0.7, 0.2], 1.3); }
        else if (id === 'roller') for (i = 0; i < 70 * much; i++) { a = Math.random() < 0.5 ? 1 : -1; bit({ k: 'ember', x: x, y: gy - 3, vx: a * rand(80, 460), vy: -rand(5, 90), size: rand(0.8, 1.4), life: rand(0.4, 1.2), col: hue([3.3, 1.5, 0.4], mh) }); }
        else if (id === 'mole') { // earth straight up, out of the shaft
            for (i = 0; i < 130 * much; i++) bit({ k: 'clod', x: x + rand(-7, 7), y: gy - rand(0, 6), vx: rand(-46, 46), vy: -rand(140, 470), size: rand(0.9, 2.6), life: rand(4, 8), col: times(S.land.dirt, rand(0.5, 1.3)), a: rand(0, 6), va: rand(-12, 12), tail: Math.random() < 0.22 });
        } else if (id === 'duck') {
            for (i = 0; i < 46 * Math.max(0.4, much); i++) { a = rand(-3.1, 0); v = rand(20, 170); bit({ k: 'bubble', x: x, y: y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(2, 8.5), life: rand(2.5, 6.5) }); }
            for (i = 0; i < 40 * much; i++) bit({ k: 'clod', x: x, y: y - 6, vx: rand(-230, 230), vy: -rand(60, 330), size: rand(1, 2.4), life: rand(4, 8), col: i % 7 ? [1.0, 0.62, 0.015] : [0.95, 0.22, 0.01], a: rand(0, 6), va: rand(-18, 18) });
        } else if (id === 'kangaroo') for (i = 0; i < 9; i++) bit({ k: 'smoke', x: x + (i - 4) * 6, y: gy - 1, vx: (i - 4) * 26, vy: -5, size: 6, life: 1.4, col: times(S.land.dirt, 1.3), dense: 0.6 });
        else if (id === 'powderKeg') {
            for (i = 0; i < 24 * much; i++) bit({ k: 'clod', x: x, y: y - 5, vx: rand(-260, 260), vy: -rand(80, 380), size: rand(1.8, 3.4), long: true, life: rand(5, 9), col: i % 5 ? [0.30, 0.15, 0.06] : [0.08, 0.08, 0.09], a: rand(0, 6), va: rand(-16, 16), hot: rand(-0.3, 0.6) });
            for (i = 0; i < 26 * much; i++) bit({ k: 'smoke', x: x + rand(-20, 20), y: y - rand(0, 20), vx: rand(-70, 70), vy: -rand(12, 60), size: rand(9, 18), life: rand(3, 6.5), col: [0.05, 0.048, 0.05], va: rand(-0.4, 0.4), dense: 0.6 });
        } else if (id === 'bigNuke' || id === 'tsar') { // the ring of cloud a great pressure wave leaves, then ash for a while
            S.fallout = { x: x, r: r * 2.6, t: 0, life: id === 'tsar' ? 16 : 10 };
            S.ring = { x: x, y: y - r * 0.9, t: 0, r: r };
        }
    }

    // ---- fire in the grass: it runs before the wind and eats what grows there. It hurts nobody.
    function tinder() {
        var w = S.weather;
        return SE.paintThemes.BURNS[S.names.ground] * (w.wet ? 0.2 : 1) * (w.snowy ? 0.2 : 1);
    }
    function kindle(x, budget) {
        x = Math.round(x);
        if (x < 0 || x >= W || !(SE.look.wildfire > 0) || tinder() < 0.05 || S.grass[x] < 0.3 || S.flame[x] > 0 || (S.hm.sea && at(x) > S.hm.sea.y)) return;
        S.flame[x] = 0.2;
        S.go[x] = budget || 8 + 250 * SE.look.wildfire * SE.look.wildfire * tinder();
    }
    function wildfire(dt, game, much) {
        var x, f, t = tinder(), any = false;
        if (game) game.fires.forEach(function (fr) { for (x = fr.lo; x <= fr.hi; x += 7) if (fr.fuel[x] > SE.fire.LIT) { kindle(fr.lo - 3); kindle(fr.hi + 3); break; } });
        for (x = 0; x < W; x++) {
            f = S.flame[x];
            if (f <= 0) continue;
            any = true;
            S.grass[x] = Math.max(0, S.grass[x] - dt * 0.38);
            S.char[x] = Math.min(1, S.char[x] + dt * 0.7);
            S.flame[x] = S.grass[x] > 0.06 ? Math.min(1, f + dt * 2.6) : Math.max(0, f - dt * 0.8);
            if (S.go[x] > 1) for (var s = -1; s <= 1; s += 2) {
                var n = x + s;
                if (n < 0 || n >= W || S.flame[n] > 0 || S.grass[n] < 0.3 || Math.random() > dt * 24 * t * clamp(1 + s * wind * 0.09, 0.12, 2.2)) continue;
                if (S.hm.sea && at(n) > S.hm.sea.y) continue;
                S.flame[n] = 0.12;
                S.go[n] = S.go[x] - 1;
            }
            if (Math.random() < dt * 0.34 * much * f) bit({ k: 'smoke', x: x, y: at(x) - 9, vx: wind * 2, vy: -rand(16, 34), size: rand(3, 7), life: rand(1.6, 3.4), col: [0.11, 0.10, 0.095], va: rand(-0.5, 0.5), dense: 0.36 });
            if (Math.random() < dt * 0.45 * much * f) bit({ k: 'ember', x: x, y: at(x) - 6, vx: rand(-15, 15) + wind * 3, vy: -rand(40, 110), size: 0.7, life: rand(0.5, 1.6), col: hue([3.2, 1.1, 0.2], metal()) });
        }
        S.burning = any;
        if (any) S.scenery.forEach(function (q) { if (q.plant && !(q.flames > 0) && q.burnt < 0.6 && S.flame[clamp(Math.round(q.x), 0, W - 1)] > 0.7) { q.flames = rand(3, 6); } });
        var o = S.fallout;
        if (o) { o.t += dt; if (o.t > o.life) S.fallout = null; else if (o.t > 1.5 && Math.random() < dt * 34 * much) bit({ k: 'ash', x: o.x + rand(-1, 1) * o.r, y: rand(20, 170), vy: rand(22, 40), size: rand(0.8, 1.9), life: 12, col: [0.42, 0.40, 0.39] }); }
        if (S.ring) { S.ring.t += dt; if (S.ring.t > 1.5) S.ring = null; }
    }

    // ---- frogs. Nobody has explained them.
    function frogs(dt) {
        var want = S.weather.frogs || 0, g = 420 * Math.max(0.12, SE.env.gravity), i;
        while (S.frogs.length < want) S.frogs.push({ x: rand(10, W - 10), y: -rand(10, 900), vx: 0, vy: 0, a: rand(0, 6), va: rand(-7, 7), flip: Math.random() < 0.5, s: rand(0.75, 1.25), air: true, wait: 0, age: 0 });
        S.frogs.length = Math.min(S.frogs.length, want);
        for (i = 0; i < S.frogs.length; i++) {
            var f = S.frogs[i];
            if (f.air) {
                f.vy = Math.min(230, f.vy + g * dt * (f.hop ? 1 : 0.6));
                f.x += (f.vx + (f.hop ? 0 : wind * 3)) * dt; f.y += f.vy * dt; f.a += f.hop ? 0 : f.va * dt;
                if (f.x < 4 || f.x > W - 4) { f.x = clamp(f.x, 4, W - 4); f.vx = -f.vx; f.flip = !f.flip; }
                if (f.vy > 0 && f.y >= at(f.x)) {
                    var sea = S.hm.sea;
                    if (sea && at(f.x) > sea.y + 2) splash(f.x, 5);
                    f.y = at(f.x);
                    if (!f.hop && f.vy > 150) { f.vy = -90; f.hop = true; f.vx = rand(-25, 25); f.va = 0; f.a = rand(-0.4, 0.4); } else { f.air = false; f.hop = false; f.a = 0; f.wait = rand(0.5, 3); f.vx = 0; }
                }
            } else {
                f.y = at(f.x); f.wait -= dt; f.age += dt;
                if (f.wait < 0) { f.air = f.hop = true; f.a = 0; if (Math.random() < 0.25) f.flip = !f.flip; f.vx = (f.flip ? -1 : 1) * rand(24, 52); f.vy = -rand(90, 150) * Math.sqrt(Math.max(0.3, SE.env.gravity)); }
                if (f.age > 14 && Math.random() < dt * 0.3) Object.assign(f, { x: rand(10, W - 10), y: -rand(20, 300), vx: 0, vy: 0, va: rand(-7, 7), air: true, hop: false, age: 0 });
            }
        }
    }

    // ---- crows: they sit on what is left, and leave when it bangs
    function crows() {
        var n = Math.round(14 * SE.look.crows);
        S.crows = [];
        for (var i = 0; i < n; i++) S.crows.push({ x: rand(0, W), y: rand(110, 260), vx: rand(-40, 40), vy: 0, ph: rand(0, 6), s: rand(0.85, 1.2), up: rand(1, 7), perch: null, to: null, wait: 0 });
    }
    function roost() { // somewhere to sit: a wreck before anything else
        var list = [];
        tanks.forEach(function (m) { if (m.dead && m.burn < 6) list.push([m.x, 15, null]); });
        S.old.forEach(function (o) { list.push([o.x, 11, null]); });
        if (!list.length || Math.random() < 0.45) S.scenery.forEach(function (q) { if (!q.sheep && !(q.flames > 0)) list.push([q.x, S.cells[q.c].h * q.s - (q.plant ? 7 : 3), q]); });
        return list.length ? list[Math.floor(Math.random() * list.length)] : null;
    }
    function startle(x, y, r) {
        S.crows.forEach(function (c) {
            if (Math.hypot(c.x - x, c.y - y) > 130 + r * 5) return;
            c.perch = null; c.to = null; c.up = rand(3.5, 9);
            c.vx = (c.x > x ? 1 : -1) * rand(70, 150); c.vy = -rand(50, 120);
        });
        S.frogs.forEach(function (f) { if (Math.hypot(f.x - x, f.y - y) < r * 1.8 + 12) { f.air = true; f.hop = false; f.vx = (f.x > x ? 1 : -1) * rand(40, 160); f.vy = -rand(170, 330); f.va = rand(-12, 12); f.y -= 2; } });
    }
    function fly(dt) {
        if (S.crows.length !== Math.round(14 * SE.look.crows)) crows();
        S.crows.forEach(function (c, i) {
            if (c.perch) {
                c.wait -= dt;
                var q = c.perch[2];
                c.y = at(c.x) - c.perch[1];
                if (c.wait < 0 || (q && (q.gone || q.flames > 0 || q.shove))) { c.perch = null; c.up = rand(2, 6); c.vy = -40; c.vx = rand(-60, 60); }
                return;
            }
            c.up -= dt;
            if (c.up < 0 && !c.to) { var to = roost(); if (to) c.to = [to[0] + rand(-6, 6), to[1], to[2]]; else c.up = 3; }
            var tx, ty;
            if (c.to) { tx = c.to[0]; ty = at(tx) - c.to[1]; if (Math.abs(tx - c.x) < 5 && Math.abs(ty - c.y) < 6) { c.perch = c.to; c.x = tx; c.to = null; c.wait = rand(5, 22); return; } if (Math.abs(tx - c.x) > 60) ty -= 40; }
            else { var a = time * 0.5 + i * 0.9; tx = 480 + 330 * Math.sin(time * 0.07 + 1) + 90 * Math.cos(a); ty = 175 + 45 * Math.sin(a * 1.3); }
            var dx = tx - c.x, dy = ty - c.y, l = Math.hypot(dx, dy) || 1, v = c.to ? Math.min(85, 22 + l * 1.4) : 75;
            c.vx += (dx / l * v - c.vx) * dt * (c.to ? 3 : 1.1) + wind * dt * 2; c.vy += (dy / l * v - c.vy) * dt * (c.to ? 3 : 1.1);
            c.x += c.vx * dt; c.y = Math.min(c.y + c.vy * dt, at(c.x) - 5);
            c.ph += dt * (c.vy < 8 ? 15 : 6);
        });
    }
    function drawCrows(list) {
        var K = [0.010, 0.010, 0.014];
        S.crows.forEach(function (c) {
            var s = c.s, x = c.x, y = c.y, d;
            if (c.perch) {
                d = Math.sin(c.ph + c.x) > 0 ? 1 : -1; var peck = Math.max(0, Math.sin(time * 1.1 + c.ph * 5) - 0.86) * 14;
                stroke(list, x - d * 4.6 * s, y + 0.4 * s, x + d * 1.8 * s, y - 2.8 * s, 3.1 * s, K, 1);
                stroke(list, x + d * 2.4 * s, y - 4.3 * s + peck, x + d * 2.7 * s, y - 4.2 * s + peck, 2.6 * s, K, 1);
                stroke(list, x + d * 3.6 * s, y - 4.2 * s + peck, x + d * 5.6 * s, y - 3.7 * s + peck, 0.8 * s, [0.03, 0.028, 0.026], 1);
                stroke(list, x - 0.4 * s, y - 0.6, x - 0.6 * s, y + 2, 0.6, K, 1);
                return;
            }
            d = c.vx >= 0 ? 1 : -1;
            var f = Math.sin(c.ph), w = 8.2 * s, up = f * 5.6 * s, el = f * 2.2 * s;
            stroke(list, x - d * 4.8 * s, y, x + d * 3.6 * s, y - 0.3, 3.1 * s, K, 1); stroke(list, x + d * 3.4 * s, y - 0.5, x + d * 5.4 * s, y - 0.2, 1.3 * s, K, 1);
            stroke(list, x - 0.5, y, x - d * 1.6 * s - w * 0.5, y - el - 1.2, 3.1 * s, K, 1); stroke(list, x - d * 1.6 * s - w * 0.5, y - el - 1.2, x - d * 3 * s - w * 0.85, y - up, 2.1 * s, K, 1);
            stroke(list, x + 0.5, y, x - d * 0.6 * s + w * 0.45, y - el - 1.4, 3.1 * s, K, 1); stroke(list, x - d * 0.6 * s + w * 0.45, y - el - 1.4, x - d * 2.2 * s + w * 0.8, y - up - 0.6, 2.1 * s, K, 1);
        });
    }

    // ---- where a shot has been
    function trace(p) {
        var how = SE.look.trails;
        if (how !== 'light' && how !== 'rainbow' && how !== 'chalk') return;
        if (p.path === undefined) {
            if (paths.length > 26) { p.path = null; return; }
            p.path = { pts: [], t: 0, end: false, shot: p, hue: Math.random() };
            paths.push(p.path);
        }
        if (!p.path) return;
        var l = p.path.pts, last = l[l.length - 1];
        if (last && Math.hypot(last[0] - p.x, last[1] - p.y) < 7) return;
        if (l.length < 420) l.push([p.x, p.y - 5 * Math.exp(-(p.t || 0) * 9)]);
    }
    var BOW = [[2.2, 0.10, 0.06], [2.4, 0.85, 0.05], [2.1, 1.8, 0.08], [0.12, 1.7, 0.22], [0.08, 0.55, 2.5], [0.95, 0.18, 2.1]];
    function drawPaths(list, game) {
        var how = SE.look.trails;
        paths.forEach(function (p) {
            if (!p.end && (!game || game.projectiles.indexOf(p.shot) < 0)) p.end = true;
            var n = p.pts.length, k = p.end && how !== 'chalk' ? clamp(1 - p.t / 2.6, 0, 1) : 1, i, j;
            for (i = 1; i < n; i++) {
                var a = p.pts[i - 1], b = p.pts[i];
                if (Math.abs(a[0] - b[0]) > 90) continue; // it left on one side and came back on the other
                if (how === 'chalk') { if (i % 2) stroke(list, a[0], a[1], b[0], b[1], 1.5, [1.1, 1.05, 0.9], 0.75); continue; }
                var u = 0.25 + 0.75 * i / n, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
                if (how === 'light') {
                    var c = hue([2.6, 1.2, 0.35], metal());
                    stroke(list, a[0], a[1], b[0], b[1], 1.5 + 1.4 * u, [mix(c[0], 3, 0.5), mix(c[1], 3, 0.5), mix(c[2], 3, 0.5)], 1, u * k * 0.9);
                    stroke(list, a[0], a[1], b[0], b[1], 9 * u, c, 0.55, u * k * 0.4 * U.uGlowK);
                } else for (j = 0; j < 6; j++) { var o = (j - 2.5) * 1.9 * (ny > 0 ? 1 : -1) * -1; stroke(list, a[0] + nx * o, a[1] + ny * o, b[0] + nx * o, b[1] + ny * o, 2.5, BOW[j], 0.9, 0.42 * u * k); }
            }
        });
    }

    function mixed(a, b, k) { return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; }

    function splash(x, r) {
        if (!S || !S.hm.sea) return;
        var sea = S.hm.sea, col = sea.kind === 'lava' ? [1.0, 0.24, 0.03] : sea.kind === 'acid' ? [0.42, 0.85, 0.10] : [0.62, 0.80, 0.90];
        splashes.push({ x: x, t: 0, k: clamp(r / 9, 0.8, 5) });
        if (splashes.length > 4) splashes.shift();
        for (var i = 0; i < clamp(r * 2, 14, 90) * SE.look.debris; i++) {
            var a = -Math.PI / 2 + rand(-0.7, 0.7), v = rand(60, 120 + r * 4);
            bit({ k: 'drop', x: x + rand(-0.4, 0.4) * r, y: sea.y - 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(0.8, 2), life: 2.4, col: col, glow: sea.kind === 'lava' ? 2.4 : 0 });
        }
    }

    // Other things worth a picture. what: 'shot', 'crash', 'squeak', 'swap', 'bolt', 'hit'
    function event(what, o) {
        if (!api.ok || !S) return;
        var i;
        if (what === 'shot') {
            var m = o.tank.muzzle(), a = o.tank.angle * Math.PI / 180, cx = Math.cos(a), cy = -Math.sin(a), mem = tanks.get(o.tank);
            var far = 26.8 * big() - 15.5, px = m.x + cx * far, py = m.y - 5 + cy * far, old = o.tank.weapon().old;
            if (mem) mem.recoil = 1;
            paths = [];
            if (old && old !== 'cannon') return;
            flashes.push({ x: px, y: py, z: 30, reach: 190, col: [3.4, 1.9, 0.8], k: 1.3, t: 0, life: 0.16 });
            volumes.push({ x: px + cx * 7, y: py + cy * 7 + 7, r: 10, t: 0.03, kind: 0, seed: Math.random(), speed: 2.2, life: 1.1 });
            for (i = 0; i < 16; i++) { var v = rand(20, 260); bit({ k: 'smoke', x: px, y: py, vx: cx * v + rand(-20, 20), vy: cy * v + rand(-20, 14), size: rand(2.5, 6), life: rand(0.4, 1.4), col: [0.42, 0.40, 0.38], va: rand(-1, 1), dense: 0.35 }); }
            for (i = 0; i < 12; i++) bit({ k: 'ember', x: px, y: py, vx: cx * rand(60, 420) + rand(-50, 50), vy: cy * rand(60, 420) + rand(-50, 50), size: 0.8, life: rand(0.1, 0.45), col: [3.4, 1.7, 0.5] });
        } else if (what === 'crash') { // the piano comes apart, in key
            for (i = 0; i < 88; i++) bit({ k: 'clod', x: o.x + rand(-20, 20), y: o.y - rand(2, 18), vx: rand(-210, 210), vy: -rand(80, 380), size: rand(1.1, 2.4), long: true, life: rand(4, 9), col: i % 3 ? [0.80, 0.78, 0.70] : [0.012, 0.012, 0.014], a: rand(0, 6), va: rand(-18, 18) });
            for (i = 0; i < 26; i++) bit({ k: 'clod', x: o.x + rand(-20, 20), y: o.y - rand(2, 18), vx: rand(-260, 260), vy: -rand(60, 300), size: rand(2, 4.6), long: Math.random() < 0.6, life: rand(4, 9), col: [0.016, 0.013, 0.012], a: rand(0, 6), va: rand(-12, 12) });
            for (i = 0; i < 17; i++) bit({ k: 'page', x: o.x + rand(-14, 14), y: o.y - 14, vx: rand(-160, 160), vy: -rand(150, 420), size: rand(3.6, 5), life: rand(6, 11), a: rand(-0.6, 0.6), va: rand(-1.4, 1.4) });
            for (i = 0; i < 12; i++) bit({ k: 'smoke', x: o.x + rand(-20, 20), y: o.y, vx: rand(-90, 90), vy: -rand(6, 40), size: rand(7, 15), life: rand(1, 2.4), col: times(S.land.dirt, 1.1), va: rand(-0.5, 0.5), dense: 0.5 });
        } else if (what === 'swap') {
            [o.a, o.b].forEach(function (t) {
                flashes.push({ x: t.x, y: t.y - 10, z: 50, reach: 230, col: [0.8, 0.9, 3.4], k: 1.6, t: 0, life: 0.8 });
                for (i = 0; i < 46; i++) { var g = rand(0, 6.28), q = rand(30, 190); bit({ k: 'ember', x: t.x, y: t.y - 8, vx: Math.cos(g) * q, vy: Math.sin(g) * q, size: rand(0.7, 1.5), life: rand(0.4, 1.2), col: [0.9, 1.1, 3.4] }); }
            });
        } else if (what === 'bolt') {
            flashes.push({ x: o.x, y: o.y - 30, z: 50, reach: 420, col: [1.5, 1.9, 3.6], k: 2.4, t: 0, life: 0.35 });
        } else if (what === 'hit') { // sparks off the armour
            for (i = 0; i < clamp(o.dmg * 0.7, 5, 30); i++) bit({ k: 'ember', x: o.tank.x + rand(-12, 12), y: o.tank.y - rand(0, 14), vx: rand(-150, 150), vy: -rand(20, 220), size: 0.8, life: rand(0.2, 0.7), col: [3.4, 2.1, 0.8] });
        } else if (what === 'splash') splash(o.x, o.r);
    }

    function clean() {
        bits = []; volumes = []; flashes = []; heats = []; rays = []; blows = []; splashes = []; pianos = []; paths = [];
        shock = null; flash = 0;
    }
    // A new turn: three hours later, if that is wanted.
    function turn() { if (S && SE.look.day === 'turns') S.hourTo += 0.125; }

    // The picture's own memory of the battlefield, to show a shot again and then go on.
    // list: the tanks of the round, by whose places in it the memory is kept.
    function save(list) {
        if (!api.ok || !S) return null;
        var copy = function (q) { var o = Object.assign({}, q); ['fly', 'pop'].forEach(function (k) { if (o[k]) o[k] = Object.assign({}, o[k]); }); return o; };
        return { grass: S.grass.slice(), heat: S.heat.slice(), char: S.char.slice(), flame: S.flame.slice(), go: S.go.slice(), scenery: S.scenery.map(copy), frogs: S.frogs.map(copy), crows: S.crows.map(copy),
            hour: S.hour, hourTo: S.hourTo, paths: paths, tanks: list.map(function (t) { var m = tanks.get(t); return m && copy(m); }) };
    }
    function load(o, hm, list) {
        if (!api.ok || !S || !o) return;
        var again = function (q) { return Object.assign({}, q); };
        clean();
        S.hm = hm;
        ['grass', 'heat', 'char', 'flame', 'go'].forEach(function (k) { S[k] = o[k].slice(); });
        S.scenery = o.scenery.map(again); S.frogs = o.frogs.map(again); S.crows = o.crows.map(again);
        S.hour = o.hour; S.hourTo = o.hourTo; S.ring = S.fallout = null;
        paths = o.paths.filter(function (p) { return p.end; });
        tanks.clear();
        list.forEach(function (t, i) { if (o.tanks[i]) tanks.set(t, again(o.tanks[i])); });
        fire.reset();
    }

    // ------------------------------------------------------------- time

    function memory(t) {
        var m = tanks.get(t);
        if (!m) {
            m = { turret: t.angle <= 90 ? 0 : 1, dir: t.angle <= 90 ? 1 : -1, roll: 0, tilt: -Math.atan(slopeAt(t.x, 11)), recoil: 0, lastX: t.x, dead: false, smokeT: 0, burn: 0, pop: null, y: t.y, grace: 0 };
            tanks.set(t, m);
        }
        return m;
    }

    function update(dt, game, blowing) {
        if (!api.ok || !S) return;
        time += dt;
        wind += (blowing - wind) * Math.min(1, dt * 1.6);
        drift += (wind * 0.012 + 0.012) * dt;
        var much = SE.look.debris, sea = S.hm.sea, i;
        if (SE.look.day === 'runs') S.hour = S.hourTo = S.hour + dt / 240;
        else S.hour += (S.hourTo - S.hour) * Math.min(1, dt * 0.7);
        wildfire(dt, game, much);
        frogs(dt);
        fly(dt);
        paths = paths.filter(function (p) { if (p.end) p.t += dt; return SE.look.trails === 'chalk' || p.t < 2.6; });
        [volumes, flashes, heats, rays, splashes].forEach(function (list) {
            for (var j = list.length - 1; j >= 0; j--) { var v = list[j]; v.t += dt * (v.speed || 1); if (v.t > (v.life || 3)) list.splice(j, 1); }
        });
        blows = blows.filter(function (b) { b.t += dt; b.r += b.speed * dt; return b.r < b.reach; });
        if (shock) { shock.t += dt; if (shock.t > 0.8) shock = null; }
        flash = Math.max(0, flash - dt * (flash > 0.3 ? 3.2 : 1.4));
        for (i = 0; i < W; i++) S.heat[i] = Math.max(0, S.heat[i] - dt * (0.05 + 0.16 * S.heat[i]) / Math.max(0.04, SE.look.cinders));
        lightning(dt);
        if (game) { fire.update(dt, S.hm, game.fires, wind, H); game.tanks.forEach(function (t) { tankTime(t, dt, much); }); shots(game, dt, much); }
        S.scenery = S.scenery.filter(function (q) { return standing(q, dt); });
        var g = 420 * Math.max(0.12, SE.env.gravity);
        bits = bits.filter(function (p) {
            p.t += dt;
            if (p.t > p.life) return false;
            if (p.rest) { p.y = at(p.x) - p.size * 0.3; return p.x > -30 && p.x < W + 30; }
            if (p.k === 'bubble') {
                p.vx += (wind * 3 + 14 * Math.sin(p.t * 1.7 + p.seed * 9) - p.vx) * dt * 1.4; p.vy += (-20 - p.vy) * dt * 1.4;
                p.x += p.vx * dt; p.y += p.vy * dt;
                return p.y < at(p.x) - p.size && p.y > -20;
            }
            if (p.k === 'ash') { p.x += (wind * 2 + 9 * Math.sin(p.t * 1.6 + p.seed * 20)) * dt; p.y += p.vy * dt; return p.y < at(p.x); }
            if (p.k === 'page') {
                p.vx += (wind * 2.5 + 34 * Math.sin(p.t * 2.3 + p.seed * 20) - p.vx) * dt * 2.2; p.vy += (34 - p.vy) * dt * 1.8;
                p.x += p.vx * dt; p.y = Math.min(p.y + p.vy * dt, at(p.x) - 1); p.a += p.va * dt * (p.y < at(p.x) - 2 ? 1 : 0);
                return p.x > -20 && p.x < W + 20;
            }
            if (p.k === 'smoke') {
                var drag = Math.exp(-dt * 1.7);
                p.vx = (p.vx - wind * 3) * drag + wind * 3;
                p.vy = (p.vy + 13) * drag - 13;
            } else if (p.k === 'ember') {
                p.vx += (wind * 3 - p.vx) * dt * 1.6 + rand(-160, 160) * dt;
                p.vy += (g * 0.32 - p.vy * 1.5) * dt + rand(-160, 160) * dt;
            } else p.vy += g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.a += p.va * dt;
            if (p.tail && Math.random() < dt * 26) bit({ k: 'smoke', x: p.x, y: p.y, vy: -6, size: rand(1.6, 3.4), life: rand(0.5, 1.1), col: times(S.land.dirt, 0.6), dense: 0.4 });
            if (p.k === 'smoke') return true;
            var under = p.y - at(p.x);
            if (sea && p.y > sea.y && under < 0 && p.vy > 0) { if (p.k === 'clod' && Math.random() < 0.2) splash(p.x, 2); return false; }
            if (under > 0 && p.vy > 0 && p.t > 0.08) {
                if (p.k === 'drop') return false;
                if (p.k === 'ember') { p.vy *= -0.3; p.y = at(p.x) - 1; return true; }
                if (p.vy > 130 && Math.random() < 0.6) { p.vy *= -0.28; p.vx *= 0.5; p.va *= 0.5; p.y = at(p.x) - 1; } else { p.rest = true; p.va = 0; p.hot *= 0.5; }
            }
            return p.x > -60 && p.x < W + 60;
        });
    }

    function tankTime(t, dt, much) {
        var m = memory(t), i;
        m.recoil = Math.max(0, m.recoil - dt * 3.2);
        if (t.alive) {
            var want = t.angle <= 90 ? 0 : 1, moved = t.x - m.lastX;
            m.turret += clamp(want - m.turret, -dt * 3, dt * 3);
            if (Math.abs(moved) > 40) m.lastX = t.x;
            else if (Math.abs(moved) > 0.02) {
                m.dir = moved > 0 ? 1 : -1;
                m.roll += moved;
                if (Math.random() < dt * 22 * much && !t.air) bit({ k: 'smoke', x: t.x - m.dir * 16, y: t.y + 5, vx: -m.dir * rand(5, 30), vy: -rand(3, 14), size: rand(2, 5), life: rand(0.5, 1.2), col: times(S.land.dirt, 1.1), dense: 0.35 });
            }
            m.lastX = t.x;
            var lean = t.air ? 0 : -Math.atan(clamp(slopeAt(t.x, 11), -1.3, 1.3));
            m.tilt += (lean - m.tilt) * Math.min(1, dt * 9);
            m.y = t.y;
            var hurt = 1 - t.hp / t.maxHp;
            m.smokeT -= dt;
            if (hurt > 0.45 && m.smokeT < 0 && much > 0 && !t.frozen) {
                m.smokeT = mix(0.34, 0.07, (hurt - 0.45) / 0.55) / much;
                bit({ k: 'smoke', x: t.x - m.dir * 9 + rand(-3, 3), y: t.y - 10, vx: rand(-4, 4), vy: -rand(14, 30), size: rand(2.5, 5), life: rand(1.2, 2.6), col: hurt > 0.75 ? [0.05, 0.045, 0.045] : [0.24, 0.23, 0.22], va: rand(-0.6, 0.6), dense: 0.55 });
            }
            return;
        }
        if (!m.dead) { // blown apart
            m.dead = true;
            m.burn = 26;
            m.pop = { x: t.x, y: m.y - 9, vx: rand(-60, 60), vy: -rand(230, 330) * Math.sqrt(Math.max(0.3, SE.env.gravity)), a: 0, va: rand(3, 8) * (Math.random() < 0.5 ? -1 : 1), t: 0 };
            m.x = t.x;
            for (i = 0; i < 26; i++) bit({ k: 'clod', x: t.x + rand(-14, 14), y: t.y - rand(0, 12), vx: rand(-200, 200), vy: -rand(60, 340), size: rand(1, 2.8), long: Math.random() < 0.6, life: rand(3, 8), col: i % 2 ? [0.05, 0.05, 0.055] : M.linear((t.country.stripes || t.country.colors)[i % 3] || '#888888'), a: rand(0, 6), va: rand(-18, 18), hot: rand(0, 0.7) });
        }
        m.burn -= dt;
        // it stays where it fell, on ground that may still move
        var floor = at(m.x) - 6;
        m.fall = m.y < floor - 1 ? (m.fall || 0) + 420 * dt : 0;
        m.y = m.fall ? Math.min(floor, m.y + m.fall * dt) : floor;
        m.tilt += (-Math.atan(clamp(slopeAt(m.x, 11), -1.3, 1.3)) - m.tilt) * Math.min(1, dt * 6);
        var p = m.pop;
        if (p && !p.rest) {
            p.vy += 420 * Math.max(0.15, SE.env.gravity) * dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.t += dt;
            if (Math.random() < dt * 40 * much) bit({ k: 'smoke', x: p.x, y: p.y, vx: rand(-8, 8), vy: -4, size: rand(2, 4.5), life: rand(0.6, 1.4), col: [0.06, 0.055, 0.05], dense: 0.5 });
            if (p.vy > 0 && p.y > at(p.x) - 5) {
                if (p.vy > 90) { p.vy *= -0.3; p.vx *= 0.6; p.va *= 0.5; p.y = at(p.x) - 5; bit({ k: 'smoke', x: p.x, y: p.y + 4, size: 6, life: 1, col: S.land.dirt, dense: 0.5 }); } else { p.rest = true; p.a = Math.round(p.a / Math.PI) * Math.PI + 0.35; }
            }
        } else if (p) p.y = at(p.x) - 5;
        if (m.burn > 0 && Math.random() < dt * 11 * much) bit({ k: 'smoke', x: m.x + rand(-9, 9), y: m.y - 8, vx: rand(-5, 5), vy: -rand(20, 42), size: rand(3.5, 7), life: rand(1.8, 4), col: [0.035, 0.032, 0.032], va: rand(-0.6, 0.6), dense: 0.6 });
        if (m.burn > 0 && Math.random() < dt * 7 * much) bit({ k: 'ember', x: m.x + rand(-9, 9), y: m.y - 6, vx: rand(-20, 20), vy: -rand(50, 130), size: 0.7, life: rand(0.6, 1.8), col: [3.2, 1.1, 0.2] });
    }

    function standing(q, dt) {
        if (q.gone) return false;
        var floor = at(q.x);
        if (q.shove) { q.turn = clamp(q.turn + q.shove * dt * 5, -1.35, 1.35); q.shove *= Math.exp(-dt * 6); }
        if (q.flames > 0) { q.flames -= dt; q.burnt = Math.min(1, q.burnt + dt * 0.3); if (Math.random() < dt * 6) bit({ k: 'smoke', x: q.x, y: q.y - S.cells[q.c].h * 0.6, vy: -20, size: rand(2, 5), life: rand(1, 2.2), col: [0.05, 0.045, 0.04], dense: 0.5 }); }
        if (!q.sheep) {
            q.v = q.y < floor - 1 ? (q.v || 0) + 420 * dt : 0;
            q.y = q.v ? Math.min(floor, q.y + q.v * dt) : floor;
            if (S.hm.sea && q.y > S.hm.sea.y + S.cells[q.c].h * 1.5) return false;
            return true;
        }
        // sheep
        if (q.fly) {
            q.fly.vy += 420 * Math.max(0.15, SE.env.gravity) * dt;
            q.x += q.fly.vx * dt; q.y += q.fly.vy * dt; q.turn += q.fly.va * dt;
            if (q.x < 12 || q.x > W - 12) { q.fly.vx = -q.fly.vx; q.x = clamp(q.x, 12, W - 12); }
            if (q.fly.vy > 0 && q.y > at(q.x)) { q.y = at(q.x); q.turn = 0; q.fly = null; q.wait = rand(1.5, 5); }
        } else {
            q.y = floor;
            q.wait -= dt;
            if (q.wait < 0) { q.flip = Math.random() < 0.5; q.wait = rand(3, 11); q.walk = rand(0.5, 1.6); }
            if (q.walk > 0) { q.walk -= dt; var nx = q.x + (q.flip ? -1 : 1) * 9 * dt; if (nx > 14 && nx < W - 14 && Math.abs(slopeAt(nx, 5)) < 0.9 && !(S.hm.sea && at(nx) > S.hm.sea.y - 3)) q.x = nx; q.bob = Math.abs(Math.sin(q.walk * 14)) * 0.9; } else q.bob = 0;
        }
        return true;
    }

    // Trails of whatever flies.
    function shots(game, dt, much) {
        game.projectiles.forEach(function (p) {
            if (p.wait > 0) return;
            var w = p.weapon, id = w.id, back = Math.hypot(p.vx, p.vy) || 1, tx = p.x - p.vx / back * 6, ty = p.y - p.vy / back * 6;
            if (S.hm.sea && p.y > S.hm.sea.y && !p.wet) { p.wet = true; splash(p.x, 7); }
            if (w.type === 'rail') return;
            trace(p);
            var smoky = SE.look.trails !== 'none' && !w.old && ['missile', 'mirv', 'roller', 'hazard', 'dirt', 'hopper'].indexOf(w.type) >= 0 && !p.rolling && !p.drilling;
            if (smoky) {
                p.puff = (p.puff || 0) + dt * 60 * Math.max(0.3, much);
                for (; p.puff > 1; p.puff--) bit({ k: 'smoke', x: tx + rand(-1, 1), y: ty + rand(-1, 1), vx: rand(-4, 4), vy: rand(-4, 4), size: rand(1.4, 2.6) * (id === 'tsar' ? 2.4 : 1), life: rand(0.7, 1.7), col: [0.50, 0.49, 0.50], dense: 0.34 });
            }
            if (id === 'fireBomb' || id === 'greekFire' || id === 'powderKeg') for (var i = 0; i < 2; i++) if (Math.random() < dt * 50) bit({ k: 'ember', x: p.x, y: p.y - 4, vx: rand(-30, 30), vy: rand(-60, 10), size: rand(0.7, 1.3), life: rand(0.2, 0.7), col: hue([3.4, 1.3, 0.25], metal()) });
        });
        game.hazards.forEach(function (h) {
            if (h.kind === 'meteors') h.rocks.forEach(function (r) {
                for (var i = 0; i < 3; i++) if (Math.random() < dt * 60) bit({ k: i ? 'ember' : 'smoke', x: r.x - r.vx * 0.02, y: r.y - r.vy * 0.02, vx: r.vx * 0.2 + rand(-20, 20), vy: r.vy * 0.2 + rand(-20, 20), size: i ? 1 : rand(4, 8) * r.size, life: rand(0.5, 1.4), col: i ? [3.4, 1.2, 0.2] : [0.06, 0.05, 0.05], dense: 0.5 });
            });
        });
    }

    function lightning(dt) {
        storm.t += dt;
        if (!S.weather.bolts) { storm.t = 9; return; }
        storm.next -= dt;
        if (storm.next > 0) return;
        storm.next = rand(2.5, 8);
        storm.t = 0;
        storm.x = rand(60, W - 60);
        var x = storm.x, y = 60, path = [[x, y]];
        while (y < rand(300, 380)) { x += rand(-16, 16); y += rand(8, 22); path.push([x, y]); if (path.length === 7) storm.fork = [[x, y]]; else if (path.length > 7 && path.length < 14) { var f = storm.fork[storm.fork.length - 1]; storm.fork.push([f[0] + rand(4, 20), f[1] + rand(6, 16)]); } }
        storm.path = path;
    }

    // ------------------------------------------------------------- a frame

    var colours = new Map();
    function colour(text) {
        var c = colours.get(text);
        if (!c) {
            c = text[0] === '#' ? M.linear(text) : text.split(',').map(function (v) { return Math.pow(v / 255, 2.2); });
            c.dirt = SE.fx.DIRT.indexOf(text) >= 0 || text === '150,118,78' ? SE.fx.DIRT.indexOf(text) * 0.22 + 0.7 : 0;
            colours.set(text, c);
        }
        return c.dirt ? times(S.land.dirt, c.dirt || 1) : c;
    }

    function q(list, x, y, ax, ay, hw, kind, seed, bright, c, a) { list.push(x, y, ax, ay, hw, kind, seed, bright, c[0], c[1], c[2], a); }
    function stroke(list, x0, y0, x1, y1, w, c, a, bright) { q(list, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, w / 2, 3, 0, bright || 0, c, a); }
    function glow(list, x, y, r, c, k) { q(list, x, y, r, 0, r, 0, 0, k, c, 1); }
    function clod(list, x, y, r, c, a, seed, hot, long) { q(list, x, y, Math.cos(a) * r * (long ? 1.9 : 1), Math.sin(a) * r * (long ? 1.9 : 1), r * (long ? 0.6 : 1), 2, seed, hot || 0, c, 1); }

    function drawBits(back, front) {
        bits.forEach(function (p) {
            var f = p.t / p.life;
            if (p.k === 'smoke') {
                var r = p.size * (0.8 + 2.3 * Math.sqrt(f));
                q(back, p.x, p.y, Math.cos(p.a) * r, Math.sin(p.a) * r, r, 1, p.seed, 0, p.col, p.dense * (1 - f) * Math.min(1, p.t * 14));
            } else if (p.k === 'ember') {
                var s = p.size, k = (1 - f) * (0.6 + 0.4 * Math.sin(p.t * 40 + p.seed * 30));
                stroke(front, p.x, p.y, p.x - p.vx * 0.022, p.y - p.vy * 0.022, s * 1.6, p.col, 1, k * 1.3 * U.uGlowK + 0.05);
            } else if (p.k === 'drop') stroke(front, p.x, p.y, p.x - p.vx * 0.02, p.y - p.vy * 0.02, p.size, p.col, 0.8 * (1 - f), p.glow || 0);
            else if (p.k === 'ash') q(front, p.x, p.y, p.size, 0, p.size * (0.4 + 0.6 * Math.abs(Math.sin(p.t * 2 + p.seed * 9))), 5, 0, 0, p.col, 0.8 * Math.min(1, p.t * 2));
            else if (p.k === 'bubble') q(front, p.x, p.y, p.size, 0, p.size, 9, p.seed, 0, [1, 1, 1], Math.min(1, p.t * 6) * (f > 0.96 ? 0 : 1));
            else if (p.k === 'page') { var pc = Math.cos(p.a) * p.size, ps = Math.sin(p.a) * p.size; q(front, p.x, p.y, pc, ps, p.size * 1.3 * Math.max(0.16, Math.abs(Math.cos(p.t * 3.1 + p.seed * 6))), 10, p.seed, 0, [0.5 + 0.5 * Math.sin(p.t * 3.1), 0, 0], 1 - smooth(0.85, 1, f)); }
            else clod(front, p.x, p.y, p.size * (p.rest ? smooth(1, 0.75, f) : 1), p.col, p.a, p.seed, Math.max(0, p.hot) * Math.exp(-p.t * 0.9) * U.uGlowK, p.long);
        });
        SE.fx.parts().forEach(function (p) {
            var f = p.t / p.life, c = colour(p.color);
            if (p.kind === 'puff') { var r = p.size * (0.9 + 1.9 * f), a = (p.life * 97) % 6; q(back, p.x, p.y, Math.cos(a) * r, Math.sin(a) * r, r, 1, (p.life * 31) % 1, 0, c, 0.55 * (1 - f)); }
            else if (p.kind === 'ember' || p.kind === 'spark') stroke(front, p.x, p.y, p.x - p.vx * 0.025, p.y - p.vy * 0.025, p.size, c, 1, 3 * (1 - f) * U.uGlowK + 0.05);
            else if (p.kind === 'flake') q(front, p.x, p.y, p.size, 0, p.size, 5, 0, 0.3, c, 0.9 * Math.sin(Math.PI * f));
            else clod(front, p.x, p.y, p.size * 0.7, c, p.t * 9 + p.life * 40, (p.life * 31) % 1, 0);
        });
    }

    // Things in the air that need no memory: where they are follows from the time.
    function drawWeather(back, front, cam) {
        var w = S.weather, i, n, x, y, u, v, near, lean = wind * 9;
        for (i = 0, n = w.drops || 0; i < n; i++) {
            u = pin(i); v = pin(i + 0.37); near = i % 3 === 0;
            y = ((v + time * (near ? 1.5 : 1.05) * (0.85 + 0.3 * u)) % 1) * 660 - 40;
            x = ((u * 1.7 + pin(Math.floor(v + time * (near ? 1.5 : 1.05) * (0.85 + 0.3 * u)) * 3.1 + i)) % 1) * 1200 - 120 + lean * (y / 600 - 0.5);
            if (x < 0 || x >= W || y > at(x)) { if (near && x > 0 && x < W && y - at(x) < 16) q(front, x, at(x) - 1, 2 + (y - at(x)) * 0.12, 0, 1, 5, 0, 0, [0.7, 0.8, 0.95], 0.35); continue; }
            stroke(near ? front : back, x, y, x - lean * 0.045, y - (near ? 26 : 17), near ? 0.95 : 0.6, [0.62, 0.74, 0.95], near ? 0.42 : 0.3);
        }
        for (i = 0, n = (w.flakes || 0) + (w.soot || 0); i < n; i++) {
            u = pin(i + 0.11); v = pin(i + 0.71); near = i % 4 === 0;
            y = ((v + time * (near ? 0.13 : 0.085) * (0.7 + 0.6 * u)) % 1) * 640 - 20;
            x = (((u + time * wind * 0.004 + 0.016 * Math.sin(time * (0.7 + u) + i)) % 1) + 1) % 1 * W;
            if (y > at(x)) continue;
            var r = (near ? 1.8 : 1.05) * (0.7 + 0.6 * u);
            q(near ? front : back, x, y, r, 0, r, 5, 0, w.flakes ? 0.12 : 0, w.flakes ? [0.95, 0.98, 1.0] : [0.10, 0.09, 0.09], near ? 0.95 : 0.75);
        }
        for (i = 0, n = w.embers || 0; i < n; i++) {
            u = pin(i + 0.21); v = pin(i + 0.93);
            y = 620 - ((v + time * 0.09 * (0.5 + u)) % 1) * 600;
            x = (((u * 1.3 + time * wind * 0.006 + 0.03 * Math.sin(time * (0.9 + v) + i * 2.1)) % 1) + 1) % 1 * W;
            if (y > at(x)) continue;
            var k = 0.5 + 0.5 * Math.sin(time * (3 + 5 * u) + i);
            stroke(front, x, y, x - wind * 0.4 - Math.cos(time + i) * 1.4, y + 1.6, 1.1 + v, [3.2, 1.0, 0.16], 1, (0.25 + k) * U.uGlowK);
        }
        for (i = 0, n = w.grains || 0; i < n; i++) {
            u = pin(i + 0.31); v = pin(i + 0.57);
            var dir = wind >= 0 ? 1 : -1;
            x = (((u + dir * time * (0.35 + 0.5 * v)) % 1) + 1) % 1 * W;
            y = v * 560 + 14 * Math.sin(time * 3 + i);
            if (y > at(x)) continue;
            stroke(front, x, y, x - dir * (12 + 22 * v), y - 1, 0.7, [0.95, 0.62, 0.32], 0.35);
        }
        for (i = 0, n = w.petals || 0; i < n; i++) {
            u = pin(i + 0.41); v = pin(i + 0.83); near = i % 5 === 0;
            y = ((v + time * (near ? 0.055 : 0.036) * (0.6 + 0.8 * u)) % 1) * 640 - 20;
            x = (((u * 1.7 + time * (0.012 + wind * 0.0045) * (0.6 + v) + 0.022 * Math.sin(time * (0.8 + u) + i)) % 1) + 1) % 1 * W;
            if (y > at(x)) continue;
            var ph = time * (1.5 + 2 * u) + i, sz = (near ? 3.1 : 1.9) * (0.8 + 0.4 * v), tn = 0.6 * Math.sin(ph * 0.7) + i;
            q(near ? front : back, x, y, Math.cos(tn) * sz, Math.sin(tn) * sz, sz * (0.22 + 0.42 * Math.abs(Math.cos(ph))), 5, 0, 0.05, [0.98, 0.52 + 0.2 * v, 0.62 + 0.18 * v], 0.95);
        }
        if (storm.path && storm.t < 0.5) {
            var a = (1 - storm.t / 0.5) * (0.6 + 0.4 * Math.sin(storm.t * 80));
            line(back, storm.path, 2.0, [1.6, 1.9, 3.2], a * 2.6);
            line(back, storm.fork || [], 1.1, [1.6, 1.9, 3.2], a * 1.3);
        }
    }
    function line(list, path, w, c, k) {
        for (var i = 1; i < path.length; i++) { stroke(list, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], w, c, 1, k); stroke(list, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], w * 5, c, 0.3, k * 0.35); }
    }

    var IRON = [0.05, 0.052, 0.058], STONE = [0.32, 0.30, 0.27], WOODY = [0.50, 0.36, 0.17];
    function arrow(list, x, y, a, len, w) {
        var c = Math.cos(a), s = Math.sin(a);
        stroke(list, x - c * len, y - s * len, x, y, w, WOODY, 1);
        stroke(list, x - c * w, y - s * w, x + c * w * 2.6, y + s * w * 2.6, w * 1.9, [0.55, 0.58, 0.62], 1);
        stroke(list, x - c * len, y - s * len, x - c * (len - 4 * w), y - s * (len - 4 * w), w * 2.6, [0.62, 0.08, 0.05], 1);
    }

    // Shots, and the hazards that are made of things. `models` collects what is drawn in 3D.
    function drawShots(game, back, front, over, models) {
        game.stuck.forEach(function (s) { arrow(back, s.x + Math.cos(s.a) * 3, s.y + Math.sin(s.a) * 3, s.a, s.kind === 'bolt' ? 24 : 13, s.kind === 'bolt' ? 1.8 : 1); });
        game.projectiles.forEach(function (p) {
            if (p.wait > 0) return;
            var fin = 0, id = p.weapon.id, v = Math.hypot(p.vx, p.vy) || 1, cx = p.vx / v, cy = p.vy / v, a = Math.atan2(p.vy, p.vx);
            var y = p.y - 5 * Math.exp(-p.t * 9); // barrels are drawn a little higher than shots start
            if (p.drilling) {
                p.trail.forEach(function (t, i) { if (t.under && i % 2) q(back, t.x, t.y, 6, 0, 6, 2, i * 0.37 % 1, 0, times(S.land.dirt, 0.16), 1); });
                models.push({ parts: M.things.drill(p), x: p.x, y: p.y, big: 0.95, turnY: 1 });
            } else if (id === 'duck') models.push({ parts: M.things.duck(p), x: p.x, y: p.y, big: 1 });
            else if (id === 'kangaroo') models.push({ parts: M.things.roo(p), x: p.x, y: p.y - 9, big: 1.05 });
            else if (id === 'powderKeg') { models.push({ parts: M.things.keg(p), x: p.x, y: p.y, big: 1 }); glow(front, p.x, p.y - 7, 9, [3.2, 1.6, 0.5], 0.8 + 0.4 * Math.sin(p.t * 50)); }
            else if (id === 'greekFire') { models.push({ parts: M.things.pot(p), x: p.x, y: y, big: 1 }); q(front, p.x - cx * 7, y - cy * 7, -cx * 9, -cy * 9, 5, 4, 0.3, 1, [1, 1, 1], 1); }
            else if (id === 'cannonball') q(front, p.x, y, 4.6, 0, 4.6, 6, 0, 0, IRON, 1);
            else if (id === 'grapeshot') { stroke(front, p.x, y, p.x - p.vx * 0.02, y - p.vy * 0.02, 1, [0.8, 0.8, 0.8], 0.4); q(front, p.x, y, 2.1, 0, 2.1, 6, 0, 0, IRON, 1); }
            else if (id === 'catapult' || id === 'trebuchet') clod(front, p.x, p.y, id === 'catapult' ? 9 : 10.5, STONE, p.turn !== undefined ? p.turn : p.t * 2, 0.31);
            else if (id === 'ballista') arrow(front, p.x + cx * 4, y + cy * 4, a, 27, 2);
            else if (id === 'arrows') arrow(front, p.x, y, a, 14, 1.05);
            else if (id === 'railgun') railgun(over, p, 1);
            else if (id === 'fireBomb') { q(front, p.x, y, 6, 0, 6, 6, 0, 0.9, [0.35, 0.05, 0.02], 1); q(front, p.x - cx * 3, y - cy * 3, -cx * 15, -cy * 15, 8, 4, p.t % 1, 1.3, [1, 1, 1], 1); }
            else if (id === 'dirtBomb') clod(front, p.x, y, 7.5, times(S.land.dirt, 0.8), p.t * 6, 0.7);
            else if (p.weapon.type === 'roller') { q(front, p.x, y - 3, Math.cos(p.x * 0.17) * 5.6, Math.sin(p.x * 0.17) * 5.6, 5.6, 6, 0, 0, [0.42, 0.03, 0.02], 1); stroke(front, p.x - Math.cos(p.x * 0.17) * 4, y - 3 - Math.sin(p.x * 0.17) * 4, p.x + Math.cos(p.x * 0.17) * 4, y - 3 + Math.sin(p.x * 0.17) * 4, 1.4, [0.9, 0.7, 0.15], 1); }
            else {
                var big = id === 'tsar' ? 2.6 : id === 'bigNuke' ? 1.7 : p.isWarhead ? 0.75 : id === 'babyMissile' ? 0.8 : p.weapon.type === 'hazard' ? 1 : 1.15;
                var tint = id === 'tsar' ? [0.14, 0.20, 0.10] : id === 'bigNuke' ? [0.60, 0.42, 0.04] : p.weapon.type === 'hazard' ? HAZE[p.weapon.hazard] || [0.4, 0.4, 0.45] : [0.42, 0.44, 0.47];
                var make = id === 'bigNuke' ? 1 : id === 'tsar' ? 2 : id === 'mirv' && !p.isWarhead ? 3 : 0, fat = make === 1 || make === 2 ? 4.0 : make === 3 ? 3.3 : 2.7;
                if (id === 'tsar' && p.vy > 0) { // the real one had a parachute too, to give the aeroplane time to leave
                    var up = 30 * smooth(0, 120, p.vy), tx = p.x - cx * 20, ty = y - cy * 20, hx = tx - cx * up, hy = ty - cy * up;
                    for (fin = -2; fin <= 2; fin++) stroke(front, tx, ty, hx - cy * fin * 7 * up / 30, hy + cx * fin * 7 * up / 30, 0.5, [0.5, 0.48, 0.42], 0.8);
                    q(front, hx - cx * 4, hy - cy * 4, -cy * 17 * up / 30, cx * 17 * up / 30, 9 * up / 30 + 0.1, 6, 0, 0, [0.80, 0.76, 0.66], 1);
                }
                if (make === 1 || make === 2 || id !== 'babyMissile') for (fin = -1; fin <= 1; fin += 2) stroke(front, p.x - cx * 5.4 * big, y - cy * 5.4 * big, p.x - cx * 8.6 * big - cy * fin * fat * 1.5 * big, y - cy * 8.6 * big + cx * fin * fat * 1.5 * big, 1.3 * big, make ? [0.10, 0.10, 0.11] : [0.30, 0.05, 0.03], 1);
                q(front, p.x, y, cx * 8 * big, cy * 8 * big, fat * big, 7, make, 0, tint, 1);
                q(front, p.x - cx * 8 * big, y - cy * 8 * big, -cx * 8 * big, -cy * 8 * big, 2.6 * big, 4, (p.t * 3) % 1, 1.5, [1, 1, 1], 1);
                if (p.weapon.type === 'hazard') glow(front, p.x, y, 17, tint, 1.6);
            }
        });
        rays.forEach(function (r) { railgun(over, r, 1 - r.t / r.life); });
        game.hazards.forEach(function (h) { hazard(h, back, front, over, models, game); });
    }
    var HAZE = { storm: [0.35, 0.5, 1.5], quake: [0.6, 0.35, 0.12], twister: [0.6, 0.55, 0.5], hole: [0.35, 0.05, 0.8], frost: [0.4, 1.0, 1.6], flood: [0.05, 0.4, 1.2], volcano: [1.6, 0.35, 0.03], swarm: [0.1, 1.0, 1.3], beam: [1.7, 1.2, 0.3], piano: [0.02, 0.02, 0.03], meteors: [1.5, 0.45, 0.06], swap: [0.6, 0.2, 1.6] };

    function railgun(list, p, k) {
        if (p.fromX === undefined) return;
        var d = Math.hypot(p.x - p.fromX, p.y - p.fromY) || 1, nx = -(p.y - p.fromY) / d, ny = (p.x - p.fromX) / d;
        stroke(list, p.fromX, p.fromY, p.x, p.y, 2.4 * k + 0.6, [2.4, 2.9, 3.6], 1, 2.4 * k);
        stroke(list, p.fromX, p.fromY, p.x, p.y, 15 * k + 2, [0.25, 0.7, 2.2], 0.6, 0.8 * k);
        for (var i = 0; i < d; i += 7) { // rings round the path
            var f = i / d, w = 4 + 5 * (1 - k), s = Math.sin(i * 0.5 - k * 9) * w;
            q(list, mix(p.fromX, p.x, f) + nx * s, mix(p.fromY, p.y, f) + ny * s, 2, 0, 2, 0, 0, 1.4 * k, [0.3, 0.9, 2.6], 1);
        }
    }

    function hazard(h, back, front, over, models, game) {
        var i, k, y;
        if (h.kind === 'volcano') {
            h.bombs.forEach(function (b, j) { clod(front, b.x, b.y, b.size * 1.5, [0.10, 0.05, 0.03], b.x * 0.1, j * 0.13 % 1, 1.6); glow(front, b.x, b.y, b.size * 6, [2.2, 0.6, 0.08], 0.6); });
            if (h.t > SE.hazards.VOLCANO.grow) for (i = 0; i < 5; i++) q(front, h.x + (i - 2) * 4, h.vent + 4, (i - 2) * 2.4, -(22 + 9 * Math.sin(h.t * 17 + i * 2)), 9, 4, i * 0.21, h.next < SE.hazards.VOLCANO.bombs ? 1.6 : 0.5, [1, 1, 1], 1);
        } else if (h.kind === 'swarm') {
            models.push({ parts: M.things.drone(h), x: 0, y: 0, big: 0.95, many: h.drones.map(function (d) { return [d.x, d.y, clamp(d.vx * 0.002, -0.5, 0.5)]; }) });
            h.drones.forEach(function (d) { for (i = 1; i < d.trail.length; i++) stroke(back, d.trail[i - 1][0], d.trail[i - 1][1], d.trail[i][0], d.trail[i][1], 1.4 * i / d.trail.length, [0.2, 1.1, 1.8], 1, 0.7 * i / d.trail.length); glow(front, d.x, d.y, 8, [2.2, 0.2, 0.1], 0.5 + 0.5 * Math.sin(h.t * 38 + d.phase * 6)); });
        } else if (h.kind === 'storm') {
            h.bolts.forEach(function (b) { if (b.t > 0.45) return; k = (1 - b.t / 0.45) * (0.62 + 0.38 * Math.sin(b.t * 70)); b.paths.forEach(function (p, j) { line(over, p, j ? 1.1 : 2.4, [1.5, 1.9, 3.4], k * (j ? 1.3 : 3)); }); glow(over, b.x, b.y, 54, [1.2, 1.6, 3.2], k * 1.6); });
            var s = SE.hazards.stormStrength(h);
            for (i = 0; i < 190 * s; i++) { var fx = pin(i), fy = (pin(i + 0.6) + h.t * (1.35 + 0.5 * fx)) % 1; y = 110 + fy * 440; k = h.x + (fx - 0.5) * 330 + wind * 4 * fy; if (k > 0 && k < W && y < at(k)) stroke(front, k, y, k - wind * 0.14, y - 18, 0.8, [0.6, 0.72, 0.95], 0.4); }
        } else if (h.kind === 'quake') {
            (h.cracks || []).forEach(function (c) { var since = h.t - Math.abs(c.dx) / SE.hazards.QUAKE.speed, x0 = h.x + c.dx; if (since <= 0 || x0 < 4 || x0 > W - 5) return; k = Math.min(1, since / 0.35); y = at(x0); for (i = 1; i < c.pts.length && i <= k * c.pts.length; i++) { var a = c.pts[i - 1], b = c.pts[i]; stroke(back, x0 + a[0], y + a[1], x0 + b[0], y + b[1], 3.4 - i * 0.35, [0.004, 0.003, 0.003], 1); stroke(back, x0 + a[0] + 0.8, y + a[1], x0 + b[0] + 0.8, y + b[1], 1, [2.6, 0.6, 0.08], 1, 0.5 * U.uGlowK * smooth(2, 7, i)); } });
        } else if (h.kind === 'twister') {
            for (i = 0; i < 120; i++) {
                var n = pin(i * 1.3), u = ((pin(i * 2.7) + h.t * (0.2 + 0.25 * n)) % 1) * 0.75, ph = n * 6.283 + h.t * h.dir * (9 - 4 * u), R = (18 + 100 * Math.pow(u, 1.5)) * h.strength;
                clod(Math.cos(ph) > 0 ? over : front, h.x + Math.sin(ph) * R, h.y - u * Math.min(440, h.y - 24) - 4, (1 + (i % 4) * 0.7) * h.strength, times(S.land.dirt, 0.7 + n * 0.6), ph * 3, n, 0, i % 3 === 0);
            }
        } else if (h.kind === 'beam') {
            var B = SE.hazards.BEAM, f = Math.min(1, h.t / B.charge);
            if (h.t < B.charge + 0.1) [-1, 0, 1].forEach(function (s) { k = h.x + s * 60 * (1 - f); stroke(over, k, -20, k, at(k), s ? 1 : 1 + 1.6 * f, [3, 1.8, 0.6], 1, 0.4 + 1.2 * f); });
        } else if (h.kind === 'frost') { k = Math.max(0, 1 - h.t / 1.4); glow(over, h.x, h.y0, 40 + h.t * 170, [0.5, 1.2, 2.6], 0.7 * k * k); glow(over, h.x, h.y0, 20 + h.t * 60, [2, 2.6, 3], 1.4 * k * k); }
        else if (h.kind === 'piano') {
            if (!h.landed) {
                models.push({ parts: M.things.piano(h), x: h.x, y: h.y, big: 1.12 });
                y = at(h.x); k = smooth(0, 1.6, h.t);
                q(back, h.x, y - 1, 10 + 26 * k, 0, 3 + 3 * k, 5, 0, 0, [0, 0, 0], 0.75 * k); // its shadow is there first
            }
        } else if (h.kind === 'meteors') h.rocks.forEach(function (r) {
            var v = Math.hypot(r.vx, r.vy), c = r.vx / v, s = r.vy / v;
            q(front, r.x, r.y, -c * 58 * r.size, -s * 58 * r.size, 13 * r.size, 4, r.seed, 1.7, [1, 1, 1], 1);
            clod(front, r.x, r.y, 7.5 * r.size, [0.08, 0.05, 0.04], r.t * 5, r.seed, 1.5);
            glow(front, r.x, r.y, 46 * r.size, [2.4, 0.8, 0.12], 0.7);
        });
        else if (h.kind === 'swap') {
            var list = [h.owner && h.owner.alive ? h.owner.x : h.x, h.x];
            list.forEach(function (x, j) { for (i = 0; i < 26; i++) { var a2 = i * 0.242 * 2 + h.t * 7 * (j ? 1 : -1), r2 = 8 + (i % 13) * 2.2; q(front, x + Math.cos(a2) * r2, at(x) - 12 + Math.sin(a2) * r2 * 0.8, 2.4, 0, 2.4, 0, 0, 2 * h.strength, [0.7, 0.4, 2.6], 1); } glow(front, x, at(x) - 12, 42, [0.5, 0.3, 2.2], 0.8 * h.strength); });
        }
    }

    // ------------------------------------------------------------- 3D things into their tiles

    var part = {};
    function drawModels(models) {
        var stamps = [], n = Math.min(models.length, COLS * ROWS), i;
        if (n) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, RT.smooth.fbo);
            gl.viewport(0, 0, RT.smooth.w, RT.smooth.h);
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            blend(false);
            var p = use('model', { uView: VIEW }).at;
            gl.enable(gl.SCISSOR_TEST);
            for (i = 0; i < n; i++) {
                var m = models[i], c = i % COLS, r = Math.floor(i / COLS), wear = m.wear || [0, 0, 0, 0];
                gl.scissor(c * TILE, r * TILE, TILE, TILE);
                put(p.uTile, [(2 * c + 1) / COLS - 1, (2 * r + 1) / ROWS - 1, 1 / COLS, 1 / ROWS]);
                if (p.uAt) put(p.uAt, m.many ? (m.many[0] || [0, 0]).slice(0, 2) : [m.x, m.y]);
                for (var j = 0; j < m.parts.length; j++) {
                    part = m.parts[j];
                    var g = mesh(part.mesh);
                    put(p.uM, part.m); put(p.uColor, part.color); put(p.uMat, part.mat); put(p.uSize, part.size);
                    put(p.uWear, [wear[0], part.mat[0] === 2 ? wear[1] + 0.3 : wear[1], wear[2], part.shift || 0]);
                    if (part.bands) {
                        var flat = [];
                        part.bands.list.forEach(function (b) { flat.push(b[0], b[1], b[2]); });
                        while (flat.length < 21) flat.push(0);
                        put(p.uBand, flat); put(p.uBands, part.bands.list.length);
                        put(p.uCanton, part.bands.canton ? part.bands.canton.concat(1) : [0, 0, 0, 0]);
                    }
                    gl.bindVertexArray(g.vao);
                    gl.drawArrays(gl.TRIANGLES, 0, g.n);
                }
                var u0 = c / COLS, v0 = r / ROWS, half = VIEW * m.big;
                (m.many || [[m.x, m.y, 0]]).forEach(function (o) {
                    stamps.push(o[0], o[1] + half * 0.55, half * 2, half * 2, u0, v0 + 1 / ROWS, u0 + 1 / COLS, v0, 0, 0, 0, 0);
                });
            }
            gl.disable(gl.SCISSOR_TEST);
            gl.disable(gl.DEPTH_TEST);
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.smooth.fbo);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.atlas.fbo);
            gl.blitFramebuffer(0, 0, RT.smooth.w, RT.smooth.h, 0, 0, RT.smooth.w, RT.smooth.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
        fill(BUF.stamp, stamps);
    }

    function tankModels(game, back, front) {
        var list = [];
        game.tanks.forEach(function (t) {
            var m = memory(t), y = m.y + 6, x = t.alive ? t.x : m.x, i;
            if (t.alive || !m.gone) {
                if (!t.air) q(back, x, y - 0.5, 20.5 * big() * Math.cos(m.tilt), -20.5 * big() * Math.sin(m.tilt), 5, 5, 0, 0, [0, 0, 0], 0.62);
                var s = { turret: m.turret, dir: m.dir, roll: m.roll, tilt: m.tilt - (t.tilt || 0), recoil: Math.pow(m.recoil, 2), dead: !t.alive, eyes: t.alive && SE.look.faces !== 'none' ? mood(t, m, game) : null, teeth: SE.look.faces === 'teeth' };
                var parts = t.alive && t.weapon().old ? M.machine(t, s) : M.tank(t, s), hurt = 1 - t.hp / t.maxHp;
                list.push({ parts: parts, x: x, y: y - 6 * big(), big: big(), wear: [t.alive ? hurt * 0.75 : 1, 0.55, t.frozen > 0 ? 1 : 0, 0] });
            }
            if (!t.alive && m.pop) list.push({ parts: M.loose(t.country, m.pop.a), x: m.pop.x, y: m.pop.y - 2, big: big(), wear: [0.9, 0.4, 0, 0] });
            if (!t.alive && m.burn > 0) for (i = 0; i < 6; i++) {
                var k = Math.min(1, m.burn / 5) * (0.7 + 0.3 * Math.sin(time * (7 + i) + i * 2));
                q(front, x - 14 + i * 5.6, y - 5, (wind * 0.3), -(9 + 7 * pin(i)) * k, 4.6, 4, i * 0.17 + 0.05, 1.1, [1, 1, 1], 1);
            }
            if (t.frozen > 0) for (i = 0; i < 9; i++) stroke(front, x - 20 + i * 5, y - 1, x - 20 + i * 5 + (pin(i) - 0.5) * 6, y - 8 - 12 * pin(i + 0.5), 2.6, [0.75, 0.92, 1.1], 0.75);
        });
        return list;
    }

    // Where a commander looks, how wide the eyes are, and how pleased they are.
    // look: on the picture, x right, y down; open 0..1.4; brow -1 worried .. 1 angry
    function mood(t, m, game) {
        var active = game.tanks[game.turnPtr], near = null, best = 1e9, i;
        game.projectiles.forEach(function (p) { if (p.wait > 0) return; var d = Math.hypot(p.x - t.x, p.y - t.y); if (d < best) { best = d; near = p; } });
        game.hazards.forEach(function (h) { var hx = h.x, hy = h.y === undefined ? at(clamp(h.x, 0, W - 1)) - 60 : h.y, d = Math.hypot(hx - t.x, hy - t.y); if (isFinite(d) && d < best) { best = d; near = { x: hx, y: hy, vx: 0 }; } });
        var to = null, open = 0.92, brow = 0, small = 0, hurt = clamp(1 - t.hp / t.maxHp, 0, 1);
        if (near) {
            to = [near.x - t.x, near.y - t.y + 8];
            var fear = near.shooter === t && best > 60 ? 0 : smooth(330, 90, best);
            open = 1 + 0.36 * fear; small = fear; brow = -fear;
        } else if (t === active && (game.phase === 'aim' || game.phase === 'aiThink')) {
            var a = t.angle * Math.PI / 180;
            to = [Math.cos(a), -Math.sin(a)]; open = 0.66; brow = 0.9;
        } else if (active && active !== t) to = [active.x - t.x, active.y - t.y];
        if (!to) to = [t.angle <= 90 ? 1 : -1, 0.1];
        if (m.recoil > 0.3) { open = 0.12; brow = 0.6; }
        open -= 0.34 * hurt * (1 - small);
        if (t.frozen > 0) { open = 0.3; brow = -0.8; to = [Math.sin(time * 31), 0.4]; }
        m.blink = (m.blink === undefined ? rand(1, 5) : m.blink) - (time - (m.sawT || time)); m.sawT = time;
        if (m.blink < 0) { if (m.blink < -0.13) m.blink = rand(1.4, 6); else if (small < 0.5) open = 0.02; }
        var l = Math.hypot(to[0], to[1]) || 1, e = m.eyes = m.eyes || { x: to[0] / l, y: to[1] / l, open: open, brow: brow, small: small };
        i = 0.24;
        e.x += (to[0] / l - e.x) * i; e.y += (to[1] / l - e.y) * i; e.open += (open - e.open) * 0.45; e.brow += (brow - e.brow) * i; e.small += (small - e.small) * i;
        return e;
    }

    // ------------------------------------------------------------- light from what burns

    function lights(game) {
        var list = [], i;
        flashes.forEach(function (f) { var u = f.t / f.life, k = f.k * (1 - u) * (1 - u) * U.uGlowK; list.push([f.x, f.y - (f.rise || 0) * u, f.z, f.reach, f.col[0] * k, f.col[1] * k * (1 - 0.35 * u), f.col[2] * k * (1 - 0.6 * u)]); });
        if (game) {
            game.fires.forEach(function (f) {
                for (var part_ = 0; part_ < 3; part_++) {
                    var a = f.lo + (f.hi - f.lo) * part_ / 3, b = f.lo + (f.hi - f.lo) * (part_ + 1) / 3, sum = 0, sx = 0;
                    for (i = Math.round(a); i <= b; i += 3) { var v = Math.min(1.5, f.fuel[i] || 0); sum += v; sx += v * i; }
                    if (sum > 1) { var k = Math.min(1, sum / 14) * (0.85 + 0.15 * Math.sin(time * 19 + part_ * 2)) * U.uGlowK; list.push([sx / sum, at(sx / sum) - 22, 34, 250, 3.2 * k, 1.3 * k, 0.32 * k]); }
                }
            });
            game.hazards.forEach(function (h) {
                var g = U.uGlowK;
                if (h.kind === 'beam' && h.strength > 0) list.push([h.x, h.y - 30, 50, 430, 4.4 * h.strength * g, 2.9 * h.strength * g, 1.2 * h.strength * g]);
                if (h.kind === 'hole') list.push([h.x, h.y, 60, 330, 2.6 * h.strength * g, 1.2 * h.strength * g, 0.4 * h.strength * g]);
                if (h.kind === 'volcano' && h.t > SE.hazards.VOLCANO.grow * 0.6) list.push([h.x, h.vent - 26, 50, 330, 3.4 * g, 1.0 * g, 0.18 * g]);
                if (h.kind === 'swap') list.push([h.x, at(h.x) - 14, 40, 170, 0.8 * h.strength * g, 0.5 * h.strength * g, 2.8 * h.strength * g]);
                if (h.kind === 'meteors') h.rocks.slice(0, 4).forEach(function (r) { list.push([r.x, r.y, 40, 230, 2.4 * g, 0.8 * g, 0.14 * g]); });
            });
            game.projectiles.slice(0, 5).forEach(function (p) { if (p.wait > 0 || p.drilling) return; if (p.weapon.type === 'fire') list.push([p.x, p.y, 30, 150, 2.2, 0.9, 0.2]); else if (!p.weapon.old && p.weapon.type !== 'duck') list.push([p.x, p.y, 26, 90, 1.1, 0.6, 0.25]); });
            game.tanks.forEach(function (t) { var m = tanks.get(t); if (m && m.dead && m.burn > 0) { var k = Math.min(1, m.burn / 5) * (0.8 + 0.2 * Math.sin(time * 13)) * U.uGlowK; list.push([m.x, m.y - 14, 26, 130, 1.9 * k, 0.75 * k, 0.16 * k]); } });
        }
        if (S.burning) for (var b = 0; b < 6; b++) { // the burning grass, in six stretches
            var fs = 0, fx = 0;
            for (i = b * 160; i < b * 160 + 160; i += 4) { fs += S.flame[i]; fx += S.flame[i] * i; }
            if (fs > 0.6) { var fk = Math.min(1, fs / 9) * (0.85 + 0.15 * Math.sin(time * 17 + b * 2)) * U.uGlowK; list.push([fx / fs, at(fx / fs) - 13, 26, 170, 2.5 * fk, 0.95 * fk, 0.2 * fk]); }
        }
        if (metal()) list.forEach(function (l, j) { if (j < flashes.length) return; var c = hue([l[4], l[5], l[6]], l[4] > l[6] * 3 ? metal() : 0); l[4] = c[0]; l[5] = c[1]; l[6] = c[2]; });
        S.scenery.forEach(function (p) { if (p.flames > 0 && list.length < G.LIGHTS) list.push([p.x, p.y - 20, 20, 100, 1.3, 0.5, 0.1]); });
        list.sort(function (a, b) { return b[3] * (b[4] + b[5]) - a[3] * (a[4] + a[5]); });
        var n = Math.min(G.LIGHTS, list.length), pos = new Float32Array(G.LIGHTS * 4), col = new Float32Array(G.LIGHTS * 3);
        for (i = 0; i < n; i++) { pos.set(list[i].slice(0, 4), i * 4); col.set(list[i].slice(4, 7), i * 3); }
        U.uLightPos = pos; U.uLightCol = col; U.uLights = n;
    }

    // o: {game, cam: {x, y, zoom}, px: device px per game px, slow}
    function render(o) {
        if (!api.ok || !S) return;
        var game = o.game, cam = o.cam, detail = SE.look.detail, i;
        var most = Math.min(o.px, 3.2);
        resize({ low: Math.min(most, 1), medium: Math.min(most, 1.6), high: most, auto: Math.min(most, quality) }[detail]);
        frameNo++;
        if (!RT.cloud) { RT.cloud = target(720, 450); RT.cloudOld = target(720, 450); }
        light();
        fillColumns(game);
        var sky = Math.exp(-storm.t * 7) * (storm.t < 0.5 ? 0.7 + 0.3 * Math.sin(storm.t * 60) : 0), near = 0, nearX = storm.x;
        if (game) game.hazards.forEach(function (h) { if (h.kind === 'storm' && h.flash > near) { near = h.flash; nearX = h.x; } });
        Object.assign(U, { uTime: time, uFrame: frameNo % 1024, uCam: [cam.x, cam.y, cam.zoom, canvas.width / W], uWind: wind, uFlashSky: calm ? 0 : Math.max(sky, near) * 0.8, uDrift: [drift, time * 0.0035] });
        lights(game);
        blend(false);
        fire.hue = metal();
        farAgain(Math.min(0.05, Math.max(0, time - (S.seenAt || time)))); S.seenAt = time;
        Object.assign(U, { uFar: RT.far, uFarWas: RT.farWas, uFarMix: S.farMix });
        blend(false);

        // the sky's clouds, kept from frame to frame
        var old = RT.cloudOld;
        RT.cloudOld = RT.cloud; RT.cloud = old;
        full('clouds', RT.cloud, { uPrev: RT.cloudOld, uKeep: S.fresh > 0 ? 0 : 0.86, uFlash: [nearX, 0, Math.max(sky, near) * 1.4, 0] });
        S.fresh--;

        // things
        var back = [], front = [], over = [], models = game ? tankModels(game, back, front) : [];
        // wrecks of earlier rounds, as long as there is room on the sheet
        var olds = SE.look.wrecks ? S.old.slice(0, Math.max(0, COLS * ROWS - models.length - 5)).map(function (o) {
            var f = at(o.x);
            o.y = o.y < f - 1 ? Math.min(f, o.y + 3) : f;
            q(back, o.x, o.y + 1, 26, 0, 5, 5, 0, 0, [0, 0, 0], 0.55);
            return { parts: M.wreck(o), x: o.x, y: o.y - 6 * big() + 3, big: big(), wear: [0.86, 1, S.weather.snowy || S.land.snowy ? 0.5 : 0, 0] };
        }) : [];
        models = olds.concat(models);
        drawPaths(back, game);
        drawBits(back, front);
        drawWeather(back, front, cam);
        drawCrows(front);
        if (S.burning) for (i = 2; i < W; i += 5) if (S.flame[i] > 0.1) q(front, i + 2 * pin(i), at(i) - 0.5, wind * 0.35 + 2 * (pin(i + 0.5) - 0.5), -(5.5 + 10 * pin(i * 1.7)) * (0.35 + 0.65 * S.flame[i]), 4.4, 4, pin(i + 0.2), 1.05, [1, 1, 1], 1);
        if (S.ring && !calm) { var rg = S.ring, rr = rg.r * (1 + 3.4 * Math.sqrt(rg.t)), ra = 0.5 * Math.pow(1 - rg.t / 1.5, 2); for (i = 0; i < 40; i++) { var ru = i / 40 * 6.283; q(back, rg.x + Math.cos(ru) * rr, rg.y + Math.sin(ru) * rr * 0.20, 15 + rr * 0.09, 0, 11 + rr * 0.03, 1, pin(i), 0, [0.85, 0.86, 0.9], ra); } }
        if (game) drawShots(game, back, front, over, models);
        var sprites = [];
        S.scenery.forEach(function (p) {
            var c = S.cells[p.c];
            sprites.push(p.x, p.y + 1.4 - (p.bob || 0), c.w * p.s, c.h * p.s, c.uv[0], c.uv[1], c.uv[2], c.uv[3], p.turn, p.flip ? 1 : 0, p.burnt, p.plant && !p.shove ? 0.6 : 0);
            if (p.flames > 0) for (var j = 0; j < 4; j++) q(front, p.x + (pin(j + p.c) - 0.5) * c.w * 0.5, p.y - c.h * p.s * (0.2 + 0.2 * j), wind * 0.4, -13 * Math.min(1, p.flames), 5, 4, j * 0.23, 1, [1, 1, 1], 1);
        });
        S.frogs.forEach(function (f) {
            if (f.y < -20) return;
            var c = S.cells[S.frogCell + (f.air ? 1 : 0)];
            sprites.push(f.x, f.y + 1.2, c.w * f.s, c.h * f.s, c.uv[0], c.uv[1], c.uv[2], c.uv[3], f.a, f.flip ? 1 : 0, 0, 0);
        });
        drawModels(models);
        fill(BUF.scenery, sprites); fill(BUF.back, back); fill(BUF.front, front); fill(BUF.over, over);

        full('scene', RT.a, { uClouds: RT.cloud });
        blend(true);
        into(RT.a);
        instances('sprite', BUF.scenery, 4, { uTex: TX.props, uTexH: TX.propsH });
        var push = new Float32Array(16);
        blows.slice(-4).forEach(function (b, j) { push.set([b.x, b.y, b.r, b.push * (1 - b.r / b.reach)], j * 4); });
        instances('grass', BUF.grass, 6, { uBlast: push });
        instances('bit', BUF.back, 4);
        instances('stamp', BUF.stamp, 4, { uTex: RT.atlas });
        instances('bit', BUF.front, 4);

        // explosions, at half the size
        if (volumes.length) {
            var vol = [];
            volumes.forEach(function (v) { vol.push(v.x, v.y, v.r, v.t, v.kind, v.seed, wind, (U.uGlowK > 0 ? 1 : 0.6) + 2 * v.hue); });
            fill(BUF.volume, vol);
            into(RT.half);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            instances('volume', BUF.volume, 4);
            full('copy', RT.a, { uSrc: RT.half, uMul: 1 });
        }
        blend(false);

        // liquid, and what bends the picture
        var seen = SE.spectacle.seen(game ? game.hazards : [], wind, S.hm), sea = S.hm.sea, now = RT.a, next = RT.b, t;
        if (seen || sea) {
            seen = seen || SE.spectacle.nothing();
            gl.bindTexture(gl.TEXTURE_2D, TX.water);
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, 1, gl.RGBA, gl.FLOAT, SE.spectacle.water);
            var rings = new Float32Array(16);
            splashes.forEach(function (s, j) { rings.set([s.x, s.t, s.k, 0], j * 4); });
            full('bend', next, Object.assign({}, seen, { uTime: time, uScene: now, uWater: TX.water, uSea: sea ? [sea.y, { water: 1, acid: 2, lava: 3 }[sea.kind], calm ? 0.4 : 1, 1] : [0, 0, 0, 0], uSeaRing: rings }));
            t = now; now = next; next = t;
        }
        if (BUF.over.n) { blend(true); into(now); instances('bit', BUF.over, 4); blend(false); }
        if (fire.active()) {
            fire.renderInside(now, next, [cam.x / W, 1 - cam.y / H, 1 / cam.zoom]);
            blend(false);
            t = now; now = next; next = t;
        }

        // glow
        full('bright', RT.down[0], { uSrc: now, uTexel: [1 / now.w, 1 / now.h] });
        for (i = 1; i < 6; i++) full('down', RT.down[i], { uSrc: RT.down[i - 1], uTexel: [1 / RT.down[i - 1].w, 1 / RT.down[i - 1].h] });
        for (i = 4; i >= 0; i--) { var low = i === 4 ? RT.down[5] : RT.up[i + 1]; full('upsample', RT.up[i], { uSrc: RT.down[i], uLow: low, uTexel: [1 / low.w, 1 / low.h], uMix: 0.92 }); }
        var sun = [(U.uSun[0] - cam.x) * cam.zoom / W + 0.5, 0.5 - (U.uSun[1] - cam.y) * cam.zoom / H];
        full('rays', RT.ray, { uSrc: RT.down[1], uFrom: sun });
        var haze = new Float32Array(16);
        heats.slice(-3).forEach(function (h, j) { haze.set([h.x, h.y, h.r, h.k * (1 - h.t / h.life) * Math.min(1, h.t * 3)], j * 4); });
        if (game && game.fires.length) { var f = game.fires[0]; haze.set([(f.lo + f.hi) / 2, at((f.lo + f.hi) / 2) - 30, (f.hi - f.lo) / 2 + 40, 1], 12); } else if (sea && sea.kind === 'lava') haze.set([480, sea.y - 10, 420, 0.7], 12);
        full('last', null, { uSrc: now, uBloom: RT.up[0], uRays: RT.ray, uHeat: haze, uBloomK: 0.085 * (S.sky.bloom || 1) * U.uGlowK, uRaysK: (S.sky.rays || 0.42) * SE.look.haze * U.uGlowK, uFlash: flash * 1.5, uSlow: o.slow || 0, uGrade: 1, uTint: [1, 1, 1],
            uShockC: shock ? [shock.x, shock.y, 12 + shock.t * 420, shock.k * (1 - shock.t / 0.8)] : [0, 0, 0, 0] });
    }

    // Automatic sharpness: fewer pixels when frames come late, more when there is room.
    function pace(ms, px) {
        if (SE.look.detail !== 'auto' || !api.ok || ms > 200) return;
        if (ms > 21) { slowFrames++; fastFrames = 0; } else { fastFrames++; if (fastFrames > 40) slowFrames = 0; }
        if (slowFrames > 14 && quality > 0.9) { quality = Math.max(0.9, quality * 0.82); slowFrames = 0; fastFrames = -600; api.tooMuch = quality * 1.05; }
        if (fastFrames > 240 && quality < Math.min(px, 3) && !(api.tooMuch && quality * 1.12 > api.tooMuch)) { quality = Math.min(px, 3, quality * 1.12); fastFrames = 0; }
    }

    var api = {
        turn: turn, save: save, load: load,
        ok: false, init: init, ground: ground, update: update, render: render, blast: blast, event: event, pace: pace, light: function () { if (S) S.fresh = 4; },
        show: function (on) { if (canvas) canvas.style.display = on && api.ok ? 'block' : 'none'; },
        ignite: function (x, y, k) { if (api.ok) fire.ignite(x, y, W, H, k); },
        ray: function (p) { rays.push({ fromX: p.fromX, fromY: p.fromY, x: p.x, y: p.y, t: 0, life: 0.7 }); },
        // for the console and for test scripts
        debug: { scene: function () { return S; }, gl: function () { return gl; }, quality: function (v) { if (v) quality = v; return quality; }, count: function () { return { bits: bits.length, volumes: volumes.length, lights: U.uLights }; }, tanks: tanks, fire: function () { return fire; }, still: function (t) { time = t; }, dpr: function () { return canvas.width / W; } }
    };
    SE.paint = api;
})(window.SE);
