// node webrtc-explained/test.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import vm from 'node:vm';
const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');
const code = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const ctx = vm.createContext({}); vm.runInContext(code, ctx);
const S = ctx.__webrtcShared;
let n = 0, bad = 0; const ck = (name, ok, x = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, x); } };
const at = (ip, port) => ({ ip, port });

{ // one router, as RFC 4787 describes the kinds
  const me = at('10.0.0.7', 5000), x = at('192.0.2.1', 1), x2 = at('192.0.2.1', 2), y = at('192.0.2.9', 1);
  const table = { open: [1, 1, 1], house: [1, 1, 0], door: [1, 0, 0], strict: [1, 0, 0] };
  for (const k in table) {
    const r = new S.Router('198.51.100.9', k), p = r.out(me, x, 0);
    ck(k + ' shows the public address', p.ip === '198.51.100.9');
    ck(k + ' filter', [x, x2, y].map(s => r.in(p.port, s, 1).to ? 1 : 0).join() === table[k].join());
    ck(k + ' mapping', (r.out(me, y, 1).port === p.port) === (k !== 'strict'));
    ck(k + ' passes to the private address', S.same(r.in(p.port, x, 1).to, me));
    ck(k + ' unknown door', r.in(9, x, 1).why === 'no such door');
  }
  const r = new S.Router('198.51.100.9', 'door', 5), p = r.out(me, x, 0);
  ck('a door is remembered', !!r.in(p.port, x, 4.9).to); ck('and forgotten', !r.in(p.port, x, 5.1).to);
  r.out(me, x, 4); ck('sending keeps it open', !!r.in(p.port, x, 8.9).to);
}
const go = o => { const c = new S.Crossing(o); for (let i = 0; i < 4000 && c.result === 'trying'; i++) c.run(0.02); return c; };
const kinds = Object.keys(S.KINDS);
// two strict routers, or a strict one and one that checks the port, cannot be crossed; all other pairs can
for (const a of kinds) for (const b of kinds) {
  const hopeless = a === 'strict' && /door|strict/.test(b) || b === 'strict' && /door|strict/.test(a);
  for (const gap of [-3, -0.4, 0, 0.7, 3]) ck(`${a} and ${b}, gap ${gap}`, go({ a, b, gap }).result === (hopeless ? 'failed' : 'through'));
}
for (const b of kinds) ck('only Alice knocks: ' + b, go({ a: 'door', b, both: false }).result === (b === 'open' ? 'through' : 'failed'));
{ // the first letter is turned away and still opens the way
  const c = go({ gap: 2 }); ck('late partner: first knocks turned away at Bob', c.turned[1] >= 1 && c.turned[0] === 0, c.turned.join());
  ck('the pair is the address STUN saw', S.same(c.pair[0], c.seen[1]) && S.same(c.pair[1], c.seen[0]));
  const d = go({ a: 'strict', b: 'house' }); ck('strict and house: Bob learns a new address', !S.same(d.pair[1], d.seen[0]));
  ck('short memory between knocks fails', go({ memory: 0.5, every: 2, latency: 1.2, gap: 0.8 }).result === 'failed');
  ck('some loss is survived', [1, 2, 3, 4, 5].every(seed => go({ loss: 0.3, seed, tries: 14 }).result === 'through'));
  ck('total loss is not', go({ loss: 1 }).result === 'failed');
  ck('same seed, same run', JSON.stringify(go({ loss: 0.4, seed: 7 }).log) === JSON.stringify(go({ loss: 0.4, seed: 7 }).log));
  const one = new S.Crossing({ gap: 1 }), many = new S.Crossing({ gap: 1 }); one.run(6); for (let i = 0; i < 600; i++) many.run(0.01);
  ck('the length of a step does not matter', one.log.map(l => l.text).join() === many.log.map(l => l.text).join());
}
{ // section 1: a stranger is turned away, an answer is let in
  const w = new S.World(); w.post(0, at('198.51.100.9', 52001), 'call'); w.run(2); ck('a stranger is turned away', w.turned[1] === 1);
  w.ask(0); w.run(1.3); ck('the server sees the public address', w.mail.some(m => m.from === 's' && m.seen.ip === '203.0.113.5')); w.run(2);
  ck('its answer is let in', w.seen[0] && w.seen[0].ip === '203.0.113.5' && w.turned[0] === 0);
}
{ // the real state and the picture
  const pc = (o) => Object.assign({ connectionState: 'new', iceConnectionState: 'new', localDescription: null, remoteDescription: null }, o);
  ck('no connection', S.pictureOf(null).link === 0); ck('new', S.pictureOf(pc()).gate === 'shut');
  ck('offer written', S.pictureOf(pc({ localDescription: {} })).gate === 'waiting');
  ck('checking', S.pictureOf(pc({ localDescription: {}, remoteDescription: {}, iceConnectionState: 'checking', connectionState: 'connecting' })).gate === 'trying');
  ck('path found, keys not yet exchanged', S.pictureOf(pc({ iceConnectionState: 'connected', connectionState: 'connecting' })).link === 0.45);
  ck('connected', S.pictureOf(pc({ iceConnectionState: 'connected', connectionState: 'connected' })).link === 1);
  for (const s of ['failed', 'closed']) ck(s, S.pictureOf(pc({ iceConnectionState: s, connectionState: s })).link === 0 && S.pictureOf(pc({ connectionState: s })).gate === 'shut');
}
{ const r = new S.Rates(3); ck('first reading gives no rate', r.add(0, 100, 50, null) === null);
  const q = r.add(2, 2100, 1050, 0.01); ck('rates', q.out === 1000 && q.in === 500 && q.rtt === 0.01);
  for (let t = 3; t < 9; t++) r.add(t, 2100 + t, 1050, 0.01); ck('keeps the last rows', r.rows.length === 3); ck('a counter that fell starts again', r.add(9, 5, 5, 0) === null);
  ck('beads', S.beads(0) === 0 && S.beads(1e3) > 1 && S.beads(1e9) === 9 && S.beads(2e5) > S.beads(2e4)); }
ck('story', S.STORY.length === 7 && S.STORY.every(s => s.text && s.len > 5));
// the words of the explainer are part of the subject
for (const w of ['A web page can call out to a server, but nothing can call a web page.', 'This is often called hole punching.', 'None. If both networks are of the strict kind, the two browsers here cannot connect.', 'cut into 16 KB pieces', 'stun:stun.l.google.com:19302']) ck('text: ' + w.slice(0, 30), html.includes(w));
ck('one STUN address and no other server', (html.match(/(stun|stuns|turn|turns|wss?):[a-z0-9.-]+\.[a-z]/g) || []).length === 1);
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'all ' + n + ' checks passed'); process.exit(bad ? 1 : 0);
