// Learn: all letters, one letter that can be turned, and a word as a row of hands. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { Turnable, paint, pose, tones } from './hand.js';
import { $, data, el, practise, viewing } from './page.js';
import { SIGNS } from './signs.js';
const LETTERS = Object.keys(SIGNS),
  hand = new Turnable($('turn'));
let guide,
  accuracy,
  letter = null;

/** A small drawing of one letter. */
function picture(l, size = 220) {
  const c = el('canvas', { width: size, height: size });
  c.dataset.letter = l;
  c.setAttribute('aria-hidden', 'true');
  return c;
}
function paintAll(root) {
  const colours = tones();
  for (const c of root.querySelectorAll('canvas[data-letter]')) paint(c, pose(guide[c.dataset.letter]), colours);
}
const missing = (l) =>
  el('span', { className: 'gone' }, el('small', { textContent: 'Needs movement' }), el('b', { textContent: l }));

function chart() {
  $('chart').replaceChildren(
    ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((l) => {
      if (!guide[l]) return el('li', {}, missing(l));
      const b = el('button', { type: 'button' }, picture(l), el('b', { textContent: l }));
      b.setAttribute('aria-label', `The letter ${l}`);
      b.onclick = () => go(l);
      return el('li', {}, b);
    }),
  );
  paintAll($('chart'));
}
function word() {
  const list = [...$('word').value.toUpperCase()].filter((l) => /[A-Z ]/.test(l)).slice(0, 24);
  $('word-hands').replaceChildren(
    ...list.map((l) =>
      l === ' '
        ? el('li', { className: 'blank' })
        : el('li', {}, guide[l] ? el('span', {}, picture(l, 180), el('b', { textContent: l })) : missing(l)),
    ),
  );
  paintAll($('word-hands'));
}
/** What the test photos say about this letter: counted by training/measure.mjs. */
function measured(l) {
  const at = LETTERS.indexOf(l),
    people = Object.entries(accuracy.people),
    row = (version) =>
      people.reduce((sum, [, p]) => sum.map((n, i) => n + p.grid[version][at][i]), Array(LETTERS.length + 1).fill(0)),
    now = row('new'),
    before = row('first'),
    all = now.reduce((a, b) => a + b, 0),
    wrong = (list) =>
      list
        .map((n, i) => [LETTERS[i] ?? 'no hand found', n])
        .filter(([other, n]) => n && other !== l)
        .sort((a, b) => b[1] - a[1])
        .map(([other, n]) => `${other} (${n})`)
        .join(', ') || 'nothing else';
  $('letter-share').textContent =
    `The model read ${now[at]} of ${all} photos of ${l} correctly. They show the hands of three test volunteers.`;
  $('letter-facts').replaceChildren(
    ...[
      ['Read as something else', wrong(now)],
      ['The first version read it as', wrong(before)],
      [
        'Closest other letters',
        Object.entries(accuracy.second[l])
          .slice(0, 3)
          .map(([other, n]) => `${other} (${n})`)
          .join(', '),
      ],
    ].map(([name, value]) => el('div', {}, el('dt', { textContent: name }), el('dd', { textContent: value }))),
  );
  $('rival-hands').replaceChildren(
    ...Object.keys(accuracy.second[l])
      .slice(0, 3)
      .map((other) => {
        const b = el('button', { type: 'button' }, picture(other), el('b', { textContent: other }));
        b.setAttribute('aria-label', `The letter ${other}`);
        b.onclick = () => go(other);
        return el('li', {}, b);
      }),
  );
  paintAll($('rival-hands'));
}
/** Shows one letter, or the chart when l is null. */
function show(l) {
  letter = l;
  $('all-letters').hidden = Boolean(l);
  $('one-letter').hidden = !l;
  if (!l) return void (chart(), word());
  $('letter-name').textContent = `The letter ${l}`;
  $('letter-how').textContent = SIGNS[l];
  $('turn').setAttribute('aria-label', `A hand that shows ${l}. ${SIGNS[l]} Turn it with the arrow keys.`);
  hand.yaw = hand.pitch = 0;
  hand.show(guide[l]);
  measured(l);
  const at = LETTERS.indexOf(l);
  $('before').textContent = `Previous: ${LETTERS.at(at - 1)}`;
  $('after').textContent = `Next: ${LETTERS[(at + 1) % LETTERS.length]}`;
}
/** The back button of the browser leads from a letter to the one before it, and then to the chart. */
function go(l) {
  history.pushState({ letter: l }, '', '#learn');
  show(l);
  scrollTo(0, 0);
  if (l) $('letter-name').focus();
}
addEventListener('popstate', () => guide && viewing('learn') && show(history.state?.letter ?? null));
/** The menu always leads to the chart, also from the page of a letter. */
document.addEventListener('click', (e) => {
  if (!e.target.closest('a[data-for="learn"]')) return;
  setTimeout(() => {
    history.replaceState(null, '');
    if (guide) show(null);
  });
});
$('before').onclick = () => go(LETTERS.at(LETTERS.indexOf(letter) - 1));
$('after').onclick = () => go(LETTERS[(LETTERS.indexOf(letter) + 1) % LETTERS.length]);
$('to-chart').onclick = () => go(null);
$('try-letter').onclick = () => practise(letter);
$('front').onclick = () => hand.turn(0, 0);
$('side-on').onclick = () => hand.turn(Math.PI / 2, 0);
$('behind').onclick = () => hand.turn(Math.PI, 0);
$('left-hand').onchange = (e) => {
  hand.left = e.target.checked;
  hand.draw();
};
$('word').oninput = word;
addEventListener('themechange', () => guide && ['chart', 'word-hands', 'rival-hands'].forEach((id) => paintAll($(id))));
try {
  [guide, accuracy] = await Promise.all([data('guide'), data('accuracy')]);
  show(viewing('learn') ? (history.state?.letter ?? null) : null);
} catch (e) {
  console.error(e);
  $('chart').replaceChildren(el('li', { textContent: 'The drawings could not be loaded.' }));
}
