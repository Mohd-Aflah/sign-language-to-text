// Spell: from the camera or recorded hands to text. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { Speller } from './letters.js';
import { $, DEFAULTS, bars, data, download, memory, percent, settings, theReader } from './page.js';
import { Stage } from './stage.js';
const text = $('text'),
  told = $('spell-told'),
  speller = new Speller();
let reader, guide;

function tune(values) {
  Object.assign(speller, values);
  $('hold-time').value = values.hold;
  $('lowest').value = Math.round(values.sure * 100);
  $('hold-told').textContent = `${(values.hold / 1000).toFixed(1)} seconds`;
  $('lowest-told').textContent = `${Math.round(values.sure * 100)}%`;
}
tune(settings());
const keep = () => {
  const values = { hold: Number($('hold-time').value), sure: Number($('lowest').value) / 100 };
  tune(values);
  memory.set('spelling', values);
};
$('hold-time').oninput = $('lowest').oninput = keep;
$('usual').onclick = () => {
  tune(DEFAULTS);
  memory.drop('spelling');
};

/** One reading: shows the letter with its rivals, and types it when it was held long enough. */
export function step(world, left, time) {
  const list = world ? reader.read(world, left) : [],
    best = list[0],
    sure = best && best[1] >= speller.sure,
    typed = speller.update(best?.[0], best?.[1] ?? 0, time);
  $('letter').textContent = sure ? best[0] : '–';
  $('score').textContent = !best
    ? 'No hand in the picture'
    : sure
      ? `Score ${percent(best[1])}`
      : `Not sure: ${best[0]} scores only ${percent(best[1])}`;
  $('held').value = speller.progress(time);
  bars($('rivals'), list.slice(1, 3));
  if (typed) {
    text.value = speller.text;
    told.textContent = `Typed ${typed}. Lower your hand to type the same letter again.`;
  }
}
function still() {
  $('letter').textContent = '–';
  $('score').textContent = 'Nothing is being read';
  $('held').value = 0;
  $('rivals').replaceChildren();
  speller.now = null;
  speller.typed = false;
}
const stage = new Stage($('spell-stage'), {
  onHand: step,
  onChange(mode, message) {
    if (message) told.textContent = message;
    $('camera').textContent = mode === 'camera' || mode === 'starting' ? 'Stop camera' : 'Start camera';
    $('demo').textContent = mode === 'recorded' ? 'Stop demo' : 'Watch a demo';
    if (mode === 'idle') still();
  },
});
$('camera').onclick = () => {
  if (stage.mode === 'camera' || stage.mode === 'starting') return stage.stop('The camera is off.');
  still();
  void stage.camera();
};
$('demo').onclick = () => {
  if (stage.mode === 'recorded') return stage.stop('The demo was stopped.');
  still();
  speller.text = text.value;
  speller.space();
  text.value = speller.text;
  stage.play(
    [...'HELLO'].map((l) => guide[l]),
    speller.hold,
    'This spells HELLO with recorded hand points from the training photos, read by the same model.',
    'That was the demo. Now try it with your own hand.',
  );
};

text.oninput = () => (speller.text = text.value);
const edit = (change) => () => {
  speller.text = text.value;
  change();
  text.value = speller.text;
};
$('space').onclick = edit(() => speller.space());
$('back').onclick = edit(() => speller.back());
$('clear').onclick = edit(() => speller.clear());
for (const l of ['J', 'Z']) $(`add-${l}`).onclick = edit(() => (speller.text += l));
const words = (act) => () => {
  const t = text.value.trim();
  if (t) act(t);
  else told.textContent = 'There is no text yet.';
};
$('copy').onclick = words(async (t) => {
  try {
    await navigator.clipboard.writeText(t);
    told.textContent = 'The text is copied.';
  } catch {
    text.select();
    told.textContent = 'This browser does not allow copying here. The text is selected, so you can copy it yourself.';
  }
});
$('save').onclick = words((t) => {
  download('spelled.txt', t + '\n');
  told.textContent = 'The text is saved as spelled.txt.';
});
if ('speechSynthesis' in window) {
  speechSynthesis.getVoices(); // some browsers load their voices only after they were asked for
  $('speak').onclick = words((t) => {
    // Only voices on this device: others send the text to a server.
    const voices = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.startsWith('en'));
    if (!voices.length)
      return void (told.textContent = 'There is no English voice on this device, so nothing was read aloud.');
    const speech = new SpeechSynthesisUtterance(t.toLowerCase());
    speech.voice = voices.find((v) => v.default) ?? voices[0];
    speech.lang = speech.voice.lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(speech);
    told.textContent = 'Reading the text aloud.';
  });
} else $('speak').hidden = true;
addEventListener('hashchange', () => tune(settings())); // practice uses the same settings
$('camera').disabled = $('demo').disabled = true;
try {
  [reader, guide] = await Promise.all([theReader(), data('guide')]);
  $('camera').disabled = $('demo').disabled = false;
  stage.rest(guide.L);
  still();
} catch (e) {
  console.error(e);
  told.textContent = 'The model could not be loaded. If you opened the file directly, start a local web server first.';
}
