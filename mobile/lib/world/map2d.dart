// Top-down plan of the store: north (back wall) up, entrance at the bottom (web: src/world/map2d.ts).
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/painting.dart' hide Rect;

import 'layout.dart';

Offset toMap(Layout l, double s, double x, double z) => Offset(x * s, (l.D + z) * s);

Rect faceRect(Face f) {
  final nx = math.sin(f.rot).round();
  final nz = math.cos(f.rot).round();
  // the body lies behind the front edge, along −normal
  if (nx != 0) {
    final x0 = nx > 0 ? f.x - f.depth : f.x;
    return Rect(x0, f.z - f.length / 2, x0 + f.depth, f.z + f.length / 2);
  }
  final z0 = nz > 0 ? f.z - f.depth : f.z;
  return Rect(f.x - f.length / 2, z0, f.x + f.length / 2, z0 + f.depth);
}

/// The plan as a picture, `s` pixels per metre.
ui.Picture renderPlan(Layout l, Map<int, int> colorOf, double s) {
  final rec = ui.PictureRecorder();
  final c = Canvas(rec);
  final w = (l.W * s).ceilToDouble();
  final h = (l.D * s).ceilToDouble();
  c.drawRect(ui.Rect.fromLTWH(0, 0, w, h), Paint()..color = const Color(0xFFF6EFE2));
  final grey = Paint()..color = const Color(0xFFCFC6B8);
  for (final r in l.solids) {
    final a = toMap(l, s, r.x0, r.z0);
    final b = toMap(l, s, r.x1, r.z1);
    c.drawRect(ui.Rect.fromLTRB(a.dx, b.dy, b.dx, a.dy), grey);
  }
  for (final f in l.faces) {
    final r = faceRect(f);
    final a = toMap(l, s, r.x0, r.z0);
    final b = toMap(l, s, r.x1, r.z1);
    c.drawRect(ui.Rect.fromLTRB(a.dx, b.dy, b.dx, a.dy), Paint()..color = Color(0xFF000000 | (colorOf[f.cat.id] ?? 0x888888)));
  }
  final till = Paint()..color = const Color(0xFF3B3B42);
  for (final t in l.tills) {
    final a = toMap(l, s, t.x - 0.35, t.z1);
    c.drawRect(ui.Rect.fromLTWH(a.dx, a.dy, 0.7 * s, (t.z0 - t.z1) * s), till);
  }
  final d0 = toMap(l, s, l.door.x0, 0);
  final dh = math.max(3.0, s * 0.3);
  c.drawRect(ui.Rect.fromLTWH(d0.dx, h - dh, (l.door.x1 - l.door.x0) * s, dh), Paint()..color = const Color(0xFF25702C));
  return rec.endRecording();
}

void drawRoute(Canvas c, Layout l, double s, List<Pt> pts, double width) {
  if (pts.length < 2) return;
  final paint = Paint()
    ..color = const Color(0xFFD8232A)
    ..strokeWidth = width
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round;
  // dashed line, like setLineDash([1.6w, 1.2w])
  final on = width * 1.6, off = width * 1.2;
  var pen = true;
  var left = on;
  for (var i = 1; i < pts.length; i++) {
    var a = toMap(l, s, pts[i - 1].x, pts[i - 1].z);
    final b = toMap(l, s, pts[i].x, pts[i].z);
    var seg = (b - a).distance;
    final dir = seg > 0 ? (b - a) / seg : Offset.zero;
    while (seg > 0) {
      final step = math.min(seg, left);
      final next = a + dir * step;
      if (pen) c.drawLine(a, next, paint);
      a = next;
      seg -= step;
      left -= step;
      if (left <= 0) {
        pen = !pen;
        left = pen ? on : off;
      }
    }
  }
  final e = toMap(l, s, pts.last.x, pts.last.z);
  c.drawCircle(e, width * 1.6, Paint()..color = const Color(0xFFD8232A));
}

/// The "you" arrow; in map space forward is (−sin yaw, −cos yaw).
void drawYou(Canvas c, double x, double y, double yaw, double size) {
  c.save();
  c.translate(x, y);
  c.rotate(-yaw);
  c.drawPath(
    Path()
      ..moveTo(0, 0)
      ..arcTo(ui.Rect.fromCircle(center: Offset.zero, radius: size * 3), -math.pi / 2 - 0.55, 1.1, false)
      ..close(),
    Paint()..color = const Color(0x2ED8232A),
  );
  final arrow = Path()
    ..moveTo(0, -size)
    ..lineTo(size * 0.75, size * 0.8)
    ..lineTo(0, size * 0.35)
    ..lineTo(-size * 0.75, size * 0.8)
    ..close();
  c.drawPath(arrow, Paint()
    ..color = const Color(0xFFFFFFFF)
    ..style = PaintingStyle.stroke
    ..strokeWidth = size * 0.35
    ..strokeJoin = StrokeJoin.round);
  c.drawPath(arrow, Paint()..color = const Color(0xFF2B2829));
  c.restore();
}
