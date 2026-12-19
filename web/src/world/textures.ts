// Everything the store prints: packs, price tags, signs and posters, drawn on canvases.
import type { Category, Product } from '../api';
import { money } from '../i18n';

export type Shape = 'box' | 'carton' | 'bottle' | 'bag' | 'bar' | 'loaf' | 'flat' | 'fruit' | 'tray' | 'cake';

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
  const liquid = /\d\s*(l|ml|л|мл|litr)\b/.test(size);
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
  const sat = 52 + ((hsh >> 9) % 28);
  const lit = 36 + ((hsh >> 15) % 14);
  const accent = (hue + 150 + ((hsh >> 4) % 60)) % 360;
  const style = hsh % 3;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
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
  const er = w * 0.19;
  const rg = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.3, er * 0.1, ex, ey, er);
  rg.addColorStop(0, `hsl(${accent}, 90%, 78%)`);
  rg.addColorStop(1, `hsl(${accent}, 75%, 46%)`);
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(ex, ey, er, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.restore();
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
  const [c, ctx] = canvas(S, S);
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
