// Works out every table of the Accuracy page and of docs/PAPER.md from the files in this repository. Nothing is trained.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
//   node training/measure.mjs            writes model/accuracy.json and model/examples.json
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Reader, features } from '../src/letters.js';
import { LETTERS, TESTERS, asRight, collection, load, volunteers } from './people.mjs';

const FIRST_TEST_PHOTOS = 64; // hands.json holds only those with a hand, 56 of them
const NONE = LETTERS.length; // the last column of a grid: no hand was found
const SCORES = [0, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95];
const at = (letter) => LETTERS.indexOf(letter);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const sum = (list) => list.reduce((a, b) => a + b, 0);
const grid = () => Array.from({ length: NONE }, () => Array(NONE + 1).fill(0));
const correct = (g) => sum(g.map((row, i) => row[i]));

/** Two readers without training: the closest typical hand of model/guide.json, and the closest of all training hands. */
export function simple(hands, guide) {
  const rows = [
    ...collection('train').map((h) => [at(h.letter), features(asRight(h.points, h.left))]),
    ...hands.filter((h) => h.person < 8 && h.points).map((h) => [at(h.letter), features(asRight(h.points, h.left))]),
  ];
  const known = new Float32Array(rows.length * 95);
  rows.forEach(([, f], i) => known.set(f, i * 95));
  const typical = Object.entries(guide).map(([letter, p]) => [at(letter), features(p)]);
  const right = { hands: rows.length, guide: {}, nearest: {} };
  for (const person of TESTERS) {
    right.guide[person] = right.nearest[person] = 0;
    for (const h of hands) {
      if (h.person !== person || !h.points) continue;
      const f = Float32Array.from(features(asRight(h.points, h.left)));
      let best = Infinity,
        letter = -1;
      for (let i = 0; i < rows.length; i++) {
        let far = 0;
        for (let k = 0, j = i * 95; k < 95 && far < best; k++, j++) far += (f[k] - known[j]) ** 2;
        if (far < best) [best, letter] = [far, rows[i][0]];
      }
      if (letter === at(h.letter)) right.nearest[person]++;
      const far = typical.map(([, t]) => sum(t.map((v, k) => (v - f[k]) ** 2)));
      if (typical[far.indexOf(Math.min(...far))][0] === at(h.letter)) right.guide[person]++;
    }
  }
  return right;
}

export function measure(hands = volunteers()) {
  const info = load('../model/letters.json'),
    models = { new: new Reader(info), first: new Reader(load('previous.json')) },
    people = {},
    cells = {},
    second = Object.fromEntries([...LETTERS].map((l) => [l, {}])),
    scores = SCORES.map((least) => ({ least, read: 0, right: 0 }));

  for (const person of TESTERS) {
    const mine = hands.filter((h) => h.person === person),
      grids = { new: grid(), first: grid() };
    let firstThree = 0;
    for (const h of mine) {
      const row = at(h.letter);
      if (!h.points) {
        grids.new[row][NONE]++;
        grids.first[row][NONE]++;
        continue;
      }
      const list = models.new.read(h.points, h.left),
        [best, score] = list[0];
      grids.new[row][at(best)]++;
      grids.first[row][at(models.first.read(h.points, h.left)[0][0])]++;
      if (list.slice(0, 3).some(([l]) => l === h.letter)) firstThree++;
      const other = list.find(([l]) => l !== h.letter)[0];
      second[h.letter][other] = (second[h.letter][other] ?? 0) + 1;
      for (const s of scores)
        if (score >= s.least) {
          s.read++;
          if (best === h.letter) s.right++;
        }
      (cells[`${person} ${h.letter} ${best}`] ??= []).push(h);
    }
    people[person] = {
      photos: mine.length,
      hand_found: mine.filter((h) => h.points).length,
      new: correct(grids.new),
      first: correct(grids.first),
      first_three: firstThree,
      grid: grids,
    };
  }

  const enough = (model) =>
    sum(TESTERS.map((p) => people[p].grid[model].filter((row, i) => row[i] / sum(row) >= 0.9).length));
  const old = collection('test'),
    oldRight = (reader) => old.filter((h) => reader.read(h.points, h.left)[0][0] === h.letter).length;
  const compared = load('comparison.json');

  // One recorded hand for every cell of the grids of this version: the middle one of the cell.
  const examples = Object.entries(cells).map(([key, list]) => {
    const [person, letter, read] = key.split(' '),
      h = list[Math.floor(list.length / 2)];
    return { person: Number(person), letter, read, points: asRight(h.points, h.left) };
  });
  const accuracy = {
    letters: LETTERS,
    people,
    pairs: { all: TESTERS.length * NONE, new: enough('new'), first: enough('first') },
    first_collection: {
      photos: FIRST_TEST_PHOTOS,
      hand_found: old.length,
      new: oldRight(models.new),
      first: oldRight(models.first),
    },
    lowest_score: scores,
    second: Object.fromEntries(
      Object.entries(second).map(([l, n]) => [l, Object.fromEntries(Object.entries(n).sort((a, b) => b[1] - a[1]))]),
    ),
    settings: Object.entries(compared.runs).map(([name, runs]) => ({
      name,
      chosen: name === compared.chosen,
      people: mean(runs.map((r) => mean(r.people))),
      first_photos: mean(runs.map((r) => r.first_photos)),
      score: compared.scores[name],
      runs: runs.map((r) => mean(r.people)),
    })),
  };
  return { accuracy, examples };
}

/** One line for each row of a grid, so that a change is easy to read. */
export const text = (value) =>
  JSON.stringify(value, null, 1).replace(/\[[\s\d.,-]+\]/g, (list) => list.replace(/\s+/g, '')) + '\n';

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const hands = volunteers(),
    { accuracy, examples } = measure(hands);
  accuracy.simple = simple(hands, load('../model/guide.json'));
  fs.writeFileSync(new URL('../model/accuracy.json', import.meta.url), text(accuracy));
  fs.writeFileSync(new URL('../model/examples.json', import.meta.url), JSON.stringify(examples) + '\n');
  const share = (n, all) => `${((n / all) * 100).toFixed(1)}%`;
  for (const [p, r] of Object.entries(accuracy.people))
    console.log(
      `Volunteer ${p}: this version ${share(r.new, r.photos)}, first version ${share(r.first, r.photos)},`,
      `within the first three ${share(r.first_three, r.photos)}, closest typical hand ${share(accuracy.simple.guide[p], r.photos)},`,
      `closest training hand ${share(accuracy.simple.nearest[p], r.photos)}`,
    );
  console.log(accuracy.pairs, accuracy.first_collection);
  console.table(accuracy.lowest_score);
  console.table(accuracy.settings);
}
