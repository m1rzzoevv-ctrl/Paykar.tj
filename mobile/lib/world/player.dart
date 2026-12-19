// First-person walking: keys or the touch stick move, a finger turns the head
// (web: src/world/player.ts).
import 'dart:math' as math;

import 'layout.dart';

const _r = 0.3; // body radius
const _walk = 2.6;
const _run = 4.6;

class Player {
  double x = 0;
  double z = 0;
  double yaw = 0;
  double pitch = -0.08;
  double bob = 0;
  double speed = 0;
  final Set<String> keys = {};
  double stickX = 0; // touch stick, −1…1
  double stickY = 0;
  bool cart = true; // pushing the trolley: it collides too
  double _vx = 0;
  double _vz = 0;
  double _phase = 0;
  List<Rect> _solids = [];
  List<Rect> extra = []; // things that move, like the parked trolley

  void place(double x, double z, double yaw) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    pitch = -0.3; // a little down: the trolley handle and your hands are in view
    _vx = _vz = 0;
  }

  void setSolids(List<Rect> s) => _solids = s;

  void look(double dx, double dy) {
    yaw -= dx;
    pitch = (pitch - dy).clamp(-1.35, 1.2);
  }

  bool get moving => speed > 0.2;

  void update(double dt) {
    final k = keys;
    var f = 0.0;
    var s = 0.0;
    if (k.contains('KeyW') || k.contains('ArrowUp')) f += 1;
    if (k.contains('KeyS') || k.contains('ArrowDown')) f -= 1;
    if (k.contains('KeyD') || k.contains('ArrowRight')) s += 1;
    if (k.contains('KeyA') || k.contains('ArrowLeft')) s -= 1;
    f += -stickY;
    s += stickX;
    final len = math.sqrt(f * f + s * s);
    if (len > 1) {
      f /= len;
      s /= len;
    }
    final run = k.contains('Shift') || math.sqrt(stickX * stickX + stickY * stickY) > 0.95;
    final sp = run ? _run : _walk;
    final sin = math.sin(yaw);
    final cos = math.cos(yaw);
    // forward is (−sin, −cos); right is (cos, −sin)
    final tx = (-sin * f + cos * s) * sp;
    final tz = (-cos * f - sin * s) * sp;
    final a = 1 - math.exp(-dt * (len > 0 ? 9 : 12));
    _vx += (tx - _vx) * a;
    _vz += (tz - _vz) * a;
    x += _vx * dt;
    z += _vz * dt;
    _collide();
    speed = math.sqrt(_vx * _vx + _vz * _vz);
    _phase += dt * speed * 2.3;
    bob = math.sin(_phase * 2) * 0.022 * math.min(1, speed / _walk);
  }

  void _collide() {
    // The body, and circles covering the whole trolley in front of it. The trolley
    // reaches from 0.62 m (handle) to 1.65 m (front wheels) ahead and is 0.62 m wide.
    final bodies = cart ? const [(0.0, _r), (0.74, 0.34), (1.04, 0.34), (1.34, 0.33), (1.58, 0.3)] : const [(0.0, _r)];
    for (var pass = 0; pass < 4; pass++) {
      for (final (off, rad) in bodies) {
        _push(off, rad);
      }
    }
  }

  void _push(double off, double rad) {
    for (final r in extra.isEmpty ? _solids : [..._solids, ...extra]) {
      final bx = x - math.sin(yaw) * off;
      final bz = z - math.cos(yaw) * off;
      if (bx < r.x0 - rad || bx > r.x1 + rad || bz < r.z0 - rad || bz > r.z1 + rad) continue;
      final cx = bx.clamp(r.x0, r.x1);
      final cz = bz.clamp(r.z0, r.z1);
      final dx = bx - cx;
      final dz = bz - cz;
      final d = math.sqrt(dx * dx + dz * dz);
      if (d >= rad) continue;
      double nx;
      double nz;
      if (d < 1e-6) {
        // centre inside the box: leave by the nearest side
        final out = [
          (bx - r.x0, -1.0, 0.0), (r.x1 - bx, 1.0, 0.0),
          (bz - r.z0, 0.0, -1.0), (r.z1 - bz, 0.0, 1.0),
        ]..sort((p, q) => p.$1.compareTo(q.$1));
        final o = out.first;
        nx = o.$2;
        nz = o.$3;
        x += o.$2 * (o.$1 + rad);
        z += o.$3 * (o.$1 + rad);
      } else {
        nx = dx / d;
        nz = dz / d;
        x += nx * (rad - d);
        z += nz * (rad - d);
      }
      // stop sliding into the wall
      final vn = _vx * nx + _vz * nz;
      if (vn < 0) {
        _vx -= vn * nx;
        _vz -= vn * nz;
      }
    }
  }
}
