// The hands that the experiments use, from the files in this folder. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import fs from 'node:fs';
import { readNpz } from './npz.js';
export const LETTERS = 'ABCDEFGHIKLMNOPQRSTUVWXY';
export const TESTERS = [8, 9, 10];
export const load = (path) => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
/** Left hands become right hands. */
export const asRight = (points, left) => (left ? points.map(([x, y, z]) => [-x, y, z]) : points);
/** The hands of the ten volunteers: person, letter, and 21 points in tenths of a millimetre, or null where no hand was found. */
export function volunteers() {
  const d = readNpz(fs.readFileSync(new URL('photos.npz', import.meta.url)));
  return Array.from(d.person, (person, i) => ({
    person,
    letter: LETTERS[d.letter[i]],
    left: !d.right[i],
    points: d.found[i]
      ? Array.from({ length: 21 }, (_, j) => Array.from(d.points.subarray((i * 21 + j) * 3, (i * 21 + j + 1) * 3)))
      : null,
  }));
}
/** The hands of the first photo collection: "train", "valid" or "test". */
export const collection = (split) =>
  load('hands.json')
    .filter((r) => r.split === split && LETTERS.includes(r.label))
    .map((r) => ({ letter: r.label, left: r.hand !== 'Right', points: r.w }));
