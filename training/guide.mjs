// Picks the most typical training hand for each letter, for the drawings on the page.
import fs from 'node:fs';
import { features } from '../src/letters.js';
const rows = JSON.parse(fs.readFileSync(new URL('hands.json', import.meta.url))).filter(
    (r) => r.split === 'train' && !'JZ'.includes(r.label),
  ),
  out = {};
for (const l of [...new Set(rows.map((r) => r.label))].sort((a, b) => a.localeCompare(b))) {
  const g = rows
      .filter((r) => r.label === l)
      .map((r) => {
        const p = r.hand === 'Right' ? r.w : r.w.map(([x, y, z]) => [-x, y, z]);
        return { p, f: features(p) };
      }),
    far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  out[l] = g.map((a) => [g.reduce((s, b) => s + far(a.f, b.f), 0), a.p]).sort((a, b) => a[0] - b[0])[0][1];
}
fs.writeFileSync(new URL('../model/guide.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).join(''));
