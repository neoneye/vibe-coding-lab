  // weight in g/m²; stretch in % across the cloth
  SF.CLOTHS = {
    denim: { name: 'Denim', kind: 'woven', weave: 'twill', weight: 400, stretch: 0, rough: 0.95, thread: '#c98a2b', note: '3/1 twill: indigo warp over white weft, which is why the inside is pale.' },
    stretchdenim: { name: 'Stretch denim', kind: 'woven', weave: 'twill', weight: 340, stretch: 15, rough: 0.92, thread: '#c98a2b', note: 'Denim with 1–2 % elastane in the weft.' },
    chino: { name: 'Chino twill', kind: 'woven', weave: 'finetwill', weight: 260, stretch: 0, rough: 0.9, thread: '#a08c60', note: 'A fine, steep cotton twill, dyed after weaving.' },
    poplin: { name: 'Cotton poplin', kind: 'woven', weave: 'plain', weight: 115, stretch: 0, rough: 0.85, thread: '#f2f2f2', note: 'Tight plain weave with a fine crosswise rib: the classic shirting.' },
    oxford: { name: 'Oxford', kind: 'woven', weave: 'basket', weight: 150, stretch: 0, rough: 0.9, thread: '#f2f2f2', note: 'Basket weave, coloured warp and white weft give its speckled look.' },
    linen: { name: 'Linen', kind: 'woven', weave: 'slub', weight: 180, stretch: 0, rough: 0.97, thread: '#d8cfbd', note: 'Plain weave of flax; the uneven yarn shows as slubs.' },
    flannel: { name: 'Flannel', kind: 'woven', weave: 'brushed', weight: 170, stretch: 0, rough: 1, thread: '#55473c', note: 'A soft twill brushed until the weave almost disappears.' },
    satin: { name: 'Satin', kind: 'woven', weave: 'satin', weight: 110, stretch: 0, rough: 0.32, thread: '#888888', note: 'Long floating warp threads make the smooth, shiny face.' },
    crepe: { name: 'Viscose crepe', kind: 'woven', weave: 'crepe', weight: 130, stretch: 0, rough: 0.8, thread: '#555555', note: 'High-twist yarns give a matt, pebbly, drapey cloth.' },
    jersey: { name: 'Cotton jersey', kind: 'knit', weave: 'jersey', weight: 160, stretch: 35, rough: 0.9, thread: '#777777', note: 'Single knit, the T-shirt fabric: columns of little V-shaped loops.' },
    ribknit: { name: 'Ribbed wool knit', kind: 'knit', weave: 'rib', weight: 420, stretch: 80, rough: 1, relief: 'rib', thread: '#8d7668', note: 'Two columns of knit stitches, then two of purl. The columns fold together like a concertina, so it springs back: the usual knit for cuffs and waistbands.' },
    finerib: { name: 'Fine rib', kind: 'knit', weave: 'finerib', weight: 200, stretch: 90, rough: 0.8, relief: 'finerib', thread: '#eeeeee', note: 'A cotton and elastane knit, one stitch plain and one purl, so narrow columns stand up along the cloth. It stretches sideways like a spring.' },
    stockinette: { name: 'Chunky knit (stocking stitch)', kind: 'knit', weave: 'stockinette', weight: 380, stretch: 60, rough: 1, relief: 'stockinette', thread: '#e2dfe4', note: 'The plain side of hand-knitting: every loop shows as a V, and the Vs stand in columns. Thick yarn on thick needles makes each one half a centimetre wide.' },
    cable: { name: 'Cable-textured knit', kind: 'knit', weave: 'cable', weight: 240, stretch: 60, rough: 0.92, relief: 'cable', thread: '#e9e6dd', note: 'A stretch jacquard knit: some of its loops are held back for several rows, which pushes the face up into wavy ridges and thin twisted cables between flat ribs. The texture hides seams, and it stretches mostly sideways.' },
    crochet: { name: 'Textured wool knit', kind: 'knit', weave: 'crochet', weight: 480, stretch: 45, rough: 1, relief: 'crochet', thread: '#8d7668', note: 'A thick knit in which each row is drawn up into little shells over the row below, like crochet. The rows interlock, so a colour change comes out as a row of beads and not as a straight line.' },
    foil: { name: 'Foil-coated stretch', kind: 'knit', weave: 'foil', weight: 210, stretch: 45, rough: 0.2, metal: 0.9, thread: '#b4b8bf', note: 'A stretch knit with a thin metallic film bonded to its face (the "wet look"). Needle holes do not close again, so it cannot be unpicked or pinned.' },
    quilt: { name: 'Quilted nylon', kind: 'woven', weave: 'quilt', weight: 190, stretch: 0, rough: 0.5, relief: 'quilt', thread: '#85878e', note: 'Two layers of fine nylon taffeta with polyester wadding or down between them, stitched through in channels about 5 cm apart.' },
    leather: { name: 'Leather', kind: 'leather', weave: 'leather', weight: 650, stretch: 0, rough: 0.42, gloss: 1, relief: 'grain', thread: '#2a2a2e', note: 'Tanned hide, about 1 mm thick, cut one layer at a time round the flaws in each skin. It does not fray, cannot be pinned, and every needle hole is permanent.' },
    croc: { name: 'Crocodile-embossed leather', kind: 'leather', weave: 'croc', weight: 720, stretch: 0, rough: 0.44, gloss: 1, relief: 'croc', thread: '#7a2a26', note: 'Cowhide pressed between heated plates that carry a crocodile skin: rows of large, nearly square tiles from the belly, shrinking to small rounded scales towards the flanks. The plate is taken from a real hide, so no two rows are alike. The tops of the scales take a glaze and rub paler with wear; the grooves stay dark.' },
    snakeskin: { name: 'Scale-embossed leather', kind: 'leather', weave: 'scales', weight: 700, stretch: 0, rough: 0.26, gloss: 1, coat: 0.5, env: 1.5, relief: 'scales', thread: '#26262a', note: 'Real snake and crocodile skins are small and costly, so most "exotic" jackets are cowhide pressed between heated plates that emboss the scales, then glazed.' },
    suede: { name: 'Suede', kind: 'leather', weave: 'suede', weight: 420, stretch: 0, rough: 1, thread: '#b18a5c', note: 'The flesh side of a hide, buffed to a short, soft nap (or a microfibre cloth finished to look like it). The nap lies one way and is darker against it, so handling leaves light and dark patches, and every piece has to be cut the same way round.' },
    nappa: { name: 'Smooth nappa leather', kind: 'leather', weave: 'nappa', weight: 520, stretch: 0, rough: 0.43, gloss: 1, relief: 'nappa', thread: '#5a1522', note: 'A soft, full-grain lambskin or calfskin with the grain left almost flat and a light glaze on top, so it shows a broad sheen and soft folds, not a pebbled surface. It is thinner than jacket leather and is the usual leather for close trousers and gloves.' },
    pu: { name: 'Faux leather', kind: 'knit', weave: 'leather', weight: 320, stretch: 25, rough: 0.3, gloss: 1, thread: '#6d3a21', note: 'A stretch knit coated with polyurethane and embossed with a leather grain. Like the foil cloth, every needle hole stays, so it is clipped, not pinned, and sewn with a longer stitch.' },
    mattcoat: { name: 'Matt coated stretch', kind: 'knit', weave: 'nappa', weight: 290, stretch: 35, rough: 0.46, gloss: 1, relief: 'nappa', thread: '#161618', note: 'A stretch knit with a thin, smooth, matt polyurethane film on its face. It has the broad, soft sheen of leather gloves and none of the glare of wet-look vinyl. Needle holes stay, so it is clipped, not pinned.' },
    dotfoil: { name: 'Dot-foil lycra', kind: 'knit', weave: 'dotfoil', weight: 200, stretch: 75, rough: 0.3, metal: 0.72, flat: true, thread: '#8f78cf', note: 'Swim tricot with a foil print of dots so small and so close that they run together: from arm\'s length it is a sheet of coloured metal, close up a sparkle. Because each dot is separate, the print stretches with the knit and does not crack as a solid foil would.' },
    smoothfoil: { name: 'Smooth foil lycra', kind: 'knit', weave: 'foil', weight: 220, stretch: 60, rough: 0.27, metal: 0.88, flat: true, thread: '#b58f38', note: 'Swim tricot with a whole metallic film bonded to its face and stretched smooth over the body, so that it shines in broad patches and not in creases. The film is brittle: overstretched, it crazes.' },
    satinlycra: { name: 'Satin lycra', kind: 'knit', weave: 'tricot', weight: 210, stretch: 70, rough: 0.36, metal: 0.42, flat: true, thread: '#c3c6cc', note: 'Warp-knitted nylon and elastane whose long, bright floats all lie one way on the face, so it has the broad, soft shine of satin and still stretches both ways.' },
    metallycra: { name: 'Metallic lycra', kind: 'knit', weave: 'foil', weight: 210, stretch: 65, rough: 0.42, metal: 0.8, flat: true, thread: '#9a9da3', note: 'Swim tricot printed all over with fine aluminium flake, so its colour is that of the metal. The flakes lie a little askew, which spreads the reflections into a soft sheen: bright where the light falls, dark grey where it does not. Chlorine and rubbing wear the flakes off.' },
    crackfoil: { name: 'Crackled foil jersey', kind: 'knit', weave: 'crackfoil', weight: 200, stretch: 60, rough: 0.27, metal: 0.82, flat: true, thread: '#55575c', note: 'A dark stretch jersey with a silver foil that covers it only in specks: the film is transferred from a patterned roller, or breaks up as the cloth is stretched for the first time. Where light falls full on it the specks run together into one bright patch; elsewhere the dark ground shows.' },
    champfoil: { name: 'Pearl-foil lycra', kind: 'knit', weave: 'foil', weight: 200, stretch: 75, rough: 0.34, metal: 0.55, irid: 0.35, flat: true, thread: '#cfc8bd', note: 'Swim tricot with a print of tiny pearlescent foil dots. The dots are pale gold seen square on and turn bluish at a slant, so the same suit is champagne in the light and lilac-grey in the shade.' },
    filmlycra: { name: 'Thin-film lycra', kind: 'knit', weave: 'tricot', weight: 200, stretch: 75, rough: 0.3, metal: 0.5, irid: 0.55, flat: true, thread: '#1c1a22', note: 'Swim tricot with a transparent metal film over a dark print. The film is only a few hundred nanometres thick, so, like oil on water, it reflects one colour face on and another at a slant; the print under it shows between the highlights.' },
    holodot: { name: 'Holographic dot lycra', kind: 'knit', weave: 'plainface', weight: 210, stretch: 70, rough: 0.27, metal: 0.8, irid: 0.3, flat: true, relief: 'holofacets', env: 1.9, thread: '#6b5230', note: 'Dark swim tricot printed with thousands of separate dots of holographic foil. The foil was embossed with one small square stamp, repeated over and over, so the same little pattern of chevrons lights up in column after column as the cloth turns. Because each dot is separate the print stretches with the knit.' },
    sequinrows: { name: 'Sequin mesh, in rows', kind: 'knit', weave: 'sequinrows', weight: 260, stretch: 25, rough: 0.3, metal: 0.42, gloss: 1, relief: 'sequinrows', thread: '#d39384', note: 'A stretch mesh with small sequins sewn on in close upright rows, each overlapping the one below, and a narrow strip of bare mesh between the rows. Sequins in the seam allowance are removed before sewing.' },
    sequin: { name: 'Sequin mesh', kind: 'knit', weave: 'sequin', weight: 300, stretch: 20, rough: 0.24, metal: 0.85, relief: 'sequin', thread: '#444444', note: 'A stretch mesh with small flat discs sewn on in overlapping rows. Each disc lies at its own slight angle, so they catch the light one at a time. Sequins in the seam allowance are removed before sewing.' },
    chainmail: { name: 'Metal mesh', kind: 'woven', weave: 'chain', weight: 900, stretch: 0, rough: 0.28, metal: 0.9, relief: 'chain', thread: '#aeb2b9', note: 'Thousands of small metal plates, each held to its neighbours by four rings. It drapes like heavy cloth but is not sewn through: panels are joined by opening rings with pliers, and cut with snips. The machine steps shown here are where a cloth lining and the straps are sewn.' },
    ringmesh: { name: 'Ring mesh', kind: 'woven', weave: 'rings', weight: 1100, stretch: 0, rough: 0.3, metal: 0.88, flat: true, relief: 'rings', thread: '#aeb2b9', note: 'Fine metal rings, each linked to its neighbours, as in a butcher\'s glove. What is under it shows between the rings, so it is laid over another cloth.' },
    coated: { name: 'Coated barrier cloth', kind: 'woven', weave: 'plain', weight: 240, stretch: 0, rough: 0.5, gloss: 1, thread: '#d4aa12', note: 'A woven or spun-bonded base laminated with a chemical-resistant film (PVC, or polyethylene on lighter suits). It does not breathe at all, which is why such suits are worn for minutes, not hours.' },
    vinyl: { name: 'Wet-look vinyl', kind: 'knit', weave: 'foil', weight: 260, stretch: 40, rough: 0.09, gloss: 1, thread: '#888888', note: 'A stretch knit with a thick, mirror-smooth polyurethane or PVC coating, made to look like latex. Real latex garments are not sewn at all: the sheet is cut and the seams are glued.' },
    holo: { name: 'Holographic vinyl', kind: 'knit', weave: 'foil', weight: 270, stretch: 40, rough: 0.1, gloss: 1, irid: 1, thread: '#555555', note: 'Wet-look vinyl with a clear top film a few hundred nanometres thick. Light reflected from the top and the bottom of that film interferes, so highlights split into rainbow colours that shift as the cloth moves. It is sewn like any coated stretch cloth.' },
    holofoil: { name: 'Iridescent foil', kind: 'knit', weave: 'foil', weight: 220, stretch: 45, rough: 0.2, metal: 0.85, irid: 1, thread: '#b4b8bf', note: 'Foil-coated stretch cloth with an interference film over the metal layer, so the colour shifts between pink, violet and gold with the angle of the light.' },
    pearl: { name: 'Pearl-finish tricot', kind: 'knit', weave: 'tricot', weight: 210, stretch: 70, rough: 0.16, gloss: 1, irid: 1, thread: '#d9dde6', note: 'Glossy swim tricot printed with a pearlescent coating: mica flakes coated in a thin oxide film, the same pigment as in car paint. The film makes the highlights shift between pale pink, green and blue.' },
    thedress: { name: 'Jersey, as the 2015 photo showed it', kind: 'knit', weave: 'jersey', weight: 220, stretch: 40, rough: 0.82, thread: '#16171c', photo: true, note: 'Not a real fibre, a demonstration. The dress in the 2015 photo is royal blue with black lace. The photo was overexposed in warm light, which left the blue as a pale blue-white and the black as a golden brown, and people then disagreed about which light to discount. Here the side the lamp falls on shows those photographed colours and the shaded side the true ones. Pick cotton jersey to see the dress as it was made.' },
    crinkle: { name: 'Crinkle swim cloth', kind: 'knit', weave: 'crinkle', weight: 230, stretch: 90, rough: 0.85, relief: 'crinkle', thread: '#eeeeee', note: 'A knit with elastic yarns laid in at intervals. When it relaxes they pull the cloth up into small puckers, like seersucker. It stretches so far that one size fits a wide range of bodies.' },
    holosnake: { name: 'Iridescent snake-embossed lycra', kind: 'knit', weave: 'scales', weight: 230, stretch: 60, rough: 0.3, metal: 0.6, irid: 0.08, env: 1.7, relief: 'flatscales', thread: '#161a2c', note: 'A dark stretch cloth with a foil film pressed into a pattern of scales. The film is thin enough to interfere with light, so the scales flash blue and violet as the cloth moves.' },
    hololycra: { name: 'Holographic lycra', kind: 'knit', weave: 'tricot', weight: 200, stretch: 75, rough: 0.2, metal: 0.75, irid: 1, flat: true, thread: '#c9a6c9', note: 'Swim tricot with a holographic foil print: a metallic layer embossed with a microscopic grating that splits reflected light into colours. Unlike plain foil cloth it stretches fully, so it lies smooth on the body and the colours run in broad bands.' },
    gloss: { name: 'Glossy tricot', kind: 'knit', weave: 'tricot', weight: 200, stretch: 75, rough: 0.2, gloss: 1, thread: '#f7f1e8', note: 'Warp-knitted nylon and elastane with a calendered (hot-rolled) face that gives it a wet shine. Sewn exactly like swim tricot.' },
    net: { name: 'Hosiery net', kind: 'knit', weave: 'tricot', weight: 60, stretch: 120, rough: 0.7, thread: '#141416', note: 'A warp-knitted net of nylon and elastane: thin yarns looped into an open grid of diamonds. It is mostly holes, so what you see through it is the skin (here the mannequin).' },
    holopvc: { name: 'Holographic clear film', kind: 'woven', weave: 'foil', weight: 210, stretch: 0, rough: 0.16, metal: 0.45, flat: true, irid: 1, sheer: 0.62, thread: '#c9c4d6', note: 'A transparent plastic film with a holographic coating: it is see-through, and it throws back bands of pink, green and blue as it moves. It is not woven, does not fray, and keeps every needle hole.' },
    clearpvc: { name: 'Clear PVC film', kind: 'woven', weave: 'foil', weight: 230, stretch: 0, rough: 0.06, gloss: 1, sheer: 0.3, thread: '#17171a', note: 'A transparent plastic film, not a woven cloth at all. It does not fray and cannot be pinned or unpicked: every needle hole stays. Rainwear in it is often welded and its edges bound in a dark tape.' },
    lame: { name: 'Metallic satin (lamé)', kind: 'woven', weave: 'satin', weight: 120, stretch: 0, rough: 0.24, metal: 0.55, thread: '#8a6420', note: 'Satin with a metallised thread in the weft, so its face shines like foil. It frays badly, creases sharply and shows every needle mark.' },
    holomesh: { name: 'Iridescent mesh (sheer)', kind: 'knit', weave: 'tricot', weight: 70, stretch: 60, rough: 0.35, irid: 1, sheer: 0.42, thread: '#3a2a66', note: 'A fine net knitted from a flat iridescent yarn. It is half see-through, and the colour slides from violet to blue as the cloth moves.' },
    shimmervoile: { name: 'Shimmering voile (sheer)', kind: 'woven', weave: 'voile', weight: 55, stretch: 0, rough: 0.4, metal: 0.3, flat: true, sheer: 0.62, thread: '#a88d76', note: 'A thin plain weave of fine synthetic yarn, with a metallic thread in it that glints as it moves. It is half see-through, light enough to float, and slips on the table: cut it between layers of tissue.' },
    chiffon: { name: 'Chiffon (sheer)', kind: 'woven', weave: 'voile', weight: 40, stretch: 0, rough: 0.8, sheer: 0.86, layered: true, thread: '#101014', note: 'A very thin plain weave of hard-twisted yarn, soft and slightly crinkled. One layer is see-through; gathered it looks nearly solid. It slips and frays, so it is cut between sheets of paper and sewn with a fine needle.' },
    tulle: { name: 'Stretch mesh (sheer)', kind: 'knit', weave: 'tricot', weight: 80, stretch: 100, rough: 0.8, sheer: 0.5, thread: '#888888', note: 'A fine warp-knitted net of nylon and elastane, so thin that it is half see-through: the skin and whatever is worn under it show.' },
    shinyribbon: { name: 'Shiny elastic ribbon', kind: 'knit', weave: 'satin', weight: 180, stretch: 60, rough: 0.34, metal: 0.45, flat: true, gloss: 1, coat: 0.9, env: 3.2, thread: '#0d0d10', note: 'A narrow ribbon woven to width with rubber or elastane threads along it and a glossy satin face. It stretches along its length with the cloth under it, and both its edges are already finished.' },
    softtulle: { name: 'Soft tulle', kind: 'knit', weave: 'softtulle', weight: 40, stretch: 20, rough: 0.9, sheer: 0.86, layered: true, glow: 0.16, thread: '#b9808a', note: 'A very fine warp-knitted net of nylon with six-sided holes too small to see. One layer is half see-through; gathered into many it looks solid, and pale along every edge where only one is left. It weighs next to nothing, holds a fold, and does not fray.' },
    snakefoil: { name: 'Snake-pressed foil jersey', kind: 'knit', weave: 'finescales', weight: 260, stretch: 45, rough: 0.3, metal: 0.4, gloss: 1, coat: 0.85, env: 2.1, relief: 'finescales', thread: '#1c1714', note: 'A dark stretch jersey printed with a snake pattern, covered with a clear glossy film and pressed between rollers that leave a relief of fine scales. Every scale catches the light a little differently. The film cannot be ironed, and needle holes stay.' },
    rainbowfoil: { name: 'Crinkled holographic foil', kind: 'knit', weave: 'foil', weight: 230, stretch: 30, rough: 0.23, metal: 0.8, irid: 1, flat: true, relief: 'foil', thread: '#e6e8ec', note: 'A silver film embossed with lines too fine to see, bonded to a firm backing. The lines split light into its colours, and every crease turns the film a little, so it breaks up into patches of pink, yellow, green and blue. It creases for good, and every needle hole stays.' },
    duofoil: { name: 'Two-colour foil taffeta', kind: 'woven', weave: 'foil', weight: 110, stretch: 0, rough: 0.29, metal: 0.78, flat: true, duo: '#4a1a9e', thread: '#4b6fd0', note: 'A thin taffeta with a metallic film whose colour depends on the angle: turned towards the eye it is one colour, and at a slant another (here violet). The film is built like the wing of a beetle, from layers thin enough to interfere with light.' },
    silksatin: { name: 'Glossy satin', kind: 'woven', weave: 'satin', weight: 120, stretch: 8, rough: 0.3, gloss: 1, thread: '#8fc49d', note: 'A close satin of fine, bright filament with a little elastane: its long floats all lie one way and throw back light like a still pool, in broad soft streaks.' },
    tricot: { name: 'Swim tricot', kind: 'knit', weave: 'tricot', weight: 190, stretch: 80, rough: 0.45, thread: '#888888', note: 'Warp-knitted nylon with about 20 % elastane (spandex, Lycra): stretches both ways and snaps back.' },
  };
  SF.PRINTS = {
    solid: { name: 'Solid colour' },
    zebra: { name: 'Zebra', ground: '#f3efe6' },
    leopard: { name: 'Leopard', ground: '#c9974f' },
    pinkleopard: { name: 'Leopard, pink', ground: '#ff86b4' },
    rainbow: { name: 'Rainbow tie-dye', ground: '#ff7fb6' },
    zebragrey: { name: 'Zebra, grey', ground: '#b4b7be' },
    boho: { name: 'Paisley stripes' },
    dragon: { name: 'Red dragon brocade' },
    crochetstripe: { name: 'Shell-stitch stripes' },
    melange: { name: 'Mélange (heather)' },
    heather: { name: 'Fine heather' },
    greycheck: { name: 'Small plaid' },
    ladderlace: { name: 'Ladder lace' },
    mesh: { name: 'Open mesh' },
    dots: { name: 'Polka dots' },
    harlequin: { name: 'Harlequin diamonds' },
    stripes: { name: 'Stripes' },
    eyelet: { name: 'Eyelet (broderie anglaise)' },
    tiers: { name: 'Narrow tiers' },
    ladder: { name: 'Ladder stitch lines' },
    sheerv: { name: 'Sheer V panel (placement print)', place: true },
    goldscroll: { name: 'Sequin scroll, left (placement print)', place: true },
    goldscroll2: { name: 'Sequin scroll, right (placement print)', place: true },
    vestsuit: { name: 'Waistcoat, shirt and tie (placement print)', place: true },
    yokeblock: { name: 'Yoke and side stripes (placement print)', place: true },
    heartlace: { name: 'Heart lace' },
    diamondnet: { name: 'Diamond net' },
    meshswirl: { name: 'Mesh insets (placement print)', place: true },
    cherries: { name: 'Cherries' },
    darkcherries: { name: 'Dark cherries, scattered' },
    windowplaid: { name: 'Window plaid' },
    slantbands: { name: 'Slanting colour bands (placement print)', place: true },
    hourglass: { name: 'Hourglass stripes (placement print)', place: true },
    pinksnake: { name: 'Snake skin' },
    oilbloom: { name: 'Oil-film bloom' },
    python: { name: 'Python' },
    foilsnake: { name: 'Dark python, gold edges', ground: '#2a211c' },
    mintfront: { name: 'Flower borders, shirt front (placement print)', place: true, mirror: true },
    mintback: { name: 'Flower borders, shirt back (placement print)', place: true, mirror: true },
    mintdense: { name: 'Dense painted flowers', soft: true },
    mintspray: { name: 'Painted flower sprays', soft: true },
    nightscales: { name: 'Night-blue scales' },
    holodots: { name: 'Holographic foil dots' },
    bandstripe: { name: 'Broad bands, across' },
    tickstripe: { name: 'Ticking stripes, lengthwise' },
    lasercut: { name: 'Laser-cut leaves' },
    yincats: { name: 'Two cats (placement print)', place: true },
    yincats2: { name: 'Two curled cats (placement print)', place: true },
    fishnet1: { name: 'Fishnet, large' },
    fishnet2: { name: 'Fishnet, medium' },
    fishnet3: { name: 'Fishnet, small' },
    fishnet4: { name: 'Fishnet, micro' },
    fishnet5: { name: 'Fine mesh' },
    guipure: { name: 'Guipure flowers' },
    edgelace: { name: 'Edging lace' },
    picot: { name: 'Picot loops' },
    floralnet: { name: 'Floral lace net' },
    lace: { name: 'Lace' },
    pastel: { name: 'Pastel rainbow stripes' },
    gingham: { name: 'Gingham' },
    embroidery: { name: 'Embroidered flowers' },
    floral: { name: 'Floral' },
    camo: { name: 'Camouflage', ground: '#6b7046' },
  };
  SF.hexRgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // A colour may carry a fourth value, how much cloth is there (1 unless given): mixing with SKIN, which has none,
  // leaves a hole. The tile then has see-through pixels, and whatever the figure's skin is shows in them.
  const mix = (a, b, t) => { const c = [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; if (a.length > 3 || b.length > 3) c.push(lerp(a[3] ?? 1, b[3] ?? 1, t)); return c; };
  const SKIN = [216, 208, 195, 0];
  const lum = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  function hash2(ix, iy, seed, k = 0) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + k * 1013, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Periodic complex noise: a sum of plane waves with whole-number wave vectors, so every field wraps.
  function waves(seed, kmin, kmax, n) {
    const W = [];
    for (let i = 0; i < n; i++) {
      const a = hash2(i, 1, seed) * TAU, r = lerp(kmin, kmax, hash2(i, 2, seed));
      W.push([Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a)), hash2(i, 3, seed) * TAU, 0.6 + 0.8 * hash2(i, 4, seed)]);
    }
    const s = 1 / Math.sqrt(n);
    // On the 512 × 512 grid of a fabric tile the angle of every wave is a sum of a part that goes with the column and one that goes with the
    // row, so their cosines and sines are looked up and multiplied together. Anywhere else they are worked out.
    const G = 512; let T = null; const table = () => { T = new Float64Array(n * G * 4); W.forEach((w, k) => { for (let i = 0; i < G; i++) { const a = TAU * w[0] * i / G, b = TAU * w[1] * i / G + w[2], q = 4 * (i * n + k); T[q] = w[3] * Math.cos(a); T[q + 1] = w[3] * Math.sin(a); T[q + 2] = Math.cos(b); T[q + 3] = Math.sin(b); } }); };
    return (x, y) => { const i = x * G, j = y * G; let re = 0, im = 0;
      if (i >= 0 && j >= 0 && i < G && j < G && i === (i | 0) && j === (j | 0)) { if (!T) table(); for (let k = 0, p = 4 * i * n, q = 4 * j * n + 2; k < n; k++, p += 4, q += 4) { re += T[p] * T[q] - T[p + 1] * T[q + 1]; im += T[p] * T[q + 1] + T[p + 1] * T[q]; } return [re * s, im * s]; }
      for (const w of W) { const p = TAU * (w[0] * x + w[1] * y) + w[2]; re += w[3] * Math.cos(p); im += w[3] * Math.sin(p); } return [re * s, im * s]; };
  }

