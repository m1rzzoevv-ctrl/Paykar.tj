// The store's dressing: grid ceiling with linear lamps and track spots, New Year stars,
// garlands and a tree, and the cashiers at the tills.
import * as THREE from 'three';
import { canvas } from './textures';
import type { Layout } from './layout';
import { at, Batch, lambert } from './util';

const rnd = (() => {
  let s = 1234567;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();

// ---------------------------------------------------------------- textures
function ceilingCanvas() {
  // one 60 cm open-cell ceiling tile: a dark grid with a lighter void behind
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = '#3a3a3f';
  ctx.fillRect(0, 0, 256, 256);
  const n = 4;
  const s = 256 / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#d4d2cd' : '#cfccc6';
      ctx.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    }
  }
  ctx.fillStyle = '#26262a';
  ctx.fillRect(0, 0, 256, 5);
  ctx.fillRect(0, 0, 5, 256);
  return c;
}

function starShape(r1: number, r2: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? r2 : r1;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

export interface Decor {
  group: THREE.Group;
  update(t: number, dt: number): void;
  setScanning(till: number | null): void;
}

export function buildDecor(l: Layout, tex: (c: HTMLCanvasElement) => THREE.Texture): Decor {
  const group = new THREE.Group();
  const b = new Batch();
  const { W, D, H } = l;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const updates: ((t: number, dt: number) => void)[] = [];

  // ---- grid ceiling ----
  const ct = tex(ceilingCanvas());
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  ct.repeat.set(W / 0.6, D / 0.6);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), lambert('#ffffff', { map: ct, roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(W / 2, H - 0.01, -D / 2);
  group.add(ceil);

  // ---- long linear LED lamps, in rows along the aisles ----
  const led = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const ledHousing = lambert('#e9e9ec', { roughness: 0.4 });
  for (let x = 2.4; x < W - 1; x += 4.1) {
    for (let z = -2.8; z > -D + 2.2; z -= 4.2) {
      b.add(box, ledHousing, at(x, H - 0.33, z, 0.14, 0.05, 3.0));
      b.add(box, led, at(x, H - 0.36, z, 0.1, 0.012, 2.95));
      // two hanging wires
      for (const dz of [-1.2, 1.2]) b.add(box, ledHousing, at(x, H - 0.17, z + dz, 0.008, 0.32, 0.008));
    }
  }

  // ---- black track rails with spot lights ----
  const black = lambert('#1d1d21', { roughness: 0.45, metalness: 0.4 });
  const spotGlow = new THREE.MeshBasicMaterial({ color: '#fff7e0' });
  const can = new THREE.CylinderGeometry(0.07, 0.06, 0.22, 14);
  const lens = new THREE.CircleGeometry(0.055, 14);
  for (let z = -1.5; z > -D + 1; z -= 6.5) {
    b.add(box, black, at(W / 2, H - 0.06, z, W - 1, 0.05, 0.06));
    for (let x = 1.2; x < W - 1; x += 1.6) {
      const tilt = new THREE.Euler(0.55 * (x % 3.2 < 1.6 ? 1 : -1), 0, 0);
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, H - 0.2, z), new THREE.Quaternion().setFromEuler(tilt), new THREE.Vector3(1, 1, 1));
      b.add(can, black, m);
      const lm = m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.111, 0)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2));
      b.add(lens, spotGlow, lm);
      b.add(box, black, at(x, H - 0.1, z, 0.03, 0.08, 0.03));
    }
  }

  // ---- New Year stars hanging over the floor, turning slowly ----
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.26, 0.11), { depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.75, roughness: 0.25, emissive: '#5a3a00', emissiveIntensity: 0.35 });
  const spots: { x: number; y: number; z: number; s: number; ph: number; sp: number }[] = [];
  for (let x = 1.8; x < W - 1; x += 2.7) {
    for (let z = -2; z > -D + 1.5; z -= 2.9) {
      const y = H - 0.75 - rnd() * 0.55;
      spots.push({ x: x + (rnd() - 0.5) * 0.8, y, z: z + (rnd() - 0.5) * 0.8, s: 0.7 + rnd() * 0.6, ph: rnd() * 6.28, sp: (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.35) });
    }
  }
  const stars = new THREE.InstancedMesh(starGeo, starMat, spots.length);
  stars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const starCols = ['#f2c23a', '#f2c23a', '#d8232a', '#e8e8ee', '#2f8f4a'];
  spots.forEach((s, i) => {
    stars.setColorAt(i, new THREE.Color(starCols[i % starCols.length]));
    // a thin thread to the ceiling
    b.add(box, black, at(s.x, (H + s.y + 0.26 * s.s) / 2, s.z, 0.006, H - s.y - 0.26 * s.s, 0.006));
  });
  stars.frustumCulled = false;
  group.add(stars);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  updates.push((t) => {
    spots.forEach((s, i) => {
      e.set(Math.sin(t * 0.7 + s.ph) * 0.12, s.ph + t * s.sp, 0);
      q.setFromEuler(e);
      pos.set(s.x, s.y + Math.sin(t * 1.1 + s.ph) * 0.03, s.z);
      scl.setScalar(s.s);
      stars.setMatrixAt(i, m4.compose(pos, q, scl));
    });
    stars.instanceMatrix.needsUpdate = true;
  });

  // ---- garlands with twinkling bulbs ----
  const green = lambert('#1f5a2c', { roughness: 0.9 });
  const bulbs: { p: THREE.Vector3; c: number }[] = [];
  const garland = (a: THREE.Vector3, c: THREE.Vector3, sag: number) => {
    const pts: THREE.Vector3[] = [];
    const n = Math.max(8, Math.round(a.distanceTo(c) * 3));
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const p = a.clone().lerp(c, k);
      p.y -= Math.sin(k * Math.PI) * sag;
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    b.add(new THREE.TubeGeometry(curve, n * 3, 0.055, 6, false), green, new THREE.Matrix4());
    const len = curve.getLength();
    for (let d = 0.2; d < len; d += 0.35) {
      const p = curve.getPointAt(d / len);
      p.y -= 0.06;
      bulbs.push({ p, c: bulbs.length % 4 });
    }
  };
  // swags along the side walls and over the tills
  const yG = H - 0.45;
  for (let z = -1; z > -D + 2; z -= 3.4) {
    garland(new THREE.Vector3(0.12, yG, z), new THREE.Vector3(0.12, yG, z - 3.4), 0.45);
    garland(new THREE.Vector3(W - 0.12, yG, z), new THREE.Vector3(W - 0.12, yG, z - 3.4), 0.45);
  }
  const tl = l.tills;
  for (let i = 0; i < tl.length - 1; i++) {
    garland(new THREE.Vector3(tl[i].x - 0.3, 2.5, tl[i].z1 + 0.15), new THREE.Vector3(tl[i + 1].x - 0.3, 2.5, tl[i + 1].z1 + 0.15), 0.35);
  }
  const bulbGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const bulbMesh = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), bulbs.length);
  const bulbCols = ['#ff3b3b', '#ffd34a', '#4aa8ff', '#5be37a'].map((c) => new THREE.Color(c));
  const dim = new THREE.Color();
  bulbs.forEach((bb, i) => {
    bulbMesh.setMatrixAt(i, at(bb.p.x, bb.p.y, bb.p.z));
    bulbMesh.setColorAt(i, bulbCols[bb.c]);
  });
  group.add(bulbMesh);
  let twinkle = 0;
  updates.push((t, dt) => {
    twinkle += dt;
    if (twinkle < 0.18) return;
    twinkle = 0;
    const phase = Math.floor(t * 2.2);
    bulbs.forEach((bb, i) => {
      const on = (i + phase) % 3 !== 0;
      bulbMesh.setColorAt(i, on ? bulbCols[bb.c] : dim.copy(bulbCols[bb.c]).multiplyScalar(0.25));
    });
    bulbMesh.instanceColor!.needsUpdate = true;
  });

  // ---- New Year trees: a big one by the tills, small ones round the shop ----
  const needles = lambert('#1d5b33', { roughness: 0.85 });
  const needles2 = lambert('#24703e', { roughness: 0.85 });
  const frost = lambert('#f4f7fb', { roughness: 0.9 });
  const trunkM = lambert('#5a3a22');
  const potM = lambert('#b81f2a', { roughness: 0.5 });
  const baubleGeo = new THREE.SphereGeometry(0.07, 14, 10);
  const bMats = ['#d8232a', '#f2c23a', '#e8e8ee', '#2f6fd0', '#c0c4cc'].map((c) => lambert(c, { metalness: 0.7, roughness: 0.2 }));
  const treeStarMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb800', emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 });
  const treeStarGeo = new THREE.ExtrudeGeometry(starShape(0.24, 0.1), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }).center();
  const lightGeo = new THREE.SphereGeometry(0.03, 8, 6);
  const treeLights: THREE.Vector3[] = [];
  const tops: THREE.Mesh[] = [];
  const treeAt = (x: number, z: number, k: number, gifts: boolean) => {
    b.add(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 10), trunkM, at(x, 0.25 * k, z, k, k, k));
    b.add(new THREE.CylinderGeometry(0.55, 0.62, 0.3, 16), potM, at(x, 0.15 * k, z, k, k, k));
    const tiers = [
      [1.25, 1.1, 0.75],
      [1.05, 1.0, 1.35],
      [0.85, 0.9, 1.9],
      [0.62, 0.8, 2.4],
      [0.38, 0.7, 2.85],
    ];
    tiers.forEach(([r, h, y], i) => {
      b.add(new THREE.ConeGeometry(r, h, 18), i % 2 ? needles2 : needles, at(x, y * k, z, k, k, k));
      // snow-white tips on each tier
      b.add(new THREE.ConeGeometry(r * 0.35, h * 0.25, 18), frost, at(x, (y + h * 0.38) * k, z, k, k, k));
    });
    let n0 = 0;
    for (const [r, h, y] of tiers) {
      const n = Math.round(r * 9);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + y;
        const yy = (y - h / 2 + 0.12) * k;
        const rr = r * 0.88 * k;
        b.add(baubleGeo, bMats[n0++ % bMats.length], at(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, k, k, k));
        // a spiral of fairy lights between the baubles
        const a2 = a + Math.PI / n;
        treeLights.push(new THREE.Vector3(x + Math.cos(a2) * rr * 0.9, yy + 0.18 * k, z + Math.sin(a2) * rr * 0.9));
      }
    }
    const top = new THREE.Mesh(treeStarGeo, treeStarMat);
    top.position.set(x, 3.42 * k, z);
    top.scale.setScalar(k);
    group.add(top);
    tops.push(top);
    if (gifts) {
      const gs = [['#d8232a', '#f2c23a'], ['#2f6fd0', '#e8e8ee'], ['#2f8f4a', '#d8232a'], ['#f2c23a', '#d8232a'], ['#7a2fb0', '#f2c23a']];
      gs.forEach(([c1, c2], i) => {
        const a = i * 1.3 + 0.4;
        const gx = x + Math.cos(a) * 1.05 * k;
        const gz = z + Math.sin(a) * 1.05 * k;
        const s2 = 0.28 + (i % 2) * 0.1;
        b.add(box, lambert(c1, { roughness: 0.5 }), at(gx, s2 / 2, gz, s2, s2, s2, a));
        b.add(box, lambert(c2, { roughness: 0.4 }), at(gx, s2 / 2, gz, s2 + 0.01, s2 + 0.01, 0.05, a));
        b.add(box, lambert(c2, { roughness: 0.4 }), at(gx, s2 / 2, gz, 0.05, s2 + 0.01, s2 + 0.01, a));
      });
    }
  };
  if (l.tree) treeAt(l.tree.x, l.tree.z, 1.15, true);
  for (const m of l.minis) treeAt(m.x, m.z, m.s, false);
  const lightMesh = new THREE.InstancedMesh(lightGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), treeLights.length);
  const lc = ['#ffe9a8', '#ff5a5a', '#7ad0ff', '#ffd23f'].map((c) => new THREE.Color(c));
  treeLights.forEach((p, i) => {
    lightMesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
    lightMesh.setColorAt(i, lc[i % lc.length]);
  });
  group.add(lightMesh);
  const dimC = new THREE.Color();
  updates.push((t) => {
    tops.forEach((s2, i) => (s2.rotation.y = t * 0.6 + i));
    const ph = Math.floor(t * 3);
    for (let i = 0; i < treeLights.length; i++) {
      const on = (i + ph) % 4 !== 0;
      lightMesh.setColorAt(i, on ? lc[i % lc.length] : dimC.copy(lc[i % lc.length]).multiplyScalar(0.2));
    }
    lightMesh.instanceColor!.needsUpdate = true;
  });

  // ---- cashiers ----
  const cashiers = l.tills.map((t, i) => {
    const c = buildCashier(i);
    c.group.position.set(t.x - 0.75, 0, t.z0 - 0.62);
    c.group.rotation.y = Math.PI / 2; // faces east, towards the shopper's lane
    group.add(c.group);
    return c;
  });
  let scanning: number | null = null;
  updates.push((t) => cashiers.forEach((c, i) => c.animate(t, i === scanning)));

  b.build(group);
  return {
    group,
    update: (t, dt) => updates.forEach((u) => u(t, dt)),
    setScanning: (i) => (scanning = i),
  };
}

// ---------------------------------------------------------------- people
const SKIN = ['#e0ac86', '#c98f6a', '#edbf9a', '#b97c58'];
const HAIR = ['#1b1512', '#3a2518', '#121111', '#5a3a22'];

function limb(len: number, r: number, mat: THREE.Material) {
  // a capsule hanging down from its top end
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 4, 10);
  g.translate(0, -len / 2, 0);
  return new THREE.Mesh(g, mat);
}

function buildCashier(i: number) {
  const g = new THREE.Group();
  const skin = lambert(SKIN[i % SKIN.length], { roughness: 0.6 });
  const hair = lambert(HAIR[i % HAIR.length], { roughness: 0.8 });
  const jacket = lambert('#c8202a', { roughness: 0.65 });
  const trousers = lambert('#23252c', { roughness: 0.8 });
  const white = lambert('#f4f4f2');
  const female = i % 2 === 1;

  // legs
  for (const sd of [-1, 1]) {
    const leg = limb(0.86, 0.075, trousers);
    leg.position.set(sd * 0.1, 0.9, 0);
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.26), lambert('#141416'));
    shoe.position.set(sd * 0.1, 0.035, 0.04);
    g.add(shoe);
  }
  // body
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 14), jacket);
  torso.scale.set(1, 1, 0.68);
  torso.position.y = 1.2;
  g.add(torso);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.08, 14), white);
  collar.position.y = 1.5;
  g.add(collar);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.01), white);
  badge.position.set(0.09, 1.34, 0.13);
  g.add(badge);
  // head
  const head = new THREE.Group();
  head.position.y = 1.62;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 10), skin);
  neck.position.y = -0.05;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), skin);
  face.scale.set(0.92, 1.12, 0.98);
  face.position.y = 0.1;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  cap.scale.set(0.95, 1.08, 1.02);
  cap.position.set(0, 0.12, -0.01);
  head.add(neck, face, cap);
  if (female) {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), hair);
    tail.position.set(0, 0.04, -0.11);
    tail.rotation.x = 0.35;
    head.add(tail);
  }
  for (const sd of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), lambert('#1a1410'));
    eye.position.set(sd * 0.036, 0.12, 0.094);
    head.add(eye);
  }
  g.add(head);
  // arms: shoulder pivots so they can move
  const arms = [-1, 1].map((sd) => {
    const sh = new THREE.Group();
    sh.position.set(sd * 0.24, 1.46, 0);
    const upper = limb(0.3, 0.055, jacket);
    sh.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    const fore = limb(0.27, 0.048, jacket);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin);
    hand.position.y = -0.29;
    hand.scale.set(0.9, 1.15, 0.7);
    elbow.add(fore, hand);
    sh.add(elbow);
    g.add(sh);
    return { sh, elbow };
  });
  // hands resting on the counter by default
  const rest = () => {
    for (const a of arms) {
      a.sh.rotation.set(-0.35, 0, 0);
      a.elbow.rotation.set(-1.05, 0, 0);
    }
  };
  rest();
  const ph = i * 1.7;
  return {
    group: g,
    animate(t: number, scan: boolean) {
      // breathing and a slow look around
      torso.scale.y = 1 + Math.sin(t * 1.6 + ph) * 0.01;
      head.rotation.y = Math.sin(t * 0.35 + ph) * 0.35;
      if (!scan) {
        rest();
        head.rotation.x = 0;
        return;
      }
      // scanning: the right hand sweeps goods across the scanner, the head follows
      const k = (t * 1.9) % 1;
      const sweep = Math.sin(k * Math.PI * 2);
      const [, right] = arms;
      right.sh.rotation.set(-0.75 - Math.max(0, sweep) * 0.15, 0, -0.25 + sweep * 0.35);
      right.elbow.rotation.set(-0.9, 0, 0);
      head.rotation.y = -0.3 + sweep * 0.25;
      head.rotation.x = 0.25;
    },
  };
}
