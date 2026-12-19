// ignore_for_file: non_constant_identifier_names
// Plans the floor from the catalog (web: src/world/layout.ts). Metres; x runs west→east (0…W),
// z runs from the front wall (0) to the back wall (−D). The entrance is in the south-east corner,
// the tills in the south-west.
import 'dart:math' as math;

import '../models.dart';

enum FaceKind { shelf, chiller, produce }

class Face {
  final int id;
  final FaceKind kind;
  final Category cat;
  final double x; // centre of the front edge, on the floor
  final double z;
  final double rot; // the face looks along (sin rot, cos rot)
  final double length;
  final double depth;
  final double height;
  final List<double> levels; // board heights the goods stand on
  final double bay; // bay width
  final int aisle; // aisle number for signs, 0 when none
  final bool outer; // its back is seen from the shop floor

  const Face({
    required this.id,
    required this.kind,
    required this.cat,
    required this.x,
    required this.z,
    required this.rot,
    required this.length,
    required this.depth,
    required this.height,
    required this.levels,
    required this.bay,
    required this.aisle,
    this.outer = false,
  });
}

class Slot {
  final Face face;
  final Product p;
  final double u; // centre of the slot along the face, from its middle
  final int level;
  final double w; // slot width
  const Slot({required this.face, required this.p, required this.u, required this.level, required this.w});
}

class Rect {
  final double x0, z0, x1, z1;
  const Rect(this.x0, this.z0, this.x1, this.z1);
}

class Pt {
  final double x, z;
  const Pt(this.x, this.z);
}

class Dept {
  final Category cat;
  final int color;
  final int num;
  final List<Face> faces;
  final Pt spot;
  const Dept({required this.cat, required this.color, required this.num, required this.faces, required this.spot});
}

class Till {
  final double x; // lane centre line of the counter
  final double z0, z1;
  final int num;
  const Till(this.x, this.z0, this.z1, this.num);
}

class Aisle {
  final double x, z0, z1;
  final int num;
  final List<Face> faces;
  const Aisle(this.x, this.z0, this.z1, this.num, this.faces);
}

class Spot {
  final double x, z;
  final Face face;
  final double u;
  const Spot(this.x, this.z, this.face, this.u);
}

class Layout {
  final double W, D, H;
  final List<Face> faces;
  final List<Slot> slots;
  final List<Dept> depts;
  final List<Till> tills;
  final Rect tillZone;
  final Pt tillSpot;
  final ({double x0, double x1}) door;
  final ({double x, double z, double yaw}) start;
  final List<Rect> walls;
  final List<Rect> solids; // what you cannot walk through
  final List<Aisle> aisles;
  final Rect? produce;
  final Pt? tree; // the New Year tree
  final List<({double x, double z, double s})> minis; // small decorated trees round the shop
  final Map<int, Spot> spotOf; // where a product (first slot) can be looked at from

  const Layout({
    required this.W,
    required this.D,
    required this.H,
    required this.faces,
    required this.slots,
    required this.depts,
    required this.tills,
    required this.tillZone,
    required this.tillSpot,
    required this.door,
    required this.start,
    required this.walls,
    required this.solids,
    required this.aisles,
    required this.produce,
    required this.tree,
    required this.minis,
    required this.spotOf,
  });
}

const _chilled = ['bread', 'хлеб', 'cake', 'tort', 'торт', 'dessert', 'dairy', 'meat', 'sut', 'goʻsht', "go'sht", 'мяс', 'молоч', 'frozen', 'muzlat', 'замор', 'fish', 'baliq', 'ice'];
const _fresh = ['fruit', 'veg', 'meva', 'sabzavot', 'фрукт', 'овощ'];
bool _any(Category c, List<String> words) {
  final s = '${c.slug} ${c.nameEn} ${c.nameUz} ${c.nameRu}'.toLowerCase();
  return words.any(s.contains);
}

const shelfLevels = [0.14, 0.53, 0.92, 1.31, 1.7];
const chillLevels = [0.3, 0.78, 1.26];
const aisleLen = 19.0;
const bayW = 1.25;

Layout planStore(List<Category> categories, List<Product> products, Map<int, int> colorOf) {
  final byCat = <int, List<Product>>{};
  for (final p in products) {
    byCat.putIfAbsent(p.categoryId, () => []).add(p);
  }
  final cats = categories.where((c) => (byCat[c.id]?.length ?? 0) > 0).toList();
  final fresh = cats.where((c) => _any(c, _fresh)).toList();
  final chilled = cats.where((c) => !fresh.contains(c) && _any(c, _chilled)).toList();
  final dry = cats.where((c) => !fresh.contains(c) && !chilled.contains(c)).toList();

  // ---- aisles: how many faces each dry category gets ----
  final perFace = (aisleLen / bayW) * shelfLevels.length;
  final need = dry.map((c) => math.max(1, (byCat[c.id]!.length / perFace).ceil())).toList();
  final needSum = need.fold<int>(0, (a, b) => a + b);
  final A = math.max(8, (needSum / 2).ceil());
  final faceCount = A * 2;
  // hand out spare faces to the biggest categories
  var spare = faceCount - needSum;
  final order = List.generate(dry.length, (i) => i)..sort((a, b) => byCat[dry[b].id]!.length - byCat[dry[a].id]!.length);
  for (var k = 0; spare > 0 && order.isNotEmpty; k++, spare--) {
    need[order[k % order.length]]++;
  }
  final faceCats = <Category?>[];
  for (var i = 0; i < dry.length; i++) {
    for (var k = 0; k < need[i]; k++) {
      faceCats.add(dry[i]);
    }
  }
  while (faceCats.length < faceCount) {
    faceCats.add(null);
  }

  // ---- widths ----
  final freshW = fresh.isNotEmpty ? 10.0 : 0.0;
  const tillsN = 6;
  const minFront = 2 + tillsN * 2.6 + 3 + 5; // tills + gap + door
  final aislesMin = 1.2 * A + 2.9 * A;
  final W = [aislesMin + freshW, minFront, 44.0].reduce(math.max);
  final AX = W - freshW; // aisle block x ∈ [0, AX]
  final aisleW = (AX - 1.2 - 1.2 * (A - 1)) / A;

  const z1 = -8.0; // aisles start
  const z2 = z1 - aisleLen; // aisles end
  const backDepth = 0.9;
  const D = -z2 + 2.6 + backDepth;
  const H = 4.4;

  final faces = <Face>[];
  final aisles = <Aisle>[];
  final solids = <Rect>[];
  var fid = 0;
  const zMid = (z1 + z2) / 2;

  // Faces of the aisle block. Face 2k looks east, 2k+1 looks west; aisle k lies between them.
  var x = 0.0;
  for (var k = 0; k < A; k++) {
    final westFaceX = x + 0.6; // front edge of the east-looking face
    final eastFaceX = westFaceX + aisleW; // front edge of the west-looking face
    final pair = <Face>[];
    for (final (fx, rot, cat) in [
      (westFaceX, math.pi / 2, faceCats[2 * k]),
      (eastFaceX, -math.pi / 2, faceCats[2 * k + 1]),
    ]) {
      if (cat == null) continue;
      final f = Face(
        id: fid++, kind: FaceKind.shelf, cat: cat, x: fx, z: zMid, rot: rot, length: aisleLen, depth: 0.6,
        height: 2.25, levels: shelfLevels, bay: bayW, aisle: k + 1,
        outer: rot < 0 && k == A - 1,
      );
      faces.add(f);
      pair.add(f);
    }
    // the shelf bodies (even an empty face gets a body so the aisle looks right)
    solids.add(Rect(westFaceX - 0.6, z2, westFaceX, z1));
    solids.add(Rect(eastFaceX, z2, eastFaceX + 0.6, z1));
    aisles.add(Aisle(westFaceX + aisleW / 2, z1, z2, k + 1, pair));
    x = eastFaceX + 0.6;
  }

  // ---- back wall: chillers ----
  const backZ = -D + backDepth;
  const chillLen = 5.0;
  final backFaces = ((W - 1) / chillLen).floor();
  final chillNeed = chilled
      .map((c) => math.max(1, (byCat[c.id]!.length / ((chillLen ~/ bayW) * chillLevels.length)).ceil()))
      .toList();
  var spareB = backFaces - chillNeed.fold<int>(0, (a, b) => a + b);
  for (var k = 0; spareB > 0 && chilled.isNotEmpty; k++, spareB--) {
    chillNeed[k % chilled.length]++;
  }
  final backCats = <Category>[];
  for (var i = 0; i < chilled.length; i++) {
    for (var k = 0; k < chillNeed[i]; k++) {
      backCats.add(chilled[i]);
    }
  }
  final backStart = (W - backCats.length * chillLen) / 2;
  for (var i = 0; i < backCats.length; i++) {
    faces.add(Face(
      id: fid++, kind: FaceKind.chiller, cat: backCats[i], x: backStart + chillLen * (i + 0.5), z: backZ, rot: 0,
      length: chillLen, depth: backDepth, height: 2.05, levels: chillLevels, bay: bayW, aisle: 0,
    ));
  }
  if (backCats.isNotEmpty) solids.add(Rect(backStart, -D, backStart + backCats.length * chillLen, backZ));

  // ---- produce islands ----
  Rect? produce;
  if (fresh.isNotEmpty) {
    final freshProducts = fresh.expand((c) => byCat[c.id]!).toList();
    final crates = math.max(8, (freshProducts.length / 2).ceil() * 2);
    final tables = (crates / 4).ceil();
    const cols = 2;
    final rows = (tables / cols).ceil();
    const tLen = 2.4;
    const tW = 1.3;
    final gapZ = math.min(1.6, (aisleLen - rows * tLen) / math.max(1, rows - 1));
    final x0 = AX + 0.9;
    final colX = [x0 + tW / 2 + 0.5, x0 + tW * 1.5 + 2.4];
    produce = Rect(AX, z2 - 1, W, z1 + 1);
    var t = 0;
    for (var r = 0; r < rows; r++) {
      for (var cI = 0; cI < cols && t < tables; cI++, t++) {
        final cx = colX[cI];
        final cz = z1 - 0.4 - tLen / 2 - r * (tLen + math.max(1.4, gapZ));
        final cat = fresh[math.min(fresh.length - 1, ((t / tables) * fresh.length).floor())];
        for (final side in [-1, 1]) {
          faces.add(Face(
            id: fid++, kind: FaceKind.produce, cat: cat, x: cx + (side * tW) / 2, z: cz, rot: (side * math.pi) / 2,
            length: tLen, depth: tW / 2, height: 0.95, levels: const [0.72], bay: tLen / 2, aisle: 0,
          ));
        }
        solids.add(Rect(cx - tW / 2, cz - tLen / 2, cx + tW / 2, cz + tLen / 2));
      }
    }
  }

  // ---- slots and product spots ----
  final slots = <Slot>[];
  final spotOf = <int, Spot>{};
  final byCatFaces = <int, List<Face>>{};
  for (final f in faces) {
    byCatFaces.putIfAbsent(f.cat.id, () => []).add(f);
  }
  for (final entry in byCatFaces.entries) {
    final list = byCat[entry.key]!;
    final cells = <({Face f, double u, int level, double w})>[];
    for (final f in entry.value) {
      final bays = math.max(1, (f.length / f.bay).round());
      final w = f.length / bays;
      for (var b = 0; b < bays; b++) {
        for (var l = 0; l < f.levels.length; l++) {
          // left to right as the shopper faces the shelf; boards top to bottom
          cells.add((f: f, u: -f.length / 2 + w * (b + 0.5), level: f.levels.length - 1 - l, w: w));
        }
      }
    }
    // each product gets a block of neighbouring cells; leftovers repeat from the start
    final block = math.max(1, cells.length ~/ list.length);
    for (var i = 0; i < cells.length; i++) {
      final c = cells[i];
      final k = i ~/ block;
      final p = list[k < list.length ? k : i % list.length];
      slots.add(Slot(face: c.f, p: p, u: c.u, level: c.level, w: c.w));
      if (!spotOf.containsKey(p.id)) {
        final s = frontPoint(c.f, c.u, c.f.kind == FaceKind.produce ? 0.8 : 1.0);
        spotOf[p.id] = Spot(s.x, s.z, c.f, c.u);
      }
    }
  }

  // ---- departments ----
  final depts = <Dept>[];
  for (var i = 0; i < cats.length; i++) {
    final cat = cats[i];
    final fs = byCatFaces[cat.id] ?? <Face>[];
    final spot = fs.isNotEmpty ? frontPoint(fs[0], 0, fs[0].kind == FaceKind.produce ? 0.8 : 1.1) : Pt(W / 2, -D / 2);
    depts.add(Dept(cat: cat, color: colorOf[cat.id] ?? 0x888888, num: i + 1, faces: fs, spot: spot));
  }

  // ---- tills (south-west), door (south-east) ----
  final tills = [for (var i = 0; i < tillsN; i++) Till(2.2 + i * 2.6, -2.0, -4.4, i + 1)];
  for (final t in tills) {
    solids.add(Rect(t.x - 0.35, t.z1, t.x + 0.35, t.z0));
    // the cashier standing west of the counter
    solids.add(Rect(t.x - 1.0, t.z0 - 0.88, t.x - 0.5, t.z0 - 0.36));
  }
  const tillZone = Rect(0.6, -5.4, 2.2 + tillsN * 2.6, -0.6);
  final door = (x0: W - 5, x1: W - 1.4);
  final start = (x: (door.x0 + door.x1) / 2, z: -1.6, yaw: 0.0);
  // the tree stands in the open floor between the last till and the door
  final lastTill = tills.last.x;
  final tree = door.x0 - lastTill > 6 ? Pt((lastTill + 1.5 + door.x0 - 1.2) / 2, -4.2) : null;
  if (tree != null) solids.add(Rect(tree.x - 1.35, tree.z - 1.35, tree.x + 1.35, tree.z + 1.35));
  // small trees at the ends of every other double shelf, and either side of the door
  final minis = <({double x, double z, double s})>[];
  for (var k = 0; k + 1 < aisles.length; k += 2) {
    minis.add((x: (aisles[k].x + aisles[k + 1].x) / 2, z: z1 + 0.55, s: 0.5));
  }
  minis.add((x: W - 0.75, z: -0.85, s: 0.55));
  minis.add((x: door.x0 - 0.2, z: -0.75, s: 0.45));
  for (final m in minis) {
    final r = 1.15 * m.s;
    solids.add(Rect(m.x - r, m.z - r, m.x + r, m.z + r));
  }

  // walls (thin boxes around the room)
  final walls = [
    Rect(-0.3, -D, 0, 0),
    Rect(W, -D, W + 0.3, 0),
    Rect(-0.3, -D - 0.3, W + 0.3, -D),
    Rect(-0.3, 0, W + 0.3, 0.3),
  ];

  return Layout(
    W: W, D: D, H: H, faces: faces, slots: slots, depts: depts, tills: tills, tillZone: tillZone,
    tillSpot: Pt(tills.last.x + 1.3, -5.6),
    door: door, start: start, walls: walls, solids: [...walls, ...solids], aisles: aisles, produce: produce, tree: tree, minis: minis, spotOf: spotOf,
  );
}

/// A point `dist` metres in front of a face, at position u along it.
Pt frontPoint(Face f, double u, double dist) {
  final nx = math.sin(f.rot);
  final nz = math.cos(f.rot);
  // tangent: local +x after rotation by rot around y
  final tx = math.cos(f.rot);
  final tz = -math.sin(f.rot);
  return Pt(f.x + tx * u + nx * dist, f.z + tz * u + nz * dist);
}
