// The sentences of README.md and docs/PAPER.md that give numbers, checked against the saved results and the stored hands.
// The tables are checked in measure.test.js. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { collection, load, volunteers } from '../training/people.mjs';
const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8').replaceAll('\r\n', '\n'),
  readme = read('README.md'),
  paper = read('docs/PAPER.md'),
  saved = load('../model/accuracy.json'),
  people = Object.entries(saved.people),
  sum = (list) => list.reduce((a, b) => a + b, 0),
  count = (n) => n.toLocaleString('en'),
  has = (file, sentence) => assert.ok(file.includes(sentence), sentence),
  photos = sum(people.map(([, p]) => p.photos)),
  /** Every wrong cell of the grids of this version: person, letter shown, answer, photos. */
  wrong = people.flatMap(([person, p]) =>
    p.grid.new.flatMap((row, i) =>
      row.flatMap((n, j) => (n && i !== j ? [[person, saved.letters[i], saved.letters[j] ?? 'No hand found', n]] : [])),
    ),
  );

test('the mistakes that the README and the paper name are the mistakes in the grids', () => {
  const all = photos - sum(people.map(([, p]) => p.new));
  assert.equal(sum(wrong.map(([, , , n]) => n)), all);
  has(paper, `The new version is wrong for ${all} of the ${count(photos)} photos:`);
  // A cell with more than one photo has its own row. Single photos of one letter share a row.
  const rows = wrong.filter(([, , , n]) => n > 1).map(([person, shown, answer, n]) => [person, shown, answer, n]);
  for (const single of new Set(wrong.filter(([, , , n]) => n === 1).map(([p, s]) => `${p} ${s}`))) {
    const [person, shown] = single.split(' '),
      answers = wrong.filter(([p, s, , n]) => p === person && s === shown && n === 1).map(([, , a]) => a);
    rows.push([person, shown, `${answers.slice(0, -1).join(', ')} or ${answers.at(-1)}, once each`, answers.length]);
  }
  for (const [person, shown, answer, n] of rows) has(paper, `| Volunteer ${person} | ${shown} | ${answer} | ${n} |`);
  assert.equal(paper.match(/^\| Volunteer \d+ \| \w \| [^|]+ \| \d+ \|$/gm).length, rows.length);

  const [[person, shown, answer, most], [, second, other, next]] = wrong.toSorted((a, b) => b[3] - a[3]),
    each = saved.people[person].photos / saved.letters.length;
  has(
    readme,
    `all ${most} photos of volunteer ${person}'s ${shown} are read as ${answer}, and ${next} of their ${each} ${second} photos as ${other}`,
  );
  has(
    paper,
    `whose ${shown} was always read as ${answer} and whose ${second} was read as ${other} in ${next} of ${each} photos`,
  );
  has(paper, `${most + next} of the ${all} are two letters of one person`);
});
test('the other sentences about the test give the saved results', () => {
  const shares = people.map(([, p]) => p.new / p.photos),
    gains = people.map(([, p]) => (((p.new - p.first) / p.photos) * 100).toFixed(1)),
    old = saved.first_collection,
    words = ['no', 'one', 'two', 'three', 'four', 'five'];
  has(
    readme,
    `tested on three volunteers whose hands it had never seen, with ${count(people[0][1].photos)} photos of each`,
  );
  has(paper, `tested once on ${count(photos)} photos of three other volunteers`);
  has(paper, `by ${gains[0]}, ${gains[1]} and ${gains[2]} points`);
  has(paper, `the test people are up to ${Math.round((Math.max(...shares) - Math.min(...shares)) * 100)} points apart`);
  has(paper, `The gain on the first collection is ${words[old.new - old.first]} photos out of ${old.photos}`);
  has(readme, `in ${saved.pairs.new} of them, and the first version did so in ${saved.pairs.first}.`);
  has(paper, `in ${saved.pairs.new} of them, the first version in ${saved.pairs.first}.`);
  for (const file of [readme, paper]) has(file, `there are ${saved.pairs.all} pairs of a person and a letter`);

  const strict = saved.lowest_score.at(-1),
    ninety = saved.lowest_score.find((s) => s.least === 0.9),
    scores = saved.settings.map((s) => s.score).sort((a, b) => b - a);
  has(paper, `The last share is rounded: ${count(strict.right)} of ${count(strict.read)} answers are right.`);
  has(paper, `At 90% only ${ninety.read - ninety.right} answers of ${count(ninety.read)} are wrong.`);
  for (const file of [paper, read('docs/DOCUMENTATION.md')])
    assert.match(
      file,
      new RegExp(`best two (settings )?are (only )?${((scores[0] - scores[1]) * 100).toFixed(1)} points apart`),
    );
  const runs = Object.values(load('comparison.json').runs);
  has(paper, `so ${sum(runs.flatMap((list) => list.map((run) => run.people.length)))} networks were trained`);
  const weights = (model) => sum(model.layers.map((l) => l.w.length * (l.w[0].length + 1))),
    first = load('previous.json');
  has(
    paper,
    `The first version had ${first.layers[0].w.length} and ${first.layers[1].w.length} units and ${count(weights(first))} weights.`,
  );
});
test('the sentences about the photos give what the stored hands hold', () => {
  const hands = volunteers(),
    lost = hands.filter((h) => !h.points),
    of = (person) => lost.filter((h) => h.person === person),
    learned = hands.filter((h) => h.person < 8),
    [train, valid, test] = ['train', 'valid', 'test'].map((split) => collection(split).length);
  has(readme, `measured from the ${count(hands.length)} letter photos without J and Z`);
  has(paper, `A hand was found in ${count(hands.length - lost.length)} of ${count(hands.length)} photos.`);
  has(
    paper,
    `The ${lost.length} others are ${of(3).length} of volunteer 3 and ${of(8).length} of volunteer 8, all ${of(8).length} with the letter H.`,
  );
  assert.equal(of(3).length + of(8).length, lost.length);
  assert.ok(of(8).every((h) => h.letter === 'H'));
  assert.deepEqual([...new Set(learned.map((h) => h.person))], [1, 2, 3, 4, 5, 6, 7]);
  has(
    readme,
    `It learned from ${count(learned.length)} photos of seven volunteers and ${train} photos of the first collection.`,
  );
  has(paper, `| Used for training | ${train} hands | ${count(learned.length)} photos of volunteers 1 to 7 |`);
  has(paper, `| Used to choose settings | ${valid} hands |`);
  has(
    paper,
    `| Used for the test | ${saved.first_collection.photos} photos, a hand was found in ${test} | ${count(photos)} photos of volunteers 8, 9 and 10 |`,
  );
  // The readers without training use every training hand that was found.
  assert.equal(saved.simple.hands, train + learned.filter((h) => h.points).length);
  has(paper, `the closest of all ${count(saved.simple.hands)} training hands`);
});
