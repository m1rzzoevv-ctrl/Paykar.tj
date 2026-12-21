// People built from shaped geometry: a coat on a lathe profile, tapered limbs, a face with
// nose, ears, brows and lips, hair and beards (web: src/world/people.ts).
// Every moving part is one mesh with vertex colours, so a person costs 8 draw calls.
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:three_js/three_js.dart' as three;

import 'util.dart';

enum Hair { short, long, bun }

enum Coat { short, long, shirt }

class Look {
  final bool female;
  final int skin, hair, coat, legs, shoes;
  final Hair hairStyle;
  final Coat cut;
  final int? inner; // a top seen under an open jacket
  final int? apron;
  final bool beard, badge;
  final double height; // 1 = 1.74 m
  const Look({
    this.female = false,
    required this.skin,
    required this.hair,
    this.hairStyle = Hair.short,
    required this.coat,
    this.cut = Coat.shirt,
    required this.legs,
    required this.shoes,
    this.inner,
    this.apron,
    this.beard = false,
    this.badge = false,
    this.height = 1,
  });
}

const shopperLooks = [
  Look(skin: 0xc99a7a, hair: 0x1a1411, coat: 0x2c4a7c, legs: 0x3d5a86, shoes: 0x3a2a20),
  Look(female: true, skin: 0xe2b494, hair: 0x2a1a12, hairStyle: Hair.long, coat: 0x9a7350, cut: Coat.long, inner: 0xefe7da, legs: 0x22252b, shoes: 0x1b1b1d, height: 0.95),
  Look(skin: 0xb98262, hair: 0x121111, coat: 0x6b7280, legs: 0x2a2c30, shoes: 0x151517, beard: true),
  Look(female: true, skin: 0xeac2a2, hair: 0x4a2e1c, hairStyle: Hair.bun, coat: 0x9a1f55, legs: 0x1f2022, shoes: 0x2b201a, height: 0.94),
  Look(skin: 0xc48c68, hair: 0x2a2018, coat: 0x2f5d4a, cut: Coat.short, inner: 0x1d1f24, legs: 0x2c3e5c, shoes: 0x4a3424),
  Look(female: true, skin: 0xd9a888, hair: 0x1a1210, hairStyle: Hair.long, coat: 0xd8d2c6, legs: 0x34455f, shoes: 0xe8e4dc, height: 0.93),
];

Look cashierLook(int i) => Look(
      female: i.isOdd,
      skin: const [0xd6a383, 0xe2b494, 0xc48c68, 0xeac2a2][i % 4],
      hair: const [0x1d1612, 0x2a1a12, 0x121111, 0x4a2e1c][i % 4],
      hairStyle: i.isOdd ? Hair.bun : Hair.short,
      coat: 0xb3121f,
      inner: 0x141416,
      apron: 0x23215a,
      badge: true,
      legs: 0x23252c,
      shoes: 0x151517,
      height: i.isOdd ? 0.95 : 1,
    );

class Human {
  final three.Group g = three.Group();
  final three.Group torso = three.Group(); // at hip height
  final three.Group head = three.Group();
  final legs = <three.Group>[]; // hip pivots, swing on x
  final arms = <({three.Group sh, three.Group elbow})>[];
}

const hipY = 0.92;

three.MeshStandardMaterial? _mat;
three.MeshStandardMaterial get _peopleMat => _mat ??= std(0xffffff, roughness: 0.75)..vertexColors = true;

/// Merges coloured pieces into one mesh.
class _Part {
  final _pos = <double>[], _nor = <double>[], _col = <double>[];

  void add(three.BufferGeometry geo, int hex, {double x = 0, double y = 0, double z = 0, double rx = 0, double ry = 0, double rz = 0, double sx = 1, double sy = 1, double sz = 1}) {
    final g = geo.index != null ? geo.toNonIndexed() : geo;
    g.applyMatrix4(three.Matrix4().compose(
      three.Vector3(x, y, z),
      three.Quaternion().setFromEuler(three.Euler(rx, ry, rz)),
      three.Vector3(sx, sy, sz),
    ));
    final p = g.getAttributeFromString('position');
    final n = g.getAttributeFromString('normal');
    final c = lin(hex);
    final count = (p.count as num).toInt();
    for (var i = 0; i < count * 3; i++) {
      _pos.add((p.array[i] as num).toDouble());
      _nor.add((n.array[i] as num).toDouble());
    }
    for (var i = 0; i < count; i++) {
      _col
        ..add(c.red)
        ..add(c.green)
        ..add(c.blue);
    }
    g.dispose();
  }

  /// A tapered limb with round ends, hanging down from y.
  void taper(double len, double r0, double r1, int hex, {double y = 0}) {
    add(three.CylinderGeometry(r0, r1, len, 10), hex, y: y - len / 2);
    add(three.SphereGeometry(r0, 10, 6), hex, y: y);
    add(three.SphereGeometry(r1, 10, 6), hex, y: y - len);
  }

  three.Mesh mesh() {
    final g = three.BufferGeometry()
      ..setAttributeFromString('position', three.Float32BufferAttribute(Float32List.fromList(_pos), 3))
      ..setAttributeFromString('normal', three.Float32BufferAttribute(Float32List.fromList(_nor), 3))
      ..setAttributeFromString('color', three.Float32BufferAttribute(Float32List.fromList(_col), 3));
    return three.Mesh(g, _peopleMat);
  }
}

/// A smooth outline through the profile points.
List<three.Vector2> _smooth(List<(double, double)> p, int steps) {
  double cr(double a, double b, double c, double d, double t) =>
      0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  final out = <three.Vector2>[];
  for (var i = 0; i < p.length - 1; i++) {
    final a = p[math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[math.min(p.length - 1, i + 2)];
    for (var k = 0; k < steps; k++) {
      final t = k / steps;
      out.add(three.Vector2(math.max(0.001, cr(a.$1, b.$1, c.$1, d.$1, t)), cr(a.$2, b.$2, c.$2, d.$2, t)));
    }
  }
  out.add(three.Vector2(p.last.$1, p.last.$2));
  return out;
}

/// One smooth head: a sphere shaped into skull, cheekbones, eye sockets, nose, lips and chin.
three.BufferGeometry _headGeometry(bool female) {
  final g = three.SphereGeometry(1, 32, 26);
  final arr = g.getAttributeFromString('position').array as Float32List;
  double sq(double v) => v * v;
  double bump(double x, double y, double cx, double cy, double sx, double sy) => math.exp(-sq((x - cx) / sx) - sq((y - cy) / sy));
  for (var i = 0; i < arr.length; i += 3) {
    final fx = arr[i], fy = arr[i + 1], fz = arr[i + 2];
    var x = fx * 0.8, y = fy * 1.1, z = fz * 0.97;
    if (z < 0 && y > -0.2) z *= 1.06;
    if (y < 0) {
      final k = math.min(1.0, -y / 1.1);
      x *= 1 - (female ? 0.32 : 0.24) * k * k; // the jaw narrows to the chin
      if (z < 0) z *= 1 - 0.35 * k;
    }
    var dz = (female ? 0.025 : 0.045) * bump(fx, fy, 0, 0.22, 0.6, 0.12);
    dz -= 0.075 * (bump(fx, fy, 0.34, 0.08, 0.17, 0.12) + bump(fx, fy, -0.34, 0.08, 0.17, 0.12));
    dz += 0.03 * (bump(fx, fy, 0.5, -0.12, 0.2, 0.15) + bump(fx, fy, -0.5, -0.12, 0.2, 0.15));
    final ny = fy - 0.02;
    if (ny < 0.12 && ny > -0.42) {
      final t = (0.12 - ny) / 0.54;
      dz += (0.06 + 0.2 * t * t) * math.exp(-sq(fx / (0.07 + 0.06 * t))) * (ny < -0.33 ? math.max(0, 1 - (-0.33 - ny) / 0.09) : 1);
    }
    dz += 0.045 * bump(fx, fy, 0, -0.5, 0.2, 0.045) + 0.05 * bump(fx, fy, 0, -0.6, 0.18, 0.05);
    dz += (female ? 0.03 : 0.05) * bump(fx, fy, 0, -0.82, 0.25, 0.1);
    z += dz * math.sqrt(math.max(0, fz));
    arr[i] = x * 0.1;
    arr[i + 1] = y * 0.1;
    arr[i + 2] = z * 0.1;
  }
  g.computeVertexNormals();
  return g;
}

Human buildHuman(Look o) {
  final h = Human();
  final shirt = o.cut == Coat.shirt;
  final f = o.female ? 0.94 : 1.0;
  const dark = 0x151517;

  // ---- legs ----
  for (final sd in [-1.0, 1.0]) {
    final p = _Part()
      ..taper(0.45, 0.088, 0.062, o.legs)
      ..taper(0.4, 0.061, 0.046, o.legs, y: -0.45)
      ..add(three.CapsuleGeometry(radius: 0.052, length: 0.13, capSegments: 4, radialSegments: 10), o.shoes, rx: math.pi / 2, sz: 0.8, y: -0.88, z: 0.045)
      ..add(three.BoxGeometry(0.105, 0.022, 0.25), 0x1a1a1c, y: -0.909, z: 0.045);
    final hip = three.Group()..position.setValues(sd * 0.092, hipY, 0);
    hip.add(p.mesh());
    h.g.add(hip);
    h.legs.add(hip);
  }

  // ---- torso: a coat on a lathe profile, flattened front to back ----
  final hem = o.cut == Coat.long ? -0.42 : shirt ? -0.02 : -0.16;
  final prof = shirt
      ? [
          (0.001, hem), (0.158 * (o.female ? 1.04 : 1), hem), (0.152 * f, 0.08), (0.15 * f, 0.18), (0.168 * f, 0.32),
          (0.182 * f, 0.44), (0.17 * f, 0.52), (0.11, 0.58), (0.058, 0.6), (0.001, 0.6),
        ]
      : [
          (0.001, hem), (0.2 + (o.cut == Coat.long ? 0.03 : 0), hem), (0.18 * (o.female ? 1.05 : 1), 0.02),
          (0.162 * f, 0.16), (0.18 * f, 0.33), (0.192 * f, 0.45), (0.18 * f, 0.52), (0.115, 0.585), (0.062, 0.6), (0.001, 0.6),
        ];
  final t = _Part()..add(three.LatheGeometry(_smooth(prof, 3), segments: 20), o.coat, sz: shirt ? 0.64 : 0.62);
  if (shirt) {
    t
      ..add(three.CylinderGeometry(0.158, 0.168, 0.16, 18), o.legs, y: -0.09, sz: 0.66)
      ..add(three.CylinderGeometry(0.162, 0.162, 0.035, 18), 0x2a1c14, y: -0.03, sz: 0.68)
      ..add(three.BoxGeometry(0.045, 0.032, 0.01), 0xb8b2a4, y: -0.03, z: 0.112);
    if (!o.female && o.apron == null) {
      for (var k = 0; k < 5; k++) {
        final by = 0.05 + k * 0.1;
        t.add(three.SphereGeometry(0.006, 6, 4), 0xd8d4ca, y: by, z: 0.1 + (by > 0.3 ? 0.012 : 0) - (by > 0.42 ? 0.006 : 0), sz: 0.5);
      }
    }
  } else {
    if (o.inner != null) {
      t.add(three.BoxGeometry(0.07, 0.48 - hem, 0.02), o.inner!, y: (0.5 + hem) / 2 + 0.04, z: 0.112);
    }
    for (final sd in [-1.0, 1.0]) {
      t.add(three.BoxGeometry(0.1, 0.008, 0.012), dark, x: sd * 0.1, y: 0.06, z: 0.118, rz: sd * 0.5);
    }
  }
  if (o.apron != null) {
    // a shop apron: the bib follows the chest, the skirt covers the thighs, a saffron trim
    three.LatheGeometry front(List<(double, double)> p, double from, double sweep) =>
        three.LatheGeometry(_smooth(p, 3), segments: 12, phiStart: from, phiLength: sweep);
    t
      ..add(front([(0.176, -0.34), (0.174, -0.1), (0.166, 0.0)], -1.15, 2.3), o.apron!, sz: 0.72)
      ..add(front([(0.164 * f, 0.0), (0.16 * f, 0.1), (0.158 * f, 0.18), (0.176 * f, 0.32), (0.186 * f, 0.4)], -0.72, 1.44), o.apron!, sz: 0.68)
      ..add(front([(0.189 * f, 0.392), (0.189 * f, 0.41)], -0.72, 1.44), 0xf6b512, sz: 0.68)
      ..add(front([(0.169, -0.012), (0.169, 0.012)], -math.pi, math.pi * 2), 0xf6b512, sz: 0.7);
  }
  if (o.badge) t.add(three.BoxGeometry(0.07, 0.03, 0.006), 0xf4f4f2, x: 0.07, y: 0.35, z: 0.122, ry: 0.3);
  t.add(three.CylinderGeometry(0.066, 0.09, shirt ? 0.045 : 0.07, 14), o.inner ?? o.coat, y: 0.612, sz: 0.85);
  h.torso.position.y = hipY;
  h.torso.add(t.mesh());
  h.g.add(h.torso);

  // ---- arms ----
  for (final sd in [-1.0, 1.0]) {
    final sh = three.Group()..position.setValues(sd * 0.205 * f, hipY + 0.47, 0);
    sh.add((_Part()..taper(0.29, shirt ? 0.05 : 0.06, shirt ? 0.042 : 0.05, o.coat)).mesh());
    final fore = _Part()
      ..taper(0.25, shirt ? 0.042 : 0.05, shirt ? 0.036 : 0.043, o.coat)
      ..add(three.SphereGeometry(1, 10, 8), o.skin, y: -0.315, sx: 0.036, sy: 0.05, sz: 0.018);
    for (var k = 0; k < 4; k++) {
      final len = const [0.07, 0.078, 0.073, 0.058][k];
      fore.add(three.CapsuleGeometry(radius: 0.0085, length: len - 0.017, capSegments: 2, radialSegments: 6), o.skin,
          x: (k - 1.5) * 0.017, y: -0.345 - len / 2, z: 0.006, rx: -0.25);
    }
    fore.add(three.CapsuleGeometry(radius: 0.0095, length: 0.04, capSegments: 2, radialSegments: 6), o.skin, x: -sd * 0.032, y: -0.325, z: 0.016, rx: -0.3, rz: -sd * 0.45);
    final elbow = three.Group()..position.y = -0.29;
    elbow.add(fore.mesh());
    sh.add(elbow);
    h.g.add(sh);
    h.arms.add((sh: sh, elbow: elbow));
  }

  // ---- head ----
  final hd = _Part()
    ..add(three.CylinderGeometry(0.048, 0.054, 0.1, 12), o.skin, y: -0.01)
    ..add(_headGeometry(o.female), o.skin, y: 0.115, z: 0.005, sx: f);
  for (final sd in [-1.0, 1.0]) {
    hd
      ..add(three.SphereGeometry(0.022, 8, 6), o.skin, x: sd * 0.079, y: 0.112, z: -0.008, sx: 0.5, sy: 1.2, sz: 0.9)
      ..add(three.SphereGeometry(0.0125, 10, 8), 0xe9e4da, x: sd * 0.028, y: 0.124, z: 0.0795)
      ..add(three.SphereGeometry(0.0066, 8, 6), 0x24160d, x: sd * 0.028, y: 0.124, z: 0.0915, sz: 0.5)
      ..add(three.CapsuleGeometry(radius: 0.0035, length: 0.026, capSegments: 2, radialSegments: 6), o.hair, x: sd * 0.03, y: 0.142, z: 0.0965, rz: math.pi / 2 + sd * 0.12);
  }
  hd
    ..add(three.CapsuleGeometry(radius: 0.0045, length: 0.022, capSegments: 2, radialSegments: 6), o.female ? 0x9c4a52 : 0x8a5a50, y: 0.0555, z: 0.0915, rz: math.pi / 2, sz: 0.6)
    ..add(three.SphereGeometry(0.104, 18, 10, 0, math.pi * 2, 0, math.pi * (o.female ? 0.56 : 0.5)), o.hair, y: 0.125, z: -0.008, rx: -0.25, sx: 0.9, sy: 1.08, sz: 1.04);
  if (o.hairStyle == Hair.long) {
    hd.add(three.CapsuleGeometry(radius: 0.085, length: 0.18, capSegments: 4, radialSegments: 12), o.hair, y: 0.04, z: -0.06, sx: 1.05, sz: 0.55);
  } else if (o.hairStyle == Hair.bun) {
    hd.add(three.SphereGeometry(0.045, 10, 8), o.hair, y: 0.2, z: -0.085);
  }
  if (o.beard) {
    hd.add(three.SphereGeometry(0.077, 16, 8, 0, math.pi * 2, math.pi * 0.45, math.pi * 0.55), o.hair, y: 0.075, z: 0.018, sx: 1.04, sy: 0.9);
  }
  h.head.position.y = hipY + 0.62;
  h.head.add(hd.mesh());
  h.g.add(h.head);
  h.g.scale.setValues(o.height, o.height, o.height);
  return h;
}
