import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'customers_page.dart' show Initial;
import 'telegram_card.dart';

class ProfilePage extends StatefulWidget {
  const ProfilePage({super.key});

  @override
  State<ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<ProfilePage> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _new = TextEditingController();
  final _repeat = TextEditingController();
  bool _busy = false;

  Json? _info;
  String? _health;
  bool _healthy = false;

  @override
  void initState() {
    super.initState();
    _checkServer();
  }

  /// GET / (name and version) and GET /health (is the database up).
  Future<void> _checkServer() async {
    setState(() {
      _health = null;
      _healthy = false;
    });
    final api = context.api;
    try {
      final info = await api.app.getInfo();
      if (mounted) setState(() => _info = info);
    } on ApiException catch (e) {
      if (mounted) setState(() => _health = e.message);
      return;
    }
    try {
      final health = await api.app.health();
      if (!mounted) return;
      setState(() {
        _healthy = health['database'] == 'up';
        _health = _healthy ? 'Ҳама чиз кор мекунад' : 'База: ${health['database']}';
      });
    } on ApiException catch (e) {
      if (mounted) setState(() => _health = e.statusCode == 503 ? 'База кор намекунад. Ба соҳиби сервер хабар диҳед.' : e.message);
    }
  }

  Future<void> _changePassword() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      await context.api.auth.changePassword(
        ChangePasswordDto(currentPassword: _current.text, newPassword: _new.text),
      );
      if (!mounted) return;
      _form.currentState!.reset();
      _current.clear();
      _new.clear();
      _repeat.clear();
      showMessage(context, 'Парол иваз шуд');
    } on ApiException catch (e) {
      if (mounted) showMessage(context, e.message, error: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    final session = context.session;
    final info = _info;
    const gap = SizedBox(height: 18);
    return PageFrame(
      title: 'Профил',
      hint: me.isSuper ? 'Хабарҳо дар Telegram, пароли шумо ва ҳолати сервер.' : 'Пароли шумо ва ҳолати сервер.',
      child: ListView(padding: EdgeInsets.fromLTRB(gutter(context), 8, gutter(context), 32), children: [
        Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 620),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Plate(
                padding: const EdgeInsets.all(18),
                child: Row(children: [
                  Initial(me.fullName),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(me.fullName, style: Shop.title(22)),
                      const SizedBox(height: 2),
                      Text('Логин: ${me.username}'),
                      Text('${me.role.label}: ${me.role.about}', style: Theme.of(context).textTheme.bodySmall),
                    ]),
                  ),
                ]),
              ),
              if (me.isSuper) ...[gap, const TelegramCard()],
              gap,
              SectionCard(
                title: 'Пароли худро иваз кардан',
                child: Form(
                  key: _form,
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    TextFormField(
                      controller: _current,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Пароли ҳозира'),
                      validator: requiredRule,
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _new,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Пароли нав', helperText: 'Ақаллан 8 аломат'),
                      validator: (v) => (v ?? '').length < 8 ? 'Ақаллан 8 аломат' : null,
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _repeat,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Пароли нав боз як бор'),
                      validator: (v) => v == _new.text ? null : 'Паролҳо як хел нестанд',
                    ),
                    const SizedBox(height: 18),
                    Align(
                      alignment: Alignment.centerLeft,
                      child: FilledButton(
                        onPressed: _busy ? null : _changePassword,
                        child: const Text('Паролро иваз кардан'),
                      ),
                    ),
                  ]),
                ),
              ),
              gap,
              SectionCard(
                title: 'Сервер',
                trailing: IconButton(
                  onPressed: _checkServer,
                  icon: const Icon(Icons.refresh),
                  tooltip: 'Боз санҷидан',
                ),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Icon(
                      _health == null ? Icons.hourglass_empty : (_healthy ? Icons.check_circle : Icons.error),
                      color: _health == null ? Shop.dim : (_healthy ? Shop.emerald : Shop.magentaDeep),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(_health ?? 'Месанҷам...', style: const TextStyle(fontWeight: FontWeight.w700)),
                    ),
                  ]),
                  const SizedBox(height: 8),
                  SelectableText(
                    '${session.baseUrl}${info == null ? '' : ' · ${info['name'] ?? ''} ${info['version'] ?? ''}'}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  SelectableText(
                    'Барои барномасозон: ${session.baseUrl}${info?['docs'] ?? '/docs'}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ]),
              ),
              gap,
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  onPressed: () async {
                    if (await confirm(context, 'Аз панел мебароед?', yes: 'Баромадан')) await session.logout();
                  },
                  icon: const Icon(Icons.logout),
                  label: const Text('Аз панел баромадан'),
                ),
              ),
            ]),
          ),
        ),
      ]),
    );
  }
}
