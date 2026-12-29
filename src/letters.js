// Turns 21 hand points into a letter, and letters into text. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
export const BONES = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [0, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [0, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];
const TIPS = [4, 8, 12, 16, 20],
  gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Bone directions and fingertip distances. The same sums as features() in training/train.py. */
export function features(p) {
  const size = Math.max(gap(p[9], p[0]), 1e-6),
    q = p.map((v) => v.map((c, i) => (c - p[0][i]) / size)),
    out = [];
  for (const [i, j] of BONES) {
    const d = q[j].map((c, k) => c - q[i][k]),
      l = Math.max(Math.hypot(...d), 1e-12);
    out.push(...d.map((c) => c / l));
  }
  for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) out.push(gap(q[TIPS[i]], q[TIPS[j]]));
  for (let i = 0; i < 5; i++) for (const k of [0, 5, 9, 13, 17]) out.push(gap(q[TIPS[i]], q[k]));
  return out;
}
export class Reader {
  constructor(info) {
    this.info = info;
    let n = 95;
    for (const l of info.layers) {
      if (l.w.some((r) => r.length !== n) || l.b.length !== l.w.length) throw new Error('The model does not fit');
      n = l.w.length;
    }
    if (n !== info.letters.length) throw new Error('The model does not fit');
  }
  /** points: 21 arrays of x, y, z. Left hands are mirrored first. Returns [letter, score] pairs, best first. */
  read(points, left = false) {
    let x = features(left ? points.map(([a, b, c]) => [-a, b, c]) : points);
    this.info.layers.forEach((l, i) => {
      x = l.w.map((r, k) => r.reduce((s, w, j) => s + w * x[j], l.b[k]));
      if (i < this.info.layers.length - 1) x = x.map((v) => Math.max(0, v));
    });
    const top = Math.max(...x),
      e = x.map((v) => Math.exp(v - top)),
      sum = e.reduce((a, v) => a + v, 0);
    return e.map((v, i) => [this.info.letters[i], v / sum]).sort((a, b) => b[1] - a[1]);
  }
}
/** Types a letter once it has been held steady. Lower the hand, or change the sign, before typing the same letter again. */
export class Speller {
  constructor(hold = 900, sure = 0.6) {
    Object.assign(this, { hold, sure, text: '', now: null, since: 0, seen: 0, typed: false });
  }
  update(letter, score, time) {
    if (!letter || score < this.sure) {
      if (time - this.seen > 250) {
        this.now = null;
        this.typed = false;
      }
      return null;
    }
    this.seen = time;
    if (letter !== this.now) {
      this.now = letter;
      this.since = time;
      this.typed = false;
      return null;
    }
    if (!this.typed && time - this.since >= this.hold) {
      this.typed = true;
      this.text += letter;
      return letter;
    }
    return null;
  }
  progress(time) {
    return this.typed ? 1 : this.now ? Math.min(1, (time - this.since) / this.hold) : 0;
  }
  space() {
    if (this.text && !this.text.endsWith(' ')) this.text += ' ';
  }
  back() {
    this.text = [...this.text].slice(0, -1).join('');
  }
  clear() {
    this.text = '';
  }
}
