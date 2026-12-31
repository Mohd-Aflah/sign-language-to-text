// The stage and the drawn hand, without a browser: a few stand-ins take the place of the page.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/** Stands in for an element. As a canvas it knows whether a drawing is on it, and setting its size wipes it. */
class Thing {
  #wide = 0;
  #high = 0;
  drawn = false;
  hidden = false;
  clientWidth = 0;
  clientHeight = 0;
  classList = { toggle() {} };
  append() {}
  setAttribute() {}
  get width() {
    return this.#wide;
  }
  set width(value) {
    this.#wide = value;
    this.drawn = false;
  }
  get height() {
    return this.#high;
  }
  set height(value) {
    this.#high = value;
    this.drawn = false;
  }
  getContext() {
    return (this.context ??= {
      canvas: this,
      clearRect: () => (this.drawn = false),
      drawImage: () => (this.drawn = true),
      putImageData() {},
      fillRect() {},
      getImageData: () => ({ data: [0, 0, 0, 255] }),
    });
  }
}
const frames = [];
Object.assign(globalThis, {
  document: { createElement: () => new Thing(), documentElement: new Thing() },
  getComputedStyle: () => ({ getPropertyValue: () => '#000' }),
  addEventListener() {},
  devicePixelRatio: 1,
  ImageData: class {
    constructor(wide, high) {
      this.data = new Uint8ClampedArray(wide * high * 4);
    }
  },
  requestAnimationFrame: (frame) => frames.push(frame),
});
const { Stage } = await import('../src/stage.js'),
  { pose } = await import('../src/hand.js'),
  { firstHand } = await import('../src/detector.js'),
  { Reader, Speller } = await import('../src/letters.js'),
  { Drill, WORDS } = await import('../src/practice.js');

const load = (path) => JSON.parse(fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8')),
  guide = load('model/guide.json'),
  reader = new Reader(load('model/letters.json'));
/** A stage on a page of some size. `read` gets the best letter, its score and the time of every picture. */
function stage(read = () => {}, wide = 0, high = 0) {
  const told = [],
    made = new Stage(Object.assign(new Thing(), { clientWidth: wide, clientHeight: high }), {
      onHand(points, left, time) {
        const best = points ? reader.read(points, left)[0] : [null, 0];
        read(best[0], best[1], time);
      },
      onChange: (mode, message) => told.push([mode, message]),
    });
  return Object.assign(made, { told });
}
/** Lets the pictures follow each other until nothing asks for a next one. */
function run(every = 16) {
  for (let now = performance.now(); frames.length;) frames.shift()((now += every));
}

test('the demo spells HELLO, also with the shortest and the longest hold time', () => {
  for (const hold of [300, 900, 2500]) {
    const speller = new Speller(hold, 0.6),
      shown = stage((...reading) => speller.update(...reading));
    shown.play(
      [...'HELLO'].map((letter) => guide[letter]),
      hold,
      'begin',
      'end',
    );
    assert.equal(shown.mode, 'recorded');
    run();
    assert.equal(speller.text, 'HELLO', `hold time ${hold}`);
    assert.deepEqual(shown.told, [
      ['recorded', 'begin'],
      ['idle', 'end'],
    ]);
  }
});
test('the example answers every practice word, letter by letter', () => {
  for (const word of WORDS) {
    const drill = new Drill(word, { hold: 900, sure: 0.6 }),
      answers = [],
      shown = stage((...reading) => {
        const answer = drill.update(...reading);
        if (answer) answers.push(answer);
      });
    shown.play(
      [...word].map((letter) => guide[letter]),
      900,
    );
    run(33);
    assert.equal(answers.map((a) => (a.right && a.counts ? a.got : '?')).join(''), word);
    assert.equal(drill.done, true, word);
  }
});
test('an empty stage says that the camera is off, and shows no hand from before', () => {
  const empty = stage(undefined, 80, 60);
  empty.rest();
  assert.deepEqual([empty.canvas.drawn, empty.off.hidden], [false, false]);
  empty.play([guide.B], 300);
  frames.shift()(performance.now() + 500);
  assert.deepEqual([empty.canvas.drawn, empty.off.hidden], [true, true]);
  run();
  assert.equal(empty.mode, 'idle');
  assert.deepEqual([empty.canvas.drawn, empty.off.hidden], [false, false], 'after the last recorded hand');
  empty.play([guide.B], 300);
  frames.shift()(performance.now() + 500);
  empty.stop();
  assert.deepEqual([empty.canvas.drawn, empty.off.hidden], [false, false], 'after it was stopped');
  frames.length = 0;
});
test('a stage with a hand to rest on shows that hand again, and no words over it', () => {
  const resting = stage(undefined, 80, 60);
  resting.rest(guide.L);
  assert.deepEqual([resting.canvas.drawn, resting.off.hidden], [true, true]);
  resting.play([guide.B], 300);
  run();
  assert.deepEqual([resting.mode, resting.canvas.drawn, resting.off.hidden], ['idle', true, true]);
});
