// node dmidi-survey/test.mjs
// Runs the shared code of the page without a browser. The first part holds the
// questionnaires still: items, order, keys, scoring, texts and exports are
// compared with fingerprints, so a changed character is found.
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const page = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const code = page.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const load = code => {
const ctx = vm.createContext({ console, location: { hash: '' }, updateHeader() {} });
vm.runInContext(code + `;globalThis.X = { SURVEYS, OPTIONS, get state() { return state; }, use(a) { state.answers = a; state.profile.name = 'A|B'; state.createdAt = '2026-01-01T00:00:00.000Z'; state.updatedAt = null; },
  renderAbout, renderSurvey, renderResults, buildExportJSON, buildMarkdown, buildCSV, scoreSurvey, progressOf, overallProgress, isApplicable, applicableItems, exampleAnswers, readExport, optionsOf, validValue, keyValue, keyHint,
  markTone, subRange, band, fraction, sheetLayout, sheetHit, cleanPrefs, withAnswers, setAnswer, HTML, surveyById }`, ctx);
return ctx.X; };
const X = load(code), S = id => X.surveyById(id);
const sha = s => createHash('sha256').update(s).digest('hex');
let passed = 0, failed = 0;
function ok(name, cond, info) { if (cond) passed++; else { failed++; console.log('FAIL ' + name + (info === undefined ? '' : ': ' + info)); } }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = x => JSON.parse(JSON.stringify(x));
const PREFS = X.cleanPrefs(null);

// --- the questionnaires, their order and their scoring ----------------------
// Subscales that are means are reported on the range of one item. With that one
// change taken back, everything has to match the recorded fingerprints.
const FIX = `      var n = sc.mean ? 1 : sc.ids.length; // a mean lies on the range of one item
      var lo = s.valueMin * n;
      var hi = (s.valueMin + s.anchors.length - 1) * n;
`, SUM = `      var lo = s.valueMin * sc.ids.length;
      var hi = (s.valueMin + s.anchors.length - 1) * sc.ids.length;
`;
ok('the range of means is set in one place', code.split(FIX).length === 2);
const sumCode = code.replace(FIX, () => SUM), Y = load(sumCode);
const core = sumCode.slice(sumCode.indexOf('const STORAGE_KEY'), sumCode.indexOf('const SHORT_NAMES')).trimEnd();
ok('items, order, keys and scoring functions are unchanged', sha(core) === '802cb22314ba0f98027021fe37b9ffea1c08913a1fab82e2131212ebbf2b208c');
ok('fifteen measures', X.SURVEYS.length === 15);
ok('items per measure', same(X.SURVEYS.map(s => s.items.length), [20, 30, 18, 13, 5, 12, 24, 29, 10, 13, 69, 12, 60, 24, 10]), X.SURVEYS.map(s => s.items.length));

const strip = j => { j = copy(j); j.exportedAt = 'X'; return JSON.stringify(j); };
const md = t => t.replace(/- Generated: .*/, '- Generated: X');
const example = copy(X.exampleAnswers());
X.use({});
ok('empty JSON export', sha(strip(X.buildExportJSON())) === 'b553b3863dc3770c2dd5fe82a6791bb563bcb058900ac3da5e7477c01b33cecd');
ok('empty Markdown export', sha(md(X.buildMarkdown())) === '0932942b039b90dce8ac8d329012d224ef6887f3057af86973527af20342b480');
X.use(example); Y.use(copy(example));
{
  const a = X.buildExportJSON(), b = Y.buildExportJSON(), ranges = [], back = copy(a);
  let means = 0;
  (function walk(n, o) {
    if (!n || typeof n !== 'object') return;
    Object.keys(n).forEach(k => {
      if ((k === 'min' || k === 'max') && n[k] !== o[k]) { ranges.push(n[k]); n[k] = o[k]; if (k === 'min') means++; }
      else walk(n[k], o[k]);
    });
  })(back, copy(b));
  ok('only ranges differ between the exports', strip(back) === strip(b));
  ok('the twelve means are on the range of one item', means === 12 && ranges.every(v => v === 1 || v === 5 || v === 7), means + ': ' + ranges);
}
ok('full JSON export, scores included', sha(strip(Y.buildExportJSON())) === '031cbcc4481cf8f5e8f75e20aaf4f155f223ebfa7f6af5450718b1cc6d1a6431');
ok('full Markdown export, scores included', sha(md(Y.buildMarkdown())) === 'd7ff81fa61cd3d556adfc0e51de150b845af981b62bad2d2df2f8e4eb1b1876c');

// --- every text the pages show ----------------------------------------------
// The first eight digits of the SHA-256 of every piece of text, sorted.
const TEXTS = [
  '001ca70c002a3fc800a22d7301605e8e01cf46e801d804b501f30f2d02212aa9023d024d02a7e05302bb3d7302d3d771031e0eb0040d3dd1' +
  '041b363f05101afd05526f9f0556bfb7055a0b41061a8ae4065bcff40751ae6f07633d99078c58fe07c7519b082a7240085b2f510902ddfb' +
  '0917386209ad367c0a01ac3f0a763f4f0aa62dce0bf9f1a50c15107f0ce634f80dcb22b40de8a8710e570ca60e5a2c2d0e938cf70ea7a806' +
  '0ecca1b70ed7c5ce0ee707650f745ac50ff33bc21032069610521abd108ce05e1090413a1096884510c5820110e0cc7b10e6d01c114073b8' +
  '13407ab11366926d13af077f13edf43214324cd8143b270a14dd5a14150580de154c81e815d5d3b215dce557163ef3421662fa79166574fd' +
  '1694488616a82a2116f01fe7173a15121778c662177f444517cb5ba9186b7f1218d0fbea191078ab191586a41957c22519581e27195ffd46' +
  '19687ba819873a5a1a1f45fe1aae9e451b5919271c08cbde1c10af451c55c4911c6ac69f1c6b5fe31cda95f21ce7669a1d4995ed1d92c48a' +
  '1e12566b1e18d6ad1e3abf611e543e121ea442a11eb13a1c1f14ffb81fc440bc20093413205812a9211bb3de219c4a6c21c4ca8a22347a8a' +
  '22cff44822efd40a231a57c7233353b723f66363249dfb3a24c98f5124e3801d2508ff96250e0a98252bd94b2560277725b1041925f1943d' +
  '25f5cad826022538261b5c40264c3286267c23692695193a26b8254626ec1e0026eda3b427a213042855fb57285cbea528894a5628fdae8d' +
  '293a9f152a0dd1052ab91ad02b0b2f2c2c0701492c3e92002c6242322e4559982eb49e622eb752762ec4fef32ec790192ecfc7012eda5068' +
  '2ee63cae2f44826e2f973d352fa48b112faf7dd82fb981852fd12504301d35f130e274b83109b063319a52ae3233e28b323ca07232697bba' +
  '32a55ab532cb23d332e48995330994a2334359b933b3c4fb33feb9733416bca3343b57fb346826b5346c365734ddec6634ef6591351172c0' +
  '35135aaa352e15aa353da8913575c565363d039637bdccc937e28ce238278f773882e13338a806d338c943d638e5a46c3971b1b539fa9ec1' +
  '3a17feb83a3740923ae1cf6f3bb6e0253c00dec13c28be973c54028a3c75dcf73cbc87c73ccce1f43ccf0f223cdd002b3d90ee003df984a7' +
  '3e02db643e16e47b3e1e967e3e21fd6f3e3a1f663e542e863e6582983e83c3a03ec1d1e83f2d86653fdba35f3fffcbe4403c472d4065f213' +
  '41170dd541570a79425bdf89426090994270e0c742b0342e4324f1a64481a43444cb730c452c979b458208c345af2aff45b1cd0245d873d4' +
  '45ddf4c346891d45468b784446cf5b02475baaac47c0b0ec47ddb2a8481a0a13481a8462488e70354978d0ad49933ee74996098a4a3e5822' +
  '4a44dc154a604da34a8b5d724b2277774cf575314d1608914d559c444ddcdc314de2a04c4e069e764e0740854e3132104e5d9cc44e80f63a' +
  '4e9564ec4e9cea744eb9bf714ec9599f4f2dadf84fc82b264fe3a9ef506c77ed50fcd365513eb31c51fcc57e527cf42a52d5c8d15310d335' +
  '540dd3975466a16c54d20f3555cbe5fd560fd3ae561c0aa8567294505693371f56a7d46d56d12e0357c9f65e57e78ee5582d0a49587196d0' +
  '588ceed658a4cdd858c2c85b59392a1959b6739f59f4a3be5a2ed6da5a35ddb55ad3b91f5ae6ea105b4bad0a5bc524c35bcfd18d5c149cb5' +
  '5c2027455c3651ff5c42afc75c56ce0b5cb274175cbd8a7d5cf1a1425e485bc35e89da8e5f9e348f5fb8a5d25fc868e45feceb665ffded53' +
  '6007ae6d608b13fb60a33e6c6134b874616ed3846180669a61be998b61ea94e0624b60c5625a9ee962b6656962dff22962e89afa63121e9d' +
  '632b56d16332298b639951fc63dd8582640c1f6464a7e940654d97da65855cdf659a5cfe6602545a676bdbab67b0bb8267fda891682c8238' +
  '685383f96957065069764d9169dbcf326a699cf96ad1b3c36adc41776af840256b51d4316b86b2736bafbc246bc54f136c10bbf36c143bfd' +
  '6c2cd1e36c50b7316c53e47a6c7ef8106cb9aefb6ce012fd6dc865fc6dcb0b7e6dd1f58e6e39d3f76e3e9b376ea91c607079087a70c14d51' +
  '711a2aaf711ff67c716821c4716e610971b5dc0571c20a5072375cd272af0ed872bebe1072d05a70731b6cf87332108b73983a7673cd1ec5' +
  '73d6c9737459953e74672f9f748e6459749607b674d223d07568801776192a2b76f2d54d77bf280f77c1301078313a1b785f3ec7788c5db8' +
  '78edccb178eed20178feb6e67902699b79a08ac17a705da77b2d3fe07b3639ab7b47d9d37bbba2e47bd2136d7c6182e77c83eef97ce4816e' +
  '7ceaa3c97d81c1ac7da1e99a7dad17837e01931a7ecdc95e7fa4cf3180258755803295a380891b6280952e1c80a56678811786ad81224d6c' +
  '815e69cd818172c681f832d282c884cb82d274e782d4b40083582262837241fe83858435838f1284838faff583b18e5d84a5101884e03b70' +
  '8520ff7b85214fd18527a891855c97bb85a39ab3868717d1870678ab8721320487d452c2883caeb7885be05e887b42fb88a43cbd88a6837f' +
  '88c38f6788e754f1891d8492899f204289b1f4c389d9bb178a6cafb18a926ba48ae306348b32041e8b4a3a698b5a34ce8b8c3c7b8bd5ff40' +
  '8bee19518bf71c6a8c0370048c4b57e08c863a8f8d0c3da78d3338bd8d454a1a8ecaa2788efd7fbd8f0922518ff96c8b900b1a68903e2c93' +
  '90873b6391f3b87d920e413c9288e07292b3db7a92c62d3893a9eea793c91c8593ef4124941bae3994201cf89443fa71946527ee94d092a7' +
  '94e7e95894f6f85194fb3a42951f47349549974c956cd6a495a2956295da65fa95df1eac95fef96a96061e929617f433968076be96f206d1' +
  '96ff65ae978ed754979a389797c2f4ad9817050c983325f99882866799a1b84b9a3eeb799a42d40a9a6a4cd09ad13eea9ae82c3c9b45767d' +
  '9bc632829c48354d9c870aa69cc15a009cff1f1c9d0512249d2ac6fe9d846bed9dcd42839e2e24119e4d1d869e61778d9e784ddb9ea9bd21' +
  '9ecc92c89ecdc7469edee03f9f0859afa05f9a9ca0bc5ce9a0c3f75ea0d335ffa0fbeec4a10076afa11f1699a13a258ea18c461ea18f4739' +
  'a1aae26ca1d00a14a2662c42a2d838c1a31a5c35a3ce9cdaa4538cdca4977a0aa4aa60efa4b7481fa4cbd952a50aa8b9a52c119fa54e50af' +
  'a5700d6fa582a6bea5ba39cba5c1335da5e5571ea6190036a6807b39a6b7aa4fa6b85ad3a6d027d5a7009c05a7be761da82280f8a83b473a' +
  'a86b56daa893b8d7a8e2c47ea92bad91a96a4898a9c6f3e3a9dfacb6aa57740daa5be3f8aba3c32eabdb3412ac8b56ecad22d482ad48ff99' +
  'ad5c7b78add76191addced67ae1a05a4ae1aceaeaea93f22aeb52a7eaef874caaf0a1639af35b53daf40b598afd90474b022883db026413c' +
  'b0eca73eb1047fe9b2507ec8b322f5a7b32b50b0b344d80eb44c04feb4539b75b59cfb09b649ca04b66ea58bb72f36c4b73ecccfb7420c88' +
  'b762a6a0b7a1c1cdb881959cb8dd99e1b9a6ccc2b9ab5d54ba119055baa19b3abaece864bc04dc17bc4334f3bcf9b709bd344bf2bd66d117' +
  'bde43f84be1d95f5beac5109bedc3164bf68c527bfc6acfac090a3d3c0cfac29c187adf3c1ad7342c1f34939c20677d5c207d597c2356069' +
  'c2872578c2c02717c2c7a15fc37c115bc37dee7bc3ce23b3c4873ae4c4bef33fc4ebc6d4c520caaec56dbf25c58c11dbc5c99980c5fe442f' +
  'c601b2eac659ad06c7485ca7c75cb66ac76759f0c7b8916dc805a1ddc8277ffcc84698f9c8740d9cc88311c1c9747454c977dbe7c989aa42' +
  'c9936ebec99bf342c9b3c382cae13a71cb650fffcb9e15e9cc5dfe38ccc166cbcd9c3ddacdb4ee2ace4d2470ce8f5a3acf470957d0711560' +
  'd0a2eda1d0b34861d1350c0cd181a57bd1e9a4c8d1f47e5ad2480bf6d2649439d3f4d14ad45592edd470821ad4735e3ad4cd8c53d4d45d7d' +
  'd4e34083d4ea5739d56078f2d56143d3d60b8661d6665c94d67e0e48d6a3b136d6aa4206d707f7f8d740637fd778ae47d7855644d7aea0ca' +
  'd7d59660d80edd7fd8b5af54d987f569d9a2fca2d9a847a1d9acc3bfd9f14534d9f525e1d9ff6d5eda288642da2e5dc5da4ea2a5dbce3388' +
  'dc1107e2dc3eb394dc41b006dc41decbdc465512dc934fe3dca01eb5dca5fa43e05ed35de0a55cf8e10b0fbce15faca1e1c2b220e1e590fc' +
  'e21cf5d5e26f42dbe2ce239fe3341014e338c464e3570deae3b7e7a0e3bc3288e3c00567e3cec18de3d304bbe4087479e474d920e546c317' +
  'e5cd16c5e61d37e5e629fa65e69c80ede7565660e7f2f013e7f4ade2e7f6c011e7fe74d2e82863ade911503de9762ed1ea15d43cea1ae0ce' +
  'eacd3516eae41e8aeb3a9615eb624dbeeb7f4ad8ec2642d8ec5a3e0dec7f26c8ecaf6aebed230898edd9e6e7ee2bb5b4ee7e1597eea1ad5f' +
  'eeda1350eede7125eef6b67bef2ba05aef2d127defc2f0f6f017e316f024f5acf0e0ab40f139f6b3f13f1d11f17c3326f1b7505af1b7acfa' +
  'f1c2c84af1ec66cff1fa4185f20b1ae3f2598692f26a050bf2d9a561f352c704f3586438f395c317f39dda09f42e0a3cf50ec872f5769776' +
  'f5ca38f7f6909b0af6ce63f1f7755544f793de20f80e2560f86ccc61f8a37cebf8a8d5ebf90f4a29f93cda43f9434a2ef94af9fbf9ede26f' +
  'f9f99b9ffb7fc591fb8e7a1afbde1714fbf2753ffc86e1f4fcd20c64fce40201fd1ce543fdec4788fdf6abbdff25653eff30b91dff3710eb' +
  'ff5a1ae0ff856fa3ffa2156efffd3581',
][0].match(/.{8}/g);
const nodes = h => h.replace(/<[^>]*>/g, '\n').split('\n').map(x => x.trim()).filter(Boolean);
const seen = new Set();
for (const a of [{}, example]) {
  X.use(a);
  const html = [X.renderAbout(), ...X.SURVEYS.map(s => X.renderSurvey(s)), X.renderResults({ prefs: PREFS, old: null, example: false })];
  html.forEach(h => nodes(h).forEach(t => seen.add(sha(t).slice(0, 8))));
}
const gone = TEXTS.filter(t => !seen.has(t));
ok(TEXTS.length + ' texts are on the pages word for word', TEXTS.length > 800 && gone.length === 0, gone.length + ' missing');

// --- scores worked out by hand ----------------------------------------------
const all = (id, v) => ({ [id]: Object.fromEntries(S(id).items.map(it => [it.id, typeof v === 'function' ? v(it) : v])) });
X.use(all('gdms', 4));
ok('GDMS total', X.scoreSurvey(S('gdms')).total.value === 80);
ok('GDMS subscales are means', X.scoreSurvey(S('gdms')).subscales.every(q => q.value === 4));
X.use(all('nfc', 1)); ok('NFC: nine forward 1, nine reversed 5', X.scoreSurvey(S('nfc')).total.value === 54);
X.use(all('regret', 7)); ok('Regret: four 7, one reversed 1', X.scoreSurvey(S('regret')).total.value === 29);
X.use(all('rsm', 0)); ok('RSM: two reversed items give 5 each', X.scoreSurvey(S('rsm')).total.value === 10);
X.use(all('bisbas', 4)); ok('BIS/BAS: 18 x 4 + 2 x 1, four unscored', X.scoreSurvey(S('bisbas')).total.value === 74);
X.use(all('rotter', it => it.keyE || 'a')); ok('Rotter: 23 external', X.scoreSurvey(S('rotter')).total.value === 23);
X.use(all('mcsd', it => it.key)); ok('Marlowe-Crowne: 10', X.scoreSurvey(S('mcsd')).total.value === 10);
X.use(all('ipip300', 5)); ok('IPIP-300: 28 x 5 + 32 x 1', X.scoreSurvey(S('ipip300')).total.value === 172);
X.use(all('doi', it => it.gate ? false : false));
ok('DOI: no gate passed leaves six outcomes', X.progressOf(S('doi')).total === S('doi').items.filter(i => !i.gateId).length);
ok('DOI: nothing happened gives 0', Math.abs(X.scoreSurvey(S('doi')).total.value) === 0);
const doi31 = all('doi', it => it.id === 'doi31'); X.use(doi31);
ok('DOI: bankruptcy among six weighs 0.922 / 6', X.scoreSurvey(S('doi')).total.value === -0.154, X.scoreSurvey(S('doi')).total.value);

// --- charts -----------------------------------------------------------------
X.use(example);
for (const s of X.SURVEYS) {
  const sc = X.scoreSurvey(s);
  ok(s.id + ' is complete in the example', !!sc);
  (sc.subscales || []).forEach(q => { const r = X.subRange(s, q); ok(s.id + ' ' + q.name + ' lies in its range', q.value >= r.min && q.value <= r.max, q.value); });
}
ok('a mean is shown on the range of one item', same(X.subRange(S('dospert'), { mean: true, min: 6, max: 42 }), { min: 1, max: 7 }));
ok('a sum on the range of the sum', same(X.subRange(S('cfc'), { mean: false, min: 5, max: 25 }), { min: 5, max: 25 }));
const res = X.renderResults({ prefs: PREFS, old: null, example: true });
for (const s of X.SURVEYS.filter(s => /likert|choice|bool/.test(s.type))) {
  const h = X.HTML.spread(s);
  ok(s.id + ': one dot per question', (h.match(/data-go=/g) || []).length === s.items.length);
}
ok('the example says that it is one', res.includes('made-up answers of nobody'));
const changed = copy(example); S('regret').items.forEach(it => { changed.regret[it.id] = 7; });
ok('comparison shows the other total', X.renderResults({ prefs: PREFS, old: changed, oldName: 'x', example: false }).includes('opened file 29'));
ok('comparing leaves the answers alone', same(X.state.answers, example));
try { X.withAnswers({}, () => { throw new Error('x'); }); } catch (e) { /* wanted */ }
ok('own answers come back after an error', X.state.answers === example);
const order = X.renderResults({ prefs: { ...PREFS, order: 'position' }, old: null }).match(/data-jump="(\w+)"/g);
ok('ordering keeps all fifteen', new Set(order).size === 15);

// --- answering --------------------------------------------------------------
for (const s of X.SURVEYS) for (const it of s.items) {
  const o = X.optionsOf(s, it);
  const got = new Set('0123456789abcdefhnsty'.split('').map(k => X.keyValue(s, it, k)).filter(v => v !== null));
  ok(s.id + '/' + it.id + ' every answer has a key and no key gives another', o.every(v => got.has(v)) && [...got].every(v => o.includes(v)));
  const ids = (X.withAnswers(it.gateId ? { [s.id]: { [it.gateId]: true } } : {}, () => X.renderSurvey(s)).match(new RegExp('name="' + s.id + ':' + it.id + '"', 'g')) || []).length;
  ok(s.id + '/' + it.id + ' all answers are offered', ids === o.length, ids + ' of ' + o.length);
  o.forEach(v => { for (const m of ['answer', 'scored']) { const t = X.markTone(s, it, v, m); ok('tone', t === null || (t >= 0 && t <= 1)); } });
}
ok('RSM starts at 0', X.keyValue(S('rsm'), S('rsm').items[0], '0') === 0 && X.keyValue(S('gdms'), S('gdms').items[0], '0') === null);
ok('scored colour turns a reversed item', X.markTone(S('nfc'), S('nfc').items.find(i => i.id === 'n3'), 1, 'scored') === 1);
ok('scored colour of an unscored item', X.markTone(S('bisbas'), S('bisbas').items.find(i => i.scored === false), 1, 'scored') === null);

// --- the sheet --------------------------------------------------------------
for (const [w, h] of [[940, 480], [700, 330], [320, 460], [1400, 760]]) {
  const L = X.sheetLayout(w, h), n = X.SURVEYS.reduce((a, s) => a + s.items.length, 0);
  ok(w + 'x' + h + ' every question once', L.rows.length === n && new Set(L.rows.map(r => r.s.id + r.it.id)).size === n);
  ok(w + 'x' + h + ' inside the paper', L.rows.every(r => r.x >= 0 && r.x + r.w <= w + 0.01 && r.y >= 0 && r.y + r.h <= h + 0.01), L.cols + ' columns');
  ok(w + 'x' + h + ' ovals inside their row', L.rows.every(r => r.x0 + r.opts.length * r.pitch <= r.w + 0.01));
  ok(w + 'x' + h + ' a click finds its row', L.rows.every(r => X.sheetHit(L, r.x + r.w / 2, r.y + r.h / 2) === r));
}

// --- files ------------------------------------------------------------------
X.use(example);
const file = JSON.stringify(X.buildExportJSON()), back = X.readExport(file);
ok('an export opens again with every answer', same(back.answers, example) && back.ignored === 0 && back.name === 'A|B', back.error);
ok('not JSON', !!X.readExport('hello').error);
ok('another JSON', !!X.readExport('{"a":1}').error);
const bad = JSON.parse(file);
bad.surveys[0].answers.g1.value = 9; bad.surveys[0].answers.g2.value = '<img onerror=x>'; bad.surveys[0].answers.zz = { value: 1 }; bad.surveys.push({ id: '__proto__', answers: { a: { value: 1 } } });
const b2 = X.readExport(JSON.stringify(bad));
ok('answers that do not fit are left out', b2.ignored === 3 && b2.answers.gdms.g1 === undefined && b2.count === back.count - 2, b2.ignored);
const csv = X.buildCSV().trimEnd().split('\r\n');
ok('CSV has a line per question', csv.length === 350, csv.length);
X.state.profile.name = 'secret name';
ok('CSV leaves the name out', !X.buildCSV().includes('secret name'));
ok('a name is shown as text', X.renderAbout.call(null).includes('secret name') && (X.state.profile.name = '"><b>', !X.renderAbout().includes('"><b>')));

// --- options and paper ------------------------------------------------------
ok('options: nonsense falls back', same(X.cleanPrefs({ look: 'x', size: 7, extra: 1 }), PREFS));
ok('options: a good value stays', X.cleanPrefs({ mode: 'one' }).mode === 'one');
const forms = X.SURVEYS.map(s => X.HTML.blankForm(s)).join('');
ok('blank forms hold every question', (forms.match(/class="pitem/g) || []).length === 349);
ok('blank forms do not tell which items are reversed', !/reverse|unscored/.test(forms.replace(/scoringNote/g, '')));
ok('answer list holds what applies', (X.HTML.answerList().match(/<tr>/g) || []).length === X.overallProgress().total);

// --- privacy ----------------------------------------------------------------
const body = page.slice(page.indexOf('<body>'));
ok('the page sends nothing anywhere', !/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|<iframe|<form|import\s*\(|@import|new Image|\.src\s*=/.test(body));
ok('nothing is loaded from elsewhere', !/<(script|link|img)[^>]+(src|href)=/.test(body));

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
