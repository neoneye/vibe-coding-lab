// The colours of the painted battlefield: skies, weather and kinds of ground.
// Linear light; a sun may be brighter than 1.
window.SE = window.SE || {};

(function (SE) {
    'use strict';

    // sun: height on the picture in px, size in px. id is uSkyKind in paint-glsl.js.
    var SKIES = {
        dusk:  { id: 0, zen: [0.030, 0.034, 0.120], mid: [0.300, 0.090, 0.190], hor: [1.250, 0.420, 0.110], sun: [3.40, 1.40, 0.42], y: 262, size: 27, stars: 0.35, amb: [0.150, 0.140, 0.270], haze: [0.560, 0.220, 0.150], cloud: [0.100, 0.070, 0.150] },
        noon:  { id: 1, zen: [0.040, 0.170, 0.560], mid: [0.150, 0.400, 0.860], hor: [0.560, 0.780, 0.950], sun: [2.90, 2.65, 2.15], y: 92, size: 19, stars: 0, amb: [0.260, 0.340, 0.500], haze: [0.420, 0.590, 0.800], cloud: [0.330, 0.390, 0.500] },
        dawn:  { id: 2, zen: [0.070, 0.130, 0.380], mid: [0.460, 0.290, 0.500], hor: [0.980, 0.520, 0.330], sun: [2.90, 1.60, 0.78], y: 250, size: 23, stars: 0.12, amb: [0.150, 0.165, 0.320], haze: [0.380, 0.270, 0.330], cloud: [0.220, 0.180, 0.280] },
        night: { id: 3, zen: [0.004, 0.008, 0.030], mid: [0.010, 0.024, 0.080], hor: [0.028, 0.070, 0.150], sun: [0.62, 0.86, 1.45], y: 122, size: 31, stars: 1, amb: [0.045, 0.065, 0.150], haze: [0.022, 0.052, 0.120], cloud: [0.018, 0.028, 0.062] },
        doom:  { id: 4, zen: [0.022, 0.004, 0.008], mid: [0.260, 0.024, 0.014], hor: [1.700, 0.330, 0.030], sun: [3.80, 0.95, 0.20], y: 352, size: 46, stars: 0.1, amb: [0.150, 0.060, 0.085], haze: [0.520, 0.110, 0.030], cloud: [0.080, 0.022, 0.024] },
        toxic: { id: 5, zen: [0.012, 0.048, 0.032], mid: [0.110, 0.240, 0.045], hor: [0.780, 0.900, 0.110], sun: [2.30, 2.50, 0.60], y: 236, size: 24, stars: 0, amb: [0.130, 0.200, 0.120], haze: [0.330, 0.430, 0.060], cloud: [0.080, 0.130, 0.045] },
        alien: { id: 6, zen: [0.022, 0.012, 0.095], mid: [0.210, 0.045, 0.360], hor: [1.050, 0.330, 0.560], sun: [2.80, 1.25, 0.95], y: 262, size: 25, stars: 0.6, amb: [0.160, 0.120, 0.320], haze: [0.480, 0.180, 0.430], cloud: [0.120, 0.060, 0.210],
                 sun2: { col: [0.35, 1.35, 2.10], y: 190, size: 11 } },
        eclipse:   { id: 7, zen: [0.010, 0.014, 0.045], mid: [0.022, 0.028, 0.090], hor: [0.900, 0.350, 0.100], sun: [0.50, 0.55, 0.80], y: 150, size: 34, stars: 0.85, rays: 0.05, bloom: 0.45, amb: [0.070, 0.085, 0.190], haze: [0.085, 0.052, 0.070], cloud: [0.030, 0.034, 0.070] },
        earthrise: { id: 8, zen: [0.0015, 0.002, 0.005], mid: [0.002, 0.003, 0.007], hor: [0.006, 0.008, 0.014], sun: [3.30, 3.10, 2.85], y: 60, size: 13, stars: 1.3, rays: 0.015, bloom: 0.4, amb: [0.060, 0.075, 0.120], haze: [0.012, 0.015, 0.024], cloud: [0.040, 0.045, 0.060] },
        bloodmoon: { id: 9, zen: [0.010, 0.004, 0.012], mid: [0.050, 0.010, 0.022], hor: [0.230, 0.040, 0.034], sun: [1.75, 0.46, 0.26], y: 132, size: 46, stars: 0.7, amb: [0.090, 0.050, 0.085], haze: [0.120, 0.028, 0.030], cloud: [0.046, 0.016, 0.026] }
    };

    // id is uKind in paint-glsl.js. blade: how many, how tall, how wide, tip that glows.
    var GROUNDS = {
        grass:  { id: 0, soil: [[0.120, 0.070, 0.040], [0.250, 0.155, 0.085]], rock: [[0.115, 0.085, 0.070], [0.330, 0.215, 0.140]], vein: [0.900, 0.600, 0.140], stone: [0.330, 0.310, 0.280],
                  top: [[0.050, 0.130, 0.018], [0.170, 0.290, 0.040]], tip: [0.420, 0.520, 0.100], blade: [5200, 7.5, 1.15, 0], magma: [[1.35, 0.30, 0.030], [0.55, 0.06, 0.01]],
                  far: [[0.090, 0.085, 0.080], [0.230, 0.180, 0.130]], cap: [0.780, 0.830, 0.920], capLine: 3.6, tall: 1, dirt: [0.150, 0.092, 0.050], town: 1 },
        desert: { id: 1, soil: [[0.560, 0.260, 0.080], [0.860, 0.520, 0.210]], rock: [[0.330, 0.085, 0.035], [0.640, 0.250, 0.095]], vein: [0.100, 0.560, 0.470], stone: [0.560, 0.330, 0.170],
                  top: [[0.700, 0.390, 0.140], [0.950, 0.620, 0.280]], tip: [0.560, 0.440, 0.130], blade: [420, 8.5, 1.0, 0], magma: [[1.35, 0.30, 0.030], [0.55, 0.06, 0.01]],
                  far: [[0.330, 0.110, 0.055], [0.580, 0.260, 0.110]], cap: [0.700, 0.360, 0.170], capLine: 9, tall: 0.75, dirt: [0.480, 0.270, 0.110], town: 0.6 },
        arctic: { id: 2, soil: [[0.700, 0.800, 0.920], [0.360, 0.560, 0.790]], rock: [[0.045, 0.190, 0.380], [0.160, 0.430, 0.640]], vein: [0.500, 0.900, 1.000], stone: [0.260, 0.320, 0.400],
                  top: [[0.700, 0.790, 0.920], [0.900, 0.940, 1.000]], tip: [0.640, 0.760, 0.900], blade: [260, 6, 1.0, 0], magma: [[1.35, 0.30, 0.030], [0.55, 0.06, 0.01]],
                  far: [[0.110, 0.150, 0.220], [0.300, 0.360, 0.460]], cap: [0.880, 0.930, 1.000], capLine: 0.9, tall: 1.25, dirt: [0.700, 0.800, 0.920], town: 0.7, snowy: 1 },
        ash:    { id: 3, soil: [[0.075, 0.062, 0.062], [0.180, 0.145, 0.135]], rock: [[0.035, 0.032, 0.040], [0.130, 0.100, 0.098]], vein: [1.000, 0.240, 0.040], stone: [0.110, 0.100, 0.105],
                  top: [[0.090, 0.078, 0.076], [0.210, 0.170, 0.150]], tip: [0.260, 0.130, 0.055], blade: [900, 6, 0.9, 0], magma: [[1.70, 0.36, 0.030], [0.70, 0.07, 0.01]],
                  far: [[0.050, 0.042, 0.048], [0.150, 0.105, 0.095]], cap: [0.200, 0.150, 0.140], capLine: 9, tall: 1.35, dirt: [0.130, 0.105, 0.100], town: 1 },
        alien:  { id: 4, soil: [[0.150, 0.050, 0.200], [0.330, 0.130, 0.400]], rock: [[0.040, 0.050, 0.130], [0.130, 0.190, 0.330]], vein: [0.120, 1.000, 0.780], stone: [0.200, 0.110, 0.300],
                  top: [[0.050, 0.160, 0.170], [0.110, 0.420, 0.360]], tip: [0.300, 1.000, 0.700], blade: [2600, 9.5, 1.2, 0.8], magma: [[0.75, 0.16, 1.300], [0.30, 0.03, 0.55]],
                  far: [[0.120, 0.055, 0.200], [0.280, 0.130, 0.360]], cap: [0.200, 0.750, 0.680], capLine: 3.0, tall: 1.5, dirt: [0.260, 0.100, 0.330], town: 0 },
        flesh:  { id: 5, soil: [[0.720, 0.330, 0.250], [0.900, 0.640, 0.330]], rock: [[0.290, 0.018, 0.024], [0.620, 0.080, 0.070]], vein: [0.480, 0.090, 0.070], stone: [0.800, 0.720, 0.580],
                  top: [[0.640, 0.250, 0.190], [0.840, 0.420, 0.330]], tip: [0.050, 0.022, 0.014], blade: [620, 10, 0.75, 0], magma: [[1.10, 0.03, 0.040], [0.50, 0.01, 0.015]],
                  far: [[0.340, 0.070, 0.070], [0.560, 0.180, 0.150]], cap: [0.780, 0.460, 0.360], capLine: 4.2, tall: 1, dirt: [0.560, 0.070, 0.060], town: 0 },
        cake:   { id: 6, soil: [[0.940, 0.500, 0.640], [0.820, 0.500, 0.170]], rock: [[0.075, 0.026, 0.014], [0.230, 0.085, 0.036]], vein: [0.980, 0.920, 0.820], stone: [0.700, 0.120, 0.160],
                  top: [[0.930, 0.420, 0.580], [0.980, 0.640, 0.760]], tip: [0.300, 0.750, 0.950], blade: [900, 3.2, 1.5, 0], magma: [[1.30, 0.10, 0.200], [0.60, 0.02, 0.06]],
                  far: [[0.420, 0.200, 0.110], [0.780, 0.470, 0.350]], cap: [0.970, 0.900, 0.900], capLine: 1.8, tall: 1.2, dirt: [0.760, 0.440, 0.150], town: 0 },
        geode:  { id: 7, soil: [[0.110, 0.100, 0.130], [0.300, 0.250, 0.340]], rock: [[0.085, 0.022, 0.190], [0.520, 0.240, 0.820]], vein: [0.720, 0.380, 1.250], stone: [0.420, 0.330, 0.560],
                  top: [[0.170, 0.130, 0.230], [0.440, 0.330, 0.600]], tip: [0.800, 0.560, 1.200], blade: [520, 8, 1.7, 0.35], magma: [[0.55, 0.20, 1.350], [0.22, 0.04, 0.60]],
                  far: [[0.045, 0.026, 0.085], [0.170, 0.105, 0.260]], cap: [0.520, 0.360, 0.800], capLine: 2.6, tall: 1.2, dirt: [0.300, 0.200, 0.420], town: 0 },
        circuit:{ id: 8, soil: [[0.006, 0.085, 0.040], [0.012, 0.170, 0.080]], rock: [[0.016, 0.018, 0.024], [0.075, 0.085, 0.100]], vein: [0.920, 0.560, 0.160], stone: [0.500, 0.520, 0.540],
                  top: [[0.010, 0.110, 0.050], [0.020, 0.210, 0.100]], tip: [0.900, 0.620, 0.240], blade: [700, 6.5, 0.6, 0.5], magma: [[0.10, 0.75, 1.350], [0.02, 0.22, 0.60]],
                  far: [[0.020, 0.024, 0.030], [0.070, 0.088, 0.096]], cap: [0.560, 0.360, 0.120], capLine: 4.4, tall: 1.1, dirt: [0.030, 0.150, 0.080], town: 1 }
    };

    // cover and dark: of the clouds. drops, flakes, embers: things in the air.
    var WEATHERS = {
        clear:   { cover: 0, dark: 0 },
        rain:    { cover: 0.30, dark: 0.55, wet: 1, drops: 420, dim: 0.55 },
        thunder: { cover: 0.42, dark: 0.85, wet: 1, drops: 620, dim: 0.40, bolts: 1 },
        snow:    { cover: 0.22, dark: 0.25, snowy: 1, flakes: 420, dim: 0.75 },
        sand:    { cover: -0.1, dark: 0.1, sand: 0.8, grains: 260, dim: 0.72 },
        ash:     { cover: 0.25, dark: 0.7, soot: 170, embers: 130, dim: 0.8 },
        aurora:  { cover: -0.25, dark: 0, aurora: 1 },
        fog:     { cover: -0.05, dark: 0.15, fog: 1, dim: 0.86 },
        petals:  { cover: 0.05, dark: 0, petals: 240 },
        frogs:   { cover: 0.34, dark: 0.5, wet: 0.6, drops: 150, dim: 0.72, frogs: 26 }
    };

    // Skies, weather and ground that sit well together; chance takes one of these more often than not.
    var TRIOS = [
        ['dusk', 'clear', 'grass'], ['dusk', 'clear', 'ash'], ['dusk', 'ash', 'grass'], ['noon', 'clear', 'desert'], ['noon', 'snow', 'arctic'], ['noon', 'clear', 'cake'],
        ['dawn', 'clear', 'grass'], ['dawn', 'snow', 'arctic'], ['night', 'aurora', 'alien'], ['night', 'aurora', 'arctic'], ['night', 'thunder', 'grass'], ['night', 'clear', 'grass'],
        ['doom', 'ash', 'ash'], ['doom', 'thunder', 'flesh'], ['toxic', 'sand', 'flesh'], ['toxic', 'rain', 'grass'], ['alien', 'clear', 'alien'], ['alien', 'clear', 'desert']
    ];

    // Drawn by lot as well when nothing is chosen, not even the seed.
    var MORE = [
        ['eclipse', 'fog', 'grass'], ['eclipse', 'clear', 'desert'], ['earthrise', 'clear', 'ash'], ['earthrise', 'clear', 'circuit'], ['bloodmoon', 'frogs', 'grass'], ['bloodmoon', 'fog', 'geode'],
        ['night', 'fog', 'geode'], ['dawn', 'petals', 'grass'], ['dusk', 'petals', 'grass'], ['dawn', 'fog', 'grass'], ['bloodmoon', 'clear', 'desert'], ['dusk', 'fog', 'grass']
    ];
    // How easily what grows there burns.
    // What the title opens with, one of these.
    var FIRST = [['dusk', 'clear', 'grass'], ['dawn', 'petals', 'grass'], ['eclipse', 'fog', 'grass'], ['doom', 'ash', 'ash'], ['night', 'fog', 'geode'], ['earthrise', 'clear', 'circuit'], ['bloodmoon', 'frogs', 'grass'], ['alien', 'clear', 'alien'], ['dusk', 'fog', 'grass'], ['dawn', 'clear', 'desert']];
    var BURNS = { grass: 1, desert: 0.35, arctic: 0, ash: 0.15, alien: 0.8, flesh: 0.5, cake: 0.6, geode: 0, circuit: 0.7 };

    // A day for the 'Time of day' setting: [hour 0..1, sky, where the sun or moon stands across, how high in px, how strong its light].
    // Below 470 px it is behind the mountains.
    var DAY = [
        [0.00, 'dawn', 0.02, 400, 0.55], [0.06, 'dawn', 0.10, 280, 1], [0.24, 'noon', 0.40, 100, 1], [0.34, 'noon', 0.60, 100, 1], [0.50, 'dusk', 0.86, 262, 1], [0.57, 'dusk', 0.95, 420, 0.7], [0.62, 'night', 1.0, 540, 0.05],
        [0.64, 'night', 0.0, 540, 0.05], [0.72, 'night', 0.22, 190, 1], [0.80, 'night', 0.50, 112, 1], [0.90, 'night', 0.82, 220, 1], [0.97, 'dawn', 0.97, 560, 0.06], [0.98, 'dawn', 0.0, 560, 0.06], [1.00, 'dawn', 0.02, 400, 0.55]
    ];
    var START = { dawn: 0.07, noon: 0.28, dusk: 0.48, night: 0.74, eclipse: 0.3, earthrise: 0.3, bloodmoon: 0.76, doom: 0.53, toxic: 0.2, alien: 0.5 };
    // The sky at an hour, between the two it lies between.
    function skyAt(hour) {
        hour = ((hour % 1) + 1) % 1;
        var i = 1;
        while (i < DAY.length - 1 && DAY[i][0] < hour) i++;
        var a = DAY[i - 1], b = DAY[i], u = (hour - a[0]) / (b[0] - a[0]), A = SKIES[a[1]], B = SKIES[b[1]], out = {};
        function mix(p, q) { return p + (q - p) * u; }
        Object.keys(A).forEach(function (k) { out[k] = Array.isArray(A[k]) ? A[k].map(function (v, j) { return mix(v, B[k][j]); }) : typeof A[k] === 'number' ? mix(A[k], B[k]) : A[k]; });
        var strong = mix(a[4], b[4]);
        out.id = u < 0.5 ? A.id : B.id;
        out.across = mix(a[2], b[2]);
        out.y = mix(a[3], b[3]);
        out.sun = out.sun.map(function (v) { return v * strong; });
        return out;
    }

    SE.paintThemes = { MORE: MORE, FIRST: FIRST, BURNS: BURNS, START: START, skyAt: skyAt, TRIOS: TRIOS, SKIES: SKIES, GROUNDS: GROUNDS, WEATHERS: WEATHERS };
})(window.SE);
