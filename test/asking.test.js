// More of how practice picks the next letter or word. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LETTERS, WORDS, nextLetter, nextWord, record, weight } from '../src/practice.js';

test('a weight runs from 10 for a letter that never goes well to 1 for one that always does', () => {
  assert.equal(weight({ right: 3, asked: 4 }), 2); // 1 + 9 x (1 - 4/6)², as the documentation gives it
  assert.ok(Math.abs(weight({ right: 0, asked: 1e6 }) - 10) < 1e-4);
  assert.ok(Math.abs(weight({ right: 1e6, asked: 1e6 }) - 1) < 1e-4);
  for (let right = 0; right < 20; right++)
    assert.ok(weight({ right, asked: 20 }) > weight({ right: right + 1, asked: 20 }), `${right} of 20`);
});
test('the same word never comes twice in a row, and every word and letter can come up', () => {
  let seed = 7,
    results = {};
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    words = new Set(),
    letters = new Set();
  for (let i = 0, word, letter; i < 4000; i++) {
    const next = nextWord(results, word, random);
    assert.notEqual(next, word);
    words.add((word = next));
    letters.add((letter = nextLetter(results, letter, random)));
    results = record(results, letter, i % 3 > 0);
  }
  assert.equal(words.size, WORDS.length);
  assert.equal(letters.size, LETTERS.length);
  // The draw reaches both ends of the list, also when rounding leaves nothing over for the last one.
  const [first, last] = [() => 0, () => 1];
  assert.equal(nextLetter({}, 'A', first), 'B');
  assert.equal(nextLetter({}, 'Y', last), 'X');
  assert.equal(nextWord({}, WORDS[0], first), WORDS[1]);
  assert.equal(nextWord({}, null, last), WORDS.at(-1));
});
