// A fuller store: fresh tables dressed with many kinds of fruit and vegetables, island stands
// of crisps, coffee and rusks, ice cream chest freezers, and upright fridges of cold drinks.
// These goods are scenery: they are not in the catalog and cannot be taken.
import * as THREE from 'three';
import type { Face, Layout, Rect } from './layout';
import { canvas, fitText, fruitSkinCanvas } from './textures';
import { at, Batch, faceMatrix, lambert } from './util';

type Tex = (c: HTMLCanvasElement) => THREE.Texture;

function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- fruit and vegetables
interface Kind {
  name: string; // the card on the crate (Tajik)
  color: string;
  r: number; // radius in metres
  s: [number, number, number]; // shape: stretch along x, y, z
  geo: 'round' | 'cone';
  skin: 'smooth' | 'pored' | 'striped';
  rough: number;
}
const KINDS: Kind[] = [
  { name: 'Анор', color: '#a3142a', r: 0.045, s: [1, 0.95, 1], geo: 'round', skin: 'smooth', rough: 0.4 },
  { name: 'Хурмо', color: '#ec6a12', r: 0.042, s: [1, 0.75, 1], geo: 'round', skin: 'smooth', rough: 0.3 },
  { name: 'Мандарин', color: '#f48a12', r: 0.033, s: [1, 0.85, 1], geo: 'round', skin: 'pored', rough: 0.5 },
  { name: 'Лиму', color: '#f0d22e', r: 0.032, s: [1, 1, 1.3], geo: 'round', skin: 'pored', rough: 0.45 },
  { name: 'Пиёз', color: '#c48434', r: 0.04, s: [1, 0.9, 1], geo: 'round', skin: 'striped', rough: 0.7 },
  { name: 'Сабзӣ', color: '#f0721a', r: 0.022, s: [1, 1, 1], geo: 'cone', skin: 'striped', rough: 0.6 },
  { name: 'Карам', color: '#b9d68c', r: 0.1, s: [1, 0.9, 1], geo: 'round', skin: 'striped', rough: 0.6 },
  { name: 'Афлесун', color: '#f2861c', r: 0.04, s: [1, 1, 1], geo: 'round', skin: 'pored', rough: 0.5 },
  { name: 'Лаблабу', color: '#5c1630', r: 0.042, s: [1, 0.95, 1], geo: 'round', skin: 'smooth', rough: 0.65 },
  { name: 'Нок', color: '#c8c24a', r: 0.04, s: [1, 1.25, 1], geo: 'round', skin: 'smooth', rough: 0.4 },
  { name: 'Бодинҷон', color: '#3b1846', r: 0.035, s: [1, 1, 2.4], geo: 'round', skin: 'smooth', rough: 0.25 },
  { name: 'Қаламфури булғорӣ', color: '#d42020', r: 0.042, s: [1, 1.1, 1], geo: 'round', skin: 'smooth', rough: 0.25 },
  { name: 'Себи сабз', color: '#8dc63f', r: 0.039, s: [1, 0.95, 1], geo: 'round', skin: 'smooth', rough: 0.35 },
  { name: 'Харбуза', color: '#e6c95c', r: 0.1, s: [1, 1, 1.45], geo: 'round', skin: 'striped', rough: 0.55 },
  { name: 'Пиёзи сурх', color: '#7c2a4e', r: 0.038, s: [1, 0.9, 1], geo: 'round', skin: 'striped', rough: 0.6 },
  { name: 'Қаламфури зард', color: '#f4c01a', r: 0.042, s: [1, 1.1, 1], geo: 'round', skin: 'smooth', rough: 0.25 },
  { name: 'Сирпиёз', color: '#efe8da', r: 0.026, s: [1, 0.85, 1], geo: 'round', skin: 'striped', rough: 0.7 },
  { name: 'Киви', color: '#7a5a30', r: 0.03, s: [1, 1, 1.3], geo: 'round', skin: 'pored', rough: 0.8 },
  { name: 'Шалғам', color: '#e9dcef', r: 0.04, s: [1, 0.9, 1], geo: 'round', skin: 'smooth', rough: 0.5 },
];

function cardCanvas(name: string) {
  const [c, ctx] = canvas(256, 96);
  ctx.fillStyle = '#fffdf6';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#2f8f3a';
  ctx.fillRect(0, 0, 256, 14);
  fitText(ctx, name, 128, 50, 236, 56, { size: 34, min: 14, weight: 800, lines: 2, color: '#1d2a1f' });
  ctx.fillStyle = '#6b7a6d';
  ctx.font = '600 15px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('1 кг', 128, 88);
  return c;
}

function buildProduce(l: Layout, tex: Tex, group: THREE.Group, b: Batch) {
  const faces = l.faces.filter((f) => f.decor);
  if (!faces.length) return;
  const round = new THREE.SphereGeometry(1, 10, 7);
  const cone = new THREE.ConeGeometry(1, 1, 8).rotateZ(-Math.PI / 2); // lies along x, tip at +x
  const skins = new Map<string, THREE.Texture>();
  const skin = (k: Kind['skin']) => {
    if (!skins.has(k)) skins.set(k, tex(fruitSkinCanvas(k)));
    return skins.get(k)!;
  };
  const per = KINDS.map(() => ({ m: [] as THREE.Matrix4[], c: [] as THREE.Color[] }));
  const rnd = rng(4242);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let next = 0;
  for (const f of faces) {
    const F = faceMatrix(f);
    const bays = Math.max(1, Math.round(f.length / f.bay));
    const w = f.length / bays;
    for (let k = 0; k < bays; k++) {
      const ki = next++ % KINDS.length;
      const kind = KINDS[ki];
      const base = new THREE.Color(kind.color);
      const u0 = -f.length / 2 + w * (k + 0.5);
      // a bed of the same colour under the top layer, so the crate looks full to the brim
      b.add(new THREE.BoxGeometry(1, 1, 1), lambert(base.clone().multiplyScalar(0.55).getStyle(), { roughness: 0.9 }), F.clone().multiply(at(u0, 0.79, -f.depth / 2, w - 0.14, 0.06, f.depth - 0.12)));
      const big = kind.r > 0.07;
      const step = kind.geo === 'cone' ? 0.05 : 2 * kind.r * Math.max(kind.s[0], kind.s[2] * 0.85) * 1.02;
      const cols = Math.max(1, Math.floor((w - 0.16) / step));
      const rows = Math.max(1, Math.floor((f.depth - 0.14) / (kind.geo === 'cone' ? 0.17 : 2 * kind.r * 1.02)));
      for (let layer = 0; layer < (big ? 1 : 2); layer++) {
        for (let i = 0; i < cols - layer; i++) {
          for (let j = 0; j < rows - layer; j++) {
            // the second layer only on the inner cells, as a mound
            if (layer && (i === 0 || j === 0)) continue;
            const u = u0 - (cols * step) / 2 + step * (i + 0.5 + layer * 0.5) + (rnd() - 0.5) * step * 0.2;
            const rowH = kind.geo === 'cone' ? 0.17 : 2 * kind.r * 1.02;
            const z = -0.08 - rowH * (j + 0.5 + layer * 0.5);
            const tiltY = ((-z) / f.depth) * 0.06; // rises a little towards the back
            const k2 = 0.88 + rnd() * 0.24;
            if (kind.geo === 'cone') {
              e.set((rnd() - 0.5) * 0.3, Math.PI / 2 + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.2);
              sc.set(0.16 * k2, kind.r * k2, kind.r * k2);
              p.set(u, 0.83 + layer * 0.035 + tiltY, z);
            } else {
              e.set(rnd() * 0.5, rnd() * Math.PI * 2, rnd() * 0.5);
              sc.set(kind.r * kind.s[0] * k2, kind.r * kind.s[1] * k2, kind.r * kind.s[2] * k2);
              p.set(u, 0.82 + kind.r * kind.s[1] * 0.8 + layer * kind.r * 1.3 + tiltY, z);
            }
            q.setFromEuler(e);
            per[ki].m.push(F.clone().multiply(new THREE.Matrix4().compose(p, q, sc)));
            per[ki].c.push(base.clone().offsetHSL((rnd() - 0.5) * 0.025, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.1));
          }
        }
      }
      // the name card on the front lip
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.083), new THREE.MeshStandardMaterial({ map: tex(cardCanvas(kind.name)), roughness: 0.6 }));
      card.applyMatrix4(F.clone().multiply(at(u0, 0.745, 0.032)).multiply(new THREE.Matrix4().makeRotationX(-0.15)));
      group.add(card);
    }
  }
  KINDS.forEach((kind, i) => {
    const list = per[i];
    if (!list.m.length) return;
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: skin(kind.skin), roughness: kind.rough });
    const mesh = new THREE.InstancedMesh(kind.geo === 'cone' ? cone : round, mat, list.m.length);
    list.m.forEach((m, j) => mesh.setMatrixAt(j, m));
    list.c.forEach((c, j) => mesh.setColorAt(j, c));
    mesh.frustumCulled = false;
    group.add(mesh);
  });
}

// ---------------------------------------------------------------- snacks and coffee
type StandKind = 'chips' | 'coffee' | 'crackers';
const STAND: Record<StandKind, { title: string; band: string; packs: { word: string; sub: string; bg: string; ink: string; pic: string }[] }> = {
  chips: {
    title: 'ЧИПС',
    band: '#e8a512',
    packs: [
      { word: 'ЧИПС', sub: 'бо намак', bg: '#f2c21a', ink: '#7a1d10', pic: '#f6d77a' },
      { word: 'ЧИПС', sub: 'бо панир', bg: '#2a6fd0', ink: '#ffffff', pic: '#f6d77a' },
      { word: 'ЧИПС', sub: 'қаймоқ ва кабуд', bg: '#2f9a48', ink: '#ffffff', pic: '#f6d77a' },
      { word: 'ЧИПС', sub: 'тунд', bg: '#d42a1e', ink: '#fff3c4', pic: '#f6c06a' },
    ],
  },
  coffee: {
    title: 'КОФЕ ВА ЧОЙ',
    band: '#6b3f22',
    packs: [
      { word: 'КОФЕ', sub: 'дона, 250 г', bg: '#3a2216', ink: '#f2d6a2', pic: '#7a4a28' },
      { word: 'КОФЕ', sub: 'майда, 200 г', bg: '#b0121c', ink: '#ffffff', pic: '#5a3218' },
      { word: 'ЧОЙ', sub: 'кабуд, 100 г', bg: '#1f6b3a', ink: '#ffffff', pic: '#8ac06a' },
      { word: 'КОФЕ', sub: '3 дар 1', bg: '#e2b25a', ink: '#3a2216', pic: '#6b3f22' },
    ],
  },
  crackers: {
    title: 'СУХОРӢ ВА КРЕКЕР',
    band: '#c4561a',
    packs: [
      { word: 'СУХОРӢ', sub: 'бо сир', bg: '#7a2fb0', ink: '#ffffff', pic: '#d9a65a' },
      { word: 'СУХОРӢ', sub: 'бо бекон', bg: '#d8401c', ink: '#ffffff', pic: '#d9a65a' },
      { word: 'КРЕКЕР', sub: 'бо намак', bg: '#f0e2b8', ink: '#6b3a10', pic: '#e2b25a' },
      { word: 'СУХОРӢ', sub: 'бо панир', bg: '#f2b21a', ink: '#3a2010', pic: '#d9a65a' },
    ],
  },
};

function packCanvas(pk: (typeof STAND)[StandKind]['packs'][number], kind: StandKind) {
  const [c, ctx] = canvas(256, 384);
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, pk.bg);
  g.addColorStop(1, new THREE.Color(pk.bg).multiplyScalar(0.7).getStyle());
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 384);
  // a light burst behind the picture
  const rg = ctx.createRadialGradient(128, 250, 10, 128, 250, 130);
  rg.addColorStop(0, 'rgba(255,255,255,.45)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 120, 256, 264);
  // the picture: crisps, beans or rusks
  ctx.fillStyle = pk.pic;
  ctx.strokeStyle = 'rgba(0,0,0,.25)';
  ctx.lineWidth = 3;
  const r = rng(pk.sub.length * 31 + kind.length);
  for (let i = 0; i < 7; i++) {
    const x = 70 + r() * 116;
    const y = 200 + r() * 110;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * Math.PI);
    ctx.beginPath();
    if (kind === 'chips') ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
    else if (kind === 'coffee') {
      ctx.ellipse(0, 0, 16, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.bezierCurveTo(6, -6, -6, 6, 0, 18);
    } else ctx.rect(-16, -16, 32, 32);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // the name, big, and the flavour on a ribbon
  fitText(ctx, pk.word, 128, 70, 236, 90, { size: 76, min: 30, weight: 900, italic: true, lines: 1, color: pk.ink });
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.fillRect(0, 122, 256, 44);
  fitText(ctx, pk.sub, 128, 144, 236, 40, { size: 28, min: 14, weight: 700, lines: 1, color: '#222' });
  // gloss
  const gl = ctx.createLinearGradient(0, 0, 256, 0);
  gl.addColorStop(0, 'rgba(0,0,0,.25)');
  gl.addColorStop(0.2, 'rgba(255,255,255,.18)');
  gl.addColorStop(0.35, 'rgba(255,255,255,0)');
  gl.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = gl;
  ctx.fillRect(0, 0, 256, 384);
  return c;
}

// A soft bag: a box whose edges are pinched in, like a sealed crisp packet.
function pillow(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d, 6, 10, 2);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (w / 2);
    const y = pos.getY(i) / (h / 2);
    const k = (1 - Math.abs(y) ** 4) * (1 - Math.abs(x) ** 6 * 0.6);
    pos.setZ(i, pos.getZ(i) * Math.max(0.08, k));
  }
  g.computeVertexNormals();
  return g;
}

function headerCanvas(title: string, band: string) {
  const [c, ctx] = canvas(512, 96);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, 512, 16);
  ctx.fillRect(0, 80, 512, 16);
  fitText(ctx, title, 256, 48, 480, 60, { size: 48, min: 20, weight: 900, italic: true, lines: 1, color: band });
  return c;
}

function buildStand(st: { x: number; z: number; kind: StandKind }, tex: Tex, group: THREE.Group, b: Batch) {
  const def = STAND[st.kind];
  const L = 2.4;
  const H = 1.45;
  const frame = lambert('#2c2e33', { roughness: 0.45, metalness: 0.35 });
  const shelf = lambert('#e9eaec', { roughness: 0.4, metalness: 0.2 });
  const band = lambert(def.band, { roughness: 0.5 });
  // body: a spine down the middle, end panels, a plinth
  b.add(new THREE.BoxGeometry(1, 1, 1), frame, at(st.x, H / 2, st.z, L, H, 0.06));
  b.add(new THREE.BoxGeometry(1, 1, 1), frame, at(st.x, 0.06, st.z, L, 0.12, 0.86));
  for (const e of [-1, 1]) b.add(new THREE.BoxGeometry(1, 1, 1), frame, at(st.x + e * (L / 2 + 0.02), H / 2, st.z, 0.04, H, 0.9));
  const levels = [0.14, 0.47, 0.8, 1.13];
  for (const y of levels) {
    for (const side of [-1, 1]) {
      b.add(new THREE.BoxGeometry(1, 1, 1), shelf, at(st.x, y, st.z + side * 0.23, L, 0.02, 0.4));
      b.add(new THREE.BoxGeometry(1, 1, 1), band, at(st.x, y - 0.02, st.z + side * 0.435, L, 0.05, 0.012));
    }
  }
  // a header board on both sides
  const hm = new THREE.MeshBasicMaterial({ map: tex(headerCanvas(def.title, def.band)), toneMapped: false });
  for (const side of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.42), hm);
    pl.position.set(st.x, H + 0.3, st.z + side * 0.035);
    pl.rotation.y = side > 0 ? 0 : Math.PI;
    group.add(pl);
  }
  b.add(new THREE.BoxGeometry(1, 1, 1), frame, at(st.x, H + 0.3, st.z, L + 0.04, 0.46, 0.05));
  // the goods: rows of bags, or jars and packs of coffee
  const rnd = rng(Math.round(st.x * 100));
  const labels = def.packs.map((pk) => new THREE.MeshStandardMaterial({ map: tex(packCanvas(pk, st.kind)), roughness: 0.35, metalness: 0.15 }));
  const isCoffee = st.kind === 'coffee';
  const geo = isCoffee ? new THREE.BoxGeometry(0.1, 0.2, 0.065) : st.kind === 'chips' ? pillow(0.16, 0.25, 0.07) : pillow(0.12, 0.18, 0.05);
  const per = labels.map(() => [] as THREE.Matrix4[]);
  const pw = isCoffee ? 0.11 : st.kind === 'chips' ? 0.17 : 0.13;
  const across = Math.floor((L - 0.08) / pw);
  levels.forEach((y, li) => {
    for (const side of [-1, 1]) {
      // each board holds one flavour in a block, so the stand reads in colour stripes
      for (let i = 0; i < across; i++) {
        const v = (li + Math.floor((i / across) * 2) + (side > 0 ? 0 : 1)) % labels.length;
        for (let row = 0; row < 2; row++) {
          const x = st.x - L / 2 + 0.04 + pw * (i + 0.5);
          const z = st.z + side * (0.37 - row * 0.12);
          const h = isCoffee ? 0.2 : st.kind === 'chips' ? 0.25 : 0.18;
          const lean = isCoffee ? 0 : -0.12;
          const m = new THREE.Matrix4().compose(
            new THREE.Vector3(x + (rnd() - 0.5) * 0.01, y + 0.012 + h / 2, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(side * lean, (side > 0 ? 0 : Math.PI) + (rnd() - 0.5) * 0.08, 0)),
            new THREE.Vector3(1, 1, 1),
          );
          per[v].push(m);
        }
      }
    }
  });
  per.forEach((ms, i) => {
    if (!ms.length) return;
    const mesh = new THREE.InstancedMesh(geo, labels[i], ms.length);
    ms.forEach((m, j) => mesh.setMatrixAt(j, m));
    group.add(mesh);
  });
}

// ---------------------------------------------------------------- ice cream chest freezer
function iceCanvas() {
  const [c, ctx] = canvas(512, 128);
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, '#1d4fa3');
  g.addColorStop(1, '#2f7fd8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.bezierCurveTo(140, 70, 300, 120, 512, 84);
  ctx.lineTo(512, 128);
  ctx.lineTo(0, 128);
  ctx.fill();
  fitText(ctx, 'ЯХМОС', 200, 50, 300, 70, { size: 60, min: 24, weight: 900, italic: true, lines: 1, color: '#ffffff' });
  // a cone drawn on the side
  ctx.fillStyle = '#d9a35a';
  ctx.beginPath();
  ctx.moveTo(400, 100);
  ctx.lineTo(430, 30);
  ctx.lineTo(460, 100);
  ctx.closePath();
  ctx.translate(0, 0);
  ctx.beginPath();
  ctx.moveTo(412, 62);
  ctx.lineTo(430, 112);
  ctx.lineTo(448, 62);
  ctx.closePath();
  ctx.fill();
  for (const [x, y, col] of [[430, 50, '#f4c6d6'], [418, 40, '#fff3dc'], [442, 40, '#9a5a2a']] as const) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

export function buildFreezer(r: Rect, tex: Tex, group: THREE.Group, b: Batch, seed = 77) {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const w = r.x1 - r.x0;
  const dd = r.z1 - r.z0;
  const white = lambert('#f4f6f8', { roughness: 0.35 });
  const grey = lambert('#a9adb3', { roughness: 0.4, metalness: 0.3 });
  const steel = lambert('#b9bcc2', { metalness: 0.6, roughness: 0.35 });
  const print = new THREE.MeshStandardMaterial({ map: tex(iceCanvas()), roughness: 0.4 });
  // a hollow tub: a solid base up to the well floor, then four thin walls
  b.add(box, white, at(cx, 0.32, cz, w, 0.56, dd));
  for (const e of [-1, 1]) {
    b.add(box, white, at(cx, 0.71, cz + e * (dd / 2 - 0.03), w, 0.26, 0.06));
    b.add(box, white, at(cx + e * (w / 2 - 0.03), 0.71, cz, 0.06, 0.26, dd));
  }
  for (const e of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, 0.52), print);
    pl.position.set(cx, 0.43, cz + e * (dd / 2 + 0.004));
    pl.rotation.y = e > 0 ? 0 : Math.PI;
    group.add(pl);
  }
  b.add(box, lambert('#26282d'), at(cx, 0.03, cz, w - 0.04, 0.06, dd - 0.04));
  for (const e of [-1, 1]) {
    b.add(box, grey, at(cx, 0.85, cz + e * (dd / 2 - 0.02), w + 0.02, 0.03, 0.06));
    b.add(box, grey, at(cx + e * (w / 2 - 0.02), 0.85, cz, 0.06, 0.03, dd + 0.02));
  }
  b.add(box, lambert('#d9ecf6', { emissive: '#7aa8c4', emissiveIntensity: 0.25 }), at(cx, 0.6, cz, w - 0.1, 0.02, dd - 0.1));
  for (let k = 1; k < 3; k++) b.add(box, steel, at(r.x0 + (w * k) / 3, 0.72, cz, 0.006, 0.2, dd - 0.1));
  // ice cream: cups, cones and bars in bright wrappers, heaped in the well
  const cup = new THREE.CylinderGeometry(0.045, 0.035, 0.07, 12);
  const bar = new THREE.BoxGeometry(0.06, 0.025, 0.14);
  const cone = new THREE.ConeGeometry(0.035, 0.16, 12).rotateX(Math.PI / 2);
  const wraps = ['#e23b4b', '#2f6fd6', '#f2c33a', '#ffffff', '#7b3fb8', '#3aa55c', '#f08a24'].map((c) => lambert(c, { roughness: 0.3 }));
  const rr = rng(seed);
  const n = Math.round(w * dd * 220);
  for (let i = 0; i < n; i++) {
    const x = r.x0 + 0.08 + rr() * (w - 0.16);
    const z = r.z0 + 0.08 + rr() * (dd - 0.16);
    const y = 0.64 + rr() * 0.14;
    const g = i % 3 === 0 ? cup : i % 3 === 1 ? bar : cone;
    const mm = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rr() - 0.5) * 0.6, rr() * Math.PI * 2, (rr() - 0.5) * 0.6)), new THREE.Vector3(1, 1, 1));
    b.add(g, wraps[i % wraps.length], mm);
  }
  // two sliding glass lids, a little curved
  const glass = new THREE.MeshStandardMaterial({ color: '#e6f4f8', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
  for (const [z0, z1] of [[r.z0 + 0.02, cz], [cz, r.z1 - 0.02]] as const) {
    const mid = (z0 + z1) / 2;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, z1 - z0 + 0.01), glass);
    pane.rotation.x = -Math.PI / 2 + (mid < cz ? -0.12 : 0.12);
    pane.position.set(cx, 0.88, mid);
    group.add(pane);
  }
  b.add(box, grey, at(cx, 0.9, cz, w - 0.04, 0.02, 0.03));
}

// ---------------------------------------------------------------- upright drink fridges
const FRIDGE = [
  { title: 'ШАРБАТ', head: '#f08a12', liquid: '#f39a1c', cap: '#ffffff', label: '#1f8a3a', word: 'ШАРБАТ' },
  { title: 'КОЛА', head: '#c8102e', liquid: '#2a120a', cap: '#c8102e', label: '#c8102e', word: 'КОЛА' },
  { title: 'ОБИ ТОЗА', head: '#1f7ad0', liquid: '#cfe6f6', cap: '#1565c0', label: '#1f7ad0', word: 'ОБ' },
];

function bottleLabel(word: string, color: string) {
  const [c, ctx] = canvas(256, 64);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillRect(0, 50, 256, 6);
  for (const x of [64, 192]) fitText(ctx, word, x, 28, 120, 40, { size: 30, min: 12, weight: 900, italic: true, lines: 1, color: '#ffffff' });
  return c;
}

function buildFridge(fr: { x: number; z: number; kind: number }, tex: Tex, group: THREE.Group) {
  const def = FRIDGE[fr.kind % FRIDGE.length];
  const g = new THREE.Group();
  g.position.set(fr.x, 0, fr.z);
  g.rotation.y = -Math.PI / 2; // faces west, into the hall
  const b = new Batch();
  const box = new THREE.BoxGeometry(1, 1, 1);
  const W = 0.82;
  const D = 0.72;
  const H = 2.0;
  const body = lambert('#1d1f24', { roughness: 0.4, metalness: 0.3 });
  const lit = lambert('#eef6fb', { emissive: '#cfe6f2', emissiveIntensity: 0.6 });
  const shelfM = lambert('#dfe8ee', { roughness: 0.2, metalness: 0.3 });
  // the cabinet: back, sides, top, plinth; local front is +z (local origin at the front centre)
  b.add(box, body, at(0, H / 2, -D + 0.03, W, H, 0.06));
  for (const e of [-1, 1]) b.add(box, body, at(e * (W / 2 - 0.03), H / 2, -D / 2, 0.06, H, D));
  b.add(box, body, at(0, 0.08, -D / 2, W, 0.16, D));
  b.add(box, body, at(0, H + 0.2, -D / 2, W, 0.4, D));
  b.add(box, lit, at(0, H / 2 + 0.08, -D + 0.065, W - 0.12, H - 0.3, 0.01));
  const levels = [0.2, 0.55, 0.9, 1.25, 1.6];
  for (const y of levels) b.add(box, shelfM, at(0, y, -D / 2 + 0.02, W - 0.12, 0.015, D - 0.12));
  // the lit header with the drink's name
  const hm = new THREE.MeshBasicMaterial({ map: tex(headerCanvas(def.title, def.head)), toneMapped: false });
  const head = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.04, 0.3), hm);
  head.position.set(0, H + 0.2, 0.002);
  g.add(head);
  // glass door with a long handle
  const glass = new THREE.MeshStandardMaterial({ color: '#e6f4f8', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.08, H - 0.24), glass);
  pane.position.set(0, H / 2 + 0.08, 0.005);
  g.add(pane);
  for (const e of [-1, 1]) b.add(box, body, at(e * (W / 2 - 0.02), H / 2 + 0.08, 0, 0.04, H - 0.16, 0.03));
  b.add(box, lambert('#b9bcc2', { metalness: 0.6, roughness: 0.3 }), at(W / 2 - 0.08, 1.05, 0.03, 0.025, 0.6, 0.025));
  b.build(g);
  // bottles: half-litre, a lathe body with a printed band and a cap
  const pts = [[0, 0], [0.03, 0], [0.033, 0.01], [0.033, 0.15], [0.028, 0.18], [0.013, 0.22], [0.013, 0.235], [0, 0.235]].map(([x, y]) => new THREE.Vector2(x, y));
  const bottle = new THREE.LatheGeometry(pts, 12);
  const liquid = new THREE.MeshStandardMaterial({ color: def.liquid, roughness: 0.08, metalness: 0.05, transparent: true, opacity: def.liquid === '#cfe6f6' ? 0.55 : 0.85 });
  const band = new THREE.CylinderGeometry(0.0335, 0.0335, 0.06, 12, 1, true);
  const bandM = new THREE.MeshStandardMaterial({ map: tex(bottleLabel(def.word, def.label)), roughness: 0.4 });
  const capG = new THREE.CylinderGeometry(0.015, 0.015, 0.02, 10);
  const capM = lambert(def.cap, { roughness: 0.4 });
  const ms: THREE.Matrix4[] = [];
  for (const y of levels.slice(0, 4)) for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) ms.push(new THREE.Matrix4().makeTranslation(-W / 2 + 0.1 + i * 0.077, y + 0.008, -0.1 - j * 0.14));
  for (const [geo, mat, dy] of [[bottle, liquid, 0], [band, bandM, 0.1], [capG, capM, 0.243]] as const) {
    const mesh = new THREE.InstancedMesh(geo, mat, ms.length);
    ms.forEach((m, i) => mesh.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, dy, 0))));
    g.add(mesh);
  }
  group.add(g);
}

export function buildExtras(l: Layout, tex: Tex): THREE.Group {
  const group = new THREE.Group();
  const b = new Batch();
  buildProduce(l, tex, group, b);
  for (const st of l.hall.stands) {
    if (st.kind === 'ice') buildFreezer({ x0: st.x - 1.0, z0: st.z - 0.42, x1: st.x + 1.0, z1: st.z + 0.42 }, tex, group, b, Math.round(st.x * 10));
    else buildStand(st as { x: number; z: number; kind: StandKind }, tex, group, b);
  }
  if (l.hall.freezer) buildFreezer(l.hall.freezer, tex, group, b);
  for (const fr of l.hall.fridges) buildFridge(fr, tex, group);
  if (l.deli) buildDeli(l, tex, group, b);
  b.build(group);
  return group;
}

export type { Face };

// ---------------------------------------------------------------- the meat counter
function signCanvas() {
  const [c, g] = canvas(1024, 128);
  g.fillStyle = '#b3121f';
  g.fillRect(0, 0, 1024, 128);
  fitText(g, 'Гӯшт ва мурғи тоза', 512, 64, 960, 110, { size: 84, weight: 900, italic: true, lines: 1, color: '#ffffff' });
  return c;
}
function posterCanvas(title: string, price: string, hue: string) {
  const [c, g] = canvas(256, 384);
  g.fillStyle = hue;
  g.fillRect(0, 0, 256, 384);
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(128, 150, 92, 0, Math.PI * 2);
  g.fill();
  // a roast bird on a plate
  g.fillStyle = '#c8742c';
  g.beginPath();
  g.ellipse(128, 150, 62, 44, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e39a4c';
  g.beginPath();
  g.ellipse(112, 136, 30, 18, -0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#9b4f1c';
  for (const e of [-1, 1]) {
    g.beginPath();
    g.ellipse(128 + e * 58, 178, 22, 12, e * 0.6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#4c9a3c';
  for (let k = 0; k < 5; k++) g.fillRect(70 + k * 26, 196, 14, 8);
  fitText(g, title, 128, 274, 230, 50, { size: 40, weight: 800, lines: 1, color: '#ffffff' });
  g.fillStyle = '#fff';
  g.fillRect(28, 310, 200, 56);
  fitText(g, price, 128, 339, 186, 50, { size: 44, weight: 900, lines: 1, color: '#b3121f' });
  return c;
}

function buildDeli(l: Layout, tex: Tex, group: THREE.Group, b: Batch) {
  const d = l.deli!;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const L = d.x1 - d.x0;
  const cx = (d.x0 + d.x1) / 2;
  const wz = d.z; // the back wall
  const fz = wz + 2.3; // the counter's front edge
  const white = lambert('#eef0f2', { roughness: 0.3 });
  const graphite = lambert('#3d4046', { roughness: 0.5 });
  const steel = lambert('#c4c8ce', { metalness: 0.65, roughness: 0.3 });
  const red = lambert('#c4141f', { roughness: 0.45 });
  const tile = lambert('#dfe7ea', { roughness: 0.25 });
  const grout = lambert('#b6c0c4');
  const wood = lambert('#8a5a34', { roughness: 0.8 });
  // the tiled back wall and a red band over it
  b.add(box, tile, at(cx, 1.4, wz + 0.02, L + 0.6, 2.8, 0.04));
  for (let y = 0.3; y < 2.8; y += 0.3) b.add(box, grout, at(cx, y, wz + 0.045, L + 0.6, 0.008, 0.01));
  for (let x = d.x0 - 0.3; x < d.x1 + 0.3; x += 0.3) b.add(box, grout, at(x, 1.4, wz + 0.045, 0.008, 2.8, 0.01));
  const st = tex(signCanvas());
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(L, 9), Math.min(L, 9) / 8), new THREE.MeshStandardMaterial({ map: st, emissive: '#ffffff', emissiveMap: st, emissiveIntensity: 0.5, roughness: 0.5 }));
  sign.position.set(cx, 3.15, wz + 0.06);
  group.add(sign);
  // the work table along the wall: steel top, boards and a scale
  b.add(box, steel, at(cx, 0.88, wz + 0.32, L, 0.04, 0.5));
  b.add(box, white, at(cx, 0.43, wz + 0.32, L, 0.86, 0.48));
  for (let x = d.x0 + 0.8; x < d.x1 - 0.5; x += 2.2) {
    b.add(box, lambert('#f6f0e2', { roughness: 0.7 }), at(x, 0.92, wz + 0.32, 0.5, 0.03, 0.34));
    b.add(box, graphite, at(x + 0.8, 0.96, wz + 0.32, 0.3, 0.1, 0.3));
    b.add(box, lambert('#9fd4c0', { emissive: '#4fb88d', emissiveIntensity: 0.6 }), at(x + 0.8, 1.02, wz + 0.17, 0.16, 0.05, 0.005));
  }
  // the serve-over counter: base, red kick band, display well, angled glass, steel top behind
  const z0 = fz - 1.0;
  b.add(box, white, at(cx, 0.45, (z0 + fz) / 2, L, 0.9, 1.0));
  b.add(box, red, at(cx, 0.62, fz + 0.005, L, 0.16, 0.01));
  b.add(box, graphite, at(cx, 0.05, fz - 0.03, L, 0.1, 0.06));
  b.add(box, lambert('#f7f8fa', { emissive: '#fff4e0', emissiveIntensity: 0.25 }), at(cx, 0.905, (z0 + fz) / 2 + 0.05, L - 0.06, 0.01, 0.86));
  b.add(box, steel, at(cx, 1.02, z0 + 0.12, L, 0.03, 0.24));
  b.add(box, lambert('#fff8ea', { emissive: '#fff3dd', emissiveIntensity: 0.7 }), at(cx, 1.36, (z0 + fz) / 2 - 0.05, L - 0.1, 0.015, 0.05));
  for (let x = d.x0; x <= d.x1 + 0.01; x += L / Math.round(L / 2.2)) b.add(box, steel, at(x, 1.15, (z0 + fz) / 2, 0.03, 0.5, 1.0));
  const glass = new THREE.MeshStandardMaterial({ color: '#e8f6fa', roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(L, Math.hypot(0.45, 0.35)), glass);
  front.position.set(cx, 1.12, fz - 0.17);
  front.rotation.x = -Math.atan2(0.35, 0.45);
  group.add(front);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.5), glass);
  top.position.set(cx, 1.37, z0 + 0.5);
  top.rotation.x = -Math.PI / 2;
  group.add(top);
  // wooden crates under the front, stocked with jars and packs
  // the well's floor: white trays on green mats, under the meat packs
  b.add(box, lambert('#4d8f3a'), at(cx, 0.915, fz - 0.45, L - 0.1, 0.01, 0.8));
  for (let x = d.x0 + 0.5; x < d.x1 - 0.4; x += 1.1) {
    b.add(box, wood, at(x, 0.14, fz + 0.22, 0.95, 0.04, 0.42));
    b.add(box, wood, at(x, 0.24, fz + 0.43, 0.95, 0.16, 0.02));
    for (const e of [-1, 1]) b.add(box, wood, at(x + e * 0.47, 0.2, fz + 0.22, 0.02, 0.14, 0.42));
  }
  // posters hung from the ceiling over the counter
  const posters = [['Мурғи бирён', '39.90 с', '#e2541a'], ['Гӯшти гов', '89.00 с', '#c4141f'], ['Мурғи тоза', '32.50 с', '#e2541a'], ['Қийма', '74.00 с', '#c4141f']] as const;
  posters.forEach(([t, pr, hue], k) => {
    const x = d.x0 + (L * (k + 0.5)) / posters.length;
    const pm = new THREE.MeshStandardMaterial({ map: tex(posterCanvas(t, pr, hue)), roughness: 0.6, side: THREE.DoubleSide });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.93), pm);
    pl.position.set(x, 3.0, fz + 0.6);
    group.add(pl);
    for (const e of [-1, 1]) b.add(box, steel, at(x + e * 0.28, 3.95, fz + 0.6, 0.006, 1.0, 0.006));
  });
}
