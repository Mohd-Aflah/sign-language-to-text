import test from 'node:test';
import assert from 'node:assert/strict';
import { Reader } from '../src/letters.js';
import { Drill, LETTERS, WORDS, nextLetter, nextWord, record, strength, weight } from '../src/practice.js';
import { SIGNS } from '../src/signs.js';
import { collection, load } from '../training/people.mjs';

const reader = new Reader(load('../model/letters.json')),
  hands = collection('train'),
  settings = { hold: 900, sure: 0.6 };
/** A recorded hand from the training photos that the model reads well. */
const recorded = (letter, left = false) =>
  hands.find((h) => h.letter === letter && h.left === left && reader.read(h.points, h.left)[0][1] > 0.8);
/** Shows a recorded hand to the drill for some time, 30 pictures a second. Returns the answers. */
function show(drill, clock, hand, ms) {
  const answers = [];
  for (const end = clock.now + ms; clock.now < end; clock.now += 33) {
    const [letter, score] = hand ? reader.read(hand.points, hand.left)[0] : [null, 0],
      answer = drill.update(letter, score, clock.now);
    if (answer) answers.push(answer);
  }
  return answers;
}

test('a recorded hand answers the question for its letter', () => {
  for (const letter of LETTERS) {
    const hand = recorded(letter) ?? recorded(letter, true),
      drill = new Drill(letter, settings);
    assert.ok(hand, letter);
    assert.deepEqual(show(drill, { now: 0 }, hand, 1500), [
      { got: letter, asked: letter, right: true, counts: true, done: true },
    ]);
  }
});
test('a word is checked letter by letter, and a double letter needs a lowered hand', () => {
  const drill = new Drill('BEE', settings),
    clock = { now: 5000 };
  assert.equal(show(drill, clock, recorded('B'), 1200)[0].right, true);
  assert.equal(drill.wanted, 'E');
  assert.equal(show(drill, clock, recorded('E'), 3000).length, 1);
  assert.equal(drill.done, false);
  show(drill, clock, null, 400);
  assert.equal(show(drill, clock, recorded('E'), 1200)[0].done, true);
});
test('only the first answer to a letter counts', () => {
  const drill = new Drill('L', settings),
    clock = { now: 0 };
  show(drill, clock, null, 1600);
  const [wrong] = show(drill, clock, recorded('Y'), 1200);
  assert.deepEqual([wrong.got, wrong.right, wrong.counts], ['Y', false, true]);
  const [right] = show(drill, clock, recorded('L'), 1200);
  assert.deepEqual([right.right, right.counts, right.done], [true, false, true]);
  assert.equal(drill.update('L', 1, clock.now + 5000), null);
});
test('a wrong sign counts only when it is still held after a moment, and the sign of the question before never', () => {
  const short = new Drill('L', settings),
    clock = { now: 0 };
  assert.deepEqual(show(short, clock, recorded('Y'), 1400), []);
  assert.equal(show(short, clock, recorded('L'), 1200)[0].counts, true);
  const long = show(new Drill('L', settings), { now: 0 }, recorded('Y'), 4000);
  assert.deepEqual(
    long.map((a) => [a.got, a.right]),
    [['Y', false]],
  );
  assert.deepEqual(show(new Drill('L', { ...settings, before: 'Y' }), { now: 0 }, recorded('Y'), 4000), []);
});
test('weak and new letters come up more often', () => {
  let results = {};
  for (const l of LETTERS) for (let i = 0; i < 10; i++) results = record(results, l, l !== 'M');
  assert.deepEqual(results.M, { right: 0, asked: 10 });
  assert.equal(strength(), 0.5);
  assert.equal(weight(), 3.25);
  assert.ok(weight(results.M) > 5 * weight(results.A));
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    count = {};
  for (let i = 0, last; i < 6000; i++) {
    const next = nextLetter(results, last, random);
    assert.notEqual(next, last);
    count[next] = (count[next] ?? 0) + 1;
    last = next;
  }
  assert.ok(count.M > 4 * count.A, `${count.M} and ${count.A}`);
  let withM = 0;
  for (let i = 0; i < 6000; i++) if (nextWord(results, null, random).includes('M')) withM++;
  assert.ok(withM / 6000 > (2 * WORDS.filter((w) => w.includes('M')).length) / WORDS.length);
});
test('the words use every letter that can be read, and no other', () => {
  assert.deepEqual([...new Set(WORDS.join(''))].sort(), LETTERS);
  assert.equal(new Set(WORDS).size, WORDS.length);
  assert.deepEqual(Object.keys(SIGNS), LETTERS);
});
