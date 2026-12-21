// Plans the floor from the catalog. Metres; x runs west→east (0…W), z runs from the front wall (0)
// to the back wall (−D). Two tills in the south-west, the entrance right beside them, so you pay
// on your way out; the front hall (water, cakes, the tree) runs east from the door.
import type { Category, Product } from '../api';

export type FaceKind = 'shelf' | 'chiller' | 'produce' | 'counter' | 'rack';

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
  decor?: boolean; // a produce table dressed with fresh goods that are not in the catalog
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
  deli: { x0: number; x1: number; z: number } | null; // the serve-over meat counter on the back wall (z: the wall)
  // the front hall: pallets of 5 L water by the tills, shrink-wrapped drinks, the trolley bay
  hall: {
    water: Rect[]; drinks: Rect[]; corral: Rect | null; freezer: Rect | null; promos: { x: number; z: number }[];
    // island stands of snacks and coffee, ice cream chests, and upright drink fridges by the east wall
    stands: { x: number; z: number; kind: 'chips' | 'coffee' | 'crackers' | 'ice' }[];
    fridges: { x: number; z: number; kind: number }[];
  };
  // where a product (first slot) can be looked at from
  spotOf: Map<number, { x: number; z: number; face: Face; u: number }>;
}

// Shelf fillers: the catalog has only a few goods per department, so after each real product
// has its bays, the rest of the shelf is stocked with other goods of the same kind (scenery,
// not for sale), each in its own bay, so no shelf is a wall of one pack.
const FILL: { words: string[]; items: [string, string][] }[] = [
  { words: ['sweet', 'shirin', 'слад', 'ширин'], items: [['Шоколади ширин', '90 г'], ['Конфетҳо', '250 г'], ['Вафли', '200 г'], ['Печене', '300 г'], ['Мармелад', '150 г'], ['Ҳалво', '400 г'], ['Зефир', '250 г'], ['Шоколади талх', '100 г'], ['Печенеи овёсӣ', '350 г'], ['Ирис', '200 г']] },
  { words: ['grocer', 'bakaleya', 'бакал'], items: [['Биринҷ', '1 kg'], ['Макарон', '500 г'], ['Орд', '2 kg'], ['Шакар', '1 kg'], ['Нахӯд', '900 г'], ['Гречка', '800 г'], ['Равғани офтобпараст', '1 л'], ['Намак', '1 kg'], ['Ҷави ярма', '500 г'], ['Ширчой', '400 г'], ['Ловия', '900 г'], ['Вермишел', '400 г']] },
  { words: ['house', "ro'zg'or", 'бытов'], items: [['Гели ҷомашӯӣ', '3 л'], ['Спрейи шиша', '0.5 л'], ['Шампун', '0.4 л'], ['Хокаи ҷомашӯӣ', '3 kg'], ['Зарфшӯй', '1 л'], ['Тозакунандаи ҳаммом', '0.75 л'], ['Сафедкунанда', '2 л'], ['Собуни моеъ', '0.5 л'], ['Коғази ҳоҷатхона', '800 г'], ['Кондитсионери либос', '2 л'], ['Тозакунандаи ошхона', '0.5 л'], ['Бальзам', '0.4 л'], ['Хамираи дандон', '100 г'], ['Тозакунандаи фарш', '2 л']] },
  { words: ['drink', 'ichimlik', 'напит'], items: [['Шарбати себ', '1 л'], ['Шарбати анор', '1 л'], ['Оби маъданӣ', '1.5 л'], ['Лимонад', '1 л'], ['Чойи сард', '0.5 л'], ['Компот', '1 л'], ['Оби газдор', '0.5 л'], ['Шарбати шафтолу', '1 л']] },
  { words: ['dairy', 'sut', 'молоч'], items: [['Шир', '1 л'], ['Кефир', '1 л'], ['Қатиқ', '0.5 л'], ['Панир', '200 г'], ['Қаймоқ', '400 г'], ['Чакка', '500 г'], ['Равғани маска', '180 г'], ['Йогурт', '120 г'], ['Творог', '250 г']] },
  { words: ['bread', 'non', 'хлеб'], items: [['Нони тандирӣ', '400 г'], ['Кулча', '300 г'], ['Батон', '400 г'], ['Нони ҷавдор', '500 г'], ['Булочка', '200 г'], ['Фатир', '500 г']] },
  { words: ['meat', "go'sht", 'мяс'], items: [['Гӯшти гов', '1 kg'], ['Гӯшти гӯсфанд', '1 kg'], ['Мурғ', '1 kg'], ['Ҳасиб', '500 г'], ['Қийма', '1 kg'], ['Сосиска', '400 г']] },
];
const BRANDS = ['Помир', 'Ҳисор', 'Варзоб', 'Зарафшон', 'Сомон', 'Нур', 'Бахт', 'Ширин', 'Себистон', 'Ромит', 'Искандаркӯл', 'Фирдавс'];
function filler(cat: Category, template: Product, v: number): Product {
  v %= 24; // 24 kinds per department at most: each is one draw call and one label
  const s = `${cat.slug} ${cat.nameEn} ${cat.nameUz} ${cat.nameRu}`.toLowerCase();
  const set = FILL.find((f) => f.words.some((w) => s.includes(w)));
  const [name, size] = set ? set.items[v % set.items.length] : [template.name, template.size];
  const brand = BRANDS[(v * 7 + cat.id * 3) % BRANDS.length];
  return { ...template, id: -(cat.id * 10000 + v + 1), sku: `fill-${cat.id}-${v}`, name, brand, size, oldPrice: null };
}

const CAKES = ['cake', 'tort', 'торт', 'dessert', 'десерт'];
const CHILLED = ['bread', 'хлеб', 'dairy', 'meat', 'sut', 'goʻsht', "go'sht", 'мяс', 'молоч', 'frozen', 'muzlat', 'замор', 'fish', 'baliq', 'ice', 'drink', 'ichimlik', 'напит', 'нӯшок'];
// cold drinks and frozen food stand behind glass doors
export const DOORED = ['drink', 'ichimlik', 'напит', 'нӯшок', 'frozen', 'muzlat', 'замор', 'ice'];
export const isDoored = (c: Category) => {
  const s = `${c.slug} ${c.nameEn} ${c.nameUz} ${c.nameRu}`.toLowerCase();
  return DOORED.some((w) => s.includes(w));
};
const FRESH = ['fruit', 'veg', 'meva', 'sabzavot', 'фрукт', 'овощ'];
const any = (c: Category, words: string[]) => {
  const s = `${c.slug} ${c.nameEn} ${c.nameUz} ${c.nameRu}`.toLowerCase();
  return words.some((w) => s.includes(w));
};

const SHELF_LEVELS = [0.14, 0.5, 0.86, 1.22, 1.58, 1.94];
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
  const A = Math.max(13, Math.ceil(need.reduce((a, b) => a + b, 0) / 2));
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
  const tillsN = 2;
  // the door just east of the last till
  const doorX0 = 2.2 + (tillsN - 1) * 2.6 + 1.9;
  const doorX1 = doorX0 + 3.6;
  const minFront = doorX1 + 24;
  const aislesMin = 1.2 * A + 2.0 * A;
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
        height: 2.42, levels: SHELF_LEVELS, bay: BAY, aisle: k + 1,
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
  // the chillers run behind the aisle block; behind the fresh zone stands the meat counter
  const backFaces = Math.floor(((fresh.length ? AX : W) - 1) / chillLen);
  let spareB = backFaces - chillNeed.reduce((a, b) => a + b, 0);
  for (let k = 0; spareB > 0 && chilled.length; k++, spareB--) chillNeed[k % chilled.length]++;
  const backCats: Category[] = [];
  chilled.forEach((c, i) => {
    for (let k = 0; k < chillNeed[i]; k++) backCats.push(c);
  });
  const backStart = ((fresh.length ? AX : W) - backCats.length * chillLen) / 2;
  const deli = fresh.length ? { x0: AX + 0.5, x1: W - 0.5, z: -D } : null;
  if (deli) {
    solids.push({ x0: deli.x0 - 0.1, z0: -D, x1: deli.x1 + 0.1, z1: -D + 2.75 });
  }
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
    const tLen = 2.4;
    const tW = 1.3;
    // the whole fresh zone is set with tables; those past the catalog's own goods are dressed
    // with other fruit and vegetables
    const rows = Math.max(Math.ceil(tables / cols), Math.floor((AISLE_LEN + 1.5) / (tLen + 1.5)));
    const gapZ = Math.min(1.6, (AISLE_LEN - rows * tLen) / Math.max(1, rows - 1));
    const x0 = AX + 0.9;
    const colX = [0, 1, 2].map((c) => x0 + tW / 2 + 0.5 + c * (tW + 2.4));
    produce = { x0: AX, z0: Z2 - 1, x1: W, z1: Z1 + 1 };
    let t = 0;
    for (let r = 0; r < rows; r++) {
      for (let cI = 0; cI < cols; cI++, t++) {
        const decor = false; // every table carries the catalog's own fruit and vegetables, so all can be taken
        const cx = colX[cI];
        const cz = Z1 - 0.4 - tLen / 2 - r * (tLen + Math.max(1.4, gapZ));
        const cat = fresh[Math.min(fresh.length - 1, Math.floor((t / tables) * fresh.length))];
        for (const side of [-1, 1]) {
          faces.push({
            id: fid++, kind: 'produce', cat, x: cx + (side * tW) / 2, z: cz, rot: (side * Math.PI) / 2,
            length: tLen, depth: tW / 2, height: 0.95, levels: [0.72], bay: tLen / 2, aisle: 0, decor,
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
    const cx = doorX1 + 6.2 + len / 2;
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
    if (f.decor || f.kind === 'rack') continue;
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
    // each product gets a block of neighbouring cells (two bays at most on shelves); on shelves
    // the rest is stocked with fillers, one bay each; produce and cakes repeat their goods
    const repeat = fs[0].kind === 'produce' || fs[0].kind === 'counter';
    const lv = fs[0].levels.length;
    const block = repeat ? Math.max(1, Math.floor(cells.length / list.length)) : Math.max(1, Math.min(Math.floor(cells.length / list.length), 2 * lv));
    const cat = fs[0].cat;
    cells.forEach((c, i) => {
      const k = Math.floor(i / block);
      let p: Product;
      if (k < list.length) p = list[k];
      else if (repeat) p = list[i % list.length];
      else {
        // fillers: every board of every bay holds two different goods side by side
        const n = i - block * list.length;
        for (const h of [0, 1]) {
          const v = n * 2 + h + Math.floor(n / lv);
          // a department with a full catalog stocks the rest with its own goods (all for sale);
          // a thin one gets scenery fillers
          const fp = list.length >= 8 ? list[v % list.length] : filler(cat, list[v % list.length], v);
          slots.push({ face: c.f, p: fp, u: c.u - c.w / 4 + (h * c.w) / 2, level: c.level, w: c.w / 2 });
        }
        return;
      }
      slots.push({ face: c.f, p, u: c.u, level: c.level, w: c.w });
      if (p.id > 0 && !spotOf.has(p.id)) {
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
    // the counter and the sweets rack at its head
    solids.push({ x0: t.x - 0.35, z0: t.z1 - 0.5, x1: t.x + 0.35, z1: t.z0 });
    // the cashier standing west of the counter
    solids.push({ x0: t.x - 1.0, z0: t.z0 - 0.88, x1: t.x - 0.5, z1: t.z0 - 0.36 });
  }
  // chocolate bars on the racks at the head of each till, facing the queue (all for sale)
  const sweetCat = cats.find((c) => any(c, ['sweet', 'shirin', 'слад', 'ширин']));
  const bars = sweetCat ? byCat.get(sweetCat.id)!.filter((p) => p.sku.startsWith('bar-')) : [];
  if (sweetCat && bars.length) {
    const rackLevels = [0, 1, 2, 3, 4].map((k) => 0.192 + k * 0.26);
    tills.forEach((t, ti) => {
      const f: Face = {
        id: fid++, kind: 'rack', cat: sweetCat, x: t.x + 0.12, z: t.z1 - 0.27, rot: Math.PI / 2, length: 0.39, depth: 0.2,
        height: 1.44, levels: rackLevels, bay: 0.39, aisle: 0,
      };
      faces.push(f);
      rackLevels.forEach((_, l) => {
        for (const h of [0, 1]) slots.push({ face: f, p: bars[(l * 2 + h + ti * 3) % bars.length], u: -0.0975 + h * 0.195, level: l, w: 0.19 });
      });
    });
  }
  // the meat counter's well and the crates under its front are stocked with catalog goods
  if (deli) {
    const meatCat = cats.find((c) => any(c, ['meat', "go'sht", 'мяс']));
    const crateCat = cats.find((c) => any(c, ['grocer', 'bakaleya', 'бакал'])) ?? sweetCat;
    const fz = -D + 2.3;
    const L = deli.x1 - deli.x0;
    const cx = (deli.x0 + deli.x1) / 2;
    const stock = (cat: Category | undefined, f: Omit<Face, 'id' | 'kind' | 'cat' | 'rot' | 'aisle'>, skip = 0) => {
      if (!cat) return;
      const list = byCat.get(cat.id)!;
      const face: Face = { ...f, id: fid++, kind: 'rack', cat, rot: 0, aisle: 0 };
      faces.push(face);
      const n = Math.max(1, Math.round(face.length / face.bay));
      const w = face.length / n;
      for (let i = 0; i < n; i++) slots.push({ face, p: list[(i * 3 + skip) % list.length], u: -face.length / 2 + w * (i + 0.5), level: 0, w });
    };
    stock(meatCat, { x: cx, z: fz - 0.06, length: L - 0.3, depth: 0.78, height: 1.3, levels: [0.925], bay: 0.42 });
    stock(crateCat, { x: cx, z: fz + 0.42, length: L - 0.4, depth: 0.4, height: 0.5, levels: [0.165], bay: 0.55 }, 1);
  }
  const tillZone: Rect = { x0: 0.6, z0: -5.4, x1: 2.2 + tillsN * 2.6, z1: -0.6 };
  const door = { x0: doorX0, x1: doorX1 };
  const start = { x: (door.x0 + door.x1) / 2, z: -1.6, yaw: 0 };
  // the tree stands in the open floor east of the cake counter
  const treeX = (counter ? counter.x + counter.len / 2 : door.x1 + 6) + 3.5;
  const tree = treeX < W - 8 ? { x: treeX, z: -4.2 } : null;
  if (tree) solids.push({ x0: tree.x - 1.35, z0: tree.z - 1.35, x1: tree.x + 1.35, z1: tree.z + 1.35 });
  // small trees at the ends of every other double shelf, and either side of the door
  const minis: Layout['minis'] = [];
  for (let k = 0; k + 1 < aisles.length; k += 2) minis.push({ x: (aisles[k].x + aisles[k + 1].x) / 2, z: Z1 + 0.55, s: 0.5 });
  minis.push({ x: W - 0.75, z: -0.85, s: 0.55 });
  minis.push({ x: door.x1 + 0.35, z: -0.75, s: 0.4 });
  for (const m of minis) {
    const r = 1.15 * m.s;
    solids.push({ x0: m.x - r, z0: m.z - r, x1: m.x + r, z1: m.z + r });
  }

  // ---- the front hall ----
  const hall: Layout['hall'] = { water: [], drinks: [], corral: null, freezer: null, promos: [], stands: [], fridges: [] };
  {
    // 5 L water on a pallet past the trolley bay, before the cake counter
    const x0 = door.x1 + 3.1;
    hall.water.push({ x0, z0: -4.8, x1: x0 + 1.2, z1: -3.6 });
    // drinks in shrink-wrap, east of the New Year tree
    if (tree) {
      for (let k = 0; k < 2; k++) {
        const px = tree.x + 2.9 + k * 1.5;
        if (px + 1.2 < W - 3) hall.drinks.push({ x0: px, z0: -5.0, x1: px + 1.2, z1: -4.0 });
      }
    }
    // the trolley bay, just inside the door on its east side
    const kx = door.x1 + 1.6;
    hall.corral = { x0: kx - 0.42, z0: -3.3, x1: kx + 0.42, z1: -0.5 };
    // hanging "super price" boards over the front hall
    const end = W - 3;
    for (let x = (counter ? counter.x + counter.len / 2 + 2 : door.x1 + 6); x < end; x += 7) hall.promos.push({ x, z: -6.4 });
    // an ice cream chest freezer by the door, behind the trolley bay
    hall.freezer = { x0: door.x1 + 0.8, z0: -5.7, x1: door.x1 + 2.6, z1: -4.85 };
    // island stands along the hall, east of the tree and the drinks pallets
    const kinds = ['chips', 'ice', 'coffee', 'crackers', 'ice', 'chips', 'coffee', 'crackers'] as const;
    const sx0 = Math.max(tree ? tree.x + 6.2 : 0, ...hall.drinks.map((r) => r.x1 + 1.6), counter ? counter.x + counter.len / 2 + 2 : door.x1 + 6);
    for (let x = sx0, k = 0; x + 1.3 < W - 2.4; x += 3.3, k++) hall.stands.push({ x, z: -5.0, kind: kinds[k % kinds.length] });
    for (const st of hall.stands) solids.push({ x0: st.x - 1.25, z0: st.z - 0.5, x1: st.x + 1.25, z1: st.z + 0.5 });
    // three upright drink fridges against the east wall, between the window and the aisles
    for (let k = 0; k < 3; k++) hall.fridges.push({ x: W - 0.42, z: -2.4 - k * 0.9, kind: k });
    solids.push({ x0: W - 0.85, z0: -2.4 - 2 * 0.9 - 0.45, x1: W, z1: -2.4 + 0.45 });
    for (const r of [...hall.water, ...hall.drinks, ...(hall.corral ? [hall.corral] : []), hall.freezer]) solids.push(r);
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
    door, start, walls, solids: [...walls, ...solids], aisles, produce, tree, minis, counter, deli, hall, spotOf,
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
