// Other shoppers: they walk the store on A* paths, stop at shelves to pick goods into a hand
// basket, sometimes queue at a till, and give way when you are in front of them
// (web: src/world/shoppers.ts).
import 'dart:math' as math;

import 'package:three_js/three_js.dart' as three;

import 'layout.dart';
import 'path.dart';
import 'people.dart';
import 'util.dart';
import 'view.dart';

class _Person {
  final Human h;
  three.Group get g => h.g;
  final basket = three.Group();
  final goods = <three.Mesh>[];

  _Person(Look look) : h = buildHuman(look) {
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
    basket.position.setValues(-0.29, 0.62, 0.05);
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
      final body = _Person(shopperLooks[i % shopperLooks.length]);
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

  void _pose(Human b, double walk, double reach, double t) {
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
    b.torso.position.y = hipY + (math.cos(walk)).abs() * 0.02;
  }

  void update(double dt, double t, Pt you, View v) {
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
        _pose(b.h, blocked ? 0 : s.phase, -1, t);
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
        _pose(b.h, 0, s.state == _St.pick && reach > 0 ? reach : -1, t);
        b.h.head.rotation.x = s.state == _St.pick ? -0.1 : 0;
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
      b.g.visible = v.sees(s.x, s.z, 0.8, 26);
      b.g.position.setValues(s.x, 0, s.z);
      b.g.rotation.y = s.yaw;
    }
  }
}
