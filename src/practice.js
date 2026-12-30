// Which letter or word to ask for, and whether the answer was right. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { Speller } from './letters.js';
export const LETTERS = [...'ABCDEFGHIKLMNOPQRSTUVWXY'];
/** Short words without J and Z. Together they use every other letter. */
export const WORDS =
  'ANT BAG BED BEE BIRD BLUE BOOK BOX CAKE CAT COW CUP DOG DOOR DUCK EXIT FARM FISH FIVE FOUR FOX GOLD GREEN HAND HAT HOUSE KEY LAMP LEAF MAP MILK MOON OWL PARK PEN PINK QUEEN QUICK QUIET RAIN RICE ROAD SEA SHIP SIGN SIX SNOW STAR SUN TAXI TEA TEN TREE TWO VAN VASE WAVE WAX WIND YAK YES'.split(
    ' ',
  );
/** How the letter went so far, between 0 and 1. A letter that was never asked counts as one half. */
export const strength = ({ right = 0, asked = 0 } = {}) => (right + 1) / (asked + 2);
/** Weak and new letters weigh more: from 1 for a letter that always goes well to 10 for one that never does. */
export const weight = (result) => 1 + 9 * (1 - strength(result)) ** 2;
function draw(list, weights, random) {
  let left = random() * weights.reduce((a, b) => a + b, 0);
  return list.find((_, i) => (left -= weights[i]) < 0) ?? list.at(-1);
}
/** The next letter, never the same one twice in a row. */
export function nextLetter(results, last, random = Math.random) {
  const list = LETTERS.filter((l) => l !== last);
  return draw(
    list,
    list.map((l) => weight(results[l])),
    random,
  );
}
/** The next word. A word counts as much as its letters do on average, squared so that weak letters show. */
export function nextWord(results, last, random = Math.random) {
  const list = WORDS.filter((w) => w !== last);
  return draw(
    list,
    list.map((w) => ([...w].reduce((s, l) => s + weight(results[l]), 0) / w.length) ** 2),
    random,
  );
}
/** One letter was asked. Returns new results. */
export const record = (results, letter, right) => {
  const { right: r = 0, asked = 0 } = results[letter] ?? {};
  return { ...results, [letter]: { right: r + (right ? 1 : 0), asked: asked + 1 } };
};
/** Checks the signs for one letter or word. */
export class Drill {
  constructor(target, { hold, sure, calm = 1500, before = null }) {
    Object.assign(this, { target, calm, before, place: 0, missed: false, begin: null, early: null });
    this.speller = new Speller(hold, sure);
  }
  get wanted() {
    return this.target[this.place];
  }
  get done() {
    return this.place >= this.target.length;
  }
  progress(time) {
    return this.speller.progress(time);
  }
  /** Returns null, or what was held: { got, asked, right, counts, done }. Only the first answer to each letter counts. */
  update(letter, score, time) {
    if (this.done) return null;
    this.begin ??= time;
    let got = this.speller.update(letter, score, time);
    if (this.early && this.speller.now !== this.early) this.early = null;
    if (!got && this.early && time - this.begin >= this.calm) got = this.early;
    if (!got) return null;
    const asked = this.wanted,
      right = got === asked;
    // Just after the question the hand may still move, or show the sign of the question before. That is no mistake.
    if (!right && time - this.begin < this.calm) {
      this.early = got === this.before ? null : got; // still held when the time is over: then it counts
      return null;
    }
    this.early = null;
    const counts = !this.missed;
    if (right) {
      this.place++;
      this.missed = false;
      this.begin = time;
    } else this.missed = true;
    return { got, asked, right, counts, done: this.done };
  }
}
