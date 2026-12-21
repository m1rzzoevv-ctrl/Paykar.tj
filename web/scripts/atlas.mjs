// Draws public/atlas.svg: one repeat of atlas (adras) ikat silk.
// Ikat threads are dyed before weaving, so every colour edge steps sideways
// a little on each row: each shape here is drawn row by row with a small,
// fixed (seeded) wobble on its edges.
import { writeFileSync } from 'node:fs';

const W = 96, H = 160, ROW = 4;
let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1; // -1..1, repeatable

// A shape whose half-width at row y is w(y), centred on x = cx, drawn as stepped rows.
function stepped(cx, y0, y1, w, wob = 2.2) {
  const L = [], R = [];
  for (let y = y0; y < y1; y += ROW) {
    const half = w((y - y0) / (y1 - y0));
    if (half <= 0.4) continue;
    const a = cx - half + rnd() * wob, b = cx + half + rnd() * wob;
    L.push([a, y], [a, y + ROW]);
    R.push([b, y], [b, y + ROW]);
  }
  const pts = [...L, ...R.reverse()];
  return pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y}`).join('') + 'Z';
}
// a straight stripe with bled edges, full height
const stripe = (cx, half, wob) => stepped(cx, 0, H, () => half, wob);
// a lozenge (the "flame" of the atlas), repeated so it wraps the tile vertically
const lozenge = (cx, cy, h, half) => {
  const f = (t) => half * (1 - Math.abs(t * 2 - 1)) ** 0.85;
  return [stepped(cx, cy - h / 2, cy + h / 2, f), stepped(cx, cy - h / 2 - H, cy + h / 2 - H, f), stepped(cx, cy - h / 2 + H, cy + h / 2 + H, f)].join('');
};

const C = { mag: '#c8126a', saf: '#f6b512', eme: '#0a8a59', ind: '#17163f', silk: '#fff4f8' };
const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges">
<rect width="${W}" height="${H}" fill="${C.mag}"/>
${p(stripe(4, 4.2, 1.2), C.ind)}
${p(stripe(4, 1, 0.6), C.silk)}
${p(lozenge(24, 40, 96, 13), C.saf)}
${p(lozenge(24, 40, 70, 7), C.eme)}
${p(lozenge(24, 40, 34, 2.6), C.silk)}
${p(stripe(48, 6.5, 2), C.eme)}
${p(stripe(48, 2, 1), C.ind)}
${p(lozenge(72, 120, 96, 13), C.silk)}
${p(lozenge(72, 120, 70, 7), C.ind)}
${p(lozenge(72, 120, 34, 2.6), C.saf)}
${p(stripe(92, 4.2, 1.2), C.saf)}
</svg>`;
writeFileSync(new URL('../public/atlas.svg', import.meta.url), svg);
console.log('public/atlas.svg', svg.length, 'bytes');
