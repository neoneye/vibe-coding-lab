  // -------- garment catalogue
  const KNIT_RIB = { cloth: 'ribknit', print: 'melange', colour: '#9c8577' };   // the taupe rib of the knitted shorts
  SF.GARMENTS = {
    hazmat: { name: 'Hazmat suit', cloth: 'coated', print: 'solid', colour: '#f0c31c', thread: '#d4aa12', stretch: [1, 1], usual: ['coated'], props: 'mask',
      fit: [{ key: 'ease', label: 'Ease', min: 3, max: 9, def: 5.5, step: 0.1, unit: 'cm' }, { key: 'hem', label: 'Leg opening', min: 36, max: 70, def: 50, step: 1, unit: 'cm' }],
      build: hazmat },
    jeans: { name: 'Jeans', cloth: 'denim', print: 'solid', colour: '#3a5378', thread: '#c98a2b', stretch: [1, 1], usual: ['denim', 'stretchdenim', 'chino'],
      fit: [{ key: 'length', label: 'Leg length', min: 60, max: 100, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg opening', min: 26, max: 62, def: 40, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 4, def: 1.4, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { denim: true, long: true }) },
    shorts: { name: 'Shorts', cloth: 'chino', print: 'solid', colour: '#b9a276', thread: '#a08c60', stretch: [1, 1], usual: ['chino', 'denim', 'linen', 'poplin'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 5, max: 32, def: 16, step: 1, unit: 'cm' }, { key: 'flare', label: 'Leg flare', min: 0, max: 100, def: 30, step: 1, unit: '%' }, { key: 'ease', label: 'Ease', min: 1, max: 5, def: 1.8, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f) },
    // Four women's shorts, after the owner's reference photos. All sit on the natural waist and are cut close.
    jeanshorts: { name: 'Jean shorts', cloth: 'stretchdenim', print: 'solid', colour: '#a9c3de', thread: '#e8eef5', stretch: [1, 1], usual: ['stretchdenim', 'denim', 'chino'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 4, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 2.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.5, max: 3, def: 0.8, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { denim: true, high: true, close: true, cuff: true }) },
    hotshorts: { name: 'Hot shorts', cloth: 'jersey', print: 'solid', colour: '#b9cde8', thread: '#b9cde8', stretch: [0.9, 0.95], usual: ['jersey', 'tricot'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 4, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.45, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true }) },
    metalshorts: { name: 'Silver shorts', cloth: 'foil', print: 'solid', colour: '#c9cdd3', thread: '#b4b8bf', stretch: [0.94, 0.97], usual: ['foil', 'satin', 'tricot'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 1, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { high: true, close: true, bigButton: true }) },
    // Two pairs of shorts after the owner's reference photos: black wet-look ones with a zip down the front, and striped knitted ones with deep ribbed cuffs.
    zipshorts: { name: 'Black zip-front shorts', cloth: 'pu', print: 'solid', colour: '#141418', thread: '#1b1b20', stretch: [0.9, 0.95], usual: ['pu', 'gloss', 'vinyl'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 4, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: -1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.45, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, bandH: 4, frontZip: true }) },
    knitshorts: { name: 'Striped knit shorts, ribbed cuffs', cloth: 'crochet', print: 'crochetstripe', colour: '#d07a44', thread: '#6f4f3d', stretch: [0.88, 0.94], usual: ['crochet', 'jersey'],
      fit: [{ key: 'cuffs', label: 'Cuffs', choices: ['Turned up', 'Down'], min: 0, max: 1, def: 0, step: 1 }, { key: 'length', label: 'Inside leg, above the cuff', min: 2, max: 14, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'cuffH', label: 'Cuff, turned up', min: 4, max: 10, def: 6.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 2, def: 0.7, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, bandH: 8.5, ribBand: true, bandFab: KNIT_RIB, ribCuff: KNIT_RIB, sidePocket: KNIT_RIB }) },
    // Two more pairs and a high-waisted brief, after the owner's reference photos.
    suedeshorts: { name: 'Beige suede shorts, zip pockets', cloth: 'suede', print: 'solid', colour: '#d2af85', thread: '#b9966a', stretch: [0.98, 0.99], usual: ['suede', 'chino', 'nappa'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 4.5, step: 0.5, unit: 'cm' }, { key: 'flare', label: 'Leg flare', min: 0, max: 100, def: 20, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the hips', min: -3, max: 6, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.5, max: 3, def: 0.9, step: 0.1, unit: 'cm' }],
      build: (b, f) => sidezipshorts(b, f, { low: true, bandH: 4.6, panels: true, zipPockets: { cloth: 'satin', print: 'solid', colour: '#dcc3a0' }, hem: 2.6, hemThread: '#f4ead8', zipColour: '#8f6f48', pullColour: '#d8c08a', seamNote: 'There is no fly, so the front is as plain as the back. Suede is sewn with a leather needle and a long stitch, and held with clips: a pin hole stays. Its pile has a direction, so all the pieces are cut with it running the same way.', hemNote: 'The hem is turned up and held by one row of long stitches in a thick, pale thread, so that it looks sewn by hand.' }) },
    creamshorts: { name: 'Beige faux-leather shorts, high waist', cloth: 'mattcoat', print: 'solid', colour: '#bda78f', thread: '#a8927a', stretch: [0.92, 0.96], usual: ['mattcoat', 'pu', 'gloss'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 6, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 1, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: -1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.5, step: 0.05, unit: 'cm' }],
      build: (b, f) => sidezipshorts(b, f, { high: true, close: true, smooth: true, bandH: 4.4, dart: 11, folds: true, bandStitch: true, hem: 2, hemRows: 2, zipColour: '#8d7a66', pullColour: '#b9a58e', seamNote: 'There is no fly: both are plain seams from the waist to the crotch. Coated cloth keeps every needle hole, so nothing is pinned and no seam is sewn twice.', hemNote: 'The hem is turned up once and held by two rows of stitching.' }) },
    meshbrief: { name: 'Black high-waisted brief, mesh panels', cloth: 'tricot', print: 'solid', colour: '#141416', thread: '#141416', stretch: [0.86, 0.94], usual: ['tricot', 'gloss', 'crinkle'],
      fit: [{ key: 'rise', label: 'Waist, from the natural waist', min: -10, max: 4, def: -2, step: 0.5, unit: 'cm' }, { key: 'leg', label: 'Leg cut height', min: -6, max: 10, def: -1, step: 0.5, unit: 'cm' }],
      build: meshbrief },
    goldshorts: { name: 'Gold shorts', cloth: 'foil', print: 'solid', colour: '#d9ab3c', thread: '#b88a2a', stretch: [0.94, 0.97], usual: ['foil', 'satin', 'tricot'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 1, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { high: true, close: true, bigButton: true }) },
    rainbowshorts: { name: 'Rainbow shorts', cloth: 'tricot', print: 'rainbow', colour: '#ff7fb6', thread: '#ff7fb6', stretch: [0.88, 0.94], usual: ['tricot', 'jersey'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 4.5, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 1, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.45, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true }) },
    // Three leggings, after the owner's reference photos: full-length, skin-tight knits with a wide waistband.
    fishnets: { name: 'Fishnet tights', cloth: 'net', print: 'fishnet2', colour: '#141416', thread: '#141416', stretch: [0.8, 0.9], usual: ['net'],
      fit: [{ key: 'net', label: 'Mesh size', choices: ['Large', 'Medium', 'Small', 'Micro'], min: 0, max: 3, def: 1, step: 1 }, { key: 'rise', label: 'Rise above the waist', min: -6, max: 4, def: 0, step: 0.5, unit: 'cm' }],
      build: (b, f) => hosiery(b, f, { tights: true, nets: ['fishnet1', 'fishnet2', 'fishnet3', 'fishnet4'] }) },
    lacestockings: { name: 'Lace stockings', cloth: 'net', print: 'floralnet', colour: '#141416', thread: '#141416', stretch: [0.8, 0.9], usual: ['net'],
      fit: [{ key: 'top', label: 'Top, below the crotch', min: 3, max: 22, def: 9, step: 0.5, unit: 'cm' }, { key: 'welt', label: 'Width of the lace top', min: 3, max: 11, def: 7.5, step: 0.5, unit: 'cm' }],
      build: (b, f) => hosiery(b, f, { welt: { print: 'lace' } }) },
    leggings: { name: 'Leggings', cloth: 'jersey', print: 'melange', colour: '#5d6a8c', thread: '#5d6a8c', stretch: [0.86, 0.93], usual: ['jersey', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 96, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true, vband: true }) },
    scrunchleggings: { name: 'Scrunch leggings', cloth: 'jersey', print: 'solid', colour: '#8a9460', thread: '#8a9460', stretch: [0.86, 0.93], usual: ['jersey', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 96, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true, vband: true, scrunch: true }) },
    meshleggings: { name: 'Mesh leggings', cloth: 'tricot', print: 'solid', colour: '#8d90a6', thread: '#8d90a6', stretch: [0.86, 0.93], usual: ['tricot', 'jersey'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 96, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true, mesh: true }) },
    silverleggings: { name: 'Speckled silver leggings', cloth: 'crackfoil', print: 'solid', colour: '#c9ccd2', thread: '#55575c', stretch: [0.86, 0.93], usual: ['crackfoil', 'foil', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 99, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: -3, step: 0.5, unit: 'cm' }, { key: 'ruche', label: 'Folds at the ankle', min: 0, max: 24, def: 11, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: ruchedleggings },
    shinyleggings: { name: 'Shiny leggings', cloth: 'gloss', print: 'solid', colour: '#ef7468', thread: '#f7f1e8', stretch: [0.86, 0.93], usual: ['gloss', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 96, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true, vband: true }) },
    snakeleggings: { name: 'Dark python foil leggings', cloth: 'snakefoil', print: 'foilsnake', colour: '#4a2c17', thread: '#1c1714', stretch: [0.86, 0.93], usual: ['snakefoil', 'gloss', 'holosnake', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 2, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true, bandH: 10 }) },
    zebraleggings: { name: 'Zebra leggings', cloth: 'tricot', print: 'zebragrey', colour: '#b4b7be', thread: '#3a3a3e', stretch: [0.86, 0.93], usual: ['tricot', 'jersey', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 96, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true }) },
    cargopants: { name: 'Balloon cargo trousers', cloth: 'poplin', print: 'solid', colour: '#5f6652', thread: '#555c49', stretch: [1, 1], usual: ['poplin', 'chino', 'linen'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 100, def: 98, step: 1, unit: '%' }, { key: 'hem', label: 'Leg width (round the leg)', min: 50, max: 110, def: 84, step: 1, unit: 'cm' }, { key: 'rise', label: 'Rise', min: -4, max: 8, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1, max: 5, def: 2.2, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, long: true, low: true, wide: 'balloon', tie: true, cargo: true }) },
    widesweats: { name: 'Grey wide-leg sweatpants', cloth: 'jersey', print: 'melange', colour: '#a9adb6', thread: '#a9adb6', stretch: [0.9, 0.95], usual: ['jersey', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 104, def: 102, step: 1, unit: '%' }, { key: 'hem', label: 'Leg width (round the leg)', min: 44, max: 100, def: 66, step: 1, unit: 'cm' }, { key: 'rise', label: 'Rise', min: -4, max: 8, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 1.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, long: true, low: true, wide: true }) },
    flarepants: { name: 'Flared pants', cloth: 'jersey', print: 'boho', colour: '#2fa6a0', thread: '#e9e6df', stretch: [0.88, 0.94], usual: ['jersey', 'tricot', 'crepe'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 100, def: 100, step: 1, unit: '%' }, { key: 'flare', label: 'Flare at the hem', min: 0, max: 14, def: 7.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.5, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, close: true, long: true, bell: true, tie: true, bandFab: { print: 'solid', colour: '#f1efe9' } }) },
    leathershorts: { name: 'Faux-leather shorts', cloth: 'pu', print: 'solid', colour: '#7b4326', thread: '#6d3a21', stretch: [0.92, 0.96], usual: ['pu', 'gloss', 'tricot'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 4, max: 30, def: 11, step: 1, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.5, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true }) },
    bikeshorts: { name: 'Bike shorts', cloth: 'tricot', print: 'pinkleopard', colour: '#ff86b4', thread: '#f0528a', stretch: [0.88, 0.94], usual: ['tricot', 'jersey'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 8, max: 36, def: 17, step: 1, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.45, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true }) },
    shirt: { name: 'Shirt', cloth: 'poplin', print: 'stripes', colour: '#e9eef5', thread: '#f2f2f2', stretch: [1, 1], usual: ['poplin', 'oxford', 'linen', 'flannel'],
      fit: [{ key: 'length', label: 'Length below the crotch line', min: -14, max: 12, def: 2, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1.2, max: 6, def: 2.6, step: 0.1, unit: 'cm' }],
      build: shirt },
    // Two jackets after the owner's reference photos: a plain black leather jacket and a glossy scale-embossed one.
    leatherjacket: { name: 'Leather jacket', cloth: 'leather', print: 'solid', colour: '#1c1c1f', thread: '#2a2a2e', stretch: [1, 1], usual: ['leather', 'snakeskin'],
      fit: [{ key: 'length', label: 'Length below the crotch line', min: -22, max: 0, def: -12, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 2, max: 7, def: 3.4, step: 0.1, unit: 'cm' }],
      build: (b, f) => shirt(b, f, { jacket: true }) },
    // Two quilted winter jackets after the owner's reference photos, both with a hood.
    pufferjacket: { name: 'Puffer jacket', cloth: 'quilt', print: 'solid', colour: '#9b9da4', thread: '#85878e', stretch: [1, 1], usual: ['quilt'],
      fit: [{ key: 'length', label: 'Length below the crotch line', min: -10, max: 40, def: 5, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 0, max: 60, def: 0, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 3, max: 8, def: 4.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => shirt(b, f, { jacket: true, puffer: true, pockets: false }) },
    bomber: { name: 'Teal-violet cropped bomber', cloth: 'duofoil', print: 'solid', colour: '#35c4c8', thread: '#4b6fd0', stretch: [1, 1], usual: ['duofoil', 'foil', 'holofoil', 'satin'],
      fit: [{ key: 'crop', label: 'Hem, from just below the waist', min: -8, max: 12, def: 3, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 25, max: 62, def: 52, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1.4, max: 4, def: 2.4, step: 0.1, unit: 'cm' }],
      build: bomber },
    satinshirt: { name: 'Mint satin shirt, painted flowers', cloth: 'silksatin', print: 'solid', colour: '#a2d8b2', thread: '#8fc49d', stretch: [1, 1], usual: ['silksatin', 'satin', 'crepe', 'gloss'],
      fit: [{ key: 'length', label: 'Hem, below the hip', min: -14, max: 14, def: 0, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 20, max: 56, def: 46, step: 1, unit: 'cm' }, { key: 'full', label: 'Fullness of the sleeves', min: 0, max: 4, def: 1.4, step: 0.2, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 1, step: 0.1, unit: 'cm' }],
      build: satinshirt },
    puffercoat: { name: 'Puffer coat', cloth: 'quilt', print: 'solid', colour: '#a31f33', thread: '#8a1a2b', stretch: [1, 1], usual: ['quilt'],
      fit: [{ key: 'length', label: 'Length below the crotch line', min: -10, max: 40, def: 24, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 0, max: 60, def: 32, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 3, max: 8, def: 4.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => shirt(b, f, { jacket: true, puffer: true }) },
    snakejacket: { name: 'Snake-skin jacket', cloth: 'snakeskin', print: 'solid', colour: '#141416', thread: '#26262a', stretch: [1, 1], usual: ['snakeskin', 'leather'],
      fit: [{ key: 'length', label: 'Length below the crotch line', min: -22, max: 0, def: -12, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 2, max: 7, def: 3.4, step: 0.1, unit: 'cm' }],
      build: (b, f) => shirt(b, f, { jacket: true }) },
    dress: { name: 'Dress', cloth: 'crepe', print: 'floral', colour: '#27324f', thread: '#27324f', stretch: [1, 1], usual: ['crepe', 'satin', 'linen', 'poplin', 'jersey'],
      fit: [{ key: 'length', label: 'Skirt length', min: 30, max: 100, def: 62, step: 1, unit: 'cm' }, { key: 'flare', label: 'Skirt flare', min: 0, max: 100, def: 45, step: 1, unit: '%' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 11, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 1.5, step: 0.1, unit: 'cm' }],
      build: dress },
    bluedress: { name: 'Blue dress', cloth: 'vinyl', print: 'solid', colour: '#1d46c6', thread: '#cf1f2e', stretch: [0.92, 0.96], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 60, def: 30, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 14, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.5, step: 0.1, unit: 'cm' }],
      build: (b, f) => dress(b, { ...f, flare: 0 }, { tight: true, strap: 1.1, trim: { colour: '#cf1f2e' } }) },
    golddress: { name: 'Gold dress', cloth: 'satin', print: 'dragon', colour: '#e3b94e', thread: '#c7332b', stretch: [1, 1], usual: ['satin', 'crepe', 'poplin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 80, def: 31, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 4, max: 30, def: 6, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 0.9, step: 0.1, unit: 'cm' }],
      build: qipao },
    longdress: { name: 'Long dress', cloth: 'jersey', print: 'solid', colour: '#dcc7ab', thread: '#17171a', stretch: [0.95, 0.98], usual: ['jersey', 'crepe', 'tricot'],
      fit: [{ key: 'length', label: 'Skirt length', min: 50, max: 115, def: 92, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.8, step: 0.1, unit: 'cm' }, { key: 'slit', label: 'Side slits', min: 0, max: 60, def: 42, step: 1, unit: 'cm' }],
      build: longdress },
    chaindress: { name: 'Chainmail dress', cloth: 'chainmail', print: 'solid', colour: '#c9ccd2', thread: '#aeb2b9', stretch: [1, 1], usual: ['chainmail', 'foil', 'satin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 70, def: 31, step: 1, unit: 'cm' }, { key: 'flare', label: 'Skirt flare', min: 0, max: 100, def: 6, step: 1, unit: '%' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 13, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 1.3, step: 0.1, unit: 'cm' }],
      build: (b, f) => dress(b, f, { strap: 1.1 }) },
    swimsuit: { name: 'Swimsuit', cloth: 'tricot', print: 'solid', colour: '#c2264b', thread: '#c2264b', stretch: [0.86, 0.94], usual: ['tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 5, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 8, max: 24, def: 15, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 8, max: 34, def: 24, step: 0.5, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 0, step: 1 }],
      build: swimsuit },
    snakesuit: { name: 'One-sleeve snake swimsuit', cloth: 'tricot', print: 'pinksnake', colour: '#f4a3bd', thread: '#c9697f', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 13, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 14, def: 10, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, zip: 0 }, { plain: true, one: true }) },
    lasersuit: { name: 'Laser-cut swimsuit', cloth: 'tricot', print: 'solid', colour: '#151517', thread: '#151517', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 9, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 8, max: 24, def: 11, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 8, max: 34, def: 22, step: 0.5, unit: 'cm' }],
      build: (b, f) => swimsuit(b, { ...f, zip: 0 }, { front: { print: 'lasercut' } }) },
    catswim: { name: 'Two-cats swimsuit', cloth: 'tricot', print: 'solid', colour: '#1f2f5c', thread: '#1f2f5c', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 14, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 12, def: 10, step: 0.5, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20, zip: 0 }, { plain: true, sleeveless: true, cutIn: 0.78, neckOut: 3, front: { print: 'yincats' }, back: { print: 'yincats2' } }) },
    rashsuit: { name: 'Long-sleeve swimsuit', cloth: 'tricot', print: 'solid', colour: '#f2c81e', thread: '#f2c81e', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 11, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 14, def: 4.5, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 1, step: 1 }],
      build: rashsuit },
    cutoutsuit: { name: 'Cut-out swimsuit', cloth: 'gloss', print: 'solid', colour: '#f1f2f4', thread: '#e2e4e8', stretch: [0.86, 0.94], usual: ['gloss', 'tricot', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 12, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Size of the cut-outs', min: 40, max: 130, def: 100, step: 1, unit: '%' }, { key: 'back', label: 'Back depth', min: 2, max: 30, def: 16, step: 0.5, unit: 'cm' }],
      build: cutoutsuit },
    // Two catsuits after the owner's reference photos.
    catsuitred: { name: 'Red catsuit', cloth: 'vinyl', print: 'solid', colour: '#b5121f', thread: '#8f0e18', stretch: [0.9, 0.95], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 2, step: 1 }],
      build: catsuit },
    catsuitbeige: { name: 'Beige catsuit', cloth: 'vinyl', print: 'solid', colour: '#c9a57e', thread: '#a88560', stretch: [0.9, 0.95], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 1, step: 1 }],
      build: catsuit },
    goldsuit: { name: 'Gold-shoulder suit', cloth: 'gloss', print: 'solid', colour: '#17181c', thread: '#c9a13a', stretch: [0.9, 0.95], usual: ['gloss', 'vinyl', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 1, step: 1 }],
      build: (b, f) => catsuit(b, f, { gold: true }) },
    hololeggings: { name: 'Holographic leggings', cloth: 'holo', print: 'solid', colour: '#0d0d10', thread: '#0d0d10', stretch: [0.9, 0.95], usual: ['holo', 'vinyl', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 6, def: 4, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true, long: true }) },
    zipbody: { name: 'Zip bodysuit', cloth: 'vinyl', print: 'solid', colour: '#c8101c', thread: '#9c0d16', stretch: [0.9, 0.95], usual: ['vinyl', 'holo', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 9, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 14, def: 1.4, step: 0.2, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 1, step: 1 }],
      build: (b, f) => rashsuit(b, f, { plain: true, collar: true }) },
    sidedress: { name: 'Side-strap dress', cloth: 'jersey', print: 'solid', colour: '#8e1f2b', thread: '#8e1f2b', stretch: [0.92, 0.96], usual: ['jersey', 'tricot', 'crepe'],
      fit: [{ key: 'length', label: 'Skirt length', min: 24, max: 60, def: 36, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 9, def: 2.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => slipdress(b, f, { open: true }) },
    glossdress: { name: 'Glossy midi dress', cloth: 'vinyl', print: 'solid', colour: '#0d0d0f', thread: '#0d0d0f', stretch: [1, 1], usual: ['vinyl', 'pu', 'leather'],
      fit: [{ key: 'length', label: 'Skirt length', min: 30, max: 95, def: 72, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 4, max: 20, def: 13, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 1, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { v: true }) },
    goldslip: { name: 'Gold slip dress', cloth: 'foil', print: 'solid', colour: '#d9ab3c', thread: '#b98f2c', stretch: [0.92, 0.96], usual: ['foil', 'holofoil', 'satin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 24, max: 60, def: 34, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 9, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.5, step: 0.1, unit: 'cm' }],
      build: (b, f) => slipdress(b, f, { cross: true }) },
    pinkslip: { name: 'Iridescent pink dress', cloth: 'holofoil', print: 'solid', colour: '#c63a97', thread: '#a02f7a', stretch: [0.92, 0.96], usual: ['holofoil', 'foil', 'holo'],
      fit: [{ key: 'length', label: 'Skirt length', min: 24, max: 60, def: 32, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 9, def: 4.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.5, step: 0.1, unit: 'cm' }],
      build: (b, f) => slipdress(b, f, { cross: true }) },
    harlequindress: { name: 'Harlequin mesh dress', cloth: 'chainmail', print: 'harlequin', colour: '#d6b25a', thread: '#b8963f', stretch: [1, 1], usual: ['chainmail', 'sequin', 'foil'],
      fit: [{ key: 'length', label: 'Skirt length', min: 24, max: 60, def: 36, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 9, def: 5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.5, max: 3, def: 1.2, step: 0.1, unit: 'cm' }],
      build: (b, f) => slipdress(b, f, { cross: true, points: true }) },
    chainskirt: { name: 'Gold mesh skirt', cloth: 'chainmail', print: 'solid', colour: '#e0b548', thread: '#b8963f', stretch: [1, 1], usual: ['chainmail', 'sequin', 'foil'],
      fit: [{ key: 'length', label: 'Length', min: 14, max: 45, def: 24, step: 1, unit: 'cm' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -22, max: -6, def: -14, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.8, step: 0.1, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { chain: true }) },
    leatherskirt: { name: 'Pleated leather skirt', cloth: 'pu', print: 'solid', colour: '#141416', thread: '#141416', stretch: [1, 1], usual: ['pu', 'leather', 'vinyl'],
      fit: [{ key: 'length', label: 'Length below the yoke', min: 14, max: 50, def: 30, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 80, def: 42, step: 1, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -8, max: 5, def: 3, step: 0.5, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { pleats: 30, band: 9 }) },
    pinkskirt: { name: 'Iridescent flared skirt', cloth: 'holofoil', print: 'solid', colour: '#e58ac0', thread: '#c66fa3', stretch: [0.95, 0.97], usual: ['holofoil', 'foil', 'gloss'],
      fit: [{ key: 'length', label: 'Length below the yoke', min: 10, max: 40, def: 17, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 90, def: 55, step: 1, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -12, max: 4, def: -3, step: 0.5, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { waves: 14, band: 9, vband: 2.2 }) },
    dotskirt: { name: 'Tiered polka-dot skirt', cloth: 'crepe', print: 'dots', colour: '#e3222b', thread: '#e3222b', stretch: [1, 1], usual: ['crepe', 'poplin', 'jersey'],
      fit: [{ key: 'length', label: 'Length below the waistband', min: 16, max: 50, def: 26, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 90, def: 50, step: 1, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -8, max: 5, def: 2, step: 0.5, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { tiers: 2, band: 8, shirred: true, waves: 11 }) },
    tutu: { name: 'Dusty-pink tulle skirt, frilled hem', cloth: 'softtulle', print: 'solid', colour: '#b07a88', thread: '#9c6876', stretch: [1, 1], usual: ['softtulle', 'tulle', 'crepe'],
      fit: [{ key: 'length', label: 'Length below the waistband', min: 18, max: 48, def: 30, step: 1, unit: 'cm' }, { key: 'puff', label: 'How far it stands out', min: 50, max: 140, def: 100, step: 5, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -8, max: 5, def: 2, step: 0.5, unit: 'cm' }],
      build: tutuskirt },
    silverskirt: { name: 'Silver flared skirt', cloth: 'foil', print: 'solid', colour: '#c9ccd2', thread: '#b4b8bf', stretch: [0.95, 0.97], usual: ['foil', 'holofoil', 'gloss'],
      fit: [{ key: 'length', label: 'Length below the yoke', min: 8, max: 40, def: 14, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 90, def: 50, step: 1, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -14, max: 4, def: -7, step: 0.5, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { waves: 12, band: 8, vband: 3.6 }) },
    tennisskirt: { name: 'Tennis skirt', cloth: 'tricot', print: 'solid', colour: '#f4f4f1', thread: '#e2e2de', stretch: [0.95, 0.97], usual: ['tricot', 'jersey', 'poplin'],
      fit: [{ key: 'length', label: 'Length below the yoke', min: 14, max: 50, def: 26, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 80, def: 34, step: 1, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -8, max: 5, def: 2, step: 0.5, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { pleats: 56, band: 8 }) },
    stripebikini: { name: 'Striped bikini', cloth: 'tricot', print: 'pastel', colour: '#f6efe6', thread: '#f3e9de', stretch: [0.86, 0.94], usual: ['tricot'],
      fit: [{ key: 'cup', label: 'Cup size', min: 70, max: 135, def: 104, step: 1, unit: '%' }, { key: 'rise', label: 'Bottom rise', min: -3, max: 10, def: 4.5, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 2, step: 0.5, unit: 'cm' }],
      build: bikini },
    blueshorts: { name: 'Glossy blue shorts', cloth: 'gloss', print: 'solid', colour: '#1c96d6', thread: '#1c96d6', stretch: [0.88, 0.94], usual: ['gloss', 'tricot', 'vinyl'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 1, max: 14, def: 2.5, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 8, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 5, def: -1, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.4, step: 0.05, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, close: true }) },
    tubetop: { name: 'Zip tube top', cloth: 'vinyl', print: 'solid', colour: '#0c0c0e', thread: '#0c0c0e', stretch: [0.9, 0.95], usual: ['vinyl', 'pu', 'holo'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: 0, max: 14, def: 7, step: 0.5, unit: 'cm' }, { key: 'top', label: 'Top edge, above the bust point', min: 3, max: 10, def: 6, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.2, max: 2, def: 0.4, step: 0.1, unit: 'cm' }],
      build: (b, f) => top(b, f, { kind: 'tube', point: 2.4 }) },
    vesttop: { name: 'Leather zip vest', cloth: 'pu', print: 'solid', colour: '#151517', thread: '#151517', stretch: [1, 1], usual: ['pu', 'leather', 'vinyl'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -12, max: 10, def: -2, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 14, def: 1.4, step: 0.2, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.8, step: 0.1, unit: 'cm' }],
      build: (b, f) => top(b, f, { kind: 'vest', point: 1.5 }) },
    snapshirt: { name: 'Red snap shirt', cloth: 'vinyl', print: 'solid', colour: '#d3122a', thread: '#a80e21', stretch: [1, 1], usual: ['vinyl', 'pu', 'satin'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -22, max: 4, def: -15, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 16, def: 6, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.9, step: 0.1, unit: 'cm' }],
      build: (b, f) => top(b, f, { kind: 'shirt', point: -1.5 }) },
    croptop: { name: 'Glossy crop top', cloth: 'gloss', print: 'solid', colour: '#f3a9c9', thread: '#f3a9c9', stretch: [0.86, 0.94], usual: ['gloss', 'tricot', 'jersey'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: 4, max: 20, def: 12, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 10, def: 6, step: 0.5, unit: 'cm' }],
      build: croptop },
    plungedress: { name: 'Brown plunge halter dress', cloth: 'crepe', print: 'solid', colour: '#6a3d2c', thread: '#6a3d2c', stretch: [1, 1], usual: ['crepe', 'jersey', 'satin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 70, def: 36, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.7, step: 0.1, unit: 'cm' }],
      build: plungedress },
    skaterred: { name: 'Red vinyl halter skater dress', cloth: 'vinyl', print: 'solid', colour: '#d0101f', thread: '#b50d1a', stretch: [0.94, 0.97], usual: ['vinyl', 'gloss', 'holo'],
      fit: [{ key: 'length', label: 'Skirt length', min: 16, max: 45, def: 26, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 80, def: 38, step: 1, unit: '%' }, { key: 'drop', label: 'Skirt seam, below the waist', min: 0, max: 14, def: 8, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back scoop, above the waist', min: -2, max: 12, def: 4, step: 0.5, unit: 'cm' }],
      build: skaterhalter },
    cutdress: { name: 'Red one-shoulder cut-out dress', cloth: 'mattcoat', print: 'solid', colour: '#c00f1c', thread: '#a80c17', stretch: [0.88, 0.95], usual: ['mattcoat', 'gloss', 'vinyl', 'tricot'],
      fit: [{ key: 'length', label: 'Skirt length', min: 2, max: 30, def: 12, step: 1, unit: 'cm' }, { key: 'hip', label: 'Skirt top at the left hip', min: -6, max: 6, def: -1, step: 0.5, unit: 'cm' }, { key: 'hole', label: 'Opening over the chest', min: 2, max: 9, def: 6.5, step: 0.5, unit: 'cm' }],
      build: cutdress },
    keyholemini: { name: 'Black ruched mini, wired keyhole', cloth: 'jersey', print: 'solid', colour: '#2a2a2f', thread: '#242428', stretch: [0.92, 0.97], usual: ['jersey', 'tricot', 'crepe', 'gloss'],
      fit: [{ key: 'length', label: 'Length', min: 4, max: 34, def: 13, step: 1, unit: 'cm' }, { key: 'deep', label: 'Bottom of the keyhole, above the waist', min: -2, max: 12, def: 4, step: 0.5, unit: 'cm' }, { key: 'top', label: 'Points, above the bust', min: 4, max: 13, def: 8.5, step: 0.5, unit: 'cm' }],
      build: keyholemini },
    drapehalter: { name: 'White draped halter mini', cloth: 'crepe', print: 'solid', colour: '#f1efec', thread: '#e2dfda', stretch: [0.97, 0.98], usual: ['crepe', 'jersey', 'satin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 2, max: 30, def: 9, step: 1, unit: 'cm' }, { key: 'drop', label: 'Seam, below the waist', min: 2, max: 13, def: 8, step: 0.5, unit: 'cm' }, { key: 'blouse', label: 'How much it blouses', min: 0.5, max: 4, def: 1.8, step: 0.1, unit: 'cm' }, { key: 'back', label: 'Back scoop, above the waist', min: -4, max: 12, def: 6, step: 0.5, unit: 'cm' }],
      build: drapehalter },
    wingcorset: { name: 'Holographic corset with wings', cloth: 'rainbowfoil', print: 'solid', colour: '#e2e7ee', thread: '#e6e8ec', stretch: [1, 1], usual: ['rainbowfoil', 'holofoil', 'foil', 'holo'],
      fit: [{ key: 'low', label: 'Lower edge, from the hip', min: -4, max: 10, def: 2, step: 0.5, unit: 'cm' }, { key: 'gap', label: 'Gap at the back', min: 1, max: 9, def: 4.5, step: 0.5, unit: 'cm' }, { key: 'wing', label: 'Hip wings', min: 5, max: 22, def: 14, step: 0.5, unit: 'cm' }, { key: 'leaf', label: 'Shoulder wings', min: 40, max: 140, def: 100, step: 5, unit: '%' }],
      build: wingcorset },
    sequindress: { name: 'Black sequin bell-sleeve dress', cloth: 'sequin', print: 'solid', colour: '#1b1b20', thread: '#1b1b20', stretch: [1, 1], usual: ['sequin', 'satin', 'crepe'],
      fit: [{ key: 'length', label: 'Skirt length', min: 30, max: 95, def: 40, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 4, def: 2.2, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, { ...f, neck: 4 }, { v: true, boat: true, backDrop: 30, bell: 7, notes: { 'Overlock the raw edges': 'Sequins in the seam allowances are crushed or picked off first, so the needle does not strike them and the seams lie flat. The cleared edges are then overlocked.', 'Shoulder seams': 'Short seams: the neck is cut wide and shallow, and the back is scooped out almost to the waist, so the shoulders are all that carries the dress.', 'Set in the sleeves': 'Long sleeves that flare from the elbow to the wrist, set in flat.' } }) },
    knitdress: { name: 'White knit dress, mock neck', cloth: 'stockinette', print: 'solid', colour: '#efecf0', thread: '#e2dfe4', stretch: [0.94, 0.97], usual: ['stockinette', 'ribknit', 'jersey'],
      fit: [{ key: 'length', label: 'Length, below the hip', min: 12, max: 70, def: 32, step: 1, unit: 'cm' }, { key: 'collar', label: 'Height of the neck', min: 1.8, max: 6, def: 3.4, step: 0.2, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.7, step: 0.1, unit: 'cm' }],
      build: knitdress },
    halterdress: { name: 'White halter dress', cloth: 'linen', print: 'solid', colour: '#f3f0e8', thread: '#e9e5da', stretch: [1, 1], usual: ['linen', 'poplin', 'crepe'],
      fit: [{ key: 'length', label: 'Skirt length', min: 40, max: 105, def: 88, step: 1, unit: 'cm' }, { key: 'flare', label: 'Skirt flare', min: 0, max: 100, def: 55, step: 1, unit: '%' }, { key: 'ease', label: 'Ease', min: 0.6, max: 4, def: 1, step: 0.1, unit: 'cm' }],
      build: halterdress },
    metalsuit: { name: 'Pearl racer swimsuit', cloth: 'pearl', print: 'solid', colour: '#e6e8ee', thread: '#c9cdd6', stretch: [0.86, 0.94], usual: ['pearl', 'gloss', 'holofoil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 14, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 11, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the back opening', min: 40, max: 100, def: 92, step: 1, unit: '%' }, { key: 'low', label: 'Opening ends below the waist', min: -4, max: 8, def: 1, step: 0.5, unit: 'cm' }],
      build: pearlracer },
    // Two two-piece sets after the owner's reference photos, without the print and the lettering on them.
    heartset: { name: 'White rib set, lace and hearts', cloth: 'finerib', print: 'solid', colour: '#f7f7f5', thread: '#e6e6e4', stretch: [0.86, 0.94], usual: ['finerib', 'tricot', 'jersey'],
      fit: [{ key: 'trim', label: 'Lace', choices: ['Pink', 'Lilac'], min: 0, max: 1, def: 0, step: 1 }, { key: 'gap', label: 'Gap in the middle', min: 1.6, max: 6, def: 3.4, step: 0.2, unit: 'cm' }, { key: 'hole', label: 'Roundness of the openings', min: 0, max: 3, def: 1.5, step: 0.1, unit: 'cm' }, { key: 'rise', label: 'Waist of the brief', min: -4, max: 6, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'hips', label: 'Straps, rise over the hips', min: 0, max: 14, def: 6, step: 0.5, unit: 'cm' }],
      build: heartset },
    neckset: { name: 'Silver two-piece, high neck', cloth: 'metallycra', print: 'solid', colour: '#dde1e8', thread: '#8d9199', stretch: [0.86, 0.94], usual: ['metallycra', 'smoothfoil', 'satinlycra', 'gloss'],
      fit: [{ key: 'low', label: 'Hem, below the under-bust', min: -1, max: 10, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'collar', label: 'Height of the neck band', min: 1, max: 5.5, def: 3, step: 0.2, unit: 'cm' }, { key: 'rise', label: 'Front of the brief', min: -5, max: 8, def: 0, step: 0.5, unit: 'cm' }, { key: 'hips', label: 'Brief, rise over the hips', min: 2, max: 14, def: 8.5, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 1.5, max: 10, def: 3, step: 0.5, unit: 'cm' }],
      build: neckset },
    bluebikini: { name: 'Ruched blue bikini', cloth: 'tricot', print: 'solid', colour: '#a9bfe8', thread: '#a9bfe8', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'cup', label: 'Cup size', min: 70, max: 135, def: 100, step: 1, unit: '%' }, { key: 'rise', label: 'Bottom rise', min: -3, max: 10, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 2, step: 0.5, unit: 'cm' }],
      build: (b, f) => bikini(b, f, { balcony: true, ruched: true }) },
    whitebottom: { name: 'White bikini bottom', cloth: 'crinkle', print: 'solid', colour: '#f5f5f2', thread: '#eeeeee', stretch: [0.8, 0.9], usual: ['crinkle', 'tricot'],
      fit: [{ key: 'rise', label: 'Bottom rise', min: -3, max: 16, def: 12, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 2.5, step: 0.5, unit: 'cm' }],
      build: (b, f) => bikini(b, f, { bottomOnly: true }) },
    holosuit: { name: 'Iridescent high-neck swimsuit', cloth: 'hololycra', print: 'solid', colour: '#e39ccd', thread: '#b56ea4', stretch: [0.86, 0.94], usual: ['hololycra', 'holofoil', 'pearl'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 12, def: 1.4, step: 0.2, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 2, step: 1 }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20 }, { plain: true, collar: true, sleeveless: true, cutIn: 0.78, neckOut: 0.6 }) },
    chainsuit: { name: 'White chain monokini', cloth: 'tricot', print: 'solid', colour: '#f6f6f3', thread: '#ebebe6', stretch: [0.86, 0.94], usual: ['tricot', 'gloss', 'crinkle'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 13, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 20, max: 90, def: 42, step: 1, unit: '%' }].slice(0, 1),
      build: (b, f) => monokini(b, { ...f, waist: 42 }, { ring: true, metal: '#d9b24a', vee: true, belt: true, halter: true }) },
    goldlace: { name: 'Gold lace-up monokini', cloth: 'foil', print: 'solid', colour: '#d9ab3c', thread: '#efe6d2', stretch: [0.86, 0.94], usual: ['foil', 'holofoil', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 16, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 58, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { halter: true, plunge: true, lace: { cloth: 'tricot', colour: '#efe6d2' }, side: { cloth: 'tricot', colour: '#efe6d2' } }) },
    olivering: { name: 'Olive ring monokini', cloth: 'gloss', print: 'solid', colour: '#6c7748', thread: '#5d6740', stretch: [0.86, 0.94], usual: ['gloss', 'tricot', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 20, max: 90, def: 30, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { halter: true, side: {}, hipRings: true, backBand: 1 }) },
    blackcutouts: { name: 'Black two-keyhole monokini', cloth: 'tricot', print: 'solid', colour: '#141416', thread: '#141416', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 12, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 66, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { halter: true, keyhole: 2, keyLow: 10, ring: true, ring2: true, side: {}, sideW: 2.6, backBand: 4.5 }) },
    leopardblock: { name: 'Black and leopard monokini', cloth: 'tricot', print: 'solid', colour: '#141416', thread: '#141416', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 13, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 62, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { halter: true, keyhole: true, ring: true, side: {}, sideW: 2.6, backBand: 4.5, block: { print: 'leopard', colour: '#e7c9b8' } }) },
    tricolor: { name: 'Three-colour one-shoulder swimsuit', cloth: 'tricot', print: 'solid', colour: '#27b9ea', thread: '#27b9ea', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'rise', label: 'Bottom rise', min: 0, max: 16, def: 9, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 6, step: 0.5, unit: 'cm' }],
      build: (b, f) => panelsuit(b, f, 'tricolor') },
    blackshoulder: { name: 'Black one-shoulder swimsuit', cloth: 'crinkle', print: 'solid', colour: '#151517', thread: '#151517', stretch: [0.8, 0.9], usual: ['crinkle', 'tricot'],
      fit: [{ key: 'rise', label: 'Bottom rise', min: 0, max: 16, def: 7, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 4, step: 0.5, unit: 'cm' }],
      build: (b, f) => panelsuit(b, f, 'shoulder') },
    crosshalter: { name: 'Cross-halter three-colour swimsuit', cloth: 'tricot', print: 'solid', colour: '#cc1f2c', thread: '#cc1f2c', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'rise', label: 'Bottom rise', min: 4, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 6, step: 0.5, unit: 'cm' }],
      build: (b, f) => panelsuit(b, f, 'cross') },
    colorbands: { name: 'Colour-band swimsuit', cloth: 'gloss', print: 'solid', colour: '#16171e', thread: '#16171e', stretch: [0.86, 0.94], usual: ['gloss', 'tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 12, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 12, def: 9, step: 0.5, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20, zip: 0 }, { plain: true, sleeveless: true, cutIn: 0.78, neckOut: 3, front: { print: 'slantbands' }, back: { print: 'slantbands' } }) },
    hourglass: { name: 'Hourglass-stripe swimsuit', cloth: 'tricot', print: 'solid', colour: '#f7f7f4', thread: '#f7f7f4', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 14, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 12, def: 10, step: 0.5, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20, zip: 0 }, { plain: true, sleeveless: true, cutIn: 0.78, neckOut: 3, front: { print: 'hourglass' }, back: { print: 'hourglass' } }) },
    sequinchains: { name: 'Sequin swimsuit with chains', cloth: 'sequin', print: 'solid', colour: '#c9ccd4', thread: '#a9adb6', stretch: [0.9, 0.95], usual: ['sequin', 'holofoil', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 12, def: 11, step: 0.5, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20, zip: 0 }, { plain: true, sleeveless: true, cutIn: 0.78, neckOut: 3, swags: true }) },
    plaidromper: { name: 'Plaid boy-leg swimsuit', cloth: 'tricot', print: 'windowplaid', colour: '#f1e9da', thread: '#f1e9da', stretch: [0.86, 0.94], usual: ['tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: -2, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 8, max: 24, def: 12, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 8, max: 34, def: 30, step: 0.5, unit: 'cm' }],
      build: (b, f) => swimsuit(b, { ...f, zip: 0 }, { strapW: 1.1 }) },
    neonholo: { name: 'Holographic swimsuit with neon straps', cloth: 'holofoil', print: 'solid', colour: '#d5d9e0', thread: '#d8ff1f', stretch: [0.86, 0.94], usual: ['holofoil', 'hololycra', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 14, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 8, max: 24, def: 21, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 8, max: 34, def: 28, step: 0.5, unit: 'cm' }],
      build: (b, f) => swimsuit(b, { ...f, zip: 0 }, { strapW: 1.6, strapFab: { cloth: 'tricot', colour: '#d8ff1f' }, bind: { w: 1.8, fab: { cloth: 'tricot', colour: '#d8ff1f' } } }) },
    cherrysuit: { name: 'Cherry swimsuit', cloth: 'tricot', print: 'cherries', colour: '#a8dcf3', thread: '#a8dcf3', stretch: [0.86, 0.94], usual: ['tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 9, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 8, max: 24, def: 11, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 8, max: 34, def: 14, step: 0.5, unit: 'cm' }],
      build: (b, f) => swimsuit(b, { ...f, zip: 0 }, { strapW: 3, bow: { print: 'solid', colour: '#d81e2c' }, ruffle: { w: 2.6 } }) },
    ringduo: { name: 'Two-tone ring monokini', cloth: 'tricot', print: 'solid', colour: '#f7dfba', thread: '#e6cda6', stretch: [0.86, 0.94], usual: ['tricot', 'crinkle'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 14, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 50, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { halter: true, plunge: true, ring: true, side: {}, sideW: 3, backBand: 3, blockLow: { colour: '#a8563d' } }) },
    nightsnake: { name: 'Dark snake keyhole monokini', cloth: 'holosnake', print: 'nightscales', colour: '#171c2b', thread: '#161a2c', stretch: [0.86, 0.94], usual: ['holosnake', 'hololycra', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 10, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 88, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { keyhole: true, side: {}, sideW: 3.4, backBand: 4.5 }) },
    bluewrap: { name: 'Blue cross-wrap swimsuit', cloth: 'tricot', print: 'solid', colour: '#1c36e2', thread: '#1c36e2', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'rise', label: 'Bottom rise', min: 0, max: 16, def: 11, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 2, step: 0.5, unit: 'cm' }],
      build: crosswrap },
    openback: { name: 'Black open-back bodysuit', cloth: 'mattcoat', print: 'solid', colour: '#1d1d1f', thread: '#101012', stretch: [0.9, 0.95], usual: ['mattcoat', 'pu', 'vinyl', 'jersey'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 3, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the opening', min: 5, max: 18, def: 13, step: 0.5, unit: 'cm' }, { key: 'low', label: 'Opening ends above the waist', min: 2, max: 22, def: 9, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }],
      build: openback },
    meshzip: { name: 'Purple zip bodysuit with mesh', cloth: 'dotfoil', print: 'solid', colour: '#9676ea', thread: '#6a52b8', stretch: [0.86, 0.94], usual: ['dotfoil', 'foil', 'hololycra', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 9, step: 0.5, unit: 'cm' }, { key: 'band', label: 'Width of the armhole bands', min: 1.5, max: 5, def: 3.2, step: 0.1, unit: 'cm' }],
      build: meshzip },
    oilracer: { name: 'Oil-film fly-back swimsuit', cloth: 'filmlycra', print: 'oilbloom', colour: '#3a2a52', thread: '#1c1a22', stretch: [0.86, 0.94], usual: ['filmlycra', 'hololycra', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 13.5, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 11, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the back opening', min: 40, max: 100, def: 100, step: 1, unit: '%' }, { key: 'low', label: 'Opening ends below the waist', min: -4, max: 8, def: 3, step: 0.5, unit: 'cm' }],
      build: flyback },
    pythongold: { name: 'Python swimsuit with gold binding', cloth: 'tricot', print: 'python', colour: '#b48d7b', thread: '#e6d8c6', stretch: [0.86, 0.94], usual: ['tricot', 'gloss', 'hololycra'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 16, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 3, max: 18, def: 6.5, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 4, max: 26, def: 15, step: 0.5, unit: 'cm' }],
      build: (b, f) => tanksuit(b, f, { st: { at: 0.66, x: 0.66, w: 3 }, legF: 1.5, thong: 3, squareBack: true, bind: { w: 0.6, fab: { cloth: 'foil', print: 'solid', colour: '#c9983a' }, thread: '#b98a32' } }) },
    zipgold: { name: 'Gold zip swimsuit with black binding', cloth: 'smoothfoil', print: 'solid', colour: '#d8b24a', thread: '#a8842e', stretch: [0.86, 0.94], usual: ['smoothfoil', 'foil', 'dotfoil', 'hololycra', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 7, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 4, max: 22, def: 13, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 4, max: 34, def: 25, step: 0.5, unit: 'cm' }, { key: 'down', label: 'Zip pulled down', min: 0, max: 24, def: 0, step: 0.5, unit: 'cm' }],
      build: (b, f) => tanksuit(b, f, { st: { at: 0.66, x: 0.62, w: 3.2 }, zip: true, legB: 0.9, bind: { w: 0.8, fab: { cloth: 'tricot', print: 'solid', colour: '#141416' }, thread: '#141416' } }) },
    zipsilver: { name: 'Silver zip swimsuit', cloth: 'champfoil', print: 'solid', colour: '#e8e0d4', thread: '#cfc8bd', stretch: [0.86, 0.94], usual: ['champfoil', 'dotfoil', 'hololycra', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 14, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 4, max: 24, def: 15, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 4, max: 34, def: 22, step: 0.5, unit: 'cm' }, { key: 'down', label: 'Zip pulled down', min: 0, max: 24, def: 7, step: 0.5, unit: 'cm' }],
      build: (b, f) => tanksuit(b, f, { st: { at: 0.7, x: 0.64, w: 3.4 }, zip: true, vee: true, legF: 1.5, legB: 1.3, bind: { w: 0.8, fab: {} }, bindNote: 'A strip of the suit\'s own cloth is folded over each raw edge by a folder on the machine and coverstitched down. It is cut a little shorter than the edge and stretched as it goes on, so the finished edge holds to the body.' }) },
    crosslace: { name: 'White lace-up swimsuit, crossed straps', cloth: 'tricot', print: 'solid', colour: '#f7f7f5', thread: '#e4e4e0', stretch: [0.86, 0.94], usual: ['tricot', 'crinkle', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 10, step: 0.5, unit: 'cm' }, { key: 'deep', label: 'Lacing starts above the waist', min: -3, max: 10, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'low', label: 'Back opens above the waist', min: -8, max: 5, def: 1.5, step: 0.5, unit: 'cm' }],
      build: crosslace },
    meshinset: { name: 'White swimsuit with mesh insets', cloth: 'tricot', print: 'solid', colour: '#f8f8f6', thread: '#e6e6e2', stretch: [0.86, 0.94], usual: ['tricot', 'crinkle', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 9, step: 0.5, unit: 'cm' }, { key: 'band', label: 'Height of the under-bust band', min: 2, max: 7, def: 5, step: 0.5, unit: 'cm' }, { key: 'mesh', label: 'Height of the mesh strip', min: 1.5, max: 7, def: 4, step: 0.5, unit: 'cm' }, { key: 'strip', label: 'Width of the mesh at the neck', min: 1, max: 4, def: 2.6, step: 0.1, unit: 'cm' }],
      build: meshinset },
    zipkeyhole: { name: 'Black zip keyhole bodysuit', cloth: 'vinyl', print: 'solid', colour: '#0e0e10', thread: '#0e0e10', stretch: [0.9, 0.95], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 14, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Size of the opening', min: 40, max: 130, def: 100, step: 1, unit: '%' }, { key: 'back', label: 'Back depth', min: 2, max: 30, def: 4, step: 0.5, unit: 'cm' }],
      build: (b, f) => cutoutsuit(b, f, { oval: true }) },
    sequinbody: { name: 'Sequin bustier bodysuit', cloth: 'sequin', print: 'solid', colour: '#c9ccd4', thread: '#141416', stretch: [0.9, 0.95], usual: ['sequin', 'holofoil', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 58, step: 1, unit: '%' }],
      build: (b, f) => { const K = { cloth: 'tricot', print: 'solid', colour: '#141416' }; return monokini(b, f, { trim: K, side: K, sideW: 1.6, waistBand: 2.2, backBand: 1.6, backFab: { cloth: 'net', print: 'fishnet4', colour: '#141416' } }); } },
    lacehalter: { name: 'Heart-lace halter teddy', cloth: 'net', print: 'heartlace', colour: '#17171a', thread: '#ce1a2c', stretch: [0.8, 0.9], usual: ['net'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 52, step: 1, unit: '%' }],
      build: (b, f) => { const R = { cloth: 'tricot', print: 'solid', colour: '#d81e2c' }; return monokini(b, f, { halter: true, plunge: true, trim: R, side: R, sideW: 3.6, backFab: R }); } },
    redfoilbody: { name: 'Red foil and mesh bodysuit', cloth: 'foil', print: 'solid', colour: '#c2101e', thread: '#d81e2c', stretch: [0.86, 0.94], usual: ['foil', 'holofoil', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 14, def: 14, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 8, max: 24, def: 19, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back depth', min: 8, max: 34, def: 26, step: 0.5, unit: 'cm' }],
      build: (b, f) => { const R = { cloth: 'tricot', print: 'solid', colour: '#d81e2c' }; return swimsuit(b, { ...f, zip: 0 }, { front: { print: 'meshswirl' }, frontPlace: true, strapW: 1.4, strapFab: R, bind: { w: 1.1, fab: R }, backFab: { cloth: 'net', print: 'fishnet4', colour: '#c81826' } }); } },
    pinkromper: { name: 'Pink net romper', cloth: 'net', print: 'diamondnet', colour: '#ff2a8d', thread: '#ff2a8d', stretch: [0.8, 0.9], usual: ['net'],
      fit: [{ key: 'length', label: 'Leg length', min: 12, max: 45, def: 22, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }],
      build: (b, f) => catsuit(b, { ...f, zip: 0 }) },
    // Six tops after the owner's reference photos: two white V-neck halters, a crossed halter, a wrap-front tee, a halter with wide bands and a bralette with a lace back.
    cablehalter: { name: 'White cable-knit halter top', cloth: 'cable', print: 'solid', colour: '#f4f2ec', thread: '#e9e6dd', stretch: [0.88, 0.94], usual: ['cable', 'crinkle', 'jersey'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -6, max: 12, def: -2.5, step: 0.5, unit: 'cm' }, { key: 'round', label: 'Neckline, from a V to a scoop', min: 0, max: 100, def: 62, step: 1, unit: '%' }],
      build: (b, f) => vhalter(b, f, { bind: true }) },
    gatherhalter: { name: 'White gathered halter top', cloth: 'gloss', print: 'solid', colour: '#f6f4ee', thread: '#ebe8df', stretch: [0.88, 0.94], usual: ['gloss', 'tricot', 'jersey'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -6, max: 12, def: -1, step: 0.5, unit: 'cm' }, { key: 'round', label: 'Neckline, from a V to a scoop', min: 0, max: 100, def: 12, step: 1, unit: '%' }],
      build: (b, f) => vhalter(b, f) },
    crosstop: { name: 'White crossed halter top', cloth: 'crepe', print: 'solid', colour: '#f3efe4', thread: '#e8e3d6', stretch: [0.92, 0.96], usual: ['crepe', 'crinkle', 'jersey'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -5, max: 10, def: -1.5, step: 0.5, unit: 'cm' }, { key: 'key', label: 'Width of the keyhole', min: 1, max: 9, def: 5.6, step: 0.2, unit: 'cm' }],
      build: crosstop },
    greytee: { name: 'Grey cap-sleeve T-shirt', cloth: 'jersey', print: 'heather', colour: '#cdd1df', thread: '#a9adba', stretch: [0.9, 0.95], usual: ['jersey', 'finerib', 'tricot'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 0, max: 18, def: 11, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length, under the arm', min: 1, max: 10, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Sleeve hem rise on the outside', min: 0, max: 7, def: 4, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 6, def: 2.2, step: 0.2, unit: 'cm' }, { key: 'band', label: 'Width of the neck band', min: 1, max: 3, def: 1.8, step: 0.1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 2, def: 0.6, step: 0.1, unit: 'cm' }],
      build: captee },
    overalls: { name: 'Blue denim overalls', cloth: 'denim', print: 'solid', colour: '#41659a', thread: '#c9b489', stretch: [1, 1], usual: ['denim', 'stretchdenim', 'chino'],
      fit: [{ key: 'length', label: 'Leg length', min: 60, max: 102, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg width (round the leg)', min: 40, max: 80, def: 60, step: 1, unit: 'cm' }, { key: 'rise', label: 'Waist seam, from the natural waist', min: -6, max: 3, def: -1, step: 0.5, unit: 'cm' }, { key: 'bib', label: 'Top of the bib, above the bust', min: 0, max: 12, def: 7, step: 0.5, unit: 'cm' }, { key: 'top', label: 'Width of the bib at the top', min: 14, max: 26, def: 20, step: 0.5, unit: 'cm' }, { key: 'strap', label: 'Width of the straps', min: 2, max: 5, def: 3.4, step: 0.2, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 3, def: 1.2, step: 0.1, unit: 'cm' }],
      build: overalls },
    sheerhalter: { name: 'Gold-brown see-through halter dress', cloth: 'shimmervoile', print: 'solid', colour: '#b39680', thread: '#a88d76', stretch: [1, 1], usual: ['shimmervoile', 'tulle', 'satin'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 40, max: 100, def: 86, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 0, max: 60, def: 24, step: 1, unit: '%' }, { key: 'waves', label: 'Depth of the folds', min: 0, max: 5, def: 2.4, step: 0.1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 4, max: 12, def: 7, step: 0.5, unit: 'cm' }, { key: 'key', label: 'Length of the keyhole', min: 4, max: 14, def: 9, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Depth of the armholes', min: 2, max: 14, def: 8, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back, above the waist', min: -4, max: 12, def: 2, step: 0.5, unit: 'cm' }],
      build: sheerhalter },
    tierdress: { name: 'Grey check tiered dress', cloth: 'poplin', print: 'greycheck', colour: '#8a8380', thread: '#5c5558', stretch: [1, 1], usual: ['poplin', 'linen', 'flannel'],
      fit: [{ key: 'length', label: 'Skirt length', min: 40, max: 90, def: 72, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 5, max: 40, def: 20, step: 1, unit: '%' }, { key: 'shirr', label: 'Height of the shirred waist', min: 4, max: 12, def: 9, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 0, max: 5, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length, under the arm', min: 0, max: 8, def: 2, step: 0.5, unit: 'cm' }, { key: 'puff', label: 'Puff of the sleeves', min: 0.5, max: 6, def: 3, step: 0.1, unit: 'cm' }],
      build: tierdress },
    bardotdress: { name: 'Black cherry off-shoulder dress', cloth: 'crepe', print: 'darkcherries', colour: '#17181e', thread: '#101014', stretch: [0.98, 1], usual: ['crepe', 'satin', 'jersey'],
      fit: [{ key: 'fit', label: 'Close part, below the crotch', min: 0, max: 30, def: 12, step: 1, unit: 'cm' }, { key: 'close', label: 'Drawn in to the knee', min: 0, max: 14, def: 7, step: 1, unit: '%' }, { key: 'flounce', label: 'Length of the flounce', min: 20, max: 60, def: 52, step: 1, unit: 'cm' }, { key: 'slant', label: 'Slant of the hem', min: 0, max: 30, def: 20, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the flounce', min: 10, max: 70, def: 34, step: 1, unit: '%' }, { key: 'up', label: 'Neckline, above the armpit', min: 2, max: 9, def: 5.5, step: 0.5, unit: 'cm' }, { key: 'ruffle', label: 'Depth of the ruffles', min: 5, max: 14, def: 9.5, step: 0.5, unit: 'cm' }],
      build: bardotdress },
    cardigan: { name: 'Mink cropped cardigan', cloth: 'finerib', print: 'solid', colour: '#706865', thread: '#625a57', stretch: [0.92, 0.95], usual: ['finerib', 'jersey', 'ribknit'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -8, max: 10, def: 1, step: 0.5, unit: 'cm' }, { key: 'welt', label: 'Height of the welt', min: 2, max: 12, def: 8, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 26, max: 70, def: 62, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare at the wrist', min: 0, max: 3, def: 0.8, step: 0.1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 6, def: 2.6, step: 0.2, unit: 'cm' }, { key: 'band', label: 'Width of the neck band', min: 1, max: 3, def: 2, step: 0.1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 2, def: 0.7, step: 0.1, unit: 'cm' }],
      build: cardigan },
    wraptee: { name: 'White wrap-front tee', cloth: 'jersey', print: 'solid', colour: '#f5f6f7', thread: '#e6e8ea', stretch: [0.9, 0.95], usual: ['jersey', 'tricot', 'ribknit'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -10, max: 10, def: -2, step: 0.5, unit: 'cm' }, { key: 'cross', label: 'Crossing, above the under-bust', min: -3, max: 10, def: 1, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 10, max: 40, def: 15, step: 0.5, unit: 'cm' }, { key: 'yoke', label: 'Depth of the yoke', min: 1, max: 6, def: 2, step: 0.5, unit: 'cm' }],
      build: wraptee },
    bandhalter: { name: 'White halter top, wide bands', cloth: 'tricot', print: 'solid', colour: '#f9f9f8', thread: '#e2e2de', stretch: [0.86, 0.94], usual: ['tricot', 'crinkle', 'gloss'],
      fit: [{ key: 'neck', label: 'Neckline depth', min: 3, max: 13, def: 8, step: 0.5, unit: 'cm' }, { key: 'band', label: 'Width of the bands', min: 1, max: 3.4, def: 2.3, step: 0.1, unit: 'cm' }, { key: 'low', label: 'Hem, below the under-bust', min: 0, max: 10, def: 1.5, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back band', min: 2, max: 5, def: 3.2, step: 0.1, unit: 'cm' }],
      build: bandhalter },
    lacebralette: { name: 'Pink bralette, lace back', cloth: 'jersey', print: 'melange', colour: '#f0a9b4', thread: '#f0a0b0', stretch: [0.88, 0.94], usual: ['jersey', 'tricot'],
      fit: [{ key: 'neck', label: 'Neckline depth', min: 4, max: 16, def: 10, step: 0.5, unit: 'cm' }, { key: 'strap', label: 'Width of the straps', min: 2, max: 6, def: 3.6, step: 0.2, unit: 'cm' }, { key: 'open', label: 'Width of the back opening', min: 3, max: 16, def: 10, step: 0.5, unit: 'cm' }, { key: 'low', label: 'Hem, below the under-bust', min: 0, max: 8, def: 1.5, step: 0.5, unit: 'cm' }],
      build: lacebralette },
    ladderhalter: { name: 'White mesh-strip halter top', cloth: 'tricot', print: 'solid', colour: '#f6f6f3', thread: '#ecece8', stretch: [0.86, 0.94], usual: ['tricot', 'crinkle', 'gloss'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: 4, max: 22, def: 16, step: 0.5, unit: 'cm' }, { key: 'mesh', label: 'Width of the mesh strip', min: 1, max: 12, def: 3.5, step: 0.5, unit: 'cm' }],
      build: (b, f) => haltertop(b, f, { high: true, meshW: f.mesh }) },
    brownhalter: { name: 'Brown gathered halter top', cloth: 'jersey', print: 'solid', colour: '#4a3c36', thread: '#4a3c36', stretch: [0.9, 0.95], usual: ['jersey', 'crepe', 'tricot'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: 0, max: 20, def: 5, step: 0.5, unit: 'cm' }],
      build: (b, f) => haltertop(b, f, { high: true, gather: true, backH: 2.5 }) },
    sheervbody: { name: 'Black bodysuit with a sheer V', cloth: 'jersey', print: 'solid', colour: '#141416', thread: '#141416', stretch: [0.88, 0.94], usual: ['jersey', 'tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 9, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 14, def: 4, step: 0.5, unit: 'cm' }, { key: 'vTop', label: 'Width of the V at the neck', min: 4, max: 18, def: 12.5, step: 0.5, unit: 'cm' }, { key: 'vEnd', label: 'Width of the V at the crotch', min: 0.6, max: 4, def: 1, step: 0.2, unit: 'cm' }, { key: 'ribbon', label: 'Ribbon width', min: 0, max: 2, def: 1, step: 0.1, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20, zip: 2 }, { plain: true, sleeveless: true, cutIn: 0.78, neckOut: 1.7, shortGusset: true, vPanel: { fab: { cloth: 'net', print: 'fishnet5', colour: '#141416' } } }) },
    crossdress: { name: 'Black cross-halter dress', cloth: 'jersey', print: 'solid', colour: '#17171a', thread: '#17171a', stretch: [1, 1], usual: ['jersey', 'crepe', 'satin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 90, def: 56, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 0.7, step: 0.1, unit: 'cm' }],
      build: (b, f) => plungedress(b, f, { cross: true }) },
    pinkgloss: { name: 'Pink glossy racer swimsuit', cloth: 'gloss', print: 'solid', colour: '#f6b6d6', thread: '#f6b6d6', stretch: [0.86, 0.94], usual: ['gloss', 'pearl', 'tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 16, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 12, def: 1.4, step: 0.2, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 2, step: 1 }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20 }, { plain: true, collar: true, sleeveless: true, cutIn: 0.78, neckOut: 0.6 }) },
    bronzebody: { name: 'Bronze shimmer long-sleeve bodysuit', cloth: 'holodot', print: 'holodots', colour: '#b98a3e', thread: '#4a3820', stretch: [0.86, 0.94], usual: ['holodot', 'hololycra', 'dotfoil', 'sequin', 'foil'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 15, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 2, max: 13, def: 12, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, zip: 0 }, { plain: true, neckOut: 4 }) },
    flowerromper: { name: 'Floral sequin romper', cloth: 'sequinrows', print: 'embroidery', colour: '#e6a597', thread: '#d39384', stretch: [0.9, 0.95], usual: ['sequinrows', 'sequin', 'satin', 'crepe'],
      fit: [{ key: 'length', label: 'Leg length', min: 8, max: 45, def: 14, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'depth', label: 'Depth of the opening', min: 10, max: 28, def: 21, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the opening', min: 13, max: 20, def: 13.5, step: 0.5, unit: 'cm' }, { key: 'collar', label: 'Height of the choker', min: 1.5, max: 5, def: 2.8, step: 0.1, unit: 'cm' }],
      build: sequinromper },
    // Two black catsuits with a ladder of straps down an open back, after the owner's reference photos.
    ladderjersey: { name: 'Black catsuit, ladder back', cloth: 'jersey', print: 'solid', colour: '#131315', thread: '#131315', stretch: [0.88, 0.94], usual: ['jersey', 'tricot', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 99, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 18, def: 13, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the back opening', min: 10, max: 26, def: 21, step: 0.5, unit: 'cm' }, { key: 'rungs', label: 'Straps across the back', min: 2, max: 8, def: 5, step: 1, unit: '' }, { key: 'rung', label: 'Width of the straps', min: 1, max: 4, def: 2.3, step: 0.1, unit: 'cm' }, { key: 'ruche', label: 'Folds at ankles and wrists', min: 0, max: 24, def: 11, step: 1, unit: 'cm' }],
      build: (b, f) => ladderback(b, f, { sleeves: true }) },
    ladderwet: { name: 'Wet-look catsuit, ladder back', cloth: 'gloss', print: 'solid', colour: '#121214', thread: '#121214', stretch: [0.9, 0.95], usual: ['gloss', 'vinyl', 'foil'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'neck', label: 'Neckline depth', min: 3, max: 14, def: 7, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the back opening', min: 10, max: 26, def: 23, step: 0.5, unit: 'cm' }, { key: 'strap', label: 'Width of the shoulder straps', min: 2, max: 5, def: 3.4, step: 0.2, unit: 'cm' }, { key: 'rung', label: 'Width of the straps across', min: 1, max: 4, def: 2.2, step: 0.1, unit: 'cm' }],
      build: (b, f) => ladderback(b, f) },
    redunitard: { name: 'Red vinyl unitard', cloth: 'vinyl', print: 'solid', colour: '#c4121c', thread: '#9c0e16', stretch: [0.9, 0.95], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'length', label: 'Leg length', min: 8, max: 100, def: 38, step: 1, unit: '%' }],
      build: (b, f) => catsuit(b, { ...f, zip: 0, sleeve: 20 }, { sleeveless: true, noCollar: true, neckF: 8.5, neckB: 13, neckOut: 2.5, cutIn: 0.67, corner: 12 }) },
    yokeunitard: { name: 'Navy and yellow swim unitard', cloth: 'tricot', print: 'solid', colour: '#1c2238', thread: '#1c2238', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 8, max: 100, def: 30, step: 1, unit: '%' }],
      build: (b, f) => catsuit(b, { ...f, zip: 2, sleeve: 20 }, { sleeveless: true, noCollar: true, neckF: 8.5, neckB: 9, neckOut: 2.5, cutIn: 0.67, corner: 12, shortZip: 0.3, front: { print: 'yokeblock' }, back: { print: 'yokeblock' } }) },
    goldkeyhole: { name: 'Gold ring keyhole monokini', cloth: 'gloss', print: 'solid', colour: '#c9a04a', thread: '#b08a3c', stretch: [0.86, 0.94], usual: ['gloss', 'foil', 'tricot'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 7, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 60, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { halter: true, tall: 0.85, keyhole: true, gap: 0.17, tieBack: true, split: true, ring: true, sideSeam: true }) },
    sportromper: { name: 'Black zip sports romper', cloth: 'jersey', print: 'solid', colour: '#1b1b1e', thread: '#3a3a40', stretch: [0.88, 0.94], usual: ['jersey', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 8, max: 45, def: 22, step: 1, unit: '%' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 1, step: 1 }],
      build: (b, f) => catsuit(b, { ...f, sleeve: 0 }, { shortZip: 0.001, legPanels: true }) },
    vestswim: { name: 'Waistcoat swimsuit', cloth: 'tricot', print: 'solid', colour: '#5f86d8', thread: '#4d70ba', stretch: [0.86, 0.94], usual: ['tricot', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 18, def: 16, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 12, def: 1.4, step: 0.2, unit: 'cm' }],
      build: (b, f) => rashsuit(b, { ...f, sleeve: 20, zip: 2 }, { plain: true, collar: true, sleeveless: true, cutIn: 0.78, neckOut: 0.6, front: { print: 'vestsuit' }, collarFab: { colour: '#f7f7f5' } }) },

    goldleopard: { name: 'Gold leopard satin shirt', cloth: 'lame', print: 'leopard', colour: '#cf9a36', thread: '#8a6420', stretch: [1, 1], usual: ['lame', 'satin', 'crepe'],
      fit: [{ key: 'length', label: 'Length below the crotch line', min: -14, max: 12, def: 0, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1.2, max: 6, def: 2.8, step: 0.1, unit: 'cm' }],
      build: shirt },
    meshtee: { name: 'Iridescent mesh T-shirt with bandeau', cloth: 'holomesh', print: 'solid', colour: '#3d1d96', thread: '#1a1426', stretch: [1, 1], usual: ['holomesh', 'tulle', 'net'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 4, max: 34, def: 24, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 40, def: 24, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 4, def: 3, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, { ...f, neck: 2 }, { v: true, boat: true, mock: true, rib: { cloth: 'jersey', print: 'solid', colour: '#141418' }, noZip: true, under: { cloth: 'tricot', print: 'solid', colour: '#141418' }, notes: { 'Overlock the raw edges': 'Mesh does not fray, but its cut edges curl. The seams are sewn and neatened in one pass on the overlock, so this pass only trims the edges true.', 'Shoulder seams': 'A narrow overlock seam with a strip of clear elastic caught in, so the shoulders of the loose mesh do not drop.', 'Set in the sleeves': 'Wide elbow-length sleeves, set in flat. The shirt is cut much wider than the body, so the shoulder seam falls down the upper arm.', 'Left side and underarm seam': 'One side is closed from hem to sleeve end in a single run.', 'Hem the skirt and sleeves': 'The hem and the sleeve ends are turned once and coverstitched in black thread, which shows as a dark line through the sheer cloth.' } }) },
    harempants: { name: 'Black wet-look harem trousers', cloth: 'vinyl', print: 'solid', colour: '#0c0c0e', thread: '#0c0c0e', stretch: [1, 1], usual: ['vinyl', 'pu', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 100, def: 96, step: 1, unit: '%' }, { key: 'hem', label: 'Leg width (round the leg)', min: 50, max: 110, def: 74, step: 1, unit: 'cm' }, { key: 'rise', label: 'Rise', min: -4, max: 8, def: 0, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1, max: 5, def: 2.4, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, long: true, high: true, wide: 'balloon', smooth: true }) },
    denimhearts: { name: 'Blue stretch-denim micro shorts with a heart', cloth: 'stretchdenim', print: 'solid', colour: '#5f95c8', thread: '#dbe7f3', stretch: [1, 1], usual: ['stretchdenim', 'denim', 'jersey'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 2.5, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 2.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -10, max: 4, def: -7, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.5, max: 3, def: 0.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { denim: true, high: true, close: true, cuff: true, hemBind: { cloth: 'jersey', print: 'solid', colour: '#c4dbf0' }, btn2: true, heart: true }) },
    holoskirt: { name: 'Clear holographic circle skirt', cloth: 'holopvc', print: 'solid', colour: '#f0dcea', thread: '#c9c4d6', stretch: [1, 1], usual: ['holopvc', 'clearpvc', 'holofoil'],
      fit: [{ key: 'length', label: 'Length below the waistband', min: 10, max: 40, def: 23, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare', min: 10, max: 90, def: 70, step: 1, unit: '%' }, { key: 'rise', label: 'Top edge, from the natural waist', min: -12, max: 4, def: -2, step: 0.5, unit: 'cm' }],
      build: (b, f) => skirt(b, f, { waves: 10, amp: 3.2, band: 5 }) },
    holotop: { name: 'Holographic mock-neck crop top', cloth: 'hololycra', print: 'solid', colour: '#dfe3ea', thread: '#b4b8bf', stretch: [0.9, 0.95], usual: ['hololycra', 'holofoil', 'foil'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: -6, max: 14, def: 6, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 1, max: 6, def: 1.2, step: 0.2, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 2, def: 0.5, step: 0.1, unit: 'cm' }],
      build: (b, f) => top(b, f, { kind: 'vest', pull: true }) },
    holoshorts: { name: 'Holographic drawstring shorts', cloth: 'hololycra', print: 'solid', colour: '#dfe3ea', thread: '#b4b8bf', stretch: [1, 1], usual: ['hololycra', 'holofoil', 'foil'],
      fit: [{ key: 'length', label: 'Inside leg of the shorts', min: 2, max: 14, def: 6, step: 0.5, unit: 'cm' }, { key: 'cut', label: 'Hem rise at the side', min: 0, max: 6, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'hem', label: 'Leg width (round the leg)', min: 56, max: 96, def: 78, step: 1, unit: 'cm' }, { key: 'rise', label: 'Waistband, from the natural waist', min: -8, max: 4, def: -4, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 3, def: 1.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => trousers(b, f, { knit: true, high: true, tie: true, wide: true }) },
    seamtee: { name: 'Green exposed-seam crop tee', cloth: 'jersey', print: 'solid', colour: '#9aa76b', thread: '#b59c72', stretch: [0.88, 0.94], usual: ['jersey', 'tricot'],
      fit: [{ key: 'crop', label: 'Hem, above the waist', min: 0, max: 16, def: 7, step: 0.5, unit: 'cm' }, { key: 'point', label: 'Point of the front hem', min: 0, max: 8, def: 4, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 1, max: 16, def: 2.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 2, def: 0.5, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, { ...f, length: -f.crop, neck: 2 }, { v: true, boat: true, noZip: true, hemPoint: f.point, outSeams: true, notes: { 'Overlock the raw edges': 'Rib knit curls at its cut edges, so the pieces are handled as little as possible and go straight to the overlock.', 'Shoulder seams': 'A narrow overlock seam with a strip of clear elastic caught in, so the shoulders do not stretch out of shape.', 'Set in the sleeves': 'Short cap sleeves, set in flat.', 'Left side and underarm seam': 'One side is closed from hem to sleeve end in a single run.', 'Hem the skirt and sleeves': 'Hem, sleeve ends and neckline are finished with a rolled edge in the contrast thread, stretched as it is sewn so that it ripples: the lettuce edge. Here the edge is drawn plain.' } }) },
    meshtop: { name: 'Teal mesh top with bandeau', cloth: 'tulle', print: 'solid', colour: '#128a96', thread: '#0f7480', stretch: [0.85, 0.92], usual: ['tulle', 'net'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 4, max: 30, def: 16, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 66, def: 64, step: 1, unit: 'cm' }, { key: 'bell', label: 'Flare at the cuff', min: 0, max: 10, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.4, max: 2, def: 0.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, { ...f, neck: 2 }, { v: true, boat: true, mock: true, noZip: true, bell: f.bell, bellLast: 11, under: { cloth: 'tricot', print: 'solid', colour: '#0f7f8c' }, notes: { 'Overlock the raw edges': 'Mesh does not fray, but its cut edges curl. The seams are sewn and neatened in one pass on the overlock, so this pass only trims the edges true.', 'Shoulder seams': 'A narrow overlock seam with a strip of clear elastic caught in, so the shoulders do not stretch out of shape.', 'Set in the sleeves': 'Long close sleeves that flare at the wrist, set in flat.', 'Left side and underarm seam': 'One side is closed from hem to wrist in a single run.', 'Hem the skirt and sleeves': 'The hem and the cuffs are finished with a rolled edge, stretched as it is sewn so that it ripples: the lettuce edge. Here the edge is drawn plain.' } }) },
    coatvinyl: { name: 'Long black vinyl coat', cloth: 'vinyl', print: 'solid', colour: '#0b0b0d', thread: '#0b0b0d', stretch: [1, 1], usual: ['vinyl', 'pu', 'leather'],
      fit: [{ key: 'chest', label: 'Chest', choices: ['Plain', 'Stitched panels'], min: 0, max: 1, def: 0, step: 1 }, { key: 'zipEnd', label: 'End of the zip, below the hips', min: -12, max: 50, def: 2, step: 1, unit: 'cm' }, { key: 'length', label: 'Length, below the waist', min: 20, max: 100, def: 86, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the skirt', min: 0, max: 80, def: 42, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 1.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'zip', zipTo: b.y.hip - f.zipEnd, panels: !!(f.chest | 0), flare: f.flare / 100 } }) },
    coatbutton: { name: 'Long black buttoned coat', cloth: 'crepe', print: 'solid', colour: '#151517', thread: '#151517', stretch: [1, 1], usual: ['crepe', 'chino', 'flannel'],
      fit: [{ key: 'length', label: 'Length, below the waist', min: 20, max: 100, def: 92, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the skirt', min: 0, max: 80, def: 45, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 2, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'buttons', buttons: { n: 13, cols: 1, q0: b.y.neck - 3, q1: b.y.hip - 4, r: 0.55, style: 'dark' }, closed: true, flare: f.flare / 100 } }) },
    coatdouble: { name: 'Double-breasted vinyl coat', cloth: 'vinyl', print: 'solid', colour: '#0b0b0d', thread: '#0b0b0d', stretch: [1, 1], usual: ['vinyl', 'pu', 'leather'],
      fit: [{ key: 'length', label: 'Length, below the waist', min: 20, max: 100, def: 36, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the skirt', min: 0, max: 80, def: 40, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 2, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'buttons', buttons: { n: 4, cols: 2, q0: b.y.bust + 2, q1: b.y.hip - 6, r: 0.95, style: 'steel', gap: 4.6 }, closed: true, flare: f.flare / 100 } }) },
    raincoat: { name: 'Clear raincoat', cloth: 'clearpvc', print: 'solid', colour: '#e9f0f4', thread: '#17171a', stretch: [1, 1], usual: ['clearpvc'],
      fit: [{ key: 'length', label: 'Length, below the waist', min: 20, max: 100, def: 56, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the skirt', min: 0, max: 80, def: 32, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 3, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'buttons', buttons: { n: 3, cols: 2, q0: b.y.bust + 1, q1: b.y.hip - 12, r: 0.8, style: 'dark', gap: 4.6 }, hood: true, belt: 2.6, flare: f.flare / 100, dark: { cloth: 'pu', print: 'solid', colour: '#17171a' } } }) },
    prisonorange: { name: 'Orange prison coverall', cloth: 'chino', print: 'solid', colour: '#f0691c', thread: '#d2581a', stretch: [1, 1], usual: ['chino', 'poplin', 'linen'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 100, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg opening', min: 40, max: 76, def: 54, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 4, max: 18, def: 7, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 5, def: 3, step: 0.1, unit: 'cm' }],
      build: (b, f) => tailoredsuit(b, f, { plain: true }) },
    convictstripe: { name: 'Black-and-white striped jacket and trousers', cloth: 'chino', print: 'bandstripe', colour: '#2b2d36', thread: '#2b2d36', stretch: [1, 1], usual: ['chino', 'flannel', 'denim'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 104, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg width (round the leg)', min: 44, max: 90, def: 58, step: 1, unit: 'cm' }, { key: 'jacket', label: 'Jacket length, below the waist', min: 8, max: 30, def: 20, step: 1, unit: 'cm' }, { key: 'ease', label: 'Jacket ease', min: 1.4, max: 5, def: 3.2, step: 0.1, unit: 'cm' }],
      build: stripesuit },
    tickstripesuit: { name: 'Blue ticking-stripe jacket and trousers', cloth: 'chino', print: 'tickstripe', colour: '#5d76a6', thread: '#5d76a6', stretch: [1, 1], usual: ['chino', 'linen', 'poplin'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 104, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg width (round the leg)', min: 44, max: 90, def: 58, step: 1, unit: 'cm' }, { key: 'jacket', label: 'Jacket length, below the waist', min: 8, max: 30, def: 20, step: 1, unit: 'cm' }, { key: 'ease', label: 'Jacket ease', min: 1.4, max: 5, def: 3.2, step: 0.1, unit: 'cm' }],
      build: stripesuit },
    stripedress: { name: 'Striped prison dress', cloth: 'chino', print: 'bandstripe', colour: '#3a3b42', thread: '#3a3b42', stretch: [1, 1], usual: ['chino', 'flannel', 'poplin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 30, max: 90, def: 66, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the skirt', min: 0, max: 50, def: 12, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 5, def: 2.4, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'buttons', buttons: { n: 9, cols: 1, q0: b.y.neck - 3.5, q1: b.y.waist - f.length + 8, r: 0.7, style: 'dark' }, flare: f.flare / 100 } }) },
    crewnavy: { name: 'Navy crew suit', cloth: 'jersey', print: 'solid', colour: '#1a2438', thread: '#1a2438', stretch: [0.9, 0.95], usual: ['jersey', 'tricot', 'gloss'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'zip', label: 'Zip', choices: ['None', 'Front', 'Back'], min: 0, max: 2, def: 2, step: 1 }],
      build: (b, f) => catsuit(b, f, { neckF: 0.4, shortZip: true }) },
    crewgrey: { name: 'Grey crew jacket and trousers', cloth: 'chino', print: 'solid', colour: '#8c9590', thread: '#7b847f', stretch: [1, 1], usual: ['chino', 'crepe', 'flannel'],
      fit: [{ key: 'length', label: 'Leg length', min: 55, max: 100, def: 97, step: 1, unit: '%' }, { key: 'jacket', label: 'Jacket length, below the waist', min: 8, max: 30, def: 19, step: 1, unit: 'cm' }, { key: 'ease', label: 'Jacket ease', min: 1.4, max: 4, def: 2.2, step: 0.1, unit: 'cm' }, { key: 'pads', label: 'Shoulder pads', min: 0, max: 4, def: 2.2, step: 0.1, unit: 'cm' }],
      build: crewsuit },
    uniformbelt: { name: 'White belted uniform dress', cloth: 'chino', print: 'solid', colour: '#eeeeea', thread: '#dcdcd6', stretch: [1, 1], usual: ['chino', 'crepe', 'poplin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 60, def: 32, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 0.9, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'zip', epaulettes: 5, belt: 3, tapes: 2, dark: { cloth: 'pu', print: 'solid', colour: '#17171a' } } }) },
    uniformcoat: { name: 'White officer coat dress', cloth: 'chino', print: 'solid', colour: '#f4f4f1', thread: '#e2e2dc', stretch: [1, 1], usual: ['chino', 'crepe', 'poplin'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 60, def: 36, step: 1, unit: 'cm' }, { key: 'flare', label: 'Flare of the skirt', min: 0, max: 50, def: 30, step: 1, unit: '%' }, { key: 'sleeve', label: 'Sleeve length', min: 8, max: 60, def: 60, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 1.3, step: 0.1, unit: 'cm' }],
      build: (b, f) => qipao(b, f, { uni: { front: 'buttons', epaulettes: 2.8, tapes: 1, flare: f.flare / 100, patch: { cloth: 'chino', print: 'solid', colour: '#b3202a' }, dark: { cloth: 'chino', print: 'solid', colour: '#17171a' } } }) },
    // Two biker jackets after the owner's reference photos, both worn open.
    bikerjacket: { name: 'Black biker jacket, laced sides', cloth: 'leather', print: 'solid', colour: '#19191b', thread: '#3d3d41', stretch: [1, 1], usual: ['leather', 'nappa'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 4, max: 26, def: 13, step: 1, unit: 'cm' }, { key: 'tail', label: 'How much lower the back hangs', min: 0, max: 10, def: 5, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 40, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'open', label: 'How far it hangs open', min: 0, max: 14, def: 5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1.2, max: 4, def: 2.2, step: 0.1, unit: 'cm' }],
      build: bikerjacket },
    riderjacket: { name: 'Brown-black rider jacket, round pocket', cloth: 'leather', print: 'solid', colour: '#1f1b1b', thread: '#4a3a30', stretch: [1, 1], usual: ['leather', 'nappa'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 4, max: 26, def: 13, step: 1, unit: 'cm' }, { key: 'tail', label: 'How much lower the back hangs', min: 0, max: 10, def: 7, step: 0.5, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 40, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'open', label: 'How far it hangs open', min: 0, max: 14, def: 0.5, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1.2, max: 4, def: 2.2, step: 0.1, unit: 'cm' }],
      build: (b, f) => bikerjacket(b, f, { two: true }) },
    zipjacket: { name: 'Red zip jacket, metal-mesh shoulders', cloth: 'nappa', print: 'solid', colour: '#a8292b', thread: '#701418', stretch: [1, 1], usual: ['nappa', 'leather'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 4, max: 26, def: 15, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 40, max: 70, def: 70, step: 1, unit: 'cm' }, { key: 'ruche', label: 'How much longer the sleeves are cut', min: 10, max: 60, def: 45, step: 5, unit: '%' }, { key: 'collar', label: 'Collar height', min: 4, max: 9, def: 7, step: 0.5, unit: 'cm' }, { key: 'open', label: 'How far it hangs open', min: 0, max: 16, def: 7, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1.2, max: 4, def: 2, step: 0.1, unit: 'cm' }],
      build: zipjacket },
    riderpants: { name: 'Black leather rider trousers', cloth: 'nappa', print: 'solid', colour: '#1d1b1a', thread: '#3f3a36', stretch: [1, 1], usual: ['nappa', 'leather', 'pu'],
      fit: [{ key: 'length', label: 'Leg length', min: 80, max: 104, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg opening', min: 24, max: 46, def: 33, step: 1, unit: 'cm' }, { key: 'zip', label: 'Ankle zip', min: 8, max: 26, def: 19, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 0.8, step: 0.1, unit: 'cm' }],
      build: riderpants },
    // A jacket and trousers after the owner's reference photos, as two garments: a fitted crocodile-embossed leather
    // jacket (stand collar open in a deep V, three buttons, three-quarter sleeves) and low-rise bootcut leather trousers.
    crocjacket: { name: 'Red-brown crocodile leather jacket', cloth: 'croc', print: 'solid', colour: '#a82f43', thread: '#9c3346', stretch: [1, 1], usual: ['croc', 'snakeskin', 'leather'],
      fit: [{ key: 'length', label: 'Length below the waist', min: 6, max: 30, def: 17, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 60, def: 29, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 1.1, step: 0.1, unit: 'cm' }],
      build: (b, f) => { const g = qipao(b, f, { uni: { front: 'buttons', vneck: 22, vw: 0.4, vk: [4.6], seamLean: 0.2, seamAt: 24.1, seamSh: 0.6, flare: 0.05, princess: true, backSeams: true, backSlit: { q: [b.y.neck - 27, b.y.neck - 7.5], gap: 0.7 }, cuffs: 5.5, collarH: 6.5, buttons: { n: 3, cols: 1, qs: [lerp(b.y.neck - 18.2, b.y.bust - 6, 0.32), b.y.bust - 6, b.y.waist - 2], r: 0.95, style: 'red' } } });   /* the top button sits a little below the point of the V */
        g.ops = g.ops.filter(q => q.seam !== 'edge');   /* leather is not overlocked: there is no step for neatening raw edges */
        const cl = g.pieces.find(q => q.id === 'collar'); if (cl) cl.name = 'Stand collar';
        const op = g.ops.find(q => /collar/i.test(q.name)); if (op) { op.caught = [...(op.caught || []), 'collar.l', 'collar.r']; op.note = (op.note || '') + ' The collar stands round the back and sides of the neck; at the front its two ends run down into the edges of the V, where the front facings shut them in.'; }
        return g; } },
    leatherpants: { name: 'Red leather bootcut trousers', cloth: 'nappa', print: 'solid', colour: '#701a2b', thread: '#5a1522', stretch: [1, 1], usual: ['nappa', 'leather', 'pu'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 104, def: 101, step: 1, unit: '%' }, { key: 'flare', label: 'Flare at the hem', min: 0, max: 10, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Rise', min: -3, max: 8, def: 2, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.6, max: 3, def: 1, step: 0.1, unit: 'cm' }],
      build: (b, f) => { const g = trousers(b, f, { low: true, close: true, long: true, bell: true }); g.trims = (g.trims || []).map(t => t.type === 'button' ? { ...t, style: 'dark' } : t);
        /* leather is not overlocked: it does not fray, and an overlocked seam cannot be opened flat. Every seam is a plain lockstitch, opened and held down. */
        g.ops = g.ops.filter(q => q.seam !== 'edge');   /* and there is no step for neatening raw edges */
        for (const q of g.ops) if (/^(overlock[34]|safety5)$/.test(q.machine || '') && q.seam === 'superimposed') { q.machine = 'lock'; q.note = 'A plain lockstitched seam with a longer stitch (3 to 3.5 mm): every needle hole in leather is permanent, and holes too close together tear like a perforation. The seam is opened flat and its allowances are glued or topstitched down; leather does not fray, so nothing is overlocked.'; }
        return g; } },
    // The jacket and the trousers worn together. Each is built by its own entry above; the trousers keep their smooth
    // leather, and their pieces are named apart from the jacket's.
    crocsuit: { name: 'Crocodile jacket with leather trousers', cloth: 'croc', print: 'solid', colour: '#a82f43', thread: '#9c3346', stretch: [1, 1], usual: ['croc', 'snakeskin', 'leather'],
      fit: [{ key: 'length', label: 'Jacket length below the waist', min: 6, max: 30, def: 17, step: 1, unit: 'cm' }, { key: 'sleeve', label: 'Sleeve length', min: 16, max: 60, def: 29, step: 1, unit: 'cm' }, { key: 'ease', label: 'Jacket ease', min: 0.6, max: 3, def: 1.1, step: 0.1, unit: 'cm' },
        { key: 'leg', label: 'Leg length', min: 70, max: 104, def: 101, step: 1, unit: '%' }, { key: 'flare', label: 'Flare at the hem', min: 0, max: 10, def: 3.5, step: 0.5, unit: 'cm' }, { key: 'rise', label: 'Rise', min: -3, max: 8, def: 2, step: 0.5, unit: 'cm' }, { key: 'legEase', label: 'Trouser ease', min: 0.6, max: 3, def: 1, step: 0.1, unit: 'cm' }],
      build: (b, f) => { const G = SF.GARMENTS, top = G.crocjacket.build(b, { length: f.length, sleeve: f.sleeve, ease: f.ease }), low = G.leatherpants.build(b, { length: f.leg, flare: f.flare, rise: f.rise, ease: f.legEase });
        for (const p of low.pieces) { p.fab = { cloth: 'nappa', colour: '#701a2b', ...(p.fab || {}) }; if (!/^Trouser/.test(p.name)) p.name = 'Trouser ' + p.name.toLowerCase(); }
        for (const q of low.ops) q.name = /trouser|leg|waistband|fly|rise/i.test(q.name) ? q.name : q.name + ' (trousers)';
        /* the jacket hangs outside the trousers: its pieces and buttons stand a little further off the body */
        const OUT = 2.6; for (const p of top.pieces) if (/^(front|back|placket|slit)/.test(p.id)) p.layer = (p.layer || 0) + OUT;
        for (const t of top.trims || []) if (t.pos && t.n) t.pos = t.pos.map((v, i) => v + t.n[i] * OUT * 0.28);
        for (const q of top.ops) q.name = q.name === 'Hem the skirt and sleeves' ? 'Hem the jacket and sleeves' : q.name === 'Overlock the raw edges' ? 'Overlock the raw edges (jacket)' : q.name;
        return { pieces: [...low.pieces, ...top.pieces], trims: [...(low.trims || []), ...(top.trims || [])], ops: [...low.ops, ...top.ops], legs: low.legs }; } },
    // A patrol uniform after the owner's reference photos: dark navy shirt and trousers, with no badge, belt or shoes.
    patrol: { name: 'Navy patrol uniform', cloth: 'chino', print: 'solid', colour: '#2c3759', thread: '#465282', stretch: [1, 1], usual: ['chino', 'crepe', 'poplin'],
      fit: [{ key: 'length', label: 'Leg length', min: 80, max: 104, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg opening', min: 30, max: 56, def: 42, step: 1, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 1, max: 4, def: 1.5, step: 0.1, unit: 'cm' }],
      build: patrol },
    redmonokini: { name: 'Red keyhole monokini', cloth: 'foil', print: 'solid', colour: '#d3202b', thread: '#b01a24', stretch: [0.86, 0.94], usual: ['foil', 'holofoil', 'gloss'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 4, max: 18, def: 13, step: 0.5, unit: 'cm' }, { key: 'waist', label: 'Width of the strip at the waist', min: 30, max: 90, def: 62, step: 1, unit: '%' }],
      build: (b, f) => monokini(b, f, { keyhole: true, bow: true, chainStraps: true }) },
    pinkvinyl: { name: 'Pink vinyl dress', cloth: 'vinyl', print: 'solid', colour: '#f39bc4', thread: '#d77fa9', stretch: [0.92, 0.96], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'length', label: 'Skirt length', min: 20, max: 60, def: 34, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 13, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.5, step: 0.1, unit: 'cm' }],
      build: (b, f) => dress(b, { ...f, flare: 0 }, { tight: true, strap: 2.8 }) },
    thedress: { name: 'The Dress', cloth: 'thedress', print: 'tiers', colour: '#2b40bf', thread: '#16171c', stretch: [0.94, 0.97], usual: ['thedress', 'jersey', 'crepe'],
      fit: [{ key: 'length', label: 'Skirt length', min: 30, max: 70, def: 50, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 16, def: 7, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.3, max: 3, def: 0.6, step: 0.1, unit: 'cm' }],
      build: (b, f) => dress(b, { ...f, flare: 0 }, { tight: true, strap: 4.6, lace: { print: 'lace', colour: '#15161b' } }) },
    halterbody: { name: 'Halter bodysuit', cloth: 'vinyl', print: 'solid', colour: '#0c0c0e', thread: '#0c0c0e', stretch: [0.9, 0.95], usual: ['vinyl', 'gloss', 'pu'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: 0, max: 18, def: 14, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back panel, above the waist', min: 2, max: 16, def: 9, step: 0.5, unit: 'cm' }],
      build: halterbody },
    tailoredsuit: { name: 'Tailored jumpsuit', cloth: 'chino', print: 'solid', colour: '#b98a55', thread: '#9c7344', stretch: [1, 1], usual: ['chino', 'crepe', 'linen'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 100, def: 100, step: 1, unit: '%' }, { key: 'hem', label: 'Leg opening', min: 40, max: 76, def: 60, step: 1, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 4, max: 18, def: 12, step: 0.5, unit: 'cm' }, { key: 'ease', label: 'Ease', min: 0.8, max: 4, def: 1.3, step: 0.1, unit: 'cm' }],
      build: tailoredsuit },
    sequinsuit: { name: 'Sequin jumpsuit', cloth: 'sequin', print: 'solid', colour: '#0e6a4c', thread: '#0b4f39', stretch: [0.92, 0.96], usual: ['sequin', 'foil', 'tricot'],
      fit: [{ key: 'length', label: 'Leg length', min: 70, max: 100, def: 100, step: 1, unit: '%' }, { key: 'flare', label: 'Flare at the hem', min: 0, max: 14, def: 8, step: 0.5, unit: 'cm' }, { key: 'back', label: 'Back, above the waist', min: 1, max: 10, def: 5, step: 0.5, unit: 'cm' }],
      build: sequinsuit },
    racersuit: { name: 'Racer-back swimsuit', cloth: 'gloss', print: 'solid', colour: '#16171b', thread: '#6d7077', stretch: [0.86, 0.94], usual: ['gloss', 'tricot', 'vinyl'],
      fit: [{ key: 'leg', label: 'Leg cut height', min: -2, max: 16, def: 10, step: 0.5, unit: 'cm' }, { key: 'neck', label: 'Neckline depth', min: 5, max: 20, def: 7, step: 0.5, unit: 'cm' }, { key: 'open', label: 'Width of the back opening', min: 40, max: 100, def: 94, step: 1, unit: '%' }, { key: 'low', label: 'Opening ends below the waist', min: -4, max: 8, def: 1, step: 0.5, unit: 'cm' }],
      build: racersuit },
    bikini: { name: 'Bikini', cloth: 'tricot', print: 'dots', colour: '#f2c230', thread: '#f2c230', stretch: [0.86, 0.94], usual: ['tricot'],
      fit: [{ key: 'cup', label: 'Cup size', min: 70, max: 135, def: 100, step: 1, unit: '%' }, { key: 'rise', label: 'Bottom rise', min: -3, max: 10, def: 2, step: 0.5, unit: 'cm' }, { key: 'side', label: 'Side seam height', min: 2, max: 10, def: 4, step: 0.5, unit: 'cm' }],
      build: bikini },
  };
  SF.defaultFit = id => Object.fromEntries(SF.GARMENTS[id].fit.map(f => [f.key, f.def]));

  // Build a whole garment: pieces (worn + flat), trims, and operations resolved against the pieces.
  SF.buildGarment = function (id, body, fit) {
    const G = SF.GARMENTS[id], raw = G.build(body, { ...SF.defaultFit(id), ...fit });
    // Every piece that does not follow the legs by itself (skirts, dress and coat bodies, their zips and straps) is kept
    // outside the posed legs. Trouser legs and swimwear follow the stance in their own charts; sleeves are on the arms.
    { const push = legPush(body); if (push) for (const sp of raw.pieces) if (!sp.push && !sp.weld && !(sp.chart && (sp.chart.f0 || sp.chart.flipY))) sp.push = push; }
    // On a side without a sleeve the cloth lies on the rounded join of arm and torso.
    { const has = s => raw.pieces.some(p => p.id === 'sleeve' + s), L = has('L'), R = has('R'); if (!L || !R) { const lift = SF.shoulderPush(body, sgn => sgn > 0 ? L : R); for (const sp of raw.pieces) if (!sp.weld && !(sp.chart && sp.chart.flipY)) { const own = sp.push; sp.push = own ? P => lift(own(P)) : lift; } } }
    const pieces = raw.pieces.map(sp => SF.buildPiece(sp, sp.ribbon ? [1, 1] : G.stretch)), byId = Object.fromEntries(pieces.map(p => [p.id, p]));
    const trimIds = new Set(raw.trims.map(t => t.id));
    const get = pid => { const p = byId[pid]; if (!p) throw new Error(`${id}: unknown piece "${pid}"`); return p; };
    const ops = raw.ops.map((op, n) => {
      const o = { ...op, n: n + 1, lines: [], marks: [], used: new Set(op.bring || []) };
      const stitch = op.stitch ? op.stitch.slice() : [];
      const twin = op.machine === 'felled' || op.machine === 'cover';
      for (const j of op.joins || []) {
        for (const [pid, seg] of [...j.a, ...j.b]) { get(pid).edgeUV(seg); o.used.add(pid); }
        if (!op.stitch) for (const [pid, seg] of j.a) stitch.push({ e: pid + '.' + seg, in: 0.25, rows: twin ? 2 : 1 });
      }
      for (const st of stitch) {
        const pid = st.p || st.e.split('.')[0], p = get(pid); o.used.add(pid);
        const rows = st.rows || 1;
        for (let r = 0; r < rows; r++) {
          let uv;
          if (st.uv) { const d = r * 0.035, raw = st.uv.map(c => [Math.max(0, c[0] - d), c[1] + (c[0] < 0.1 ? d : 0)]);
            // a row given by a few points is subdivided, so it follows the curve of the piece instead of cutting straight
            // between its ends through the air (or through the body)
            uv = [raw[0]]; for (let i = 1; i < raw.length; i++) for (let k = 1, m = st.fine ? 1 : 16; k <= m; k++) uv.push([lerp(raw[i - 1][0], raw[i][0], k / m), lerp(raw[i - 1][1], raw[i][1], k / m)]); }
          else {
            const seg = st.e.split('.')[1], inset = (st.in || 0.25) + r * 0.65; uv = p.edgeUV(seg, inset);
            if (st.s) { const a = Math.floor(st.s[0] * (uv.length - 1)), b = Math.ceil(st.s[1] * (uv.length - 1)); uv = uv.slice(a, b + 1); }
          }
          o.lines.push({ piece: pid, uv, zig: !!st.zig });
        }
      }
      for (const t of op.tacks || []) { get(t[0]); o.used.add(t[0]); o.marks.push({ type: 'tack', piece: t[0], u: t[1], v: t[2] }); }
      for (const h of op.holes || []) { get(h[0]); o.used.add(h[0]); o.marks.push({ type: 'hole', piece: h[0], u: h[1], v: h[2], vertical: !!h[3], len: h[4] || 0 }); }
      for (const b of o.used) if (!byId[b] && !trimIds.has(b)) throw new Error(`${id}: operation "${op.name}" brings unknown "${b}"`);
      if (op.machine && !SF.MACHINES[op.machine]) throw new Error(`${id}: unknown machine "${op.machine}"`);
      o.used = [...o.used];
      return o;
    });
    // Elastic is zigzagged to the raw edge; when that edge is then turned under and stitched down, the zigzag is inside the
    // fold and no longer shows (drawn on the face it made the edge look saw-toothed).
    ops.forEach((o, i) => { const z = (o.stitch || []).filter(t => t.zig && t.e); if (z.length && z.length === o.stitch.length) { const k = ops.findIndex((q, n) => n > i && q.seam === 'hem' && z.every(t => (q.stitch || []).some(u => u.e === t.e))); if (k > 0) o.foldedBy = k; } });
    // each trim belongs with its host piece
    for (const t of raw.trims) for (const o of ops) if (o.used.includes(t.id) && !o.used.includes(t.host)) o.used.push(t.host);
    SF.trueSeams({ pieces, byId, ops });
    // A ruffle is drawn already gathered, at the length of the edge it sits on. Its pattern piece is cut longer by the
    // fullness it is given (spec.full: which edge, and how many times the length of the edge it is sewn to).
    for (const p of pieces) if (p.spec.full) for (const o of ops) for (const j of o.joins || []) for (const [mine, other] of [[j.a, j.b], [j.b, j.a]]) if (mine.some(e => e[0] === p.id && e[1] === p.spec.full.seg)) { const want = p.spec.full.times * other.reduce((a, e) => a + byId[e[0]].edgeLen(e[1]), 0) / mine.length /* several strips may share the edge */, W = p.nu + 1; let wid = 0;
      // the strip is cut straight: as wide as it is drawn, and as long as its fullness asks
      for (let jj = 0; jj <= p.nv; jj++) wid += (p.spec.full.w ?? dist(p.at(0, jj / p.nv), p.at(1, jj / p.nv))) / (p.nv + 1);
      for (let jj = 0; jj <= p.nv; jj++) for (let i = 0; i <= p.nu; i++) { p.flat[2 * (jj * W + i)] = (i / p.nu - 0.5) * wid; p.flat[2 * (jj * W + i) + 1] = (jj / p.nv - 0.5) * want; } SF.reflat(p); }
    // A collar or hood is drawn standing on the neck, but it is cut to the neckline it is sewn to: its flat piece is
    // drafted to that length, along its neck edge, whatever the drawing made of it.
    const joined = new Set(); for (const o of ops) for (const j of o.joins || []) for (const e of [...j.a, ...j.b]) joined.add(e[0]);
    const necks = pieces.filter(p => p.spec.segs && p.spec.segs.neck && !NECKBAND.test(p.id));
    if (necks.length) { const NL = necks.reduce((a, p) => a + p.edgeLen('neck'), 0);
      for (const p of pieces) if (NECKBAND.test(p.id) && !p.spec.ribbon && !joined.has(p.id) && NL > 5) { const was = p.edgeLen('b'); if (Math.abs(was - NL) > Math.max(0.3, NL * 0.01)) { SF.fitFlat(p, 'b', NL); p.fitted = { edge: 'b', from: was, to: NL }; } } }
    // A binding and a doubled band are drawn on the figure as they are worn, but cut wider: a binding four times its finished width
    // (with the allowances round it), a band twice its height. The pattern piece is drawn at the size it is cut. A binding is cut
    // straight, as long as the edge it is sewn to, and from a stretch cloth across the roll. How the worn piece lay is kept in
    // p.worn: the cloth on the figure keeps its scale.
    const keep = p => { p.worn = { flat: p.flat.slice(), w: p.w, h: p.h }; };
    for (const o of ops) if (/^Bind /.test(o.name)) for (const bid of o.bring || []) { const p = byId[bid]; if (!p || p.worn || p.spec.ribbon || p.spec.kind === 'zip') continue;
      const e = Object.fromEntries(['l', 'r', 'b', 't'].map(k => [k, p.edgeLen(k)])), alongV = Math.max(e.l, e.r) > Math.max(e.b, e.t), far = alongV ? Math.max(e.l, e.r) : Math.max(e.b, e.t), w = p.area / (far || 1); if (w >= 4 || far < 3 * w) continue;
      const mine = (o.joins || []).map(j => [j.a, j.b].find(x => x.length === 1 && x[0][0] === bid)).find(Boolean), len = mine ? p.edgeLen(mine[0][1]) : alongV ? (e.l + e.r) / 2 : (e.b + e.t) / 2; if (len < 0.6 * far) continue;
      const cw = Math.max(0.4, 4 * Math.max(0.6, w) - 2), give = ((SF.CLOTHS[(p.spec.fab || {}).cloth || G.cloth] || {}).stretch || 0) >= 20, W = p.nu + 1; keep(p); p.strip = { w, len, cut: cw + 2, across: give };
      for (let j = 0; j <= p.nv; j++) for (let i = 0; i <= p.nu; i++) { const t = (alongV ? j / p.nv : i / p.nu) - 0.5, s = (alongV ? i / p.nu : j / p.nv) - 0.5, X = t * len, Y = (alongV ? -s : s) * cw, k = 2 * (j * W + i); p.flat[k] = give ? X : -Y; p.flat[k + 1] = give ? Y : X; }
      SF.reflat(p); p.reframe(); }
    for (const p of pieces) if (p.spec.doubled) { keep(p); for (let k = 1; k < p.flat.length; k += 2) p.flat[k] *= 2; SF.reflat(p); }
    return { id, G, pieces, byId, trims: raw.trims, ops, legs: raw.legs, notions: raw.notions || [] };
  };
  const NECKBAND = /^(collar|hood|neckBand)/i;
  // Stretch or shrink a flat piece along the run of one of its edges until that edge has the wanted length.
  SF.fitFlat = function (p, seg, want) {
    const N = p.flat.length / 2;
    for (let it = 0; it < 4; it++) { const e = p.edgeFlat(seg), L = p.edgeLen(seg); if (!(L > 0.01) || Math.abs(L - want) < 0.02) break;
      let dx = e[e.length - 1][0] - e[0][0], dy = e[e.length - 1][1] - e[0][1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const k = want / L - 1;
      for (let i = 0; i < N; i++) { const t = p.flat[2 * i] * dx + p.flat[2 * i + 1] * dy; p.flat[2 * i] += k * t * dx; p.flat[2 * i + 1] += k * t * dy; } p.area *= 1 + k; }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < N; i++) { x0 = Math.min(x0, p.flat[2 * i]); x1 = Math.max(x1, p.flat[2 * i]); y0 = Math.min(y0, p.flat[2 * i + 1]); y1 = Math.max(y1, p.flat[2 * i + 1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; for (let i = 0; i < N; i++) { p.flat[2 * i] -= cx; p.flat[2 * i + 1] -= cy; } p.w = x1 - x0; p.h = y1 - y0;
  };

  // Truing. Two edges that are sewn together are one line on the body, but each is unrolled flat with its own piece, and
  // the two flat lengths can come out different. A pattern cutter walks every seam and trues it; so does this. A seam
  // that would not go together in cloth with no give (more than 2.5 % and more than 1 cm apart) has both edges brought to
  // their mean length. A sleeve head is left longer than its armhole on purpose, but only by so much: where it is more
  // than 6 % longer (or shorter at all), the armhole is re-cut to leave it 3 %. An edge that is gathered on purpose is
  // left alone. Only the flat pieces change; each change is recorded on the piece, and the audit reports it.
  const gathersOn = o => o.seam === 'elastic' || !!o.gather || /\bgather/i.test(o.name);
  SF.trueSeams = function (g) {
    const len = side => side.reduce((a, [id, sg]) => a + g.byId[id].edgeLen(sg), 0), touched = new Set();
    for (let pass = 0; pass < 3; pass++) { let moved = false;
      for (const o of g.ops) { if (gathersOn(o)) continue;
        for (const j of o.joins || []) {
          if ([...j.a, ...j.b].some(([id]) => !g.byId[id] || g.byId[id].spec.ribbon)) continue;
          const la = len(j.a), lb = len(j.b); if (la < 2 || lb < 2) continue;
          const capA = j.a.some(e => e[1] === 'cap'), capB = j.b.some(e => e[1] === 'cap'); let ta = la, tb = lb;
          if (capA !== capB) { const r = capA ? la / lb : lb / la; if (r >= 0.995 && r <= 1.06) continue; if (capA) tb = la / 1.03; else ta = lb / 1.03; }
          else { const ad = Math.abs(la - lb); if (ad <= 1 || ad / Math.min(la, lb) <= 0.025) continue; ta = tb = (la + lb) / 2; }
          for (const [side, from, to] of [[j.a, la, ta], [j.b, lb, tb]]) { if (Math.abs(to - from) < 0.02) continue;
            for (const [id, sg] of side) { const p = g.byId[id], was = p.edgeLen(sg); SF.warpEdge(p, sg, was * to / from);
              p.trued = p.trued || {}; p.trued[sg] = { from: p.trued[sg] ? p.trued[sg].from : was, to: p.edgeLen(sg) }; touched.add(p); moved = true; } } } }
      if (!moved) break; }
    for (const p of touched) SF.reflat(p);
  };
  // Lengthen or shorten one edge of a flat piece. The piece is stretched along the run of that edge, fully at the edge and
  // not at all at the opposite side, so the rest of its outline keeps its length; what lies beyond the ends of the edge is
  // only carried along.
  SF.warpEdge = function (p, seg, want) {
    const side = p.segs[seg][0], W = p.nu + 1, N = p.flat.length / 2;
    for (let it = 0; it < 8; it++) { const e = p.edgeFlat(seg), L = p.edgeLen(seg); if (!(L > 0.01) || Math.abs(L - want) < 0.02) break;
      const a = e[0], b = e[e.length - 1]; let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy); if (d < 0.25 * L) break; dx /= d; dy /= d;
      const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2; let t0 = Infinity, t1 = -Infinity; for (const q of e) { const t = (q[0] - cx) * dx + (q[1] - cy) * dy; t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
      const k = clamp(want / L - 1, -0.25, 0.25);
      for (let n = 0; n < N; n++) { const i = n % W, jj = (n - i) / W, w = side === 'L' ? 1 - i / p.nu : side === 'R' ? i / p.nu : side === 'B' ? 1 - jj / p.nv : jj / p.nv;
        const t = clamp((p.flat[2 * n] - cx) * dx + (p.flat[2 * n + 1] - cy) * dy, t0, t1); p.flat[2 * n] += k * t * w * dx; p.flat[2 * n + 1] += k * t * w * dy; } }
  };
  // after its flat shape has been changed: centre it again and measure it again
  SF.reflat = function (p) {
    const W = p.nu + 1, N = p.flat.length / 2, f = p.flat; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < N; i++) { x0 = Math.min(x0, f[2 * i]); x1 = Math.max(x1, f[2 * i]); y0 = Math.min(y0, f[2 * i + 1]); y1 = Math.max(y1, f[2 * i + 1]); }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; for (let i = 0; i < N; i++) { f[2 * i] -= cx; f[2 * i + 1] -= cy; } p.w = x1 - x0; p.h = y1 - y0;
    let area = 0; for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) { const q = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i]; let sum = 0;
      for (let e = 0; e < 4; e++) { const a = q[e], b = q[(e + 1) % 4]; sum += f[2 * a] * f[2 * b + 1] - f[2 * b] * f[2 * a + 1]; } area += Math.abs(sum) / 2; }
    p.area = area;
  };

  // The validation engine. Every place where the garment's own numbers can be checked gives one check with one verdict:
  //   pass        the two edges are the same length
  //   ease        one is a little longer, by an amount a seam of that kind takes up (or it is gathered on purpose)
  //   warning     sewable, but something about it needs care (a stretch cloth sewn to one that does not stretch)
  //   unverified  the model has nothing to check this against; it is never counted as a pass
  //   fault       the pieces as drafted cannot be sewn together
  // The report's summary, its audit table, its instructions and its totals all read this one result.
  // Bands. A collar, a waistband, a cuff or a stocking welt is a strip stitched by one long edge to an edge of the garment.
  // The model draws the strip in place and stores the stitching, not the pair of edges; the pair is worked out here, so
  // that it can be checked like any other seam and both edges count as joined.
  const BAND_TO = [{ kind: 'neck', band: /^(collar|hood|neckBand)/i, seg: /^neck$/ }, { kind: 'waist', band: /^band$/, seg: /^(waist|top)$/ },
    { kind: 'cuff', band: /^cuff([LR])$/, seg: /^wrist$/, on: m => new RegExp('^sleeve' + m[1] + '$') }, { kind: 'welt', band: /^welt([LR])$/, seg: /^top$/, on: m => new RegExp('^leg' + m[1] + '$') }];
  SF.bandJoins = function (g) {
    const taken = new Set(), out = [], done = new Set();
    for (const o of g.ops) { for (const j of o.joins || []) for (const e of [...j.a, ...j.b]) taken.add(e[0] + '.' + e[1]); for (const st of o.stitch || []) if (st.e) taken.add(st.e); }
    for (const o of g.ops) { if ((o.joins || []).length || o.lay) continue;
      for (const st of o.stitch || []) { if (!st.e) continue; const [id, sg] = st.e.split('.'); if (done.has(id) || !g.byId[id]) continue;
        for (const R of BAND_TO) { const m = R.band.exec(id); if (!m) continue; const on = R.on ? R.on(m) : null, to = [], seg = R.kind === 'waist' && /\bhem\b/i.test(o.name) ? /^hem$/ : R.seg;
          for (const p of g.pieces) { if (p.id === id || p.spec.ribbon || BAND_TO.some(r => r.band.test(p.id)) || (on && !on.test(p.id))) continue; for (const name in p.spec.segs || {}) if (seg.test(name) && (R.kind === 'neck' || !taken.has(p.id + '.' + name))) to.push([p.id, name]); }
          // a band that carries a button or a buttonhole is cut longer than the edge it is sewn to: the extra is the lap
          const lap = g.trims.some(t => t.host === id) || g.ops.some(q => (q.holes || []).some(h => h[0] === id));
          done.add(id); out.push({ step: o.n, kind: R.kind, band: [id, sg], to, lap }); break; } } }
    return out;
  };

  // Edge coverage. The audit above checks the seams the model knows about; this asks the other question: is there an
  // edge nobody does anything with? Every stretch of every piece's outline must end up as one of
  //   join      sewn to another edge             hem       turned and stitched
  //   elastic   elastic sewn on                  closure   a zip, buttons or a lap
  //   stitched  stitched down on another piece   finish    wrapped by an overlock and left
  //   fold      the fold of a doubled band       ends      the short ends of a band, joined in a ring or turned in
  //   caught    caught in a later seam           opening   the hemmed mouth of a pocket
  //   free      meant to be left as cut (declared by the pattern)
  // and what is none of those is unassigned: a hole in the construction, which keeps the garment from being ready.
  SF.coverage = function (g) {
    const rank = ['finish', 'caught', 'stitched', 'closure', 'elastic', 'hem', 'join'], used = new Map(), applied = new Map();
    const put = (id, sg, d) => { const k = id + '.' + sg, was = used.get(k); if (!was || rank.indexOf(d) > rank.indexOf(was)) used.set(k, d); };
    for (const o of g.ops) {
      for (const j of o.joins || []) for (const [id, sg] of [...j.a, ...j.b]) put(id, sg, 'join');
      const d = { hem: 'hem', elastic: 'elastic', edge: 'finish', zip: 'closure', buttonhole: 'closure', button: 'closure' }[o.seam] || 'stitched';
      for (const st of o.stitch || []) if (st.e) { const [id, sg] = st.e.split('.'); put(id, sg, (o.joins || []).length && d === 'stitched' ? 'join' : d); }
      // a piece that a step brings and stitches down by position, with no row of its own, is stitched round its edge
      const drawn = new Set((o.lines || []).map(ln => ln.piece)); if (!(o.joins || []).length) for (const id of o.bring || []) if (g.byId[id] && !drawn.has(id)) applied.set(id, o.n);
      for (const e of o.caught || []) { const [id, sg] = e.split('.'); put(id, sg, 'caught'); }   /* an edge that a later seam catches as it passes */
    }
    for (const b of SF.bandJoins(g)) if (b.to.length) { put(b.band[0], b.band[1], 'join'); for (const [id, sg] of b.to) put(id, sg, 'join'); }
    const out = [], selfEdged = g.ops.some(o => o.selfEdged);   /* metal mesh: every edge is a finished row of rings */
    for (const p of g.pieces) { if (p.spec.ribbon || p.spec.kind === 'zip') continue;
      const free = p.spec.free === true || selfEdged ? null : new Set(p.spec.free || []), fold = new Set(p.spec.fold || []);
      const sideLen = (side, a, b) => { let L = 0, q = null; for (let k = 0; k <= 24; k++) { const t = a + (b - a) * k / 24, c = p.flatAt(side === 'L' ? 0 : side === 'R' ? 1 : t, side === 'B' ? 0 : side === 'T' ? 1 : t); if (q) L += Math.hypot(c[0] - q[0], c[1] - q[1]); q = c; } return L; };
      for (const side of ['L', 'R', 'B', 'T']) { const own = side.toLowerCase(), named = Object.entries(p.spec.segs || {}).filter(e => e[1][0] === side).map(e => ({ name: e[0], a: Math.min(e[1][1], e[1][2]), b: Math.max(e[1][1], e[1][2]) }));
        const all = [...named, { name: own, a: 0, b: 1 }], disp = sg => free === null || free.has(sg) ? 'free' : fold.has(sg) ? 'fold' : used.get(p.id + '.' + sg) || (applied.has(p.id) ? 'stitched' : '');
        const whole = disp(own), parts = named.length ? named : [{ name: own, a: 0, b: 1 }];
        // the stretches of this side that no named edge covers count as well
        if (named.length) { const cuts = [...new Set([0, 1, ...named.flatMap(n => [n.a, n.b])])].sort((x, y) => x - y); for (let i = 1; i < cuts.length; i++) { const m = (cuts[i - 1] + cuts[i]) / 2; if (!named.some(n => m > n.a && m < n.b)) parts.push({ name: own, a: cuts[i - 1], b: cuts[i], rest: true }); } }
        for (const sg of parts) { const len = sideLen(side, sg.a, sg.b); if (len < 4) continue;   /* a few centimetres between two seams is a corner, not an edge */
          // an edge also counts as dealt with when other edges on the same side, between them, cover most of it
          let d = (sg.rest ? '' : disp(sg.name)) || whole; if (!d) { let cov = 0, best = ''; for (const o2 of all) { const dd = o2 === sg ? '' : disp(o2.name); if (!dd) continue; const ov = Math.min(sg.b, o2.b) - Math.max(sg.a, o2.a); if (ov > 0) { cov += ov; best = best || dd; } } if (cov >= 0.6 * (sg.b - sg.a)) d = best; }
          out.push({ id: p.id, seg: sg.name, side, a: sg.a, b: sg.b, len, disposition: d || 'unassigned' }); } }
      // A strip sewn on by a long edge is a doubled band: its other long edge is the fold, and its short ends are joined to
      // each other where it goes all the way round, or turned in where it stops.
      const mine = out.filter(e => e.id === p.id), sum = sd => mine.filter(e => sd.includes(e.side)).reduce((a, e) => a + e.len, 0) / 2, lr = sum('LR'), bt = sum('BT'), long = Math.max(lr, bt), short = Math.min(lr, bt), longSides = lr > bt ? 'LR' : 'BT';
      if (short <= 14 && long >= 3 * short && mine.some(e => longSides.includes(e.side) && e.disposition !== 'unassigned')) for (const e of mine) if (e.disposition === 'unassigned') e.disposition = longSides.includes(e.side) ? 'fold' : 'ends';
      // the mouth of a patch pocket is hemmed before the pocket is stitched on, and stays open
      if (/pocket|cargo/i.test(p.id)) for (const e of mine) if (e.disposition === 'unassigned') e.disposition = 'opening'; }
    return out;
  };
  // The meaning audit. A step's own words can call for a part that nobody has drafted: a facing, a pocket bag, a lining. A step can
  // say what such parts are and what size to cut them (op.parts); a facing along edges that the step stitches is a strip as long as
  // those edges. Anything else it names is a part without a pattern, and the garment is not ready to cut until that is settled.
  const PART_WORDS = [['facing', /\bfac(ing|ings|ed)\b/i, /facing|faced|collarIn|placket/i], ['pocket bag', /\b(pocket bags?|bags? hangs?|the bag inside)\b/i, /bag/i], ['lining', /\b(lining|lined)\b/i, /lining|gusset|collarIn/i], ['gusset', /\bgussets?\b/i, /gusset/i], ['interlining', /\b(interlining|interfacing)\b/i, /interlining|interfacing/i]];
  SF.undrafted = function (g) {
    const out = [], seen = new Set();
    for (const o of g.ops) {
      for (const q of o.parts || []) out.push({ step: o.n, ...q });
      if (o.parts) continue;
      for (const [name, word, has] of PART_WORDS) { if (!word.test(o.note || '') || seen.has(name) || o.used.some(id => g.byId[id] && (has.test(id) || has.test(g.byId[id].name)))) continue; seen.add(name);
        const edges = name === 'facing' ? [...(o.stitch || []).filter(st => st.e).map(st => st.e), ...(o.joins || []).flatMap(j => j.a.map(e => e.join('.')))] : [], len = [...new Set(edges)].reduce((a, e) => { const [id, sg] = e.split('.'); return a + (g.byId[id] ? g.byId[id].edgeLen(sg) : 0); }, 0);
        out.push(len > 3 ? { step: o.n, name: 'Facing', n: 1, w: 5, h: len + 2, shaped: true } : { step: o.n, name }); } }
    return out;
  };
  SF.VERDICTS = ['pass', 'ease', 'warning', 'unverified', 'fault'];
  // Every garment on every standard figure, in its own cloth, through the audit. Returns how many came out ready, to
  // review and on hold, and which ones are held. The tests keep the number held from growing.
  SF.auditSweep = function (forms = Object.keys(SF.FORMS), fitOf = () => ({}), ids = Object.keys(SF.GARMENTS), mine = () => true) {
    const out = { ready: 0, review: 0, hold: 0, builds: 0, checks: 0, edges: 0, open: [], counts: Object.fromEntries(SF.VERDICTS.map(v => [v, 0])), held: [], broken: [] };
    for (const [fi, form] of forms.entries()) { const body = SF.makeBody({ ...(SF.FORMS[form].M || SF.FORMS[form]) });
      for (const [gi, id] of ids.entries()) { if (!mine(fi * ids.length + gi)) continue; let g; try { g = SF.buildGarment(id, body, fitOf(id, form)); } catch (e) { out.broken.push(`${id} on ${form}: ${e.message}`); continue; }
        const own = SF.GARMENTS[id].cloth, A = SF.audit(g, pid => SF.CLOTHS[(g.byId[pid] && g.byId[pid].spec.fab && g.byId[pid].spec.fab.cloth) || own] || {});
        out.builds++; out[A.status]++; out.checks += A.total; for (const v of SF.VERDICTS) out.counts[v] += A.counts[v];
        for (const c of A.checks) if (!SF.VERDICTS.includes(c.verdict)) out.broken.push(`${id} on ${form}: a check without a verdict`);
        out.edges += A.coverage.total; for (const e of A.coverage.open) out.open.push(`${id} on ${form}: ${e.id}.${e.seg}`);
        if (A.status === 'hold') out.held.push(`${id} on ${form}`); } }
    return out;
  };
  SF.audit = function (garment, clothOf, width = 150) {
    const cl = id => clothOf(id) || {}, len = (id, sg) => { const p = garment.byId[id]; if (!p) return 0; try { return p.edgeLen(sg); } catch (e) { return 0; } };
    const side = arr => { const items = arr.map(([id, seg]) => ({ id, seg, len: len(id, seg) })); return { items, len: items.reduce((a, b) => a + b.len, 0) }; };
    const worse = (a, b) => SF.VERDICTS.indexOf(a) >= SF.VERDICTS.indexOf(b) ? a : b, checks = [];
    const pair = (kind, o, A, B, inferred, lapped) => {
      const ids = [...A.items, ...B.items].map(x => x.id), kinds = [...new Set(ids.map(id => cl(id).kind).filter(Boolean))], knit = kinds.includes('knit'), head = [...A.items, ...B.items].some(x => x.seg === 'cap'), give = Math.min(...ids.map(id => cl(id).stretch || 0));
      const d = A.len - B.len, ad = Math.abs(d), base = Math.min(A.len, B.len) || 1, pct = ad / base * 100, limit = Math.max(head ? 8 : 2.5, Math.min(10, 2.5 + 0.2 * give)), gather = gathersOn(o);
      // How much longer one edge may be: 2.5 % on cloth that does not give (8 % round a sleeve head, which is cut to be eased), and more
      // the more the least stretchy cloth in the seam stretches, up to 10 %. On a short seam a centimetre is always easable.
      const lap = lapped && d > 0 && d <= 8 ? d : 0;   /* the band's own extension under its button */
      const fit = lap || ad <= Math.max(0.3, base * 0.01) ? 'pass' : gather || pct <= limit || ad <= (knit ? 1.5 : 1) ? 'ease' : 'fault', mixed = knit && kinds.some(k => k !== 'knit');
      const c = { kind, step: o.n, name: o.name, a: A, b: B, la: A.len, lb: B.len, d, pct, limit, head, gather: gather && fit === 'ease' && pct > limit, inferred: !!inferred, lap, mixed, fit, verdict: mixed ? worse(fit, 'warning') : fit, longer: d > 0 ? 'a' : 'b' };
      checks.push(c); return c; };
    const bands = SF.bandJoins(garment);
    for (const o of garment.ops) {
      const n0 = checks.length;
      for (const j of o.joins || []) pair('join', o, side(j.a), side(j.b));
      // a collar, hood, waistband, cuff or welt is stitched on by one edge; the model stores no join for it, so the pair is worked out and compared here
      for (const bj of bands) if (bj.step === o.n) { if (bj.to.length) pair(bj.kind, o, side([bj.band]), side(bj.to), true, bj.lap); else checks.push({ kind: bj.kind, step: o.n, name: o.name, verdict: 'unverified', ids: [bj.band[0]] }); }
      // A zip is checked against the stitching that holds it, one row down each tape. Where the two disagree the opening is
      // not fully drafted (a zip that runs on over a second piece, a fly with a curved row): unverified, not a fault.
      const zips = o.used.map(id => garment.byId[id]).filter(p => p && p.spec.kind === 'zip'), rowsOn = (o.lines || []).filter(ln => garment.byId[ln.piece] && garment.byId[ln.piece].spec.kind !== 'zip'), runOf = ls => { let run = 0; for (const ln of ls) { const p = garment.byId[ln.piece]; try { const pts = ln.uv.map(c => p.flatAt(c[0], c[1])); for (let i = 1; i < pts.length; i++) run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); } catch (e) { /* not laid flat */ } } return run; };
      if (zips.length > 1) {   // several zips in one step: each row of stitching belongs to the zip it lies nearest to, and every zip is checked on its own
        const mine = new Map(zips.map(z => [z, []])), midZ = new Map(zips.map(z => [z, [...Array(13)].map((_, i) => z.at(0.5, i / 12))]));
        for (const ln of rowsOn) { const p = garment.byId[ln.piece], at = [0.1, 0.5, 0.9].map(k => p.at(...ln.uv[Math.round(k * (ln.uv.length - 1))])); let best = null, bd = 1e9; for (const z of zips) { const Z = midZ.get(z), d = at.reduce((a, P) => a + Math.min(...Z.map(Q => dist(P, Q))), 0) / 3; if (d < bd) { bd = d; best = z; } } if (best && bd < Math.max(4, 0.4 * Math.max(best.w, best.h))) mine.get(best).push(ln); }
        for (const z of zips) { const zl = Math.max(z.w, z.h), open = runOf(mine.get(z)) / (z.spec.tapes || 2); checks.push(open < 3 ? { kind: 'zip', step: o.n, name: o.name, verdict: 'unverified', ids: [z.id], zip: zl } : { kind: 'zip', step: o.n, name: o.name, verdict: Math.abs(zl - open) > Math.max(2.5, open * 0.08) ? 'unverified' : 'pass', ids: [z.id], zip: zl, open }); }
      } else if (zips.length || o.seam === 'zip') { const zip = zips[0], zl = zip ? Math.max(zip.w, zip.h) : 0, run = runOf(o.lines ? o.lines.filter(ln => garment.byId[ln.piece] && garment.byId[ln.piece].spec.kind !== 'zip') : []);
        // A fly is different: one J-shaped row on one front, running down beside the zip and round below its end. Its opening
        // is how far that row reaches down the piece, less the turn below the zip; half its length means nothing.
        const onePiece = rowsOn.length > 0 && new Set(rowsOn.map(ln => ln.piece)).size === 1 && /fly/i.test(o.name);
        let open = run / ((zip && zip.spec.tapes) || 2);   /* tapes: 1 for the half of an open-ended zip, which has one row */
        if (onePiece) { try { const P = rowsOn.flatMap(ln => ln.uv.map(c => garment.byId[ln.piece].flatAt(c[0], c[1]))), ex = [0, 1].map(k => Math.max(...P.map(q => q[k])) - Math.min(...P.map(q => q[k]))); open = Math.max(ex[0], ex[1]) - 2.5; } catch (e) { /* not laid flat */ } }
        checks.push(!zl || open < 3 ? { kind: 'zip', step: o.n, name: o.name, verdict: 'unverified', ids: zip ? [zip.id] : [], zip: zl } : { kind: 'zip', step: o.n, name: o.name, verdict: Math.abs(zl - open) > Math.max(2.5, open * 0.08) ? 'unverified' : 'pass', ids: [zip.id], zip: zl, open }); }
      if (o.seam === 'superimposed' && !o.lay && checks.length === n0) checks.push({ kind: 'attach', step: o.n, name: o.name, verdict: 'unverified', ids: o.used.filter(id => garment.byId[id]) });
    }
    for (const p of garment.pieces) if (p.spec.kind !== 'zip' && cl(p.id).kind !== 'leather' && Math.min(p.w, p.spec.ribbon ? p.h : p.w) + 2 > width) checks.push({ kind: 'width', step: 0, name: p.name, verdict: 'fault', ids: [p.id], w: p.w });
    for (const p of garment.pieces) if (p.fitted) checks.push({ kind: 'drafted', why: 'neck', step: 0, name: p.name, verdict: 'pass', ids: [p.id], from: p.fitted.from, to: p.fitted.to });
    for (const p of garment.pieces) for (const sg in p.trued || {}) if (Math.abs(p.trued[sg].to - p.trued[sg].from) > 0.05) checks.push({ kind: 'drafted', why: 'trued', step: 0, name: p.name, verdict: 'pass', ids: [p.id], seg: sg, from: p.trued[sg].from, to: p.trued[sg].to });
    // the parts the steps speak of that have no pattern piece: cut by size where a size can be given, unverified where it cannot
    const parts = SF.undrafted(garment); for (const q of parts) if (!q.w) checks.push({ kind: 'part', step: q.step, name: q.name, verdict: 'unverified', ids: [] });
    const counts = Object.fromEntries(SF.VERDICTS.map(v => [v, 0])); for (const c of checks) if (c.kind !== 'drafted') counts[c.verdict]++;
    // and the edges nobody does anything with: an unassigned edge keeps the garment from being ready, whatever the seams say
    const edges = SF.coverage(garment), open = edges.filter(e => e.disposition === 'unassigned'), by = {}; for (const e of edges) by[e.disposition] = (by[e.disposition] || 0) + 1;
    return { checks, counts, total: checks.filter(c => c.kind !== 'drafted').length, parts, coverage: { edges, total: edges.length, open, by }, status: counts.fault ? 'hold' : counts.unverified || counts.warning || open.length ? 'review' : 'ready' };
  };

  // Seam walk: flat length of both sides of a join, for the tests and the operation list.
  SF.seamWalk = function (garment, join) {
    const L = side => side.reduce((s, [pid, seg]) => s + garment.byId[pid].edgeLen(seg), 0);
    return [L(join.a), L(join.b)];
  };

  // Marker: lay the pieces on cloth of a fixed width, grain along the length. Returns placements and the length used.
  SF.makeMarker = function (pieces, width = 150, gap = 2.5) {
    const items = pieces.filter(p => p.spec.kind !== 'zip').map(p => ({ p, w: p.w + gap, h: p.h + gap })).sort((a, b) => b.h - a.h || b.w - a.w);
    const place = {}, cols = []; let area = 0;
    // columns run along the cloth length (flat y is the grain); each column is split into cells across the width,
    // and short pieces stack along the length inside a cell
    for (const it of items) {
      let cell = null, col = null;
      for (const c of cols) { cell = c.cells.find(k => it.w <= k.w + 1e-6 && it.h <= k.rem + 1e-6); if (cell) { col = c; break; } }
      if (!cell) {
        col = cols.find(c => c.used + it.w <= width + 1e-6 && it.h <= c.len + 1e-6);
        if (!col) { col = { at: cols.reduce((s, c) => s + c.len, 0), len: it.h, used: 0, cells: [] }; cols.push(col); }
        cell = { x: col.used, w: it.w, rem: col.len, at: 0 }; col.cells.push(cell); col.used += it.w;
      }
      place[it.p.id] = { along: col.at + cell.at + it.h / 2, across: cell.x + it.w / 2 };
      cell.at += it.h; cell.rem -= it.h; area += it.p.area;
    }
    const length = cols.reduce((s, c) => s + c.len, 0);
    return { place, length, width, used: Math.max(...cols.map(c => c.used)), efficiency: area / (length * width), area };
  };
})();
// ============================================================ part 3: cloths and prints (tiling textures, pure functions)
(() => {
  const { lerp, clamp, smooth, TAU } = SF;
  SF.TILE_CM = 24;   // one texture tile covers 24 cm of cloth
