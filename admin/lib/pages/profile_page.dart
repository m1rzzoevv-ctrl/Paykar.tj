import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';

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

  @override
  void initState() {
    super.initState();
    _checkServer();
  }

  /// GET / (name and version) and GET /health (is the database up).
  Future<void> _checkServer() async {
    setState(() => _health = null);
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
      if (mounted) setState(() => _health = health['database'] == 'up' ? 'база кор мекунад' : 'база: ${health['database']}');
    } on ApiException catch (e) {
      if (mounted) setState(() => _health = e.statusCode == 503 ? 'база кор намекунад' : e.message);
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
    return ListView(padding: const EdgeInsets.all(16), children: [
      PageBody(
        maxWidth: 600,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          SectionCard(
            title: 'Ман',
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(me.fullName, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 4),
              Text('Логин: ${me.username}'),
              Text('Нақш: ${me.role.label}'),
            ]),
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Сервер',
            trailing: IconButton(onPressed: _checkServer, icon: const Icon(Icons.refresh), tooltip: 'Санҷидан'),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              SelectableText('Суроға: ${session.baseUrl}'),
              if (info != null) Text('API: ${info['name'] ?? '—'} ${info['version'] ?? ''}'),
              Text('Ҳолат: ${_health ?? '...'}'),
              SelectableText('Swagger: ${session.baseUrl}${info?['docs'] ?? '/docs'}'),
            ]),
          ),
          const SizedBox(height: 16),
          SectionCard(
            title: 'Иваз кардани парол',
            child: Form(
              key: _form,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                TextFormField(
                  controller: _current,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Пароли ҳозира'),
                  validator: requiredRule,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _new,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Пароли нав', helperText: 'Ақаллан 8 аломат'),
                  validator: (v) => (v ?? '').length < 8 ? 'Ақаллан 8 аломат' : null,
                ),
                const SizedBox(height: 12),
                TextFormField(
                  controller: _repeat,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'Пароли нав боз як бор'),
                  validator: (v) => v == _new.text ? null : 'Паролҳо як хел нестанд',
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _busy ? null : _changePassword,
                  child: const Text('Иваз кардан'),
                ),
              ]),
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () async {
              if (await confirm(context, 'Аз панел баромадан?', yes: 'Баромадан')) await session.logout();
            },
            icon: const Icon(Icons.logout),
            label: const Text('Баромадан'),
          ),
        ]),
      ),
    ]);
  }
}
