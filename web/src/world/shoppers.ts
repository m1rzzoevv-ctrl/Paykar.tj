// Other shoppers: they walk the store on A* paths, stop at shelves to pick goods into a hand
// basket, sometimes queue at a till, and give way when you are in front of them.
import * as THREE from 'three';
import type { Layout } from './layout';
import { PathGrid } from './path';
import { lambert } from './util';
import { buildHuman, SHOPPER_LOOKS, type Look } from './people';
import { loadKit, realPerson, type Dress, type RealPerson } from './humans';

// What the real people wear: tints over the model's own clothes (white keeps them as made).
const DRESS: Dress[] = [
  { kind: 'man', height: 1.78, top: '#8fa3c8', bottom: '#ffffff', hat: false, cap: { kind: 'knit', color: '#2b3442' } },
  { kind: 'woman', height: 1.66 },
  { kind: 'man', height: 1.74, top: '#ffffff', bottom: '#8a8f99', beard: false, hat: false },
  { kind: 'man', height: 1.81, top: '#c99a9a', bottom: '#ffffff', hat: false, cap: { kind: 'knit', color: '#7a2630' } },
  { kind: 'woman', height: 1.62 },
  { kind: 'man', height: 1.72, top: '#b5c2a4', bottom: '#9aa6c0', beard: false, hat: false, cap: { kind: 'knit', color: '#5d6b4a' } },
];

type Pt = { x: number; z: number };

function buildPerson(look: Look) {
  const { g, legs, arms, head, torso } = buildHuman(look);
  // a red hand basket in the left hand, with a few goods in it
  const basket = new THREE.Group();
  const red = lambert('#c41f28', { roughness: 0.35 });
  // a tapered plastic basket, open at the top, wider at the rim
  const shell = new THREE.CylinderGeometry(0.2, 0.16, 0.17, 4, 1, true).rotateY(Math.PI / 4);
  shell.scale(1.25, 1, 0.82);
  const bx = new THREE.Mesh(shell, lambert('#c41f28', { roughness: 0.35, side: THREE.DoubleSide }));
  bx.position.y = -0.1;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.18), red);
  floor.position.y = -0.18;
  bx.add(floor);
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
  real?: RealPerson;
  moved: number; // how fast it moved this frame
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
  const handAt = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const body = buildPerson(SHOPPER_LOOKS[i % SHOPPER_LOOKS.length]);
    const sp = spots[Math.floor(rnd() * spots.length)];
    const s: Shopper = {
      body, x: sp.x, z: sp.z, yaw: 0, path: [], state: 'walk', wait: rnd() * 2, face: 0,
      phase: rnd() * 6, speed: 0.95 + rnd() * 0.35, picked: Math.floor(rnd() * 3), total: 0, moved: 0,
    };
    body.g.position.set(s.x, 0, s.z);
    group.add(body.g);
    list.push(s);
  }

  // swap in the real people as soon as their models have loaded
  void loadKit().then((k) => {
    if (!k) return;
    list.forEach((s, i) => {
      const r = realPerson(k, DRESS[i % DRESS.length], (i * 0.37) % 1);
      // the built body goes; its hand basket stays and now hangs from the real left hand
      for (const c of s.body.g.children) if (c !== s.body.basket) c.visible = false;
      s.body.basket.rotation.set(0, Math.PI / 2, 0);
      s.body.g.add(r.root);
      s.real = r;
    });
  });

  const plan = (s: Shopper) => {
    const t = target(s);
    const path = grid.find({ x: s.x, z: s.z }, t.to);
    s.path = path.length ? path.slice(1) : [];
    s.state = 'walk';
    (s as Shopper & { next: typeof t }).next = t;
  };

  const pose = (b: Person, walk: number, reach: number, t: number) => {
    // legs and arms swing with the walk; the right arm reaches to a shelf
    const sw = Math.sin(walk) * 0.36;
    b.legs[0].rotation.x = sw;
    b.legs[1].rotation.x = -sw;
    // the knee bends as the leg swings forward, straight while it carries the weight
    b.legs.forEach((leg, i) => {
      const k = leg.children[1];
      if (k) k.rotation.x = walk ? Math.max(0, (i ? 1 : -1) * Math.cos(walk)) * 0.75 : 0;
    });
    b.head.rotation.z = walk ? Math.sin(walk) * 0.02 : 0;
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
    b.torso.position.y = 0.92 + Math.abs(Math.cos(walk)) * 0.015;
  };

  return {
    group,
    bodies: () => list.map((s) => ({ x: s.x, z: s.z })),
    update(dt, t, you) {
      for (const s of list) {
        const b = s.body;
        s.moved = 0;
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
            s.moved = s.speed;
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
        if (s.real) {
          s.real.move(s.moved);
          s.real.update(dt);
          if (s.real.hand) {
            // the basket's handle sits in the hand; the basket hangs straight down from it
            b.g.updateMatrixWorld(true);
            s.real.hand.getWorldPosition(handAt);
            b.g.worldToLocal(handAt);
            b.basket.position.set(handAt.x, handAt.y - 0.03, handAt.z);
          }
        }
      }
    },
  };
}
