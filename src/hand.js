// Draws a hand from 21 points, so that it can be turned. No graphics library. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import { css } from './page.js';
const FINGERS = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [17, 18, 19, 20],
  ],
  // The detector gives one point for the wrist. 21 and 22 are its two sides, added here for the drawing only.
  PALM = [
    [21, 1, 5],
    [21, 5, 9],
    [21, 9, 22],
    [22, 9, 13],
    [22, 13, 17],
  ],
  RODS = [
    [21, 1],
    [1, 5],
    [5, 9],
    [9, 13],
    [13, 17],
    [17, 22],
    [22, 21],
    [21, 5],
    [21, 9],
    [22, 9],
    [22, 13],
  ],
  // How thick each finger is, as a share of the palm length.
  THICK = [0.105, 0.092, 0.095, 0.09, 0.08],
  LIGHT = [-0.38, -0.58, -0.72];

/**
 * Turns the hand and puts it in a square from 0 to 1. The picture is mirrored, as people see themselves in the camera.
 * yaw and pitch are angles. With `steady` the size stays the same while the hand is turned.
 */
export function pose(found, { yaw = 0, pitch = 0, left = false, steady = false } = {}) {
  const across = found[5].map((v, k) => v - found[17][k]),
    length = Math.hypot(...found[9].map((v, k) => v - found[0][k])),
    half = (length * 0.2) / Math.max(Math.hypot(...across), 1e-9),
    points = [...found, ...[half, -half].map((side) => found[0].map((v, k) => v + across[k] * side))];
  const middle = [0, 1, 2].map(
      (k) => (Math.min(...points.map((p) => p[k])) + Math.max(...points.map((p) => p[k]))) / 2,
    ),
    palm = length,
    [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const turned = points.map((p) => {
    const x = (p[0] - middle[0]) * (left ? 1 : -1),
      y = p[1] - middle[1],
      z = p[2] - middle[2],
      depth = z * cy - x * sy;
    return [x * cy + z * sy, y * cp - depth * sp, y * sp + depth * cp];
  });
  let scale,
    mid = [0, 0];
  if (steady) scale = 0.5 / (Math.max(...turned.map((p) => Math.hypot(...p))) + palm * 0.14);
  else {
    const side = [0, 1].map((k) => {
      const list = turned.map((p) => p[k]);
      mid[k] = (Math.min(...list) + Math.max(...list)) / 2;
      return Math.max(...list) - Math.min(...list);
    });
    scale = 1 / (Math.max(...side) + palm * 0.28);
  }
  return {
    points: turned.map(([x, y, z]) => [(x - mid[0]) * scale + 0.5, (y - mid[1]) * scale + 0.5, z * scale]),
    palm: palm * scale,
  };
}
/** A hand on the way from one pose to another. */
export const between = (a, b, part) => ({
  points: a.points.map((p, i) => p.map((v, k) => v + (b.points[i][k] - v) * part)),
  palm: a.palm + (b.palm - a.palm) * part,
});

const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
probe.canvas.width = probe.canvas.height = 1;
/** Any CSS colour as red, green and blue. */
function rgb(colour) {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = colour;
  probe.fillRect(0, 0, 1, 1);
  return probe.getImageData(0, 0, 1, 1).data;
}
/** The colours of the theme: skin, thumb and edge. The light always falls on the brighter one. */
export function tones() {
  const bright = (c) => c[0] + c[1] + c[2],
    pair = (a, b) => [rgb(css(a)), rgb(css(b))].sort((x, y) => bright(x) - bright(y)),
    [dark, light] = pair('--soft', '--surface');
  return { dark, light, thumb: rgb(css('--brand')), edge: pair('--ink', '--page')[0] };
}

/** Fills the depth, brightness and part of every pixel that a rounded rod covers. All sizes are in pixels. */
function rod(buffer, size, a, b, r, part) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    length = d[0] ** 2 + d[1] ** 2 + d[2] ** 2,
    flat = length - d[2] ** 2,
    near = a[2] < b[2] ? a : b;
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)),
    x1 = Math.min(size - 1, Math.ceil(Math.max(a[0], b[0]) + r)),
    y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)),
    y1 = Math.min(size - 1, Math.ceil(Math.max(a[1], b[1]) + r));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const ox = x - a[0],
        oy = y - a[1];
      let z,
        along,
        end = near; // a rod that points at the reader shows only its nearer end
      if (flat > length * 1e-6) {
        const dot = d[0] * ox + d[1] * oy, // along the rod, at depth 0 measured from a
          n = -dot * d[2],
          c = length * (ox * ox + oy * oy) - dot * dot - r * r * length,
          h = n * n - flat * c;
        if (h < 0) continue;
        z = (-n - Math.sqrt(h)) / flat;
        along = (dot + z * d[2]) / length;
        end = along <= 0 ? a : along >= 1 ? b : null;
      }
      if (end) {
        const ex = x - end[0],
          ey = y - end[1],
          h = r * r - ex * ex - ey * ey;
        if (h < 0) continue;
        z = end[2] - a[2] - Math.sqrt(h);
        along = end === b ? 1 : 0;
      }
      const i = y * size + x,
        depth = z + a[2];
      if (depth >= buffer.depth[i]) continue;
      const nx = (ox - along * d[0]) / r,
        ny = (oy - along * d[1]) / r,
        nz = (z - along * d[2]) / r;
      buffer.depth[i] = depth;
      buffer.bright[i] = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      buffer.part[i] = part;
    }
}
/** The flat of the palm: one triangle, seen from the front. */
function sheet(buffer, size, a, b, c, r, part) {
  const u = b.map((v, k) => v - a[k]),
    v = c.map((w, k) => w - a[k]);
  let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const l = Math.hypot(...n) || 1;
  n = n.map((w) => (w / l) * (n[2] > 0 ? -1 : 1)); // towards the reader
  const [p, q, s] = [a, b, c].map((w) => w.map((e, k) => e + n[k] * r)),
    area = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
  if (Math.abs(area) < 1e-6) return;
  const bright = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]),
    x0 = Math.max(0, Math.floor(Math.min(p[0], q[0], s[0]))),
    x1 = Math.min(size - 1, Math.ceil(Math.max(p[0], q[0], s[0]))),
    y0 = Math.max(0, Math.floor(Math.min(p[1], q[1], s[1]))),
    y1 = Math.min(size - 1, Math.ceil(Math.max(p[1], q[1], s[1])));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const e = ((x - p[0]) * (s[1] - p[1]) - (y - p[1]) * (s[0] - p[0])) / area,
        f = ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / area;
      if (e < 0 || f < 0 || e + f > 1) continue;
      const depth = p[2] + e * (q[2] - p[2]) + f * (s[2] - p[2]),
        i = y * size + x;
      if (depth >= buffer.depth[i]) continue;
      buffer.depth[i] = depth;
      buffer.bright[i] = bright;
      buffer.part[i] = part;
    }
}
let work = null;
const sheetCanvas = document.createElement('canvas');
/** Draws the hand in the middle of a canvas. `colours` comes from tones(). */
export function paint(canvas, hand, colours = tones()) {
  const wide = canvas.width,
    high = canvas.height,
    size = Math.min(900, Math.round(Math.min(wide, high) * (wide < 500 ? 2 : 1)));
  if (!size) return;
  if (work?.size !== size)
    work = {
      size,
      depth: new Float32Array(size * size),
      bright: new Float32Array(size * size),
      part: new Uint8Array(size * size),
      image: new ImageData(size, size),
    };
  const { depth, bright, part, image } = work;
  depth.fill(Infinity);
  const p = hand.points.map((q) => q.map((v) => v * size)),
    unit = hand.palm * size;
  for (const [a, b, c] of PALM) sheet(work, size, p[a], p[b], p[c], unit * 0.095, 1);
  for (const [a, b] of RODS) rod(work, size, p[a], p[b], unit * 0.095, 1);
  FINGERS.forEach((f, i) => {
    for (let k = 1; k < 4; k++) rod(work, size, p[f[k - 1]], p[f[k]], unit * THICK[i], i + 1 + (i === 0 ? 9 : 0));
  });
  // A dark line stands where the depth jumps, so crossed fingers stay readable.
  const reach = Math.max(1, Math.round(size / 230)),
    jump = unit * 0.075,
    out = image.data;
  for (let y = 0, i = 0; y < size; y++)
    for (let x = 0; x < size; x++, i++) {
      const o = i * 4,
        z = depth[i];
      if (z === Infinity) {
        out[o + 3] = 0;
        continue;
      }
      const edge =
        x < reach ||
        y < reach ||
        x >= size - reach ||
        y >= size - reach ||
        [i - reach, i + reach, i - reach * size, i + reach * size].some(
          (n) => depth[n] === Infinity || (depth[n] - z > jump && !(part[n] === 1 && part[i] === 1)),
        );
      const share = Math.min(1, 0.2 + bright[i] * 0.85);
      for (let k = 0; k < 3; k++) {
        let tone = colours.dark[k] + (colours.light[k] - colours.dark[k]) * share;
        if (part[i] === 10) tone = tone * 0.55 + colours.thumb[k] * 0.45;
        out[o + k] = edge ? colours.edge[k] : tone;
      }
      out[o + 3] = 255;
    }
  sheetCanvas.width = sheetCanvas.height = size;
  sheetCanvas.getContext('2d').putImageData(image, 0, 0);
  const g = canvas.getContext('2d'),
    side = Math.min(wide, high);
  g.clearRect(0, 0, wide, high);
  g.imageSmoothingQuality = 'high';
  g.drawImage(sheetCanvas, (wide - side) / 2, (high - side) / 2, side, side);
}
/** Lines between the points over a photo or the camera picture: a dark line under a light one, so it shows on any background. */
export function bones(canvas, points, pairs, g = canvas.getContext('2d')) {
  const w = canvas.width,
    h = canvas.height,
    wide = Math.max(w, h) / 130;
  g.lineCap = 'round';
  for (const [colour, width] of [
    [css('--ink'), wide * 2.1],
    [css('--surface'), wide],
  ]) {
    g.strokeStyle = g.fillStyle = colour;
    g.lineWidth = width;
    for (const [a, b] of pairs) {
      g.beginPath();
      g.moveTo(points[a][0] * w, points[a][1] * h);
      g.lineTo(points[b][0] * w, points[b][1] * h);
      g.stroke();
    }
    for (const [x, y] of points) {
      g.beginPath();
      g.arc(x * w, y * h, width * 0.95, 0, 7);
      g.fill();
    }
  }
}
/** A hand that can be turned by dragging, with the arrow keys and with buttons. */
export class Turnable {
  constructor(canvas) {
    Object.assign(this, { canvas, yaw: 0, pitch: 0, left: false, points: null });
    let from = null;
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      from = [e.clientX, e.clientY, this.yaw, this.pitch];
    });
    canvas.addEventListener('pointermove', (e) => {
      if (from) this.turn(from[2] + (e.clientX - from[0]) / 110, from[3] - (e.clientY - from[1]) / 110);
    });
    for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => (from = null));
    canvas.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key];
      if (!step) return;
      e.preventDefault();
      this.turn(this.yaw + step[0], this.pitch + step[1]);
    });
    addEventListener('themechange', () => this.draw());
    addEventListener('resize', () => this.draw());
  }
  show(points) {
    this.points = points;
    this.draw();
  }
  turn(yaw, pitch) {
    this.yaw = yaw;
    this.pitch = Math.max(-1.4, Math.min(1.4, pitch));
    this.draw();
  }
  draw() {
    const side = Math.round(this.canvas.clientWidth * Math.min(2, devicePixelRatio));
    if (!this.points || !side) return;
    this.canvas.width = this.canvas.height = side;
    paint(this.canvas, pose(this.points, { yaw: this.yaw, pitch: this.pitch, left: this.left, steady: true }));
  }
}
