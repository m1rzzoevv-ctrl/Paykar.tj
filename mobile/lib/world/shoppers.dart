// Other shoppers: they walk the store on A* paths, stop at shelves to pick goods into a hand
// basket, sometimes queue at a till, and give way when you are in front of them
// (web: src/world/shoppers.ts).
import 'dart:math' as math;

import 'package:three_js/three_js.dart' as three;

import 'layout.dart';
import 'path.dart';
import 'util.dart';

const _outfits = [
  (top: 0x2f6fd0, legs: 0x2a2f3a, skin: 0xe0ac86, hair: 0x2a1a12, female: false),
  (top: 0xe7c64a, legs: 0x3a3e4a, skin: 0xc98f6a, hair: 0x121111, female: true),
  (top: 0x3f8a4c, legs: 0x24262c, skin: 0xedbf9a, hair: 0x5a3a22, female: false),
  (top: 0x8a3fa0, legs: 0x2d2d33, skin: 0xb97c58, hair: 0x1b1512, female: true),
  (top: 0xe8e6e1, legs: 0x3a4a6a, skin: 0xd9a27e, hair: 0x3a2518, female: false),
  (top: 0xd8632a, legs: 0x2b2b30, skin: 0xe2b08c, hair: 0x121111, female: true),
];

class _Person {
  final g = three.Group();
  final legs = <three.Group>[];
  final arms = <({three.Group sh, three.Group elbow})>[];
  late final three.Group head;
  late final three.Mesh torso;
  final basket = three.Group();
  final goods = <three.Mesh>[];

  _Person(({int top, int legs, int skin, int hair, bool female}) o) {
    final top = std(o.top, roughness: 0.75);
    final legsM = std(o.legs, roughness: 0.8);
    final skin = std(o.skin, roughness: 0.6);
    final hair = std(o.hair, roughness: 0.85);
    final shoes = std(0x151517);
    for (final sd in [-1.0, 1.0]) {
      final hip = three.Group();
      hip.position.setValues(sd * 0.1, 0.9, 0);
      hip.add(limb(0.86, 0.075, legsM));
      final shoe = three.Mesh(three.BoxGeometry(0.11, 0.07, 0.26), shoes);
      shoe.position.setValues(0, -0.865, 0.04);
      hip.add(shoe);
      g.add(hip);
      legs.add(hip);
    }
    torso = three.Mesh(three.CapsuleGeometry(radius: 0.19, length: 0.42, capSegments: 6, radialSegments: 14), top);
    torso.scale.setValues(1, 1, 0.66);
    torso.position.y = 1.2;
    g.add(torso);
    if (o.female) {
      // a skirt-like coat hem
      final hem = three.Mesh(three.CylinderGeometry(0.2, 0.26, 0.3, 14), top);
      hem.position.y = 0.92;
      hem.scale.z = 0.75;
      g.add(hem);
    }
    head = three.Group();
    head.position.y = 1.62;
    final neck = three.Mesh(three.CylinderGeometry(0.05, 0.055, 0.1, 10), skin);
    neck.position.y = -0.05;
    final face = three.Mesh(three.SphereGeometry(0.105, 18, 14), skin);
    face.scale.setValues(0.92, 1.12, 0.98);
    face.position.y = 0.1;
    final cap = three.Mesh(three.SphereGeometry(0.11, 18, 10, 0, math.pi * 2, 0, math.pi * (o.female ? 0.62 : 0.55)), hair);
    cap.scale.setValues(0.97, 1.1, 1.04);
    cap.position.setValues(0, 0.12, -0.012);
    head.add(neck);
    head.add(face);
    head.add(cap);
    if (o.female) {
      final back = three.Mesh(three.CapsuleGeometry(radius: 0.09, length: 0.16, capSegments: 4, radialSegments: 10), hair);
      back.position.setValues(0, 0.02, -0.07);
      back.scale.z = 0.6;
      head.add(back);
    }
    for (final sd in [-1.0, 1.0]) {
      final eye = three.Mesh(three.SphereGeometry(0.013, 8, 6), std(0x1a1410));
      eye.position.setValues(sd * 0.036, 0.12, 0.094);
      head.add(eye);
    }
    g.add(head);
    for (final sd in [-1.0, 1.0]) {
      final sh = three.Group();
      sh.position.setValues(sd * 0.24, 1.46, 0);
      sh.add(limb(0.3, 0.055, top));
      final elbow = three.Group();
      elbow.position.y = -0.29;
      elbow.add(limb(0.27, 0.048, top));
      final hand = three.Mesh(three.SphereGeometry(0.045, 10, 8), skin);
      hand.position.y = -0.29;
      elbow.add(hand);
      sh.add(elbow);
      g.add(sh);
      arms.add((sh: sh, elbow: elbow));
    }
    // a red hand basket in the left hand, with a few goods in it
    final red = std(0xd8232a, roughness: 0.5);
    final bx = three.Mesh(three.BoxGeometry(0.36, 0.17, 0.24), red);
    bx.position.y = -0.1;
    final handle = three.Mesh(three.TorusGeometry(0.09, 0.012, 6, 16, math.pi), red);
    basket.add(bx);
    basket.add(handle);
    const cols = [0xf2c23a, 0x2f8f4a, 0xffffff, 0xc62a2f];
    for (var i = 0; i < cols.length; i++) {
      final m = three.Mesh(three.BoxGeometry(0.08, 0.1 + (i % 2) * 0.05, 0.06), std(cols[i]));
      m.position.setValues(-0.11 + i * 0.075, 0.0, (i % 2) * 0.05 - 0.02);
      m.visible = false;
      basket.add(m);
      goods.add(m);
    }
    basket.position.setValues(-0.3, 0.78, 0.04);
    basket.rotation.y = math.pi / 2;
    g.add(basket);
  }
}

enum _St { walk, pick, queue }

class _Shopper {
  final _Person body;
  double x, z, yaw = 0;
  List<Pt> path = [];
  _St state = _St.walk;
  double wait;
  double face = 0;
  double phase;
  final double speed;
  int picked;
  double total = 0;
  ({Pt to, _St state, double face})? next;
  _Shopper(this.body, this.x, this.z, this.wait, this.phase, this.speed, this.picked);
}

class Shoppers {
  final three.Group group = three.Group();
  final Layout l;
  late final PathGrid _grid;
  late final List<Spot> _spots;
  final _list = <_Shopper>[];
  final double Function() _rnd = lcg(98765);

  Shoppers(this.l, [int count = 6]) {
    _grid = PathGrid(l.W, l.D, l.solids);
    _spots = l.spotOf.values.toList();
    for (var i = 0; i < count && _spots.isNotEmpty; i++) {
      final body = _Person(_outfits[i % _outfits.length]);
      final sp = _spots[(_rnd() * _spots.length).floor()];
      final s = _Shopper(body, sp.x, sp.z, _rnd() * 2, _rnd() * 6, 0.95 + _rnd() * 0.35, (_rnd() * 3).floor());
      body.g.position.setValues(s.x, 0, s.z);
      group.add(body.g);
      _list.add(s);
    }
  }

  List<Pt> bodies() => [for (final s in _list) Pt(s.x, s.z)];

  ({Pt to, _St state, double face}) _target(_Shopper s) {
    // now and then go to a till and wait there; mostly visit a shelf
    if (s.picked >= 3 && _rnd() < 0.5) {
      final t = l.tills[(_rnd() * l.tills.length).floor()];
      return (to: Pt(t.x + 0.95, t.z0 - 0.4 - _rnd() * 1.2), state: _St.queue, face: -math.pi / 2);
    }
    final sp = _spots[(_rnd() * _spots.length).floor()];
    final nx = math.sin(sp.face.rot);
    final nz = math.cos(sp.face.rot);
    // a person looks along local +z; to look at the shelf, face against its normal
    return (to: Pt(sp.x - nx * 0.2, sp.z - nz * 0.2), state: _St.pick, face: math.atan2(-nx, -nz));
  }

  void _plan(_Shopper s) {
    final t = _target(s);
    final path = _grid.find(Pt(s.x, s.z), t.to);
    s.path = path.isNotEmpty ? path.sublist(1) : [];
    s.state = _St.walk;
    s.next = t;
  }

  void _pose(_Person b, double walk, double reach, double t) {
    // legs and arms swing with the walk; the right arm reaches to a shelf
    final sw = math.sin(walk) * 0.5;
    b.legs[0].rotation.x = sw;
    b.legs[1].rotation.x = -sw;
    final left = b.arms[0], right = b.arms[1];
    left.sh.rotation.set(-0.15, 0, 0.12); // holds the basket
    left.elbow.rotation.set(-0.1, 0, 0);
    if (reach > 0) {
      right.sh.rotation.set(-1.3 * reach - math.sin(t * 2) * 0.08 * reach, 0, 0.1);
      right.elbow.rotation.set(-0.4 * reach, 0, 0);
    } else {
      right.sh.rotation.set(sw * 0.8, 0, -0.06);
      right.elbow.rotation.set(-0.15, 0, 0);
    }
    b.torso.position.y = 1.2 + (math.cos(walk)).abs() * 0.02;
  }

  void update(double dt, double t, Pt you) {
    for (final s in _list) {
      final b = s.body;
      if (s.state == _St.walk) {
        if (s.path.isEmpty) {
          final nx = s.next;
          if (nx == null) {
            _plan(s);
            continue;
          }
          s.state = nx.state;
          s.face = nx.face;
          s.wait = nx.state == _St.pick ? 2.5 + _rnd() * 2.5 : 6 + _rnd() * 6;
          s.total = s.wait;
          s.next = null;
          continue;
        }
        final p = s.path.first;
        final dx = p.x - s.x;
        final dz = p.z - s.z;
        final d = math.sqrt(dx * dx + dz * dz);
        // give way to you: stop when you stand right in front
        final yx = you.x - s.x;
        final yz = you.z - s.z;
        final yd = math.sqrt(yx * yx + yz * yz);
        final blocked = yd < 1.6 && (yx * dx + yz * dz) / math.max(1e-6, yd * d) > 0.5;
        final want = math.atan2(dx, dz);
        var dy = want - s.yaw;
        dy = math.atan2(math.sin(dy), math.cos(dy));
        s.yaw += dy * math.min(1, dt * 6);
        if (!blocked) {
          final step = math.min(d, s.speed * dt);
          s.x += (dx / math.max(d, 1e-6)) * step;
          s.z += (dz / math.max(d, 1e-6)) * step;
          s.phase += dt * s.speed * 5.2;
        }
        if (d < 0.08) s.path.removeAt(0);
        _pose(b, blocked ? 0 : s.phase, -1, t);
      } else {
        // picking at a shelf, or waiting at a till
        var dy = s.face - s.yaw;
        dy = math.atan2(math.sin(dy), math.cos(dy));
        s.yaw += dy * math.min(1, dt * 5);
        s.wait -= dt;
        // the arm goes up after a moment of looking, stays, and comes down before leaving
        final reach = s.state == _St.pick
            ? ((s.total - s.wait - 0.8) / 0.5).clamp(0.0, 1.0) * (s.wait / 0.5).clamp(0.0, 1.0)
            : 0.0;
        _pose(b, 0, s.state == _St.pick && reach > 0 ? reach : -1, t);
        b.head.rotation.x = s.state == _St.pick ? -0.1 : 0;
        if (s.wait <= 0) {
          if (s.state == _St.pick) {
            s.picked++;
            for (var i = 0; i < b.goods.length; i++) {
              b.goods[i].visible = i < math.min(b.goods.length, s.picked);
            }
          } else {
            // paid: an empty basket again
            s.picked = 0;
            for (final m in b.goods) {
              m.visible = false;
            }
          }
          _plan(s);
        }
      }
      b.g.position.setValues(s.x, 0, s.z);
      b.g.rotation.y = s.yaw;
    }
  }
}
