// Practice: asks for a letter or a word and checks the answer. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { $, data, el, memory, percent, settings, theReader } from './page.js';
import { Drill, LETTERS, nextLetter, nextWord, record } from './practice.js';
import { paint, pose } from './hand.js';
import { Stage } from './stage.js';
const told = $('practice-told'),
  valid = (r) => r && typeof r === 'object' && !Array.isArray(r);
let reader,
  guide,
  accuracy,
  drill,
  chosen = null, // a letter that Learn or Accuracy asked for
  waiting = 0,
  results = memory.get('practice', {});
if (!valid(results)) results = {};

const kind = () => document.querySelector('input[name="ask"]:checked').value;
/** The model itself is weak for some letters. Then a wrong answer may be its mistake. */
function fair(letter) {
  const at = LETTERS.indexOf(letter),
    rows = Object.values(accuracy.people).map((p) => p.grid.new[at]),
    all = rows.flat().reduce((a, b) => a + b, 0),
    right = rows.reduce((s, r) => s + r[at], 0);
  return right / all < 0.95
    ? `The model read only ${right} of ${all} test photos of ${letter} correctly, so a wrong answer can be its own mistake. Skip the letter if you are sure.`
    : '';
}
function table() {
  const asked = LETTERS.filter((l) => results[l]?.asked);
  $('practice-table').replaceChildren(
    ...LETTERS.map((l) => {
      const r = results[l],
        share = r?.asked ? r.right / r.asked : null,
        fill = el('i');
      fill.style.width = `${(share ?? 0) * 100}%`;
      return el(
        'li',
        {},
        el('b', { textContent: l }),
        el('span', {}, fill),
        el('em', { textContent: r?.asked ? `${r.right} of ${r.asked}` : 'not yet' }),
      );
    }),
  );
  const sum = (key) => asked.reduce((s, l) => s + results[l][key], 0);
  $('practice-sum').textContent = asked.length
    ? `${sum('right')} of ${sum('asked')} letters were right at the first try, ${percent(sum('right'), sum('asked'))}. ${asked.length} of 24 letters were asked so far.`
    : 'Nothing was practised yet. A letter counts as right when you hold it without holding another one first.';
  $('forget').disabled = !asked.length;
}
function question() {
  const list = [...drill.target].map((l, i) => {
    const s = el('span', { textContent: l });
    s.className = i < drill.place ? 'done' : i === drill.place ? 'now' : '';
    return s;
  });
  $('asked').replaceChildren(...list);
  $('asked').setAttribute('aria-label', [...drill.target].join(' '));
  $('hint').hidden = true;
  $('show-hint').textContent = 'Show the sign';
  $('fair').textContent = drill.done ? '' : fair(drill.wanted);
}
function ask(message) {
  clearTimeout(waiting);
  waiting = 0;
  const last = drill?.target,
    before = drill?.done ? last.at(-1) : null;
  drill = new Drill(chosen ?? (kind() === 'word' ? nextWord(results, last) : nextLetter(results, last)), {
    ...settings(),
    before,
  });
  chosen = null;
  question();
  if (message) told.textContent = message;
}
/** One reading of the hand, from the camera or from a recorded hand. */
export function step(world, left, time) {
  const best = world ? reader.read(world, left)[0] : null,
    { sure } = drill.speller;
  $('seen-now').textContent = !best
    ? 'No hand in the picture'
    : best[1] >= sure
      ? `Reads ${best[0]}, score ${percent(best[1])}`
      : `Not sure: ${best[0]} scores only ${percent(best[1])}`;
  const answer = drill.update(best?.[0], best?.[1] ?? 0, time);
  $('practice-held').value = waiting ? 1 : drill.progress(time);
  if (!answer) return;
  const example = stage.mode === 'recorded';
  if (answer.counts && !example) {
    results = record(results, answer.asked, answer.right);
    memory.set('practice', results);
    table();
  }
  if (!answer.right) {
    told.textContent = `That was read as ${answer.got}, not ${answer.asked}. Change your hand and hold it again.`;
    return;
  }
  question();
  if (!answer.done) {
    const twice = drill.wanted === answer.asked;
    told.textContent = `${answer.asked} is right. ${twice ? `Lower your hand, then show ${drill.wanted} again.` : `Now ${drill.wanted}.`}`;
    return;
  }
  told.textContent = `${drill.target} is right.`;
  if (!example)
    waiting = setTimeout(() => stage.mode === 'camera' && ask('Next one. Hold the sign until the bar is full.'), 1200);
}
const stage = new Stage($('practice-stage'), {
  onHand: (...reading) => step(...reading),
  onChange(mode, message) {
    if (message) told.textContent = message;
    $('practice-camera').textContent = mode === 'camera' || mode === 'starting' ? 'Stop camera' : 'Start camera';
    $('example').textContent = mode === 'recorded' ? 'Stop example' : 'Watch an example';
    if (mode !== 'idle') return;
    $('seen-now').textContent = 'Nothing is being read';
    $('practice-held').value = 0;
    if (drill) restart();
  },
});
/** The same question again from its beginning. */
function restart() {
  clearTimeout(waiting);
  waiting = 0;
  drill = new Drill(drill.target, settings());
  question();
}
$('practice-camera').onclick = () => {
  if (stage.mode === 'camera' || stage.mode === 'starting') return stage.stop('The camera is off.');
  restart();
  void stage.camera();
};
$('example').onclick = () => {
  if (stage.mode === 'recorded') return stage.stop('The example was stopped.');
  stage.stop();
  restart();
  stage.play(
    [...drill.target].map((l) => guide[l]),
    drill.speller.hold,
    'This is a recorded hand from the training photos. It does not count in your results.',
    'That was the example. Now start the camera and try it yourself.',
  );
};
$('skip').onclick = () => {
  if (stage.mode === 'recorded') stage.stop();
  ask('Skipped. A skipped letter does not count.');
};
$('show-hint').onclick = () => {
  const open = $('hint').hidden;
  $('hint').hidden = !open;
  $('show-hint').textContent = open ? 'Hide the sign' : 'Show the sign';
  if (open && drill.wanted) {
    paint($('hint'), pose(guide[drill.wanted]));
    $('hint').setAttribute('aria-label', `A hand that shows ${drill.wanted}`);
  }
};
for (const radio of document.querySelectorAll('input[name="ask"]'))
  radio.onchange = () => {
    if (stage.mode === 'recorded') stage.stop();
    ask('Hold the sign until the bar is full.');
  };
$('forget').onclick = () => {
  if (!confirm('Forget all practice results in this browser?')) return;
  results = {};
  memory.drop('practice');
  table();
  told.textContent = 'All practice results are forgotten.';
};
addEventListener('practise', (e) => {
  chosen = e.detail;
  document.querySelector('input[name="ask"][value="letter"]').checked = true;
  if (drill) ask(`Show the letter ${e.detail}. Start the camera first.`);
});
addEventListener(
  'themechange',
  () => !$('hint').hidden && drill?.wanted && paint($('hint'), pose(guide[drill.wanted])),
);
$('practice-camera').disabled = $('example').disabled = true;
try {
  [reader, guide, accuracy] = await Promise.all([theReader(), data('guide'), data('accuracy')]);
  $('practice-camera').disabled = $('example').disabled = false;
  table();
  ask();
} catch (e) {
  console.error(e);
  told.textContent = 'The model could not be loaded. If you opened the file directly, start a local web server first.';
}
