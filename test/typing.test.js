// More of the rule that turns held signs into text, and the settings that it uses.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Reader, Speller, features } from '../src/letters.js';
import { DEFAULTS, memory, settings } from '../src/page.js';
const text = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8'),
  /** Stands in for the storage of a browser. */
  storage = (kept = {}) => ({
    kept,
    getItem: (name) => kept[name] ?? null,
    setItem: (name, value) => void (kept[name] = String(value)),
    removeItem: (name) => void delete kept[name],
  }),
  use = (value) => Object.defineProperty(globalThis, 'localStorage', { value, configurable: true });

test('the hold rule is the one that the paper and the documentation describe', () => {
  const [sure, hold, gap] = text('docs/PAPER.md')
    .match(/a score of at least ([\d.]+), for (\d+) milliseconds\. Gaps of up to (\d+) milliseconds are allowed/)
    .slice(1)
    .map(Number);
  assert.deepEqual(DEFAULTS, { hold, sure });
  assert.ok(text('docs/DOCUMENTATION.md').includes(`\`new Speller(${hold}, ${sure})\``));
  const held = (score, until) => {
    const s = new Speller();
    s.update('A', score, 1000);
    return s.update('A', score, 1000 + until);
  };
  assert.equal(held(sure, hold - 1), null);
  assert.equal(held(sure, hold), 'A');
  assert.equal(held(sure - 0.001, hold), null);
  const after = (away) => {
    const s = new Speller();
    s.update('A', 1, 1000);
    s.update(null, 0, 1000 + away);
    return s.update('A', 1, 1000 + hold);
  };
  assert.equal(after(gap), 'A');
  assert.equal(after(gap + 1), null);
});
test('the bar fills while a sign is held, stays full when it is typed, and empties when the hand is lowered', () => {
  const s = new Speller(1000, 0.6);
  assert.equal(s.progress(0), 0);
  s.update('A', 0.9, 2000);
  assert.equal(s.progress(2000), 0);
  s.update('A', 0.9, 2250);
  assert.equal(s.progress(2250), 0.25);
  s.update(null, 0, 2400); // a short gap does not empty it
  assert.equal(s.progress(2400), 0.4);
  s.update('A', 0.9, 2500);
  assert.equal(s.progress(2500), 0.5);
  assert.equal(s.update('A', 0.9, 3000), 'A');
  assert.equal(s.progress(3000), 1);
  s.update('A', 0.9, 3100);
  assert.equal(s.progress(3100), 1);
  s.update('B', 0.9, 3200); // another sign starts from nothing
  assert.equal(s.progress(3200), 0);
  assert.equal(s.progress(3300), 0.1);
  s.update(null, 0, 3300);
  s.update(null, 0, 3500);
  assert.equal(s.progress(3500), 0);
});
test('signs that follow each other are typed one after the other, without lowering the hand', () => {
  const s = new Speller(900, 0.6);
  let time = 0;
  for (const letter of 'HI') for (const end = time + 1000; time < end; time += 33) s.update(letter, 0.9, time);
  assert.equal(s.text, 'HI');
});
test('delete takes one whole character away, and clear takes all', () => {
  const s = new Speller();
  s.text = 'OK 👍';
  s.back();
  assert.equal(s.text, 'OK ');
  s.clear();
  s.back();
  assert.equal(s.text, '');
});
test('saved settings are used as far as the sliders can show them', () => {
  const page = text('index.html'),
    slider = (id) => {
      const [, low, high] = page.match(new RegExp(`id="${id}" min="(\\d+)" max="(\\d+)"`));
      return [Number(low), Number(high)];
    },
    [shortest, longest] = slider('hold-time'),
    [lowest, highest] = slider('lowest').map((v) => v / 100),
    saved = (value) => {
      use(storage({ spelling: JSON.stringify(value) }));
      return settings();
    };
  try {
    for (const hold of [shortest, longest])
      for (const sure of [lowest, highest]) assert.deepEqual(saved({ hold, sure }), { hold, sure });
    assert.deepEqual(saved({ hold: shortest - 1, sure: highest + 0.01 }), DEFAULTS);
    assert.deepEqual(saved({ hold: longest + 1, sure: lowest - 0.01 }), DEFAULTS);
    assert.deepEqual(saved({ hold: 1200 }), { hold: 1200, sure: DEFAULTS.sure });
    for (const other of [null, 7, 'long', [], { hold: 'long', sure: null }]) assert.deepEqual(saved(other), DEFAULTS);
    use(storage({ spelling: '{not JSON' }));
    assert.deepEqual(settings(), DEFAULTS);
  } finally {
    delete globalThis.localStorage;
  }
});
test('a browser without storage forgets values and does not stop the page', () => {
  const broken = () => {
    throw new Error('storage is blocked');
  };
  try {
    use({ getItem: broken, setItem: broken, removeItem: broken });
    memory.set('practice', { A: { right: 1, asked: 1 } });
    memory.drop('practice');
    assert.deepEqual(memory.get('practice', {}), {});
    assert.deepEqual(settings(), DEFAULTS);
    const kept = storage();
    use(kept);
    memory.set('practice', { A: { right: 1, asked: 2 } });
    assert.deepEqual(memory.get('practice', {}), { A: { right: 1, asked: 2 } });
    memory.drop('practice');
    assert.deepEqual([memory.get('practice', 'nothing'), kept.kept], ['nothing', {}]);
  } finally {
    delete globalThis.localStorage;
  }
});
test('the 95 numbers of a hand are what the documentation says they are', () => {
  // A flat hand made by hand: the wrist at zero, knuckles two units up, each finger straight up with joints one unit apart.
  const across = [-2, -1, 0, 1, 2],
    hand = [[0, 0, 0], ...across.flatMap((x) => [0, 1, 2, 3].map((joint) => [x, 2 + joint, 0]))],
    numbers = features(hand);
  assert.equal(numbers.length, 95);
  assert.equal(new Reader(JSON.parse(text('model/letters.json'))).info.layers[0].w[0].length, 95);
  // 20 bones, each a direction of length 1. The bones of a finger point straight up.
  for (let bone = 0; bone < 20; bone++) {
    const direction = numbers.slice(bone * 3, bone * 3 + 3);
    assert.ok(Math.abs(Math.hypot(...direction) - 1) < 1e-12);
    if (bone % 4) assert.deepEqual(direction, [0, 1, 0]);
  }
  assert.deepEqual(numbers.slice(0, 3), [-2 / Math.hypot(2, 2), 2 / Math.hypot(2, 2), 0]);
  // The palm is two units long, so one unit counts as one half. 10 distances between fingertips come first.
  assert.deepEqual(numbers.slice(60, 70), [0.5, 1, 0.5, 1.5, 1, 0.5, 2, 1.5, 1, 0.5]);
  // Then 25 distances from each fingertip to the wrist and to the knuckles of the four fingers.
  const far = (x, y) => Math.hypot(x, y) / 2;
  assert.deepEqual(
    numbers.slice(70),
    across.flatMap((tip) => [far(tip, 5), ...[-1, 0, 1, 2].map((knuckle) => far(tip - knuckle, 3))]),
  );
});
