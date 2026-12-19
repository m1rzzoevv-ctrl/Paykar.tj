// Title and error screens (web: src/ui/title.ts and the .title / .err styles).
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../app.dart';
import 'icons.dart';
import 'kit.dart';

class TitleScreen extends StatelessWidget {
  final ShopApp app;
  const TitleScreen(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final size = MediaQuery.sizeOf(context);
    final pad = MediaQuery.paddingOf(context);
    final ready = app.state == AppState.title;
    final left = size.width < 760 ? 16.0 : (size.width * 0.09).clamp(16.0, 190.0);
    final wire = math.min(size.height * 0.08, 96.0);
    final posterH = (size.height * 0.43).clamp(230.0, 380.0);
    // a few real products in the poster picture, sale first
    final pick = [...s.products]..sort((a, b) => (b.oldPrice != null ? 1 : 0) - (a.oldPrice != null ? 1 : 0));
    final pics = pick.take(5).toList();
    const drops = [6, -4, 0, -6, 4];

    Widget ctl(String icon, String key) => Ticket(
          notch: 6,
          padding: const EdgeInsets.fromLTRB(13, 7, 16, 7),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 30),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              Ico(icon, color: K.red),
              const SizedBox(width: 10),
              Text(s.t(key), style: rb(15, w: 500, height: 1.2)),
            ]),
          ),
        );

    final hang = SizedBox(
      width: math.min(400, size.width - 32),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        // the two wires it hangs from
        SizedBox(
          height: wire + pad.top,
          child: FractionallySizedBox(
            widthFactor: 0.76,
            child: Container(decoration: const BoxDecoration(border: Border.symmetric(vertical: BorderSide(color: Color(0x90FFFFFF), width: 1.5)))),
          ),
        ),
        Container(
          height: posterH,
          decoration: const BoxDecoration(
            color: K.red,
            borderRadius: BorderRadius.vertical(top: Radius.circular(5), bottom: Radius.circular(2)),
            boxShadow: [BoxShadow(color: Color(0x800F0602), blurRadius: 28, offset: Offset(0, 12))],
          ),
          clipBehavior: Clip.antiAlias,
          child: Stack(children: [
            Positioned(
              left: 24,
              top: 16,
              child: Text.rich(TextSpan(children: [
                TextSpan(text: 'Paykar', style: rb(60, w: 800, italic: true, color: Colors.white, height: 1).copyWith(letterSpacing: -1.2)),
                TextSpan(text: '.tj', style: rb(33, w: 800, italic: true, color: K.band, height: 1)),
              ])),
            ),
            Positioned(right: 22, top: 22, child: Text('3D', style: rb(34, w: 800, italic: true, color: K.band, height: 1))),
            Positioned(
              top: 96,
              bottom: 56,
              left: 0,
              right: 0,
              child: Center(
                child: AspectRatio(
                  aspectRatio: 1.36,
                  child: Container(
                    decoration: const BoxDecoration(color: Colors.white, borderRadius: BorderRadius.all(Radius.elliptical(200, 160))),
                    child: LayoutBuilder(builder: (context, c) {
                      final h = c.maxHeight * 0.8 * 0.7;
                      return Stack(clipBehavior: Clip.none, children: [
                        Positioned(
                          left: -c.maxWidth * 0.06,
                          right: -c.maxWidth * 0.06,
                          bottom: c.maxHeight * 0.12,
                          height: c.maxHeight * 0.8,
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              for (var i = 0; i < pics.length; i++)
                                Transform.translate(
                                  offset: Offset(0, h * drops[i] / 100),
                                  child: SizedBox(width: h * 0.86, child: OverflowBox(maxWidth: h, child: ProductPic(s, pics[i], size: h))),
                                ),
                            ],
                          ),
                        ),
                      ]);
                    }),
                  ),
                ),
              ),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Container(
                constraints: const BoxConstraints(minHeight: 44),
                color: K.band,
                padding: const EdgeInsets.fromLTRB(24, 9, 24, 10),
                child: Text(s.t('title.band'), textAlign: TextAlign.center, style: rb(21, w: 700, italic: true, color: const Color(0xFFC01C14), height: 1.2)),
              ),
            ),
          ]),
        ),
        // the sheet under the poster, clipped on with two rings
        Stack(clipBehavior: Clip.none, children: [
          Container(
            margin: const EdgeInsets.only(top: 13),
            padding: const EdgeInsets.fromLTRB(24, 18, 24, 22),
            decoration: BoxDecoration(
              color: K.paper,
              borderRadius: BorderRadius.circular(4),
              border: Border.all(color: K.red, width: 4),
              boxShadow: const [BoxShadow(color: Color(0x800F0602), blurRadius: 28, offset: Offset(0, 12))],
            ),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Text(s.t('title.what'), style: rb(17, height: 1.35)),
              if (!ready) ...[
                const SizedBox(height: 22),
                ClipRRect(
                  borderRadius: BorderRadius.circular(3),
                  child: LinearProgressIndicator(value: app.progress, minHeight: 6, color: K.red, backgroundColor: const Color(0xFFE6DCCB)),
                ),
                const SizedBox(height: 10),
                Text(s.t(app.stepKey), style: rb(16, color: K.dim)),
              ] else ...[
                const SizedBox(height: 16),
                SizedBox(
                  height: 62,
                  child: Material(
                    color: K.red,
                    borderRadius: corners(14, 23),
                    child: InkWell(
                      borderRadius: corners(14, 23),
                      onTap: app.enter,
                      child: Center(child: Text(s.t('title.enter'), style: rb(23, w: 700, italic: true, color: Colors.white, height: 1.15))),
                    ),
                  ),
                ),
                if (s.count > 0) Padding(padding: const EdgeInsets.only(top: 12), child: Text(s.t('title.kept', {'n': s.count}), style: rb(15, color: K.dim))),
                Padding(padding: const EdgeInsets.only(top: 12), child: Text(s.t('title.demo'), style: rb(15, color: K.dim))),
              ],
            ]),
          ),
          for (final x in [34.0, null])
            Positioned(
              left: x,
              right: x == null ? 34 : null,
              top: -6,
              child: Container(width: 10, height: 27, decoration: BoxDecoration(border: Border.all(color: const Color(0xFFD9DADD), width: 2.5), borderRadius: BorderRadius.circular(5))),
            ),
        ]),
      ]),
    );

    return Container(
      decoration: const BoxDecoration(gradient: LinearGradient(colors: [Color(0x8018100D), Color(0x00000000)], stops: [0, 0.6])),
      child: Stack(children: [
        Positioned.fill(
          child: SingleChildScrollView(
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: size.height),
              child: Column(
                crossAxisAlignment: size.width < 760 ? CrossAxisAlignment.center : CrossAxisAlignment.start,
                children: [
                  Padding(padding: EdgeInsets.only(left: size.width < 760 ? 0 : left, bottom: 24), child: hang),
                  // controls on a dark rail at the bottom
                  Container(
                    width: double.infinity,
                    padding: EdgeInsets.fromLTRB(left, 12, math.max(16, pad.right), 12 + pad.bottom),
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [K.railL, K.rail, K.rail, K.railD], stops: [0, 0.08, 0.9, 1]),
                      boxShadow: [BoxShadow(color: Color(0x660F0602), blurRadius: 24, offset: Offset(0, -6))],
                    ),
                    child: Wrap(spacing: 12, runSpacing: 8, children: [ctl('hand', 'ctl.stick'), ctl('hand', 'ctl.drag'), ctl('basket', 'ctl.tap')]),
                  ),
                ],
              ),
            ),
          ),
        ),
        Positioned(right: math.max(16, pad.right), top: math.max(16, pad.top), child: LangSwitch(s)),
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
    return Container(
      color: K.railD,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(16),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: Container(
          padding: const EdgeInsets.fromLTRB(24, 18, 24, 22),
          decoration: BoxDecoration(color: K.paper, borderRadius: BorderRadius.circular(4), border: Border.all(color: K.red, width: 4)),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(s.t('err.title'), style: rb(26, w: 800, italic: true, height: 1.15)),
            Padding(padding: const EdgeInsets.only(top: 8, bottom: 18), child: Text(app.errorWhy ?? '', style: rb(17))),
            Btn(s.t('err.retry'), icon: 'reload', onTap: app.boot),
            const SizedBox(height: 10),
            LinkBtn('${s.t('menu.server')}: ${s.api.baseUrl}', icon: 'server', onTap: () => _editServer(context)),
            const SizedBox(height: 10),
            Text(app.errorDetail ?? '', style: const TextStyle(fontFamily: 'monospace', fontSize: 13, height: 1.4, color: K.dim)),
          ]),
        ),
      ),
    );
  }

  Future<void> _editServer(BuildContext context) async {
    final s = app.store;
    final c = TextEditingController(text: s.api.baseUrl);
    final v = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: K.paper,
        title: Text(s.t('menu.server'), style: rb(20, w: 700, italic: true)),
        content: TextField(controller: c, keyboardType: TextInputType.url, style: rb(16)),
        actions: [
          LinkBtn(s.t('menu.cancel'), onTap: () => Navigator.pop(ctx)),
          Btn(s.t('menu.save'), small: true, onTap: () => Navigator.pop(ctx, c.text)),
        ],
      ),
    );
    if (v != null) {
      s.setApiUrl(v);
      await app.boot();
    }
  }
}
