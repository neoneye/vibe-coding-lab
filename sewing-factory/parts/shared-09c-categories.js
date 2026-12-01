  // -------- categories: what kind of garment each one is, and what it is made of. Both are only names, so the page can list them
  // without drafting or drawing anything.
  // A garment belongs to one product group or to several (a suit of two pieces, say).
  SF.PRODUCTS = [
    ['Swimsuits', 'swimsuit racersuit rashsuit metalsuit pinkgloss holosuit oilracer pythongold zipgold zipsilver snakesuit neonholo catswim cherrysuit colorbands hourglass sequinchains plaidromper lasersuit cutoutsuit meshinset crosslace bluewrap tricolor blackshoulder crosshalter vestswim'],
    ['Monokinis', 'chainsuit goldlace olivering blackcutouts leopardblock ringduo nightsnake goldkeyhole redmonokini'],
    ['Bikinis', 'bikini stripebikini bluebikini whitebottom neckset heartset'],
    ['Bodysuits', 'zipbody halterbody zipkeyhole meshzip openback sequinbody redfoilbody bronzebody sheervbody lacehalter'],
    ['Rompers and unitards', 'flowerromper pinkromper sportromper plaidromper redunitard yokeunitard'],
    ['Catsuits and jumpsuits', 'catsuitred catsuitbeige goldsuit ladderjersey ladderwet sequinsuit tailoredsuit crewnavy prisonorange overalls hazmat'],
    ['Lingerie and corsets', 'wingcorset lacehalter lacebralette heartset meshbrief redfoilbody sequinbody fishnets lacestockings'],
    ['Tops', 'croptop tubetop vesttop holotop seamtee meshtee meshtop greytee cardigan wraptee crosstop cablehalter gatherhalter bandhalter ladderhalter brownhalter lacebralette wingcorset'],
    ['Shirts', 'shirt satinshirt snapshirt goldleopard patrol'],
    ['Dresses', 'dress bluedress golddress goldslip pinkslip glossdress sidedress longdress bardotdress tierdress sheerhalter halterdress crossdress plungedress drapehalter keyholemini cutdress skaterred pinkvinyl sequindress chaindress harlequindress knitdress thedress stripedress uniformbelt uniformcoat'],
    ['Skirts', 'tennisskirt dotskirt leatherskirt pinkskirt silverskirt holoskirt chainskirt tutu'],
    ['Shorts', 'shorts jeanshorts denimhearts hotshorts bikeshorts blueshorts rainbowshorts metalshorts goldshorts holoshorts leathershorts creamshorts suedeshorts zipshorts knitshorts meshbrief'],
    ['Trousers', 'jeans cargopants flarepants widesweats harempants leatherpants riderpants crocsuit crewgrey patrol convictstripe tickstripesuit'],
    ['Leggings', 'leggings scrunchleggings shinyleggings silverleggings hololeggings meshleggings zebraleggings snakeleggings'],
    ['Tights and stockings', 'fishnets lacestockings'],
    ['Jackets', 'leatherjacket bikerjacket riderjacket zipjacket snakejacket crocjacket crocsuit pufferjacket bomber vesttop crewgrey convictstripe tickstripesuit'],
    ['Coats', 'puffercoat coatvinyl coatbutton coatdouble raincoat uniformcoat'],
    ['Uniforms and workwear', 'patrol uniformbelt uniformcoat crewnavy crewgrey prisonorange convictstripe tickstripesuit stripedress hazmat'],
    ['Two-piece sets', 'neckset heartset crocsuit crewgrey patrol convictstripe tickstripesuit'],
  ].map(([name, ids]) => ({ name, ids: ids.split(' ') }));
  // A texture group is some cloths, some prints, or both. A garment is in it if any of its pieces is cut from one of them.
  const TEX = (name, cloths, prints) => ({ name, cloths: cloths ? cloths.split(' ') : [], prints: prints ? prints.split(' ') : [] });
  SF.TEXTURES = [
    TEX('Denim', 'denim stretchdenim'),
    TEX('Cotton, twill and linen', 'chino poplin oxford linen flannel'),
    TEX('Jersey', 'jersey thedress'),
    TEX('Chunky and ribbed knits', 'ribknit finerib stockinette cable crochet'),
    TEX('Crepe', 'crepe'),
    TEX('Satin and silk', 'satin silksatin satinlycra lame shinyribbon'),
    TEX('Leather and suede', 'leather croc snakeskin suede nappa'),
    TEX('Faux leather and matt coating', 'pu mattcoat'),
    TEX('Vinyl and wet look', 'vinyl holo'),
    TEX('Glossy stretch', 'gloss pearl satinlycra'),
    TEX('Swim tricot', 'tricot crinkle'),
    TEX('Foil and metallic', 'foil dotfoil smoothfoil metallycra crackfoil champfoil rainbowfoil duofoil snakefoil holofoil lame holodot'),
    TEX('Iridescent and holographic', 'holo holofoil hololycra holosnake holopvc holomesh filmlycra rainbowfoil pearl holodot', 'holodots'),
    TEX('Sequins', 'sequin sequinrows', 'goldscroll goldscroll2'),
    TEX('Metal mesh and chain', 'chainmail ringmesh'),
    TEX('Clear plastic', 'clearpvc holopvc'),
    TEX('Mesh, net and tulle', 'net tulle holomesh softtulle shimmervoile chiffon', 'mesh diamondnet meshswirl sheerv fishnet1 fishnet2 fishnet3 fishnet4 fishnet5'),
    TEX('Lace', '', 'lace floralnet guipure ladderlace picot edgelace heartlace'),
    TEX('Openwork', '', 'eyelet lasercut ladder tiers'),
    TEX('Quilted and coated', 'quilt coated'),
    TEX('Snake and crocodile', 'croc snakeskin holosnake snakefoil', 'pinksnake python foilsnake nightscales'),
    TEX('Leopard and zebra', '', 'leopard pinkleopard zebra zebragrey'),
    TEX('Flowers and fruit', '', 'floral embroidery mintfront mintback mintdense mintspray floralnet guipure cherries darkcherries lasercut'),
    TEX('Stripes and checks', '', 'stripes bandstripe tickstripe pastel gingham greycheck windowplaid crochetstripe hourglass slantbands yokeblock'),
    TEX('Dots and diamonds', '', 'dots harlequin holodots'),
    TEX('Tie-dye, paisley and heather', '', 'rainbow boho melange heather oilbloom camo'),
    TEX('Pictures', '', 'vestsuit yincats yincats2 dragon'),
  ];
  // The cloths and prints of every garment that has pieces of more than its own one: a list of cloth/print, as drafted at the usual
  // fit. A test holds it up against the garments themselves.
  const FABRICS = {
    knitshorts: 'crochet/crochetstripe ribknit/melange', suedeshorts: 'suede/solid satin/solid', meshbrief: 'tricot/solid tulle/solid', fishnets: 'net/fishnet2 net/solid',
    lacestockings: 'net/floralnet net/lace', meshleggings: 'tricot/solid tricot/mesh', flarepants: 'jersey/boho jersey/solid', satinshirt: 'silksatin/mintfront silksatin/mintback tulle/mintspray silksatin/mintdense',
    lasersuit: 'tricot/lasercut tricot/solid', catswim: 'tricot/yincats tricot/yincats2 tricot/solid', goldsuit: 'gloss/solid foil/solid', tutu: 'jersey/solid tricot/solid softtulle/solid',
    wingcorset: 'rainbowfoil/solid tricot/solid', halterdress: 'linen/solid linen/eyelet', racersuit: 'gloss/solid metallycra/solid tricot/solid', metalsuit: 'pearl/solid gloss/zebragrey foil/solid satinlycra/goldscroll satinlycra/goldscroll2', heartset: 'finerib/solid tricot/edgelace',
    chainsuit: 'tricot/solid chainmail/solid', goldlace: 'foil/solid tricot/solid', leopardblock: 'tricot/leopard tricot/solid', colorbands: 'gloss/slantbands gloss/solid',
    hourglass: 'tricot/hourglass tricot/solid', sequinchains: 'sequin/solid chainmail/solid', neonholo: 'holofoil/solid tricot/solid', cherrysuit: 'tricot/cherries tricot/solid',
    meshzip: 'dotfoil/solid net/fishnet4 tricot/solid', pythongold: 'tricot/python foil/solid', zipgold: 'smoothfoil/solid tricot/solid', zipsilver: 'champfoil/solid tricot/solid',
    crosslace: 'tricot/solid foil/solid', meshinset: 'tricot/solid net/fishnet3', sequinbody: 'sequin/solid net/fishnet4 tricot/solid', lacehalter: 'net/heartlace tricot/solid',
    redfoilbody: 'foil/meshswirl net/fishnet4 foil/solid tricot/solid', cablehalter: 'cable/solid crinkle/solid', lacebralette: 'jersey/melange net/guipure satin/solid net/picot', ladderhalter: 'tricot/solid tricot/mesh',
    sheervbody: 'jersey/solid net/fishnet5 shinyribbon/solid', flowerromper: 'sequinrows/embroidery satinlycra/solid', yokeunitard: 'tricot/solid tricot/yokeblock', vestswim: 'tricot/vestsuit tricot/solid',
    meshtee: 'holomesh/solid jersey/solid tricot/solid', denimhearts: 'stretchdenim/solid jersey/solid', meshtop: 'tulle/solid tricot/solid', raincoat: 'clearpvc/solid pu/solid',
    crewgrey: 'chino/solid jersey/solid', uniformbelt: 'chino/solid pu/solid', crocsuit: 'nappa/solid croc/solid', redmonokini: 'foil/solid chainmail/solid',
    bardotdress: 'crepe/darkcherries chiffon/darkcherries net/floralnet', tierdress: 'poplin/greycheck poplin/ladderlace', cardigan: 'finerib/solid ribknit/solid',
    zipjacket: 'nappa/solid ringmesh/solid',
    thedress: 'thedress/tiers thedress/lace',
  };
  SF.fabricsOf = id => (FABRICS[id] || `${SF.GARMENTS[id].cloth}/${SF.GARMENTS[id].print}`).split(' ').map(s => s.split('/'));
  SF.texturesOf = id => { const F = SF.fabricsOf(id); return SF.TEXTURES.filter(t => F.some(([c, p]) => t.cloths.includes(c) || t.prints.includes(p))); };
  SF.categories = () => { const ids = Object.keys(SF.GARMENTS), by = new Map(SF.TEXTURES.map(t => [t, []])); for (const id of ids) for (const t of SF.texturesOf(id)) by.get(t).push(id);
    return [{ name: 'Products', groups: SF.PRODUCTS }, { name: 'Textures', groups: SF.TEXTURES.map(t => ({ name: t.name, ids: by.get(t) })).filter(g => g.ids.length) }]; };

