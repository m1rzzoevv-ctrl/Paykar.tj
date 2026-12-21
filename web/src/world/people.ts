// Realistic-looking people built from shaped geometry: a winter coat on a lathe profile,
// tapered limbs, a face with nose, ears, brows and lips, hair styles, hats and scarves.
// Muted, real clothing colours. Used for the shoppers and the cashiers.
import * as THREE from 'three';
import { canvas } from './textures';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { lambert } from './util';

export interface Look {
  female: boolean;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bun' | 'bald';
  coat: string;
  coatLen: 'short' | 'long' | 'shirt'; // shirt: a shirt or jumper tucked into belted trousers
  inner?: string; // a top seen at the neck under an open jacket
  puffer?: boolean;
  sleeve?: string; // sleeves in another colour (a uniform vest over a shirt)
  legs: string;
  shoes: string;
  hat?: string;
  scarf?: string;
  beard?: boolean;
  height?: number; // scale, 1 = 1.74 m
}

export interface Human {
  g: THREE.Group;
  torso: THREE.Group; // at hip height (0.92); breathe or bob it
  head: THREE.Group;
  legs: THREE.Group[]; // hip pivots, swing on x
  arms: { sh: THREE.Group; elbow: THREE.Group; hand: THREE.Object3D }[];
}

// ---- cloth textures (shared, cached) ----
const texCache = new Map<string, THREE.Texture>();
function clothTex(kind: 'knit' | 'denim' | 'puffer' | 'wool' | 'hair'): THREE.Texture {
  if (texCache.has(kind)) return texCache.get(kind)!;
  const [c, ctx] = canvas(128, 128);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  let seed = kind.length * 977;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'denim') {
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const v = 200 + rnd() * 55;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x + ((y / 2) % 2), y, 2, 1);
      }
    }
  } else if (kind === 'puffer') {
    for (let y = 0; y < 128; y += 16) {
      const g = ctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, '#9a9a9a');
      g.addColorStop(0.25, '#ffffff');
      g.addColorStop(0.75, '#e6e6e6');
      g.addColorStop(1, '#8a8a8a');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 128, 16);
    }
  } else if (kind === 'hair') {
    for (let k = 0; k < 900; k++) {
      const v = 150 + rnd() * 105;
      ctx.strokeStyle = `rgba(${v},${v},${v},.7)`;
      ctx.lineWidth = 1;
      const x = rnd() * 128;
      ctx.beginPath();
      ctx.moveTo(x, rnd() * 128);
      ctx.lineTo(x + (rnd() - 0.5) * 6, rnd() * 128);
      ctx.stroke();
    }
  } else {
    // knit / wool: fine noise
    for (let k = 0; k < 4000; k++) {
      const v = 205 + rnd() * 50;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rnd() * 128, rnd() * 128, kind === 'knit' ? 2 : 1, kind === 'knit' ? 3 : 1);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(kind, t);
  return t;
}

// Skin: soft sheen at grazing angles (light scattering under the skin), faint mottling.
let skinTex: THREE.Texture | null = null;
export function skinMat(color: string) {
  if (!skinTex) {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 128, 128);
    let seed = 4242;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 700; k++) {
      const v = 228 + r() * 27;
      ctx.fillStyle = `rgba(${v},${v - 6},${v - 8},.3)`;
      ctx.beginPath();
      ctx.arc(r() * 128, r() * 128, 1 + r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    skinTex = new THREE.CanvasTexture(c);
    skinTex.wrapS = skinTex.wrapT = THREE.RepeatWrapping;
    skinTex.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.MeshPhysicalMaterial({
    color, map: skinTex, roughness: 0.6, metalness: 0,
    sheen: 0.35, sheenColor: new THREE.Color('#e88a72'), sheenRoughness: 0.6,
  });
}

// One smooth head: a sphere shaped into skull, cheekbones, eye sockets, nose, lips and chin.
const headCache = new Map<string, THREE.BufferGeometry>();
export function headGeometry(female: boolean) {
  const key = female ? 'f' : 'm';
  if (headCache.has(key)) return headCache.get(key)!;
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, 56, 42);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const bump = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let { x, y, z } = v;
    // skull: narrower than deep, taller than wide, a fuller back
    x *= 0.8;
    y *= 1.1;
    z *= 0.97;
    if (z < 0 && y > -0.2) z *= 1.06;
    // lower face: the jaw narrows to the chin
    if (y < 0) {
      const k = Math.min(1, -y / 1.1);
      x *= 1 - (female ? 0.32 : 0.24) * k * k;
      if (z < 0) z *= 1 - 0.35 * k;
    }
    const front = Math.max(0, v.z);
    const fx = v.x;
    const fy = v.y;
    let dz = 0;
    // brow ridge, eye sockets, cheekbones
    dz += (female ? 0.025 : 0.045) * bump(fx, fy, 0, 0.22, 0.6, 0.12);
    dz -= 0.075 * (bump(fx, fy, 0.34, 0.08, 0.17, 0.12) + bump(fx, fy, -0.34, 0.08, 0.17, 0.12));
    dz += 0.03 * (bump(fx, fy, 0.5, -0.12, 0.2, 0.15) + bump(fx, fy, -0.5, -0.12, 0.2, 0.15));
    // nose: a ridge that grows toward the tip, nostrils at the sides
    const ny = fy - 0.02;
    if (ny < 0.12 && ny > -0.42) {
      const t = (0.12 - ny) / 0.54;
      dz += (0.06 + 0.2 * t * t) * Math.exp(-((fx / (0.07 + 0.06 * t)) ** 2)) * (ny < -0.33 ? Math.max(0, 1 - (-0.33 - ny) / 0.09) : 1);
    }
    dz += 0.035 * (bump(fx, fy, 0.11, -0.36, 0.07, 0.05) + bump(fx, fy, -0.11, -0.36, 0.07, 0.05));
    // mouth: upper and lower lip, a groove between
    dz += 0.045 * bump(fx, fy, 0, -0.5, 0.2, 0.045) + 0.05 * bump(fx, fy, 0, -0.6, 0.18, 0.05);
    dz -= 0.03 * bump(fx, fy, 0, -0.555, 0.2, 0.015);
    // chin
    dz += (female ? 0.03 : 0.05) * bump(fx, fy, 0, -0.82, 0.25, 0.1);
    z += dz * front ** 0.5;
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  g.scale(0.1, 0.1, 0.1);
  headCache.set(key, g);
  return g;
}

const mat = (color: string, kind: Parameters<typeof clothTex>[0] | null, roughness: number, repeat = 3) => {
  if (!kind) return lambert(color, { roughness });
  const t = clothTex(kind).clone();
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return lambert(color, { roughness, map: t });
};

// A tapered limb hanging down from its pivot.
function taper(len: number, r0: number, r1: number, m: THREE.Material) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 14, 1);
  g.translate(0, -len / 2, 0);
  const mesh = new THREE.Mesh(g, m);
  // rounded ends
  const top = new THREE.Mesh(new THREE.SphereGeometry(r0, 14, 8), m);
  const bot = new THREE.Mesh(new THREE.SphereGeometry(r1, 14, 8), m);
  bot.position.y = -len;
  const grp = new THREE.Group();
  grp.add(mesh, top, bot);
  return grp;
}

export const clothMat = mat;

export function buildHuman(o: Look): Human {
  const g = new THREE.Group();
  const skin = skinMat(o.skin);
  const hairM = mat(o.hair, 'hair', 0.7, 2);
  const coatM = mat(o.coat, o.puffer ? 'puffer' : 'wool', o.puffer ? 0.45 : 0.85, o.puffer ? 1 : 3);
  const sleeveM = o.sleeve ? mat(o.sleeve, 'wool', 0.8) : coatM;
  const legM = mat(o.legs, 'denim', 0.85, 2);
  const shoeM = lambert(o.shoes, { roughness: 0.4 });
  const soleM = lambert('#1a1a1c', { roughness: 0.9 });

  // ---- legs: thigh + shin tapered, boots ----
  const legs = [-1, 1].map((sd) => {
    const hip = new THREE.Group();
    hip.position.set(sd * 0.092, 0.92, 0);
    const thigh = taper(0.45, 0.088, 0.062, legM);
    const knee = new THREE.Group();
    knee.position.y = -0.45;
    const shin = taper(0.4, 0.06, 0.046, legM);
    knee.add(shin);
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 6, 12), shoeM);
    boot.rotation.x = Math.PI / 2;
    boot.scale.set(1, 1, 0.8);
    boot.position.set(0, -0.43, 0.045);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.25), soleM);
    sole.position.set(0, -0.465, 0.045);
    knee.add(boot, sole);
    hip.add(thigh, knee);
    g.add(hip);
    return hip;
  });

  // ---- torso: a coat on a lathe profile, flattened front-to-back ----
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  const shirt = o.coatLen === 'shirt';
  const hem = o.coatLen === 'long' ? -0.42 : shirt ? -0.02 : -0.16;
  const f = o.female ? 0.94 : 1;
  const prof: [number, number][] = shirt
    ? [
        // a slim body: waist, chest, broad shoulders sloping to the neck
        [0.001, hem], [0.158 * (o.female ? 1.04 : 1), hem], [0.152 * f, 0.08], [0.15 * f, 0.18], [0.168 * f, 0.32],
        [0.182 * f, 0.44], [0.17 * f, 0.52], [0.11, 0.58], [0.058, 0.6], [0.001, 0.6],
      ]
    : [
        [0.001, hem], [0.2 + (o.coatLen === 'long' ? 0.03 : 0), hem], [0.18 * (o.female ? 1.05 : 1), 0.02],
        [0.162 * f, 0.16], [0.18 * f, 0.33], [0.192 * f, 0.45], [0.18 * f, 0.52], [0.115, 0.585], [0.062, 0.6], [0.001, 0.6],
      ];
  // a smooth outline through the profile points, and quilted ridges on a puffer
  const curve = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y)));
  const pts = curve.getPoints(60).map((p) => {
    const ridge = o.puffer && p.y > hem + 0.03 && p.y < 0.5 ? 0.012 * Math.abs(Math.sin((p.y - hem) * Math.PI / 0.11)) : 0;
    return new THREE.Vector2(Math.max(0.001, p.x + ridge), p.y);
  });
  const lathe = new THREE.LatheGeometry(pts, 40);
  lathe.scale(1, 1, shirt ? 0.64 : 0.62);
  const body = new THREE.Mesh(lathe, coatM);
  torso.add(body);
  const dark = lambert('#151517', { roughness: 0.4, metalness: 0.4 });
  if (shirt) {
    // hips in the trousers, a leather belt with a buckle, buttons and a turned-down collar
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.168, 0.16, 28), legM);
    hips.scale.z = 0.66;
    hips.position.y = -0.09;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.035, 28, 1, true), lambert('#2a1c14', { roughness: 0.5 }));
    belt.scale.z = 0.68;
    belt.position.y = -0.03;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.01), lambert('#b8b2a4', { metalness: 0.8, roughness: 0.3 }));
    buckle.position.set(0, -0.03, 0.112);
    torso.add(hips, belt, buckle);
    if (!o.female) {
      const btn = new THREE.SphereGeometry(0.006, 8, 6);
      const bm = lambert('#d8d4ca', { roughness: 0.4 });
      for (let k = 0; k < 5; k++) {
        const by = 0.05 + k * 0.1;
        const b = new THREE.Mesh(btn, bm);
        b.scale.z = 0.5;
        b.position.set(0, by, 0.1 + (by > 0.3 ? 0.012 : 0) + (by > 0.42 ? -0.006 : 0));
        torso.add(b);
      }
      for (const sd of [-1, 1]) {
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.008), coatM);
        flap.position.set(sd * 0.035, 0.585, 0.052);
        flap.rotation.set(-0.5, sd * 0.4, sd * 0.5);
        torso.add(flap);
      }
    }
  } else {
  // zip and pockets
  if (o.inner) {
    // an open jacket: the top inside shows as a strip down the front
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.6 - hem - 0.12, 0.02), lambert(o.inner, { roughness: 0.85 }));
    top.position.set(0, (0.5 + hem) / 2 + 0.04, 0.112);
    torso.add(top);
  } else {
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.6 - hem - 0.05, 0.01), dark);
    zip.position.set(0, (0.55 + hem) / 2, 0.128);
    torso.add(zip);
  }
  for (const sd of [-1, 1]) {
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.012), dark);
    pocket.position.set(sd * 0.1, 0.06, 0.118);
    pocket.rotation.z = sd * 0.5;
    torso.add(pocket);
  }
  }
  // collar (a turtleneck in the top's colour under an open jacket)
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.09, shirt ? 0.04 : 0.07, 18, 1, true), o.inner ? lambert(o.inner, { roughness: 0.9 }) : coatM);
  collar.scale.z = 0.85;
  collar.position.y = 0.615;
  torso.add(collar);
  if (o.scarf) {
    const scarfM = mat(o.scarf, 'knit', 0.95, 2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.03, 10, 20), scarfM);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.64;
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.025), scarfM);
    end.position.set(0.05, 0.5, 0.125);
    end.rotation.z = 0.08;
    torso.add(ring, end);
  }
  g.add(torso);

  // ---- arms ----
  const arms = [-1, 1].map((sd) => {
    const sh = new THREE.Group();
    sh.position.set(sd * 0.205 * f, 0.92 + 0.47, 0);
    sh.add(taper(0.29, shirt ? 0.05 : 0.06, shirt ? 0.042 : 0.05, sleeveM));
    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    elbow.add(taper(0.25, shirt ? 0.042 : 0.05, shirt ? 0.036 : 0.043, sleeveM));
    // cuff and hand: palm, fingers together, thumb
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin);
    palm.scale.set(0.036, 0.048, 0.016);
    palm.position.y = -0.045;
    hand.add(palm);
    // four fingers, a little curled, and the thumb
    for (let k = 0; k < 4; k++) {
      const len = [0.07, 0.078, 0.073, 0.058][k];
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085 - k * 0.0006, len - 0.017, 4, 8), skin);
      f.position.set((k - 1.5) * 0.017, -0.085 - len / 2 + 0.01, 0.006);
      f.rotation.x = -0.25;
      hand.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.04, 4, 8), skin);
    thumb.position.set(-sd * 0.032, -0.055, 0.016);
    thumb.rotation.set(-0.3, 0, -sd * 0.45);
    hand.add(thumb);
    elbow.add(hand);
    sh.add(elbow);
    g.add(sh);
    return { sh, elbow, hand };
  });

  // ---- head ----
  const head = new THREE.Group();
  head.position.y = 0.92 + 0.62;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.1, 12), skin);
  neck.position.y = -0.01;
  const skull = new THREE.Mesh(headGeometry(o.female), skin);
  skull.scale.set(o.female ? 0.94 : 1, 1, 1);
  skull.position.set(0, 0.115, 0.005);
  head.add(neck, skull);
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skin);
    ear.scale.set(0.5, 1.2, 0.9);
    ear.position.set(sd * 0.079, 0.112, -0.008);
    // eyes sit in the sockets: a wet white, a dark iris
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 14, 10), lambert('#e9e4da', { roughness: 0.15 }));
    white.position.set(sd * 0.028, 0.124, 0.0795);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 10, 8), lambert('#24160d', { roughness: 0.1 }));
    iris.scale.z = 0.5;
    iris.position.set(sd * 0.028, 0.124, 0.0915);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0035, 0.026, 3, 6), hairM);
    brow.rotation.z = Math.PI / 2 + sd * 0.12;
    brow.position.set(sd * 0.03, 0.14, 0.0965);
    head.add(ear, white, iris, brow);
  }
  // the lips are shaped in the head; only their colour is added, as a thin tint
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.022, 4, 8), lambert(o.female ? '#9c4a52' : '#8a5a50', { roughness: 0.45 }));
  lips.rotation.z = Math.PI / 2;
  lips.scale.z = 0.6;
  lips.position.set(0, 0.0555, 0.0905);
  head.add(lips);
  // hair
  if (o.hairStyle !== 'bald' || !o.hat) {
    const cover = o.hairStyle === 'bald' ? 0.32 : o.female ? 0.6 : 0.5;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.104, 24, 14, 0, Math.PI * 2, 0, Math.PI * cover), hairM);
    cap.scale.set(0.9, 1.08, 1.04);
    cap.position.set(0, 0.125, -0.008);
    cap.rotation.x = -0.25;
    head.add(cap);
  }
  if (o.hairStyle === 'long') {
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.18, 6, 14), hairM);
    back.scale.set(1.05, 1, 0.55);
    back.position.set(0, 0.04, -0.06);
    head.add(back);
  } else if (o.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), hairM);
    bun.position.set(0, 0.2, -0.085);
    head.add(bun);
  }
  if (o.beard) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.077, 20, 12, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), hairM);
    beard.scale.set(1.04, 0.9, 1);
    beard.position.set(0, 0.075, 0.018);
    head.add(beard);
  }
  if (o.hat) {
    const knit = mat(o.hat, 'knit', 0.95, 2);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.108, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), knit);
    hat.scale.set(0.92, 1.15, 1.04);
    hat.position.set(0, 0.15, -0.005);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 22), knit);
    rim.scale.set(0.93, 1, 1.05);
    rim.position.set(0, 0.155, -0.005);
    head.add(hat, rim);
  }
  g.add(head);
  if (o.height) g.scale.setScalar(o.height);
  return { g, torso, head, legs, arms };
}

// Real winter-street palette for shoppers.
export const SHOPPER_LOOKS: Look[] = [
  { female: false, skin: '#c99a7a', hair: '#1a1411', hairStyle: 'short', coat: '#232b3a', coatLen: 'shirt', legs: '#3d5a86', shoes: '#3a2a20' },
  { female: true, skin: '#e2b494', hair: '#2a1a12', hairStyle: 'long', coat: '#8a6a4a', coatLen: 'long', inner: '#efe7da', legs: '#22252b', shoes: '#1b1b1d', height: 0.95 },
  { female: false, skin: '#b98262', hair: '#121111', hairStyle: 'short', coat: '#6b7280', coatLen: 'shirt', legs: '#2a2c30', shoes: '#151517', beard: true },
  { female: true, skin: '#eac2a2', hair: '#4a2e1c', hairStyle: 'bun', coat: '#7a2e3a', coatLen: 'shirt', legs: '#1f2022', shoes: '#2b201a', height: 0.94 },
  { female: false, skin: '#c48c68', hair: '#2a2018', hairStyle: 'short', coat: '#3b3f45', coatLen: 'short', puffer: true, inner: '#1d1f24', legs: '#2c3e5c', shoes: '#4a3424' },
  { female: true, skin: '#d9a888', hair: '#1a1210', hairStyle: 'long', coat: '#d8d2c6', coatLen: 'shirt', legs: '#34455f', shoes: '#e8e4dc', height: 0.93 },
];
