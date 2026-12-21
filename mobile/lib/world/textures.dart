// Everything the store prints: packs, price tags, signs and posters, drawn with dart:ui
// (web: src/world/textures.ts — same shapes, colours and sizes).
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/painting.dart';

import '../i18n.dart';
import '../models.dart';

enum Shape { box, carton, bottle, bag, bar, loaf, flat, fruit, tray, cake }

bool _has(String s, List<String> words) => words.any(s.contains);

// ---- 32-bit integer helpers that behave like JavaScript (also when compiled to JS) ----
int _u32(int v) => v & 0xFFFFFFFF;
int imul(int a, int b) {
  a = _u32(a);
  b = _u32(b);
  final ah = (a >> 16) & 0xffff, al = a & 0xffff;
  final bh = (b >> 16) & 0xffff, bl = b & 0xffff;
  return _u32(al * bl + ((((ah * bl + al * bh) & 0xffff)) * 65536));
}

int _i32(int v) {
  v = _u32(v);
  return v >= 0x80000000 ? v - 0x100000000 : v;
}

/// JavaScript's `a >> n` on a number (sign-propagating, 32-bit).
int _sar(int v, int n) => (_i32(v) / math.pow(2, n)).floor();

/// JavaScript's `%` (sign of the dividend).
int _jsMod(int a, int b) => a.remainder(b);

int hash(String s) {
  var h = 2166136261;
  for (final c in s.codeUnits) {
    h = imul(h ^ c, 16777619);
  }
  return _u32(h);
}

/// mulberry32, like the website, for repeatable "random" placement.
double Function() mulberry(int seed) {
  var a = _i32(seed);
  return () {
    a = _i32(a + 0x6d2b79f5);
    var t = imul(a ^ (_u32(a) >> 15), 1 | a);
    t = _u32((t + imul(t ^ (_u32(t) >> 7), 61 | t)) ^ t);
    return _u32(t ^ (t >> 14)) / 4294967296;
  };
}

double _leadingFloat(String s) {
  final m = RegExp(r'^\s*[+-]?(\d+\.?\d*|\.\d+)').firstMatch(s);
  return m == null ? double.nan : double.parse(m[0]!.trim());
}

Shape shapeOf(Product p, Category? cat) {
  final slug = '${cat?.slug ?? ''} ${cat?.nameEn ?? ''}'.toLowerCase();
  final name = '${p.name} ${p.brand}'.toLowerCase();
  final size = p.size.toLowerCase();
  final liquid = RegExp(r'\d\s*(l|ml|л|мл|litr)\b').hasMatch(size);
  if (_has(slug, ['fruit', 'veg', 'meva', 'sabzavot', 'produce'])) return Shape.fruit;
  if (_has(slug, ['cake', 'tort', 'торт', 'dessert']) || _has(name, ['торт', 'cake'])) return Shape.cake;
  if (_has(slug, ['meat', 'goʻsht', "go'sht", 'мяс', 'fish', 'baliq'])) return Shape.tray;
  if (_has(slug, ['bread', 'bak', 'non', 'хлеб'])) {
    if (_has(name, ['non', 'лепёш', 'lepyosh', 'patir', 'flat', 'нон', 'кулча', 'фатир'])) return Shape.flat;
    return Shape.loaf;
  }
  if (_has(slug, ['dairy', 'sut', 'молоч'])) {
    if (liquid || _has(name, ['qatiq', 'kefir', 'sut', 'milk', 'молок', 'чакка', 'ҷурғот'])) return Shape.carton;
    return Shape.bar;
  }
  if (liquid) return Shape.bottle;
  if (_has(slug, ['sweet', 'shirin', 'слад']) && !RegExp('kg|кг').hasMatch(size)) {
    final g = _leadingFloat(size);
    return (!g.isNaN && g != 0 && g <= 120) ? Shape.bar : Shape.box;
  }
  if (RegExp(r'\b\d+(\.\d+)?\s*(kg|кг)\b').hasMatch(size)) return Shape.bag;
  return Shape.box;
}

/// Width, height, depth in metres. Bottles and cartons scale with their volume.
List<double> dimsOf(Shape shape, Product p) {
  double litres() {
    final m = RegExp(r'([\d.,]+)\s*(l|ml|л|мл|litr)').firstMatch(p.size.toLowerCase());
    if (m == null) return 1;
    final v = _leadingFloat(m[1]!.replaceFirst(',', '.'));
    if (v.isNaN) return double.nan;
    return m[2] == 'ml' || m[2] == 'мл' ? v / 1000 : v;
  }

  final l = litres();
  final k = math.pow((l.isNaN ? 0.2 : l).clamp(0.2, 2.5), 1 / 3).toDouble();
  switch (shape) {
    case Shape.bottle:
      return [0.085 * k, 0.27 * k, 0.085 * k];
    case Shape.carton:
      return [0.075 * k, 0.2 * k, 0.075 * k];
    case Shape.bag:
      return [0.16, 0.25, 0.085];
    case Shape.bar:
      return [0.1, 0.17, 0.028];
    case Shape.loaf:
      return [0.25, 0.1, 0.12];
    case Shape.flat:
      return [0.24, 0.045, 0.24];
    case Shape.fruit:
      return [0.085, 0.085, 0.085];
    case Shape.tray:
      return [0.24, 0.06, 0.17];
    case Shape.cake:
      return [0.24, 0.12, 0.24];
    case Shape.box:
      return [0.16, 0.22, 0.06];
  }
}

// ---- colours ----
/// CSS hsl(): h in degrees, s and l in percent.
Color hsl(num h, num s, num l) =>
    HSLColor.fromAHSL(1, (h % 360).toDouble(), (s / 100).clamp(0, 1).toDouble(), (l / 100).clamp(0, 1).toDouble()).toColor();

Color productColor(Product p) {
  final h = hash(p.name + p.brand);
  return hsl(h % 360, 48 + _jsMod(_sar(h, 9), 30), 34 + _jsMod(_sar(h, 15), 16));
}

const _fruit = <(List<String>, int, double)>[
  (['banan', 'банан'], 0xf1cf3b, 1.9),
  // Tajik names
  (['анор', 'anor', 'pomegran', 'гранат'], 0xa3192a, 1.15),
  (['зардолу', 'apricot', "o'rik", 'курага'], 0xe39a3a, 0.7),
  (['мавиз', 'raisin', 'изюм'], 0x3b1f22, 0.45),
  (['бодом', 'almond', 'миндал'], 0xb98a5c, 0.5),
  (['чормағз', 'walnut', 'орех'], 0x8a6a45, 0.85),
  (['санҷид', 'jida'], 0xa86a3a, 0.55),
  (['ангур'], 0x6d2f6d, 1),
  (['себ'], 0xc62a2f, 1),
  (['лимӯ'], 0xf4d63a, 1.15),
  (['харбуз'], 0xe3c360, 2.2),
  (['пиёз'], 0xc99a52, 1),
  (['апелсин'], 0xf08a1c, 1),
  (['хурмо', 'persimmon', 'хурма'], 0xe8701a, 1),
  (['нок'], 0xc5c447, 1.2),
  (['бодиринг'], 0x3e8a30, 1.8),
  (['сабзӣ'], 0xe8772a, 2.2),
  (['қаламфур'], 0xd43b22, 1.1),
  (['карам'], 0xa9c97a, 2.3),
  (['olma', 'apple', 'яблок'], 0xc62a2f, 1),
  (['pomidor', 'tomat', 'помидор'], 0xd9372a, 1),
  (['bodring', 'cucumber', 'огур'], 0x3e8a30, 1.8),
  (['kartosh', 'potato', 'картоф'], 0xb58a55, 1.15),
  (['apelsin', 'orange', 'апельс', 'mandarin', 'мандарин'], 0xf08a1c, 1),
  (['limon', 'lemon', 'лимон'], 0xf4d63a, 1.15),
  (['uzum', 'grape', 'виноград'], 0x6d2f6d, 1),
  (['piyoz', 'onion', 'лук'], 0xc99a52, 1),
  (['sabzi', 'carrot', 'морков'], 0xe8772a, 2.2),
  (['nok', 'pear', 'груш'], 0xc5c447, 1.2),
  (['kivi', 'kiwi', 'киви'], 0x8a6a3a, 1),
  (['tarvuz', 'water', 'арбуз'], 0x2f6b2a, 2.4),
  (['qovun', 'melon', 'дын'], 0xe3c360, 2.2),
  (['shaftoli', 'peach', 'персик'], 0xf2a065, 1),
  (['gilos', 'cherr', 'череш', 'вишн'], 0x9c1b2a, 0.6),
  (['qalampir', 'pepper', 'перец'], 0xd43b22, 1.1),
  (['karam', 'cabbage', 'капуст'], 0xa9c97a, 2.3),
];

({Color color, double scale}) fruitLook(Product p) {
  final n = p.name.toLowerCase();
  for (final (words, color, scale) in _fruit) {
    if (_has(n, words)) return (color: Color(0xFF000000 | color), scale: scale);
  }
  final h = hash(p.name);
  return (color: hsl(const [5, 30, 50, 95, 120][h % 5], 60, 45), scale: 1);
}

// ---- drawing helpers (a small part of the canvas 2D API) ----
const _font = 'Rubik';

TextStyle rubik(double size, {int weight = 400, bool italic = false, Color color = const Color(0xFF2B2829)}) => TextStyle(
      fontFamily: _font,
      fontFamilyFallback: const ['Segoe UI', 'Roboto', 'sans-serif'],
      fontSize: size,
      fontWeight: FontWeight.values[((weight / 100).round() - 1).clamp(0, 8)],
      fontVariations: [ui.FontVariation('wght', weight.toDouble())],
      fontStyle: italic ? FontStyle.italic : FontStyle.normal,
      color: color,
      height: 1.0,
    );

TextPainter _tp(String s, TextStyle st) => TextPainter(text: TextSpan(text: s, style: st), textDirection: TextDirection.ltr)..layout();

double measure(String s, TextStyle st) => _tp(s, st).width;

enum Align { left, center, right }

enum Base { middle, alphabetic }

/// canvas.fillText: text squeezed to maxW like the browser does.
void fillText(Canvas c, String s, double x, double y, TextStyle st, {Align align = Align.left, Base base = Base.middle, double? maxW}) {
  final tp = _tp(s, st);
  final k = (maxW != null && tp.width > maxW && tp.width > 0) ? maxW / tp.width : 1.0;
  final w = tp.width * k;
  final dx = align == Align.left ? x : align == Align.center ? x - w / 2 : x - w;
  final top = base == Base.middle ? y - tp.height / 2 : y - tp.computeDistanceToActualBaseline(TextBaseline.alphabetic);
  c.save();
  c.translate(dx, top);
  c.scale(k, 1);
  tp.paint(c, Offset.zero);
  c.restore();
}

List<String> _wrap(String text, double maxW, TextStyle st, int maxLines) {
  final words = text.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
  final lines = <String>[];
  var cur = '';
  for (final w in words) {
    final next = cur.isEmpty ? w : '$cur $w';
    if (measure(next, st) <= maxW || cur.isEmpty) {
      cur = next;
    } else {
      lines.add(cur);
      cur = w;
    }
  }
  if (cur.isNotEmpty) lines.add(cur);
  if (lines.length > maxLines) {
    lines.removeRange(maxLines, lines.length);
    lines[maxLines - 1] = '${lines[maxLines - 1]}…';
  }
  return lines;
}

/// Fits text in a box: tries smaller sizes until it fits in maxLines.
double fitText(Canvas c, String text, double x, double y, double maxW, double maxH,
    {required double size, double min = 10, int weight = 600, bool italic = false, int lines = 3, Align align = Align.center, Color color = const Color(0xFF2B2829)}) {
  var sz = size;
  var out = <String>[];
  late TextStyle st;
  for (; sz >= min; sz -= 2) {
    st = rubik(sz, weight: weight, italic: italic, color: color);
    out = _wrap(text, maxW, st, 99);
    final widest = out.isEmpty ? 0.0 : out.map((l) => measure(l, st)).reduce(math.max);
    if (out.length <= lines && out.length * sz * 1.1 <= maxH && widest <= maxW) break;
  }
  if (sz < min) {
    sz = min;
    st = rubik(sz, weight: weight, italic: italic, color: color);
  }
  if (out.length > lines) out = _wrap(text, maxW, st, lines);
  final lh = sz * 1.1;
  final top = y - ((out.length - 1) * lh) / 2;
  for (var i = 0; i < out.length; i++) {
    fillText(c, out[i], x, top + i * lh, st, align: align, maxW: maxW);
  }
  return sz;
}

Paint _p(Color c) => Paint()..color = c..isAntiAlias = true;
void _rect(Canvas c, double x, double y, double w, double h, Color col) => c.drawRect(Rect.fromLTWH(x, y, w, h), _p(col));
void _rrect(Canvas c, double x, double y, double w, double h, double r, Paint p) =>
    c.drawRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(r)), p);
void _ellipse(Canvas c, double cx, double cy, double rx, double ry, double rot, Paint p) {
  c.save();
  c.translate(cx, cy);
  c.rotate(rot);
  c.drawOval(Rect.fromCenter(center: Offset.zero, width: rx * 2, height: ry * 2), p);
  c.restore();
}

const ink = Color(0xFF2B2829);
const paper = Color(0xFFFFFDF8);
const red = Color(0xFFD8232A);
const yellow = Color(0xFFFFDF3A);
const band = Color(0xFFFFE36B);

/// Runs a drawing into an image of the given size.
ui.Image raster(int w, int h, void Function(Canvas c) draw) {
  final rec = ui.PictureRecorder();
  final c = Canvas(rec, Rect.fromLTWH(0, 0, w.toDouble(), h.toDouble()));
  draw(c);
  final pic = rec.endRecording();
  final img = pic.toImageSync(w, h);
  pic.dispose();
  return img;
}

// ---- product label: the printed front of a pack ----
void drawLabel(Canvas c, Product p, double x, double y, double w, double h) {
  // colour gradient, brand band, emblem, a white wave with the name, size badge,
  // then gloss and edge shading so the pack reads as a printed 3D box
  final hsh = hash(p.sku + p.name);
  final hue = hash(p.name + p.brand) % 360;
  final sat = 52 + _jsMod(_sar(hsh, 9), 28);
  final lit = 36 + _jsMod(_sar(hsh, 15), 14);
  final accent = _jsMod(hue + 150 + _jsMod(_sar(hsh, 4), 60), 360);
  final style = hsh % 3;
  c.save();
  c.clipRect(Rect.fromLTWH(x, y, w, h));
  c.drawRect(
    Rect.fromLTWH(x, y, w, h),
    Paint()
      ..shader = ui.Gradient.linear(Offset(x, y), Offset(x, y + h), [hsl(hue, sat, lit + 12), hsl(hue, sat, lit), hsl(hue, sat + 4, lit - 12)], const [0, 0.55, 1]),
  );
  // fine diagonal print pattern
  final pat = Paint()
    ..color = const Color(0x12FFFFFF)
    ..strokeWidth = math.max(1, w * 0.012);
  for (var k = 0.0; k < w + h; k += w * 0.11) {
    c.drawLine(Offset(x + k, y), Offset(x + k - h * 0.5, y + h), pat);
  }
  // brand band
  final bandY = y + h * 0.04;
  final bandH = h * 0.17;
  _rect(c, x, bandY, w, bandH, style == 1 ? const Color(0xFFFFFAF0) : hsl(hue, sat, math.max(12, lit - 20)));
  _rect(c, x, bandY + bandH, w, h * 0.012, hsl(accent, 80, 55));
  if (p.brand.isNotEmpty) {
    fitText(c, p.brand.toUpperCase(), x + w / 2, bandY + bandH / 2, w * 0.86, bandH * 0.8,
        size: (w * 0.18).roundToDouble(), min: 8, weight: 800, italic: true, lines: 1,
        color: style == 1 ? hsl(hue, sat, math.max(18, lit - 10)) : const Color(0xFFFFFFFF));
  }
  // emblem: a lit disc with a ring
  final ex = x + w * (style == 2 ? 0.3 : 0.7);
  final ey = y + h * 0.36;
  final er = w * 0.19;
  c.drawCircle(
    Offset(ex, ey),
    er,
    Paint()
      ..shader = ui.Gradient.radial(Offset(ex, ey), er, [hsl(accent, 90, 78), hsl(accent, 75, 46)], null, TileMode.clamp, null,
          Offset(ex - er * 0.3, ey - er * 0.3), er * 0.1),
  );
  c.drawCircle(Offset(ex, ey), er * 1.18, Paint()
    ..color = const Color(0xBFFFFFFF)
    ..style = PaintingStyle.stroke
    ..strokeWidth = math.max(1.5, w * 0.02));
  // white wave with the name
  final wy = y + h * 0.5;
  c.drawPath(
    Path()
      ..moveTo(x, wy + h * 0.03)
      ..cubicTo(x + w * 0.35, wy - h * 0.05, x + w * 0.65, wy + h * 0.06, x + w, wy - h * 0.01)
      ..lineTo(x + w, wy + h * 0.25)
      ..cubicTo(x + w * 0.65, wy + h * 0.3, x + w * 0.35, wy + h * 0.2, x, wy + h * 0.27)
      ..close(),
    _p(const Color(0xFFFFFDF7)),
  );
  fitText(c, p.name, x + w / 2, wy + h * 0.13, w * 0.84, h * 0.19, size: (w * 0.16).roundToDouble(), min: 8, weight: 700, lines: 3, color: hsl(hue, 45, 20));
  // size badge
  if (p.size.isNotEmpty) {
    final st = rubik((w * 0.12).roundToDouble(), weight: 800, color: const Color(0xFFFFFFFF));
    final tw = measure(p.size, st) + w * 0.14;
    _rrect(c, x + w / 2 - tw / 2, y + h * 0.82, tw, h * 0.1, h * 0.05, _p(hsl(accent, 80, 50)));
    fillText(c, p.size, x + w / 2, y + h * 0.872, st, align: Align.center);
  }
  // gloss streak and darker edges
  c.drawRect(
    Rect.fromLTWH(x, y, w, h),
    Paint()
      ..shader = ui.Gradient.linear(Offset(x, 0), Offset(x + w, 0), const [
        Color(0x47000000), Color(0x00000000), Color(0x29FFFFFF), Color(0x00FFFFFF), Color(0x00000000), Color(0x4D000000),
      ], const [0, 0.08, 0.16, 0.26, 0.9, 1]),
  );
  c.restore();
}

/// Clear water bottles get a see-through material.
bool isWater(Product p) => _has('${p.name} ${p.brand}'.toLowerCase(), ['suv', 'water', 'вода', 'hydro', 'об ', 'оби ']);

/// Label texture for a pack face: 128×256, or 256×256 for bottles and trays.
({int w, int h, void Function(Canvas) draw}) labelArt(Product p, Shape shape) {
  if (shape == Shape.bottle) return (w: 256, h: 256, draw: (c) => drawBottle(c, p));
  if (shape == Shape.tray) return (w: 256, h: 256, draw: (c) => drawTray(c, p));
  return (w: 128, h: 256, draw: (c) => drawLabel(c, p, 0, 0, 128, 256));
}

/// Wraps all the way round a bottle: liquid, label in the middle, cap at the top.
void drawBottle(Canvas c, Product p) {
  final n = '${p.name} ${p.brand}'.toLowerCase();
  final liquid = _has(n, ['cola', 'кола', 'pepsi'])
      ? const Color(0xFF3A1A10)
      : isWater(p)
          ? const Color(0x61C8E8F6)
          : _has(n, ['sharbat', 'juice', 'сок', 'нектар'])
              ? const Color(0xFFF3A430)
              : _has(n, ['yogʻ', "yog'", 'oil', 'масло'])
                  ? const Color(0xFFE8C23C)
                  : productColor(p);
  _rect(c, 0, 0, 256, 256, liquid);
  // round-bottle shading: dark sides, bright highlight
  c.drawRect(
    const Rect.fromLTWH(0, 0, 256, 256),
    Paint()
      ..shader = ui.Gradient.linear(Offset.zero, const Offset(256, 0), const [
        Color(0x59000000), Color(0x59FFFFFF), Color(0x00FFFFFF), Color(0x1FFFFFFF), Color(0x00000000), Color(0x59000000),
      ], const [0, 0.12, 0.2, 0.62, 0.7, 1]),
  );
  drawLabel(c, p, 0, 256 * 0.3, 256, 256 * 0.4);
  _rect(c, 0, 0, 256, 256 * 0.075, _has(n, ['cola', 'кола']) ? red : const Color(0xFF2B6FB3));
}

void drawTray(Canvas c, Product p) {
  _rect(c, 0, 0, 256, 256, const Color(0xFF1F1F22));
  final n = p.name.toLowerCase();
  final meat = _has(n, ['tovuq', 'chicken', 'кур'])
      ? const Color(0xFFE9B48F)
      : _has(n, ['baliq', 'fish', 'рыб'])
          ? const Color(0xFFD9A08A)
          : const Color(0xFFA8312F);
  _ellipse(c, 128, 128, 104, 96, 0.2, _p(meat));
  final stroke = Paint()
    ..color = const Color(0x8CFFF0E6)
    ..style = PaintingStyle.stroke
    ..strokeWidth = 6
    ..isAntiAlias = true;
  for (var i = 0; i < 5; i++) {
    c.drawPath(
      Path()
        ..moveTo(40.0 + i * 40, 60.0 + ((i * 37) % 50))
        ..quadraticBezierTo(90.0 + i * 20, 130, 60.0 + i * 38, 200),
      stroke,
    );
  }
  _rect(c, 0, 0, 256, 70, const Color(0x2EFFFFFF));
  _rrect(c, 150, 170, 96, 70, 8, _p(const Color(0xFFFFFFFF)));
  fitText(c, p.name, 198, 196, 86, 36, size: 16, min: 9, weight: 700, lines: 2);
  fillText(c, money(p.price), 198, 228, rubik(15, weight: 800, color: red), align: Align.center, base: Base.alphabetic);
}

// ---- thumbnail for the interface (128×128) ----
final _thumbs = <String, ui.Image>{};

void _shadowed(Canvas c, Path path, Color color) {
  c.drawPath(
    path.shift(const Offset(0, 3)),
    Paint()
      ..color = const Color(0x47140A05)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 3),
  );
  c.drawPath(path, _p(color));
}

void drawThumb(Canvas c, Product p, Shape shape) {
  const S = 128.0;
  switch (shape) {
    case Shape.fruit:
      final look = fruitLook(p);
      final spots = look.scale > 1.6 ? const [(40.0, 70.0), (70.0, 62.0), (94.0, 76.0)] : const [(44.0, 76.0), (84.0, 76.0), (64.0, 50.0)];
      for (final (x, y) in spots) {
        final path = Path();
        if (look.scale > 1.6) {
          path.addPath(
            Path()..addOval(Rect.fromCenter(center: Offset.zero, width: 26, height: 68)),
            Offset.zero,
            matrix4: (Matrix4Helper.translateRotate(x, y, -0.5)),
          );
        } else {
          path.addOval(Rect.fromCircle(center: Offset(x, y), radius: 26));
        }
        _shadowed(c, path, look.color);
        c.drawCircle(Offset(x - 8, y - 9), 6, _p(const Color(0x59FFFFFF)));
      }
    case Shape.bottle:
      final path = Path()
        ..moveTo(54, 8)
        ..lineTo(74, 8)
        ..lineTo(74, 26)
        ..quadraticBezierTo(92, 34, 92, 52)
        ..lineTo(92, 116)
        ..quadraticBezierTo(92, 122, 86, 122)
        ..lineTo(42, 122)
        ..quadraticBezierTo(36, 122, 36, 116)
        ..lineTo(36, 52)
        ..quadraticBezierTo(36, 34, 54, 26)
        ..close();
      _shadowed(c, path, ink);
      c.save();
      c.clipPath(path);
      c.translate(36, 8);
      c.scale(56 / 256, 114 / 256);
      drawBottle(c, p);
      c.restore();
    case Shape.loaf:
    case Shape.flat:
      final body = Path()
        ..addOval(shape == Shape.flat
            ? Rect.fromCenter(center: const Offset(64, 70), width: 108, height: 92)
            : Rect.fromCenter(center: const Offset(64, 70), width: 112, height: 60));
      _shadowed(c, body, const Color(0xFFC98A4A));
      if (shape == Shape.flat) {
        c.drawOval(Rect.fromCenter(center: const Offset(64, 70), width: 60, height: 50), _p(const Color(0xFFE2B47A)));
        for (var i = 0; i < 9; i++) {
          _rect(c, 48.0 + (i % 3) * 14, 56.0 + (i ~/ 3) * 12, 3, 3, const Color(0xFF9A6430));
        }
      } else {
        for (var i = 0; i < 4; i++) {
          _ellipse(c, 30.0 + i * 22, 62, 4, 14, 0.6, _p(const Color(0xFFA86A32)));
        }
      }
    case Shape.tray:
      c.save();
      c.translate(8, 24);
      c.scale(112 / 256, 84 / 256);
      drawTray(c, p);
      c.restore();
    case Shape.cake:
      c.save();
      c.translate(14, 66);
      c.scale(100 / 512, 34 / 128);
      drawCakeSide(c, p);
      c.restore();
      c.save();
      c.clipPath(Path()..addOval(Rect.fromCenter(center: const Offset(64, 66), width: 100, height: 44)));
      c.translate(14, 44);
      c.scale(100 / 256, 44 / 256);
      drawCakeTop(c, p);
      c.restore();
    default:
      final (w, h) = shape == Shape.bar
          ? (52.0, 96.0)
          : shape == Shape.carton
              ? (50.0, 108.0)
              : shape == Shape.bag
                  ? (70.0, 104.0)
                  : (74.0, 104.0);
      final x = (S - w) / 2;
      final y = S - h - 8;
      final r = shape == Shape.bag ? 12.0 : 4.0;
      final body = Path()..addRRect(RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(r)));
      _shadowed(c, body, productColor(p));
      c.save();
      c.clipPath(body);
      drawLabel(c, p, x, y, w, h);
      if (shape == Shape.carton) _rect(c, x, y, w, 10, const Color(0x2E000000));
      c.restore();
  }
}

ui.Image thumb(Product p, Shape shape) {
  final key = '${p.id}:${p.name}:${p.size}:${p.price}';
  return _thumbs[key] ??= raster(128, 128, (c) => drawThumb(c, p, shape));
}

// ---- shelf price tag (256×128) ----
class TagText {
  final String cur, unitKg, sale, out;
  const TagText({required this.cur, required this.unitKg, required this.sale, required this.out});
}

void drawTag(Canvas c, Product p, TagText tx) {
  const W = 256.0;
  const H = 128.0;
  final sale = p.sale;
  _rect(c, 0, 0, W, H, sale ? yellow : paper);
  var top = 6.0;
  if (sale) {
    _rect(c, 0, 0, W, 26, red);
    final pct = ((1 - p.price / p.oldPrice!) * 100).round();
    fillText(c, '${tx.sale}  −$pct%', 10, 14, rubik(18, weight: 800, italic: true, color: const Color(0xFFFFFFFF)));
    top = 30;
  }
  fitText(c, '${p.name}${p.size.isNotEmpty ? ' · ${p.size}' : ''}', 10, top + 16, W - 20, 30,
      size: 16, min: 10, weight: 500, lines: 2, align: Align.left, color: const Color(0xFF4A4240));
  // the price
  final big = money(p.price);
  final bigSt = rubik(50, weight: 800, italic: true, color: p.stock > 0 ? ink : const Color(0xFF9A8F86));
  final bw = measure(big, bigSt);
  final scale = math.min(1.0, (W - 86) / bw);
  c.save();
  c.translate(10, H - 14);
  c.scale(scale, 1);
  fillText(c, big, 0, 0, bigSt, base: Base.alphabetic);
  c.restore();
  final unit = p.unit == 'kg' ? '${tx.cur}/${tx.unitKg}' : tx.cur;
  fillText(c, unit, 14 + bw * scale, H - 16, rubik(15, weight: 600, color: const Color(0xFF4A4240)), base: Base.alphabetic);
  if (sale) {
    final old = money(p.oldPrice!);
    final st = rubik(18, weight: 600, italic: true, color: const Color(0xFF4A4240));
    fillText(c, old, W - 10, H - 46, st, align: Align.right, base: Base.alphabetic);
    final ow = measure(old, st);
    c.drawLine(Offset(W - 12 - ow, H - 50), const Offset(W - 8, H - 56), Paint()
      ..color = red
      ..strokeWidth = 3);
  }
  if (p.stock <= 0) {
    _rect(c, W - 120, H - 34, 112, 24, ink);
    fillText(c, tx.out, W - 64, H - 17, rubik(14, weight: 700, color: const Color(0xFFFFFFFF)),
        align: Align.center, base: Base.alphabetic, maxW: 104);
  }
  c.drawRect(const Rect.fromLTWH(1, 1, W - 2, H - 2), Paint()
    ..color = const Color(0x40000000)
    ..style = PaintingStyle.stroke
    ..strokeWidth = 2);
}

// ---- department sign ----
void drawSign(Canvas c, double W, double H, String text, Color color, String num) {
  _rrect(c, 0, 0, W, H, 18, _p(paper));
  _rrect(c, 0, 0, H, H, 18, _p(color));
  _rect(c, H - 20, 0, 20, H, color);
  fillText(c, num, H / 2, H / 2 + 4, rubik(H * 0.55, weight: 800, italic: true, color: const Color(0xFFFFFFFF)), align: Align.center);
  fitText(c, text, H + (W - H) / 2, H / 2 + 2, W - H - 40, H * 0.8,
      size: (H * 0.42).roundToDouble(), min: 20, weight: 800, italic: true, lines: 2);
  final a = atlasImg;
  if (a == null) {
    _rect(c, H, H - 12, W - H, 12, color);
  } else {
    drawAtlas(c, Rect.fromLTWH(H, H - H * 0.13, W - H - 8, H * 0.13), H * 0.5);
  }
}

/// The woven atlas (adras) silk pattern, loaded once before the store is built.
ui.Image? atlasImg;

/// Fills [r] with atlas silk; [tile] is the width of one repeat.
void drawAtlas(Canvas c, Rect r, double tile) {
  final img = atlasImg;
  if (img == null) return;
  final k = tile / img.width;
  c.drawRect(
      r,
      Paint()
        ..shader = ui.ImageShader(img, TileMode.repeated, TileMode.repeated,
            Float64List.fromList([k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1, 0, r.left, r.top, 0, 1])));
}

/// The end panel of a shelf (256×960): the department's colour, number and name over atlas silk.
void drawEndPanel(Canvas c, String text, Color color, String num) {
  const W = 256.0;
  const H = 960.0;
  const foot = 200.0;
  final hs = HSLColor.fromColor(color);
  Color shade(double l) => hs.withLightness(l).withSaturation(math.min(hs.saturation, 0.72)).toColor();
  c.drawRect(const Rect.fromLTWH(0, 0, W, H),
      Paint()..shader = ui.Gradient.linear(Offset.zero, const Offset(0, H), [shade(math.min(hs.lightness, 0.46)), shade(math.min(hs.lightness, 0.46) * 0.62)]));
  drawAtlas(c, const Rect.fromLTWH(0, H - foot, W, foot), 128);
  _rect(c, 0, H - foot - 8, W, 8, const Color(0xFFF6B512));
  _ellipse(c, W / 2, 118, 82, 82, 0, _p(paper));
  fillText(c, num, W / 2, 124, rubik(96, weight: 800, italic: true, color: shade(0.3)), align: Align.center);
  c.save();
  c.translate(W / 2, 226 + (H - foot - 250) / 2);
  c.rotate(-math.pi / 2);
  fitText(c, text, 0, 4, H - foot - 270, 190, size: 92, min: 30, weight: 800, lines: 2, color: paper);
  c.restore();
}

/// The customer's side of a till screen (320×224).
void drawTillScreen(Canvas c, String hello) {
  c.drawRect(const Rect.fromLTWH(0, 0, 320, 224),
      Paint()..shader = ui.Gradient.linear(Offset.zero, const Offset(320, 224), const [Color(0xFF322F78), Color(0xFF17163F)]));
  fillText(c, 'Paykar.tj', 160, 84, rubik(56, weight: 800, italic: true, color: const Color(0xFFF6B512)), align: Align.center);
  fitText(c, hello, 160, 142, 280, 40, size: 28, min: 14, weight: 600, lines: 1, color: paper);
  drawAtlas(c, const Rect.fromLTWH(0, 188, 320, 36), 64);
}

/// A red board with white italic letters (store name, "KASSA").
void drawBoard(Canvas c, double W, double H, String text, {Color bg = red, Color fg = const Color(0xFFFFFFFF), String? bandText, Color bandBg = band, Color bandFg = const Color(0xFFC01C14)}) {
  _rect(c, 0, 0, W, H, bg);
  final bh = bandText != null ? H * 0.28 : 0.0;
  fitText(c, text, W / 2, (H - bh) / 2 + 2, W * 0.9, (H - bh) * 0.85,
      size: ((H - bh) * 0.7).roundToDouble(), min: 14, weight: 800, italic: true, lines: 1, color: fg);
  if (bandText != null) {
    _rect(c, 0, H - bh, W, bh, bandBg);
    fitText(c, bandText, W / 2, H - bh / 2, W * 0.9, bh * 0.8,
        size: (bh * 0.6).roundToDouble(), min: 10, weight: 700, italic: true, lines: 1, color: bandFg);
  }
}

/// Sale poster on the wall (512×768).
void drawPoster(Canvas c, Product p, Shape shape, String title, String cur) {
  const W = 512.0;
  const H = 768.0;
  _rect(c, 0, 0, W, H, red);
  fitText(c, title, W / 2, 50, W - 40, 70, size: 60, weight: 800, italic: true, lines: 1, color: const Color(0xFFFFFFFF));
  _ellipse(c, W / 2, H * 0.42, W * 0.38, H * 0.2, 0, _p(const Color(0xFFFFFFFF)));
  _rect(c, 0, H * 0.66, W, H * 0.34, band);
  fitText(c, p.name, W / 2, H * 0.72, W - 40, 50, size: 34, weight: 700, lines: 1);
  final pct = p.oldPrice != null ? ((1 - p.price / p.oldPrice!) * 100).round() : 0;
  fillText(c, money(p.price), W / 2, H * 0.86, rubik(74, weight: 800, italic: true, color: const Color(0xFFC01C14)),
      align: Align.center, base: Base.alphabetic);
  fillText(c, '$cur${pct != 0 ? '   −$pct%' : ''}', W / 2, H * 0.95, rubik(24, weight: 600), align: Align.center, base: Base.alphabetic);
  c.save();
  c.translate(W / 2 - 110, H * 0.42 - 110);
  c.scale(220 / 128);
  drawThumb(c, p, shape);
  c.restore();
}

/// Floor: terracotta tiles, 4×4 tiles per image, each a little different, with light grout.
void drawFloor(Canvas c) {
  const N = 4;
  const S = 1024.0;
  const T = S / N;
  var seed = 11;
  double rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }

  _rect(c, 0, 0, S, S, const Color(0xFFB3A397));
  for (var i = 0; i < N; i++) {
    for (var j = 0; j < N; j++) {
      final l = 35 + rnd() * 5;
      final hue = 14 + rnd() * 5;
      c.drawRect(
        Rect.fromLTWH(i * T + 3, j * T + 3, T - 6, T - 6),
        Paint()
          ..shader = ui.Gradient.linear(Offset(i * T, j * T), Offset((i + 1) * T, (j + 1) * T), [hsl(hue, 33, l + 3), hsl(hue + 2, 30, l - 3)]),
      );
      // clay speckle and worn patches
      for (var k = 0; k < 260; k++) {
        final v = rnd();
        final sz = 1 + rnd() * 3;
        _rect(c, i * T + 6 + rnd() * (T - 12), j * T + 6 + rnd() * (T - 12), sz, sz, v < 0.5 ? const Color(0x1A3C190A) : const Color(0x1AFFDCBE));
      }
      final cx = i * T + T * rnd();
      final cy = j * T + T * rnd();
      // radial highlight (the browser's two-circle gradient, approximated around its outer centre)
      c.drawRect(
        Rect.fromLTWH(i * T + 4, j * T + 4, T - 8, T - 8),
        Paint()
          ..shader = ui.Gradient.radial(Offset(i * T + T / 2, j * T + T / 2), T * 0.7, const [Color(0x1FFFE1C8), Color(0x00FFE1C8)], null,
              TileMode.clamp, null, Offset(cx, cy), 4),
      );
      // bevel
      _rect(c, i * T + 4, j * T + 4, T - 8, 3, const Color(0x2EFFEBD7));
      _rect(c, i * T + 4, (j + 1) * T - 7, T - 8, 3, const Color(0x2E280F05));
    }
  }
}

/// Graphite perforated steel for the shelf backs (128×128).
void drawPegboard(Canvas c) {
  c.drawRect(const Rect.fromLTWH(0, 0, 128, 128),
      Paint()..shader = ui.Gradient.linear(Offset.zero, const Offset(0, 128), const [Color(0xFF45484F), Color(0xFF3A3C42)]));
  for (var i = 0; i < 8; i++) {
    for (var j = 0; j < 8; j++) {
      c.drawCircle(Offset(8.0 + i * 16, 8.0 + j * 16), 2.4, _p(const Color(0xFF1D1E22)));
      _rect(c, 6.0 + i * 16, 10.5 + j * 16, 4, 1, const Color(0x14FFFFFF));
    }
  }
}

double Function() _lcg(int seed) {
  var s = seed;
  return () {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

enum Skin { smooth, pored, striped }

/// Which skin a fruit gets: citrus is pored, melons striped, the rest smooth.
Skin skinOf(Product p) {
  final n = p.name.toLowerCase();
  if (_has(n, ['limon', 'lemon', 'лимон', 'лимӯ', 'apelsin', 'orange', 'апельс', 'mandarin', 'мандарин'])) return Skin.pored;
  if (_has(n, ['tarvuz', 'арбуз', 'qovun', 'melon', 'дын', 'харбуз', 'watermelon'])) return Skin.striped;
  return Skin.smooth;
}

/// Fruit skin (256×128): soft blotches, pores and a highlight; tinted per instance by colour.
void drawFruitSkin(Canvas c, Skin kind) {
  _rect(c, 0, 0, 256, 128, const Color(0xFFFFFFFF));
  final rnd = _lcg(kind == Skin.pored ? 7 : kind == Skin.striped ? 3 : 5);
  for (var k = 0; k < 60; k++) {
    final x = rnd() * 256;
    final y = 10 + rnd() * 108;
    final r = 8 + rnd() * 26;
    final warm = rnd() < 0.5;
    c.drawRect(
      Rect.fromLTWH(x - r, y - r, r * 2, r * 2),
      Paint()
        ..shader = ui.Gradient.radial(Offset(x, y), r, [warm ? const Color(0x59FFE6A0) : const Color(0x2E783C28), const Color(0x00FFFFFF)]),
    );
  }
  if (kind == Skin.striped) {
    for (var i = 0; i < 16; i++) {
      _rect(c, i * 16 + rnd() * 4, 0, 4 + rnd() * 3, 128, const Color(0x59284614));
    }
  }
  final dots = kind == Skin.pored ? 900 : 260;
  for (var k = 0; k < dots; k++) {
    _rect(c, rnd() * 256, rnd() * 128, 1.4, 1.4, kind == Skin.pored ? const Color(0x385A3C0A) : const Color(0x80FFF5D2));
  }
  // darker near the stem and the bottom
  c.drawRect(
    const Rect.fromLTWH(0, 0, 256, 128),
    Paint()
      ..shader = ui.Gradient.linear(Offset.zero, const Offset(0, 128),
          const [Color(0x593C280A), Color(0x00000000), Color(0x00000000), Color(0x4D28140A)], const [0, 0.12, 0.88, 1]),
  );
}

({bool choc, bool berry}) _cakeKind(Product p) {
  final n = p.name.toLowerCase();
  return (choc: _has(n, ['шоколад', 'choco', 'прага', 'наполеон']), berry: _has(n, ['клубник', 'малин', 'berry', 'гелос', 'олу']));
}

/// A cake's side (512×128): cream with sponge layers and piping.
void drawCakeSide(Canvas c, Product p) {
  final k = _cakeKind(p);
  _rect(c, 0, 0, 512, 128, k.choc ? const Color(0xFF5A3020) : k.berry ? const Color(0xFFF6D3DC) : const Color(0xFFF7ECD8));
  for (final y in [40.0, 80.0]) {
    _rect(c, 0, y, 512, 10, k.choc ? const Color(0xFF2B140C) : const Color(0xFFE2B46A));
  }
  for (var i = 0; i < 32; i++) {
    for (final (y, r) in const [(8.0, 9.0), (120.0, 8.0)]) {
      c.drawCircle(
        Offset(i * 16 + 8, y),
        r,
        Paint()
          ..shader = ui.Gradient.radial(Offset(i * 16 + 8, y), r, [const Color(0xFFFFFAF0), k.choc ? const Color(0xFF7A4A30) : const Color(0xFFEAD9BD)],
              null, TileMode.clamp, null, Offset(i * 16 + 6, y - 3), 1),
      );
    }
  }
}

/// A cake's top (256×256): glaze, berries or rosettes round the rim, the name in script.
void drawCakeTop(Canvas c, Product p) {
  final k = _cakeKind(p);
  final glaze = k.choc ? const Color(0xFF3A1D12) : k.berry ? const Color(0xFFE05472) : const Color(0xFFF3E1BF);
  c.drawRect(
    const Rect.fromLTWH(0, 0, 256, 256),
    Paint()
      ..shader = ui.Gradient.radial(const Offset(128, 128), 128, [const Color(0xFFFFFFFF), glaze, glaze], const [0, 0.2, 1], TileMode.clamp, null,
          const Offset(110, 110), 10),
  );
  for (var i = 0; i < 12; i++) {
    final a = (i / 12) * math.pi * 2;
    final x = 128 + math.cos(a) * 92;
    final y = 128 + math.sin(a) * 92;
    c.drawCircle(Offset(x, y), 14, _p(const Color(0xFFFFF6EA)));
    c.drawCircle(Offset(x, y - 2), 7, _p(k.berry ? const Color(0xFFC8102E) : k.choc ? const Color(0xFFF1D9A8) : red));
  }
  c.save();
  c.translate(128, 128);
  c.rotate(-0.12);
  fitText(c, p.name, 0, 0, 150, 60, size: 26, min: 12, weight: 700, italic: true, lines: 2, color: k.choc ? const Color(0xFFF3E1BF) : const Color(0xFF5A2A18));
  c.restore();
}

/// Bread crust (256×128): golden-brown with lighter scores and a dusting of flour.
void drawCrust(Canvas c) {
  c.drawRect(const Rect.fromLTWH(0, 0, 256, 128),
      Paint()..shader = ui.Gradient.linear(Offset.zero, const Offset(0, 128), const [Color(0xFF8A4A1C), Color(0xFFC27A36), Color(0xFF8A4A1C)], const [0, 0.5, 1]));
  final rnd = _lcg(9);
  for (var i = 0; i < 5; i++) {
    final x = 30.0 + i * 48;
    _ellipse(c, x, 64, 9, 40, 0.5,
        Paint()..shader = ui.Gradient.linear(Offset(x - 10, 0), Offset(x + 10, 0), const [Color(0x00F0C88C), Color(0xD9F0C88C), Color(0x00F0C88C)], const [0, 0.5, 1]));
  }
  for (var k = 0; k < 500; k++) {
    final v = rnd();
    _rect(c, rnd() * 256, rnd() * 128, 1.5, 1.5, v < 0.6 ? const Color(0x59FFF5E1) : const Color(0x40461E05));
  }
}

/// The top of a round Tajik non (256×256): a glossy golden rim, a pale stamped centre, sesame.
void drawNonTop(Canvas c, bool sesame) {
  _rect(c, 0, 0, 256, 256, const Color(0xFF9A541E));
  c.drawCircle(
    const Offset(128, 128),
    128,
    Paint()
      ..shader = ui.Gradient.radial(const Offset(128, 128), 128, const [Color(0xFFE8C088), Color(0xFFDFAE6A), Color(0xFFB86A28), Color(0xFFC97C34), Color(0xFF8A4A1C)],
          const [0, 0.42, 0.55, 0.8, 1], TileMode.clamp, null, const Offset(128, 128), 30),
  );
  for (final (r, n) in const [(0.0, 1), (18.0, 8), (36.0, 14), (52.0, 20)]) {
    for (var i = 0; i < n; i++) {
      final a = (i / n) * math.pi * 2;
      c.drawCircle(Offset(128 + math.cos(a) * r, 128 + math.sin(a) * r), 2.6, _p(const Color(0x8C783C14)));
    }
  }
  final rnd = _lcg(4);
  if (sesame) {
    for (var k = 0; k < 160; k++) {
      final a = rnd() * math.pi * 2;
      final r = 70 + rnd() * 45;
      _ellipse(c, 128 + math.cos(a) * r, 128 + math.sin(a) * r, 3.2, 1.6, rnd() * 3, _p(const Color(0xFFF6E7C4)));
    }
  }
  c.drawRect(
    const Rect.fromLTWH(0, 0, 256, 256),
    Paint()
      ..shader = ui.Gradient.radial(const Offset(128, 128), 128, const [Color(0x00FFE6BE), Color(0x00FFE6BE), Color(0x40FFE6BE), Color(0x00FFE6BE)],
          const [0, 0.55, 0.75, 0.95], TileMode.clamp, null, const Offset(100, 90), 10),
  );
}

/// Brand plate on the trolley handle (512×96).
void drawBrandPlate(Canvas c, String name) {
  const W = 512.0;
  const H = 96.0;
  _rect(c, 0, 0, W, H, red);
  const r = H * 0.32;
  c.drawCircle(const Offset(H * 0.55, H / 2), r, _p(const Color(0xFFFFFFFF)));
  c.drawPath(
    Path()
      ..moveTo(H * 0.55 - r * 0.55, H / 2 - r * 0.2)
      ..lineTo(H * 0.55 + r * 0.55, H / 2 - r * 0.2)
      ..lineTo(H * 0.55 + r * 0.38, H / 2 + r * 0.45)
      ..lineTo(H * 0.55 - r * 0.38, H / 2 + r * 0.45)
      ..close(),
    Paint()
      ..color = red
      ..style = PaintingStyle.stroke
      ..strokeWidth = H * 0.06
      ..strokeJoin = StrokeJoin.round,
  );
  fitText(c, name, H * 1.1 + (W - H * 1.2) / 2, H / 2 + 2, W - H * 1.3, H * 0.8,
      size: (H * 0.62).roundToDouble(), min: 10, weight: 800, lines: 1, color: const Color(0xFFFFFFFF));
}

/// Soft dark gradient for fake shadows under shelves (64×64).
void drawShadow(Canvas c) {
  c.drawRect(
    const Rect.fromLTWH(0, 0, 64, 64),
    Paint()..shader = ui.Gradient.linear(Offset.zero, const Offset(0, 64), const [Color(0x73281910), Color(0x00281910)]),
  );
}

/// Lane number cube face (256×256).
void drawLaneNumber(Canvas c, int n) {
  _rect(c, 0, 0, 256, 256, red);
  fillText(c, '$n', 128, 140, rubik(170, weight: 800, italic: true, color: const Color(0xFFFFFFFF)), align: Align.center);
}

class Matrix4Helper {
  static Float64List translateRotate(double x, double y, double a) {
    final cs = math.cos(a), sn = math.sin(a);
    return Float64List.fromList([cs, sn, 0, 0, -sn, cs, 0, 0, 0, 0, 1, 0, x, y, 0, 1]);
  }
}
