// Other shoppers: they walk the store on A* paths, stop at shelves to pick goods into a hand
// basket, sometimes queue at a till, and give way when you are in front of them.
import * as THREE from 'three';
import type { Layout } from './layout';
import { PathGrid } from './path';
import { lambert } from './util';

type Pt = { x: number; z: number };

const OUTFITS = [
  { top: '#2f6fd0', legs: '#2a2f3a', skin: '#e0ac86', hair: '#2a1a12', female: false },
  { top: '#e7c64a', legs: '#3a3e4a', skin: '#c98f6a', hair: '#121111', female: true },
  { top: '#3f8a4c', legs: '#24262c', skin: '#edbf9a', hair: '#5a3a22', female: false },
  { top: '#8a3fa0', legs: '#2d2d33', skin: '#b97c58', hair: '#1b1512', female: true },
  { top: '#e8e6e1', legs: '#3a4a6a', skin: '#d9a27e', hair: '#3a2518', female: false },
  { top: '#d8632a', legs: '#2b2b30', skin: '#e2b08c', hair: '#121111', female: true },
];

function limb(len: number, r: number, mat: THREE.Material) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 4, 10);
  g.translate(0, -len / 2, 0);
  return new THREE.Mesh(g, mat);
}

function buildPerson(o: (typeof OUTFITS)[number]) {
  const g = new THREE.Group();
  const top = lambert(o.top, { roughness: 0.75 });
  const legsM = lambert(o.legs, { roughness: 0.8 });
  const skin = lambert(o.skin, { roughness: 0.6 });
  const hair = lambert(o.hair, { roughness: 0.85 });
  const shoes = lambert('#151517');
  const legs = [-1, 1].map((sd) => {
    const hip = new THREE.Group();
    hip.position.set(sd * 0.1, 0.9, 0);
    hip.add(limb(0.86, 0.075, legsM));
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.26), shoes);
    shoe.position.set(0, -0.865, 0.04);
    hip.add(shoe);
    g.add(hip);
    return hip;
  });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 14), top);
  torso.scale.set(1, 1, 0.66);
  torso.position.y = 1.2;
  g.add(torso);
  if (o.female) {
    // a skirt-like coat hem
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 14), top);
    hem.position.y = 0.92;
    hem.scale.z = 0.75;
    g.add(hem);
  }
  const head = new THREE.Group();
  head.position.y = 1.62;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 10), skin);
  neck.position.y = -0.05;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), skin);
  face.scale.set(0.92, 1.12, 0.98);
  face.position.y = 0.1;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 10, 0, Math.PI * 2, 0, Math.PI * (o.female ? 0.62 : 0.55)), hair);
  cap.scale.set(0.97, 1.1, 1.04);
  cap.position.set(0, 0.12, -0.012);
  head.add(neck, face, cap);
  if (o.female) {
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.16, 4, 10), hair);
    back.position.set(0, 0.02, -0.07);
    back.scale.z = 0.6;
    head.add(back);
  }
  for (const sd of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), lambert('#1a1410'));
    eye.position.set(sd * 0.036, 0.12, 0.094);
    head.add(eye);
  }
  g.add(head);
  const arms = [-1, 1].map((sd) => {
    const sh = new THREE.Group();
    sh.position.set(sd * 0.24, 1.46, 0);
    sh.add(limb(0.3, 0.055, top));
    const elbow = new THREE.Group();
    elbow.position.y = -0.29;
    elbow.add(limb(0.27, 0.048, top));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin);
    hand.position.y = -0.29;
    elbow.add(hand);
    sh.add(elbow);
    g.add(sh);
    return { sh, elbow };
  });
  // a red hand basket in the left hand, with a few goods in it
  const basket = new THREE.Group();
  const red = lambert('#d8232a', { roughness: 0.5 });
  const bx = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.24), red);
  bx.position.y = -0.1;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 16, Math.PI), red);
  handle.position.y = 0.0;
  basket.add(bx, handle);
  const goods = ['#f2c23a', '#2f8f4a', '#ffffff', '#c62a2f'];
  goods.forEach((c, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1 + (i % 2) * 0.05, 0.06), lambert(c));
    m.position.set(-0.11 + i * 0.075, 0.0, (i % 2) * 0.05 - 0.02);
    m.visible = false;
    basket.add(m);
  });
  basket.position.set(-0.3, 0.78, 0.04);
  basket.rotation.y = Math.PI / 2;
  g.add(basket);
  return { g, legs, arms, head, torso, basket };
}

type Person = ReturnType<typeof buildPerson>;

interface Shopper {
  body: Person;
  x: number;
  z: number;
  yaw: number;
  path: Pt[];
  state: 'walk' | 'pick' | 'queue';
  wait: number;
  face: number; // yaw to face the shelf while picking
  phase: number;
  speed: number;
  picked: number;
  total: number; // how long this stop lasts
}

export interface Shoppers {
  group: THREE.Group;
  update(dt: number, t: number, you: Pt): void;
  bodies(): Pt[];
}

export function buildShoppers(l: Layout, count = 6): Shoppers {
  const group = new THREE.Group();
  const grid = new PathGrid(l.W, l.D, l.solids);
  const spots = [...l.spotOf.values()];
  let seed = 98765;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const target = (s: Shopper): { to: Pt; state: Shopper['state']; face: number } => {
    // now and then go to a till and wait there; mostly visit a shelf
    if (s.picked >= 3 && rnd() < 0.5) {
      const t = l.tills[Math.floor(rnd() * l.tills.length)];
      return { to: { x: t.x + 0.95, z: t.z0 - 0.4 - rnd() * 1.2 }, state: 'queue', face: -Math.PI / 2 }; // faces the counter (west)
    }
    const sp = spots[Math.floor(rnd() * spots.length)];
    // stand 0.8 m in front of the face and look at it
    const nx = Math.sin(sp.face.rot);
    const nz = Math.cos(sp.face.rot);
    const to = { x: sp.x - nx * 0.2, z: sp.z - nz * 0.2 };
    // a person looks along local +z; to look at the shelf, face against its normal
    return { to, state: 'pick', face: Math.atan2(-nx, -nz) };
  };

  const list: Shopper[] = [];
  for (let i = 0; i < count; i++) {
    const body = buildPerson(OUTFITS[i % OUTFITS.length]);
    const sp = spots[Math.floor(rnd() * spots.length)];
    const s: Shopper = {
      body, x: sp.x, z: sp.z, yaw: 0, path: [], state: 'walk', wait: rnd() * 2, face: 0,
      phase: rnd() * 6, speed: 0.95 + rnd() * 0.35, picked: Math.floor(rnd() * 3), total: 0,
    };
    body.g.position.set(s.x, 0, s.z);
    group.add(body.g);
    list.push(s);
  }

  const plan = (s: Shopper) => {
    const t = target(s);
    const path = grid.find({ x: s.x, z: s.z }, t.to);
    s.path = path.length ? path.slice(1) : [];
    s.state = 'walk';
    (s as Shopper & { next: typeof t }).next = t;
  };

  const pose = (b: Person, walk: number, reach: number, t: number) => {
    // legs and arms swing with the walk; the right arm reaches to a shelf
    const sw = Math.sin(walk) * 0.5;
    b.legs[0].rotation.x = sw;
    b.legs[1].rotation.x = -sw;
    const [left, right] = b.arms;
    left.sh.rotation.set(-0.15, 0, 0.12); // holds the basket
    left.elbow.rotation.set(-0.1, 0, 0);
    if (reach > 0) {
      right.sh.rotation.set(-1.3 * reach - Math.sin(t * 2) * 0.08 * reach, 0, 0.1);
      right.elbow.rotation.set(-0.4 * reach, 0, 0);
    } else {
      right.sh.rotation.set(sw * 0.8, 0, -0.06);
      right.elbow.rotation.set(-0.15, 0, 0);
    }
    b.torso.position.y = 1.2 + Math.abs(Math.cos(walk)) * 0.02;
  };

  return {
    group,
    bodies: () => list.map((s) => ({ x: s.x, z: s.z })),
    update(dt, t, you) {
      for (const s of list) {
        const b = s.body;
        if (s.state === 'walk') {
          if (!s.path.length) {
            const nx = (s as Shopper & { next?: { state: Shopper['state']; face: number } }).next;
            if (!nx) {
              plan(s);
              continue;
            }
            s.state = nx.state;
            s.face = nx.face;
            s.wait = nx.state === 'pick' ? 2.5 + rnd() * 2.5 : 6 + rnd() * 6;
            s.total = s.wait;
            (s as Shopper & { next?: unknown }).next = undefined;
            continue;
          }
          const p = s.path[0];
          const dx = p.x - s.x;
          const dz = p.z - s.z;
          const d = Math.hypot(dx, dz);
          // give way to you: stop when you stand right in front
          const yx = you.x - s.x;
          const yz = you.z - s.z;
          const yd = Math.hypot(yx, yz);
          const blocked = yd < 1.6 && (yx * dx + yz * dz) / Math.max(1e-6, yd * d) > 0.5;
          const want = Math.atan2(dx, dz);
          let dy = want - s.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          s.yaw += dy * Math.min(1, dt * 6);
          if (!blocked) {
            const step = Math.min(d, s.speed * dt);
            s.x += (dx / Math.max(d, 1e-6)) * step;
            s.z += (dz / Math.max(d, 1e-6)) * step;
            s.phase += dt * s.speed * 5.2;
          }
          if (d < 0.08) s.path.shift();
          pose(b, blocked ? 0 : s.phase, -1, t);
        } else {
          // picking at a shelf, or waiting at a till
          let dy = s.face - s.yaw;
          dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          s.yaw += dy * Math.min(1, dt * 5);
          s.wait -= dt;
          // the arm goes up after a moment of looking, stays, and comes down before leaving
          const reach = s.state === 'pick' ? Math.min(1, Math.max(0, (s.total - s.wait - 0.8) / 0.5)) * Math.min(1, Math.max(0, s.wait / 0.5)) : 0;
          pose(b, 0, s.state === 'pick' && reach > 0 ? reach : -1, t);
          b.head.rotation.x = s.state === 'pick' ? -0.1 : 0;
          if (s.wait <= 0) {
            if (s.state === 'pick') {
              s.picked++;
              const goods = b.basket.children.slice(2);
              goods.forEach((m, i) => (m.visible = i < Math.min(goods.length, s.picked)));
            } else {
              // paid: an empty basket again
              s.picked = 0;
              b.basket.children.slice(2).forEach((m) => (m.visible = false));
            }
            plan(s);
          }
        }
        b.g.position.set(s.x, 0, s.z);
        b.g.rotation.y = s.yaw;
      }
    },
  };
}
