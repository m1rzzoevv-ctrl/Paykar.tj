import 'package:flutter/material.dart';

/// Colours and shapes of the shop website (web/src/style.css), so the admin
/// panel and the shop look like one place.
abstract final class Shop {
  static const red = Color(0xFFD8232A);
  static const redDark = Color(0xFFB5161D);
  static const redSoft = Color(0xFFFBE3DC);
  static const yellow = Color(0xFFFFDF3A);
  static const band = Color(0xFFFFE36B);
  static const paper = Color(0xFFFFFDF8);
  static const cream = Color(0xFFF6EFE2);
  static const line = Color(0xFFDDD0BC);
  static const edge = Color(0xFF8D8071);
  static const ink = Color(0xFF2B2829);
  static const dim = Color(0xFF655B58);
  static const green = Color(0xFF25702C);
  static const amber = Color(0xFF9A5B00);
  static const blue = Color(0xFF24619F);
  static const rail = Color(0xFF3B3B42);
  static const railDark = Color(0xFF2A2A30);
  static const railLight = Color(0xFF56565F);
  static const onRail = Color(0xFFF4EFE6);

  /// Department colours in category order, the same list as the shop's
  /// (DEPT_COLORS in web/src/store.ts): a category has one colour in both.
  static const departments = [
    Color(0xFF3F9D3A), Color(0xFF2F7FD0), Color(0xFFC9822B), Color(0xFFC23B3B), //
    Color(0xFF1D9AA8), Color(0xFFD0459A), Color(0xFF8A6B3D), Color(0xFF6A5ACD),
    Color(0xFFE0A400), Color(0xFF4C8C74), Color(0xFFB3542E), Color(0xFF567BB0),
    Color(0xFF8F3F8F), Color(0xFF5F8F2F), Color(0xFFA0522D), Color(0xFF2E6F8E),
  ];

  /// The shop's button shape: two small and two big corners, like a leaf.
  static BorderRadius leafRadius(double small, double big) => BorderRadius.only(
        topLeft: Radius.circular(small),
        topRight: Radius.circular(big),
        bottomRight: Radius.circular(small),
        bottomLeft: Radius.circular(big),
      );

  static RoundedRectangleBorder leaf(double small, double big, {BorderSide side = BorderSide.none}) =>
      RoundedRectangleBorder(borderRadius: leafRadius(small, big), side: side);

  static const shadow = Color(0x66140A05);

  /// Headings: heavy and slanted, as on the shop's posters.
  static TextStyle heading(double size, {Color color = ink}) =>
      TextStyle(
          fontFamily: 'Golos',
          fontSize: size,
          fontWeight: FontWeight.w700,
          fontStyle: FontStyle.italic,
          height: 1.15,
          color: color);
}

/// A price ticket: a rectangle with a bite taken out of each corner.
class TicketShape extends OutlinedBorder {
  const TicketShape([this.notch = 8]);

  final double notch;

  Path _path(Rect r) {
    final n = notch;
    final c = Radius.circular(n);
    return Path()
      ..moveTo(r.left + n, r.top)
      ..lineTo(r.right - n, r.top)
      ..arcToPoint(Offset(r.right, r.top + n), radius: c, clockwise: false)
      ..lineTo(r.right, r.bottom - n)
      ..arcToPoint(Offset(r.right - n, r.bottom), radius: c, clockwise: false)
      ..lineTo(r.left + n, r.bottom)
      ..arcToPoint(Offset(r.left, r.bottom - n), radius: c, clockwise: false)
      ..lineTo(r.left, r.top + n)
      ..arcToPoint(Offset(r.left + n, r.top), radius: c, clockwise: false)
      ..close();
  }

  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) => _path(rect);

  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) => _path(rect);

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {}

  @override
  OutlinedBorder copyWith({BorderSide? side}) => TicketShape(notch);

  @override
  ShapeBorder scale(double t) => TicketShape(notch * t);
}

ThemeData shopTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: Shop.red).copyWith(
    primary: Shop.red,
    onPrimary: Colors.white,
    primaryContainer: Shop.redSoft,
    onPrimaryContainer: Shop.redDark,
    secondary: Shop.rail,
    onSecondary: Shop.onRail,
    secondaryContainer: Shop.redSoft,
    onSecondaryContainer: Shop.redDark,
    error: Shop.redDark,
    onError: Colors.white,
    errorContainer: Shop.redSoft,
    onErrorContainer: Shop.redDark,
    surface: Shop.paper,
    onSurface: Shop.ink,
    onSurfaceVariant: Shop.dim,
    surfaceTint: Colors.transparent,
    surfaceContainerLowest: Colors.white,
    surfaceContainerLow: Shop.paper,
    surfaceContainer: Shop.paper,
    surfaceContainerHigh: Shop.paper,
    surfaceContainerHighest: Shop.cream,
    outline: Shop.edge,
    outlineVariant: Shop.line,
    inverseSurface: Shop.railDark,
    onInverseSurface: Colors.white,
  );
  const bold = TextStyle(fontFamily: 'Golos', fontSize: 16, fontWeight: FontWeight.w700, fontStyle: FontStyle.italic);
  OutlineInputBorder field(Color color, double width) => OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        borderSide: BorderSide(color: color, width: width),
      );

  final base = ThemeData(colorScheme: scheme, fontFamily: 'Golos', scaffoldBackgroundColor: Shop.cream);
  return base.copyWith(
    hintColor: Shop.dim,
    dividerColor: Shop.line,
    textTheme: base.textTheme.apply(bodyColor: Shop.ink, displayColor: Shop.ink).copyWith(
          titleLarge: Shop.heading(22),
          // Also the text of dropdown lists.
          titleMedium: const TextStyle(fontSize: 16, height: 1.3, fontWeight: FontWeight.w500, color: Shop.ink),
          bodyLarge: const TextStyle(fontSize: 16, height: 1.35, color: Shop.ink),
          bodyMedium: const TextStyle(fontSize: 15, height: 1.35, color: Shop.ink),
          bodySmall: const TextStyle(fontSize: 14, height: 1.35, color: Shop.dim),
          labelSmall: const TextStyle(fontSize: 13, height: 1.25, color: Shop.dim),
        ).apply(fontFamily: 'Golos'),
    appBarTheme: AppBarTheme(
      backgroundColor: Shop.red,
      foregroundColor: Colors.white,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: Shop.heading(22, color: Colors.white),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        shape: Shop.leaf(12, 20),
        textStyle: bold,
        minimumSize: const Size(0, 46),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        disabledBackgroundColor: const Color(0xFFCFC3B2),
        disabledForegroundColor: Colors.white,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Shop.ink,
        backgroundColor: Colors.white,
        side: const BorderSide(color: Shop.ink, width: 1.8),
        shape: Shop.leaf(12, 20),
        textStyle: bold,
        minimumSize: const Size(0, 46),
        padding: const EdgeInsets.symmetric(horizontal: 18),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: Shop.redDark,
        textStyle: const TextStyle(fontFamily: 'Golos', fontSize: 15, fontWeight: FontWeight.w600),
      ),
    ),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: Shop.red,
      foregroundColor: Colors.white,
      shape: Shop.leaf(16, 27),
      extendedTextStyle: bold,
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      labelStyle: const TextStyle(color: Shop.dim),
      helperStyle: const TextStyle(fontSize: 13, color: Shop.dim),
      helperMaxLines: 2,
      errorMaxLines: 2,
      prefixIconColor: Shop.dim,
      suffixIconColor: Shop.dim,
      border: field(Shop.edge, 1.5),
      enabledBorder: field(Shop.edge, 1.5),
      disabledBorder: field(Shop.line, 1.5),
      focusedBorder: field(Shop.ink, 2.4),
      errorBorder: field(Shop.redDark, 1.5),
      focusedErrorBorder: field(Shop.redDark, 2.4),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Shop.paper,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: const BorderSide(color: Shop.red, width: 3),
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Shop.paper,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(18))),
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: Colors.white,
      elevation: 6,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      textStyle: const TextStyle(fontFamily: 'Golos', fontSize: 15, color: Shop.ink),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: Shop.railDark,
      contentTextStyle: const TextStyle(fontFamily: 'Golos', fontSize: 15, color: Colors.white),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Shop.paper,
      indicatorColor: Shop.red,
      height: 68,
      iconTheme: WidgetStateProperty.resolveWith(
        (s) => IconThemeData(color: s.contains(WidgetState.selected) ? Colors.white : Shop.dim),
      ),
      labelTextStyle: WidgetStateProperty.resolveWith(
        (s) => TextStyle(
          fontFamily: 'Golos',
          fontSize: 12,
          fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
          color: s.contains(WidgetState.selected) ? Shop.redDark : Shop.dim,
        ),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: SegmentedButton.styleFrom(
        backgroundColor: Colors.white,
        foregroundColor: Shop.ink,
        selectedBackgroundColor: Shop.rail,
        selectedForegroundColor: Colors.white,
        side: const BorderSide(color: Shop.edge, width: 1.2),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        visualDensity: VisualDensity.compact,
      ),
    ),
    listTileTheme: const ListTileThemeData(iconColor: Shop.dim),
    progressIndicatorTheme: const ProgressIndicatorThemeData(color: Shop.red, linearTrackColor: Shop.line),
  );
}

/// The shop's sign: a white basket on a red tile (the website's favicon).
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
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 32, 32), const Radius.circular(7)),
      Paint()..color = Shop.red,
    );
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
        ..color = Colors.white
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  @override
  bool shouldRepaint(_LogoPainter oldDelegate) => false;
}

/// "Paykar.tj" as on the shop's poster.
class ShopName extends StatelessWidget {
  const ShopName({super.key, this.size = 26, this.color = Colors.white, this.tjColor = Shop.band});

  final double size;
  final Color color;
  final Color tjColor;

  @override
  Widget build(BuildContext context) => Text.rich(
        TextSpan(children: [
          const TextSpan(text: 'Paykar'),
          TextSpan(text: '.tj', style: TextStyle(fontSize: size * 0.6, color: tjColor)),
        ]),
        style: Shop.heading(size, color: color).copyWith(letterSpacing: -0.02 * size, height: 1),
      );
}
