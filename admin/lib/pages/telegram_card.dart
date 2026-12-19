import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';

Future<bool> _openOutside(Uri link) => launchUrl(link, mode: LaunchMode.externalApplication);

/// New orders in my Telegram (super admins only).
///
/// A bot cannot write first. So the server makes a one-time link, the admin
/// opens it and presses Start, and this card asks the server every few seconds
/// until the two are connected.
class TelegramCard extends StatefulWidget {
  const TelegramCard({super.key, this.openLink = _openOutside});

  final Future<bool> Function(Uri link) openLink;

  @override
  State<TelegramCard> createState() => _TelegramCardState();
}

class _TelegramCardState extends State<TelegramCard> {
  static const _askEvery = Duration(seconds: 3);

  TelegramStatusDto? _status;
  String? _error;
  bool _busy = false;

  /// The link waiting for Start in Telegram, if any.
  TelegramLinkDto? _link;
  Timer? _waiting;
  bool _asking = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _waiting?.cancel();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final status = await context.api.telegram.status();
      if (mounted) setState(() => _status = status);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  Future<void> _connect() async {
    setState(() => _busy = true);
    TelegramLinkDto? link;
    final ok = await runAction(context, () async => link = await context.api.telegram.link());
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (ok) _link = link;
    });
    if (!ok) return;
    _waiting?.cancel();
    _waiting = Timer.periodic(_askEvery, (_) => _ask());
  }

  /// Has Start been pressed yet?
  Future<void> _ask() async {
    final link = _link;
    if (link == null || _asking) return;
    if (DateTime.now().isAfter(link.expiresAt)) {
      _stopWaiting();
      showMessage(context, 'Вақти линк гузашт. Аз нав пайваст кунед.', error: true);
      return;
    }
    _asking = true;
    try {
      final status = await context.api.telegram.status();
      // Cancelled, or started again, while the server was answering.
      if (!mounted || _link != link || !status.connected) return;
      _stopWaiting();
      setState(() => _status = status);
      showMessage(context, 'Telegram пайваст шуд');
    } on ApiException {
      // The next question comes in a few seconds anyway.
    } finally {
      _asking = false;
    }
  }

  void _stopWaiting() {
    _waiting?.cancel();
    _waiting = null;
    setState(() => _link = null);
  }

  Future<void> _open() async {
    var opened = false;
    try {
      opened = await widget.openLink(Uri.parse(_link!.url));
    } on PlatformException {
      // No app and no browser took the link.
    }
    if (!opened && mounted) {
      showMessage(context, 'Telegram кушода нашуд. Линкро нусха гиред ва худатон кушоед.', error: true);
    }
  }

  Future<void> _copy() async {
    await Clipboard.setData(ClipboardData(text: _link!.url));
    if (mounted) showMessage(context, 'Линк нусха гирифта шуд');
  }

  Future<void> _test() async {
    setState(() => _busy = true);
    final ok = await runAction(
      context,
      () => context.api.telegram.test(),
      success: 'Фиристода шуд. Ба Telegram нигаред.',
    );
    if (!mounted) return;
    setState(() => _busy = false);
    // The bot may turn out to be blocked: then the server has disconnected it.
    if (!ok) _load();
  }

  Future<void> _disconnect() async {
    if (!await confirm(context, 'Хабарҳоро қатъ мекунед?',
        details: 'Бот дигар дар бораи фармоишҳои нав ба шумо наменависад.', yes: 'Қатъ кардан')) {
      return;
    }
    if (!mounted) return;
    if (await runAction(context, () => context.api.telegram.disconnect(), success: 'Хабарҳо қатъ шуданд') && mounted) {
      _load();
    }
  }

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Хабарҳо дар Telegram',
        hint: 'Вақте мизоҷ фармоиш медиҳад, бот дарҳол ба шумо менависад.',
        child: _content(context),
      );

  Widget _content(BuildContext context) {
    final status = _status;
    if (status == null) {
      return _error == null
          ? const Align(alignment: Alignment.centerLeft, child: CircularProgressIndicator())
          : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              FormError(_error!),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: _load,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Боз кӯшиш кардан'),
                ),
              ),
            ]);
    }
    if (!status.configured) {
      return const _Line(Icons.info_outline, Shop.dim, 'Бот ҳоло омода нест',
          'Соҳиби сервер бояд токени ботро дар TELEGRAM_BOT_TOKEN нависад.');
    }
    if (status.connected) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        _Line(Icons.check_circle, Shop.green, 'Пайваст аст: ${status.account ?? 'Telegram'}',
            'Хабари ҳар фармоиши нав ба ҳамин ҳисоб меояд.'),
        const SizedBox(height: 14),
        Wrap(spacing: 10, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
          OutlinedButton.icon(
            onPressed: _busy ? null : _test,
            icon: const Icon(Icons.send_outlined),
            label: const Text('Хабари санҷишӣ'),
          ),
          TextButton(onPressed: _busy ? null : _disconnect, child: const Text('Қатъ кардан')),
        ]),
      ]);
    }
    if (_link != null) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const _Step(1, 'Тугмаи зеринро пахш кунед, Telegram кушода мешавад.'),
        const _Step(2, 'Дар бот «Start»-ро пахш кунед.'),
        const _Step(3, 'Ба ин ҷо баргардед. Панел худаш мефаҳмад, ки пайваст шуд.'),
        const SizedBox(height: 8),
        Wrap(spacing: 10, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
          FilledButton.icon(
            onPressed: _open,
            icon: const Icon(Icons.open_in_new),
            label: const Text('Telegram-ро кушодан'),
          ),
          TextButton.icon(onPressed: _copy, icon: const Icon(Icons.copy), label: const Text('Нусхаи линк')),
          TextButton(onPressed: _stopWaiting, child: const Text('Бекор')),
        ]),
        const SizedBox(height: 14),
        const Row(children: [
          SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2.4)),
          SizedBox(width: 12),
          Expanded(child: Text('Интизори «Start»... Линк 10 дақиқа ва танҳо барои шумо кор мекунад.')),
        ]),
      ]);
    }
    return Align(
      alignment: Alignment.centerLeft,
      child: FilledButton.icon(
        onPressed: _busy ? null : _connect,
        icon: const Icon(Icons.notifications_active_outlined),
        label: const Text('Telegram-ро пайваст кардан'),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  const _Line(this.icon, this.color, this.title, this.about);

  final IconData icon;
  final Color color;
  final String title;
  final String about;

  @override
  Widget build(BuildContext context) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Icon(icon, color: color),
        const SizedBox(width: 10),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
            Text(about, style: Theme.of(context).textTheme.bodySmall),
          ]),
        ),
      ]);
}

class _Step extends StatelessWidget {
  const _Step(this.number, this.text);

  final int number;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: 8),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 26, child: Text('$number', style: Shop.heading(19, color: Shop.red))),
          Expanded(child: Text(text)),
        ]),
      );
}
