import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';

/// Staff accounts. Only a super admin sees this page.
class AdminsPage extends StatefulWidget {
  const AdminsPage({super.key});

  @override
  State<AdminsPage> createState() => _AdminsPageState();
}

class _AdminsPageState extends State<AdminsPage> {
  final _reloader = Reloader();

  @override
  void dispose() {
    _reloader.dispose();
    super.dispose();
  }

  Future<void> _edit([Admin? a]) async {
    final saved = await showDialog<Object>(context: context, builder: (_) => AdminDialog(admin: a));
    if (saved != null) {
      _reloader.reload();
      // Editing myself changes the name in the top bar.
      if (mounted && a != null && a.id == context.me.id) context.session.refreshMe();
    }
  }

  Future<void> _delete(Admin a) async {
    if (!await confirm(context, '«${a.fullName}» (${a.username})-ро нест кунем?', yes: 'Нест кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    if (await runAction(context, () => context.api.admins.remove(a.id), success: 'Нест шуд')) {
      _reloader.reload();
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _edit(),
        icon: const Icon(Icons.person_add),
        label: const Text('Админ'),
      ),
      body: PageBody(
        child: PagedList<Admin>(
          reloader: _reloader,
          load: (page) async {
            final r = await context.api.admins.findAll(page: page, limit: 50);
            return PageResult(r.data, r.meta);
          },
          itemBuilder: (context, a) {
            final roleColor = switch (a.role) {
              AdminRole.superAdmin => Colors.purple,
              AdminRole.admin => Colors.blue,
              AdminRole.manager => Colors.teal,
            };
            return Card(
              child: ListTile(
                onTap: () => _edit(a),
                isThreeLine: true,
                leading: CircleAvatar(
                  backgroundColor: a.isActive ? null : Colors.grey.shade300,
                  child: Icon(a.isActive ? Icons.person : Icons.block),
                ),
                title: Text(a.fullName, overflow: TextOverflow.ellipsis),
                subtitle: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                  Text(
                    '${a.username} · охирин даромад: ${dateTime(a.lastLoginAt)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 4),
                  Wrap(spacing: 6, runSpacing: 4, children: [
                    Tag(a.role.label, roleColor),
                    if (!a.isActive) const Tag('баста', Colors.red),
                    if (a.id == me.id) const Tag('шумо', Colors.green),
                  ]),
                ]),
                trailing: PopupMenuButton<String>(
                  onSelected: (v) => v == 'edit' ? _edit(a) : _delete(a),
                  itemBuilder: (_) => [
                    const PopupMenuItem(value: 'edit', child: Text('Таҳрир')),
                    if (a.id != me.id) const PopupMenuItem(value: 'delete', child: Text('Нест кардан')),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class AdminDialog extends StatefulWidget {
  const AdminDialog({super.key, this.admin});

  final Admin? admin;

  @override
  State<AdminDialog> createState() => _AdminDialogState();
}

class _AdminDialogState extends State<AdminDialog> {
  late final a = widget.admin;
  late final _username = TextEditingController(text: a?.username);
  late final _name = TextEditingController(text: a?.fullName);
  final _password = TextEditingController();
  late AdminRole _role = a?.role ?? AdminRole.manager;
  late bool _active = a?.isActive ?? true;
  bool _hide = true;

  Future<Admin> _save() {
    final password = _password.text.isEmpty ? null : _password.text;
    if (a == null) {
      return context.api.admins.create(CreateAdminDto(
        username: _username.text.trim().toLowerCase(),
        password: password!,
        fullName: _name.text.trim(),
        role: _role,
        isActive: _active,
      ));
    }
    return context.api.admins.update(
      a!.id,
      UpdateAdminDto(fullName: _name.text.trim(), role: _role, isActive: _active, password: password),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isNew = a == null;
    final isMe = a?.id == context.me.id;
    return EditDialog(
      title: isNew ? 'Админи нав' : 'Таҳрири ${a!.username}',
      onSave: _save,
      children: [
        if (isNew)
          TextFormField(
            controller: _username,
            decoration: const InputDecoration(labelText: 'Логин *', helperText: '3-50 аломат: a-z, 0-9, _ . -'),
            validator: (v) =>
                RegExp(r'^[a-z0-9_.-]{3,50}$').hasMatch(v?.trim().toLowerCase() ?? '') ? null : '3-50 аломат: a-z, 0-9, _ . -',
          ),
        TextFormField(
          controller: _name,
          decoration: const InputDecoration(labelText: 'Ному насаб *'),
          validator: requiredRule,
          maxLength: 120,
        ),
        TextFormField(
          controller: _password,
          obscureText: _hide,
          decoration: InputDecoration(
            labelText: isNew ? 'Парол *' : 'Пароли нав',
            helperText: isNew ? 'Ақаллан 8 аломат' : 'Холӣ монед, агар иваз намекунед',
            suffixIcon: IconButton(
              icon: Icon(_hide ? Icons.visibility : Icons.visibility_off),
              onPressed: () => setState(() => _hide = !_hide),
            ),
          ),
          validator: (v) {
            if ((v ?? '').isEmpty) return isNew ? 'Пур кунед' : null;
            return v!.length < 8 ? 'Ақаллан 8 аломат' : null;
          },
        ),
        DropdownButtonFormField<AdminRole>(
          initialValue: _role,
          decoration: const InputDecoration(labelText: 'Нақш'),
          items: [
            for (final r in AdminRole.values)
              DropdownMenuItem(
                value: r,
                child: Text(switch (r) {
                  AdminRole.superAdmin => '${r.label}: ҳама чиз + админҳо',
                  AdminRole.admin => '${r.label}: каталог, мизоҷон, фармоишҳо',
                  AdminRole.manager => '${r.label}: фармоишҳо ва захира',
                }),
              ),
          ],
          onChanged: (v) => setState(() => _role = v!),
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Фаъол'),
          subtitle: Text(isMe ? 'Худро баста наметавонед' : 'Админи баста даромада наметавонад'),
          value: _active,
          onChanged: isMe ? null : (v) => setState(() => _active = v),
        ),
      ],
    );
  }
}
