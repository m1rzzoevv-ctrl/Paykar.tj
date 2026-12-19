// Head-up display over the store (web: src/ui/hud.ts and the .hud styles).
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../app.dart';
import '../i18n.dart';
import '../models.dart';
import '../world/map2d.dart';
import 'icons.dart';
import 'kit.dart';

const _miniScale = 12.0; // px per metre

class Hud extends StatelessWidget {
  final ShopApp app;
  const Hud(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final pad = MediaQuery.paddingOf(context);
    final l = math.max(16.0, pad.left), r = math.max(16.0, pad.right), t = math.max(16.0, pad.top), b = math.max(16.0, pad.bottom);
    final narrow = MediaQuery.sizeOf(context).width < 760;
    final mini = narrow ? 110.0 : 152.0;
    final card = app.hover?.product;
    final inBag = card != null ? s.qty(card.id) : 0;
    return Stack(
      children: [
        // the aim point
        Center(
          child: AnimatedScale(
            scale: card != null ? 1.7 : 1,
            duration: const Duration(milliseconds: 120),
            child: Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(
                color: card != null ? K.band : Colors.white,
                shape: BoxShape.circle,
                boxShadow: const [BoxShadow(color: Color(0xBF140C0A), spreadRadius: 1.5)],
              ),
            ),
          ),
        ),
        // minimap and department blade
        Positioned(
          left: l,
          top: t,
          width: mini,
          child: Column(
            children: [
              GestureDetector(onTap: () => app.open(PanelName.map), child: _Mini(app, mini)),
              _Blade(app),
            ],
          ),
        ),
        // route guide
        if (app.guide != null)
          Positioned(
            left: narrow ? l : null,
            right: narrow ? r : null,
            top: narrow ? t + mini + 70 : t,
            child: Align(alignment: Alignment.topCenter, child: _GuideView(app)),
          ),
        // search, menu, basket
        Positioned(
          right: r,
          top: t,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _Rnd('search', () => app.open(PanelName.search)),
              const SizedBox(width: 8),
              _Rnd('menu', () => app.open(PanelName.menu)),
              const SizedBox(width: 10),
              _Bag(app, narrow),
            ],
          ),
        ),
        // product card and the till prompt
        Positioned(
          left: 12,
          right: 12,
          bottom: b + 110,
          child: Center(
            child: card != null
                ? _Card(app, card, inBag, narrow)
                : app.nearTill
                    ? _Near(app)
                    : const SizedBox.shrink(),
          ),
        ),
        // touch controls
        _Stick(app, l, b),
        Positioned(
          right: r + 4,
          bottom: b + 10,
          child: GestureDetector(
            onTap: () => app.take(),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 120),
              width: 86,
              height: 86,
              decoration: BoxDecoration(
                color: card != null ? K.red : const Color(0xB83B3B42),
                shape: BoxShape.circle,
                boxShadow: const [
                  BoxShadow(color: Color(0xB0FFFFFF), spreadRadius: 2),
                  BoxShadow(color: Color(0x66140A05), blurRadius: 18, offset: Offset(0, 5)),
                ],
              ),
              child: const Center(child: Ico('basket', size: 38, color: Colors.white)),
            ),
          ),
        ),
        if (card != null && inBag > 0)
          Positioned(
            right: r + 104,
            bottom: b + 12,
            child: GestureDetector(
              onTap: app.put,
              child: Container(
                height: 52,
                padding: const EdgeInsets.symmetric(horizontal: 12),
                decoration: BoxDecoration(
                  color: K.paper,
                  borderRadius: BorderRadius.circular(26),
                  boxShadow: const [BoxShadow(color: Color(0x66140A05), blurRadius: 14, offset: Offset(0, 4))],
                ),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Ico('minus', size: 20),
                  const SizedBox(width: 6),
                  Text(s.t('card.put'), style: rb(16, w: 600)),
                ]),
              ),
            ),
          ),
      ],
    );
  }
}

class _Rnd extends StatelessWidget {
  final String icon;
  final VoidCallback onTap;
  const _Rnd(this.icon, this.onTap);
  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 50,
        height: 50,
        decoration: BoxDecoration(
          color: K.rail,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0x30FFFFFF)),
          boxShadow: const [BoxShadow(color: Color(0x59140A05), blurRadius: 12, offset: Offset(0, 4))],
        ),
        child: Center(child: Ico(icon, color: Colors.white)),
      ),
    );
  }
}

class _Bag extends StatelessWidget {
  final ShopApp app;
  final bool narrow;
  const _Bag(this.app, this.narrow);
  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final n = s.count;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        GestureDetector(
          onTap: () => app.open(PanelName.basket),
          child: Container(
            constraints: const BoxConstraints(minHeight: 50),
            padding: const EdgeInsets.fromLTRB(12, 6, 14, 6),
            decoration: BoxDecoration(
              color: K.red,
              borderRadius: corners(14, 25),
              boxShadow: const [
                BoxShadow(color: Color(0x88FFFFFF), spreadRadius: 1.5),
                BoxShadow(color: Color(0x61140A05), blurRadius: 14, offset: Offset(0, 4)),
              ],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                TweenAnimationBuilder<double>(
                  key: ValueKey(app.bagBump),
                  tween: Tween(begin: 0, end: 1),
                  duration: const Duration(milliseconds: 340),
                  builder: (context, k, child) {
                    final hit = app.bagBump > 0 ? math.sin(k * math.pi) : 0.0;
                    return Transform.translate(
                      offset: Offset(0, 5 * hit),
                      child: Transform.rotate(angle: -0.09 * hit, child: Transform.scale(scale: 1 + 0.08 * hit, child: child)),
                    );
                  },
                  child: SizedBox(
                    width: 40,
                    height: 34,
                    child: Stack(clipBehavior: Clip.none, children: [
                      const Positioned(left: 0, bottom: 0, child: Ico('basket', size: 28, color: Colors.white)),
                      if (n > 0)
                        Positioned(
                          left: 15,
                          top: -4,
                          child: Container(
                            constraints: const BoxConstraints(minWidth: 22),
                            height: 22,
                            padding: const EdgeInsets.symmetric(horizontal: 5),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: K.yellow,
                              borderRadius: BorderRadius.circular(11),
                              border: Border.all(color: K.red, width: 2),
                            ),
                            child: Text('$n', style: rb(13, w: 700, height: 1)),
                          ),
                        ),
                    ]),
                  ),
                ),
                const SizedBox(width: 6),
                Text(
                  n > 0 ? money(s.sums.total) : s.t('hud.empty'),
                  style: rb(n > 0 ? (narrow ? 16 : 20) : (narrow ? 16 : 17), w: 700, italic: true, color: Colors.white, height: 1),
                ),
              ],
            ),
          ),
        ),
        // the till tape: one line per thing put in or taken out
        Padding(
          padding: const EdgeInsets.only(right: 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              for (final st in app.strips)
                TweenAnimationBuilder<double>(
                  key: ValueKey(st.id),
                  tween: Tween(begin: 0, end: 1),
                  duration: const Duration(milliseconds: 220),
                  builder: (context, k, child) => ClipRect(child: Align(heightFactor: k, alignment: Alignment.bottomCenter, child: Opacity(opacity: k, child: child))),
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 190, maxWidth: 250),
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                    decoration: const BoxDecoration(color: K.paper, border: Border(bottom: BorderSide(color: Color(0xFFB9AB98), width: 1.5))),
                    child: Row(children: [
                      Expanded(child: Text(st.p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: 'monospace', fontSize: 13, color: K.ink))),
                      const SizedBox(width: 8),
                      Text('${st.minus ? '−' : '+'}${money(st.p.price)}',
                          style: TextStyle(fontFamily: 'monospace', fontSize: 13, fontWeight: FontWeight.w700, color: st.minus ? K.redD : K.green)),
                    ]),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Mini extends StatefulWidget {
  final ShopApp app;
  final double size;
  const _Mini(this.app, this.size);
  @override
  State<_Mini> createState() => _MiniState();
}

class _MiniState extends State<_Mini> {
  ui.Picture? _plan;
  Object? _for;

  @override
  Widget build(BuildContext context) {
    final l = widget.app.lay;
    if (l != null && _for != l) {
      _plan = renderPlan(l, widget.app.store.colorOf, _miniScale);
      _for = l;
    }
    return Container(
      width: widget.size,
      height: widget.size,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        color: Color(0xFFCFC6B8),
        boxShadow: [
          BoxShadow(color: K.rail, spreadRadius: 4),
          BoxShadow(color: Color(0x40FFFFFF), spreadRadius: 5),
          BoxShadow(color: Color(0x66140A05), blurRadius: 18, offset: Offset(0, 6)),
        ],
      ),
      child: ClipOval(
        child: CustomPaint(painter: _MiniPainter(widget.app, _plan), size: Size.square(widget.size)),
      ),
    );
  }
}

class _MiniPainter extends CustomPainter {
  final ShopApp app;
  final ui.Picture? plan;
  _MiniPainter(this.app, this.plan) : super(repaint: app.frameTick);

  @override
  void paint(Canvas c, Size size) {
    final l = app.lay;
    if (l == null || plan == null) return;
    // the website draws at 304 px and shows it at 152; keep the same scale for the size we have
    final k = size.width / 152;
    final p = app.player;
    c.save();
    c.translate(size.width / 2, size.height / 2);
    c.scale(k / 2);
    c.rotate(p.yaw);
    final me = toMap(l, _miniScale, p.x, p.z);
    c.translate(-me.dx, -me.dy);
    c.drawPicture(plan!);
    drawRoute(c, l, _miniScale, app.routePts, 4);
    c.restore();
    c.save();
    c.translate(size.width / 2, size.height / 2);
    c.scale(k / 2);
    drawYou(c, 0, 0, 0, 11);
    c.restore();
  }

  @override
  bool shouldRepaint(_MiniPainter o) => o.plan != plan;
}

class _Blade extends StatelessWidget {
  final ShopApp app;
  const _Blade(this.app);
  @override
  Widget build(BuildContext context) {
    final name = app.deptName;
    return AnimatedOpacity(
      opacity: name == null ? 0 : 1,
      duration: const Duration(milliseconds: 200),
      child: TweenAnimationBuilder<double>(
        key: ValueKey(app.deptBump),
        tween: Tween(begin: 0, end: 1),
        duration: const Duration(milliseconds: 900),
        builder: (context, k, child) {
          // swing: 7° → −4° → 2° → 0
          final a = k < 0.3 ? 7 + (-4 - 7) * (k / 0.3) : k < 0.6 ? -4 + 6 * ((k - 0.3) / 0.3) : 2 * (1 - (k - 0.6) / 0.4);
          return Transform.rotate(angle: a * math.pi / 180, alignment: const Alignment(0, -2), child: child);
        },
        child: Transform.translate(
          offset: const Offset(0, -10),
          child: Container(
            constraints: const BoxConstraints(minWidth: 96, maxWidth: 190),
            padding: const EdgeInsets.fromLTRB(18, 8, 18, 9),
            decoration: BoxDecoration(
              color: Color(0xFF000000 | app.deptColor),
              borderRadius: corners(16, 26),
              boxShadow: const [BoxShadow(color: Color(0x88FFFFFF), spreadRadius: 1.5), BoxShadow(color: Color(0x59140A05), blurRadius: 12, offset: Offset(0, 4))],
            ),
            child: Text(name ?? '', textAlign: TextAlign.center, style: rb(15, w: 700, italic: true, color: Colors.white, height: 1.15)),
          ),
        ),
      ),
    );
  }
}

class _GuideView extends StatelessWidget {
  final ShopApp app;
  const _GuideView(this.app);
  @override
  Widget build(BuildContext context) {
    final g = app.guide!;
    final s = app.store;
    return Container(
      padding: const EdgeInsets.all(7),
      decoration: BoxDecoration(
        color: K.paper,
        borderRadius: corners(16, 27),
        boxShadow: const [BoxShadow(color: Color(0x59140A05), blurRadius: 16, offset: Offset(0, 4))],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(color: g.here ? K.green : K.red, shape: BoxShape.circle),
            child: Center(child: Ico(g.here ? 'check' : 'arrow', color: Colors.white)),
          ),
          const SizedBox(width: 12),
          Flexible(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(g.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: rb(16, w: 600, height: 1.2)),
                Text(g.here ? s.t('guide.here') : s.t('guide.m', {'m': math.max(1, g.dist.round())}), style: rb(15, color: K.dim, height: 1.2)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          GestureDetector(
            onTap: () => app.clearRoute(true),
            child: const SizedBox(width: 38, height: 38, child: Center(child: Ico('x', size: 18))),
          ),
        ],
      ),
    );
  }
}

class _Card extends StatelessWidget {
  final ShopApp app;
  final Product p;
  final int inBag;
  final bool narrow;
  const _Card(this.app, this.p, this.inBag, this.narrow);
  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final sale = p.sale;
    final pct = sale ? ((1 - p.price / p.oldPrice!) * 100).round() : 0;
    final meta = [p.size, if (p.unit == 'kg') s.t('card.perKg'), catName(s.catById[p.categoryId], s.lang)].where((e) => e.isNotEmpty).join(' · ');
    final inText = inBag > 0
        ? s.t('card.in', {'n': inBag})
        : p.stock > 0 && p.stock < 10
            ? s.t('card.left', {'n': p.stock})
            : '';
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 470),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (sale)
            Container(
              margin: const EdgeInsets.only(left: 18),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
              decoration: const BoxDecoration(color: K.red, borderRadius: BorderRadius.vertical(top: Radius.circular(10))),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Text(s.t('card.sale'), style: rb(15, w: 700, italic: true, color: Colors.white, height: 1.15)),
                const SizedBox(width: 10),
                Text(s.t('card.off', {'p': pct}), style: rb(15, w: 700, italic: true, color: const Color(0xFFFFF5BF), height: 1.15)),
              ]),
            ),
          Ticket(
            color: sale ? K.yellow : K.paper,
            notch: 9,
            shadow: K.shade,
            padding: const EdgeInsets.fromLTRB(14, 12, 18, 12),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 68),
              child: Row(
                children: [
                  ProductPic(s, p, size: 72),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (p.brand.isNotEmpty) Text(p.brand, style: rb(14, color: sale ? const Color(0xFF574B33) : K.dim, height: 1.2)),
                        Text(p.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: rb(17, w: 600, height: 1.2)),
                        if (meta.isNotEmpty) Text(meta, style: rb(14, color: sale ? const Color(0xFF574B33) : K.dim, height: 1.2)),
                      ],
                    ),
                  ),
                  const SizedBox(width: 14),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Price(s, p.price, size: narrow ? 30 : 40, unit: p.unit),
                      if (sale) ...[
                        const SizedBox(height: 5),
                        Text(money(p.oldPrice!), style: struck(rb(15, italic: true))),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (p.stock <= 0 || inText.isNotEmpty)
            Container(
              constraints: const BoxConstraints(minHeight: 38),
              margin: const EdgeInsets.symmetric(horizontal: -6),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 7),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(3),
                gradient: const LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [K.railL, K.rail, K.rail, K.railD],
                  stops: [0, 0.18, 0.82, 1],
                ),
              ),
              child: Row(children: [
                if (p.stock <= 0) Text(s.t('card.out'), style: rb(15, color: K.onRail)),
                const Spacer(),
                if (inText.isNotEmpty) Text(inText, style: rb(15, w: 600, color: K.band)),
              ]),
            ),
        ],
      ),
    );
  }
}

class _Near extends StatelessWidget {
  final ShopApp app;
  const _Near(this.app);
  @override
  Widget build(BuildContext context) {
    final empty = app.store.count == 0;
    return GestureDetector(
      onTap: () => app.open(PanelName.till),
      child: Container(
        constraints: const BoxConstraints(minHeight: 52),
        padding: const EdgeInsets.fromLTRB(10, 8, 18, 8),
        decoration: BoxDecoration(
          color: K.paper,
          borderRadius: corners(16, 26),
          boxShadow: const [BoxShadow(color: Color(0x61140A05), blurRadius: 16, offset: Offset(0, 4))],
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(color: empty ? K.rail : K.red, shape: BoxShape.circle),
            child: const Center(child: Ico('till', color: Colors.white)),
          ),
          const SizedBox(width: 12),
          Flexible(child: Text(app.store.t(empty ? 'hud.tillEmpty' : 'hud.till'), style: rb(18, w: 600, height: 1.2))),
        ]),
      ),
    );
  }
}

class _Stick extends StatelessWidget {
  final ShopApp app;
  final double l, b;
  const _Stick(this.app, this.l, this.b);
  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final on = app.stickKnob != null;
    final centre = on ? app.stickO : Offset(l + 60, size.height - b - 62);
    return Positioned(
      left: centre.dx - 54,
      top: centre.dy - 54,
      child: IgnorePointer(
        child: Container(
          width: 108,
          height: 108,
          decoration: BoxDecoration(
            color: on ? const Color(0x802A2A30) : const Color(0x572A2A30),
            shape: BoxShape.circle,
            border: Border.all(color: const Color(0xA0FFFFFF), width: 2),
          ),
          child: ValueListenableBuilder<int>(
            valueListenable: app.frameTick,
            builder: (context, _, _) {
              final k = app.stickKnob ?? Offset.zero;
              return Center(
                child: Transform.translate(
                  offset: k,
                  child: Container(
                    width: 50,
                    height: 50,
                    decoration: const BoxDecoration(
                      color: K.paper,
                      shape: BoxShape.circle,
                      boxShadow: [BoxShadow(color: Color(0x73140A05), blurRadius: 8, offset: Offset(0, 2))],
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
