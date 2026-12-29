// Sign Language to Text. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { BONES, Reader, Speller } from './letters.js';
const $ = (id) => document.getElementById(id),
  video = $('video'),
  canvas = $('draw'),
  g = canvas.getContext('2d'),
  json = async (u) => {
    const r = await fetch(new URL(u, import.meta.url));
    if (!r.ok) throw new Error(u);
    return r.json();
  };
let mode = 'idle',
  token = 0,
  stream = null,
  model = null,
  reader,
  guide;
const speller = new Speller();
// The 21 points centred in a unit square and mirrored, because people see themselves mirrored in the camera picture.
const flat = (p) => {
  const xs = p.map((q) => q[0]),
    ys = p.map((q) => q[1]),
    l = Math.min(...xs),
    t = Math.min(...ys),
    w = Math.max(...xs) - l,
    h = Math.max(...ys) - t,
    s = Math.max(w, h) * 1.35;
  return p.map((q) => [0.5 - (q[0] - l - w / 2) / s, (q[1] - t - h / 2) / s + 0.5, q[2]]);
};
const FINGERS = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
  ],
  PALM = [0, 1, 5, 9, 13, 17],
  TONES = ['#ffb59f', '#ffe08a', '#ff9d80', '#ffd0c2', '#ffc13b'],
  depth = (p, i) => i.reduce((a, k) => a + p[k][2], 0) / i.length;
/** The drawn hand: palm and five fingers, furthest away first, each with a dark edge so crossed fingers stay readable. */
function hand(c, p, size, tones, edge) {
  const line = (i) => {
    c.beginPath();
    i.forEach((k, n) => c[n ? 'lineTo' : 'moveTo'](p[k][0] * size, p[k][1] * size));
  };
  c.lineCap = c.lineJoin = 'round';
  const parts = [[PALM, tones[2]], ...FINGERS.map((f, i) => [f, tones[i]])].sort(
    (a, b) => depth(p, b[0]) - depth(p, a[0]),
  );
  for (const [i, tone] of parts) {
    const palm = i === PALM,
      w = size * (palm ? 0.07 : 0.068);
    for (const [col, wide] of [
      [edge, w + size * 0.022],
      [tone, w],
    ]) {
      c.strokeStyle = c.fillStyle = col;
      c.lineWidth = wide;
      line(i);
      if (palm) {
        c.closePath();
        c.fill();
      }
      c.stroke();
    }
  }
}
function draw(p) {
  const w = canvas.width,
    h = canvas.height;
  g.clearRect(0, 0, w, h);
  if (!p) return;
  if (mode !== 'camera') return hand(g, p, w, TONES, '#251a4d');
  g.lineCap = 'round';
  g.strokeStyle = '#ffcf33';
  g.lineWidth = Math.min(w, h) / 80;
  for (const [a, b] of BONES) {
    g.beginPath();
    g.moveTo(p[a][0] * w, p[a][1] * h);
    g.lineTo(p[b][0] * w, p[b][1] * h);
    g.stroke();
  }
}
function step(world, left, t) {
  const best = world ? reader.read(world, left)[0] : null,
    typed = speller.update(best?.[0], best?.[1] ?? 0, t);
  $('letter').textContent = best && best[1] >= speller.sure ? best[0] : '–';
  $('hold').firstChild.style.width = speller.progress(t) * 100 + '%';
  for (const f of $('hands').children) f.className = f.dataset.l === speller.now ? 'hot' : '';
  if (typed) {
    $('text').value = speller.text;
    $('msg').textContent = `Typed ${typed}. Lower your hand to repeat a letter.`;
  }
}
const rest = () => {
  if (guide) draw(flat(guide.A));
};
function stop() {
  token++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  mode = 'idle';
  video.hidden = true;
  $('stage').className = '';
  $('cam').textContent = 'Start camera';
  $('cam').disabled = false;
  $('demo').textContent = 'Watch HELLO';
  canvas.width = canvas.height = 720;
  $('hold').firstChild.style.width = 0;
  speller.now = null;
  speller.typed = false;
  $('letter').textContent = 'A';
  for (const f of $('hands').children) f.className = '';
  rest();
}
export async function detector() {
  if (model) return model;
  const m = await import('../vendor/mediapipe/vision_bundle.mjs'),
    base = new URL('../vendor/mediapipe/', import.meta.url).href,
    files = { wasmLoaderPath: base + 'vision_wasm_internal.js', wasmBinaryPath: base + 'vision_wasm_internal.wasm' },
    opt = (delegate) => ({
      baseOptions: { modelAssetPath: base + 'hand_landmarker.task', delegate },
      runningMode: 'VIDEO',
      numHands: 1,
    });
  model = await m.HandLandmarker.createFromOptions(files, opt('CPU'));
  return model; /* The graphics card is a little faster per frame, but its first frame can freeze the page for 20 seconds. */
}
$('cam').onclick = async () => {
  if (mode === 'camera') return stop();
  if (mode === 'demo') stop();
  const id = ++token;
  $('cam').disabled = true;
  $('msg').textContent = 'Starting the camera. The first time takes a few seconds.';
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    const d = await detector();
    if (id !== token) return;
    mode = 'camera';
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    video.hidden = false;
    $('stage').className = 'mirror';
    $('cam').textContent = 'Stop camera';
    $('cam').disabled = false;
    $('msg').textContent = 'Hold a sign still until the bar fills.';
    let was = -1;
    const loop = () => {
      if (id !== token) return;
      if (video.currentTime !== was && video.readyState >= 2) {
        was = video.currentTime;
        const t = performance.now(),
          r = d.detectForVideo(video, t),
          w = r.worldLandmarks[0];
        draw(r.landmarks[0]?.map((q) => [q.x, q.y]));
        step(
          w?.map((q) => [q.x, q.y, q.z]),
          r.handedness[0]?.[0].categoryName === 'Left',
          t,
        );
      }
      requestAnimationFrame(loop);
    };
    loop();
  } catch (e) {
    console.warn(e);
    stop();
    $('msg').textContent = !navigator.mediaDevices
      ? 'The camera needs a secure address. Use https or localhost.'
      : e.name === 'NotAllowedError'
        ? 'The camera is blocked. Allow it in your browser, then start again.'
        : e.name === 'NotFoundError'
          ? 'No camera was found. Watch HELLO to see how it works.'
          : 'The camera could not start. Close other apps that use it, then try again.';
  }
};
$('demo').onclick = () => {
  if (mode === 'demo') return stop();
  if (mode === 'camera') stop();
  const id = ++token,
    word = 'HELLO',
    each = 1700;
  mode = 'demo';
  speller.text = $('text').value;
  speller.space();
  $('demo').textContent = 'Stop';
  $('msg').textContent = 'These are real hand points from the training photos, read by the same model.';
  const start = performance.now();
  let last = guide.A;
  const loop = (now) => {
    if (id !== token) return;
    const t = Math.max(0, now - start),
      k = Math.floor(t / each),
      at = t % each,
      up = at > 380;
    if (k >= word.length) {
      stop();
      $('msg').textContent = 'Now try it with your own hand.';
      return;
    }
    const to = guide[word[k]],
      m = Math.min(1, at / 380),
      a = flat(last),
      b = flat(to);
    draw(a.map((q, i) => q.map((v, c) => v + (b[i][c] - v) * m * m * (3 - 2 * m))));
    step(up ? to : null, false, now);
    if (up) last = to;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
$('text').oninput = () => (speller.text = $('text').value);
const edit = (f) => () => {
  speller.text = $('text').value;
  speller[f]();
  $('text').value = speller.text;
};
$('space').onclick = edit('space');
$('back').onclick = edit('back');
$('speak').onclick = () => {
  const t = $('text').value.trim();
  if (!t) {
    $('msg').textContent = 'There is no text to read yet.';
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t.toLowerCase());
  u.lang = 'en';
  speechSynthesis.speak(u);
};
if (!('speechSynthesis' in window)) $('speak').hidden = true;
addEventListener('pagehide', () => stream?.getTracks().forEach((t) => t.stop()));
try {
  const [info, gd] = await Promise.all([json('../model/letters.json'), json('../model/guide.json')]);
  reader = new Reader(info);
  guide = gd;
  for (const [l, p] of Object.entries(guide)) {
    const f = document.createElement('figure'),
      c = document.createElement('canvas');
    c.width = c.height = 220;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', `Hand shape for ${l}`);
    hand(c.getContext('2d'), flat(p), 220, Array(5).fill('#fff'), '#251a4d');
    f.dataset.l = l;
    f.append(c, l);
    $('hands').append(f);
  }
  for (const [person, r] of Object.entries(info.test.people)) {
    const row = $('people').insertRow(),
      share = (model) => `${((model.right / r.photos) * 100).toFixed(1)}%`;
    row.append(document.createElement('th'));
    row.firstChild.textContent = `Volunteer ${person}`;
    for (const model of [r.first, r.new]) row.insertCell().textContent = share(model);
  }
  rest();
} catch (e) {
  console.error(e);
  $('msg').textContent =
    'The model could not be loaded. If you opened the file directly, start a local web server first.';
  $('cam').disabled = $('demo').disabled = true;
}
