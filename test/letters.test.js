import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Reader, Speller, features } from '../src/letters.js';
import { readNpz } from '../training/npz.js';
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
test('the reported results are what the browser model really scores', () => {
  const old = hands.filter((r) => r.split === 'test'),
    right = old.filter((r) => reader.read(r.w, r.hand !== 'Right')[0][0] === r.label);
  assert.equal(old.length, info.test.first_photos.hand_found);
  assert.equal(right.length, info.test.first_photos.new.right);

  const d = readNpz(fs.readFileSync(new URL('../training/photos.npz', import.meta.url))),
    score = { 8: 0, 9: 0, 10: 0 };
  d.person.forEach((person, i) => {
    if (!(person in score) || !d.found[i]) return;
    const p = Array.from({ length: 21 }, (_, j) =>
      Array.from(d.points.subarray((i * 21 + j) * 3, (i * 21 + j + 1) * 3)),
    );
    if (reader.read(p, !d.right[i])[0][0] === info.letters[d.letter[i]]) score[person]++;
  });
  for (const [person, n] of Object.entries(score)) assert.equal(n, info.test.people[person].new.right);
});
test('the drawn guide hands are read as their own letter', () => {
  for (const [letter, p] of Object.entries(load('model/guide.json'))) {
    const [best, score] = reader.read(p)[0];
    assert.equal(best, letter);
    assert.ok(score > 0.6, `${letter} scored ${score}`);
  }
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
