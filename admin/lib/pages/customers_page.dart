import 'dart:async';

import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'orders_page.dart';

class CustomersPage extends StatefulWidget {
  const CustomersPage({super.key});

  @override
  State<CustomersPage> createState() => _CustomersPageState();
}

class _CustomersPageState extends State<CustomersPage> {
  final _reloader = Reloader();
  Timer? _debounce;
  String _search = '';

  @override
  void dispose() {
    _debounce?.cancel();
    _reloader.dispose();
    super.dispose();
  }

  Future<void> _open(int id) async {
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => CustomerDetailsPage(customerId: id)),
    );
    if (changed == true) _reloader.reload();
  }

  Future<void> _add() async {
    final created = await showDialog<Object>(context: context, builder: (_) => const CustomerDialog());
    if (created is Customer) {
      _reloader.reload();
      if (mounted) showMessage(context, 'Мизоҷ илова шуд: ${created.fullName}');
    }
  }

  @override
  Widget build(BuildContext context) {
    final add = PageAction('Мизоҷи нав', Icons.person_add_alt, _add);
    return PageFrame(
      title: 'Мизоҷон',
      hint: 'Онҳое, ки аз мағоза фармоиш додаанд. Барои дидани фармоишҳояшон номро пахш кунед.',
      action: add,
      filters: Padding(
        padding: EdgeInsets.fromLTRB(gutter(context), 4, gutter(context), 8),
        child: Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'Ном, телефон ё email',
                prefixIcon: Icon(Icons.search),
                isDense: true,
              ),
              onChanged: (text) {
                _debounce?.cancel();
                _debounce = Timer(const Duration(milliseconds: 400), () => setState(() => _search = text.trim()));
              },
            ),
          ),
        ),
      ),
      child: PagedList<Customer>(
        key: ValueKey(_search),
        reloader: _reloader,
        empty: _search.isNotEmpty
            ? EmptyView(icon: Icons.search_off, title: '«$_search» ёфт нашуд', hint: 'Бо рақами телефон ҷустуҷӯ кунед.')
            : EmptyView(
                icon: Icons.people_outline,
                title: 'Ҳоло мизоҷ нест',
                hint: 'Вақте касе дар мағоза фармоиш медиҳад, ӯ худаш дар ин ҷо пайдо мешавад.',
                action: add,
              ),
        load: (page) async {
          final r = await context.api.customers.findAll(page: page, limit: 20, search: _search);
          return PageResult(r.data, r.meta);
        },
        itemBuilder: (context, c) => Ticket(
          onTap: () => _open(c.id),
          child: Row(children: [
            Initial(c.fullName),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(c.fullName, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                Text(
                  [c.phone, ?c.address].join(' · '),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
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

/// The first letter of a name on a leaf.
class Initial extends StatelessWidget {
  const Initial(this.name, {super.key, this.color = Shop.red});

  final String name;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        width: 46,
        height: 46,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: Shop.leafRadius(13, 22)),
        child: Text(name.isEmpty ? '?' : name[0].toUpperCase(), style: Shop.heading(22, color: color)),
      );
}

class CustomerDetailsPage extends StatefulWidget {
  const CustomerDetailsPage({super.key, required this.customerId});

  final int customerId;

  @override
  State<CustomerDetailsPage> createState() => _CustomerDetailsPageState();
}

class _CustomerDetailsPageState extends State<CustomerDetailsPage> {
  final _orders = Reloader();
  Customer? _customer;
  String? _error;
  bool _changed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _orders.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final customer = await context.api.customers.findOne(widget.customerId);
      if (mounted) setState(() => _customer = customer);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  Future<void> _edit() async {
    final saved = await showDialog<Object>(context: context, builder: (_) => CustomerDialog(customer: _customer));
    if (saved is Customer) {
      _changed = true;
      setState(() => _customer = saved);
    }
  }

  Future<void> _delete() async {
    final c = _customer!;
    if (!await confirm(context, '«${c.fullName}»-ро нест мекунед?',
        details: 'Мизоҷе, ки фармоиш дорад, нест намешавад.', yes: 'Нест кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.customers.remove(c.id), success: 'Мизоҷ нест шуд');
    if (ok && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final c = _customer;
    final me = context.me;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) Navigator.pop(context, _changed);
      },
      child: Scaffold(
        appBar: AppBar(title: Text(c?.fullName ?? 'Мизоҷ')),
        body: c == null
            ? (_error != null
                ? ErrorView(message: _error!, onRetry: _load)
                : const Center(child: CircularProgressIndicator()))
            : PageBody(
                maxWidth: 900,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Padding(
                    padding: EdgeInsets.fromLTRB(gutter(context), 20, gutter(context), 0),
                    child: SectionCard(
                      title: 'Маълумоти мизоҷ',
                      trailing: me.canEditCustomers
                          ? Row(mainAxisSize: MainAxisSize.min, children: [
                              TextButton.icon(
                                onPressed: _edit,
                                icon: const Icon(Icons.edit_outlined),
                                label: const Text('Иваз'),
                              ),
                              IconButton(
                                onPressed: _delete,
                                icon: const Icon(Icons.delete_outline, color: Shop.redDark),
                                tooltip: 'Мизоҷро нест кардан',
                              ),
                            ])
                          : null,
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        _line(Icons.phone_outlined, c.phone),
                        if (c.email != null) _line(Icons.mail_outline, c.email!),
                        _line(Icons.place_outlined, c.address ?? 'Суроға навишта нашудааст'),
                        _line(Icons.event_outlined, 'Сабт шуд: ${dateTime(c.createdAt)}'),
                      ]),
                    ),
                  ),
                  Padding(
                    padding: EdgeInsets.fromLTRB(gutter(context), 22, gutter(context), 4),
                    child: Text('Фармоишҳояш', style: Shop.heading(22)),
                  ),
                  Expanded(
                    child: PagedList<Order>(
                      reloader: _orders,
                      empty: const EmptyView(icon: Icons.receipt_long_outlined, title: 'Ҳоло фармоиш надодааст'),
                      // Paged, unlike GET /customers/:id/orders, which sends every order at once.
                      load: (page) async {
                        final r = await context.api.orders.findAll(customerId: c.id, page: page, limit: 20);
                        return PageResult(r.data, r.meta);
                      },
                      itemBuilder: (context, o) => OrderTile(
                        o,
                        showCustomer: false,
                        onTap: () async {
                          if (await openOrder(context, o.id)) {
                            _changed = true;
                            _orders.reload();
                          }
                        },
                      ),
                    ),
                  ),
                ]),
              ),
      ),
    );
  }

  Widget _line(IconData icon, String text) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(children: [
          Icon(icon, size: 21, color: Shop.red),
          const SizedBox(width: 12),
          Expanded(child: SelectableText(text, style: const TextStyle(fontSize: 16))),
        ]),
      );
}

/// Adds a customer (without [customer]) or edits one. Closes with the saved [Customer].
class CustomerDialog extends StatefulWidget {
  const CustomerDialog({super.key, this.customer});

  final Customer? customer;

  @override
  State<CustomerDialog> createState() => _CustomerDialogState();
}

class _CustomerDialogState extends State<CustomerDialog> {
  late final c = widget.customer;
  late final _name = TextEditingController(text: c?.fullName);
  late final _phone = TextEditingController(text: c?.phone);
  late final _email = TextEditingController(text: c?.email);
  late final _address = TextEditingController(text: c?.address);

  Future<Customer> _save() {
    final name = _name.text.trim();
    final phone = _phone.text.trim();
    final email = emptyToNull(_email.text);
    final address = emptyToNull(_address.text);
    if (c == null) {
      return context.api.customers
          .create(CreateCustomerDto(fullName: name, phone: phone, email: email, address: address));
    }
    return context.api.customers.update(
      c!.id,
      UpdateCustomerDto(fullName: name, phone: phone, email: email, address: address),
    );
  }

  @override
  Widget build(BuildContext context) {
    return EditDialog(
      title: c == null ? 'Мизоҷи нав' : 'Таҳрири мизоҷ',
      onSave: _save,
      children: [
        TextFormField(
          controller: _name,
          decoration: const InputDecoration(labelText: 'Ном ва насаб', counterText: ''),
          validator: requiredRule,
          maxLength: 120,
        ),
        TextFormField(
          controller: _phone,
          decoration: const InputDecoration(labelText: 'Телефон', hintText: '+992931234567'),
          keyboardType: TextInputType.phone,
          validator: (v) =>
              RegExp(r'^\+?[0-9]{9,15}$').hasMatch(v?.trim() ?? '') ? null : 'Рақамро пурра нависед, масалан +992931234567',
        ),
        TextFormField(
          controller: _email,
          decoration: const InputDecoration(labelText: 'Email', hintText: 'Агар бошад'),
          keyboardType: TextInputType.emailAddress,
          validator: (v) => v == null || v.trim().isEmpty || v.contains('@') ? null : 'Email-и дуруст нависед',
        ),
        TextFormField(
          controller: _address,
          decoration: const InputDecoration(labelText: 'Суроға', hintText: 'Шаҳр, кӯча, хона', counterText: ''),
          maxLength: 300,
          maxLines: 2,
        ),
      ],
    );
  }
}
