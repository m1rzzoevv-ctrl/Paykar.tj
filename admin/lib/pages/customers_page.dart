import 'dart:async';

import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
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
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _add,
        icon: const Icon(Icons.person_add),
        label: const Text('Мизоҷи нав'),
      ),
      body: PageBody(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'Ҷустуҷӯ: ном, телефон ё email',
                prefixIcon: Icon(Icons.search),
                isDense: true,
              ),
              onChanged: (text) {
                _debounce?.cancel();
                _debounce = Timer(const Duration(milliseconds: 400), () => setState(() => _search = text.trim()));
              },
            ),
          ),
          Expanded(
            child: PagedList<Customer>(
              key: ValueKey(_search),
              reloader: _reloader,
              emptyText: 'Мизоҷ ёфт нашуд',
              load: (page) async {
                final r = await context.api.customers.findAll(page: page, limit: 20, search: _search);
                return PageResult(r.data, r.meta);
              },
              itemBuilder: (context, c) => Card(
                child: ListTile(
                  leading: CircleAvatar(child: Text(c.fullName.isEmpty ? '?' : c.fullName[0].toUpperCase())),
                  title: Text(c.fullName),
                  subtitle: Text([c.phone, if (c.email != null) c.email!].join(' · ')),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => _open(c.id),
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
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
    if (!await confirm(context, '«${c.fullName}»-ро нест кунем?\nМизоҷе, ки фармоиш дорад, нест намешавад.',
        yes: 'Нест кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.customers.remove(c.id), success: 'Нест шуд');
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
        appBar: AppBar(
          title: Text(c?.fullName ?? 'Мизоҷ'),
          actions: [
            if (c != null && me.canEditCustomers) ...[
              IconButton(onPressed: _edit, icon: const Icon(Icons.edit), tooltip: 'Таҳрир'),
              IconButton(onPressed: _delete, icon: const Icon(Icons.delete_outline), tooltip: 'Нест кардан'),
            ],
          ],
        ),
        body: c == null
            ? (_error != null ? ErrorView(message: _error!, onRetry: _load) : const Center(child: CircularProgressIndicator()))
            : PageBody(
                maxWidth: 800,
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 0),
                    child: SectionCard(
                      title: 'Маълумот',
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        _line(Icons.phone, c.phone),
                        _line(Icons.email, c.email ?? '—'),
                        _line(Icons.location_on, c.address ?? '—'),
                        _line(Icons.event, 'Сабт шуд: ${dateTime(c.createdAt)}'),
                      ]),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                    child: Text('Фармоишҳо', style: Theme.of(context).textTheme.titleMedium),
                  ),
                  Expanded(
                    child: PagedList<Order>(
                      reloader: _orders,
                      emptyText: 'Фармоиш надорад',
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
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(children: [
          Icon(icon, size: 18, color: Theme.of(context).hintColor),
          const SizedBox(width: 10),
          Expanded(child: SelectableText(text)),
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
          decoration: const InputDecoration(labelText: 'Ному насаб *'),
          validator: requiredRule,
          maxLength: 120,
        ),
        TextFormField(
          controller: _phone,
          decoration: const InputDecoration(labelText: 'Телефон *', hintText: '+992931234567'),
          keyboardType: TextInputType.phone,
          validator: (v) =>
              RegExp(r'^\+?[0-9]{9,15}$').hasMatch(v?.trim() ?? '') ? null : '9-15 рақам, метавонад бо + сар шавад',
        ),
        TextFormField(
          controller: _email,
          decoration: const InputDecoration(labelText: 'Email'),
          keyboardType: TextInputType.emailAddress,
          validator: (v) => v == null || v.trim().isEmpty || v.contains('@') ? null : 'Email-и дуруст нависед',
        ),
        TextFormField(
          controller: _address,
          decoration: const InputDecoration(labelText: 'Суроға'),
          maxLength: 300,
          maxLines: 2,
        ),
      ],
    );
  }
}
