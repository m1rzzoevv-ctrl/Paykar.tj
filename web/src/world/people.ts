// Realistic-looking people built from shaped geometry: a winter coat on a lathe profile,
// tapered limbs, a face with nose, ears, brows and lips, hair styles, hats and scarves.
// Muted, real clothing colours. Used for the shoppers and the cashiers.
import * as THREE from 'three';
import { canvas } from './textures';
import { lambert } from './util';

export interface Look {
  female: boolean;
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'bun' | 'bald';
  coat: string;
  coatLen: 'short' | 'long';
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

export function buildHuman(o: Look): Human {
  const g = new THREE.Group();
  const skin = lambert(o.skin, { roughness: 0.52 });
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
  const hem = o.coatLen === 'long' ? -0.42 : -0.16;
  const f = o.female ? 0.94 : 1;
  const prof: [number, number][] = [
    [0.001, hem], [0.205 + (o.coatLen === 'long' ? 0.03 : 0), hem], [0.19 * (o.female ? 1.05 : 1), 0.02],
    [0.168 * f, 0.16], [0.19 * f, 0.33], [0.205 * f, 0.45], [0.19 * f, 0.52], [0.12, 0.585], [0.065, 0.6], [0.001, 0.6],
  ];
  const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  lathe.scale(1, 1, 0.62);
  const body = new THREE.Mesh(lathe, coatM);
  torso.add(body);
  // zip and pockets
  const dark = lambert('#151517', { roughness: 0.4, metalness: 0.4 });
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.6 - hem - 0.05, 0.01), dark);
  zip.position.set(0, (0.55 + hem) / 2, 0.128);
  torso.add(zip);
  for (const sd of [-1, 1]) {
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.012), dark);
    pocket.position.set(sd * 0.1, 0.06, 0.118);
    pocket.rotation.z = sd * 0.5;
    torso.add(pocket);
  }
  // collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.07, 18, 1, true), coatM);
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
    sh.add(taper(0.29, 0.06, 0.05, sleeveM));
    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    elbow.add(taper(0.25, 0.05, 0.043, sleeveM));
    // cuff and hand: palm, fingers together, thumb
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 4, 10), skin);
    palm.scale.set(1.1, 1, 0.55);
    palm.position.y = -0.035;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.03, 4, 6), skin);
    thumb.position.set(-sd * 0.028, -0.03, 0.012);
    thumb.rotation.z = -sd * 0.5;
    hand.add(palm, thumb);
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
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), skin);
  skull.scale.set(0.86, 1.08, 1.0);
  skull.position.y = 0.12;
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.072, 20, 14), skin);
  jaw.scale.set(o.female ? 0.95 : 1.05, 0.85, 0.95);
  jaw.position.set(0, 0.06, 0.02);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.045, 10), skin);
  nose.rotation.x = -Math.PI / 2 - 0.35;
  nose.position.set(0, 0.105, 0.1);
  head.add(neck, skull, jaw, nose);
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skin);
    ear.scale.set(0.5, 1.2, 0.9);
    ear.position.set(sd * 0.087, 0.115, -0.005);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), lambert('#f2efe8', { roughness: 0.3 }));
    white.scale.set(1.2, 0.8, 0.6);
    white.position.set(sd * 0.032, 0.132, 0.082);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), lambert('#2a1a10', { roughness: 0.2 }));
    iris.position.set(sd * 0.032, 0.132, 0.089);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.006, 0.008), hairM);
    brow.position.set(sd * 0.033, 0.152, 0.088);
    brow.rotation.z = sd * -0.12;
    head.add(ear, white, iris, brow);
  }
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.026, 4, 8), lambert(o.female ? '#a8505a' : '#9a6058', { roughness: 0.4 }));
  lips.rotation.z = Math.PI / 2;
  lips.position.set(0, 0.062, 0.088);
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
  { female: false, skin: '#d6a383', hair: '#1d1612', hairStyle: 'short', coat: '#2b3a4f', coatLen: 'short', puffer: true, legs: '#2c3e5c', shoes: '#3a2a20', hat: '#3b3f45', beard: true },
  { female: true, skin: '#e2b494', hair: '#2a1a12', hairStyle: 'long', coat: '#8a6a4a', coatLen: 'long', legs: '#22252b', shoes: '#1b1b1d', scarf: '#9c2a35', height: 0.95 },
  { female: false, skin: '#c48c68', hair: '#121111', hairStyle: 'short', coat: '#3b3f45', coatLen: 'long', legs: '#2a2c30', shoes: '#151517', scarf: '#6d7378' },
  { female: true, skin: '#eac2a2', hair: '#4a2e1c', hairStyle: 'bun', coat: '#5c2229', coatLen: 'long', puffer: true, legs: '#1f2022', shoes: '#2b201a', height: 0.94 },
  { female: false, skin: '#b98060', hair: '#2a2018', hairStyle: 'bald', coat: '#4a4f3a', coatLen: 'short', puffer: true, legs: '#2c3e5c', shoes: '#4a3424', hat: '#1f2022' },
  { female: true, skin: '#d9a888', hair: '#1a1210', hairStyle: 'long', coat: '#6d7378', coatLen: 'short', puffer: true, legs: '#34455f', shoes: '#e8e4dc', hat: '#d8d2c6', height: 0.93 },
];
