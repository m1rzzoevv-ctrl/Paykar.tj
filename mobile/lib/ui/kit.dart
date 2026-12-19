// Shared pieces of the website's look (web: src/style.css and src/ui/dom.ts).
import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../i18n.dart';
import '../models.dart';
import '../store.dart';
import '../world/textures.dart' as tx;
import 'icons.dart';

class K {
  static const red = Color(0xFFD8232A);
  static const redD = Color(0xFFB5161D);
  static const redL = Color(0xFFFBE3DC);
  static const yellow = Color(0xFFFFDF3A);
  static const band = Color(0xFFFFE36B);
  static const paper = Color(0xFFFFFDF8);
  static const cream = Color(0xFFF6EFE2);
  static const line = Color(0xFFDDD0BC);
  static const ink = Color(0xFF2B2829);
  static const dim = Color(0xFF655B58);
  static const green = Color(0xFF25702C);
  static const rail = Color(0xFF3B3B42);
  static const railD = Color(0xFF2A2A30);
  static const railL = Color(0xFF56565F);
  static const onRail = Color(0xFFF4EFE6);
  static const dash = Color(0xFFD9CCB8);
  static const shade = [
    BoxShadow(color: Color(0x47140A05), blurRadius: 1, offset: Offset(0, 1)),
    BoxShadow(color: Color(0x42140A05), blurRadius: 14, offset: Offset(0, 6)),
  ];
}

/// Rubik text style (the website's font).
TextStyle rb(double size, {int w = 400, bool italic = false, Color? color, double height = 1.3}) =>
    tx.rubik(size, weight: w, italic: italic, color: color ?? K.ink).copyWith(height: height);

/// The website's uneven button corners: `border-radius: a b`.
BorderRadius corners(double a, double b) =>
    BorderRadius.only(topLeft: Radius.circular(a), bottomRight: Radius.circular(a), topRight: Radius.circular(b), bottomLeft: Radius.circular(b));

enum BtnKind { red, quiet }

class Btn extends StatelessWidget {
  final String label;
  final String? icon;
  final VoidCallback? onTap;
  final bool large;
  final bool small;
  final BtnKind kind;
  final Widget? trailing;
  final bool expand;
  const Btn(this.label, {super.key, this.icon, this.onTap, this.large = false, this.small = false, this.kind = BtnKind.red, this.trailing, this.expand = false});

  @override
  Widget build(BuildContext context) {
    final r = large ? corners(17, 28) : small ? corners(11, 18) : corners(14, 23);
    final quiet = kind == BtnKind.quiet;
    final fg = quiet ? K.ink : Colors.white;
    final off = onTap == null;
    final body = Container(
      constraints: BoxConstraints(minHeight: large ? 56 : small ? 38 : 46),
      padding: EdgeInsets.symmetric(horizontal: large ? 26 : small ? 14 : 22, vertical: small ? 7 : 10),
      decoration: BoxDecoration(
        color: quiet ? Colors.white : K.red,
        borderRadius: r,
        border: quiet ? Border.all(color: K.ink, width: 2) : null,
      ),
      child: Row(
        mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (icon != null) ...[Ico(icon!, size: small ? 20 : 24, color: fg), SizedBox(width: small ? 7 : 10)],
          Flexible(
            child: Text(label,
                textAlign: TextAlign.center,
                style: rb(large ? 20 : small ? 15 : 17, w: 700, italic: true, color: fg, height: 1.15)),
          ),
          ?trailing,
        ],
      ),
    );
    return Opacity(
      opacity: off ? 0.55 : 1,
      child: Material(
        color: Colors.transparent,
        child: InkWell(onTap: onTap, borderRadius: r, child: body),
      ),
    );
  }
}

/// Underlined red text button (`.link`).
class LinkBtn extends StatelessWidget {
  final String label;
  final String? icon;
  final VoidCallback? onTap;
  final bool small;
  final Color color;
  const LinkBtn(this.label, {super.key, this.icon, this.onTap, this.small = false, this.color = K.redD});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(6),
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: small ? 28 : 36),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Ico(icon!, size: 20, color: color), const SizedBox(width: 7)],
          Flexible(
            child: Text(label,
                style: rb(small ? 14 : 15, w: 500, color: color, height: 1.2).copyWith(
                  decoration: TextDecoration.underline,
                  decorationColor: color.withValues(alpha: 0.35),
                )),
          ),
        ]),
      ),
    );
  }
}

/// A "ticket": a card with the four corners cut out in quarter circles (`.tk`).
class Ticket extends StatelessWidget {
  final Widget child;
  final Color color;
  final double notch;
  final EdgeInsetsGeometry padding;
  final List<BoxShadow> shadow;
  const Ticket({super.key, required this.child, this.color = K.paper, this.notch = 7, this.padding = EdgeInsets.zero, this.shadow = const []});

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _TicketPainter(color, notch, shadow),
      child: Padding(padding: padding, child: child),
    );
  }
}

Path ticketPath(Size s, double n) {
  final r = Rect.fromLTWH(0, 0, s.width, s.height);
  final p = Path()..addRect(r);
  final cuts = Path()
    ..addOval(Rect.fromCircle(center: Offset.zero, radius: n))
    ..addOval(Rect.fromCircle(center: Offset(s.width, 0), radius: n))
    ..addOval(Rect.fromCircle(center: Offset(0, s.height), radius: n))
    ..addOval(Rect.fromCircle(center: Offset(s.width, s.height), radius: n));
  return Path.combine(PathOperation.difference, p, cuts);
}

class _TicketPainter extends CustomPainter {
  final Color color;
  final double n;
  final List<BoxShadow> shadow;
  _TicketPainter(this.color, this.n, this.shadow);
  @override
  void paint(Canvas canvas, Size size) {
    final path = ticketPath(size, n);
    for (final s in shadow) {
      canvas.drawPath(path.shift(s.offset), Paint()
        ..color = s.color
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, s.blurRadius / 2));
    }
    canvas.drawPath(path, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_TicketPainter o) => o.color != color || o.n != n;
}

/// "14,99 somoni" with the big italic figure and the small currency (`.price`).
class Price extends StatelessWidget {
  final Store store;
  final int uzs;
  final double size;
  final String? unit;
  final Color? color;
  final Color? unitColor;
  const Price(this.store, this.uzs, {super.key, this.size = 30, this.unit, this.color, this.unitColor});

  @override
  Widget build(BuildContext context) {
    final u = unit == 'kg' ? '${store.t('cur')}/${store.t('unit.kg')}' : store.t('cur');
    return Text.rich(
      TextSpan(children: [
        TextSpan(text: money(uzs), style: rb(size, w: 700, italic: true, color: color, height: 1)),
        TextSpan(text: ' $u', style: rb(13, w: 500, color: unitColor ?? color, height: 1)),
      ]),
      maxLines: 1,
      softWrap: false,
    );
  }
}

/// Product picture, drawn like the website's thumbnails.
class ProductPic extends StatelessWidget {
  final Store store;
  final Product p;
  final double size;
  const ProductPic(this.store, this.p, {super.key, this.size = 64});

  @override
  Widget build(BuildContext context) {
    final ui.Image img = tx.thumb(p, tx.shapeOf(p, store.catById[p.categoryId]));
    return SizedBox(width: size, height: size, child: RawImage(image: img, fit: BoxFit.contain, filterQuality: FilterQuality.medium));
  }
}

/// Struck-through old price with a red line (`s` with red decoration).
TextStyle struck(TextStyle s) => s.copyWith(decoration: TextDecoration.lineThrough, decorationColor: K.red, decorationThickness: 2);

/// One shared toast list (`.toasts`).
class Toasts extends ChangeNotifier {
  final List<({int id, String msg})> items = [];
  int _n = 0;
  void show(String msg, [int ms = 2600]) {
    final id = ++_n;
    items.add((id: id, msg: msg));
    while (items.length > 3) {
      items.removeAt(0);
    }
    notifyListeners();
    Timer(Duration(milliseconds: ms), () {
      items.removeWhere((e) => e.id == id);
      notifyListeners();
    });
  }
}

class ToastView extends StatelessWidget {
  final Toasts toasts;
  const ToastView(this.toasts, {super.key});
  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: toasts,
      builder: (context, _) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final t in toasts.items)
            Padding(
              key: ValueKey(t.id),
              padding: const EdgeInsets.only(bottom: 8),
              child: Container(
                constraints: const BoxConstraints(maxWidth: 440),
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 11),
                decoration: BoxDecoration(
                  color: K.railD,
                  borderRadius: BorderRadius.circular(10),
                  boxShadow: const [BoxShadow(color: Color(0x66140A05), blurRadius: 20, offset: Offset(0, 6))],
                  border: Border.all(color: const Color(0x30FFFFFF)),
                ),
                child: Text(t.msg, textAlign: TextAlign.center, style: rb(16, color: Colors.white)),
              ),
            ),
        ],
      ),
    );
  }
}

/// Dashed separator line (`border-bottom: 1.5px dashed`).
class Dashed extends StatelessWidget {
  final Color color;
  const Dashed({super.key, this.color = K.dash});
  @override
  Widget build(BuildContext context) => SizedBox(height: 1.5, width: double.infinity, child: CustomPaint(painter: _DashPainter(color)));
}

class _DashPainter extends CustomPainter {
  final Color color;
  _DashPainter(this.color);
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = color
      ..strokeWidth = size.height;
    for (var x = 0.0; x < size.width; x += 7) {
      canvas.drawLine(Offset(x, size.height / 2), Offset(x + 4, size.height / 2), p);
    }
  }

  @override
  bool shouldRepaint(_DashPainter o) => o.color != color;
}

/// The language switch (`.lang`).
class LangSwitch extends StatelessWidget {
  final Store store;
  final bool light;
  const LangSwitch(this.store, {super.key, this.light = false});
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: light ? K.cream : K.railD,
        borderRadius: BorderRadius.circular(12),
        border: light ? Border.all(color: K.line, width: 1.5) : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final (id, label) in langs)
            GestureDetector(
              onTap: () => store.setLang(id),
              child: Container(
                constraints: const BoxConstraints(minHeight: 38),
                alignment: Alignment.center,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  color: store.lang == id ? (light ? K.rail : K.paper) : Colors.transparent,
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Text(label,
                    style: rb(15, w: 500, color: store.lang == id ? (light ? Colors.white : K.ink) : (light ? K.ink : K.onRail))),
              ),
            ),
        ],
      ),
    );
  }
}
