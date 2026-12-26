import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const [, source] = html.match(/<script id="shared-code">([\s\S]*?)<\/script>/);
const { Keyboard, isModifier, nameOf, layouts, makeLegends } =
  new Function(source + '\nreturn { Keyboard, isModifier, nameOf, layouts, makeLegends };')();

test('all PC and Mac diagrams cover every writing key exactly once', () => {
  for (const [id, layout] of Object.entries(layouts)) {
    for (const layer of [...layout.pc, ...(layout.mac ?? [])]) assert.equal(layer.length, 48, id);
    for (const mac of [false, true]) {
      const keys = makeLegends(id, mac);
      assert.equal(keys.size, id === 'us' ? 47 : 48, id);
      assert.equal(keys.has('IntlBackslash'), id !== 'us');
      assert.ok(keys.has('Backslash'));
      for (const { label } of keys.values()) assert.match(label, /^\S{1,2}$/u);
    }
  }
});

test('Danish and Norwegian differ beside L, and PC and Mac have distinct symbols', () => {
  const dk = makeLegends('dk', true);
  const pc = makeLegends('dk', false);
  const no = makeLegends('no', true);
  const row = legends => ['BracketLeft', 'Semicolon', 'Quote'].map(code => legends.get(code).name);
  assert.deepEqual(row(dk), ['Å', 'Æ', 'Ø']);
  assert.deepEqual(row(no), ['Å', 'Ø', 'Æ']);
  assert.equal(dk.get('Backquote').name, '$');
  assert.equal(pc.get('Backquote').name, '½');
  assert.equal(dk.get('IntlBackslash').label, '><');
  assert.equal(nameOf({code:'AltRight'}, false, pc), 'AltGr');
  assert.equal(nameOf({code:'AltRight'}, true, dk), 'Option');
});

test('layout changes only the display, preserving browser events', () => {
  const kb = new Keyboard(false);
  kb.record({ type: 'keydown', key: 'q', code: 'KeyQ' });
  kb.record({ type: 'keydown', key: 'y', code: 'KeyY' });
  const names = id => kb.visible.map(e => nameOf(e, false, makeLegends(id, false)));
  assert.deepEqual(names('fr'), ['A', 'Y']);
  assert.deepEqual(names('de'), ['Q', 'Z']);
  assert.deepEqual(names('us'), ['Q', 'Y']);
  assert.deepEqual(kb.history.map(e => [e.key, e.code]), [['y', 'KeyY'], ['q', 'KeyQ']]);
});

const down = (code, key, props) => ({ type: 'keydown', code, key, ...props });
const up = e => ({ ...e, type: 'keyup' });
const shift = down('ShiftLeft', 'Shift', { location: 1, shiftKey: true });
const option = down('AltLeft', 'Alt', { location: 1, altKey: true, shiftKey: true });
const a = down('KeyA', 'Å', { keyCode: 65, which: 65, location: 0, altKey: true, shiftKey: true });

test('Shift + Option + A separates the physical keys from the modified character', () => {
  const kb = new Keyboard(true);
  for (const e of [shift, option, a]) kb.record(e);
  assert.deepEqual(kb.visible.map(e => nameOf(e, true)), ['Shift', 'Option', 'A']);
  assert.deepEqual(kb.visible.map(isModifier), [true, true, false]);
  assert.equal(kb.visible[2].key, 'Å');
  assert.equal(kb.visible[2].keyCode, 65);
  kb.record(up(shift));
  assert.deepEqual([...kb.held.keys()], ['AltLeft', 'KeyA']);
  kb.record(up(option));
  kb.record(up(down('KeyA', 'a')));
  assert.equal(kb.held.size, 0);
  assert.deepEqual(kb.visible.map(e => e.code), ['ShiftLeft', 'AltLeft', 'KeyA']);
  assert.equal(kb.history[0].type, 'keyup');
  assert.equal(kb.history.length, 6);
});

test('both shifts stay independent and the next press starts a new combination', () => {
  const kb = new Keyboard(false);
  const right = down('ShiftRight', 'Shift', { location: 2 });
  kb.record(shift);
  kb.record(right);
  kb.record(up(shift));
  assert.equal(kb.visible[0].location, 2);
  kb.record(up(right));
  kb.record(down('Space', ' '));
  assert.deepEqual(kb.visible.map(e => nameOf(e, false)), ['Space']);
});

test('keypress and auto-repeat are recorded without duplicating held keys', () => {
  const kb = new Keyboard(false);
  kb.record(shift);
  kb.record(a);
  kb.record({ ...a, type: 'keypress' });
  assert.equal(kb.history.length, 3);
  assert.equal(kb.held.size, 2);
  kb.record(up(shift));
  for (let i = 0; i < 120; i++) kb.record({ ...a, key: 'a', repeat: true });
  assert.equal(kb.visible[0].key, 'a');
  assert.equal(kb.held.size, 1);
  assert.equal(kb.history.length, 100);
  assert.equal(kb.history[0].repeat, true);
  kb.record(up(a));
  assert.equal(kb.visible.length, 2);
  kb.clear();
  assert.equal(kb.visible.length + kb.history.length + kb.held.size, 0);
});

test('releasing Command clears missing keyups but preserves held modifiers', () => {
  const kb = new Keyboard(true);
  const cmd = down('MetaLeft', 'Meta', { metaKey: true });
  kb.record(shift);
  kb.record(cmd);
  kb.record({ ...a, metaKey: true });
  kb.record({ ...up(cmd), metaKey: false });
  assert.deepEqual([...kb.held.keys()], ['ShiftLeft']);
});

test('missing codes use legacy value and location, including numpad', () => {
  const kb = new Keyboard(false);
  const enter = down('', 'Enter', { keyCode: 13, location: 0 });
  kb.record(enter);
  kb.record({ ...enter, code: 'Unidentified', location: 3 });
  kb.record(up(enter));
  assert.equal(kb.held.size, 1);
  assert.equal(kb.visible[0].location, 3);
  assert.equal(nameOf(kb.visible[0], false), 'Enter');
  assert.equal(nameOf(option, false), 'Alt');
  assert.equal(isModifier(down('CapsLock', 'CapsLock')), true);
  assert.equal(isModifier(down('AltRight', 'AltGraph')), true);
  assert.equal(isModifier(down('ArrowLeft', 'ArrowLeft')), false);
});
