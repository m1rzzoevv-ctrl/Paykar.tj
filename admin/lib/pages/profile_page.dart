import 'package:flutter/material.dart';

import '../api.dart';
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

  Future<void> _changePassword() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      await context.api.patch('/auth/password', {'currentPassword': _current.text, 'newPassword': _new.text});
      if (!mounted) return;
      _form.currentState!.reset();
      _current.clear();
      _new.clear();
      _repeat.clear();
      if (mounted) showMessage(context, 'Парол иваз шуд');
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
              Text('Сервер: ${session.baseUrl}'),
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
