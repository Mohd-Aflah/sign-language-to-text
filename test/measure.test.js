import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Reader } from '../src/letters.js';
import { measure, simple, text } from '../training/measure.mjs';
import { load, volunteers } from '../training/people.mjs';
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8').replaceAll('\r\n', '\n'),
  saved = JSON.parse(read('model/accuracy.json')),
  recorded = load('../model/letters.json').test,
  percent = (n, all = 1) => `${((n / all) * 100).toFixed(1)}%`,
  paper = read('docs/PAPER.md'),
  documents = read('docs/DOCUMENTATION.md'),
  readme = read('README.md');

test('the saved results are what the stored hands give', () => {
  const hands = volunteers(),
    { accuracy, examples } = measure(hands);
  accuracy.simple = simple(hands, load('../model/guide.json'));
  assert.equal(text(accuracy), read('model/accuracy.json'));
  assert.deepEqual(examples, JSON.parse(read('model/examples.json')));
});
test('they agree with the results that Python recorded after training', () => {
  for (const [p, r] of Object.entries(recorded.people)) {
    const mine = saved.people[p];
    assert.deepEqual([mine.photos, mine.hand_found], [r.photos, r.hand_found]);
    for (const version of ['new', 'first']) {
      assert.equal(mine[version], r[version].right);
      for (const [mistake, n] of r[version].mistakes)
        assert.equal(mine.grid[version][saved.letters.indexOf(mistake[0])][saved.letters.indexOf(mistake.at(-1))], n);
    }
  }
  const old = saved.first_collection;
  assert.deepEqual([old.new, old.first], [recorded.first_photos.new.right, recorded.first_photos.first.right]);
});
test('every cell of the grids has a recorded hand that is read as the cell says', () => {
  const reader = new Reader(load('../model/letters.json')),
    examples = load('../model/examples.json');
  let cells = 0;
  for (const p of Object.values(saved.people))
    for (const row of p.grid.new) cells += row.slice(0, -1).filter(Boolean).length;
  assert.equal(examples.length, cells);
  for (const h of examples) assert.equal(reader.read(h.points)[0][0], h.read);
});
test('the tables in the README, the documentation and the paper show the saved results', () => {
  const has = (file, line) => assert.ok(file.includes(line), line),
    old = saved.first_collection,
    names = {
      'first photos only': 'First photos only',
      'new people only': 'New people only',
      both: 'Both',
      'both, larger network': 'Both, larger network',
    };
  for (const [p, r] of Object.entries(saved.people)) {
    const both = `${percent(r.first, r.photos)} | ${percent(r.new, r.photos)}`;
    has(readme, `| Volunteer ${p} | ${both} |`);
    has(paper, `| Volunteer ${p} | 2,400 | ${both} | ${percent(r.first_three, r.photos)} |`);
  }
  has(readme, `(64) | ${percent(old.first, 64)} | ${percent(old.new, 64)} |`);
  has(paper, `| First collection | 64 | ${percent(old.first, 64)} | ${percent(old.new, 64)} |`);
  for (const file of [readme, paper]) has(file, `${saved.pairs.new} of them`);
  for (const s of saved.lowest_score)
    has(
      paper,
      `| ${s.least ? Math.round(s.least * 100) + '%' : 'none'} | ${percent(s.read, 7200)} | ${percent(s.right, s.read)} | ${s.read - s.right} |`,
    );
  for (const [name, right] of [
    ['Closest typical hand', saved.simple.guide],
    ['Closest training hand', saved.simple.nearest],
  ])
    has(
      paper,
      `| ${name} | ${Object.values(right)
        .map((n) => percent(n, 2400))
        .join(' | ')} |`,
    );
  for (const s of saved.settings)
    for (const file of [documents, paper])
      has(file, `| ${names[s.name]} | ${percent(s.people)} | ${percent(s.first_photos)} | ${percent(s.score)} |`);
  has(paper, saved.simple.hands.toLocaleString('en'));
  const weights = load('../model/letters.json').layers.reduce((n, l) => n + l.w.length * (l.w[0].length + 1), 0);
  for (const file of [documents, paper]) has(file, weights.toLocaleString('en'));
});
