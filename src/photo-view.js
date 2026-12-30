// Read a photo: one picture of a hand to a letter. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { detector, firstHand } from './detector.js';
import { bones, paint, pose } from './hand.js';
import { BONES } from './letters.js';
import { $, bars, data, el, percent, settings, theReader } from './page.js';
const LARGEST = 1600; // pixels: a bigger photo is made smaller first
const told = $('photo-told'),
  drop = $('drop'),
  canvas = $('photo-canvas');
let shown = null,
  turn = 0,
  examples = 0;

function result(list, note) {
  const [best, score] = list[0],
    sure = score >= settings().sure;
  $('photo-result').hidden = false;
  $('photo-letter').textContent = best;
  $('photo-score').textContent = sure
    ? `Score ${percent(score)}`
    : `Score only ${percent(score)}. That is below your lowest score, so do not rely on it.`;
  bars($('photo-top'), list.slice(0, 5));
  $('photo-note').textContent = note;
}
function clear(message) {
  shown = null;
  canvas.hidden = true;
  $('photo-result').hidden = true;
  drop.classList.remove('full');
  told.textContent = message;
}
export async function open(file) {
  const mine = ++turn;
  clear('Opening the picture.');
  let picture;
  try {
    picture = await createImageBitmap(file);
  } catch {
    if (mine === turn) clear('This file could not be opened as a picture. Try a JPEG, PNG or WebP file.');
    return;
  }
  const scale = Math.min(1, LARGEST / Math.max(picture.width, picture.height)),
    size = {
      width: Math.max(1, Math.round(picture.width * scale)),
      height: Math.max(1, Math.round(picture.height * scale)),
    };
  const plain = Object.assign(el('canvas'), size);
  plain.getContext('2d').drawImage(picture, 0, 0, size.width, size.height);
  picture.close();
  const draw = (hand) => {
    Object.assign(canvas, size).getContext('2d').drawImage(plain, 0, 0);
    if (hand) bones(canvas, hand.flat, BONES);
    canvas.hidden = false;
    drop.classList.add('full');
  };
  draw();
  told.textContent = 'Looking for a hand. The first time about 22 MB are loaded, which can take a while.';
  try {
    const [reader, finder] = await Promise.all([theReader(), detector('IMAGE')]);
    if (mine !== turn) return;
    const hand = firstHand(finder.detect(plain));
    if (!hand) {
      told.textContent =
        'No hand was found. The whole hand with the wrist should be in the picture, well lit and not too small.';
      return;
    }
    shown = () => draw(hand);
    draw(hand);
    told.textContent = 'The picture was read on this device.';
    result(
      reader.read(hand.world, hand.left),
      `Found as a ${hand.left ? 'left' : 'right'} hand${hand.left ? ', and mirrored before it was read' : ''}. J and Z are never an answer, because they need movement.`,
    );
  } catch (e) {
    if (mine !== turn) return;
    console.warn(e);
    told.textContent = 'The hand detector could not be loaded. Check your connection, then try again.';
  }
}
$('file').onchange = (e) => {
  if (e.target.files[0]) void open(e.target.files[0]);
  e.target.value = ''; // the same file can be chosen again
};
drop.addEventListener('dragover', (e) => {
  e.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer.files[0]) void open(e.dataTransfer.files[0]);
  else told.textContent = 'That was not a file. Save the picture first, then drop the file here.';
});
$('recorded').onclick = async () => {
  const mine = ++turn;
  try {
    const [reader, list] = await Promise.all([theReader(), data('examples')]);
    if (mine !== turn) return;
    // Starts with C, which the model reads wrong for one volunteer, and then goes through all of them.
    const from = list.findIndex((h) => h.person === 8 && h.letter === 'C' && h.read === 'C'),
      hand = list[(from + 7 * examples++) % list.length];
    const draw = () => {
      Object.assign(canvas, { width: 960, height: 720 });
      paint(canvas, pose(hand.points));
      canvas.hidden = false;
      drop.classList.add('full');
    };
    shown = draw;
    draw();
    told.textContent =
      'This is a recorded hand of a test volunteer, drawn from its 21 points. The photo itself is not included.';
    result(
      reader.read(hand.points),
      `Volunteer ${hand.person} was asked to show ${hand.letter}. Press the button again for another hand.`,
    );
  } catch (e) {
    console.warn(e);
    told.textContent = 'The recorded hands could not be loaded.';
  }
};
addEventListener('themechange', () => shown?.());
