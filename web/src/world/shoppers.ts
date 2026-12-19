// Other shoppers: they walk the store on A* paths, stop at shelves to pick goods into a hand
// basket, sometimes queue at a till, and give way when you are in front of them.
import * as THREE from 'three';
import type { Layout } from './layout';
import { PathGrid } from './path';
import { lambert } from './util';
import { buildHuman, SHOPPER_LOOKS, type Look } from './people';

type Pt = { x: number; z: number };

function buildPerson(look: Look) {
  const { g, legs, arms, head, torso } = buildHuman(look);
  // a red hand basket in the left hand, with a few goods in it
  const basket = new THREE.Group();
  const red = lambert('#c41f28', { roughness: 0.35 });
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
    const body = buildPerson(SHOPPER_LOOKS[i % SHOPPER_LOOKS.length]);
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
    b.torso.position.y = 0.92 + Math.abs(Math.cos(walk)) * 0.015;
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
