import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const shared = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/)[1];
const {series, presets, valid, symbols} = new Function(shared + '\nreturn {series,presets,valid,symbols}')();
const bytes = Buffer.from(html.match(/id="engine">([^<]+)<\/script>/)[1], 'base64');
const module = new WebAssembly.Module(bytes);
const config = {mode:0, beta:.65, lambda:.02, context:5, window:4, same:0};
function model(options={}, text=presets[0]) {
    const wasm = new WebAssembly.Instance(module).exports;
    return series(wasm, text, {...config,...options});
}

test('standalone binary, no imports or local source paths', () => {
    assert.deepEqual(WebAssembly.Module.imports(module), []);
    for (const prefix of ['/Users/', '/home/', '/private/']) assert.ok(!bytes.includes(prefix));
});
test('input limits count Unicode scalar values', () => {
    assert.equal(valid('🪶'),false);
    assert.ok(valid('🪶'.repeat(4096)));
    assert.equal(valid('A'.repeat(4097)),false);
    assert.equal(valid(String.fromCodePoint(...Array.from({length:129},(_,i)=>i+65))),false);
    assert.equal(symbols('A \n🪶'),'A·↵🪶');
});
test('the first observation primes the key, the next one scores before writing', () => {
    const s = model({},'ABBA');
    assert.equal(s.seek(0).best,undefined);
    assert.deepEqual([...s.seek(1).probs],[.5,.5]);
    assert.ok(s.values(1,512).every(v=>v===0));
    const r = s.seek(2);
    assert.equal(r.hits,0);
    assert.equal(r.loss,Math.log(2));
    assert.deepEqual(s.values(1,512),s.values(2,512));
    assert.equal(model({same:1},'ABBA').seek(2).best,'B');
});
test('greedy generation learns a repeated motif and leaves the original state intact',()=>{
    const s = model();
    const first = s.seek(42);
    assert.equal(first.best,'D');
    const before = s.values(1,512).slice();
    assert.equal(s.generate(24),'DABRA ABRACADABRA ABRACA');
    assert.deepEqual(s.values(1,512),before);
    assert.equal(s.seek(43).hits,first.hits+1);
});
test('all rules replay deterministically and train only on the prefix', () => {
    for(let mode=0;mode<6;mode++) {
        const s=model({mode});
        const r=s.seek(37);
        const state=s.values(1,512).slice();
        assert.ok(Math.abs(r.probs.reduce((a,b)=>a+b)-1)<1e-12);
        const other=model({mode},presets[0].slice(0,37)+'DAAAA');
        assert.deepEqual(other.seek(37).probs,r.probs);
        s.seek(144);
        s.seek(3);
        assert.equal(s.seek(37).loss,r.loss);
        assert.deepEqual(s.values(1,512),state);
    }
});
test('a one-pair window reduces to the matching scalar rule', () => {
    for(const mode of [0,3]) {
        const a=model({mode}), b=model({mode:mode+2,window:1});
        assert.deepEqual(a.seek(80).probs,b.seek(80).probs);
    }
});
test('log loss remains accurate beyond probability underflow', () => {
    const s=model({mode:3,context:1,lambda:0,beta:1},'A'.repeat(1000)+'B');
    const r=s.seek(1000);
    assert.equal(r.probs[1],0);
    const total = s.seek(1001).loss*1000;
    assert.ok(Number.isFinite(total) && total>1000);
});
test('all six rules remain finite with long windows and large gains',()=>{
    for(let mode=0;mode<6;mode++) {
        const s=model({mode,window:8,beta:1.5,lambda:.2},presets[3].repeat(8));
        assert.ok(Number.isFinite(s.seek(s.tokens.length).loss));
        assert.ok(s.values(1,512).every(Number.isFinite));
    }
});
