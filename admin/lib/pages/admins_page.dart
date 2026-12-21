import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'customers_page.dart' show Initial;

Color roleColor(AdminRole role) => switch (role) {
      AdminRole.superAdmin => Shop.saffronDeep,
      AdminRole.admin => Shop.indigo,
      AdminRole.manager => Shop.emerald,
    };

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
    if (saved == null || !mounted) return;
    if (saved is Admin) showMessage(context, 'Нигоҳ дошта шуд: ${saved.fullName}');
    _reloader.reload();
    // Editing myself changes the name in the menu.
    if (a != null && a.id == context.me.id) context.session.refreshMe();
  }

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    return PageFrame(
      title: 'Кормандон',
      hint: 'Онҳое, ки ба ин панел медароянд. Ба ҳар кас логин, парол ва нақш диҳед.',
      action: PageAction('Корманди нав', Icons.person_add_alt, () => _edit()),
      child: PagedList<Admin>(
        reloader: _reloader,
        empty: const EmptyView(icon: Icons.badge_outlined, title: 'Ҳоло корманд нест'),
        load: (page) async {
          final r = await context.api.admins.findAll(page: page, limit: 50);
          return PageResult(r.data, r.meta);
        },
        itemBuilder: (context, a) => Plate(
          onTap: () => _edit(a),
          child: Row(children: [
            Initial(a.fullName, color: a.isActive ? roleColor(a.role) : Shop.dim),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Wrap(spacing: 8, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
                  Text(a.fullName, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                  Tag(a.role.label, roleColor(a.role)),
                  if (a.id == me.id) const Tag('ин шумо', Shop.indigo),
                  if (!a.isActive) const Tag('баста', Shop.magentaDeep, icon: Icons.block),
                ]),
                const SizedBox(height: 3),
                Text(a.role.about),
                Text(
                  'Логин: ${a.username} · охирин даромад: ${a.lastLoginAt == null ? 'ҳанӯз не' : dateTime(a.lastLoginAt)}',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ]),
            ),
            const Icon(Icons.chevron_right, color: Shop.dim),
          ]),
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

  @override
  void dispose() {
    _username.dispose();
    _name.dispose();
    _password.dispose();
    super.dispose();
  }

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

  Future<void> _delete() async {
    if (!await confirm(context, '«${a!.fullName}»-ро нест мекунед?',
        details: 'Ӯ дигар ба панел даромада наметавонад.', yes: 'Нест кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.admins.remove(a!.id), success: 'Корманд нест шуд');
    if (ok && mounted) Navigator.pop<Object>(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final isNew = a == null;
    final isMe = a?.id == context.me.id;
    return EditDialog(
      title: isNew ? 'Корманди нав' : a!.fullName,
      onSave: _save,
      children: [
        TextFormField(
          controller: _name,
          decoration: const InputDecoration(labelText: 'Ном ва насаб', counterText: ''),
          validator: requiredRule,
          maxLength: 120,
        ),
        if (isNew)
          TextFormField(
            controller: _username,
            decoration: const InputDecoration(
              labelText: 'Логин',
              helperText: 'Ҳарфҳои a-z ва рақам. Баъд онро иваз кардан намешавад.',
            ),
            autocorrect: false,
            validator: (v) => RegExp(r'^[a-z0-9_.-]{3,50}$').hasMatch(v?.trim().toLowerCase() ?? '')
                ? null
                : 'Ақаллан 3 аломат: a-z, рақам, _ . -',
          ),
        TextFormField(
          controller: _password,
          obscureText: _hide,
          decoration: InputDecoration(
            labelText: isNew ? 'Парол' : 'Пароли нав',
            helperText: isNew ? 'Ақаллан 8 аломат' : 'Холӣ монед, агар иваз намекунед',
            suffixIcon: IconButton(
              icon: Icon(_hide ? Icons.visibility_outlined : Icons.visibility_off_outlined),
              tooltip: _hide ? 'Паролро нишон додан' : 'Паролро пинҳон кардан',
              onPressed: () => setState(() => _hide = !_hide),
            ),
          ),
          validator: (v) {
            if ((v ?? '').isEmpty) return isNew ? 'Инро пур кунед' : null;
            return v!.length < 8 ? 'Ақаллан 8 аломат' : null;
          },
        ),
        Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('Чӣ кор карда метавонад?', style: Shop.title(17)),
          if (isMe)
            const Padding(
              padding: EdgeInsets.only(top: 4),
              child: Text('Нақши худро иваз кардан мумкин нест.', style: TextStyle(fontSize: 14, color: Shop.dim)),
            ),
          const SizedBox(height: 10),
          for (final r in isMe ? [_role] : AdminRole.values)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _RoleChoice(role: r, selected: r == _role, onTap: () => setState(() => _role = r)),
            ),
        ]),
        if (!isMe)
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Ба панел даромада метавонад'),
            subtitle: Text(_active ? 'Ҳисоб фаъол аст' : 'Ҳисоб баста аст, логин кор намекунад'),
            value: _active,
            onChanged: (v) => setState(() => _active = v),
          ),
        if (!isNew && !isMe)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: _delete,
              icon: const Icon(Icons.delete_outline),
              label: const Text('Ин кормандро нест кардан'),
            ),
          ),
      ],
    );
  }
}

class _RoleChoice extends StatelessWidget {
  const _RoleChoice({required this.role, required this.selected, required this.onTap});

  final AdminRole role;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        selected: selected,
        button: true,
        child: Material(
          color: selected ? Shop.silk : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Shop.plate),
            side: BorderSide(color: selected ? Shop.indigo : Shop.rule, width: 2),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
              child: Row(children: [
                Icon(
                  selected ? Icons.check_circle : Icons.circle_outlined,
                  color: selected ? Shop.indigo : Shop.dim,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(role.label, style: const TextStyle(fontWeight: FontWeight.w700)),
                    Text(role.about, style: const TextStyle(fontSize: 14, color: Shop.dim)),
                  ]),
                ),
              ]),
            ),
          ),
        ),
      );
}
