// The website's line icons (web: src/ui/dom.ts), drawn from the same SVG paths.
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

const _paths = {
  'basket': 'M3 9h18l-2 11H5L3 9zM8 9l4-6M16 9l-4-6M9 13v4M15 13v4',
  'search': 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  'map': 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  'menu': 'M4 7h16M4 12h16M4 17h16',
  'x': 'M6 6l12 12M18 6 6 18',
  'plus': 'M12 5v14M5 12h14',
  'minus': 'M5 12h14',
  'trash': 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  'way': 'M5 19 19 5M9 5h10v10',
  'check': 'M5 12l5 5 9-10',
  'cash': 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4',
  'card': 'M3 6h18v12H3zM3 10h18M7 15h4',
  'qr': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2',
  'print': 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z',
  'sound': 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11',
  'mouse': 'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6zM12 3v6',
  'hand': 'M8 13V5a2 2 0 0 1 4 0v6M12 11V4a2 2 0 0 1 4 0v8M16 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.5L4 14a2 2 0 0 1 3.4-2L8 13',
  'pin': 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  'till': 'M4 20h16M6 20V10h12v10M8 10V6h8v4M9 14h2M13 14h2',
  'reload': 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  'back': 'M10 6 4 12l6 6M4 12h16',
  'user': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  'arrow': 'M12 4l6 16-6-4-6 4z',
  'server': 'M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01',
};

final _cache = <String, Path>{};

Path iconPath(String name) => _cache[name] ??= parseSvgPath(_paths[name] ?? '');

/// A small SVG path parser: M L H V Z A C Q (absolute and relative).
Path parseSvgPath(String d) {
  final path = Path();
  final tokens = RegExp(r'[MmLlHhVvZzAaCcQq]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?').allMatches(d).map((m) => m[0]!).toList();
  var i = 0;
  var cmd = '';
  var x = 0.0, y = 0.0, sx = 0.0, sy = 0.0;
  bool isCmd(String t) => RegExp(r'^[A-Za-z]$').hasMatch(t);
  double n() => double.parse(tokens[i++]);
  while (i < tokens.length) {
    if (isCmd(tokens[i])) cmd = tokens[i++];
    final rel = cmd == cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case 'M':
        x = (rel ? x : 0) + n();
        y = (rel ? y : 0) + n();
        path.moveTo(x, y);
        sx = x;
        sy = y;
        cmd = rel ? 'l' : 'L'; // following pairs are lines
      case 'L':
        x = (rel ? x : 0) + n();
        y = (rel ? y : 0) + n();
        path.lineTo(x, y);
      case 'H':
        x = (rel ? x : 0) + n();
        path.lineTo(x, y);
      case 'V':
        y = (rel ? y : 0) + n();
        path.lineTo(x, y);
      case 'Z':
        path.close();
        x = sx;
        y = sy;
      case 'A':
        final rx = n(), ry = n(), rot = n(), large = n() != 0, sweep = n() != 0;
        x = (rel ? x : 0) + n();
        y = (rel ? y : 0) + n();
        path.arcToPoint(Offset(x, y), radius: Radius.elliptical(rx, ry), rotation: rot, largeArc: large, clockwise: sweep);
      case 'C':
        final x1 = (rel ? x : 0) + n(), y1 = (rel ? y : 0) + n();
        final x2 = (rel ? x : 0) + n(), y2 = (rel ? y : 0) + n();
        x = (rel ? x : 0) + n();
        y = (rel ? y : 0) + n();
        path.cubicTo(x1, y1, x2, y2, x, y);
      case 'Q':
        final x1 = (rel ? x : 0) + n(), y1 = (rel ? y : 0) + n();
        x = (rel ? x : 0) + n();
        y = (rel ? y : 0) + n();
        path.quadraticBezierTo(x1, y1, x, y);
      default:
        i++;
    }
  }
  return path;
}

class Ico extends StatelessWidget {
  final String name;
  final double size;
  final Color? color;
  final double stroke;
  final bool fill;
  const Ico(this.name, {super.key, this.size = 24, this.color, this.stroke = 2, this.fill = false});

  @override
  Widget build(BuildContext context) {
    final c = color ?? DefaultTextStyle.of(context).style.color ?? const Color(0xFF2B2829);
    return SizedBox(width: size, height: size, child: CustomPaint(painter: _IcoPainter(name, c, stroke, fill)));
  }
}

class _IcoPainter extends CustomPainter {
  final String name;
  final Color color;
  final double stroke;
  final bool fill;
  _IcoPainter(this.name, this.color, this.stroke, this.fill);

  @override
  void paint(Canvas canvas, Size size) {
    final k = math.min(size.width, size.height) / 24;
    canvas.scale(k);
    canvas.drawPath(
      iconPath(name),
      Paint()
        ..color = color
        ..style = fill ? PaintingStyle.fill : PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round
        ..isAntiAlias = true,
    );
  }

  @override
  bool shouldRepaint(_IcoPainter o) => o.name != name || o.color != color || o.stroke != stroke || o.fill != fill;
}
