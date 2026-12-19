// The store's dressing: grid ceiling with linear lamps and track spots, New Year stars,
// garlands and a tree, and the cashiers at the tills (web: src/world/decor.ts).
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/painting.dart' show Color, Paint, Rect;
import 'package:three_js/three_js.dart' as three;

import 'layout.dart' hide Rect;
import 'util.dart';

void _ceilingTile(ui.Canvas c) {
  // one 60 cm open-cell ceiling tile: a dark grid with a lighter void behind
  c.drawRect(const Rect.fromLTWH(0, 0, 256, 256), Paint()..color = const Color(0xFF3A3A3F));
  const n = 4;
  const s = 256 / n;
  for (var i = 0; i < n; i++) {
    for (var j = 0; j < n; j++) {
      c.drawRect(Rect.fromLTWH(i * s + 2, j * s + 2, s - 4, s - 4), Paint()..color = (i + j).isOdd ? const Color(0xFFD4D2CD) : const Color(0xFFCFCCC6));
    }
  }
  c.drawRect(const Rect.fromLTWH(0, 0, 256, 5), Paint()..color = const Color(0xFF26262A));
  c.drawRect(const Rect.fromLTWH(0, 0, 5, 256), Paint()..color = const Color(0xFF26262A));
}

class Decor {
  final three.Group group;
  final List<void Function(double t, double dt)> _updates;
  final void Function(int?) _setScanning;
  Decor(this.group, this._updates, this._setScanning);
  void update(double t, double dt) {
    for (final u in _updates) {
      u(t, dt);
    }
  }

  void setScanning(int? till) => _setScanning(till);
}

Future<Decor> buildDecor(Layout l) async {
  final rnd = lcg(1234567);
  final group = three.Group();
  final b = Batch();
  final W = l.W, D = l.D, H = l.H;
  final box = three.BoxGeometry(1, 1, 1);
  final updates = <void Function(double, double)>[];

  // ---- grid ceiling ----
  final ct = await drawTex(256, 256, _ceilingTile, repeat: true);
  ct.repeat.setValues(W / 0.6, D / 0.6);
  final ceil = three.Mesh(three.PlaneGeometry(W, D), std(0xffffff, map: ct, roughness: 0.9));
  ceil.rotation.x = math.pi / 2;
  ceil.position.setValues(W / 2, H - 0.01, -D / 2);
  group.add(ceil);

  // ---- long linear LED lamps, in rows along the aisles ----
  final led = basic(0xffffff);
  final ledHousing = std(0xe9e9ec, roughness: 0.4);
  for (var x = 2.4; x < W - 1; x += 4.1) {
    for (var z = -2.8; z > -D + 2.2; z -= 4.2) {
      b.add(box, ledHousing, at(x, H - 0.33, z, 0.14, 0.05, 3.0));
      b.add(box, led, at(x, H - 0.36, z, 0.1, 0.012, 2.95));
      for (final dz in [-1.2, 1.2]) {
        b.add(box, ledHousing, at(x, H - 0.17, z + dz, 0.008, 0.32, 0.008));
      }
    }
  }

  // ---- black track rails with spot lights ----
  final black = std(0x1d1d21, roughness: 0.45, metalness: 0.4);
  final spotGlow = basic(0xfff7e0);
  final can = three.CylinderGeometry(0.07, 0.06, 0.22, 14);
  final lens = three.CircleGeometry(radius: 0.055, segments: 14);
  for (var z = -1.5; z > -D + 1; z -= 6.5) {
    b.add(box, black, at(W / 2, H - 0.06, z, W - 1, 0.05, 0.06));
    for (var x = 1.2; x < W - 1; x += 1.6) {
      final tilt = three.Euler(0.55 * (x % 3.2 < 1.6 ? 1 : -1), 0, 0);
      final m = three.Matrix4().compose(three.Vector3(x, H - 0.2, z), three.Quaternion().setFromEuler(tilt), three.Vector3(1, 1, 1));
      b.add(can, black, m);
      final lm = m.clone().multiply(three.Matrix4().makeTranslation(0, -0.111, 0)).multiply(three.Matrix4().makeRotationX(math.pi / 2));
      b.add(lens, spotGlow, lm);
      b.add(box, black, at(x, H - 0.1, z, 0.03, 0.08, 0.03));
    }
  }

  // ---- New Year stars hanging over the floor, turning slowly ----
  final starGeo = three.ExtrudeGeometry([starShape(0.26, 0.11)],
      three.ExtrudeGeometryOptions(depth: 0.035, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2))
    ..center();
  final starMat = std(0xffffff, metalness: 0.75, roughness: 0.25, emissive: 0x5a3a00, emissiveIntensity: 0.35);
  final spots = <({double x, double y, double z, double s, double ph, double sp})>[];
  for (var x = 1.8; x < W - 1; x += 2.7) {
    for (var z = -2.0; z > -D + 1.5; z -= 2.9) {
      final y = H - 0.75 - rnd() * 0.55;
      spots.add((
        x: x + (rnd() - 0.5) * 0.8,
        y: y,
        z: z + (rnd() - 0.5) * 0.8,
        s: 0.7 + rnd() * 0.6,
        ph: rnd() * 6.28,
        sp: (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.35),
      ));
    }
  }
  final stars = three.InstancedMesh(starGeo, starMat, spots.length);
  const starCols = [0xf2c23a, 0xf2c23a, 0xd8232a, 0xe8e8ee, 0x2f8f4a];
  for (var i = 0; i < spots.length; i++) {
    final s = spots[i];
    stars.setColorAt(i, lin(starCols[i % starCols.length]));
    // a thin thread to the ceiling
    b.add(box, black, at(s.x, (H + s.y + 0.26 * s.s) / 2, s.z, 0.006, H - s.y - 0.26 * s.s, 0.006));
  }
  stars.frustumCulled = false;
  group.add(stars);
  final q = three.Quaternion();
  final e = three.Euler();
  final m4 = three.Matrix4();
  final pos = three.Vector3();
  final scl = three.Vector3();
  updates.add((t, dt) {
    for (var i = 0; i < spots.length; i++) {
      final s = spots[i];
      e.set(math.sin(t * 0.7 + s.ph) * 0.12, s.ph + t * s.sp, 0);
      q.setFromEuler(e);
      pos.setValues(s.x, s.y + math.sin(t * 1.1 + s.ph) * 0.03, s.z);
      scl.setValues(s.s, s.s, s.s);
      stars.setMatrixAt(i, m4.compose(pos, q, scl));
    }
    stars.instanceMatrix?.needsUpdate = true;
  });

  // ---- garlands with twinkling bulbs ----
  final green = std(0x1f5a2c, roughness: 0.9);
  final bulbs = <({three.Vector3 p, int c})>[];
  void garland(three.Vector3 a, three.Vector3 c, double sag) {
    final pts = <three.Vector3>[];
    final n = math.max(8, (a.distanceTo(c) * 3).round());
    for (var i = 0; i <= n; i++) {
      final k = i / n;
      final p = a.clone()..lerp(c, k);
      p.y -= math.sin(k * math.pi) * sag;
      pts.add(p);
    }
    final curve = three.CatmullRomCurve3(points: pts);
    b.add(three.TubeGeometry(curve, n * 3, 0.055, 6, false), green, three.Matrix4());
    final len = curve.getLength();
    for (var d = 0.2; d < len; d += 0.35) {
      final p = curve.getPointAt(d / len) as three.Vector3;
      p.y -= 0.06;
      bulbs.add((p: p, c: bulbs.length % 4));
    }
  }

  // swags along the side walls and over the tills
  final yG = H - 0.45;
  for (var z = -1.0; z > -D + 2; z -= 3.4) {
    garland(three.Vector3(0.12, yG, z), three.Vector3(0.12, yG, z - 3.4), 0.45);
    garland(three.Vector3(W - 0.12, yG, z), three.Vector3(W - 0.12, yG, z - 3.4), 0.45);
  }
  final tl = l.tills;
  for (var i = 0; i < tl.length - 1; i++) {
    garland(three.Vector3(tl[i].x - 0.3, 2.5, tl[i].z1 + 0.15), three.Vector3(tl[i + 1].x - 0.3, 2.5, tl[i + 1].z1 + 0.15), 0.35);
  }
  final bulbMesh = three.InstancedMesh(three.SphereGeometry(0.028, 8, 6), basic(0xffffff, toneMapped: false), bulbs.length);
  final bulbCols = [0xff3b3b, 0xffd34a, 0x4aa8ff, 0x5be37a].map(lin).toList();
  for (var i = 0; i < bulbs.length; i++) {
    bulbMesh.setMatrixAt(i, at(bulbs[i].p.x, bulbs[i].p.y, bulbs[i].p.z));
    bulbMesh.setColorAt(i, bulbCols[bulbs[i].c]);
  }
  bulbMesh.frustumCulled = false;
  group.add(bulbMesh);
  var twinkle = 0.0;
  updates.add((t, dt) {
    twinkle += dt;
    if (twinkle < 0.18) return;
    twinkle = 0;
    final phase = (t * 2.2).floor();
    for (var i = 0; i < bulbs.length; i++) {
      final on = (i + phase) % 3 != 0;
      bulbMesh.setColorAt(i, on ? bulbCols[bulbs[i].c] : (bulbCols[bulbs[i].c].clone()..scale(0.25)));
    }
    bulbMesh.instanceColor?.needsUpdate = true;
  });

  // ---- New Year trees: a big one by the tills, small ones round the shop ----
  final needles = std(0x1d5b33, roughness: 0.85);
  final needles2 = std(0x24703e, roughness: 0.85);
  final frost = std(0xf4f7fb, roughness: 0.9);
  final trunkM = std(0x5a3a22);
  final potM = std(0xb81f2a, roughness: 0.5);
  final baubleGeo = three.SphereGeometry(0.07, 14, 10);
  final bMats = [0xd8232a, 0xf2c23a, 0xe8e8ee, 0x2f6fd0, 0xc0c4cc].map((c) => std(c, metalness: 0.7, roughness: 0.2)).toList();
  final treeStarMat = std(0xffd23f, emissive: 0xffb800, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3);
  final treeStarGeo = three.ExtrudeGeometry([starShape(0.24, 0.1)],
      three.ExtrudeGeometryOptions(depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2))
    ..center();
  final treeLights = <three.Vector3>[];
  final tops = <three.Mesh>[];
  void treeAt(double x, double z, double k, bool gifts) {
    b.add(three.CylinderGeometry(0.12, 0.14, 0.5, 10), trunkM, at(x, 0.25 * k, z, k, k, k));
    b.add(three.CylinderGeometry(0.55, 0.62, 0.3, 16), potM, at(x, 0.15 * k, z, k, k, k));
    const tiers = [
      [1.25, 1.1, 0.75],
      [1.05, 1.0, 1.35],
      [0.85, 0.9, 1.9],
      [0.62, 0.8, 2.4],
      [0.38, 0.7, 2.85],
    ];
    for (var i = 0; i < tiers.length; i++) {
      final [r, h, y] = tiers[i];
      b.add(three.ConeGeometry(r, h, 18), i.isOdd ? needles2 : needles, at(x, y * k, z, k, k, k));
      // snow-white tips on each tier
      b.add(three.ConeGeometry(r * 0.35, h * 0.25, 18), frost, at(x, (y + h * 0.38) * k, z, k, k, k));
    }
    var n0 = 0;
    for (final [r, h, y] in tiers) {
      final n = (r * 9).round();
      for (var i = 0; i < n; i++) {
        final a = (i / n) * math.pi * 2 + y;
        final yy = (y - h / 2 + 0.12) * k;
        final rr = r * 0.88 * k;
        b.add(baubleGeo, bMats[n0++ % bMats.length], at(x + math.cos(a) * rr, yy, z + math.sin(a) * rr, k, k, k));
        // a spiral of fairy lights between the baubles
        final a2 = a + math.pi / n;
        treeLights.add(three.Vector3(x + math.cos(a2) * rr * 0.9, yy + 0.18 * k, z + math.sin(a2) * rr * 0.9));
      }
    }
    final top = three.Mesh(treeStarGeo, treeStarMat);
    top.position.setValues(x, 3.42 * k, z);
    top.scale.setValues(k, k, k);
    group.add(top);
    tops.add(top);
    if (gifts) {
      const gs = [(0xd8232a, 0xf2c23a), (0x2f6fd0, 0xe8e8ee), (0x2f8f4a, 0xd8232a), (0xf2c23a, 0xd8232a), (0x7a2fb0, 0xf2c23a)];
      for (var i = 0; i < gs.length; i++) {
        final (c1, c2) = gs[i];
        final a = i * 1.3 + 0.4;
        final gx = x + math.cos(a) * 1.05 * k;
        final gz = z + math.sin(a) * 1.05 * k;
        final s2 = 0.28 + (i % 2) * 0.1;
        b.add(box, std(c1, roughness: 0.5), at(gx, s2 / 2, gz, s2, s2, s2, a));
        b.add(box, std(c2, roughness: 0.4), at(gx, s2 / 2, gz, s2 + 0.01, s2 + 0.01, 0.05, a));
        b.add(box, std(c2, roughness: 0.4), at(gx, s2 / 2, gz, 0.05, s2 + 0.01, s2 + 0.01, a));
      }
    }
  }

  if (l.tree != null) treeAt(l.tree!.x, l.tree!.z, 1.15, true);
  for (final m in l.minis) {
    treeAt(m.x, m.z, m.s, false);
  }
  final lightMesh = three.InstancedMesh(three.SphereGeometry(0.03, 8, 6), basic(0xffffff), treeLights.length);
  final lc = [0xffe9a8, 0xff5a5a, 0x7ad0ff, 0xffd23f].map(lin).toList();
  for (var i = 0; i < treeLights.length; i++) {
    final p = treeLights[i];
    lightMesh.setMatrixAt(i, three.Matrix4().makeTranslation(p.x, p.y, p.z));
    lightMesh.setColorAt(i, lc[i % lc.length]);
  }
  lightMesh.frustumCulled = false;
  group.add(lightMesh);
  updates.add((t, dt) {
    for (var i = 0; i < tops.length; i++) {
      tops[i].rotation.y = t * 0.6 + i;
    }
    final ph = (t * 3).floor();
    for (var i = 0; i < treeLights.length; i++) {
      final on = (i + ph) % 4 != 0;
      lightMesh.setColorAt(i, on ? lc[i % lc.length] : (lc[i % lc.length].clone()..scale(0.2)));
    }
    lightMesh.instanceColor?.needsUpdate = true;
  });

  // ---- cashiers ----
  final cashiers = <_Cashier>[];
  for (var i = 0; i < l.tills.length; i++) {
    final t = l.tills[i];
    final c = _Cashier(i);
    c.group.position.setValues(t.x - 0.75, 0, t.z0 - 0.62);
    c.group.rotation.y = math.pi / 2; // faces east, towards the shopper's lane
    group.add(c.group);
    cashiers.add(c);
  }
  int? scanning;
  updates.add((t, dt) {
    for (var i = 0; i < cashiers.length; i++) {
      cashiers[i].animate(t, i == scanning);
    }
  });

  b.build(group);
  return Decor(group, updates, (i) => scanning = i);
}

// ---------------------------------------------------------------- people
const skins = [0xe0ac86, 0xc98f6a, 0xedbf9a, 0xb97c58];
const hairs = [0x1b1512, 0x3a2518, 0x121111, 0x5a3a22];

class _Cashier {
  final group = three.Group();
  late final three.Mesh torso;
  late final three.Group head;
  final arms = <({three.Group sh, three.Group elbow})>[];
  final double ph;

  _Cashier(int i) : ph = i * 1.7 {
    final skin = std(skins[i % skins.length], roughness: 0.6);
    final hair = std(hairs[i % hairs.length], roughness: 0.8);
    final jacket = std(0xc8202a, roughness: 0.65);
    final trousers = std(0x23252c, roughness: 0.8);
    final white = std(0xf4f4f2);
    final female = i % 2 == 1;
    final g = group;
    // legs
    for (final sd in [-1.0, 1.0]) {
      final leg = limb(0.86, 0.075, trousers);
      leg.position.setValues(sd * 0.1, 0.9, 0);
      g.add(leg);
      final shoe = three.Mesh(three.BoxGeometry(0.11, 0.07, 0.26), std(0x141416));
      shoe.position.setValues(sd * 0.1, 0.035, 0.04);
      g.add(shoe);
    }
    // body
    torso = three.Mesh(three.CapsuleGeometry(radius: 0.19, length: 0.42, capSegments: 6, radialSegments: 14), jacket);
    torso.scale.setValues(1, 1, 0.68);
    torso.position.y = 1.2;
    g.add(torso);
    final collar = three.Mesh(three.CylinderGeometry(0.07, 0.11, 0.08, 14), white);
    collar.position.y = 1.5;
    g.add(collar);
    final badge = three.Mesh(three.BoxGeometry(0.07, 0.035, 0.01), white);
    badge.position.setValues(0.09, 1.34, 0.13);
    g.add(badge);
    // head
    head = three.Group();
    head.position.y = 1.62;
    final neck = three.Mesh(three.CylinderGeometry(0.05, 0.055, 0.1, 10), skin);
    neck.position.y = -0.05;
    final face = three.Mesh(three.SphereGeometry(0.105, 18, 14), skin);
    face.scale.setValues(0.92, 1.12, 0.98);
    face.position.y = 0.1;
    final cap = three.Mesh(three.SphereGeometry(0.11, 18, 10, 0, math.pi * 2, 0, math.pi * 0.55), hair);
    cap.scale.setValues(0.95, 1.08, 1.02);
    cap.position.setValues(0, 0.12, -0.01);
    head.add(neck);
    head.add(face);
    head.add(cap);
    if (female) {
      final tail = three.Mesh(three.CapsuleGeometry(radius: 0.045, length: 0.16, capSegments: 4, radialSegments: 8), hair);
      tail.position.setValues(0, 0.04, -0.11);
      tail.rotation.x = 0.35;
      head.add(tail);
    }
    for (final sd in [-1.0, 1.0]) {
      final eye = three.Mesh(three.SphereGeometry(0.013, 8, 6), std(0x1a1410));
      eye.position.setValues(sd * 0.036, 0.12, 0.094);
      head.add(eye);
    }
    g.add(head);
    // arms: shoulder pivots so they can move
    for (final sd in [-1.0, 1.0]) {
      final sh = three.Group();
      sh.position.setValues(sd * 0.24, 1.46, 0);
      sh.add(limb(0.3, 0.055, jacket));
      final elbow = three.Group();
      elbow.position.y = -0.29;
      final hand = three.Mesh(three.SphereGeometry(0.045, 10, 8), skin);
      hand.position.y = -0.29;
      hand.scale.setValues(0.9, 1.15, 0.7);
      elbow.add(limb(0.27, 0.048, jacket));
      elbow.add(hand);
      sh.add(elbow);
      g.add(sh);
      arms.add((sh: sh, elbow: elbow));
    }
    _rest();
  }

  // hands resting on the counter
  void _rest() {
    for (final a in arms) {
      a.sh.rotation.set(-0.35, 0, 0);
      a.elbow.rotation.set(-1.05, 0, 0);
    }
  }

  void animate(double t, bool scan) {
    // breathing and a slow look around
    torso.scale.y = 1 + math.sin(t * 1.6 + ph) * 0.01;
    head.rotation.y = math.sin(t * 0.35 + ph) * 0.35;
    if (!scan) {
      _rest();
      head.rotation.x = 0;
      return;
    }
    // scanning: the right hand sweeps goods across the scanner, the head follows
    final k = (t * 1.9) % 1;
    final sweep = math.sin(k * math.pi * 2);
    final right = arms[1];
    right.sh.rotation.set(-0.75 - math.max(0, sweep) * 0.15, 0, -0.25 + sweep * 0.35);
    right.elbow.rotation.set(-0.9, 0, 0);
    head.rotation.y = -0.3 + sweep * 0.25;
    head.rotation.x = 0.25;
  }
}
