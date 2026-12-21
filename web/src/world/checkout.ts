// Shapes and pictures for the checkout area and the front hall: sweets wrappers for the
// rack by every till, the lit lane number, a 5 L water bottle, shrink-wrapped drink cases
// and the yellow "super price" boards that hang over the hall.
import * as THREE from 'three';
import { canvas, fitText } from './textures';

const FONT = 'Rubik, Segoe UI, sans-serif';

// Small packs on the sweets rack: chocolate bars, gum, mints. Plain made-up wrappers, no real brands.
const WRAPS: { bg: string; band: string; text: string; word: string }[] = [
  { bg: '#4a2516', band: '#c8a46a', text: '#f3e3c2', word: 'Шоколад' },
  { bg: '#1d4f8c', band: '#ffffff', text: '#ffffff', word: 'Сақич' },
  { bg: '#b0182a', band: '#f2c94c', text: '#ffffff', word: 'Вафли' },
  { bg: '#1f7a4a', band: '#e9f5ec', text: '#ffffff', word: 'Ментол' },
  { bg: '#f2b632', band: '#7a2e12', text: '#5a2410', word: 'Карамел' },
  { bg: '#5b2a86', band: '#ffd6f2', text: '#ffffff', word: 'Батон' },
];
export const WRAP_COUNT = WRAPS.length;

export function wrapCanvas(i: number): HTMLCanvasElement {
  const w = WRAPS[i % WRAPS.length];
  const [c, ctx] = canvas(256, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, w.bg);
  g.addColorStop(0.5, shade(w.bg, 18));
  g.addColorStop(1, shade(w.bg, -22));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // crimped ends
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 14, 3);
    ctx.fillRect(242, y, 14, 3);
  }
  ctx.fillStyle = w.band;
  ctx.beginPath();
  ctx.moveTo(30, 92);
  ctx.bezierCurveTo(90, 70, 160, 112, 226, 84);
  ctx.lineTo(226, 98);
  ctx.bezierCurveTo(160, 124, 90, 84, 30, 106);
  ctx.fill();
  fitText(ctx, w.word, 128, 46, 200, 56, { size: 46, weight: 800, italic: true, lines: 1, color: w.text });
  // gloss
  const s = ctx.createLinearGradient(0, 0, 0, 128);
  s.addColorStop(0, 'rgba(255,255,255,.28)');
  s.addColorStop(0.35, 'rgba(255,255,255,0)');
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, 256, 128);
  return c;
}

// The lit box on the lane pole: a big white number on red, and "Касса" under it.
export function laneCanvas(num: number, word: string): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#e22b31');
  g.addColorStop(1, '#b51b21');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 150px ${FONT}`;
  ctx.fillText(String(num), 128, 112);
  fitText(ctx, word.toUpperCase(), 128, 214, 210, 40, { size: 34, weight: 700, lines: 1, color: '#fff' });
  return c;
}

// The yellow board hanging over the hall: a real product of the shop at its real price.
export function promoCanvas(title: string, name: string, price: string, cur: string, old?: string): HTMLCanvasElement {
  const [c, ctx] = canvas(1024, 512);
  ctx.fillStyle = '#ffd400';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#d8232a';
  ctx.fillRect(0, 0, 1024, 120);
  fitText(ctx, title.toUpperCase(), 512, 64, 940, 92, { size: 84, weight: 800, italic: true, lines: 1, color: '#fff' });
  fitText(ctx, name, 330, 300, 580, 230, { size: 64, weight: 700, lines: 3, color: '#2b2829' });
  // price disc
  ctx.fillStyle = '#d8232a';
  ctx.beginPath();
  ctx.arc(812, 312, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(812, 312, 150, 0, Math.PI * 2);
  ctx.stroke();
  fitText(ctx, price, 812, 300, 260, 110, { size: 104, weight: 800, lines: 1, color: '#fff' });
  fitText(ctx, cur, 812, 384, 220, 44, { size: 40, weight: 600, lines: 1, color: '#ffe9e9' });
  if (old) {
    ctx.font = `600 44px ${FONT}`;
    ctx.fillStyle = '#6b5b00';
    ctx.textAlign = 'center';
    ctx.fillText(old, 812, 182 - 40);
    const w = ctx.measureText(old).width;
    ctx.strokeStyle = '#d8232a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(812 - w / 2 - 6, 142 + 2);
    ctx.lineTo(812 + w / 2 + 6, 142 - 14);
    ctx.stroke();
  }
  return c;
}

// The label round a 5 L bottle and the print on a drinks case.
export function waterLabelCanvas(): HTMLCanvasElement {
  const [c, ctx] = canvas(512, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#0d5fa8');
  g.addColorStop(1, '#0a4a86');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 96, 512, 10);
  for (const x of [128, 384]) fitText(ctx, 'ОБ 5 Л', x, 52, 200, 60, { size: 54, weight: 800, lines: 1, color: '#fff' });
  return c;
}

export function caseCanvas(bg: string, word: string): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);
  // six bottle tops seen through the film
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    ctx.beginPath();
    ctx.arc(52 + i * 76, 70 + j * 120, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.fillRect(0, 118, 256, 22);
  fitText(ctx, word, 128, 129, 230, 22, { size: 20, weight: 700, lines: 1, color: '#fff' });
  return c;
}

// A 5 L water bottle: square-shouldered body turned on a lathe, 0.33 m tall.
export function bottle5Geometry(): THREE.BufferGeometry {
  const pts = [
    [0, 0], [0.085, 0], [0.095, 0.01], [0.098, 0.03], [0.098, 0.2], [0.094, 0.225],
    [0.07, 0.262], [0.04, 0.285], [0.022, 0.295], [0.022, 0.312], [0, 0.312],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 10);
}

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, v + amt));
  const r = f(n >> 16);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
