// Shared pieces of the website's look (web: src/style.css): atlas (adras) ikat silk.
// Night-indigo plates, a woven selvedge band, saffron for the next step, magenta for offers.
// Unbounded for names and prices, Golos Text for reading.
import 'dart:async';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../i18n.dart';
import '../models.dart';
import '../store.dart';
import '../world/textures.dart' as tx;
import 'icons.dart';

class K {
  static const night = Color(0xFF0F0E2A);
  static const ind = Color(0xFF17163F);
  static const ind2 = Color(0xFF23215A);
  static const ind3 = Color(0xFF322F78);
  static const indLine = Color(0xFF4A4690);
  static const mag = Color(0xFFC8126A);
  static const magD = Color(0xFFA20D55);
  static const magL = Color(0xFFFDE4F0);
  static const magLine = Color(0xFFF4B6D3);
  static const magText = Color(0xFFFFD9EA);
  static const pink = Color(0xFFFF9BC8);
  static const saf = Color(0xFFF6B512);
  static const eme = Color(0xFF0A8A59);
  static const emeD = Color(0xFF06704A);
  static const silk = Color(0xFFFFFAFD);
  static const silk2 = Color(0xFFF5EDF4);
  static const line = Color(0xFFE2D3DE);
  static const rule = Color(0xFFCDB9C9);
  static const ink = Color(0xFF1C1A33);
  static const dim = Color(0xFF5B5570);
  static const onInd = Color(0xFFF4F1FF);
  static const onIndDim = Color(0xFFBCB6E2);
  static const mapBg = Color(0xFFD6CFE3);

  /// `--lift`, kept light: big blurs are slow on a phone.
  static const lift = [BoxShadow(color: Color(0x4D0B0A24), blurRadius: 10, offset: Offset(0, 4))];
}

/// Reading text (Golos Text).
TextStyle body(double size, {int w = 400, Color? color, double height = 1.3}) => TextStyle(
      fontFamily: 'GolosText',
      fontFamilyFallback: const ['Rubik', 'Roboto', 'sans-serif'],
      fontSize: size,
      fontWeight: FontWeight.values[((w / 100).round() - 1).clamp(0, 8)],
      fontVariations: [ui.FontVariation('wght', w.toDouble())],
      color: color ?? K.ink,
      height: height,
    );

/// Names, headings and prices (Unbounded).
TextStyle disp(double size, {int w = 600, Color? color, double height = 1.15}) => TextStyle(
      fontFamily: 'Unbounded',
      fontFamilyFallback: const ['GolosText', 'Rubik', 'sans-serif'],
      fontSize: size,
      fontWeight: FontWeight.values[((w / 100).round() - 1).clamp(0, 8)],
      fontVariations: [ui.FontVariation('wght', w.toDouble())],
      letterSpacing: -0.01 * size,
      color: color ?? K.ink,
      height: height,
    );

const pill = BorderRadius.all(Radius.circular(999));

/// A strip of woven atlas along an edge. [tile] is the pattern's width on screen.
class Selvedge extends StatelessWidget {
  final double height;
  final double tile;
  const Selvedge({super.key, this.height = 8, this.tile = 84});
  @override
  Widget build(BuildContext context) => SizedBox(
        height: height,
        width: double.infinity,
        child: DecoratedBox(decoration: atlas(tile)),
      );
}

BoxDecoration atlas(double tile) => BoxDecoration(
      color: K.mag,
      image: DecorationImage(
        image: const AssetImage('assets/img/atlas.png'),
        repeat: ImageRepeat.repeat,
        alignment: Alignment.topLeft,
        scale: 192 / tile,
        filterQuality: FilterQuality.low,
      ),
    );

/// Gives a little under the finger, like the website's buttons.
class Press extends StatefulWidget {
  final VoidCallback? onTap;
  final Widget child;
  const Press({super.key, this.onTap, required this.child});
  @override
  State<Press> createState() => _PressState();
}

class _PressState extends State<Press> {
  bool _down = false;
  void _set(bool v) {
    if (mounted && _down != v) setState(() => _down = v);
  }

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        enabled: widget.onTap != null,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: widget.onTap,
          onTapDown: widget.onTap == null ? null : (_) => _set(true),
          onTapUp: (_) => _set(false),
          onTapCancel: () => _set(false),
          child: AnimatedScale(scale: _down ? 0.96 : 1, duration: const Duration(milliseconds: 120), child: widget.child),
        ),
      );
}

class Btn extends StatelessWidget {
  final String label;
  final String? icon;
  final VoidCallback? onTap;
  final bool large;
  final bool small;
  final Widget? trailing;
  final bool expand;
  const Btn(this.label, {super.key, this.icon, this.onTap, this.large = false, this.small = false, this.trailing, this.expand = false});

  @override
  Widget build(BuildContext context) {
    return Opacity(
      opacity: onTap == null ? 0.5 : 1,
      child: Press(
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(minHeight: large ? 60 : small ? 38 : 48),
          padding: EdgeInsets.symmetric(horizontal: large ? 22 : small ? 14 : 24, vertical: small ? 7 : 10),
          decoration: BoxDecoration(color: K.saf, borderRadius: pill, boxShadow: small ? null : K.lift),
          child: Row(
            mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[Ico(icon!, size: small ? 18 : 24, color: K.ind), SizedBox(width: small ? 7 : 10)],
              Flexible(child: Text(label, textAlign: TextAlign.center, style: disp(large ? 16 : small ? 12 : 15, color: K.ind))),
              ?trailing,
            ],
          ),
        ),
      ),
    );
  }
}

/// Underlined text button (`.link`).
class LinkBtn extends StatelessWidget {
  final String label;
  final String? icon;
  final VoidCallback? onTap;
  final bool small;
  final Color color;
  const LinkBtn(this.label, {super.key, this.icon, this.onTap, this.small = false, this.color = K.magD});

  @override
  Widget build(BuildContext context) {
    return Press(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: small ? 28 : 36),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Ico(icon!, size: 20, color: color), const SizedBox(width: 7)],
          Flexible(
            child: Text(label,
                style: body(small ? 14 : 15, w: 500, color: color, height: 1.2).copyWith(
                  decoration: TextDecoration.underline,
                  decorationColor: color.withValues(alpha: 0.35),
                  decorationThickness: 2,
                )),
          ),
        ]),
      ),
    );
  }
}

/// The big figure and the small currency (`.price`).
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
        TextSpan(text: money(uzs), style: disp(size, color: color, height: 1)),
        TextSpan(text: ' $u', style: body(13, w: 500, color: unitColor ?? color, height: 1)),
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
  final Color? plate;
  const ProductPic(this.store, this.p, {super.key, this.size = 64, this.plate});

  @override
  Widget build(BuildContext context) {
    final ui.Image img = tx.thumb(p, tx.shapeOf(p, store.catById[p.categoryId]));
    final pic = RawImage(image: img, fit: BoxFit.contain, filterQuality: FilterQuality.medium);
    if (plate == null) return SizedBox(width: size, height: size, child: pic);
    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(color: plate, borderRadius: BorderRadius.circular(size > 50 ? 12 : 8)),
      child: pic,
    );
  }
}

/// Struck-through old price.
TextStyle struck(TextStyle s, [Color line = K.mag]) =>
    s.copyWith(decoration: TextDecoration.lineThrough, decorationColor: line, decorationThickness: 2);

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
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                decoration: BoxDecoration(color: K.ind, borderRadius: BorderRadius.circular(14), boxShadow: K.lift),
                child: Text(t.msg, textAlign: TextAlign.center, style: body(15, color: K.onInd, height: 1.35)),
              ),
            ),
        ],
      ),
    );
  }
}

/// The 2 px rule between lines of a list.
class Rule extends StatelessWidget {
  final Color color;
  const Rule({super.key, this.color = K.line});
  @override
  Widget build(BuildContext context) => Container(height: 2, color: color);
}

/// Dashed line, on the paper receipt only.
class Dashed extends StatelessWidget {
  final Color color;
  const Dashed({super.key, this.color = const Color(0x661C1A33)});
  @override
  Widget build(BuildContext context) => SizedBox(height: 2, width: double.infinity, child: CustomPaint(painter: _DashPainter(color)));
}

class _DashPainter extends CustomPainter {
  final Color color;
  _DashPainter(this.color);
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = color
      ..strokeWidth = size.height;
    for (var x = 0.0; x < size.width; x += 9) {
      canvas.drawLine(Offset(x, size.height / 2), Offset(x + 5, size.height / 2), p);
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
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: light ? Colors.white : K.ind,
        borderRadius: pill,
        border: Border.all(color: light ? K.line : K.indLine, width: 2),
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final (id, label) in langs)
              GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => store.setLang(id),
                child: Container(
                  constraints: const BoxConstraints(minHeight: 36),
                  alignment: Alignment.center,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: store.lang == id ? (light ? K.ind : K.saf) : Colors.transparent,
                    borderRadius: pill,
                  ),
                  child: Text(label,
                      style: body(14,
                          w: store.lang == id ? 700 : 500,
                          color: store.lang == id ? (light ? K.onInd : K.ind) : (light ? K.ink : K.onInd))),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Text box (`.field`).
InputDecoration fieldDecoration({String? hint}) {
  OutlineInputBorder b(Color c) => OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: c, width: 2));
  return InputDecoration(
    isDense: true,
    filled: true,
    fillColor: Colors.white,
    hintText: hint,
    hintStyle: body(16, color: const Color(0xFF7A738C)),
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
    border: b(K.rule),
    enabledBorder: b(K.rule),
    focusedBorder: b(K.saf),
  );
}

/// Asks for another server address; null when cancelled.
Future<String?> askServer(BuildContext context, Store s) async {
  final c = TextEditingController(text: s.api.baseUrl);
  final v = await showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      backgroundColor: K.silk,
      title: Text(s.t('menu.server'), style: disp(18, color: K.ind)),
      content: TextField(controller: c, keyboardType: TextInputType.url, style: body(16), decoration: fieldDecoration(hint: 'https://…')),
      actions: [
        LinkBtn(s.t('menu.cancel'), onTap: () => Navigator.pop(ctx)),
        Btn(s.t('menu.save'), small: true, onTap: () => Navigator.pop(ctx, c.text)),
      ],
    ),
  );
  return v;
}
