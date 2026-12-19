// Plans the floor from the catalog. Metres; x runs west→east (0…W), z runs from the front wall (0)
// to the back wall (−D). The entrance is in the south-east corner, the tills in the south-west.
import type { Category, Product } from '../api';

export type FaceKind = 'shelf' | 'chiller' | 'produce' | 'counter';

export interface Face {
  id: number;
  kind: FaceKind;
  cat: Category;
  x: number; // centre of the front edge, on the floor
  z: number;
  rot: number; // the face looks along (sin rot, cos rot)
  length: number;
  depth: number;
  height: number;
  levels: number[]; // board heights the goods stand on
  bay: number; // bay width
  aisle: number; // aisle number for signs, 0 when none
  outer?: boolean; // its back is seen from the shop floor
}

export interface Slot {
  face: Face;
  p: Product;
  u: number; // centre of the slot along the face, from its middle
  level: number;
  w: number; // slot width
}

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface Dept {
  cat: Category;
  color: string;
  num: number;
  faces: Face[];
  spot: { x: number; z: number };
}

export interface Till {
  x: number; // lane centre line of the counter
  z0: number;
  z1: number;
  num: number;
}

export interface Layout {
  W: number;
  D: number;
  H: number;
  faces: Face[];
  slots: Slot[];
  depts: Dept[];
  tills: Till[];
  tillZone: Rect;
  tillSpot: { x: number; z: number };
  door: { x0: number; x1: number };
  start: { x: number; z: number; yaw: number };
  walls: Rect[];
  solids: Rect[]; // what you cannot walk through
  aisles: { x: number; z0: number; z1: number; num: number; faces: Face[] }[];
  produce: Rect | null;
  tree: { x: number; z: number } | null; // the New Year tree
  minis: { x: number; z: number; s: number }[]; // small decorated trees round the shop
  counter: { x: number; z: number; len: number } | null; // the cake counter (its front edge), seller behind
  // where a product (first slot) can be looked at from
  spotOf: Map<number, { x: number; z: number; face: Face; u: number }>;
}

const CAKES = ['cake', 'tort', 'торт', 'dessert', 'десерт'];
const CHILLED = ['bread', 'хлеб', 'dairy', 'meat', 'sut', 'goʻsht', "go'sht", 'мяс', 'молоч', 'frozen', 'muzlat', 'замор', 'fish', 'baliq', 'ice'];
const FRESH = ['fruit', 'veg', 'meva', 'sabzavot', 'фрукт', 'овощ'];
const any = (c: Category, words: string[]) => {
  const s = `${c.slug} ${c.nameEn} ${c.nameUz} ${c.nameRu}`.toLowerCase();
  return words.some((w) => s.includes(w));
};

const SHELF_LEVELS = [0.14, 0.53, 0.92, 1.31, 1.7];
const CHILL_LEVELS = [0.26, 0.64, 1.02, 1.4];
const AISLE_LEN = 24;
const BAY = 1.25;

export function planStore(categories: Category[], products: Product[], colorOf: Map<number, string>): Layout {
  const byCat = new Map<number, Product[]>();
  for (const p of products) {
    if (!byCat.has(p.categoryId)) byCat.set(p.categoryId, []);
    byCat.get(p.categoryId)!.push(p);
  }
  const cats = categories.filter((c) => byCat.get(c.id)?.length);
  const fresh = cats.filter((c) => any(c, FRESH));
  const cakes = cats.filter((c) => !fresh.includes(c) && any(c, CAKES));
  const chilled = cats.filter((c) => !fresh.includes(c) && !cakes.includes(c) && any(c, CHILLED));
  const dry = cats.filter((c) => !fresh.includes(c) && !chilled.includes(c) && !cakes.includes(c));

  // ---- aisles: how many faces each dry category gets ----
  const perFace = (AISLE_LEN / BAY) * SHELF_LEVELS.length;
  const need = dry.map((c) => Math.max(1, Math.ceil(byCat.get(c.id)!.length / perFace)));
  const A = Math.max(10, Math.ceil(need.reduce((a, b) => a + b, 0) / 2));
  const faceCount = A * 2;
  // hand out spare faces to the biggest categories
  let spare = faceCount - need.reduce((a, b) => a + b, 0);
  const order = dry.map((_, i) => i).sort((a, b) => byCat.get(dry[b].id)!.length - byCat.get(dry[a].id)!.length);
  for (let k = 0; spare > 0 && order.length; k++, spare--) need[order[k % order.length]]++;
  const faceCats: (Category | null)[] = [];
  dry.forEach((c, i) => {
    for (let k = 0; k < need[i]; k++) faceCats.push(c);
  });
  while (faceCats.length < faceCount) faceCats.push(null);

  // ---- widths ----
  const freshW = fresh.length ? 14 : 0;
  // back-wall chillers: how many 5 m units each chilled category needs
  const chillLen = 5;
  const chillNeed = chilled.map((c) => Math.max(1, Math.ceil(byCat.get(c.id)!.length / ((chillLen / BAY | 0) * CHILL_LEVELS.length))));
  const chillTotal = chillNeed.reduce((a, b) => a + b, 0);
  const tillsN = 3;
  const minFront = 2 + tillsN * 2.6 + 3 + 5; // tills + gap + door
  const aislesMin = 1.2 * A + 2.9 * A;
  const W = Math.max(aislesMin + freshW, minFront, chillTotal * chillLen + 2, 56);
  const AX = W - freshW; // aisle block x ∈ [0, AX]
  const aisleW = (AX - 1.2 - 1.2 * (A - 1)) / A;

  const Z1 = -8; // aisles start
  const Z2 = Z1 - AISLE_LEN; // aisles end
  const backDepth = 0.9;
  const D = -Z2 + 2.6 + backDepth;
  const H = 4.4;

  const faces: Face[] = [];
  const aisles: Layout['aisles'] = [];
  const solids: Rect[] = [];
  let fid = 0;
  const zMid = (Z1 + Z2) / 2;

  // Faces of the aisle block. Face 2k looks east, 2k+1 looks west; aisle k lies between them.
  let x = 0;
  for (let k = 0; k < A; k++) {
    const westFaceX = x + 0.6; // front edge of the east-looking face
    const eastFaceX = westFaceX + aisleW; // front edge of the west-looking face
    const pair: Face[] = [];
    [
      { fx: westFaceX, rot: Math.PI / 2, cat: faceCats[2 * k] },
      { fx: eastFaceX, rot: -Math.PI / 2, cat: faceCats[2 * k + 1] },
    ].forEach(({ fx, rot, cat }) => {
      if (!cat) return;
      const f: Face = {
        id: fid++, kind: 'shelf', cat, x: fx, z: zMid, rot, length: AISLE_LEN, depth: 0.6,
        height: 2.25, levels: SHELF_LEVELS, bay: BAY, aisle: k + 1,
        outer: rot < 0 && k === A - 1,
      };
      faces.push(f);
      pair.push(f);
    });
    // the shelf bodies (even an empty face gets a body so the aisle looks right)
    solids.push({ x0: westFaceX - 0.6, z0: Z2, x1: westFaceX, z1: Z1 });
    solids.push({ x0: eastFaceX, z0: Z2, x1: eastFaceX + 0.6, z1: Z1 });
    aisles.push({ x: westFaceX + aisleW / 2, z0: Z1, z1: Z2, num: k + 1, faces: pair });
    // the east face's body is [eastFaceX, +0.6]; the next aisle's west face is its back, 0.6 further
    x = eastFaceX + 0.6;
  }

  // ---- back wall: chillers ----
  const backZ = -D + backDepth;
  const backFaces = Math.floor((W - 1) / chillLen);
  let spareB = backFaces - chillNeed.reduce((a, b) => a + b, 0);
  for (let k = 0; spareB > 0 && chilled.length; k++, spareB--) chillNeed[k % chilled.length]++;
  const backCats: Category[] = [];
  chilled.forEach((c, i) => {
    for (let k = 0; k < chillNeed[i]; k++) backCats.push(c);
  });
  const backStart = (W - backCats.length * chillLen) / 2;
  backCats.forEach((cat, i) => {
    faces.push({
      id: fid++, kind: 'chiller', cat, x: backStart + chillLen * (i + 0.5), z: backZ, rot: 0, length: chillLen,
      depth: backDepth, height: 2.05, levels: CHILL_LEVELS, bay: BAY, aisle: 0,
    });
  });
  if (backCats.length) solids.push({ x0: backStart, z0: -D, x1: backStart + backCats.length * chillLen, z1: backZ });

  // ---- produce islands ----
  let produce: Rect | null = null;
  if (fresh.length) {
    const freshProducts = fresh.flatMap((c) => byCat.get(c.id)!);
    const crates = Math.max(8, Math.ceil(freshProducts.length / 2) * 2);
    const tables = Math.ceil(crates / 4);
    const cols = 3;
    const rows = Math.ceil(tables / cols);
    const tLen = 2.4;
    const tW = 1.3;
    const gapZ = Math.min(1.6, (AISLE_LEN - rows * tLen) / Math.max(1, rows - 1));
    const x0 = AX + 0.9;
    const colX = [0, 1, 2].map((c) => x0 + tW / 2 + 0.5 + c * (tW + 2.4));
    produce = { x0: AX, z0: Z2 - 1, x1: W, z1: Z1 + 1 };
    let t = 0;
    for (let r = 0; r < rows; r++) {
      for (let cI = 0; cI < cols && t < tables; cI++, t++) {
        const cx = colX[cI];
        const cz = Z1 - 0.4 - tLen / 2 - r * (tLen + Math.max(1.4, gapZ));
        const cat = fresh[Math.min(fresh.length - 1, Math.floor((t / tables) * fresh.length))];
        for (const side of [-1, 1]) {
          faces.push({
            id: fid++, kind: 'produce', cat, x: cx + (side * tW) / 2, z: cz, rot: (side * Math.PI) / 2,
            length: tLen, depth: tW / 2, height: 0.95, levels: [0.72], bay: tLen / 2, aisle: 0,
          });
        }
        solids.push({ x0: cx - tW / 2, z0: cz - tLen / 2, x1: cx + tW / 2, z1: cz + tLen / 2 });
      }
    }
  }

  // ---- the cake counter: a glass pastry case in the front hall, facing the entrance ----
  let counter: Layout['counter'] = null;
  if (cakes.length) {
    const n = cakes.reduce((a, c) => a + byCat.get(c.id)!.length, 0);
    const len = Math.min(12, Math.max(5, Math.ceil(n / 2) * BAY));
    const cx = 2.2 + tillsN * 2.6 + 3 + len / 2;
    const cz = -4.3;
    counter = { x: cx, z: cz, len };
    for (const cat of cakes) {
      faces.push({
        id: fid++, kind: 'counter', cat, x: cx, z: cz, rot: 0, length: len / cakes.length, depth: 0.85,
        height: 1.3, levels: [0.36, 0.8], bay: BAY, aisle: 0,
      });
    }
    // several cake categories share the counter side by side
    const fs2 = faces.filter((x) => x.kind === 'counter');
    fs2.forEach((x, i) => (x.x = cx - len / 2 + x.length * (i + 0.5)));
    solids.push({ x0: cx - len / 2 - 0.1, z0: cz - 0.95, x1: cx + len / 2 + 0.1, z1: cz });
    // the seller's space behind it
    solids.push({ x0: cx - len / 2 - 0.1, z0: cz - 1.9, x1: cx + len / 2 + 0.1, z1: cz - 0.95 });
  }

  // ---- slots and product spots ----
  const slots: Slot[] = [];
  const spotOf: Layout['spotOf'] = new Map();
  const byCatFaces = new Map<number, Face[]>();
  for (const f of faces) {
    if (!byCatFaces.has(f.cat.id)) byCatFaces.set(f.cat.id, []);
    byCatFaces.get(f.cat.id)!.push(f);
  }
  for (const [catId, fs] of byCatFaces) {
    const list = byCat.get(catId)!;
    const cells: { f: Face; u: number; level: number; w: number }[] = [];
    for (const f of fs) {
      const bays = Math.max(1, Math.round(f.length / f.bay));
      const w = f.length / bays;
      for (let b = 0; b < bays; b++) {
        for (let l = 0; l < f.levels.length; l++) {
          // left to right as the shopper faces the shelf; boards top to bottom
          cells.push({ f, u: -f.length / 2 + w * (b + 0.5), level: f.levels.length - 1 - l, w });
        }
      }
    }
    // each product gets a block of neighbouring cells; leftovers repeat from the start
    const block = Math.max(1, Math.floor(cells.length / list.length));
    cells.forEach((c, i) => {
      const k = Math.floor(i / block);
      const p = list[k < list.length ? k : i % list.length];
      slots.push({ face: c.f, p, u: c.u, level: c.level, w: c.w });
      if (!spotOf.has(p.id)) {
        const s = frontPoint(c.f, c.u, c.f.kind === 'produce' ? 0.8 : 1.0);
        spotOf.set(p.id, { ...s, face: c.f, u: c.u });
      }
    });
  }

  // ---- departments ----
  const depts: Dept[] = cats.map((cat, i) => {
    const fs = byCatFaces.get(cat.id) ?? [];
    const first = fs[0];
    const spot = first ? frontPoint(first, 0, first.kind === 'produce' ? 0.8 : 1.1) : { x: W / 2, z: -D / 2 };
    return { cat, color: colorOf.get(cat.id) ?? '#888', num: i + 1, faces: fs, spot };
  });

  // ---- tills (south-west), door (south-east) ----
  const tills: Till[] = [];
  for (let i = 0; i < tillsN; i++) tills.push({ x: 2.2 + i * 2.6, z0: -2.0, z1: -4.4, num: i + 1 });
  for (const t of tills) {
    solids.push({ x0: t.x - 0.35, z0: t.z1, x1: t.x + 0.35, z1: t.z0 });
    // the cashier standing west of the counter
    solids.push({ x0: t.x - 1.0, z0: t.z0 - 0.88, x1: t.x - 0.5, z1: t.z0 - 0.36 });
  }
  const tillZone: Rect = { x0: 0.6, z0: -5.4, x1: 2.2 + tillsN * 2.6, z1: -0.6 };
  const door = { x0: W - 5, x1: W - 1.4 };
  const start = { x: (door.x0 + door.x1) / 2, z: -1.6, yaw: 0 };
  // the tree stands in the open floor between the last till and the door
  const lastTill = tills[tills.length - 1].x;
  const tree = door.x0 - lastTill > 6 ? { x: (lastTill + 1.5 + door.x0 - 1.2) / 2, z: -4.2 } : null;
  if (tree) solids.push({ x0: tree.x - 1.35, z0: tree.z - 1.35, x1: tree.x + 1.35, z1: tree.z + 1.35 });
  // small trees at the ends of every other double shelf, and either side of the door
  const minis: Layout['minis'] = [];
  for (let k = 0; k + 1 < aisles.length; k += 2) minis.push({ x: (aisles[k].x + aisles[k + 1].x) / 2, z: Z1 + 0.55, s: 0.5 });
  minis.push({ x: W - 0.75, z: -0.85, s: 0.55 });
  minis.push({ x: door.x0 - 0.2, z: -0.75, s: 0.45 });
  for (const m of minis) {
    const r = 1.15 * m.s;
    solids.push({ x0: m.x - r, z0: m.z - r, x1: m.x + r, z1: m.z + r });
  }

  // walls (thin boxes around the room)
  const walls: Rect[] = [
    { x0: -0.3, z0: -D, x1: 0, z1: 0 },
    { x0: W, z0: -D, x1: W + 0.3, z1: 0 },
    { x0: -0.3, z0: -D - 0.3, x1: W + 0.3, z1: -D },
    // the front wall, open at the door so you can walk out onto the street
    { x0: -0.3, z0: 0, x1: door.x0, z1: 0.3 },
    { x0: door.x1, z0: 0, x1: W + 0.3, z1: 0.3 },
    // outside: the kerb of the road, the ends of the pavement and the sides of the building
    { x0: -22, z0: 6.0, x1: W + 22, z1: 6.6 },
    { x0: -22.6, z0: 0, x1: -22, z1: 6.6 },
    { x0: W + 22, z0: 0, x1: W + 22.6, z1: 6.6 },
    { x0: -22.6, z0: -D - 1, x1: -0.3, z1: 0 },
    { x0: W + 0.3, z0: -D - 1, x1: W + 22.6, z1: 0 },
  ];

  return {
    W, D, H, faces, slots, depts, tills, tillZone,
    tillSpot: { x: tills[tills.length - 1].x + 1.3, z: -5.6 },
    door, start, walls, solids: [...walls, ...solids], aisles, produce, tree, minis, counter, spotOf,
  };
}

// A point `dist` metres in front of a face, at position u along it.
export function frontPoint(f: Face, u: number, dist: number) {
  const nx = Math.sin(f.rot);
  const nz = Math.cos(f.rot);
  // tangent: local +x after rotation by rot around y
  const tx = Math.cos(f.rot);
  const tz = -Math.sin(f.rot);
  return { x: f.x + tx * u + nx * dist, z: f.z + tz * u + nz * dist };
}
