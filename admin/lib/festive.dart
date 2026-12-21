// New Year in the panel. Everything here shows only in the season (1 December
// to 20 January), so nobody has to take the decorations down. Snow is the one
// thing that moves; it never takes a tap, stops when motion is reduced, and
// the person can turn it off (Session.snow).
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import 'theme.dart';
import 'widgets.dart' show calm;

/// The clock the season is read from; tests set a fixed day.
@visibleForTesting
DateTime Function() festiveNow = DateTime.now;

/// 1 December to 20 January.
bool newYearSeason([DateTime? now]) {
  final d = now ?? festiveNow();
  return d.month == 12 || (d.month == 1 && d.day <= 20);
}

/// The year being greeted: in December, the coming one.
int newYear([DateTime? now]) {
  final d = now ?? festiveNow();
  return d.month == 12 ? d.year + 1 : d.year;
}

/// Snow on light ground: white would vanish there, so it is icy lavender
/// from the indigo family, with a white heart.
const frost = Color(0xFFA3B0E8);

/// Snow falling over whatever is under it. It takes no taps and says nothing
/// to screen readers. [density] is flakes per 10 000 px² (about a 100×100 square).
class Snowfall extends StatefulWidget {
  const Snowfall({
    super.key,
    this.color = Colors.white,
    this.heart = false,
    this.edge = false,
    this.density = 1,
    this.seed = 7,
  });

  final Color color;

  /// A thin indigo edge round each flake, so white snow shows on busy ground
  /// such as the atlas cloth.
  final bool edge;

  /// A white centre in each flake, so it reads as snow on light ground.
  final bool heart;
  final double density;
  final int seed;

  @override
  State<Snowfall> createState() => _SnowfallState();
}

class _SnowfallState extends State<Snowfall> with SingleTickerProviderStateMixin {
  static const _most = 180;
  late final Ticker _ticker = createTicker(_tick);
  final _seconds = ValueNotifier<double>(0);
  late List<_Flake> _flakes = _Flake.many(_most, widget.seed);
  Duration _shown = Duration.zero;

  void _tick(Duration elapsed) {
    // About 30 pictures a second is smooth for slow snow and half the work.
    if (elapsed - _shown < const Duration(milliseconds: 33)) return;
    _shown = elapsed;
    _seconds.value = elapsed.inMicroseconds / Duration.microsecondsPerSecond;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Reduced motion can be switched on while it snows: stop at once.
    final still = calm(context);
    if (still && _ticker.isActive) _ticker.stop();
    if (!still && !_ticker.isActive) {
      _shown = Duration.zero;
      _ticker.start();
    }
  }

  @override
  void didUpdateWidget(Snowfall old) {
    super.didUpdateWidget(old);
    if (old.seed != widget.seed) _flakes = _Flake.many(_most, widget.seed);
  }

  @override
  void dispose() {
    _ticker.dispose();
    _seconds.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (calm(context)) return const SizedBox.expand();
    return IgnorePointer(
      child: ExcludeSemantics(
        // Its own layer: a falling flake repaints the snow, not the page.
        child: RepaintBoundary(
          child: CustomPaint(
            size: Size.infinite,
            painter: _SnowPainter(
              seconds: _seconds,
              flakes: _flakes,
              color: widget.color,
              heart: widget.heart,
              edge: widget.edge,
              density: widget.density,
            ),
          ),
        ),
      ),
    );
  }
}

/// One flake, in shares of the area and of its speed range, so the same
/// flakes fit any size.
class _Flake {
  const _Flake(this.x, this.y, this.size, this.sway, this.swing, this.phase, this.alpha, this.crystal, this.spin);

  final double x, y, size, sway, swing, phase, alpha, spin;
  final bool crystal;

  static List<_Flake> many(int count, int seed) {
    final r = math.Random(seed);
    return List.generate(count, (_) {
      final size = r.nextDouble();
      return _Flake(
        r.nextDouble(),
        r.nextDouble(),
        size,
        6 + r.nextDouble() * 16,
        0.3 + r.nextDouble() * 0.6,
        r.nextDouble() * math.pi * 2,
        // Bigger flakes are nearer: brighter.
        0.5 + size * 0.4,
        r.nextDouble() < 0.12,
        (r.nextDouble() - 0.5) * 1.2,
      );
    }, growable: false);
  }
}

class _SnowPainter extends CustomPainter {
  _SnowPainter({
    required this.seconds,
    required this.flakes,
    required this.color,
    required this.heart,
    required this.edge,
    required this.density,
  }) : super(repaint: seconds);

  static const _rim = Color(0x8017163F);
  final bool edge;

  final ValueListenable<double> seconds;
  final List<_Flake> flakes;
  final Color color;
  final bool heart;
  final double density;

  static final Path _crystal = _crystalPath();
  final _fill = Paint()..isAntiAlias = true;
  final _line = Paint()
    ..style = PaintingStyle.stroke
    ..strokeCap = StrokeCap.round;

  /// A six-armed star with a pair of twigs on each arm, one unit long.
  static Path _crystalPath() {
    final p = Path();
    for (var i = 0; i < 6; i++) {
      final a = i * math.pi / 3;
      final dir = Offset(math.cos(a), math.sin(a));
      p
        ..moveTo(0, 0)
        ..lineTo(dir.dx, dir.dy);
      final at = dir * 0.55;
      for (final side in const [-1, 1]) {
        final b = a + side * math.pi / 4;
        p
          ..moveTo(at.dx, at.dy)
          ..lineTo(at.dx + math.cos(b) * 0.3, at.dy + math.sin(b) * 0.3);
      }
    }
    return p;
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final t = seconds.value;
    final count = (size.width * size.height * density / 10000).round().clamp(8, flakes.length);
    const margin = 12.0;
    final fall = size.height + margin * 2;
    final across = size.width + margin * 2;
    for (var i = 0; i < count; i++) {
      final f = flakes[i];
      // Near flakes are big and fall faster; all drift a little with the wind.
      final speed = 16 + f.size * 36;
      final y = (f.y * fall + speed * t) % fall - margin;
      final x = (f.x * across + f.sway * math.sin(f.phase + t * f.swing) + 6 * t) % across - margin;
      final shade = color.withValues(alpha: f.alpha);
      if (f.crystal) {
        final arm = 3.5 + f.size * 3.5;
        canvas
          ..save()
          ..translate(x, y)
          ..rotate(f.phase + t * f.spin)
          ..scale(arm);
        if (edge) {
          _line
            ..color = _rim
            ..strokeWidth = 3 / arm;
          canvas.drawPath(_crystal, _line);
        }
        _line
          ..color = shade
          ..strokeWidth = 1.2 / arm;
        canvas
          ..drawPath(_crystal, _line)
          ..restore();
      } else {
        final radius = 1.2 + f.size * 2.2;
        if (edge) canvas.drawCircle(Offset(x, y), radius + 1, _fill..color = _rim);
        canvas.drawCircle(Offset(x, y), radius, _fill..color = shade);
        if (heart) canvas.drawCircle(Offset(x, y), radius * 0.45, _fill..color = const Color(0xE6FFFFFF));
      }
    }
  }

  @override
  bool shouldRepaint(_SnowPainter old) =>
      old.seconds != seconds ||
      old.flakes != flakes ||
      old.color != color ||
      old.heart != heart ||
      old.edge != edge ||
      old.density != density;
}

/// A string of lights hanging from an atlas edge. It does not blink: the
/// snow is the one thing that moves.
class Garland extends StatelessWidget {
  const Garland({super.key, this.onDark = true, this.height = 18});

  /// Glowing bulbs with a light one among them, for indigo; darker wire and
  /// no white bulb on light ground.
  final bool onDark;
  final double height;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: ExcludeSemantics(
      child: CustomPaint(size: Size(double.infinity, height), painter: _GarlandPainter(onDark)),
    ),
  );
}

class _GarlandPainter extends CustomPainter {
  const _GarlandPainter(this.onDark);

  final bool onDark;

  static const _span = 84.0;

  @override
  void paint(Canvas canvas, Size size) {
    // The last sag runs past the edge: cut it there, not on the next panel.
    canvas.clipRect(Offset.zero & size);
    final bulbs = onDark
        ? const [Shop.saffron, Shop.magenta, Color(0xFF3FD69A), Color(0xFFFFF4D6)]
        : const [Shop.saffron, Shop.magenta, Shop.emerald, Shop.indigoLine];
    final wire = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..color = onDark ? const Color(0xFF8C86C8) : const Color(0x9917163F);
    final cap = Paint()..color = onDark ? const Color(0xFFCFCBEA) : Shop.indigo;
    final glow = Paint()..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4);
    final sag = size.height * 0.42;
    var n = 0;
    for (var x0 = -_span / 2; x0 < size.width; x0 += _span) {
      final x1 = x0 + _span;
      final mid = Offset((x0 + x1) / 2, sag * 2);
      canvas.drawPath(
        Path()
          ..moveTo(x0, 1)
          ..quadraticBezierTo(mid.dx, mid.dy, x1, 1),
        wire,
      );
      for (final t in const [0.2, 0.5, 0.8]) {
        // A point on the sagging wire.
        final u = 1 - t;
        final p = Offset(u * u * x0 + 2 * u * t * mid.dx + t * t * x1, u * u + 2 * u * t * mid.dy + t * t);
        final color = bulbs[n++ % bulbs.length];
        final bulb = Rect.fromCenter(center: p + const Offset(0, 5.5), width: 5.2, height: 7.4);
        if (onDark) canvas.drawCircle(bulb.center, 6, glow..color = color.withValues(alpha: 0.45));
        canvas
          ..drawRect(Rect.fromCenter(center: p + const Offset(0, 1.4), width: 3.4, height: 2.8), cap)
          ..drawOval(bulb, Paint()..color = color);
      }
    }
  }

  @override
  bool shouldRepaint(_GarlandPainter old) => old.onDark != onDark;
}

/// Snow lying along the top edge of a plate.
class SnowCap extends StatelessWidget {
  const SnowCap({super.key, this.height = 14});

  final double height;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: ExcludeSemantics(
      child: CustomPaint(size: Size(double.infinity, height), painter: const _SnowCapPainter()),
    ),
  );
}

class _SnowCapPainter extends CustomPainter {
  const _SnowCapPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final base = size.height * 0.45;
    double edge(double x) =>
        base + 2.6 * math.sin(x / 23 + 1.3) + 1.8 * math.sin(x / 9.7 + 0.4) + 1.6 * math.sin(x / 41 + 2.1);
    Path drift(double drop) {
      final p = Path()
        ..moveTo(0, 0)
        ..lineTo(size.width, 0);
      for (var x = size.width; x >= 0; x -= 4) {
        p.lineTo(x, (edge(x) + drop).clamp(0, size.height));
      }
      return p..close();
    }

    canvas
      ..drawPath(drift(1.6), Paint()..color = const Color(0x3317163F))
      ..drawPath(drift(0), Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(_SnowCapPainter oldDelegate) => false;
}
