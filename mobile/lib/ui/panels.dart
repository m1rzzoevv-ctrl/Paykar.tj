// Basket, search, map and menu (web: src/ui/panels.ts and the .panel styles).
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../app.dart';
import '../i18n.dart';
import '../models.dart';
import '../world/layout.dart' show Layout;
import '../world/map2d.dart';
import 'icons.dart';
import 'kit.dart';

/// The red header of every panel (`.head`).
class PanelHead extends StatelessWidget {
  final ShopApp app;
  final String title;
  final String? sub;
  final Widget? extra;
  final Color color;
  const PanelHead(this.app, this.title, {super.key, this.sub, this.extra, this.color = K.red});

  @override
  Widget build(BuildContext context) {
    final top = MediaQuery.paddingOf(context).top;
    return Container(
      color: color,
      padding: EdgeInsets.fromLTRB(16, math.max(10, top), 12, 10),
      constraints: const BoxConstraints(minHeight: 64),
      child: Wrap(
        crossAxisAlignment: WrapCrossAlignment.center,
        runSpacing: 4,
        children: [
          Row(children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(title, style: rb(26, w: 800, italic: true, color: Colors.white, height: 1.1)),
                  if (sub != null) Padding(padding: const EdgeInsets.only(top: 3), child: Text(sub!, style: rb(15, color: Colors.white))),
                ],
              ),
            ),
            GestureDetector(
              onTap: app.close,
              child: const SizedBox(width: 44, height: 44, child: Center(child: Ico('x', color: Colors.white))),
            ),
          ]),
          ?extra,
        ],
      ),
    );
  }
}

/// A panel that slides in from the right (`.drawer`).
class Drawer2 extends StatelessWidget {
  final Widget child;
  final Color color;
  const Drawer2({super.key, required this.child, this.color = K.paper});
  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.centerRight,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: const Duration(milliseconds: 240),
        curve: const Cubic(0.2, 0.8, 0.3, 1),
        builder: (context, k, c) => Opacity(opacity: k, child: Transform.translate(offset: Offset(36 * (1 - k), 0), child: c)),
        child: Container(
          width: math.min(460, MediaQuery.sizeOf(context).width),
          height: double.infinity,
          decoration: BoxDecoration(color: color, boxShadow: const [BoxShadow(color: Color(0x59140A05), blurRadius: 40, offset: Offset(-10, 0))]),
          child: child,
        ),
      ),
    );
  }
}

/// A big panel in the middle; the whole screen on a phone (`.wide`).
class Wide extends StatelessWidget {
  final Widget child;
  final bool fit;
  const Wide({super.key, required this.child, this.fit = false});
  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final narrow = size.width < 760;
    final body = TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 240),
      curve: const Cubic(0.2, 0.8, 0.3, 1),
      builder: (context, k, c) => Opacity(opacity: k, child: Transform.translate(offset: Offset(0, -14 * (1 - k)), child: c)),
      child: Container(
        width: narrow ? size.width : math.min(1160, size.width - 48),
        height: narrow ? size.height : (fit ? null : math.min(800, size.height - 48)),
        constraints: BoxConstraints(maxHeight: narrow ? size.height : size.height - 48),
        decoration: BoxDecoration(
          color: K.paper,
          borderRadius: narrow ? null : BorderRadius.circular(8),
          border: narrow ? null : Border.all(color: K.red, width: 3),
          boxShadow: const [BoxShadow(color: Color(0x73140A05), blurRadius: 60, offset: Offset(0, 18))],
        ),
        clipBehavior: Clip.antiAlias,
        child: child,
      ),
    );
    return Center(child: body);
  }
}

// ------------------------------------------------------------------ basket
class BasketPanel extends StatelessWidget {
  final ShopApp app;
  const BasketPanel(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final lines = s.lines;
    final n = s.count;
    final sums = s.sums;
    final bottom = MediaQuery.paddingOf(context).bottom;
    if (lines.isEmpty) {
      final offers = s.products.where((p) => p.sale && p.stock > 0).take(6).toList();
      return Drawer2(
        child: Column(children: [
          PanelHead(app, s.t('basket.title')),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(22, 22, 22, 18),
              children: [
                Ticket(
                  color: Colors.white,
                  notch: 11,
                  shadow: const [BoxShadow(color: Color(0x333C2814), blurRadius: 7, offset: Offset(0, 3))],
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 22),
                  child: Row(children: [
                    Price(s, 0, size: 52),
                    const SizedBox(width: 22),
                    Expanded(child: Text(s.t('basket.empty'), style: rb(20, w: 600, height: 1.2))),
                  ]),
                ),
                const SizedBox(height: 14),
                Text(s.t('basket.emptyHint'), style: rb(16)),
                if (offers.isNotEmpty) ...[
                  const SizedBox(height: 28),
                  Text(s.t('basket.offers'), style: rb(18, w: 700, italic: true, height: 1.2)),
                  const SizedBox(height: 6),
                  for (final p in offers)
                    InkWell(
                      onTap: () => app.routeTo(ToProduct(p.id)),
                      child: Column(children: [
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          child: Row(children: [
                            ProductPic(s, p),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(p.name, style: rb(16, w: 700, height: 1.25)),
                                Text.rich(TextSpan(children: [
                                  TextSpan(text: '${money(p.price)} ', style: rb(16, height: 1.25)),
                                  TextSpan(text: money(p.oldPrice!), style: struck(rb(16, color: K.dim, height: 1.25))),
                                ])),
                              ]),
                            ),
                            const Ico('way', color: K.red),
                          ]),
                        ),
                        const Dashed(),
                      ]),
                    ),
                ],
              ],
            ),
          ),
        ]),
      );
    }
    return Drawer2(
      child: Column(children: [
        PanelHead(app, s.t('basket.title'), sub: s.t('basket.n', {'n': n})),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(22, 4, 22, 18),
            children: [for (final l in lines) _line(context, l.p, l.q)],
          ),
        ),
        Container(
          padding: EdgeInsets.fromLTRB(22, 14, 22, 16 + bottom),
          decoration: const BoxDecoration(
            color: K.cream,
            border: Border(top: BorderSide(color: K.line)),
            boxShadow: [BoxShadow(color: Color(0x123C2814), blurRadius: 24, offset: Offset(0, -10))],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (sums.saved > 0) ...[
                _row(s.t('basket.sub'), money(sums.sub), rb(16)),
                _row(s.t('basket.saved'), '−${money(sums.saved)}', rb(16, w: 600, color: const Color(0xFFA21219))),
              ],
              const SizedBox(height: 8),
              Row(
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: [
                  Text(s.t('basket.total'), style: rb(22, w: 700, italic: true)),
                  const Spacer(),
                  Price(s, sums.total, size: 42),
                ],
              ),
              const SizedBox(height: 16),
              Btn(s.t('basket.route'), icon: 'way', large: true, expand: true, onTap: () => app.routeTo(const ToTills())),
              const SizedBox(height: 8),
              Wrap(
                alignment: WrapAlignment.center,
                spacing: 20,
                children: [
                  LinkBtn(s.t('basket.pay'), icon: 'till', onTap: () => app.open(PanelName.till)),
                  LinkBtn(s.t('basket.clear'), icon: 'trash', onTap: s.clear),
                ],
              ),
            ],
          ),
        ),
      ]),
    );
  }

  Widget _row(String a, String b, TextStyle st) => Padding(
        padding: const EdgeInsets.only(bottom: 3),
        child: Row(children: [Text(a, style: st), const Spacer(), Text(b, style: st)]),
      );

  Widget _line(BuildContext context, Product p, int q) {
    final s = app.store;
    final meta = [p.brand, p.size].where((e) => e.isNotEmpty).join(' · ');
    return Column(children: [
      Padding(
        padding: const EdgeInsets.symmetric(vertical: 14),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ProductPic(s, p),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(p.name, style: rb(16, w: 600, height: 1.2)),
                  if (meta.isNotEmpty) Text(meta, style: rb(14, color: K.dim)),
                  Text.rich(TextSpan(children: [
                    TextSpan(text: '${money(p.price)} ${s.t('cur')}${p.unit == 'kg' ? '/${s.t('unit.kg')}' : ''}', style: rb(14, color: K.dim)),
                    if (p.sale) TextSpan(text: '  ${money(p.oldPrice!)}', style: struck(rb(14, color: K.dim))),
                  ])),
                  const SizedBox(height: 6),
                  Row(children: [
                    Stepper2(
                      label: '$q${p.unit == 'kg' ? ' ${s.t('unit.kg')}' : ''}',
                      onMinus: () => s.remove(p.id),
                      onPlus: q >= p.stock || q >= 100
                          ? null
                          : () {
                              final err = s.add(p.id);
                              if (err != null) app.toast(s.t(err, {'what': p.name, 'n': p.stock}));
                            },
                    ),
                    const Spacer(),
                    Text(money(p.price * q), style: rb(20, w: 700, italic: true)),
                  ]),
                  LinkBtn(s.t('basket.back'), small: true, onTap: () => s.remove(p.id, q)),
                ],
              ),
            ),
          ],
        ),
      ),
      const Dashed(),
    ]);
  }
}

/// − n + (`.step`).
class Stepper2 extends StatelessWidget {
  final String label;
  final VoidCallback? onMinus;
  final VoidCallback? onPlus;
  const Stepper2({super.key, required this.label, this.onMinus, this.onPlus});
  @override
  Widget build(BuildContext context) {
    Widget b(String icon, VoidCallback? f) => GestureDetector(
          onTap: f,
          child: Opacity(
            opacity: f == null ? 0.4 : 1,
            child: const SizedBox(width: 38, height: 38).withChild(Center(child: Ico(icon, size: 18, stroke: 2.6))),
          ),
        );
    return Container(
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(10), border: Border.all(color: const Color(0xFF8D8071), width: 1.5)),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        b('minus', onMinus),
        ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 40),
          child: Text(label, textAlign: TextAlign.center, style: rb(16, w: 600)),
        ),
        b('plus', onPlus),
      ]),
    );
  }
}

extension on SizedBox {
  Widget withChild(Widget c) => SizedBox(width: width, height: height, child: c);
}

// ------------------------------------------------------------------ search
class SearchPanel extends StatefulWidget {
  final ShopApp app;
  const SearchPanel(this.app, {super.key});
  @override
  State<SearchPanel> createState() => _SearchPanelState();
}

class _SearchPanelState extends State<SearchPanel> {
  final _field = TextEditingController();
  int? _cat;
  late List<({Product p, String key})> _index;

  @override
  void initState() {
    super.initState();
    _reindex();
  }

  void _reindex() {
    final s = widget.app.store;
    _index = [
      for (final p in s.products)
        (p: p, key: fold('${p.name} ${p.brand} ${p.size} ${s.catById[p.categoryId]?.nameUz} ${s.catById[p.categoryId]?.nameRu} ${s.catById[p.categoryId]?.nameEn}')),
    ];
  }

  @override
  void dispose() {
    _field.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final app = widget.app;
    final s = app.store;
    final q = fold(_field.text);
    final words = q.split(' ').where((w) => w.isNotEmpty).toList();
    var found = _index.where((e) => (_cat == null || e.p.categoryId == _cat) && words.every(e.key.contains)).toList();
    if (words.isNotEmpty) {
      found.sort((a, b) => (fold(a.p.name).startsWith(words[0]) ? 0 : 1) - (fold(b.p.name).startsWith(words[0]) ? 0 : 1));
    }
    final width = MediaQuery.sizeOf(context).width;
    final cols = math.max(1, ((math.min(1160, width) - 44) / 266).floor());
    Widget chip(int? id, String label, [Color? color]) {
      final on = _cat == id;
      return GestureDetector(
        onTap: () => setState(() => _cat = _cat == id ? null : id),
        child: Container(
          constraints: const BoxConstraints(minHeight: 36),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
          decoration: BoxDecoration(
            color: on ? K.rail : Colors.white,
            borderRadius: corners(10, 17),
            border: on ? null : Border.all(color: const Color(0xFFB9AB98), width: 1.5),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            if (color != null) ...[
              Container(width: 9, height: 18, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3))),
              const SizedBox(width: 8),
            ],
            Text(label, style: rb(15, w: on ? 600 : 400, color: on ? Colors.white : K.ink, height: 1.2)),
          ]),
        ),
      );
    }

    return Wide(
      child: Column(children: [
        PanelHead(
          app,
          s.t('search.title'),
          extra: Container(
            margin: const EdgeInsets.only(top: 6),
            padding: const EdgeInsets.fromLTRB(12, 0, 4, 0),
            decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(12)),
            child: Row(children: [
              const Ico('search'),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _field,
                  autofocus: false,
                  onChanged: (_) => setState(() {}),
                  style: rb(16),
                  decoration: InputDecoration(border: InputBorder.none, hintText: s.t('search.ph'), hintStyle: rb(16, color: K.dim)),
                ),
              ),
            ]),
          ),
        ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 14, 18, 0),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SizedBox(
                height: 38,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    chip(null, s.t('search.all')),
                    for (final c in s.categories) ...[const SizedBox(width: 8), chip(c.id, catName(c, s.lang), s.colorFor(c.id))],
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.only(top: 12, bottom: 6),
                child: Text(found.isNotEmpty ? s.t('search.found', {'n': found.length}) : s.t('search.none'), style: rb(15, color: K.dim)),
              ),
              Expanded(
                child: GridView.builder(
                  padding: const EdgeInsets.fromLTRB(4, 10, 4, 20),
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(crossAxisCount: cols, mainAxisSpacing: 18, crossAxisSpacing: 16, mainAxisExtent: 214),
                  itemCount: math.min(120, found.length),
                  itemBuilder: (context, i) => _item(found[i].p),
                ),
              ),
            ]),
          ),
        ),
      ]),
    );
  }

  Widget _item(Product p) {
    final app = widget.app;
    final s = app.store;
    final q = s.qty(p.id);
    final color = s.colorFor(p.categoryId);
    return Ticket(
      color: p.sale ? K.yellow : K.paper,
      notch: 9,
      shadow: const [BoxShadow(color: Color(0x333C2814), blurRadius: 7, offset: Offset(0, 3))],
      padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          height: 25,
          margin: const EdgeInsets.symmetric(horizontal: -6),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          alignment: Alignment.centerLeft,
          decoration: BoxDecoration(color: color, borderRadius: const BorderRadius.vertical(top: Radius.circular(6))),
          child: Text(catName(s.catById[p.categoryId], s.lang), maxLines: 1, overflow: TextOverflow.ellipsis, style: rb(14, w: 700, italic: true, color: Colors.white, height: 1)),
        ),
        const SizedBox(height: 8),
        Row(children: [
          ProductPic(s, p),
          const SizedBox(width: 10),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (p.brand.isNotEmpty) Text(p.brand, style: rb(14, color: K.dim, height: 1.2)),
              Text(p.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: rb(16, w: 600, height: 1.2)),
              Text(p.size, style: rb(14, color: K.dim, height: 1.2)),
            ]),
          ),
        ]),
        const SizedBox(height: 8),
        Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
          Price(s, p.price, size: 24, unit: p.unit),
          if (p.sale) ...[const SizedBox(width: 10), Text(money(p.oldPrice!), style: struck(rb(15, color: K.dim)))],
        ]),
        const Spacer(),
        Row(children: [
          Btn(
            p.stock > 0 ? s.t('card.add') : s.t('card.out'),
            icon: p.stock > 0 ? 'plus' : 'x',
            small: true,
            onTap: p.stock > 0
                ? () {
                    app.take(p.id);
                    setState(() {});
                  }
                : null,
            trailing: q > 0
                ? Container(
                    margin: const EdgeInsets.only(left: 7),
                    constraints: const BoxConstraints(minWidth: 22),
                    height: 22,
                    padding: const EdgeInsets.symmetric(horizontal: 5),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: K.yellow, borderRadius: BorderRadius.circular(11)),
                    child: Text('$q', style: rb(13, height: 1)),
                  )
                : null,
          ),
          const Spacer(),
          Flexible(child: LinkBtn(s.t('search.route'), icon: 'way', onTap: () => app.routeTo(ToProduct(p.id)))),
        ]),
      ]),
    );
  }
}

// ------------------------------------------------------------------ map
class MapPanel extends StatelessWidget {
  final ShopApp app;
  const MapPanel(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final l = app.lay!;
    const S = 40.0;
    final plan = renderPlan(l, s.colorOf, S);
    final narrow = MediaQuery.sizeOf(context).width < 760;
    final items = <Widget>[];
    for (final d in l.depts) {
      if (d.faces.isEmpty) continue;
      items.add(_item(Color(0xFF000000 | d.color), Text('${d.num}', style: rb(13, w: 700, height: 1)), catName(d.cat, s.lang), () => app.routeTo(ToDept(d.cat.id))));
    }
    items.add(_item(K.rail, const Ico('till', size: 16), s.t('map.tills'), () => app.routeTo(const ToTills())));

    final room = LayoutBuilder(builder: (context, c) {
      final aspect = l.W / l.D;
      var w = c.maxWidth;
      var h = w / aspect;
      if (h > c.maxHeight) {
        h = c.maxHeight;
        w = h * aspect;
      }
      final k = w / (l.W * S);
      Offset pct(double x, double z) => toMap(l, S, x, z) * k;
      final pins = <Widget>[];
      for (final d in l.depts) {
        if (d.faces.isEmpty) continue;
        var x = 0.0, z = 0.0;
        for (final f in d.faces) {
          final r = faceRect(f);
          x += (r.x0 + r.x1) / 2;
          z += (r.z0 + r.z1) / 2;
        }
        final o = pct(x / d.faces.length, z / d.faces.length);
        pins.add(Positioned(
          left: o.dx - 14,
          top: o.dy - 14,
          child: GestureDetector(
            onTap: () => app.routeTo(ToDept(d.cat.id)),
            child: Container(
              constraints: const BoxConstraints(minWidth: 28),
              height: 28,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: K.paper,
                borderRadius: corners(7, 11),
                boxShadow: [BoxShadow(color: Color(0xFF000000 | d.color), spreadRadius: 3), const BoxShadow(color: Color(0x66000000), blurRadius: 4, offset: Offset(0, 1))],
              ),
              child: Text('${d.num}', style: rb(14, w: 700, height: 1)),
            ),
          ),
        ));
      }
      final tillO = pct((l.tills.first.x + l.tills.last.x) / 2, -3.2);
      final doorO = pct((l.door.x0 + l.door.x1) / 2, -0.6);
      return Center(
        child: Container(
          width: w,
          height: h,
          decoration: const BoxDecoration(boxShadow: [BoxShadow(color: K.rail, spreadRadius: 4)]),
          child: Stack(clipBehavior: Clip.none, children: [
            Positioned.fill(child: CustomPaint(painter: _MapPainter(app, plan, k, S))),
            ...pins,
            Positioned(
              left: tillO.dx,
              top: tillO.dy,
              child: FractionalTranslation(
                translation: const Offset(-0.5, -0.5),
                child: GestureDetector(onTap: () => app.routeTo(const ToTills()), child: _nameTag(const Ico('till', size: 18), s.t('map.tills'), K.paper, K.ink)),
              ),
            ),
            Positioned(
              left: doorO.dx,
              top: doorO.dy,
              child: FractionalTranslation(translation: const Offset(-0.5, -0.5), child: _nameTag(null, s.t('map.entrance'), K.green, Colors.white)),
            ),
            ValueListenableBuilder<int>(
              valueListenable: app.frameTick,
              builder: (context, _, _) {
                final o = pct(app.player.x, app.player.z);
                return Positioned(
                  left: o.dx + 12,
                  top: o.dy - 11,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(color: const Color(0xD9FFFDF8), borderRadius: BorderRadius.circular(8)),
                    child: Row(mainAxisSize: MainAxisSize.min, children: [
                      const Ico('arrow', size: 14, fill: true),
                      const SizedBox(width: 7),
                      Text(s.t('map.you'), style: rb(13, w: 600)),
                    ]),
                  ),
                );
              },
            ),
          ]),
        ),
      );
    });

    final list = ListView(children: items);
    return Wide(
      child: Column(children: [
        PanelHead(app, s.t('map.title'), sub: s.t('map.hint')),
        Expanded(
          child: Padding(
            padding: EdgeInsets.all(narrow ? 12 : 22),
            child: narrow
                ? Column(children: [Expanded(flex: 3, child: room), const SizedBox(height: 18), Expanded(flex: 2, child: list)])
                : Row(children: [Expanded(child: room), const SizedBox(width: 18), SizedBox(width: 260, child: list)]),
          ),
        ),
      ]),
    );
  }

  Widget _nameTag(Widget? icon, String text, Color bg, Color fg) => Container(
        constraints: const BoxConstraints(minHeight: 30),
        padding: const EdgeInsets.fromLTRB(8, 4, 12, 4),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: corners(8, 14),
          boxShadow: const [BoxShadow(color: Color(0x33000000), spreadRadius: 1), BoxShadow(color: Color(0x59140A05), blurRadius: 6, offset: Offset(0, 2))],
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[icon, const SizedBox(width: 8)],
          Text(text, style: rb(15, w: 600, color: fg, height: 1.1)),
        ]),
      );

  Widget _item(Color c, Widget badge, String label, VoidCallback onTap) => InkWell(
        onTap: onTap,
        child: Column(children: [
          Container(
            constraints: const BoxConstraints(minHeight: 44),
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 5),
            child: Row(children: [
              Container(
                width: 28,
                height: 26,
                alignment: Alignment.center,
                decoration: BoxDecoration(borderRadius: corners(7, 11), border: Border.all(color: c, width: 2.5)),
                child: badge,
              ),
              const SizedBox(width: 10),
              Expanded(child: Text(label, style: rb(15, height: 1.15))),
              const Ico('way', size: 18, color: K.red),
            ]),
          ),
          const Dashed(),
        ]),
      );
}

class _MapPainter extends CustomPainter {
  final ShopApp app;
  final ui.Picture plan;
  final double k;
  final double s;
  _MapPainter(this.app, this.plan, this.k, this.s) : super(repaint: app.frameTick);
  @override
  void paint(Canvas c, Size size) {
    final Layout l = app.lay!;
    c.save();
    c.scale(k);
    c.drawPicture(plan);
    drawRoute(c, l, s, app.routePts, 6);
    final m = toMap(l, s, app.player.x, app.player.z);
    drawYou(c, m.dx, m.dy, app.player.yaw, 16);
    c.restore();
  }

  @override
  bool shouldRepaint(_MapPainter o) => o.plan != plan || o.k != k;
}

// ------------------------------------------------------------------ menu
class MenuPanel extends StatelessWidget {
  final ShopApp app;
  const MenuPanel(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final st = s.settings;
    final c = s.customer;
    final orders = s.orders.take(5).toList();
    Widget h3(String t) => Padding(padding: const EdgeInsets.only(top: 20, bottom: 8), child: Text(t, style: rb(18, w: 700, italic: true, height: 1.2)));
    Widget slider(String label, double v, double min, double max, String Function(double) fmt, void Function(double) set) => Column(children: [
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Row(children: [Expanded(child: Text(label, style: rb(16))), Text(fmt(v), style: rb(16, w: 600))]),
          ),
          SliderTheme(
            data: SliderThemeData(
              activeTrackColor: K.red,
              inactiveTrackColor: const Color(0xFFD3C5B0),
              thumbColor: Colors.white,
              overlayColor: K.red.withValues(alpha: 0.1),
              trackHeight: 8,
            ),
            child: Slider(value: v.clamp(min, max), min: min, max: max, onChanged: set),
          ),
          const Dashed(),
        ]);
    final ctl = <(Widget, String)>[
      (const Ico('hand', color: K.red), 'ctl.stick'),
      (const Ico('hand', color: K.red), 'ctl.drag'),
      (const Ico('basket', color: K.red), 'ctl.tap'),
      (const Ico('minus', color: K.red), 'ctl.put'),
      (const Ico('basket', color: K.red), 'ctl.basket'),
      (const Ico('search', color: K.red), 'ctl.search'),
      (const Ico('map', color: K.red), 'ctl.map'),
      (const Ico('till', color: K.red), 'ctl.till'),
    ];
    final a = Padding(
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(s.t('menu.lang'), style: rb(18, w: 700, italic: true, height: 1.2)),
        const SizedBox(height: 8),
        LangSwitch(s, light: true),
        h3(s.t('menu.settings')),
        InkWell(
          onTap: () => s.setSetting(sound: !st.sound),
          child: Column(children: [
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 7),
              child: Row(children: [
                Expanded(child: Text(s.t('menu.sound'), style: rb(16))),
                AnimatedContainer(
                  duration: const Duration(milliseconds: 120),
                  width: 50,
                  height: 28,
                  padding: const EdgeInsets.all(3),
                  alignment: st.sound ? Alignment.centerRight : Alignment.centerLeft,
                  decoration: BoxDecoration(color: st.sound ? K.red : const Color(0xFF857A70), borderRadius: BorderRadius.circular(14)),
                  child: Container(width: 22, height: 22, decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle)),
                ),
              ]),
            ),
            const Dashed(),
          ]),
        ),
        slider(s.t('menu.sens'), st.sens, 0.3, 2, (v) => '${v.toStringAsFixed(1)}×', (v) => s.setSetting(sens: (v * 10).round() / 10)),
        slider(s.t('menu.fov'), st.fov, 55, 90, (v) => '${v.round()}°', (v) => s.setSetting(fov: v.roundToDouble())),
        if (c != null) ...[
          h3(s.t('menu.customer')),
          Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(c.fullName, style: rb(16, w: 700)),
                Text(c.phone, style: rb(15)),
              ]),
            ),
            LinkBtn(s.t('menu.forget'), onTap: () => s.setCustomer(null)),
          ]),
        ],
        h3(s.t('menu.orders')),
        if (orders.isEmpty) Text(s.t('menu.noOrders'), style: rb(14, color: K.dim)),
        for (final o in orders)
          InkWell(
            onTap: () => app.showReceipt(o),
            child: Column(children: [
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 7),
                child: Row(children: [
                  Text('№ ${o.id}', style: rb(15, w: 700)),
                  const SizedBox(width: 12),
                  Expanded(child: Text(_date(o.savedAt), style: rb(15))),
                  Text('${money(o.total)} ${s.t('cur')}', style: rb(15)),
                ]),
              ),
              const Dashed(),
            ]),
          ),
      ]),
    );
    final b = Container(
      color: K.cream,
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(s.t('menu.keys'), style: rb(18, w: 700, italic: true, height: 1.2)),
        const SizedBox(height: 8),
        for (final (icon, key) in ctl)
          Column(children: [
            Container(
              constraints: const BoxConstraints(minHeight: 37),
              padding: const EdgeInsets.symmetric(vertical: 5),
              child: Row(children: [SizedBox(width: 40, child: icon), Expanded(child: Text(s.t(key), style: rb(15, height: 1.2)))]),
            ),
            const Dashed(color: Color(0xFFD3C5B0)),
          ]),
        const SizedBox(height: 14),
        LinkBtn(s.t('menu.reload'), icon: 'reload', onTap: app.reload),
        LinkBtn('${s.t('menu.server')}: ${s.api.baseUrl}', icon: 'server', onTap: () => _editServer(context)),
      ]),
    );
    final narrow = MediaQuery.sizeOf(context).width < 760;
    final bottom = MediaQuery.paddingOf(context).bottom;
    return Wide(
      fit: true,
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        PanelHead(app, s.t('menu.title')),
        Flexible(
          child: SingleChildScrollView(
            child: narrow
                ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [a, b])
                : IntrinsicHeight(child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Expanded(child: a), Expanded(child: b)])),
          ),
        ),
        Container(
          decoration: const BoxDecoration(border: Border(top: BorderSide(color: K.line))),
          padding: EdgeInsets.fromLTRB(24, 14, 24, 14 + bottom),
          child: Flex(
            direction: narrow ? Axis.vertical : Axis.horizontal,
            crossAxisAlignment: narrow ? CrossAxisAlignment.stretch : CrossAxisAlignment.center,
            children: [
              if (narrow) Text(s.t('menu.note'), style: rb(13, color: K.dim, height: 1.4)) else Expanded(child: Text(s.t('menu.note'), style: rb(13, color: K.dim, height: 1.4))),
              const SizedBox(width: 24, height: 12),
              Btn(s.t('menu.continue'), large: true, onTap: app.close),
            ],
          ),
        ),
      ]),
    );
  }

  String _date(int ms) {
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(d.day)}.${two(d.month)}.${d.year}';
  }

  Future<void> _editServer(BuildContext context) async {
    final s = app.store;
    final c = TextEditingController(text: s.api.baseUrl);
    final v = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: K.paper,
        title: Text(s.t('menu.server'), style: rb(20, w: 700, italic: true)),
        content: TextField(controller: c, keyboardType: TextInputType.url, style: rb(16), decoration: const InputDecoration(hintText: 'https://…')),
        actions: [
          LinkBtn(s.t('menu.cancel'), onTap: () => Navigator.pop(ctx)),
          Btn(s.t('menu.save'), small: true, onTap: () => Navigator.pop(ctx, c.text)),
        ],
      ),
    );
    if (v != null) {
      s.setApiUrl(v);
      await app.reload();
    }
  }
}
