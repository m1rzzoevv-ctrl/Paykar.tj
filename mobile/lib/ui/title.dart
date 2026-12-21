// Title and error screens: a bolt of atlas hangs over the store
// (web: src/ui/Title.tsx and the .title / .err styles).
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../app.dart';
import 'icons.dart';
import 'kit.dart';

/// The indigo plate with a saffron edge that sits on the atlas.
class _Plate extends StatelessWidget {
  final Widget child;
  const _Plate({required this.child});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(20, 24, 20, 22),
        decoration: BoxDecoration(
          color: K.ind,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: K.saf, width: 3),
          boxShadow: K.lift,
        ),
        child: child,
      );
}

class TitleScreen extends StatelessWidget {
  final ShopApp app;
  const TitleScreen(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final size = MediaQuery.sizeOf(context);
    final pad = MediaQuery.paddingOf(context);
    final top = math.max(16.0, pad.top);
    final ready = app.state == AppState.title;
    final narrow = size.width < 760;
    // a few real products, offers first
    final pics = ([...s.products]..sort((a, b) => (b.oldPrice != null ? 1 : 0) - (a.oldPrice != null ? 1 : 0))).take(5).toList();

    Widget ctl(String icon, String key) => Container(
          constraints: const BoxConstraints(minHeight: 42),
          padding: const EdgeInsets.fromLTRB(12, 6, 16, 6),
          decoration: BoxDecoration(borderRadius: pill, border: Border.all(color: K.indLine, width: 2)),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Ico(icon, color: K.saf),
            const SizedBox(width: 10),
            Flexible(child: Text(s.t(key), style: body(14, w: 500, color: K.onInd, height: 1.2))),
          ]),
        );

    final plate = _Plate(
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          Expanded(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text.rich(TextSpan(children: [
                TextSpan(text: 'Paykar', style: disp(40, w: 800, color: Colors.white, height: 1)),
                TextSpan(text: '.tj', style: disp(17, w: 800, color: K.saf, height: 1)),
              ])),
            ),
          ),
          const SizedBox(width: 10),
          Container(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 5),
            decoration: const BoxDecoration(color: K.mag, borderRadius: pill),
            child: Text('3D', style: disp(15, w: 700, color: Colors.white, height: 1)),
          ),
        ]),
        const SizedBox(height: 12),
        Text(s.t('title.band'), style: disp(16, color: K.saf, height: 1.3)),
        // the products stand on a silk shelf
        Container(
          height: 104,
          margin: const EdgeInsets.only(top: 20, bottom: 4),
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(color: K.silk, borderRadius: BorderRadius.circular(14)),
          child: Stack(children: [
            const Positioned(left: 0, right: 0, bottom: 0, height: 12, child: ColoredBox(color: K.mapBg)),
            Positioned.fill(
              left: 12,
              right: 12,
              top: 12,
              bottom: 9,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  for (var i = 0; i < 5; i++)
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 3),
                        child: AspectRatio(
                          aspectRatio: 1,
                          child: i < pics.length
                              ? ProductPic(s, pics[i])
                              : DecoratedBox(decoration: BoxDecoration(color: const Color(0xFFE6DDEB), borderRadius: BorderRadius.circular(12))),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ]),
        ),
        const SizedBox(height: 14),
        Text(s.t('title.what'), style: body(16, color: K.onInd, height: 1.45)),
        if (!ready) ...[
          const SizedBox(height: 18),
          ClipRRect(
            borderRadius: pill,
            child: Container(
              height: 8,
              color: K.ind3,
              alignment: Alignment.centerLeft,
              child: AnimatedFractionallySizedBox(
                duration: const Duration(milliseconds: 300),
                widthFactor: app.progress.clamp(0.0, 1.0),
                child: const Selvedge(height: 8),
              ),
            ),
          ),
          const SizedBox(height: 10),
          Text(s.t(app.stepKey), style: body(15, color: K.onIndDim)),
        ] else ...[
          const SizedBox(height: 22),
          Btn(s.t('title.enter'), large: true, expand: true, onTap: app.enter),
          if (s.count > 0) Padding(padding: const EdgeInsets.only(top: 12), child: Text(s.t('title.kept', {'n': s.count}), style: body(14, color: K.onIndDim))),
          Padding(padding: const EdgeInsets.only(top: 12), child: Text(s.t('title.demo'), style: body(14, color: K.onIndDim))),
        ],
      ]),
    );

    return DecoratedBox(
      decoration: const BoxDecoration(gradient: LinearGradient(colors: [Color(0x990F0E2A), Color(0x000F0E2A)], stops: [0, 0.55])),
      child: Stack(children: [
        Column(children: [
          Expanded(
            child: Align(
              alignment: narrow ? Alignment.center : Alignment.centerLeft,
              child: Container(
                width: math.min(460, size.width),
                height: double.infinity,
                margin: EdgeInsets.only(left: narrow ? 0 : (size.width * 0.06).clamp(0, 140)),
                decoration: atlas(96),
                child: LayoutBuilder(
                  builder: (context, c) => SingleChildScrollView(
                    padding: EdgeInsets.fromLTRB(16, top + 64, 16, 24),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: math.max(0, c.maxHeight - top - 88)),
                      child: Center(child: plate),
                    ),
                  ),
                ),
              ),
            ),
          ),
          const Selvedge(),
          Container(
            width: double.infinity,
            color: K.ind,
            padding: EdgeInsets.fromLTRB(16, 12, 16, 12 + pad.bottom),
            child: Wrap(
              alignment: narrow ? WrapAlignment.start : WrapAlignment.center,
              spacing: 10,
              runSpacing: 8,
              children: [ctl('hand', 'ctl.stick'), ctl('hand', 'ctl.drag'), ctl('basket', 'ctl.tap')],
            ),
          ),
        ]),
        Positioned(left: 16, right: 16, top: top, child: Align(alignment: Alignment.topRight, child: LangSwitch(s))),
      ]),
    );
  }
}

class ErrorScreen extends StatelessWidget {
  final ShopApp app;
  const ErrorScreen(this.app, {super.key});
  @override
  Widget build(BuildContext context) {
    final s = app.store;
    return ColoredBox(
      color: K.night,
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Container(
            constraints: const BoxConstraints(maxWidth: 580),
            decoration: atlas(96),
            padding: const EdgeInsets.fromLTRB(16, 56, 16, 26),
            child: _Plate(
              child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(s.t('err.title'), style: disp(22, w: 700, color: Colors.white, height: 1.2)),
                Padding(padding: const EdgeInsets.only(top: 10, bottom: 20), child: Text(app.errorWhy ?? '', style: body(16, color: K.onInd))),
                Btn(s.t('err.retry'), icon: 'reload', onTap: app.boot),
                const SizedBox(height: 12),
                LinkBtn(
                  '${s.t('menu.server')}: ${s.api.baseUrl}',
                  icon: 'server',
                  color: K.saf,
                  onTap: () async {
                    final v = await askServer(context, s);
                    if (v == null) return;
                    s.setApiUrl(v);
                    await app.boot();
                  },
                ),
                const SizedBox(height: 12),
                Text(app.errorDetail ?? '', style: const TextStyle(fontFamily: 'monospace', fontSize: 13, height: 1.4, color: K.onIndDim)),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}
