import 'dart:async';

import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';
import 'customers_page.dart';
import 'products_page.dart' show ProductImage;

/// The most of one product an order may hold (OrderItemInputDto.quantity in Swagger).
const _maxQuantity = 100;

class _Line {
  _Line(this.product);

  final Product product;
  int quantity = 1;

  int get total => product.price * quantity;
  int get max => product.stock < _maxQuantity ? product.stock : _maxQuantity;
}

/// Places an order for a customer, for example one who phoned the shop.
/// Closes with the new order's id.
class NewOrderPage extends StatefulWidget {
  const NewOrderPage({super.key});

  @override
  State<NewOrderPage> createState() => _NewOrderPageState();
}

class _NewOrderPageState extends State<NewOrderPage> {
  Customer? _customer;
  final _lines = <_Line>[];
  final _address = TextEditingController();
  final _note = TextEditingController();
  bool _saving = false;
  String? _error;

  int get _total => _lines.fold(0, (sum, l) => sum + l.total);

  @override
  void dispose() {
    _address.dispose();
    _note.dispose();
    super.dispose();
  }

  void _pickCustomer(Customer c) => setState(() {
        _customer = c;
        _address.text = c.address ?? '';
      });

  void _addProduct(Product p) => setState(() {
        final line = _lines.where((l) => l.product.id == p.id).firstOrNull;
        if (line == null) {
          _lines.add(_Line(p));
        } else if (line.quantity < line.max) {
          line.quantity++;
        }
      });

  Future<void> _newCustomer() async {
    final created = await showDialog<Object>(context: context, builder: (_) => const CustomerDialog());
    if (created is Customer) _pickCustomer(created);
  }

  Future<void> _submit() async {
    final c = _customer;
    if (c == null || _lines.isEmpty) return;
    if (_address.text.trim().isEmpty && (c.address ?? '').trim().isEmpty) {
      setState(() => _error = 'Суроғаи расониданро нависед');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final order = await context.api.orders.create(CreateOrderDto(
        customerId: c.id,
        items: [for (final l in _lines) OrderItemInputDto(productId: l.product.id, quantity: l.quantity)],
        deliveryAddress: emptyToNull(_address.text),
        note: emptyToNull(_note.text),
      ));
      if (mounted) Navigator.pop(context, order.id);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final customer = _customer;
    final canSubmit = customer != null && _lines.isNotEmpty && !_saving;

    return Scaffold(
      appBar: AppBar(title: const Text('Фармоиши нав')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        PageBody(
          maxWidth: 800,
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            SectionCard(
              title: '1. Мизоҷ',
              child: customer == null
                  ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SearchPicker<Customer>(
                        hint: 'Ҷустуҷӯ: ном, телефон ё email',
                        load: (q) async => (await context.api.customers.findAll(search: q, limit: 8)).data,
                        itemBuilder: (c, pick) => ListTile(
                          contentPadding: EdgeInsets.zero,
                          leading: CircleAvatar(child: Text(c.fullName.isEmpty ? '?' : c.fullName[0].toUpperCase())),
                          title: Text(c.fullName),
                          subtitle: Text([c.phone, if (c.address != null) c.address!].join(' · '),
                              maxLines: 1, overflow: TextOverflow.ellipsis),
                          onTap: pick,
                        ),
                        onPicked: _pickCustomer,
                      ),
                      TextButton.icon(
                        onPressed: _newCustomer,
                        icon: const Icon(Icons.person_add),
                        label: const Text('Мизоҷи нав'),
                      ),
                    ])
                  : ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: const CircleAvatar(child: Icon(Icons.person)),
                      title: Text(customer.fullName),
                      subtitle: Text([customer.phone, if (customer.address != null) customer.address!].join(' · ')),
                      trailing: TextButton(onPressed: () => setState(() => _customer = null), child: const Text('Иваз')),
                    ),
            ),
            const SizedBox(height: 16),
            SectionCard(
              title: '2. Мол',
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                SearchPicker<Product>(
                  hint: 'Ҷустуҷӯи маҳсулот: ном ё бренд',
                  loadWhenEmpty: false,
                  load: (q) async => (await context.api.products
                          .findAll(search: q, inStock: true, sort: ProductSort.name, limit: 8))
                      .data,
                  itemBuilder: (p, pick) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: ProductImage(p.imageUrl, size: 40),
                    title: Text(p.name),
                    subtitle: Text('${money(p.price)} / ${p.unit.label} · захира: ${p.stock}'),
                    trailing: const Icon(Icons.add),
                    onTap: pick,
                  ),
                  onPicked: _addProduct,
                ),
                const Divider(height: 24),
                if (_lines.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Text('Ҳоло мол интихоб нашудааст', style: TextStyle(color: theme.hintColor)),
                  )
                else ...[
                  for (final l in _lines)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(l.product.name),
                      subtitle: Text('${money(l.product.price)} × ${l.quantity} = ${money(l.total)}'),
                      trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: l.quantity > 1 ? () => setState(() => l.quantity--) : null,
                          icon: const Icon(Icons.remove_circle_outline),
                          tooltip: 'Кам',
                        ),
                        SizedBox(width: 28, child: Text('${l.quantity}', textAlign: TextAlign.center)),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: l.quantity < l.max ? () => setState(() => l.quantity++) : null,
                          icon: const Icon(Icons.add_circle_outline),
                          tooltip: 'Зиёд',
                        ),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: () => setState(() => _lines.remove(l)),
                          icon: const Icon(Icons.delete_outline),
                          tooltip: 'Хориҷ кардан',
                        ),
                      ]),
                    ),
                  const Divider(),
                  Row(children: [
                    Text('Ҳамагӣ', style: theme.textTheme.titleMedium),
                    const Spacer(),
                    Text(money(_total), style: theme.textTheme.titleMedium),
                  ]),
                ],
              ]),
            ),
            const SizedBox(height: 16),
            SectionCard(
              title: '3. Расонидан',
              child: Column(children: [
                TextField(
                  controller: _address,
                  maxLength: 300,
                  decoration: const InputDecoration(
                    labelText: 'Суроға',
                    helperText: 'Холӣ бошад, суроғаи мизоҷ гирифта мешавад',
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: _note,
                  maxLength: 500,
                  maxLines: 2,
                  decoration: const InputDecoration(labelText: 'Эзоҳ'),
                ),
              ]),
            ),
            if (_error != null) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: theme.colorScheme.errorContainer,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(_error!, style: TextStyle(color: theme.colorScheme.onErrorContainer)),
              ),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: canSubmit ? _submit : null,
              style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(48)),
              icon: _saving
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.check),
              label: Text(_lines.isEmpty ? 'Фармоиш додан' : 'Фармоиш додан · ${money(_total)}'),
            ),
            const SizedBox(height: 8),
            Text(
              'Нарх ва захираро сервер боз месанҷад ва ҷамъро худаш ҳисоб мекунад.',
              textAlign: TextAlign.center,
              style: theme.textTheme.bodySmall,
            ),
          ]),
        ),
      ]),
    );
  }
}

/// A search field with a few results under it. Tap a result to pick it.
class SearchPicker<T> extends StatefulWidget {
  const SearchPicker({
    super.key,
    required this.hint,
    required this.load,
    required this.itemBuilder,
    required this.onPicked,
    this.loadWhenEmpty = true,
  });

  final String hint;
  final Future<List<T>> Function(String query) load;
  final Widget Function(T item, VoidCallback pick) itemBuilder;
  final void Function(T item) onPicked;

  /// Show results before anything is typed.
  final bool loadWhenEmpty;

  @override
  State<SearchPicker<T>> createState() => _SearchPickerState<T>();
}

class _SearchPickerState<T> extends State<SearchPicker<T>> {
  Timer? _debounce;
  String _query = '';
  List<T> _items = const [];
  bool _loading = false;
  String? _error;
  int _request = 0;

  @override
  void initState() {
    super.initState();
    if (widget.loadWhenEmpty) _search('');
  }

  @override
  void dispose() {
    _debounce?.cancel();
    super.dispose();
  }

  void _onChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 350), () => _search(text.trim()));
  }

  Future<void> _search(String query) async {
    _query = query;
    final request = ++_request;
    if (query.isEmpty && !widget.loadWhenEmpty) {
      setState(() {
        _items = const [];
        _loading = false;
        _error = null;
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final items = await widget.load(query);
      // A newer search started meanwhile: its answer wins.
      if (mounted && request == _request) setState(() => _items = items);
    } on ApiException catch (e) {
      if (mounted && request == _request) setState(() => _error = e.message);
    } finally {
      if (mounted && request == _request) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      TextField(
        decoration: InputDecoration(
          hintText: widget.hint,
          prefixIcon: const Icon(Icons.search),
          isDense: true,
          suffixIcon: _loading
              ? const Padding(
                  padding: EdgeInsets.all(12),
                  child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                )
              : null,
        ),
        onChanged: _onChanged,
      ),
      if (_error != null)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
        ),
      for (final item in _items) widget.itemBuilder(item, () => widget.onPicked(item)),
      if (!_loading && _error == null && _items.isEmpty && _query.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text('Ёфт нашуд', style: TextStyle(color: Theme.of(context).hintColor)),
        ),
    ]);
  }
}
