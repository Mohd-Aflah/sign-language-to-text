import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Reader, Speller, features } from '../src/letters.js';
const load = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url))),
  info = load('model/letters.json'),
  reader = new Reader(info),
  hands = load('training/hands.json').filter((r) => !'JZ'.includes(r.label));
test('browser model gives the same scores as PyTorch', () => {
  for (const c of info.checks) {
    const r = Object.fromEntries(reader.read(c.points));
    [...info.letters].forEach((l, i) => assert.ok(Math.abs(r[l] - c.expected[i]) < 2e-3));
  }
});
test('the reported test result is what the browser model really scores', () => {
  const t = hands.filter((r) => r.split === 'test');
  assert.equal(t.length, info.photos[2]);
  assert.ok(
    Math.abs(t.filter((r) => reader.read(r.w, r.hand !== 'Right')[0][0] === r.label).length / t.length - info.test) <
      1e-6,
  );
});
test('size and position of the hand do not matter', () => {
  const p = hands[0].w,
    a = features(p),
    b = features(p.map((q) => q.map((v) => v * 3 + 5)));
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6));
});
test('a left hand reads like its mirror image', () => {
  const p = hands[0].w;
  assert.deepEqual(
    reader.read(
      p.map(([x, y, z]) => [-x, y, z]),
      true,
    )[0],
    reader.read(p)[0],
  );
});
test('a letter is typed once per hold, and again after the hand drops', () => {
  const s = new Speller(900, 0.6);
  let t = 0;
  const go = (l, ms) => {
    for (const e = t + ms; t < e; t += 33) s.update(l, 0.9, t);
  };
  go('L', 3000);
  assert.equal(s.text, 'L');
  go(null, 400);
  go('L', 1100);
  assert.equal(s.text, 'LL');
  go('O', 500);
  go('A', 500);
  assert.equal(s.text, 'LL');
});
test('a short flicker does not break a hold, and unsure readings are ignored', () => {
  const s = new Speller(900, 0.6);
  for (let t = 0; t < 1100; t += 33) s.update(t > 400 && t < 500 ? null : 'B', 0.9, t);
  assert.equal(s.text, 'B');
  for (let t = 2000; t < 4000; t += 33) s.update('C', 0.4, t);
  assert.equal(s.text, 'B');
});
test('space, delete and a wrong model', () => {
  const s = new Speller();
  s.space();
  assert.equal(s.text, '');
  s.text = 'HI';
  s.space();
  s.space();
  assert.equal(s.text, 'HI ');
  s.back();
  s.back();
  assert.equal(s.text, 'H');
  assert.throws(() => new Reader({ letters: 'AB', layers: [{ w: [[1]], b: [0] }] }));
});
