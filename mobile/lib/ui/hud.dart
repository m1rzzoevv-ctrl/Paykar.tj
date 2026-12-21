// Head-up display over the store (web: src/ui/Hud.tsx and the .hud styles).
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
    final guide = app.guide != null ? _GuideView(app) : null;
    return Stack(
      children: [
        // the aim point
        Center(
          child: AnimatedScale(
            scale: card != null ? 1.8 : 1,
            duration: const Duration(milliseconds: 120),
            child: Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: card != null ? K.saf : Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: K.ind, width: 2),
              ),
            ),
          ),
        ),
        // minimap and the department pennant
        Positioned(
          left: l,
          top: t,
          child: RepaintBoundary(child: GestureDetector(onTap: () => app.open(PanelName.map), child: _Mini(app, mini))),
        ),
        Positioned(
          left: math.max(0, l + mini / 2 - 95),
          top: t + mini + 14,
          width: 190,
          child: RepaintBoundary(child: Center(child: _Blade(app))),
        ),
        if (guide != null)
          narrow
              ? Positioned(left: 16, right: 16, top: t + mini + 74, child: Center(child: guide))
              : Positioned(left: 260, right: 260, top: t, child: Align(alignment: Alignment.topCenter, child: guide)),
        // search, menu, basket
        Positioned(
          right: r,
          top: t,
          child: RepaintBoundary(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _Rnd('search', () => app.open(PanelName.search)),
                const SizedBox(width: 6),
                _Rnd('menu', () => app.open(PanelName.menu)),
                const SizedBox(width: 6),
                _Bag(app, narrow),
              ],
            ),
          ),
        ),
        // the till tape hangs under the basket, clear of the buttons
        Positioned(right: r, top: t + 48, child: RepaintBoundary(child: _Tape(app, narrow ? 196 : 220))),
        // product card or the till prompt
        Positioned(
          left: 12,
          right: 12,
          bottom: b + 110,
          child: RepaintBoundary(
            child: Center(
              child: card != null
                  ? _Card(app, card, inBag, narrow)
                  : app.nearTill
                      ? _Near(app)
                      : const SizedBox.shrink(),
            ),
          ),
        ),
        // touch controls
        _Stick(app, l, b),
        Positioned(
          right: r + 4,
          bottom: b + 10,
          child: Press(
            onTap: () => app.take(),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 120),
              width: 86,
              height: 86,
              decoration: BoxDecoration(
                color: card != null ? K.saf : const Color(0xCC17163F),
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0x99FFFFFF), width: 2),
              ),
              child: Center(child: Ico('basket', size: 38, color: card != null ? K.ind : K.onInd)),
            ),
          ),
        ),
        if (card != null && inBag > 0)
          Positioned(
            right: r + 104,
            bottom: b + 12,
            child: Press(
              onTap: app.put,
              child: Container(
                height: 52,
                padding: const EdgeInsets.symmetric(horizontal: 14),
                decoration: const BoxDecoration(color: K.silk, borderRadius: pill, boxShadow: K.lift),
                child: Row(mainAxisSize: MainAxisSize.min, children: [
                  const Ico('minus', size: 20, color: K.ind),
                  const SizedBox(width: 6),
                  Text(s.t('card.put'), style: body(16, w: 600, color: K.ind)),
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
  Widget build(BuildContext context) => Press(
        onTap: onTap,
        child: Container(
          width: 48,
          height: 48,
          decoration: const BoxDecoration(color: K.ind, shape: BoxShape.circle, boxShadow: K.lift),
          child: Center(child: Ico(icon, color: K.onInd)),
        ),
      );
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
        Press(
          onTap: () => app.open(PanelName.basket),
          child: Container(
            constraints: const BoxConstraints(minHeight: 48),
            padding: const EdgeInsets.fromLTRB(11, 6, 14, 6),
            decoration: const BoxDecoration(color: K.saf, borderRadius: pill, boxShadow: K.lift),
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
                    width: n > 99 ? 46 : n > 0 ? 40 : 28,
                    height: 34,
                    child: Stack(clipBehavior: Clip.none, children: [
                      const Positioned(left: 0, bottom: 0, child: Ico('basket', size: 28, color: K.ind)),
                      if (n > 0)
                        Positioned(
                          left: 15,
                          top: -5,
                          child: Container(
                            constraints: const BoxConstraints(minWidth: 24),
                            height: 24,
                            padding: const EdgeInsets.symmetric(horizontal: 5),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(color: K.mag, borderRadius: pill, border: Border.all(color: K.saf, width: 2)),
                            child: Text('$n', style: body(12, w: 700, color: Colors.white, height: 1)),
                          ),
                        ),
                    ]),
                  ),
                ),
                const SizedBox(width: 6),
                // a phone has no room for the small change next to the map
                Text(n > 0 ? (narrow ? money(s.sums.total).split(',').first : money(s.sums.total)) : s.t('hud.empty'), style: disp(narrow ? 14 : 17, color: K.ind, height: 1)),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// The till tape: one line per thing put in or taken out.
class _Tape extends StatelessWidget {
  final ShopApp app;
  final double width;
  const _Tape(this.app, this.width);
  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        if (app.strips.isNotEmpty)
          Container(
            width: width,
            margin: const EdgeInsets.only(top: 6),
            clipBehavior: Clip.antiAlias,
            decoration: BoxDecoration(color: K.silk, borderRadius: BorderRadius.circular(10)),
            child: Column(
              children: [
                for (final st in app.strips)
                  TweenAnimationBuilder<double>(
                    key: ValueKey(st.id),
                    tween: Tween(begin: 0, end: 1),
                    duration: const Duration(milliseconds: 300),
                    curve: const Cubic(0.16, 1, 0.3, 1),
                    builder: (context, k, child) => ClipRect(child: Align(heightFactor: k, alignment: Alignment.bottomCenter, child: child)),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(border: st == app.strips.last ? null : const Border(bottom: BorderSide(color: K.line, width: 2))),
                      child: Row(children: [
                        Expanded(child: Text(st.p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: body(13))),
                        const SizedBox(width: 10),
                        Text('${st.minus ? '−' : '+'}${money(st.p.price)}', style: body(13, w: 700, color: st.minus ? K.magD : K.emeD)),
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
        color: K.mapBg,
        boxShadow: [BoxShadow(color: K.saf, spreadRadius: 7), BoxShadow(color: K.ind, spreadRadius: 5)],
      ),
      child: ClipOval(child: CustomPaint(painter: _MiniPainter(widget.app, _plan), size: Size.square(widget.size))),
    );
  }
}

class _MiniPainter extends CustomPainter {
  final ShopApp app;
  final ui.Picture? plan;
  _MiniPainter(this.app, this.plan) : super(repaint: app.miniTick);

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
    c.save();
    c.rotate(p.yaw);
    final me = toMap(l, _miniScale, p.x, p.z);
    c.translate(-me.dx, -me.dy);
    c.drawPicture(plan!);
    drawRoute(c, l, _miniScale, app.routePts, 4);
    c.restore();
    drawYou(c, 0, 0, 0, 11);
    c.restore();
  }

  @override
  bool shouldRepaint(_MiniPainter o) => o.plan != plan;
}

/// The department pennant: a strip of silk that unrolls under the map.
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
        duration: const Duration(milliseconds: 550),
        curve: const Cubic(0.16, 1, 0.3, 1),
        builder: (context, k, child) => ClipRect(child: Align(alignment: Alignment.topCenter, heightFactor: k, child: child)),
        child: ClipPath(
          clipper: _Pennant(),
          child: Container(
            constraints: const BoxConstraints(minWidth: 100, maxWidth: 190),
            color: Color(0xFF000000 | app.deptColor),
            child: IntrinsicWidth(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                const Selvedge(),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                  child: Text(name ?? '', textAlign: TextAlign.center, style: disp(12, color: Colors.white, height: 1.25)),
                ),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

class _Pennant extends CustomClipper<Path> {
  @override
  Path getClip(Size s) => Path()
    ..lineTo(s.width, 0)
    ..lineTo(s.width, s.height)
    ..lineTo(s.width / 2, s.height - 10)
    ..lineTo(0, s.height)
    ..close();
  @override
  bool shouldReclip(_Pennant o) => false;
}

class _GuideView extends StatelessWidget {
  final ShopApp app;
  const _GuideView(this.app);
  @override
  Widget build(BuildContext context) {
    final g = app.guide!;
    final s = app.store;
    return Container(
      padding: const EdgeInsets.all(6),
      decoration: const BoxDecoration(color: K.ind, borderRadius: pill, boxShadow: K.lift),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(color: g.here ? K.eme : K.saf, shape: BoxShape.circle),
            child: Center(child: Ico(g.here ? 'check' : 'arrow', color: g.here ? Colors.white : K.ind)),
          ),
          const SizedBox(width: 12),
          Flexible(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(g.title, maxLines: 2, overflow: TextOverflow.ellipsis, style: body(16, w: 600, color: K.onInd, height: 1.2)),
                Text(g.here ? s.t('guide.here') : s.t('guide.m', {'m': math.max(1, g.dist.round())}), style: body(14, color: K.onIndDim, height: 1.2)),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Press(
            onTap: () => app.clearRoute(true),
            child: const SizedBox(width: 40, height: 40, child: Center(child: Ico('x', size: 18, color: K.onInd))),
          ),
        ],
      ),
    );
  }
}

/// The shelf tag under the crosshair: an indigo plate with a selvedge, magenta for offers.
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
    final rail = p.stock <= 0 || inText.isNotEmpty;
    final sub = sale ? K.magText : K.onIndDim;
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 480),
      child: Stack(children: [
        Container(
          margin: EdgeInsets.only(top: sale ? 14 : 0),
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(color: sale ? K.mag : K.ind, borderRadius: BorderRadius.circular(14)),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Selvedge(height: 9),
              Padding(
                padding: EdgeInsets.fromLTRB(12, sale ? 18 : 12, 16, 12),
                child: Row(
                  children: [
                    ProductPic(s, p, size: narrow ? 64 : 76, plate: K.silk),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (p.brand.isNotEmpty) Text(p.brand, style: body(13, color: sub, height: 1.25)),
                          Text(p.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: body(17, w: 600, color: K.onInd, height: 1.25)),
                          if (meta.isNotEmpty) Text(meta, style: body(13, color: sub, height: 1.25)),
                        ],
                      ),
                    ),
                    const SizedBox(width: 10),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(money(p.price), style: disp(narrow ? 24 : 34, color: sale ? Colors.white : K.saf, height: 1)),
                        const SizedBox(height: 4),
                        Text(p.unit == 'kg' ? '${s.t('cur')}/${s.t('unit.kg')}' : s.t('cur'), style: body(13, w: 500, color: sub, height: 1)),
                        if (sale) ...[
                          const SizedBox(height: 6),
                          Text(money(p.oldPrice!), style: struck(body(14, color: K.magText, height: 1), K.saf)),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
              if (rail)
                Container(
                  color: K.ind2,
                  constraints: const BoxConstraints(minHeight: 40),
                  padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
                  child: Row(children: [
                    if (p.stock <= 0) Text(s.t('card.out'), style: body(14, color: K.onInd)),
                    const Spacer(),
                    if (inText.isNotEmpty) Text(inText, style: body(14, w: 600, color: K.saf)),
                  ]),
                ),
            ],
          ),
        ),
        if (sale)
          Positioned(
            left: 16,
            top: 0,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              decoration: const BoxDecoration(color: K.saf, borderRadius: pill),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                Text(s.t('card.sale'), style: disp(12, w: 700, color: K.ind)),
                const SizedBox(width: 10),
                Text(s.t('card.off', {'p': pct}), style: disp(12, w: 700, color: K.magD)),
              ]),
            ),
          ),
      ]),
    );
  }
}

class _Near extends StatelessWidget {
  final ShopApp app;
  const _Near(this.app);
  @override
  Widget build(BuildContext context) {
    final empty = app.store.count == 0;
    return Press(
      onTap: () => app.open(PanelName.till),
      child: Container(
        constraints: const BoxConstraints(minHeight: 56),
        padding: const EdgeInsets.fromLTRB(7, 7, 20, 7),
        decoration: const BoxDecoration(color: K.ind, borderRadius: pill, boxShadow: K.lift),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(color: empty ? K.ind3 : K.saf, shape: BoxShape.circle),
            child: Center(child: Ico('till', color: empty ? K.onInd : K.ind)),
          ),
          const SizedBox(width: 12),
          Flexible(child: Text(app.store.t(empty ? 'hud.tillEmpty' : 'hud.till'), style: body(17, w: 600, color: K.onInd, height: 1.2))),
        ]),
      ),
    );
  }
}

/// The joystick; only this widget repaints while a finger moves it.
class _Stick extends StatelessWidget {
  final ShopApp app;
  final double l, b;
  const _Stick(this.app, this.l, this.b);
  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    return Positioned.fill(
      child: IgnorePointer(
        child: RepaintBoundary(child: CustomPaint(painter: _StickPainter(app, Offset(l + 60, size.height - b - 62)))),
      ),
    );
  }
}

class _StickPainter extends CustomPainter {
  final ShopApp app;
  final Offset rest;
  _StickPainter(this.app, this.rest) : super(repaint: app.stickTick);
  @override
  void paint(Canvas c, Size size) {
    final knob = app.stickKnob;
    final o = knob != null ? app.stickO : rest;
    c.drawCircle(o, 54, Paint()..color = knob != null ? const Color(0x8C17163F) : const Color(0x5917163F));
    c.drawCircle(
      o,
      53,
      Paint()
        ..color = const Color(0x99FFFFFF)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
    c.drawCircle(o + (knob ?? Offset.zero), 25, Paint()..color = K.saf);
  }

  @override
  bool shouldRepaint(_StickPainter o) => o.rest != rest;
}
