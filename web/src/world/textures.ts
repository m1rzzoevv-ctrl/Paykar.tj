// Everything the store prints: packs, price tags, signs and posters, drawn on canvases.
import type { Category, Product } from '../api';
import { money } from '../i18n';

export type Shape = 'box' | 'carton' | 'bottle' | 'bag' | 'bar' | 'loaf' | 'flat' | 'fruit' | 'tray' | 'cake' | 'spray' | 'jug' | 'flask';

const has = (s: string, ...words: string[]) => words.some((w) => s.includes(w));

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function shapeOf(p: Product, cat?: Category): Shape {
  const slug = `${cat?.slug ?? ''} ${cat?.nameEn ?? ''}`.toLowerCase();
  const name = `${p.name} ${p.brand}`.toLowerCase();
  const size = p.size.toLowerCase();
  const liquid = /\d\s*(l|ml|л|мл|litr)(?![a-zа-яё])/.test(size);
  if (has(slug, 'fruit', 'veg', 'meva', 'sabzavot', 'produce')) return 'fruit';
  if (has(slug, 'cake', 'tort', 'торт', 'dessert') || has(name, 'торт', 'cake')) return 'cake';
  if (has(slug, 'meat', 'goʻsht', "go'sht", 'мяс', 'fish', 'baliq')) return 'tray';
  if (has(slug, 'bread', 'bak', 'non', 'хлеб')) {
    if (has(name, 'non', 'лепёш', 'lepyosh', 'patir', 'flat', 'нон', 'кулча', 'фатир')) return 'flat';
    return 'loaf';
  }
  if (has(slug, 'dairy', 'sut', 'молоч')) {
    if (liquid || has(name, 'qatiq', 'kefir', 'sut', 'milk', 'молок', 'чакка', 'ҷурғот')) return 'carton';
    return 'bar';
  }
  // household chemicals: trigger sprays, canisters with a handle, soft flasks with a flip cap
  if (has(slug, 'house', "ro'zg'or", 'бытов', 'household')) {
    const l = parseFloat(size.replace(',', '.'));
    if (has(name, 'спрей', 'шиша', 'тозакунанда', 'spray', 'ойна')) return 'spray';
    if (liquid && (l >= 2 || has(name, 'гел', 'сафедкунанда', 'кондитсионер'))) return 'jug';
    if (liquid) return 'flask';
  }
  if (liquid) return 'bottle';
  if (has(slug, 'sweet', 'shirin', 'слад') && !/kg|кг/.test(size)) {
    const g = parseFloat(size);
    return g && g <= 120 ? 'bar' : 'box';
  }
  if (/\b\d+(\.\d+)?\s*(kg|кг)\b/.test(size)) return 'bag';
  return 'box';
}

// Width, height, depth in metres. Bottles and cartons scale with their volume.
export function dimsOf(shape: Shape, p: Product): [number, number, number] {
  const litres = (() => {
    const m = p.size.toLowerCase().match(/([\d.,]+)\s*(l|ml|л|мл|litr)/);
    if (!m) return 1;
    const v = parseFloat(m[1].replace(',', '.'));
    return m[2] === 'ml' || m[2] === 'мл' ? v / 1000 : v;
  })();
  const k = Math.cbrt(Math.min(Math.max(litres, 0.2), 2.5));
  switch (shape) {
    case 'bottle':
      return [0.085 * k, 0.27 * k, 0.085 * k];
    case 'carton':
      return [0.075 * k, 0.2 * k, 0.075 * k];
    case 'bag':
      return [0.16, 0.25, 0.085];
    case 'bar':
      return [0.1, 0.17, 0.028];
    case 'loaf':
      return [0.25, 0.1, 0.12];
    case 'flat':
      return [0.24, 0.045, 0.24];
    case 'fruit':
      return [0.085, 0.085, 0.085];
    case 'tray':
      return [0.24, 0.06, 0.17];
    case 'cake':
      return [0.24, 0.12, 0.24];
    case 'spray':
      return [0.095, 0.29, 0.06];
    case 'jug':
      return [0.17 * k, 0.3 * k, 0.1 * k];
    case 'flask':
      return [0.085 * k, 0.24 * k, 0.05 * k];
    default:
      return [0.16, 0.22, 0.06];
  }
}

// ---- colours ----
export function productColor(p: Product): string {
  const h = hash(p.name + p.brand);
  return `hsl(${h % 360}, ${48 + ((h >> 9) % 30)}%, ${34 + ((h >> 15) % 16)}%)`;
}

const FRUIT: [string[], string, number?][] = [
  [['banan', 'банан'], '#f1cf3b', 1.2],
  [['себи сабз'], '#8fbf3a'],
  [['пиёзи сурх'], '#7a2a4a'],
  [['қаламфури зард'], '#f2c21c', 1.1],
  [['афлесун'], '#f08a1c'],
  [['бодинҷон'], '#3b1f4a', 1.8],
  [['пиёзи сабз', 'кабудӣ', 'шибит'], '#4a8a3a', 1.6],
  [['ананас'], '#c99a2a', 2.0],
  [['авокадо'], '#3d5a24', 1.1],
  [['манго'], '#f2a630', 1.2],
  [['грейпфрут'], '#f07a4a', 1.3],
  [['сир'], '#efe8dc', 0.7],
  [['зангвил'], '#c9a26a', 1.2],
  [['бақлажон'], '#3b1f4a', 1.8],
  [['каду'], '#e8892a', 2.4],
  [['шалғам'], '#e9e0ef'],
  [['лаблабу'], '#6a1530'],
  // Tajik names
  [['анор', 'anor', 'pomegran', 'гранат'], '#a3192a', 1.15],
  [['зардолу', 'apricot', "o'rik", 'курага'], '#e39a3a', 0.7],
  [['мавиз', 'raisin', 'изюм'], '#3b1f22', 0.45],
  [['бодом', 'almond', 'миндал'], '#b98a5c', 0.5],
  [['чормағз', 'walnut', 'орех'], '#8a6a45', 0.85],
  [['санҷид', 'jida'], '#a86a3a', 0.55],
  [['ангур'], '#6d2f6d'],
  [['себ'], '#c62a2f'],
  [['лимӯ'], '#f4d63a', 1.15],
  [['харбуз'], '#e3c360', 2.2],
  [['пиёз'], '#c99a52'],
  [['апелсин'], '#f08a1c'],
  [['хурмо', 'persimmon', 'хурма'], '#e8701a'],
  [['нок'], '#c5c447', 1.2],
  [['бодиринг'], '#3e8a30', 1.8],
  [['сабзӣ'], '#e8772a', 2.2],
  [['қаламфур'], '#d43b22', 1.1],
  [['карам'], '#a9c97a', 2.3],
  [['olma', 'apple', 'яблок'], '#c62a2f'],
  [['pomidor', 'tomat', 'помидор'], '#d9372a'],
  [['bodring', 'cucumber', 'огур'], '#3e8a30', 1.8],
  [['kartosh', 'potato', 'картоф'], '#b58a55', 1.15],
  [['apelsin', 'orange', 'апельс', 'mandarin', 'мандарин'], '#f08a1c'],
  [['limon', 'lemon', 'лимон'], '#f4d63a', 1.15],
  [['uzum', 'grape', 'виноград'], '#6d2f6d'],
  [['piyoz', 'onion', 'лук'], '#c99a52'],
  [['sabzi', 'carrot', 'морков'], '#e8772a', 2.2],
  [['nok', 'pear', 'груш'], '#c5c447', 1.2],
  [['kivi', 'kiwi', 'киви'], '#8a6a3a'],
  [['tarvuz', 'water', 'арбуз'], '#2f6b2a', 2.4],
  [['qovun', 'melon', 'дын'], '#e3c360', 2.2],
  [['shaftoli', 'peach', 'персик'], '#f2a065'],
  [['gilos', 'cherr', 'череш', 'вишн'], '#9c1b2a', 0.6],
  [['qalampir', 'pepper', 'перец'], '#d43b22', 1.1],
  [['karam', 'cabbage', 'капуст'], '#a9c97a', 2.3],
];
export function fruitLook(p: Product): { color: string; scale: number } {
  const n = p.name.toLowerCase();
  for (const [words, color, scale] of FRUIT) if (has(n, ...words)) return { color, scale: scale ?? 1 };
  const h = hash(p.name);
  return { color: `hsl(${[5, 30, 50, 95, 120][h % 5]}, 60%, 45%)`, scale: 1 };
}

// ---- canvas helpers ----
export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

const FONT = 'Rubik, "Segoe UI", system-ui, sans-serif';

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= maxW || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] += '…';
  }
  return lines;
}

// Fits text in a box: tries smaller sizes until it fits in maxLines.
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  opt: { size: number; min?: number; weight?: number; italic?: boolean; lines?: number; align?: CanvasTextAlign; color?: string },
) {
  const lines = opt.lines ?? 3;
  let size = opt.size;
  let out: string[] = [];
  for (; size >= (opt.min ?? 10); size -= 2) {
    ctx.font = `${opt.italic ? 'italic ' : ''}${opt.weight ?? 600} ${size}px ${FONT}`;
    out = wrap(ctx, text, maxW, 99);
    const widest = Math.max(...out.map((l) => ctx.measureText(l).width));
    if (out.length <= lines && out.length * size * 1.1 <= maxH && widest <= maxW) break;
  }
  if (out.length > lines) out = wrap(ctx, text, maxW, lines);
  ctx.fillStyle = opt.color ?? '#2b2829';
  ctx.textAlign = opt.align ?? 'center';
  ctx.textBaseline = 'middle';
  const lh = size * 1.1;
  const top = y - ((out.length - 1) * lh) / 2;
  out.forEach((l, i) => ctx.fillText(l, x, top + i * lh, maxW));
  return size;
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---- product label: the printed front of a pack ----
export function drawLabel(ctx: CanvasRenderingContext2D, p: Product, x: number, y: number, w: number, h: number) {
  // colour gradient, brand band, emblem, a white wave with the name, size badge,
  // then gloss and edge shading so the pack reads as a printed 3D box
  const hsh = hash(p.sku + p.name);
  const hue = hash(p.name + p.brand) % 360;
  const sat = 66 + ((hsh >> 9) % 26); // bright, saturated print, as on real shelves
  const lit = 46 + ((hsh >> 15) % 14);
  const accent = (hue + 150 + ((hsh >> 4) % 60)) % 360;
  const style = hsh % 3;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  // six different pack designs, so neighbouring goods never look alike
  const layout = (hsh >> 5) % 6;
  if (layout > 0) {
    altLabel(ctx, p, x, y, w, h, layout, hue, sat, lit, accent, hsh);
    gloss(ctx, x, y, w, h);
    ctx.restore();
    return;
  }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, `hsl(${hue}, ${sat}%, ${lit + 12}%)`);
  g.addColorStop(0.55, `hsl(${hue}, ${sat}%, ${lit}%)`);
  g.addColorStop(1, `hsl(${hue}, ${sat + 4}%, ${lit - 12}%)`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  // fine diagonal print pattern
  ctx.strokeStyle = 'rgba(255,255,255,.07)';
  ctx.lineWidth = Math.max(1, w * 0.012);
  for (let k = 0; k < w + h; k += w * 0.11) {
    ctx.beginPath();
    ctx.moveTo(x + k, y);
    ctx.lineTo(x + k - h * 0.5, y + h);
    ctx.stroke();
  }
  // brand band
  const bandY = y + h * 0.04;
  const bandH = h * 0.17;
  ctx.fillStyle = style === 1 ? '#fffaf0' : `hsl(${hue}, ${sat}%, ${Math.max(12, lit - 20)}%)`;
  ctx.fillRect(x, bandY, w, bandH);
  ctx.fillStyle = `hsl(${accent}, 80%, 55%)`;
  ctx.fillRect(x, bandY + bandH, w, h * 0.012);
  if (p.brand) {
    fitText(ctx, p.brand.toUpperCase(), x + w / 2, bandY + bandH / 2, w * 0.86, bandH * 0.8, {
      size: Math.round(w * 0.18), min: 8, weight: 800, italic: true, lines: 1,
      color: style === 1 ? `hsl(${hue}, ${sat}%, ${Math.max(18, lit - 10)}%)` : '#fff',
    });
  }
  // emblem: a lit disc with a ring
  const ex = x + w * (style === 2 ? 0.3 : 0.7);
  const ey = y + h * 0.36;
  const er = w * 0.23;
  const rg = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.3, er * 0.1, ex, ey, er);
  rg.addColorStop(0, `hsl(${accent}, 90%, 78%)`);
  rg.addColorStop(1, `hsl(${accent}, 75%, 46%)`);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(ex, ey, er, 0, Math.PI * 2);
  ctx.fill();
  foodArt(ctx, p.name, ex, ey, er * 0.9, hsh);
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = Math.max(1.5, w * 0.02);
  ctx.beginPath();
  ctx.arc(ex, ey, er * 1.18, 0, Math.PI * 2);
  ctx.stroke();
  // white wave with the name
  const wy = y + h * 0.5;
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.moveTo(x, wy + h * 0.03);
  ctx.bezierCurveTo(x + w * 0.35, wy - h * 0.05, x + w * 0.65, wy + h * 0.06, x + w, wy - h * 0.01);
  ctx.lineTo(x + w, wy + h * 0.25);
  ctx.bezierCurveTo(x + w * 0.65, wy + h * 0.3, x + w * 0.35, wy + h * 0.2, x, wy + h * 0.27);
  ctx.closePath();
  ctx.fill();
  fitText(ctx, p.name, x + w / 2, wy + h * 0.13, w * 0.84, h * 0.19, {
    size: Math.round(w * 0.16), min: 8, weight: 700, lines: 3, color: `hsl(${hue}, 45%, 20%)`,
  });
  // size badge
  if (p.size) {
    ctx.font = `800 ${Math.round(w * 0.12)}px ${FONT}`;
    const tw = ctx.measureText(p.size).width + w * 0.14;
    ctx.fillStyle = `hsl(${accent}, 80%, 50%)`;
    rrect(ctx, x + w / 2 - tw / 2, y + h * 0.82, tw, h * 0.1, h * 0.05);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.size, x + w / 2, y + h * 0.872);
  }
  gloss(ctx, x, y, w, h);
  ctx.restore();
}

function gloss(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  barcode(ctx, x + w * 0.72, y + h * 0.925, w * 0.24, h * 0.055, Math.round(x * 31 + y * 17 + w));
  // gloss streak and darker edges
  const gl = ctx.createLinearGradient(x, 0, x + w, 0);
  gl.addColorStop(0, 'rgba(0,0,0,.28)');
  gl.addColorStop(0.08, 'rgba(0,0,0,0)');
  gl.addColorStop(0.16, 'rgba(255,255,255,.16)');
  gl.addColorStop(0.26, 'rgba(255,255,255,0)');
  gl.addColorStop(0.9, 'rgba(0,0,0,0)');
  gl.addColorStop(1, 'rgba(0,0,0,.3)');
  ctx.fillStyle = gl;
  ctx.fillRect(x, y, w, h);
}

// A little food picture: a heap of round shapes, a sheaf of strokes or a cup, by the pack's hash.
function picture(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, hue: number, hsh: number, name = '') {
  if (name && foodArt(ctx, name, cx, cy, r * 1.15, hsh)) return;
  const kind = (hsh >> 11) % 3;
  if (kind === 0) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + hsh;
      const px = cx + Math.cos(a) * r * 0.45;
      const py = cy + Math.sin(a) * r * 0.3;
      const gg = ctx.createRadialGradient(px - r * 0.12, py - r * 0.12, r * 0.04, px, py, r * 0.42);
      gg.addColorStop(0, `hsl(${(hue + 30) % 360}, 85%, 72%)`);
      gg.addColorStop(1, `hsl(${(hue + 20) % 360}, 75%, 38%)`);
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 1) {
    ctx.strokeStyle = `hsl(${(hue + 40) % 360}, 70%, 45%)`;
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.lineCap = 'round';
    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(cx + k * r * 0.12, cy + r * 0.8);
      ctx.quadraticCurveTo(cx + k * r * 0.3, cy, cx + k * r * 0.45, cy - r * 0.8);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.55, r * 0.9, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `hsl(${hue}, 60%, 35%)`;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.55, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.55, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.4, cy + r * 0.5);
    ctx.lineTo(cx - r * 0.4, cy + r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `hsl(${(hue + 30) % 360}, 80%, 70%)`;
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.4, r * 0.55, r * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function altLabel(ctx: CanvasRenderingContext2D, p: Product, x: number, y: number, w: number, h: number, layout: number, hue: number, sat: number, lit: number, accent: number, hsh: number) {
  const name = p.name;
  const brand = (p.brand || '').toUpperCase();
  const size = p.size;
  const badge = (bg: string, fg: string, by: number) => {
    if (!size) return;
    ctx.font = `800 ${Math.round(w * 0.12)}px ${FONT}`;
    const tw = ctx.measureText(size).width + w * 0.14;
    ctx.fillStyle = bg;
    rrect(ctx, x + w / 2 - tw / 2, by, tw, h * 0.09, h * 0.045);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(size, x + w / 2, by + h * 0.047);
  };
  if (layout === 1) {
    // white pack, a broad diagonal colour stripe, big name
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lit}%)`;
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.42);
    ctx.lineTo(x + w, y + h * 0.18);
    ctx.lineTo(x + w, y + h * 0.5);
    ctx.lineTo(x, y + h * 0.74);
    ctx.closePath();
    ctx.fill();
    picture(ctx, x + w * 0.5, y + h * 0.42, w * 0.26, hue, hsh, name);
    if (brand) fitText(ctx, brand, x + w / 2, y + h * 0.09, w * 0.86, h * 0.1, { size: Math.round(w * 0.16), min: 8, weight: 900, lines: 1, color: `hsl(${hue}, ${sat}%, ${Math.max(20, lit - 14)}%)` });
    fitText(ctx, name, x + w / 2, y + h * 0.8, w * 0.88, h * 0.16, { size: Math.round(w * 0.17), min: 8, weight: 800, lines: 2, color: '#26221f' });
    badge(`hsl(${hue}, ${sat}%, ${lit}%)`, '#fff', y + h * 0.89);
  } else if (layout === 2) {
    // dark premium pack: near-black, a gold frame and gold type
    ctx.fillStyle = `hsl(${hue}, 30%, 12%)`;
    ctx.fillRect(x, y, w, h);
    const gold = '#d9b25a';
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(1.5, w * 0.018);
    ctx.strokeRect(x + w * 0.07, y + h * 0.04, w * 0.86, h * 0.92);
    if (brand) fitText(ctx, brand, x + w / 2, y + h * 0.13, w * 0.76, h * 0.08, { size: Math.round(w * 0.13), min: 8, weight: 700, lines: 1, color: gold });
    picture(ctx, x + w * 0.5, y + h * 0.4, w * 0.27, hue, hsh, name);
    fitText(ctx, name, x + w / 2, y + h * 0.68, w * 0.76, h * 0.17, { size: Math.round(w * 0.15), min: 8, weight: 700, italic: true, lines: 2, color: '#f6eedd' });
    badge(gold, '#221a10', y + h * 0.83);
  } else if (layout === 3) {
    // kraft paper with a printed stamp
    ctx.fillStyle = '#c8a47a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(90,60,30,.12)';
    for (let k = 0; k < 60; k++) ctx.fillRect(x + ((hsh * (k + 3)) % 997) / 997 * w, y + ((hsh * (k + 7)) % 991) / 991 * h, 1.5, 1.5);
    ctx.strokeStyle = `hsl(${hue}, 55%, 28%)`;
    ctx.lineWidth = Math.max(1.5, w * 0.025);
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.33, w * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    picture(ctx, x + w / 2, y + h * 0.33, w * 0.26, hue, hsh, name);
    if (brand) fitText(ctx, brand, x + w / 2, y + h * 0.08, w * 0.86, h * 0.08, { size: Math.round(w * 0.14), min: 8, weight: 900, lines: 1, color: `hsl(${hue}, 55%, 24%)` });
    ctx.fillStyle = `hsl(${hue}, 55%, 28%)`;
    ctx.fillRect(x, y + h * 0.58, w, h * 0.2);
    fitText(ctx, name, x + w / 2, y + h * 0.68, w * 0.88, h * 0.18, { size: Math.round(w * 0.16), min: 8, weight: 800, lines: 2, color: '#f7ecd9' });
    badge('#2b2117', '#f7ecd9', y + h * 0.84);
  } else if (layout === 4) {
    // bright polka-dot pack with a rounded white panel
    ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lit + 6}%)`;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = `hsla(${accent}, 90%, 75%, .55)`;
    for (let r = 0; r < 12; r++) for (let c = 0; c < 6; c++) {
      ctx.beginPath();
      ctx.arc(x + (c + (r % 2) * 0.5) * w / 5, y + r * h / 11, w * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    picture(ctx, x + w * 0.5, y + h * 0.3, w * 0.28, hue, hsh, name);
    ctx.fillStyle = '#fff';
    rrect(ctx, x + w * 0.08, y + h * 0.52, w * 0.84, h * 0.3, w * 0.1);
    ctx.fill();
    if (brand) fitText(ctx, brand, x + w / 2, y + h * 0.58, w * 0.76, h * 0.07, { size: Math.round(w * 0.12), min: 8, weight: 900, lines: 1, color: `hsl(${accent}, 70%, 40%)` });
    fitText(ctx, name, x + w / 2, y + h * 0.71, w * 0.76, h * 0.15, { size: Math.round(w * 0.15), min: 8, weight: 800, lines: 2, color: `hsl(${hue}, 50%, 22%)` });
    badge(`hsl(${accent}, 80%, 45%)`, '#fff', y + h * 0.86);
  } else {
    // two-tone split: colour top with the picture, white bottom with the name
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, w, h);
    const g = ctx.createLinearGradient(x, y, x + w, y + h * 0.6);
    g.addColorStop(0, `hsl(${hue}, ${sat}%, ${lit + 10}%)`);
    g.addColorStop(1, `hsl(${(hue + 25) % 360}, ${sat}%, ${lit - 6}%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h * 0.5);
    ctx.quadraticCurveTo(x + w * 0.5, y + h * 0.64, x, y + h * 0.5);
    ctx.closePath();
    ctx.fill();
    if (brand) fitText(ctx, brand, x + w / 2, y + h * 0.08, w * 0.86, h * 0.1, { size: Math.round(w * 0.16), min: 8, weight: 900, italic: true, lines: 1, color: '#fff' });
    picture(ctx, x + w * 0.5, y + h * 0.32, w * 0.27, hue, hsh, name);
    fitText(ctx, name, x + w / 2, y + h * 0.72, w * 0.88, h * 0.18, { size: Math.round(w * 0.16), min: 8, weight: 800, lines: 2, color: `hsl(${hue}, 55%, 25%)` });
    badge(`hsl(${hue}, ${sat}%, ${lit}%)`, '#fff', y + h * 0.86);
  }
}

// Label texture for a pack face (power-of-two sizes for mipmaps).
export function labelCanvas(p: Product, shape: Shape): HTMLCanvasElement {
  if (shape === 'bottle') return bottleCanvas(p);
  if (shape === 'tray') return trayCanvas(p);
  const [c, ctx] = canvas(128, 256);
  drawLabel(ctx, p, 0, 0, 128, 256);
  return c;
}

// Wraps all the way round a bottle: liquid, label in the middle, cap at the top.
function bottleCanvas(p: Product): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  const n = `${p.name} ${p.brand}`.toLowerCase();
  const liquid = has(n, 'cola', 'кола', 'pepsi')
    ? '#3a1a10'
    : isWater(p)
      ? 'rgba(200,232,246,.38)'
      : has(n, 'sharbat', 'juice', 'сок', 'нектар')
        ? '#f3a430'
        : has(n, 'yogʻ', "yog'", 'oil', 'масло')
          ? '#e8c23c'
          : productColor(p);
  ctx.fillStyle = liquid;
  ctx.fillRect(0, 0, 256, 256);
  // round-bottle shading: dark sides, bright highlight
  const sh = ctx.createLinearGradient(0, 0, 256, 0);
  sh.addColorStop(0, 'rgba(0,0,0,.35)');
  sh.addColorStop(0.12, 'rgba(255,255,255,.35)');
  sh.addColorStop(0.2, 'rgba(255,255,255,0)');
  sh.addColorStop(0.62, 'rgba(255,255,255,.12)');
  sh.addColorStop(0.7, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, 256, 256);
  // label band (texture v runs bottom→top, canvas y top→bottom)
  drawLabel(ctx, p, 0, 256 * 0.3, 256, 256 * 0.4);
  // cap
  ctx.fillStyle = has(n, 'cola', 'кола') ? '#d8232a' : '#2b6fb3';
  ctx.fillRect(0, 0, 256, 256 * 0.075);
  return c;
}

function trayCanvas(p: Product): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#1f1f22';
  ctx.fillRect(0, 0, 256, 256);
  const n = p.name.toLowerCase();
  const meat = has(n, 'tovuq', 'chicken', 'кур') ? '#e9b48f' : has(n, 'baliq', 'fish', 'рыб') ? '#d9a08a' : '#a8312f';
  ctx.fillStyle = meat;
  ctx.beginPath();
  ctx.ellipse(128, 128, 104, 96, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,230,.55)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(40 + i * 40, 60 + ((i * 37) % 50));
    ctx.quadraticCurveTo(90 + i * 20, 130, 60 + i * 38, 200);
    ctx.stroke();
  }
  // shine of the film
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.fillRect(0, 0, 256, 70);
  // sticker
  ctx.fillStyle = '#fff';
  rrect(ctx, 150, 170, 96, 70, 8);
  ctx.fill();
  fitText(ctx, p.name, 198, 196, 86, 36, { size: 16, min: 9, weight: 700, lines: 2 });
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = '#d8232a';
  ctx.fillText(`${money(p.price)}`, 198, 228);
  return c;
}

// ---- thumbnail for the interface ----
const thumbs = new Map<string, string>();
export function thumb(p: Product, shape: Shape): string {
  const key = `${p.id}:${p.name}:${p.size}:${p.price}`;
  const hit = thumbs.get(key);
  if (hit) return hit;
  const S = 128;
  const [c, ctx] = canvas(S * 2, S * 2); // drawn at 2x so it stays sharp in big product cards
  ctx.scale(2, 2);
  ctx.shadowColor = 'rgba(20,10,5,.28)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  switch (shape) {
    case 'fruit': {
      const { color, scale } = fruitLook(p);
      const spots: [number, number, number][] = scale > 1.6
        ? [[40, 70, 0], [70, 62, 0], [94, 76, 0]]
        : [[44, 76, 0], [84, 76, 0], [64, 50, 0]];
      for (const [x, y] of spots) {
        ctx.fillStyle = color;
        ctx.beginPath();
        if (scale > 1.6) ctx.ellipse(x, y, 13, 34, -0.5, 0, Math.PI * 2);
        else ctx.arc(x, y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.beginPath();
        ctx.arc(x - 8, y - 9, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'bottle': {
      const src = bottleCanvas(p);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(54, 8);
      ctx.lineTo(74, 8);
      ctx.lineTo(74, 26);
      ctx.quadraticCurveTo(92, 34, 92, 52);
      ctx.lineTo(92, 116);
      ctx.quadraticCurveTo(92, 122, 86, 122);
      ctx.lineTo(42, 122);
      ctx.quadraticCurveTo(36, 122, 36, 116);
      ctx.lineTo(36, 52);
      ctx.quadraticCurveTo(36, 34, 54, 26);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      ctx.shadowColor = 'transparent';
      ctx.drawImage(src, 0, 0, 256, 256, 36, 122 - 114, 56, 114);
      ctx.restore();
      break;
    }
    case 'loaf':
    case 'flat': {
      ctx.fillStyle = '#c98a4a';
      ctx.beginPath();
      if (shape === 'flat') ctx.ellipse(64, 70, 54, 46, 0, 0, Math.PI * 2);
      else ctx.ellipse(64, 70, 56, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = shape === 'flat' ? '#e2b47a' : '#a86a32';
      if (shape === 'flat') {
        ctx.beginPath();
        ctx.ellipse(64, 70, 30, 25, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#9a6430';
        for (let i = 0; i < 9; i++) ctx.fillRect(48 + (i % 3) * 14, 56 + Math.floor(i / 3) * 12, 3, 3);
      } else {
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(30 + i * 22, 62, 4, 14, 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'tray': {
      ctx.drawImage(trayCanvas(p), 8, 24, 112, 84);
      break;
    }
    case 'cake': {
      const [side, top] = cakeCanvas(p);
      ctx.drawImage(side, 0, 0, 512, 128, 14, 66, 100, 34);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(64, 66, 50, 22, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(top, 14, 44, 100, 44);
      ctx.restore();
      break;
    }
    default: {
      const [w, h] = shape === 'bar' ? [52, 96] : shape === 'carton' ? [50, 108] : shape === 'bag' ? [70, 104] : [74, 104];
      const x = (S - w) / 2;
      const y = S - h - 8;
      ctx.fillStyle = productColor(p);
      rrect(ctx, x, y, w, h, shape === 'bag' ? 12 : 4);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save();
      rrect(ctx, x, y, w, h, shape === 'bag' ? 12 : 4);
      ctx.clip();
      drawLabel(ctx, p, x, y, w, h);
      if (shape === 'carton') {
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.fillRect(x, y, w, 10);
      }
      ctx.restore();
    }
  }
  const url = c.toDataURL();
  thumbs.set(key, url);
  return url;
}

// ---- shelf price tag ----
export interface TagText {
  cur: string;
  unitKg: string;
  sale: string;
  out: string;
}
export function drawTag(p: Product, tx: TagText, c?: HTMLCanvasElement): HTMLCanvasElement {
  const W = 256;
  const H = 128;
  if (!c) [c] = canvas(W, H);
  const ctx = c.getContext('2d')!;
  const sale = !!p.oldPrice && p.oldPrice > p.price;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = sale ? '#ffdf3a' : '#fffdf8';
  ctx.fillRect(0, 0, W, H);
  let top = 6;
  if (sale) {
    ctx.fillStyle = '#d8232a';
    ctx.fillRect(0, 0, W, 26);
    ctx.font = `italic 800 18px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const pct = Math.round((1 - p.price / p.oldPrice!) * 100);
    ctx.fillText(`${tx.sale}  −${pct}%`, 10, 14);
    top = 30;
  }
  fitText(ctx, `${p.name}${p.size ? ` · ${p.size}` : ''}`, 10, top + 16, W - 20, 30, {
    size: 16, min: 10, weight: 500, lines: 2, align: 'left', color: '#4a4240',
  });
  // the price
  const big = money(p.price);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `italic 800 50px ${FONT}`;
  const bw = ctx.measureText(big).width;
  const scale = Math.min(1, (W - 86) / bw);
  ctx.save();
  ctx.translate(10, H - 14);
  ctx.scale(scale, 1);
  ctx.fillStyle = p.stock > 0 ? '#2b2829' : '#9a8f86';
  ctx.fillText(big, 0, 0);
  ctx.restore();
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#4a4240';
  const unit = p.unit === 'kg' ? `${tx.cur}/${tx.unitKg}` : tx.cur;
  ctx.fillText(unit, 14 + bw * scale, H - 16);
  if (sale) {
    ctx.font = `italic 600 18px ${FONT}`;
    ctx.textAlign = 'right';
    const old = money(p.oldPrice!);
    ctx.fillStyle = '#4a4240';
    ctx.fillText(old, W - 10, H - 46);
    const ow = ctx.measureText(old).width;
    ctx.strokeStyle = '#d8232a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W - 12 - ow, H - 50);
    ctx.lineTo(W - 8, H - 56);
    ctx.stroke();
  }
  if (p.stock <= 0) {
    ctx.fillStyle = '#2b2829';
    ctx.fillRect(W - 120, H - 34, 112, 24);
    ctx.fillStyle = '#fff';
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(tx.out, W - 64, H - 17, 104);
  }
  ctx.strokeStyle = 'rgba(0,0,0,.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  return c;
}

// ---- department sign ----
export function drawSign(c: HTMLCanvasElement, text: string, color: string, num: string) {
  const ctx = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fffdf8';
  rrect(ctx, 0, 0, W, H, 18);
  ctx.fill();
  ctx.fillStyle = color;
  rrect(ctx, 0, 0, H, H, 18);
  ctx.fill();
  ctx.fillRect(H - 20, 0, 20, H);
  ctx.fillStyle = '#fff';
  ctx.font = `italic 800 ${H * 0.55}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, H / 2, H / 2 + 4);
  fitText(ctx, text, H + (W - H) / 2, H / 2 + 2, W - H - 40, H * 0.8, {
    size: Math.round(H * 0.42), min: 20, weight: 800, italic: true, lines: 2,
  });
  ctx.fillStyle = color;
  ctx.fillRect(H, H - 12, W - H, 12);
}

// A red board with white italic letters (store name, "KASSA", exits).
export function drawBoard(c: HTMLCanvasElement, text: string, bg = '#d8232a', fg = '#fff', band?: string) {
  const ctx = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const bh = band ? H * 0.28 : 0;
  fitText(ctx, text, W / 2, (H - bh) / 2 + 2, W * 0.9, (H - bh) * 0.85, {
    size: Math.round((H - bh) * 0.7), min: 14, weight: 800, italic: true, lines: 1, color: fg,
  });
  if (band) {
    ctx.fillStyle = '#ffe36b';
    ctx.fillRect(0, H - bh, W, bh);
    fitText(ctx, band, W / 2, H - bh / 2, W * 0.9, bh * 0.8, {
      size: Math.round(bh * 0.6), min: 10, weight: 700, italic: true, lines: 1, color: '#c01c14',
    });
  }
}

// Sale poster on the wall.
export function drawPoster(c: HTMLCanvasElement, p: Product, shape: Shape, title: string, cur: string, done: () => void) {
  const ctx = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = '#d8232a';
  ctx.fillRect(0, 0, W, H);
  fitText(ctx, title, W / 2, 50, W - 40, 70, { size: 60, weight: 800, italic: true, lines: 1, color: '#fff' });
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(W / 2, H * 0.42, W * 0.38, H * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe36b';
  ctx.fillRect(0, H * 0.66, W, H * 0.34);
  fitText(ctx, p.name, W / 2, H * 0.72, W - 40, 50, { size: 34, weight: 700, lines: 1 });
  const pct = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  ctx.textAlign = 'center';
  ctx.font = `italic 800 74px ${FONT}`;
  ctx.fillStyle = '#c01c14';
  ctx.fillText(`${money(p.price)}`, W / 2, H * 0.86);
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = '#2b2829';
  ctx.fillText(`${cur}${pct ? `   −${pct}%` : ''}`, W / 2, H * 0.95);
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, W / 2 - 110, H * 0.42 - 110, 220, 220);
    done();
  };
  img.src = thumb(p, shape);
}

// Floor: terracotta tiles, 4×4 tiles per canvas, each a little different, with light grout.
export function floorCanvas(): HTMLCanvasElement {
  const N = 4;
  const S = 1024;
  const T = S / N;
  const [c, ctx] = canvas(S, S);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.fillStyle = '#b3a397';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const l = 35 + rnd() * 5;
      const hue = 14 + rnd() * 5;
      const g = ctx.createLinearGradient(i * T, j * T, (i + 1) * T, (j + 1) * T);
      g.addColorStop(0, `hsl(${hue}, 33%, ${l + 3}%)`);
      g.addColorStop(1, `hsl(${hue + 2}, 30%, ${l - 3}%)`);
      ctx.fillStyle = g;
      ctx.fillRect(i * T + 3, j * T + 3, T - 6, T - 6);
      // clay speckle and worn patches
      for (let k = 0; k < 260; k++) {
        const v = rnd();
        ctx.fillStyle = v < 0.5 ? 'rgba(60,25,10,.10)' : 'rgba(255,220,190,.10)';
        const sz = 1 + rnd() * 3;
        ctx.fillRect(i * T + 6 + rnd() * (T - 12), j * T + 6 + rnd() * (T - 12), sz, sz);
      }
      const r = ctx.createRadialGradient(i * T + T * rnd(), j * T + T * rnd(), 4, i * T + T / 2, j * T + T / 2, T * 0.7);
      r.addColorStop(0, 'rgba(255,225,200,.12)');
      r.addColorStop(1, 'rgba(255,225,200,0)');
      ctx.fillStyle = r;
      ctx.fillRect(i * T + 4, j * T + 4, T - 8, T - 8);
      // bevel
      ctx.fillStyle = 'rgba(255,235,215,.18)';
      ctx.fillRect(i * T + 4, j * T + 4, T - 8, 3);
      ctx.fillStyle = 'rgba(40,15,5,.18)';
      ctx.fillRect(i * T + 4, (j + 1) * T - 7, T - 8, 3);
    }
  }
  return c;
}

// Graphite perforated steel for the shelf backs.
export function pegboardCanvas(): HTMLCanvasElement {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#45484f');
  g.addColorStop(1, '#3a3c42');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 8; j++) {
      ctx.fillStyle = '#1d1e22';
      ctx.beginPath();
      ctx.arc(8 + i * 16, 8 + j * 16, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.fillRect(6 + i * 16, 10.5 + j * 16, 4, 1);
    }
  }
  return c;
}

// Fruit skin: soft blotches, pores and a highlight; tinted per instance by colour.
export function fruitSkinCanvas(kind: 'smooth' | 'pored' | 'striped'): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);
  let seed = kind === 'pored' ? 7 : kind === 'striped' ? 3 : 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 60; k++) {
    const x = rnd() * 256;
    const y = 10 + rnd() * 108;
    const r = 8 + rnd() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const warm = rnd() < 0.5;
    g.addColorStop(0, warm ? 'rgba(255,230,160,.35)' : 'rgba(120,60,40,.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (kind === 'striped') {
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = 'rgba(40,70,20,.35)';
      ctx.fillRect(i * 16 + rnd() * 4, 0, 4 + rnd() * 3, 128);
    }
  }
  const dots = kind === 'pored' ? 900 : 260;
  for (let k = 0; k < dots; k++) {
    ctx.fillStyle = kind === 'pored' ? 'rgba(90,60,10,.22)' : 'rgba(255,245,210,.5)';
    ctx.fillRect(rnd() * 256, rnd() * 128, 1.4, 1.4);
  }
  // darker near the stem and the bottom
  const v = ctx.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(60,40,10,.35)');
  v.addColorStop(0.12, 'rgba(0,0,0,0)');
  v.addColorStop(0.88, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(40,20,10,.3)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 256, 128);
  return c;
}

// A cake: cream sides with piping, a glazed top with berries.
export function cakeCanvas(p: Product): [HTMLCanvasElement, HTMLCanvasElement] {
  const n = p.name.toLowerCase();
  const choc = has(n, 'шоколад', 'choco', 'прага', 'наполеон') ;
  const berry = has(n, 'клубник', 'малин', 'berry', 'гелос', 'олу');
  const cream = choc ? '#5a3020' : berry ? '#f6d3dc' : '#f7ecd8';
  const glaze = choc ? '#3a1d12' : berry ? '#e05472' : '#f3e1bf';
  const [side, s] = canvas(512, 128);
  s.fillStyle = cream;
  s.fillRect(0, 0, 512, 128);
  // sponge layers
  for (const y of [40, 80]) {
    s.fillStyle = choc ? '#2b140c' : '#e2b46a';
    s.fillRect(0, y, 512, 10);
  }
  // piping on top edge and bottom edge
  for (let i = 0; i < 32; i++) {
    for (const [y, r] of [[8, 9], [120, 8]] as const) {
      const g = s.createRadialGradient(i * 16 + 6, y - 3, 1, i * 16 + 8, y, r);
      g.addColorStop(0, '#fffaf0');
      g.addColorStop(1, choc ? '#7a4a30' : '#ead9bd');
      s.fillStyle = g;
      s.beginPath();
      s.arc(i * 16 + 8, y, r, 0, Math.PI * 2);
      s.fill();
    }
  }
  const [top, t] = canvas(256, 256);
  const g = t.createRadialGradient(110, 110, 10, 128, 128, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.2, glaze);
  g.addColorStop(1, glaze);
  t.fillStyle = g;
  t.fillRect(0, 0, 256, 256);
  // berries / rosettes round the rim
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = 128 + Math.cos(a) * 92;
    const y = 128 + Math.sin(a) * 92;
    t.fillStyle = '#fff6ea';
    t.beginPath();
    t.arc(x, y, 14, 0, Math.PI * 2);
    t.fill();
    t.fillStyle = berry ? '#c8102e' : choc ? '#f1d9a8' : '#d8232a';
    t.beginPath();
    t.arc(x, y - 2, 7, 0, Math.PI * 2);
    t.fill();
  }
  // a name in chocolate script
  t.save();
  t.translate(128, 128);
  t.rotate(-0.12);
  fitText(t, p.name, 0, 0, 150, 60, { size: 26, min: 12, weight: 700, italic: true, lines: 2, color: choc ? '#f3e1bf' : '#5a2a18' });
  t.restore();
  return [side, top];
}

// Brand plate on the trolley handle.
export function brandPlate(c: HTMLCanvasElement, name: string) {
  const ctx = c.getContext('2d')!;
  const W = c.width;
  const H = c.height;
  ctx.fillStyle = '#d8232a';
  ctx.fillRect(0, 0, W, H);
  const r = H * 0.32;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(H * 0.55, H / 2, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8232a';
  ctx.lineWidth = H * 0.06;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(H * 0.55 - r * 0.55, H / 2 - r * 0.2);
  ctx.lineTo(H * 0.55 + r * 0.55, H / 2 - r * 0.2);
  ctx.lineTo(H * 0.55 + r * 0.38, H / 2 + r * 0.45);
  ctx.lineTo(H * 0.55 - r * 0.38, H / 2 + r * 0.45);
  ctx.closePath();
  ctx.stroke();
  fitText(ctx, name, H * 1.1 + (W - H * 1.2) / 2, H / 2 + 2, W - H * 1.3, H * 0.8, {
    size: Math.round(H * 0.62), min: 10, weight: 800, lines: 1, color: '#fff', italic: false,
  });
}

// Soft dark gradient for fake shadows under shelves.
export function shadowCanvas(): HTMLCanvasElement {
  const [c, ctx] = canvas(64, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(40,25,15,.45)');
  g.addColorStop(1, 'rgba(40,25,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

// Clear water bottles get a see-through material.
export function isWater(p: Product): boolean {
  return has(`${p.name} ${p.brand}`.toLowerCase(), 'suv', 'water', 'вода', 'hydro', 'об ', 'оби ');
}

// Bread crust: golden-brown with lighter scores and a dusting of flour.
export function crustCanvas(): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#8a4a1c');
  g.addColorStop(0.5, '#c27a36');
  g.addColorStop(1, '#8a4a1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  let seed = 9;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) {
    const x = 30 + i * 48;
    const sg = ctx.createLinearGradient(x - 10, 0, x + 10, 0);
    sg.addColorStop(0, 'rgba(240,200,140,0)');
    sg.addColorStop(0.5, 'rgba(240,200,140,.85)');
    sg.addColorStop(1, 'rgba(240,200,140,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x, 64, 9, 40, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let k = 0; k < 500; k++) {
    ctx.fillStyle = rnd() < 0.6 ? 'rgba(255,245,225,.35)' : 'rgba(70,30,5,.25)';
    ctx.fillRect(rnd() * 256, rnd() * 128, 1.5, 1.5);
  }
  return c;
}

// The top of a round Tajik non: a glossy golden rim, a pale stamped centre, sesame.
export function nonTopCanvas(sesame: boolean): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#9a541e';
  ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 128, 30, 128, 128, 128);
  g.addColorStop(0, '#e8c088');
  g.addColorStop(0.42, '#dfae6a');
  g.addColorStop(0.55, '#b86a28');
  g.addColorStop(0.8, '#c97c34');
  g.addColorStop(1, '#8a4a1c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 128, 0, Math.PI * 2);
  ctx.fill();
  // stamped pattern in rings
  ctx.fillStyle = 'rgba(120,60,20,.55)';
  for (const [r, n] of [[0, 1], [18, 8], [36, 14], [52, 20]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  let seed = 4;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (sesame) {
    for (let k = 0; k < 160; k++) {
      const a = rnd() * Math.PI * 2;
      const r = 70 + rnd() * 45;
      ctx.save();
      ctx.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      ctx.rotate(rnd() * 3);
      ctx.fillStyle = '#f6e7c4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // glaze sheen on the rim
  const sh = ctx.createRadialGradient(100, 90, 10, 128, 128, 128);
  sh.addColorStop(0.55, 'rgba(255,230,190,0)');
  sh.addColorStop(0.75, 'rgba(255,230,190,.25)');
  sh.addColorStop(0.95, 'rgba(255,230,190,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, 256, 256);
  return c;
}

// A carved wooden lattice for the front of the produce stands: oak with a dark geometric
// fretwork of interlocking octagons.
export function latticeCanvas(): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#8c5a32');
  g.addColorStop(1, '#6e4426');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#3a2414';
  ctx.lineWidth = 5;
  const oct = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  };
  for (let x = 0; x <= 256; x += 64) for (let y = 0; y <= 128; y += 64) {
    oct(x, y, 30);
    oct(x + 32, y + 32, 18);
  }
  // fine grain
  ctx.strokeStyle = 'rgba(255,230,190,.08)';
  ctx.lineWidth = 1;
  for (let y = 2; y < 128; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 2);
    ctx.stroke();
  }
  return c;
}

// ---- food pictures: what is inside, drawn on the pack (as real packs show their contents) ----
type G = CanvasRenderingContext2D;
function rnd(seed: number) {
  let a = (Math.abs(seed | 0) % 2147483646) + 1;
  return () => ((a = (a * 16807) % 2147483647) / 2147483647);
}
function blob(g: G, x: number, y: number, rx: number, ry: number, col: string, rot = 0, shine = true) {
  const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.35, Math.min(rx, ry) * 0.1, x, y, Math.max(rx, ry));
  gr.addColorStop(0, shine ? '#ffffffcc' : col);
  gr.addColorStop(0.3, col);
  gr.addColorStop(1, shade(col, -0.35));
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  g.fill();
}
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + (k > 0 ? (255 - c) * k : c * k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function heap(g: G, cx: number, cy: number, r: number, n: number, size: number, cols: string[], seed: number, ry = 0.7) {
  const R = rnd(seed);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const d = Math.sqrt(R()) * r;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.55 + (d / r) * r * 0.1;
    blob(g, x, y, size, size * ry, cols[i % cols.length], R() * 3);
  }
}
function bowl(g: G, cx: number, cy: number, r: number) {
  g.fillStyle = '#f4f1ea';
  g.beginPath();
  g.ellipse(cx, cy, r, r * 0.3, 0, 0, Math.PI);
  g.lineTo(cx - r, cy);
  g.fill();
  g.beginPath();
  g.moveTo(cx - r, cy);
  g.quadraticCurveTo(cx, cy + r * 1.05, cx + r, cy);
  g.fill();
  g.strokeStyle = '#c9c2b4';
  g.lineWidth = Math.max(1, r * 0.04);
  g.beginPath();
  g.ellipse(cx, cy, r, r * 0.3, 0, 0, Math.PI * 2);
  g.stroke();
}
function bubbles(g: G, cx: number, cy: number, r: number, seed: number) {
  const R = rnd(seed);
  for (let i = 0; i < 9; i++) {
    const x = cx + (R() - 0.5) * r * 2;
    const y = cy + (R() - 0.5) * r * 1.6;
    const s = r * (0.1 + R() * 0.18);
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.arc(x, y, s, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(120,190,255,.8)';
    g.lineWidth = Math.max(1, s * 0.12);
    g.stroke();
  }
}
function sparkle(g: G, x: number, y: number, s: number) {
  g.fillStyle = '#ffffff';
  g.beginPath();
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const d = k % 2 ? s * 0.25 : s;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.fill();
}
function drop(g: G, x: number, y: number, s: number, col: string) {
  const gr = g.createLinearGradient(x - s, y - s, x + s, y + s);
  gr.addColorStop(0, '#ffffff');
  gr.addColorStop(0.4, col);
  gr.addColorStop(1, shade(col, -0.4));
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(x, y - s * 1.5);
  g.quadraticCurveTo(x + s, y, x + s * 0.8, y + s * 0.5);
  g.arc(x, y + s * 0.4, s * 0.8, 0.1, Math.PI - 0.1);
  g.quadraticCurveTo(x - s, y, x, y - s * 1.5);
  g.fill();
}
function cup(g: G, cx: number, cy: number, r: number, drink: string) {
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(cx - r * 0.7, cy - r * 0.3);
  g.lineTo(cx + r * 0.7, cy - r * 0.3);
  g.quadraticCurveTo(cx + r * 0.65, cy + r * 0.6, cx, cy + r * 0.6);
  g.quadraticCurveTo(cx - r * 0.65, cy + r * 0.6, cx - r * 0.7, cy - r * 0.3);
  g.fill();
  g.strokeStyle = '#ffffff';
  g.lineWidth = r * 0.12;
  g.beginPath();
  g.arc(cx + r * 0.75, cy, r * 0.22, -1.4, 1.4);
  g.stroke();
  g.fillStyle = drink;
  g.beginPath();
  g.ellipse(cx, cy - r * 0.3, r * 0.66, r * 0.14, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.7)';
  g.lineWidth = r * 0.06;
  for (const k of [-1, 0, 1]) {
    g.beginPath();
    g.moveTo(cx + k * r * 0.25, cy - r * 0.5);
    g.bezierCurveTo(cx + k * r * 0.25 + r * 0.15, cy - r * 0.7, cx + k * r * 0.25 - r * 0.15, cy - r * 0.85, cx + k * r * 0.25, cy - r * 1.0);
    g.stroke();
  }
}
function leaf(g: G, x: number, y: number, s: number, rot: number, col = '#3f9a3a') {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, -s);
  g.quadraticCurveTo(s * 0.6, 0, 0, s);
  g.quadraticCurveTo(-s * 0.6, 0, 0, -s);
  g.fill();
  g.strokeStyle = shade(col, -0.3);
  g.lineWidth = Math.max(1, s * 0.06);
  g.beginPath();
  g.moveTo(0, -s);
  g.lineTo(0, s);
  g.stroke();
  g.restore();
}
function wheat(g: G, cx: number, cy: number, r: number) {
  g.strokeStyle = '#c9963a';
  g.lineWidth = Math.max(1, r * 0.05);
  for (const k of [-1, 0, 1]) {
    const bx = cx + k * r * 0.3;
    g.beginPath();
    g.moveTo(bx, cy + r);
    g.quadraticCurveTo(bx + k * r * 0.1, cy, bx + k * r * 0.25, cy - r * 0.3);
    g.stroke();
    for (let i = 0; i < 5; i++) {
      const y = cy - r * 0.3 - i * r * 0.15;
      const x = bx + k * r * 0.25 + k * i * r * 0.03;
      blob(g, x - r * 0.07, y, r * 0.07, r * 0.12, '#e3b04f', -0.5, false);
      blob(g, x + r * 0.07, y, r * 0.07, r * 0.12, '#e3b04f', 0.5, false);
    }
  }
}
function fruitArt(g: G, n: string, cx: number, cy: number, r: number, seed: number) {
  const col = has(n, 'анор') ? '#b0182c' : has(n, 'шафтол', 'зардол') ? '#f29a4a' : has(n, 'лимон', 'лимӯ') ? '#f2d43a' : has(n, 'ангур') ? '#6d2f6d' : has(n, 'олу', 'гилос') ? '#8e1730' : '#cf2f2f';
  heap(g, cx, cy + r * 0.1, r * 0.55, 5, r * 0.32, [col, shade(col, 0.15), shade(col, -0.1)], seed, 0.95);
  leaf(g, cx + r * 0.35, cy - r * 0.45, r * 0.22, 0.8);
  if (has(n, 'лимон')) for (let k = 0; k < 4; k++) sparkle(g, cx - r * 0.5 + k * r * 0.35, cy - r * 0.6, r * 0.06);
}
// Returns false when it has nothing for this product (the caller then draws its own emblem).
export function foodArt(g: G, name: string, cx: number, cy: number, r: number, seed: number): boolean {
  const n = name.toLowerCase();
  g.save();
  let ok = true;
  if (has(n, 'биринҷ', 'guruch', 'рис')) {
    bowl(g, cx, cy, r * 0.85);
    heap(g, cx, cy - r * 0.05, r * 0.6, 60, r * 0.06, ['#fbfaf4', '#efe9da'], seed, 0.45);
  } else if (has(n, 'макарон', 'вермишел', 'makaron')) {
    const R = rnd(seed);
    g.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const x = cx + (R() - 0.5) * r * 1.4;
      const y = cy + (R() - 0.5) * r * 0.9;
      g.strokeStyle = i % 2 ? '#e8b64a' : '#f3c962';
      g.lineWidth = r * (has(n, 'вермишел') ? 0.06 : 0.14);
      g.beginPath();
      g.arc(x, y, r * 0.22, R() * 6, R() * 6 + 1.8);
      g.stroke();
    }
  } else if (has(n, 'орд', 'un ')) {
    wheat(g, cx, cy, r * 0.95);
  } else if (has(n, 'шакар', 'shakar', 'сахар')) {
    const R = rnd(seed);
    for (let i = 0; i < 7; i++) {
      const x = cx + (i % 3 - 1) * r * 0.45 + (R() - 0.5) * r * 0.1;
      const y = cy + Math.floor(i / 3) * r * 0.4 - r * 0.2;
      g.fillStyle = '#ffffff';
      g.fillRect(x - r * 0.18, y - r * 0.18, r * 0.36, r * 0.36);
      g.fillStyle = '#dfe3ea';
      g.fillRect(x - r * 0.18, y + r * 0.1, r * 0.36, r * 0.08);
    }
  } else if (has(n, 'нахӯд')) {
    bowl(g, cx, cy + r * 0.1, r * 0.85);
    heap(g, cx, cy, r * 0.6, 26, r * 0.12, ['#e2c27c', '#d4ae62'], seed, 0.9);
  } else if (has(n, 'ловия')) {
    bowl(g, cx, cy + r * 0.1, r * 0.85);
    heap(g, cx, cy, r * 0.6, 24, r * 0.14, ['#9c2d2a', '#b5433a', '#7d2220'], seed, 0.6);
  } else if (has(n, 'гречка', 'ярма', 'ҷав')) {
    bowl(g, cx, cy + r * 0.1, r * 0.85);
    heap(g, cx, cy, r * 0.6, 50, r * 0.07, ['#8a5a32', '#a06a3c', '#6f4628'], seed, 0.8);
  } else if (has(n, 'равған', 'yog')) {
    for (let k = 0; k < 12; k++) leaf(g, cx + Math.cos((k / 12) * 6.28) * r * 0.5, cy + Math.sin((k / 12) * 6.28) * r * 0.5, r * 0.25, (k / 12) * 6.28 + 1.57, '#f2c21c');
    blob(g, cx, cy, r * 0.35, r * 0.35, '#5a3a1a', 0, false);
    drop(g, cx + r * 0.6, cy + r * 0.45, r * 0.2, '#f0c23a');
  } else if (has(n, 'намак')) {
    bowl(g, cx, cy + r * 0.1, r * 0.8);
    heap(g, cx, cy, r * 0.55, 40, r * 0.06, ['#ffffff', '#e8eef5'], seed, 1);
    sparkle(g, cx + r * 0.5, cy - r * 0.4, r * 0.15);
  } else if (has(n, 'ширчой')) {
    cup(g, cx, cy + r * 0.1, r * 0.8, '#d9b48a');
  } else if (has(n, 'чой', 'choy')) {
    cup(g, cx - r * 0.1, cy + r * 0.15, r * 0.75, '#8a3d12');
    leaf(g, cx + r * 0.65, cy - r * 0.35, r * 0.25, 0.6);
    leaf(g, cx + r * 0.75, cy + r * 0.05, r * 0.2, 1.6);
  } else if (has(n, 'кофе', 'qahva')) {
    cup(g, cx, cy + r * 0.15, r * 0.75, '#3a1f10');
    heap(g, cx, cy + r * 0.75, r * 0.5, 6, r * 0.12, ['#4a2a14'], seed, 0.7);
  } else if (has(n, 'шоколад', 'shokolad')) {
    g.translate(cx, cy);
    g.rotate(-0.25);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const x = -r * 0.6 + i * r * 0.42;
      const y = -r * 0.4 + j * r * 0.42;
      g.fillStyle = has(n, 'талх') ? '#3a1d10' : has(n, 'ширин', 'шир') ? '#7a4a2a' : '#5a2e18';
      g.fillRect(x, y, r * 0.38, r * 0.38);
      g.fillStyle = 'rgba(255,255,255,.18)';
      g.fillRect(x, y, r * 0.38, r * 0.06);
    }
  } else if (has(n, 'конфет')) {
    const cols = ['#d6243a', '#f2b11c', '#2a7bd6', '#2fa35a', '#8a3fb8'];
    const R = rnd(seed);
    for (let i = 0; i < 6; i++) {
      const x = cx + (R() - 0.5) * r * 1.2;
      const y = cy + (R() - 0.5) * r * 0.9;
      const c = cols[i % cols.length];
      g.fillStyle = c;
      for (const e of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + e * r * 0.15, y);
        g.lineTo(x + e * r * 0.35, y - r * 0.1);
        g.lineTo(x + e * r * 0.35, y + r * 0.1);
        g.fill();
      }
      blob(g, x, y, r * 0.17, r * 0.12, c);
    }
  } else if (has(n, 'вафли')) {
    for (let k = 0; k < 3; k++) {
      const y = cy - r * 0.4 + k * r * 0.33;
      g.fillStyle = '#d9a95c';
      g.fillRect(cx - r * 0.75, y, r * 1.5, r * 0.26);
      g.strokeStyle = '#b8843c';
      g.lineWidth = Math.max(1, r * 0.03);
      for (let i = 1; i < 8; i++) {
        g.beginPath();
        g.moveTo(cx - r * 0.75 + (i * r * 1.5) / 8, y);
        g.lineTo(cx - r * 0.75 + (i * r * 1.5) / 8, y + r * 0.26);
        g.stroke();
      }
      g.fillStyle = '#6b3a1c';
      g.fillRect(cx - r * 0.75, y + r * 0.26, r * 1.5, r * 0.05);
    }
  } else if (has(n, 'печене', 'pechen', 'крекер', 'сухорӣ')) {
    const R = rnd(seed);
    for (let i = 0; i < 4; i++) {
      const x = cx + (i - 1.5) * r * 0.42;
      const y = cy + (i % 2) * r * 0.2;
      blob(g, x, y, r * 0.33, r * 0.33, has(n, 'овёс') ? '#b8894f' : '#d8a560', 0, false);
      g.fillStyle = has(n, 'овёс') ? '#8a6234' : '#4a2a14';
      for (let k = 0; k < 5; k++) g.fillRect(x + (R() - 0.5) * r * 0.4, y + (R() - 0.5) * r * 0.4, r * 0.05, r * 0.05);
    }
  } else if (has(n, 'мармелад')) {
    heap(g, cx, cy, r * 0.55, 9, r * 0.2, ['#e63950', '#f5a623', '#7ed321', '#bd10e0', '#f8e71c'], seed, 1);
  } else if (has(n, 'ҳалво', 'holva', 'халва')) {
    g.fillStyle = '#c9a26a';
    g.fillRect(cx - r * 0.7, cy - r * 0.35, r * 1.4, r * 0.7);
    g.fillStyle = '#b48a52';
    for (let k = 0; k < 30; k++) g.fillRect(cx - r * 0.7 + ((k * 37) % 100) / 100 * r * 1.4, cy - r * 0.35 + ((k * 61) % 100) / 100 * r * 0.7, r * 0.05, r * 0.03);
    for (let k = 0; k < 6; k++) leaf(g, cx - r * 0.5 + k * r * 0.2, cy - r * 0.55, r * 0.08, 0, '#f2c21c');
  } else if (has(n, 'зефир')) {
    for (let i = 0; i < 3; i++) {
      blob(g, cx + (i - 1) * r * 0.5, cy, r * 0.3, r * 0.3, i % 2 ? '#ffffff' : '#f7b5c8');
    }
  } else if (has(n, 'ирис', 'карамел')) {
    heap(g, cx, cy, r * 0.5, 8, r * 0.2, ['#c88a3a', '#e0a654'], seed, 0.8);
  } else if (has(n, 'панир', 'pishloq', 'сыр')) {
    g.fillStyle = '#f4c542';
    g.beginPath();
    g.moveTo(cx - r * 0.7, cy + r * 0.4);
    g.lineTo(cx + r * 0.7, cy + r * 0.4);
    g.lineTo(cx + r * 0.7, cy - r * 0.1);
    g.lineTo(cx - r * 0.7, cy + r * 0.05);
    g.closePath();
    g.fill();
    g.fillStyle = '#d9a52a';
    for (const [x, y, s] of [[-0.3, 0.2, 0.1], [0.2, 0.25, 0.07], [0.45, 0.05, 0.08]]) {
      g.beginPath();
      g.arc(cx + x * r, cy + y * r, s * r, 0, Math.PI * 2);
      g.fill();
    }
  } else if (has(n, 'маска', 'sariyog')) {
    g.fillStyle = '#f6dc7a';
    g.fillRect(cx - r * 0.6, cy - r * 0.2, r * 1.2, r * 0.5);
    g.fillStyle = '#fbe9a6';
    g.fillRect(cx - r * 0.6, cy - r * 0.3, r * 1.2, r * 0.12);
    leaf(g, cx + r * 0.6, cy - r * 0.5, r * 0.2, 0.8);
  } else if (has(n, 'шир', 'кефир', 'қатиқ', 'йогурт', 'чакка', 'творог', 'қаймоқ', 'sut', 'qatiq')) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(cx - r * 0.35, cy - r * 0.6);
    g.lineTo(cx + r * 0.35, cy - r * 0.6);
    g.lineTo(cx + r * 0.28, cy + r * 0.6);
    g.lineTo(cx - r * 0.28, cy + r * 0.6);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.arc(cx + Math.cos(k) * r * 0.55, cy - r * 0.65 + Math.sin(k * 2) * r * 0.15, r * (0.08 + (k % 3) * 0.04), 0, Math.PI * 2);
      g.fill();
    }
    if (has(n, 'йогурт')) heap(g, cx + r * 0.55, cy + r * 0.4, r * 0.15, 4, r * 0.12, ['#c4243a'], seed, 1);
  } else if (has(n, 'нон', 'кулча', 'батон', 'булочка', 'фатир', 'non', 'хлеб')) {
    blob(g, cx, cy, r * 0.75, r * 0.45, '#c9873e', 0, true);
    g.strokeStyle = '#8a5424';
    g.lineWidth = r * 0.05;
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(cx + k * r * 0.22 - r * 0.08, cy - r * 0.2);
      g.lineTo(cx + k * r * 0.22 + r * 0.08, cy + r * 0.15);
      g.stroke();
    }
  } else if (has(n, 'ҳасиб', 'сосиска', 'kolbasa')) {
    for (let k = 0; k < 3; k++) blob(g, cx, cy - r * 0.35 + k * r * 0.33, r * 0.75, r * 0.14, '#c0604f', 0.1);
  } else if (has(n, 'мурғ', 'tovuq')) {
    blob(g, cx, cy, r * 0.65, r * 0.45, '#d58a3e');
    blob(g, cx - r * 0.55, cy + r * 0.25, r * 0.22, r * 0.12, '#b8692a', 0.5);
    blob(g, cx + r * 0.55, cy + r * 0.25, r * 0.22, r * 0.12, '#b8692a', -0.5);
  } else if (has(n, 'гӯшт', 'қийма', "go'sht")) {
    blob(g, cx, cy, r * 0.7, r * 0.45, '#9e2a2e', 0.2);
    g.strokeStyle = 'rgba(255,240,230,.7)';
    g.lineWidth = r * 0.05;
    g.beginPath();
    g.ellipse(cx + r * 0.1, cy, r * 0.45, r * 0.25, 0.2, 0.4, 2.6);
    g.stroke();
  } else if (has(n, 'ҷомашӯӣ', 'кондитсионер', 'сафедкунанда')) {
    // a clean shirt in suds
    g.fillStyle = has(n, 'кондитсионер') ? '#f7c6dc' : '#ffffff';
    g.beginPath();
    g.moveTo(cx - r * 0.3, cy - r * 0.55);
    g.lineTo(cx - r * 0.75, cy - r * 0.3);
    g.lineTo(cx - r * 0.55, cy - r * 0.05);
    g.lineTo(cx - r * 0.4, cy - r * 0.15);
    g.lineTo(cx - r * 0.4, cy + r * 0.6);
    g.lineTo(cx + r * 0.4, cy + r * 0.6);
    g.lineTo(cx + r * 0.4, cy - r * 0.15);
    g.lineTo(cx + r * 0.55, cy - r * 0.05);
    g.lineTo(cx + r * 0.75, cy - r * 0.3);
    g.lineTo(cx + r * 0.3, cy - r * 0.55);
    g.quadraticCurveTo(cx, cy - r * 0.35, cx - r * 0.3, cy - r * 0.55);
    g.fill();
    bubbles(g, cx, cy + r * 0.4, r * 0.8, seed);
    sparkle(g, cx + r * 0.6, cy - r * 0.6, r * 0.15);
  } else if (has(n, 'шампун', 'бальзам')) {
    for (let k = 0; k < 5; k++) leaf(g, cx + Math.cos(k * 1.256) * r * 0.32, cy + Math.sin(k * 1.256) * r * 0.32, r * 0.3, k * 1.256 + 1.57, k % 2 ? '#f6a5c0' : '#fbd0de');
    blob(g, cx, cy, r * 0.16, r * 0.16, '#f2c21c', 0, false);
    leaf(g, cx + r * 0.6, cy + r * 0.5, r * 0.25, 2.2);
    bubbles(g, cx - r * 0.5, cy + r * 0.5, r * 0.3, seed);
  } else if (has(n, 'зарфшӯй', 'собуни моеъ')) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(cx - r * 0.1, cy + r * 0.2, r * 0.7, r * 0.25, 0, 0, Math.PI * 2);
    g.fill();
    blob(g, cx + r * 0.5, cy - r * 0.3, r * 0.3, r * 0.22, has(n, 'собун') ? '#f29ac0' : '#f2d43a');
    leaf(g, cx + r * 0.75, cy - r * 0.55, r * 0.18, 0.8);
    bubbles(g, cx - r * 0.3, cy - r * 0.2, r * 0.5, seed);
  } else if (has(n, 'спрей', 'шиша', 'ойна')) {
    g.fillStyle = 'rgba(190,230,255,.9)';
    g.fillRect(cx - r * 0.6, cy - r * 0.6, r * 1.2, r * 1.2);
    g.strokeStyle = '#ffffff';
    g.lineWidth = r * 0.08;
    g.strokeRect(cx - r * 0.6, cy - r * 0.6, r * 1.2, r * 1.2);
    g.beginPath();
    g.moveTo(cx, cy - r * 0.6);
    g.lineTo(cx, cy + r * 0.6);
    g.stroke();
    for (const [x, y, s] of [[-0.3, -0.3, 0.2], [0.3, 0.2, 0.15], [0.35, -0.35, 0.1]]) sparkle(g, cx + x * r, cy + y * r, s * r);
  } else if (has(n, 'тозакунанда', 'ҳаммом', 'фарш', 'ошхона')) {
    drop(g, cx - r * 0.2, cy, r * 0.4, has(n, 'ҳаммом') ? '#3a8ee6' : has(n, 'фарш') ? '#6cc04a' : '#f28c28');
    for (const [x, y, s] of [[0.45, -0.45, 0.2], [0.55, 0.2, 0.13], [-0.6, -0.5, 0.1]]) sparkle(g, cx + x * r, cy + y * r, s * r);
  } else if (has(n, 'коғази ҳоҷатхона', 'салфетка', 'qog')) {
    for (let k = 0; k < 3; k++) {
      const x = cx + (k - 1) * r * 0.48;
      g.fillStyle = '#ffffff';
      g.fillRect(x - r * 0.22, cy - r * 0.35, r * 0.44, r * 0.7);
      g.fillStyle = '#e9edf2';
      g.beginPath();
      g.ellipse(x, cy - r * 0.35, r * 0.22, r * 0.08, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#b8c2cc';
      g.beginPath();
      g.ellipse(x, cy - r * 0.35, r * 0.07, r * 0.03, 0, 0, Math.PI * 2);
      g.fill();
    }
    leaf(g, cx + r * 0.7, cy + r * 0.5, r * 0.18, 2.4);
  } else if (has(n, 'хамираи дандон')) {
    g.lineCap = 'round';
    for (const [c, o] of [['#ffffff', 0], ['#d6243a', -0.08], ['#2a7bd6', 0.08]] as const) {
      g.strokeStyle = c;
      g.lineWidth = r * 0.1;
      g.beginPath();
      g.moveTo(cx - r * 0.6, cy + o * r);
      g.bezierCurveTo(cx - r * 0.2, cy - r * 0.4 + o * r, cx + r * 0.2, cy + r * 0.4 + o * r, cx + r * 0.6, cy + o * r);
      g.stroke();
    }
    sparkle(g, cx + r * 0.5, cy - r * 0.5, r * 0.15);
  } else if (has(n, 'собун')) {
    blob(g, cx, cy, r * 0.6, r * 0.38, '#f6d2e2');
    bubbles(g, cx, cy - r * 0.5, r * 0.5, seed);
  } else if (has(n, 'шарбат', 'компот', 'sharbat', 'juice')) {
    fruitArt(g, n, cx, cy, r, seed);
  } else if (has(n, 'лимонад')) {
    blob(g, cx - r * 0.25, cy + r * 0.1, r * 0.38, r * 0.3, '#f2d43a');
    leaf(g, cx + r * 0.3, cy - r * 0.3, r * 0.25, 0.6);
    bubbles(g, cx + r * 0.3, cy + r * 0.3, r * 0.4, seed);
  } else if (has(n, 'газдор', 'кола')) {
    bubbles(g, cx, cy, r * 0.7, seed);
  } else if (has(n, 'об', 'suv', 'вода')) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(cx - r * 0.8, cy + r * 0.4);
    g.lineTo(cx - r * 0.2, cy - r * 0.5);
    g.lineTo(cx + r * 0.1, cy - r * 0.1);
    g.lineTo(cx + r * 0.35, cy - r * 0.35);
    g.lineTo(cx + r * 0.8, cy + r * 0.4);
    g.fill();
    g.fillStyle = '#9dc9ea';
    g.beginPath();
    g.moveTo(cx - r * 0.8, cy + r * 0.4);
    g.lineTo(cx - r * 0.45, cy - r * 0.1);
    g.lineTo(cx - r * 0.2, cy + r * 0.1);
    g.lineTo(cx + r * 0.2, cy + r * 0.05);
    g.lineTo(cx + r * 0.8, cy + r * 0.4);
    g.fill();
    drop(g, cx + r * 0.55, cy - r * 0.55, r * 0.15, '#4aa3e6');
  } else ok = false;
  g.restore();
  return ok;
}

// A barcode in the corner, as on every real pack.
export function barcode(g: G, x: number, y: number, w: number, h: number, seed: number) {
  g.fillStyle = '#ffffff';
  g.fillRect(x, y, w, h);
  const R = rnd(seed);
  g.fillStyle = '#111';
  let px = x + w * 0.08;
  while (px < x + w * 0.92) {
    const bw = Math.max(0.6, (w / 40) * (1 + Math.floor(R() * 3)));
    g.fillRect(px, y + h * 0.1, bw, h * 0.8);
    px += bw + Math.max(0.6, (w / 40) * (1 + Math.floor(R() * 2)));
  }
}
