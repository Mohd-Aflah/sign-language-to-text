// Accuracy: the measured results. Every number comes from model/accuracy.json, which training/measure.mjs writes.
// Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { Turnable } from './hand.js';
import { $, bars, data, download, el, percent, practise, theReader } from './page.js';
const hand = new Turnable($('cell-hand')),
  NAMES = { new: 'This version', first: 'First version' };
let a, examples, reader, chosen;

const cell = (value, number = true) => el('td', { className: number ? 'num' : '', textContent: value });
const head = (value) => Object.assign(el('th', { textContent: value }), { scope: 'row' });
const rows = (id, list) => $(id).replaceChildren(...list.map((r) => el('tr', {}, ...r)));

function tables() {
  const people = Object.entries(a.people),
    old = a.first_collection;
  rows('by-person', [
    ...people.map(([p, r]) => [
      head(`Volunteer ${p}`),
      cell(r.photos.toLocaleString('en')),
      cell(r.hand_found.toLocaleString('en')),
      cell(percent(r.first, r.photos)),
      cell(percent(r.new, r.photos)),
      cell(percent(r.first_three, r.photos)),
    ]),
    [
      head('First collection'),
      cell(old.photos),
      cell(old.hand_found),
      cell(percent(old.first, old.photos)),
      cell(percent(old.new, old.photos)),
      cell('not counted'),
    ],
  ]);
  $('pairs-told').textContent =
    `The 100 photos of one letter by one person look much alike, so they are closer to one example than to 100. Counted that way there are ${a.pairs.all} pairs of a person and a letter. This version reads at least 90% of the photos correctly in ${a.pairs.new} of them, and the first version did so in ${a.pairs.first}.`;
  const all = people.reduce((s, [, r]) => s + r.photos, 0);
  rows(
    'by-score',
    a.lowest_score.map((s) => [
      head(s.least ? `${Math.round(s.least * 100)}%` : 'none'),
      cell(percent(s.read, all)),
      cell(percent(s.right, s.read)),
      cell((s.read - s.right).toLocaleString('en')),
    ]),
  );
  const simple = [
    ['Closest typical hand', a.simple.guide],
    [`Closest of ${a.simple.hands.toLocaleString('en')} training hands`, a.simple.nearest],
    ['This version', Object.fromEntries(people.map(([p, r]) => [p, r.new]))],
  ];
  $('simple-people').replaceChildren(
    el('th', { textContent: 'Reader', scope: 'col' }),
    ...people.map(([p]) => el('th', { textContent: `Volunteer ${p}`, scope: 'col', className: 'num' })),
  );
  rows(
    'by-reader',
    simple.map(([name, right]) => [head(name), ...people.map(([p, r]) => cell(percent(right[p], r.photos)))]),
  );
  rows(
    'by-setting',
    a.settings.map((s) => [
      head(s.name[0].toUpperCase() + s.name.slice(1) + (s.chosen ? ' (chosen)' : '')),
      cell(percent(s.people)),
      cell(percent(s.first_photos)),
      cell(percent(s.score)),
    ]),
  );
}
/** The grid for one volunteer or all three, as rows of numbers. */
function numbers(who, version) {
  const list = who === 'all' ? Object.values(a.people) : [a.people[who]];
  return list[0].grid[version].map((row, i) => row.map((_, j) => list.reduce((s, p) => s + p.grid[version][i][j], 0)));
}
function grid() {
  const who = $('who').value,
    version = $('version').value,
    list = numbers(who, version),
    used = list.some((r) => r.at(-1)),
    names = [...a.letters, ...(used ? ['no hand'] : [])];
  $('grid').replaceChildren(
    el('caption', { textContent: 'Rows: the letter that was shown. Columns: the letter that was read.' }),
    el(
      'thead',
      {},
      el('tr', {}, el('td'), ...names.map((l) => Object.assign(el('th', { textContent: l }), { scope: 'col' }))),
    ),
    el(
      'tbody',
      {},
      ...list.map((row, i) => {
        const total = row.reduce((s, n) => s + n, 0),
          line = el('tr', {}, head(a.letters[i]));
        row.slice(0, names.length).forEach((n, j) => {
          const box = el('td', { className: n ? (i === j ? 'good' : 'wrong') : '' });
          if (n) {
            const b = el('button', { type: 'button', textContent: n });
            box.style.setProperty('--share', `${Math.round((n / total) * (i === j ? 100 : 40))}%`);
            b.title =
              b.ariaLabel = `${a.letters[i]} read as ${a.letters[j] ?? 'nothing, no hand was found'}: ${n} of ${total}`;
            b.onclick = () => pick(i, j, n, total, b);
            box.append(b);
          }
          line.append(box);
        });
        return line;
      }),
    ),
  );
  const wrong = list
    .flatMap((row, i) => row.map((n, j) => [a.letters[i], a.letters[j], n, i !== j]))
    .filter(([, , n, other]) => n && other)
    .sort((x, y) => y[2] - x[2]);
  $('mistakes').textContent = wrong.length
    ? `Mistakes: ${wrong.map(([x, y, n]) => (y ? `${x} read as ${y}, ${n}` : `${x} without a hand found, ${n}`)).join('; ')}.`
    : 'No mistakes.';
  const first = wrong[0] ?? [a.letters[0], a.letters[0]];
  const [i, j] = [a.letters.indexOf(first[0]), first[1] ? a.letters.indexOf(first[1]) : a.letters.length];
  pick(
    i,
    j,
    list[i][j],
    list[i].reduce((s, n) => s + n, 0),
  );
}
/** One cell of the grid, with a recorded hand from it. */
function pick(i, j, n, total, button) {
  $('grid').querySelector('[aria-pressed]')?.removeAttribute('aria-pressed');
  (button ?? $('grid').tBodies[0].rows[i].cells[j + 1].firstChild)?.setAttribute('aria-pressed', 'true');
  chosen = a.letters[i];
  const read = a.letters[j],
    who = $('who').value;
  $('cell-name').textContent = read ? `${chosen} read as ${read}` : `${chosen}, no hand found`;
  $('cell-count').textContent = `${n} of ${total} photos`;
  const example =
    $('version').value === 'new' &&
    examples.find((h) => h.letter === chosen && h.read === read && (who === 'all' || h.person === Number(who)));
  $('cell-hand').hidden = $('cell-scores').hidden = !example;
  $('cell-told').textContent = example
    ? `One of these hands, from volunteer ${example.person}. Drag it to turn it.`
    : read
      ? 'Recorded hands are kept for this version only.'
      : 'Without a hand there are no points to draw. These photos count as wrong.';
  if (!example) return;
  $('cell-hand').setAttribute('aria-label', `A recorded hand that shows ${chosen}. Turn it with the arrow keys.`);
  hand.yaw = hand.pitch = 0;
  hand.show(example.points);
  bars($('cell-scores'), reader.read(example.points).slice(0, 3));
}
$('who').onchange = $('version').onchange = grid;
$('cell-try').onclick = () => practise(chosen);
$('grid-csv').onclick = () => {
  const who = $('who').value,
    version = $('version').value,
    lines = [['shown', ...a.letters, 'no hand'], ...numbers(who, version).map((r, i) => [a.letters[i], ...r])];
  download(`grid-${who}-${version}.csv`, lines.map((l) => l.join(',')).join('\n') + '\n', 'text/csv');
};
try {
  [a, examples, reader] = await Promise.all([data('accuracy'), data('examples'), theReader()]);
  $('who').replaceChildren(
    ...Object.keys(a.people).map((p) => el('option', { value: p, textContent: `Volunteer ${p}` })),
    el('option', { value: 'all', textContent: 'All three together' }),
  );
  $('version').replaceChildren(
    ...Object.entries(NAMES).map(([value, textContent]) => el('option', { value, textContent })),
  );
  tables();
  grid();
} catch (e) {
  console.error(e);
  $('mistakes').textContent = 'The results could not be loaded.';
}
