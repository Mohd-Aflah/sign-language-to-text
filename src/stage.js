// The place where a hand is shown: the camera picture, or recorded hands. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { cameraProblem } from './camera.js';
import { detector, firstHand } from './detector.js';
import { between, bones, paint, pose, tones } from './hand.js';
import { BONES } from './letters.js';
import { el } from './page.js';
const MOVE = 420; // milliseconds from one recorded hand to the next

export class Stage {
  /** onHand(points or null, left, time) for every picture. onChange(mode, message) when the camera or a demo starts or stops. */
  constructor(root, { onHand, onChange }) {
    Object.assign(this, { root, onHand, onChange, mode: 'idle', run: 0, stream: null, still: null });
    this.video = el('video', { playsInline: true, muted: true, hidden: true });
    this.canvas = el('canvas');
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'The hand that is read');
    this.off = el('p', { textContent: 'The camera is off' });
    root.append(this.video, this.canvas, this.off, el('span', { textContent: '© Mohammed Aflah, support@aflah.xyz' }));
    for (const name of ['themechange', 'resize'])
      addEventListener(name, () => {
        this.colours = null;
        if (this.mode === 'idle') this.rest();
      });
    addEventListener('hashchange', () => this.mode !== 'idle' && !root.clientWidth && this.stop());
    addEventListener('pagehide', () => this.stop());
  }
  /** Shows one hand that does not move, when nothing else runs. */
  rest(points = this.still) {
    this.still = points;
    this.off.hidden = this.mode !== 'idle' || Boolean(points);
    if (this.mode !== 'idle') return;
    this.fit();
    if (points) this.paint(pose(points));
    // An empty stage is wiped, so that the last recorded hand does not stay under the words.
    else this.canvas.getContext('2d').clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
  fit() {
    const zoom = Math.min(2, devicePixelRatio),
      w = Math.round(this.root.clientWidth * zoom),
      h = Math.round(this.root.clientHeight * zoom);
    if (w && (this.canvas.width !== w || this.canvas.height !== h)) Object.assign(this.canvas, { width: w, height: h });
  }
  paint(hand) {
    this.colours ??= tones();
    paint(this.canvas, hand, this.colours);
  }
  change(mode, message) {
    this.mode = mode;
    this.root.classList.toggle('live', mode === 'camera');
    this.video.hidden = mode !== 'camera';
    this.off.hidden = mode === 'camera' || mode === 'recorded' || Boolean(this.still);
    this.off.textContent = mode === 'starting' ? 'Starting' : 'The camera is off';
    this.onChange(mode, message);
  }
  stop(message) {
    this.run++;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = this.video.srcObject = null;
    const was = this.mode;
    if (was === 'idle') return;
    this.change('idle', message);
    this.rest();
  }
  async camera() {
    this.stop();
    const run = this.run;
    this.change('starting', 'Starting the camera. The first time about 22 MB are loaded, which can take a while.');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      // Stopped or left while the browser was still asking: the camera must not stay on.
      if (run !== this.run) return void stream.getTracks().forEach((t) => t.stop());
      this.stream = this.video.srcObject = stream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (run === this.run) this.stop('The camera was disconnected or switched off.');
      });
      await this.video.play();
      const finder = await detector('VIDEO').catch((e) => {
        console.warn(e);
        throw Object.assign(new Error('detector'), { name: 'DetectorError' });
      });
      if (run !== this.run) return;
      this.change('camera', 'Hold a sign still until the bar is full.');
      this.watch(finder, run);
    } catch (e) {
      if (run !== this.run) return;
      this.stop(cameraProblem(e, { secure: isSecureContext, supported: Boolean(navigator.mediaDevices) }));
    }
  }
  watch(finder, run) {
    let last = -1;
    const next = () => {
      if (run !== this.run) return;
      const { video, canvas } = this;
      if (video.currentTime !== last && video.readyState >= 2) {
        last = video.currentTime;
        const time = performance.now(),
          hand = firstHand(finder.detectForVideo(video, time));
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)
          Object.assign(canvas, { width: video.videoWidth, height: video.videoHeight });
        canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
        if (hand) bones(canvas, hand.flat, BONES);
        this.onHand(hand?.world ?? null, hand?.left ?? false, time);
      }
      requestAnimationFrame(next);
    };
    next();
  }
  /** Shows recorded hands one after the other. They are read in the same way as the camera picture. */
  play(hands, hold, message, end) {
    this.stop();
    const run = this.run,
      each = MOVE + hold + 500,
      start = performance.now();
    this.change('recorded', message);
    this.fit();
    let last = pose(this.still ?? hands[0]);
    const poses = hands.map((p) => pose(p));
    const next = (now) => {
      if (run !== this.run) return;
      const time = Math.max(0, now - start),
        k = Math.floor(time / each),
        at = time % each,
        there = at > MOVE,
        part = Math.min(1, at / MOVE);
      if (k >= hands.length) return this.stop(end);
      this.paint(between(last, poses[k], part * part * (3 - 2 * part)));
      this.onHand(there ? hands[k] : null, false, now);
      if (there) last = poses[k];
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  }
}
