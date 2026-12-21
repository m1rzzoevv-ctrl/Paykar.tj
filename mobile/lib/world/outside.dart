// The winter street outside the front windows: snow, a road with moving cars, street lamps,
// fir trees and houses across the road, and falling snow (web: src/world/outside.ts).
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/painting.dart' show Color, Offset, Paint, Rect;
import 'package:three_js/three_js.dart' as three;

import 'layout.dart' hide Rect;
import 'util.dart';

class Outside {
  final three.Group group;
  final void Function(double time, double dt) update;
  Outside(this.group, this.update);
}

const _carColors = [0xc8102e, 0xf4f4f2, 0x1f3f7a, 0x2b2b30, 0xb9bcc2, 0x0f6b4f, 0xe2a51b, 0x7a1530];

Future<Outside> buildOutside(Layout l) async {
  final group = three.Group();
  final b = Batch();
  final box = three.BoxGeometry(1, 1, 1);
  const x0 = -40.0;
  final x1 = l.W + 40;
  final span = x1 - x0;
  final cx = (x0 + x1) / 2;

  // sky: a big gradient backdrop, untouched by the indoor haze
  final skyT = await drawTex(16, 256, (c) {
    c.drawRect(
      const Rect.fromLTWH(0, 0, 16, 256),
      Paint()..shader = ui.Gradient.linear(Offset.zero, const Offset(0, 256), const [Color(0xFF5D7FA6), Color(0xFFB8C9DA), Color(0xFFE8EEF4)], const [0, 0.6, 1]),
    );
  });
  final sky = three.Mesh(three.PlaneGeometry(span + 60, 40), basic(0xffffff, map: skyT, fog: false));
  sky.position.setValues(cx, 14, 46);
  sky.rotation.y = math.pi;
  group.add(sky);

  // snowy ground, pavement, road
  final snow = std(0xf3f6fa, roughness: 0.9);
  final pavement = std(0x9ea3aa, roughness: 0.8);
  final asphalt = std(0x3a3c41, roughness: 0.55);
  final kerb = std(0xd7dade);
  final line = basic(0xf2f2ee);
  b.add(box, snow, at(cx, -0.03, 24, span, 0.04, 48));
  b.add(box, pavement, at(cx, -0.005, 3.2, span, 0.02, 5.6));
  b.add(box, kerb, at(cx, 0.06, 6.1, span, 0.14, 0.25));
  b.add(box, asphalt, at(cx, 0, 11, span, 0.02, 9.6));
  b.add(box, kerb, at(cx, 0.06, 15.9, span, 0.14, 0.25));
  b.add(box, snow, at(cx, 0.08, 6.5, span, 0.12, 0.6)); // ploughed snow banks
  b.add(box, snow, at(cx, 0.08, 15.5, span, 0.12, 0.6));
  for (var x = x0; x < x1; x += 6) {
    b.add(box, line, at(x, 0.015, 11, 3, 0.01, 0.14));
  }
  // a little snow lying on the pavement edges
  for (var x = x0; x < x1; x += 2.3) {
    b.add(box, snow, at(x + math.sin(x) * 0.5, 0.02, 1.0 + (math.cos(x * 1.7)).abs() * 0.6, 1.6, 0.04, 0.5));
  }

  // street lamps along the kerb, warm light
  final pole = std(0x2a2c31, roughness: 0.4, metalness: 0.6);
  final bulb = basic(0xffe2a8);
  for (var x = x0 + 4; x < x1; x += 12) {
    b.add(box, pole, at(x, 2.6, 6.6, 0.14, 5.2, 0.14));
    b.add(box, pole, at(x, 5.15, 7.3, 0.1, 0.1, 1.5));
    b.add(box, bulb, at(x, 5.05, 7.9, 0.5, 0.08, 0.26));
    b.add(box, snow, at(x, 5.22, 7.3, 0.14, 0.04, 1.5));
  }

  // fir trees with snow
  final fir = std(0x1f4d33, roughness: 0.85);
  final trunk = std(0x4a3020);
  final cone = three.ConeGeometry(1, 1, 9);
  void firAt(double x, double z, double k) {
    b.add(box, trunk, at(x, 0.3 * k, z, 0.25 * k, 0.6 * k, 0.25 * k));
    for (var i = 0; i < 3; i++) {
      final y = (0.9 + i * 0.85) * k;
      final r = (1.25 - i * 0.33) * k;
      b.add(cone, fir, at(x, y, z, r, 1.2 * k, r));
      b.add(cone, snow, at(x, y + 0.42 * k, z, r * 0.62, 0.45 * k, r * 0.62));
    }
  }

  for (var x = x0 + 9; x < x1; x += 12) {
    firAt(x, 18.6 + (math.sin(x)).abs() * 2, 1 + (math.cos(x)).abs() * 0.5);
  }
  firAt(-3, 3.6, 1.1);
  firAt(l.W + 3, 3.6, 1.2);

  // houses across the road, with lit windows
  final facade = tx(256, 256, (c) {
    c.drawRect(const Rect.fromLTWH(0, 0, 256, 256), Paint()..color = const Color(0xFFD9CBB7));
    for (var i = 0; i < 4; i++) {
      for (var j = 0; j < 4; j++) {
        final lit = (i * 7 + j * 3) % 5 < 2;
        c.drawRect(Rect.fromLTWH(18.0 + i * 60, 22.0 + j * 60, 36, 40), Paint()..color = lit ? const Color(0xFFFFD98A) : const Color(0xFF5B6D80));
        c.drawRect(Rect.fromLTWH(14.0 + i * 60, 62.0 + j * 60, 44, 5), Paint()..color = const Color(0xFFF4F4F2));
      }
    }
  });
  var hx = x0 + 2;
  var k = 0;
  while (hx < x1 - 6) {
    final hw = 9.0 + ((k * 5) % 6);
    final hh = 9.0 + ((k * 7) % 4) * 3;
    final t = await texOf(facade, repeat: true);
    t.repeat.setValues(hw / 5, hh / 5);
    const tones = [0xffffff, 0xf1dfd0, 0xe4ecf2, 0xf4e9c8];
    final house = three.Mesh(box, std(tones[k % 4], map: t, roughness: 0.85));
    house.position.setValues(hx + hw / 2, hh / 2, 25.0 + (k % 3));
    house.scale.setValues(hw, hh, 6);
    group.add(house);
    b.add(box, snow, at(hx + hw / 2, hh + 0.08, 25.0 + (k % 3), hw + 0.3, 0.16, 6.3));
    hx += hw + 1.5;
    k++;
  }

  b.build(group);

  // cars on two lanes
  final cars = <({three.Group obj, int dir, double speed})>[];
  final glass = std(0x1a2430, roughness: 0.1, metalness: 0.5);
  final tyre = std(0x141416, roughness: 0.9);
  final rim = std(0xc9ccd2, metalness: 0.7, roughness: 0.3);
  final headM = basic(0xfff8e0);
  final tail = basic(0xff2a2a);
  final wheel = three.CylinderGeometry(0.34, 0.34, 0.24, 18)..rotateX(math.pi / 2);
  final hub = three.CylinderGeometry(0.2, 0.2, 0.26, 12)..rotateX(math.pi / 2);
  three.Mesh mk(three.BufferGeometry geo, three.Material m, double x, double y, double z, [double sx = 1, double sy = 1, double sz = 1]) {
    final o = three.Mesh(geo, m);
    o.position.setValues(x, y, z);
    o.scale.setValues(sx, sy, sz);
    return o;
  }

  for (var i = 0; i < 10; i++) {
    final car = three.Group();
    final paint = std(_carColors[i % _carColors.length], roughness: 0.25, metalness: 0.55);
    final van = i % 5 == 3;
    final len = van ? 4.8 : 4.2;
    car.add(mk(box, paint, 0, 0.62, 0, len, 0.62, 1.8));
    car.add(mk(box, paint, van ? 0.2 : -0.15, van ? 1.35 : 1.18, 0, van ? 3.8 : 2.3, van ? 0.9 : 0.55, 1.62));
    car.add(mk(box, glass, van ? 0.2 : -0.15, van ? 1.45 : 1.2, 0, van ? 3.82 : 2.32, van ? 0.42 : 0.4, 1.64));
    car.add(mk(box, snow, van ? 0.2 : -0.15, van ? 1.82 : 1.47, 0, van ? 3.6 : 2.1, 0.05, 1.5));
    for (final sx in [-1.0, 1.0]) {
      for (final sz in [-1.0, 1.0]) {
        car.add(mk(wheel, tyre, sx * (len / 2 - 0.8), 0.34, sz * 0.82));
        car.add(mk(hub, rim, sx * (len / 2 - 0.8), 0.34, sz * 0.82));
      }
      car.add(mk(box, headM, len / 2 + 0.005, 0.72, sx * 0.62, 0.02, 0.14, 0.3));
      car.add(mk(box, tail, -len / 2 - 0.005, 0.74, sx * 0.66, 0.02, 0.12, 0.26));
    }
    final dir = i.isEven ? 1 : -1;
    car.position.setValues(x0 + ((i * 37) % span), 0, dir == 1 ? 9 : 13.2);
    car.rotation.y = dir == 1 ? 0 : math.pi;
    group.add(car);
    cars.add((obj: car, dir: dir, speed: 7.0 + ((i * 13) % 6)));
  }

  // falling snow
  const n = 800; // enough for the window and the door
  final rng = math.Random();
  final pos = Float32List(n * 3);
  final vel = Float32List(n);
  for (var i = 0; i < n; i++) {
    pos[i * 3] = l.W * 0.3 + rng.nextDouble() * l.W * 0.8;
    pos[i * 3 + 1] = rng.nextDouble() * 14;
    pos[i * 3 + 2] = 0.6 + rng.nextDouble() * 14;
    vel[i] = 0.6 + rng.nextDouble() * 0.8;
  }
  final attr = three.Float32BufferAttribute(pos, 3);
  final flakesGeo = three.BufferGeometry()..setAttributeFromString('position', attr);
  final flakeT = await drawTex(32, 32, (c) {
    c.drawRect(const Rect.fromLTWH(0, 0, 32, 32),
        Paint()..shader = ui.Gradient.radial(const Offset(16, 16), 16, const [Color(0xFFFFFFFF), Color(0x00FFFFFF)]));
  });
  final flakeMat = three.PointsMaterial.fromMap({'size': 0.09, 'map': flakeT, 'transparent': true, 'depthWrite': false, 'color': lin(0xffffff)});
  flakeMat.fog = false;
  final flakes = three.Points(flakesGeo, flakeMat);
  flakes.frustumCulled = false;
  group.add(flakes);

  return Outside(group, (time, dt) {
    for (final c in cars) {
      c.obj.position.x += c.dir * c.speed * dt;
      if (c.dir == 1 && c.obj.position.x > x1) c.obj.position.x = x0;
      if (c.dir == -1 && c.obj.position.x < x0) c.obj.position.x = x1;
    }
    for (var i = 0; i < n; i++) {
      final j = i * 3;
      pos[j + 1] -= vel[i] * dt;
      pos[j] += math.sin(time * 0.8 + i) * 0.25 * dt;
      if (pos[j + 1] < 0) pos[j + 1] = 14;
    }
    attr.needsUpdate = true;
  });
}

ui.Image tx(int w, int h, void Function(ui.Canvas) draw) {
  final rec = ui.PictureRecorder();
  draw(ui.Canvas(rec));
  final pic = rec.endRecording();
  final img = pic.toImageSync(w, h);
  pic.dispose();
  return img;
}
