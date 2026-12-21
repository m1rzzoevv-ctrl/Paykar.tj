import 'dart:math' as math;

import 'package:flutter/material.dart';

/// The shop's "atlas" world (DESIGN.md, web/src/shop/shop.css), so the panel
/// and the shop look like one place: night-indigo plates, saffron for the next
/// step, magenta for offers and counts, emerald for done, pale silk ground.
abstract final class Shop {
  static const indigo = Color(0xFF17163F);
  static const indigoRaised = Color(0xFF23215A);
  static const indigoHover = Color(0xFF322F78);
  static const indigoLine = Color(0xFF4A4690);
  static const onIndigo = Color(0xFFF4F1FF);
  static const onIndigoDim = Color(0xFFBCB6E2);

  static const magenta = Color(0xFFC8126A);
  static const magentaDeep = Color(0xFFA20D55);
  static const magentaBlush = Color(0xFFFDE4F0);

  static const saffron = Color(0xFFF6B512);
  static const saffronHover = Color(0xFFFFC331);
  static const saffronBlush = Color(0xFFFFF3CF);

  /// Saffron is too light for text: this is its readable dark.
  static const saffronDeep = Color(0xFF8A5A00);

  static const emerald = Color(0xFF0A8A59);
  static const emeraldBlush = Color(0xFFE2F6EC);

  static const silk = Color(0xFFFFFAFD);
  static const ground = Color(0xFFF6F1F5);
  static const line = Color(0xFFE8DCE5);
  static const rule = Color(0xFFD6C6D2);

  /// Field borders: dark enough to see (3:1 on white), still tinted.
  static const edge = Color(0xFF8F8399);
  static const ink = Color(0xFF1C1A33);
  static const dim = Color(0xFF5B5570);

  /// Department colours in category order, the same list as the shop's
  /// (DEPT_COLORS in web/src/store.ts): a category has one colour in both.
  static const departments = [
    Color(0xFF3F9D3A), Color(0xFF2F7FD0), Color(0xFFC9822B), Color(0xFFC23B3B), //
    Color(0xFF1D9AA8), Color(0xFFD0459A), Color(0xFF8A6B3D), Color(0xFF6A5ACD),
    Color(0xFFE0A400), Color(0xFF4C8C74), Color(0xFFB3542E), Color(0xFF567BB0),
    Color(0xFF8F3F8F), Color(0xFF5F8F2F), Color(0xFFA0522D), Color(0xFF2E6F8E),
  ];

  // Radii of the shop: fields 10, plates 12, panels 16, product cards 20, pills.
  static const field = 10.0;
  static const plate = 12.0;
  static const panel = 16.0;
  static const card = 20.0;

  static const shadow = Color(0x2917163F);

  /// The shop's one soft lift, indigo-tinted, for things that float.
  static const lift = [
    BoxShadow(color: Color(0x1417163F), offset: Offset(0, 1), blurRadius: 2),
    BoxShadow(color: Color(0x1417163F), offset: Offset(0, 8), blurRadius: 24),
  ];

  static const pill = StadiumBorder();

  /// Names and numbers: wide and geometric like the shop's Unbounded, which
  /// cannot be used here because it has no Tajik letters.
  static TextStyle title(double size, {Color color = indigo, FontWeight weight = FontWeight.w700}) => TextStyle(
        fontFamily: 'Montserrat',
        fontFamilyFallback: const ['Golos'],
        fontSize: size,
        fontWeight: weight,
        // Montserrat is one variable file whose own default is Thin: the weight
        // has to be set on its axis, or every title is drawn thin.
        fontVariations: [FontVariation('wght', weight.value.toDouble())],
        height: 1.15,
        letterSpacing: -0.02 * size,
        color: color,
      );

  /// Prices and counts: tabular, so columns of numbers line up.
  static TextStyle number(double size, {Color color = indigo}) =>
      title(size, color: color).copyWith(fontFeatures: const [FontFeature.tabularFigures()]);
}

ThemeData shopTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: Shop.indigo).copyWith(
    primary: Shop.indigo,
    onPrimary: Colors.white,
    primaryContainer: Shop.saffronBlush,
    onPrimaryContainer: Shop.indigo,
    secondary: Shop.saffron,
    onSecondary: Shop.indigo,
    secondaryContainer: Shop.saffronBlush,
    onSecondaryContainer: Shop.indigo,
    tertiary: Shop.magenta,
    onTertiary: Colors.white,
    error: Shop.magentaDeep,
    onError: Colors.white,
    errorContainer: Shop.magentaBlush,
    onErrorContainer: Shop.magentaDeep,
    surface: Colors.white,
    onSurface: Shop.ink,
    onSurfaceVariant: Shop.dim,
    surfaceTint: Colors.transparent,
    surfaceContainerLowest: Colors.white,
    surfaceContainerLow: Shop.silk,
    surfaceContainer: Shop.silk,
    surfaceContainerHigh: Shop.silk,
    surfaceContainerHighest: Shop.ground,
    outline: Shop.edge,
    outlineVariant: Shop.line,
    inverseSurface: Shop.indigo,
    onInverseSurface: Colors.white,
  );
  const label = TextStyle(fontFamily: 'Golos', fontSize: 15, fontWeight: FontWeight.w600, letterSpacing: 0.1);
  OutlineInputBorder field(Color color, double width) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(Shop.field),
        borderSide: BorderSide(color: color, width: width),
      );
  Color pressed(Set<WidgetState> s, Color normal, Color hover) =>
      s.contains(WidgetState.hovered) || s.contains(WidgetState.pressed) ? hover : normal;

  final base = ThemeData(colorScheme: scheme, fontFamily: 'Golos', scaffoldBackgroundColor: Shop.ground);
  return base.copyWith(
    hintColor: Shop.dim,
    dividerColor: Shop.line,
    textSelectionTheme: const TextSelectionThemeData(
      cursorColor: Shop.indigo,
      selectionColor: Color(0x80F6B512),
      selectionHandleColor: Shop.saffron,
    ),
    textTheme: base.textTheme
        .apply(bodyColor: Shop.ink, displayColor: Shop.ink)
        .copyWith(
          // Also the text of dropdown lists.
          titleMedium: const TextStyle(fontSize: 16, height: 1.3, fontWeight: FontWeight.w500, color: Shop.ink),
          bodyLarge: const TextStyle(fontSize: 16, height: 1.4, color: Shop.ink),
          bodyMedium: const TextStyle(fontSize: 15, height: 1.4, color: Shop.ink),
          bodySmall: const TextStyle(fontSize: 14, height: 1.4, color: Shop.dim),
          labelSmall: const TextStyle(fontSize: 13, height: 1.3, color: Shop.dim),
        )
        .apply(fontFamily: 'Golos')
        // After Golos is set for the rest, or it would replace Montserrat here.
        .copyWith(titleLarge: Shop.title(22)),
    appBarTheme: AppBarTheme(
      backgroundColor: Shop.indigo,
      foregroundColor: Shop.onIndigo,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: Shop.title(20, color: Colors.white),
    ),
    // The one next step: saffron, as in the shop.
    filledButtonTheme: FilledButtonThemeData(
      style: ButtonStyle(
        backgroundColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.disabled)
            ? Shop.line
            : pressed(s, Shop.saffron, Shop.saffronHover)),
        foregroundColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.disabled) ? Shop.dim : Shop.indigo),
        overlayColor: const WidgetStatePropertyAll(Colors.transparent),
        shape: const WidgetStatePropertyAll(Shop.pill),
        textStyle: const WidgetStatePropertyAll(label),
        minimumSize: const WidgetStatePropertyAll(Size(0, 46)),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 22)),
        elevation: const WidgetStatePropertyAll(0),
      ),
    ),
    // Everything else: a quiet pill with an indigo ring.
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: ButtonStyle(
        foregroundColor: const WidgetStatePropertyAll(Shop.indigo),
        backgroundColor: WidgetStateProperty.resolveWith((s) => pressed(s, Colors.white, Shop.ground)),
        overlayColor: const WidgetStatePropertyAll(Colors.transparent),
        side: WidgetStateProperty.resolveWith((s) => BorderSide(
              color: s.contains(WidgetState.disabled) ? Shop.line : Shop.indigo,
              width: 2,
            )),
        shape: const WidgetStatePropertyAll(Shop.pill),
        textStyle: const WidgetStatePropertyAll(label),
        minimumSize: const WidgetStatePropertyAll(Size(0, 46)),
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(horizontal: 20)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: Shop.indigo,
        shape: Shop.pill,
        textStyle: label,
        minimumSize: const Size(0, 40),
        padding: const EdgeInsets.symmetric(horizontal: 14),
      ),
    ),
    iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(foregroundColor: Shop.indigo)),
    floatingActionButtonTheme: const FloatingActionButtonThemeData(
      backgroundColor: Shop.saffron,
      foregroundColor: Shop.indigo,
      shape: Shop.pill,
      extendedTextStyle: label,
      elevation: 3,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      labelStyle: const TextStyle(color: Shop.dim),
      floatingLabelStyle: const TextStyle(color: Shop.indigo, fontWeight: FontWeight.w600),
      helperStyle: const TextStyle(fontSize: 13, color: Shop.dim),
      helperMaxLines: 2,
      errorMaxLines: 2,
      prefixIconColor: Shop.dim,
      suffixIconColor: Shop.dim,
      border: field(Shop.edge, 1.5),
      enabledBorder: field(Shop.edge, 1.5),
      disabledBorder: field(Shop.line, 1.5),
      focusedBorder: field(Shop.indigo, 2.4),
      errorBorder: field(Shop.magentaDeep, 1.5),
      focusedErrorBorder: field(Shop.magentaDeep, 2.4),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Shop.panel)),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      dragHandleColor: Shop.rule,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(Shop.panel))),
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: Colors.white,
      elevation: 6,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Shop.plate)),
      textStyle: const TextStyle(fontFamily: 'Golos', fontSize: 15, color: Shop.ink),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: Shop.indigo,
      contentTextStyle: const TextStyle(fontFamily: 'Golos', fontSize: 15, color: Colors.white),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Shop.plate)),
    ),
    // "Done / on" is emerald in the shop.
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? Colors.white : Shop.edge),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? Shop.emerald : Shop.ground),
      trackOutlineColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? Colors.transparent : Shop.edge),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: Shop.indigo,
      height: 68,
      iconTheme: WidgetStateProperty.resolveWith(
        (s) => IconThemeData(color: s.contains(WidgetState.selected) ? Shop.saffron : Shop.dim),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (s) => TextStyle(
          fontFamily: 'Golos',
          fontSize: 12,
          fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
          color: s.contains(WidgetState.selected) ? Shop.indigo : Shop.dim,
        ),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: SegmentedButton.styleFrom(
        backgroundColor: Colors.white,
        foregroundColor: Shop.ink,
        selectedBackgroundColor: Shop.indigo,
        selectedForegroundColor: Colors.white,
        side: const BorderSide(color: Shop.rule, width: 1.5),
        shape: Shop.pill,
        visualDensity: VisualDensity.compact,
      ),
    ),
    listTileTheme: const ListTileThemeData(iconColor: Shop.dim),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: Shop.indigo, linearTrackColor: Shop.line),
    tooltipTheme: TooltipThemeData(
      decoration: BoxDecoration(color: Shop.indigo, borderRadius: BorderRadius.circular(8)),
      textStyle: const TextStyle(fontFamily: 'Golos', fontSize: 13, color: Colors.white),
    ),
    scrollbarTheme: ScrollbarThemeData(
      thumbColor: const WidgetStatePropertyAll(Shop.rule),
      radius: const Radius.circular(8),
      thickness: const WidgetStatePropertyAll(6),
    ),
  );
}

/// A woven edge of atlas silk, drawn from the same seeded pattern as the shop's
/// /atlas.svg (web/scripts/atlas.mjs). Only on edges, never under text.
class AtlasBand extends StatelessWidget {
  const AtlasBand({super.key, this.height = 8, this.scale = 0.5});

  final double height;

  /// 0.5 is the shop's selvedge (a 48×80 tile); 1 is its cloth (96×160).
  final double scale;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: ClipRect(
          child: CustomPaint(size: Size(double.infinity, height), painter: AtlasPainter(scale)),
        ),
      );
}

/// Paints atlas cloth over the whole canvas.
class AtlasPainter extends CustomPainter {
  const AtlasPainter([this.scale = 1]);

  final double scale;

  static final List<(Path, Color)> _tile = _weave();
  static const _w = 96.0;
  static const _h = 160.0;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.clipRect(Offset.zero & size);
    final paint = Paint()..isAntiAlias = false;
    canvas.scale(scale);
    final w = size.width / scale;
    final h = size.height / scale;
    for (var y = 0.0; y < h; y += _h) {
      for (var x = 0.0; x < w; x += _w) {
        canvas
          ..save()
          ..translate(x, y)
          ..drawRect(const Rect.fromLTWH(0, 0, _w, _h), paint..color = const Color(0xFFC8126A));
        for (final (path, color) in _tile) {
          canvas.drawPath(path, paint..color = color);
        }
        canvas.restore();
      }
    }
  }

  @override
  bool shouldRepaint(AtlasPainter old) => old.scale != scale;

  /// The shapes of web/scripts/atlas.mjs, in its order and with its seed,
  /// so the wobble of every dyed edge is the same as in the shop.
  static List<(Path, Color)> _weave() {
    const row = 4.0;
    var seed = 7;
    double rnd() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 * 2 - 1;
    }

    Path stepped(double cx, double y0, double y1, double Function(double t) width, [double wobble = 2.2]) {
      final left = <Offset>[];
      final right = <Offset>[];
      for (var y = y0; y < y1; y += row) {
        final half = width((y - y0) / (y1 - y0));
        if (half <= 0.4) continue;
        final a = cx - half + rnd() * wobble;
        final b = cx + half + rnd() * wobble;
        left.addAll([Offset(a, y), Offset(a, y + row)]);
        right.addAll([Offset(b, y), Offset(b, y + row)]);
      }
      final points = [...left, ...right.reversed];
      final path = Path();
      for (final (i, p) in points.indexed) {
        i == 0 ? path.moveTo(p.dx, p.dy) : path.lineTo(p.dx, p.dy);
      }
      return path..close();
    }

    Path stripe(double cx, double half, double wobble) => stepped(cx, 0, _h, (_) => half, wobble);
    Path lozenge(double cx, double cy, double h, double half) {
      double f(double t) => half * math.pow(1 - (t * 2 - 1).abs(), 0.85);
      return Path()
        ..addPath(stepped(cx, cy - h / 2, cy + h / 2, f), Offset.zero)
        ..addPath(stepped(cx, cy - h / 2 - _h, cy + h / 2 - _h, f), Offset.zero)
        ..addPath(stepped(cx, cy - h / 2 + _h, cy + h / 2 + _h, f), Offset.zero);
    }

    const ind = Shop.indigo, saf = Shop.saffron, eme = Shop.emerald, silk = Color(0xFFFFF4F8);
    return [
      (stripe(4, 4.2, 1.2), ind),
      (stripe(4, 1, 0.6), silk),
      (lozenge(24, 40, 96, 13), saf),
      (lozenge(24, 40, 70, 7), eme),
      (lozenge(24, 40, 34, 2.6), silk),
      (stripe(48, 6.5, 2), eme),
      (stripe(48, 2, 1), ind),
      (lozenge(72, 120, 96, 13), silk),
      (lozenge(72, 120, 70, 7), ind),
      (lozenge(72, 120, 34, 2.6), saf),
      (stripe(92, 4.2, 1.2), saf),
    ];
  }
}

/// The shop's sign (web/index.html): a saffron basket on an indigo disc.
class ShopLogo extends StatelessWidget {
  const ShopLogo({super.key, this.size = 36});

  final double size;

  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: const _LogoPainter());
}

class _LogoPainter extends CustomPainter {
  const _LogoPainter();

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 32);
    canvas.drawCircle(const Offset(16, 16), 16, Paint()..color = Shop.indigo);
    final basket = Path()
      ..moveTo(7, 11)
      ..lineTo(25, 11)
      ..lineTo(22.6, 23)
      ..lineTo(9.4, 23)
      ..close()
      ..moveTo(11, 11)
      ..lineTo(15, 5)
      ..moveTo(21, 11)
      ..lineTo(17, 5);
    canvas.drawPath(
      basket,
      Paint()
        ..color = Shop.saffron
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_LogoPainter oldDelegate) => false;
}

/// "Paykar.tj" as on the shop's header.
class ShopName extends StatelessWidget {
  const ShopName({super.key, this.size = 26, this.color = Colors.white, this.tjColor = Shop.saffron});

  final double size;
  final Color color;
  final Color tjColor;

  @override
  Widget build(BuildContext context) => Text.rich(
        TextSpan(children: [
          const TextSpan(text: 'Paykar'),
          TextSpan(text: '.tj', style: TextStyle(color: tjColor)),
        ]),
        style: Shop.title(size, color: color, weight: FontWeight.w800).copyWith(height: 1),
      );
}
