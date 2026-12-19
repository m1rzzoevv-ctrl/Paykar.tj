import 'dart:async';

import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../theme.dart';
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

/// Places an order for a customer, for example one who phoned the shop:
/// who, what, where. Closes with the new order's id.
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
    if (_address.text.trim().isEmpty) {
      setState(() => _error = 'Нависед, ки молро ба куҷо мебарем.');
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
        deliveryAddress: _address.text.trim(),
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
    final narrow = isNarrow(context);
    const gap = SizedBox(height: 18);
    return Scaffold(
      appBar: AppBar(title: const Text('Фармоиши нав')),
      body: ListView(padding: EdgeInsets.all(narrow ? 16 : 28), children: [
        PageBody(
          maxWidth: 1040,
          child: narrow
              ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [_who(), gap, _what(), gap, _where()])
              : Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [_who(), gap, _what()]),
                  ),
                  const SizedBox(width: 22),
                  SizedBox(width: 370, child: _where()),
                ]),
        ),
      ]),
    );
  }

  Widget _who() {
    final c = _customer;
    return SectionCard(
      title: '1. Кӣ мехарад?',
      hint: c == null ? 'Мизоҷро ёбед ё нав илова кунед.' : null,
      child: c != null
          ? Row(children: [
              Initial(c.fullName, color: Shop.green),
              const SizedBox(width: 14),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(c.fullName, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                  Text(c.phone, style: Theme.of(context).textTheme.bodySmall),
                ]),
              ),
              TextButton(onPressed: () => setState(() => _customer = null), child: const Text('Дигараш')),
            ])
          : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              SearchPicker<Customer>(
                hint: 'Ном ё телефон',
                load: (q) async => (await context.api.customers.findAll(search: q, limit: 5)).data,
                itemBuilder: (c) => Row(children: [
                  Initial(c.fullName),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(c.fullName, style: const TextStyle(fontWeight: FontWeight.w600)),
                      Text(c.phone, style: Theme.of(context).textTheme.bodySmall),
                    ]),
                  ),
                ]),
                onPicked: _pickCustomer,
              ),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  onPressed: _newCustomer,
                  icon: const Icon(Icons.person_add_alt),
                  label: const Text('Мизоҷи нав'),
                ),
              ),
            ]),
    );
  }

  Widget _what() => SectionCard(
        title: '2. Чӣ мехарад?',
        hint: 'Молро пахш кунед, он ба сабад меафтад.',
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (_lines.isNotEmpty) ...[
            for (final l in _lines)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(l.product.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                      Text(money(l.total), style: Theme.of(context).textTheme.bodySmall),
                    ]),
                  ),
                  QuantityStepper(
                    value: l.quantity,
                    max: l.max,
                    onChanged: (v) => setState(() => l.quantity = v),
                  ),
                  IconButton(
                    onPressed: () => setState(() => _lines.remove(l)),
                    icon: const Icon(Icons.delete_outline),
                    tooltip: 'Аз сабад гирифтан',
                  ),
                ]),
              ),
            const DashedLine(space: 18),
          ],
          SearchPicker<Product>(
            hint: 'Номи мол ё бренд',
            load: (q) async => (await context.api.products
                    .findAll(search: q, inStock: true, sort: ProductSort.name, limit: 6))
                .data,
            itemBuilder: (p) => Row(children: [
              ProductImage(p.imageUrl, size: 44, color: Shop.red, slug: p.category?.slug),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(
                    [p.name, if ((p.size ?? '').isNotEmpty) p.size!].join(', '),
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  Text(
                    'Дар анбор: ${p.stock} ${p.unit.label}',
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ]),
              ),
              PriceText(p.price, size: 20),
              const SizedBox(width: 10),
              const Icon(Icons.add_circle, color: Shop.red, size: 28),
            ]),
            onPicked: _addProduct,
          ),
        ]),
      );

  Widget _where() {
    final missing = _customer == null
        ? 'Аввал мизоҷро интихоб кунед'
        : _lines.isEmpty
            ? 'Ҳоло мол интихоб нашудааст'
            : null;
    return SectionCard(
      title: '3. Ба куҷо мебарем?',
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        TextField(
          controller: _address,
          maxLength: 300,
          maxLines: 2,
          decoration: const InputDecoration(labelText: 'Суроға', hintText: 'Шаҳр, кӯча, хона', counterText: ''),
        ),
        const SizedBox(height: 14),
        TextField(
          controller: _note,
          maxLength: 500,
          maxLines: 2,
          decoration: const InputDecoration(
            labelText: 'Эзоҳ барои курер',
            hintText: 'Масалан: пеш аз омадан занг занед',
            counterText: '',
          ),
        ),
        const DashedLine(space: 30),
        Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text('Ҳамагӣ', style: Shop.heading(20)),
          const SizedBox(width: 12),
          Expanded(
            child: FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerRight,
              child: PriceText(_total, size: 34),
            ),
          ),
        ]),
        const SizedBox(height: 16),
        if (_error != null) ...[FormError(_error!), const SizedBox(height: 12)],
        FilledButton(
          onPressed: missing == null && !_saving ? _submit : null,
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(54), shape: Shop.leaf(16, 27)),
          child: _saving
              ? const SizedBox(
                  width: 22,
                  height: 22,
                  child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white),
                )
              : const Text('Фармоишро қабул кардан'),
        ),
        if (missing != null) ...[
          const SizedBox(height: 8),
          Text(missing, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
        ],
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
  });

  final String hint;
  final Future<List<T>> Function(String query) load;
  final Widget Function(T item) itemBuilder;
  final void Function(T item) onPicked;

  @override
  State<SearchPicker<T>> createState() => _SearchPickerState<T>();
}

class _SearchPickerState<T> extends State<SearchPicker<T>> {
  Timer? _debounce;
  List<T> _items = const [];
  bool _loading = false;
  String? _error;
  int _request = 0;

  @override
  void initState() {
    super.initState();
    _search('');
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
    final request = ++_request;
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
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        TextField(
          decoration: InputDecoration(
            hintText: widget.hint,
            prefixIcon: const Icon(Icons.search),
            isDense: true,
            suffixIcon: _loading
                ? const Padding(
                    padding: EdgeInsets.all(14),
                    child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                  )
                : null,
          ),
          onChanged: _onChanged,
        ),
        const SizedBox(height: 6),
        if (_error != null) FormError(_error!),
        for (final item in _items)
          InkWell(
            onTap: () => widget.onPicked(item),
            borderRadius: BorderRadius.circular(8),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
              child: widget.itemBuilder(item),
            ),
          ),
        if (!_loading && _error == null && _items.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 10),
            child: Text('Чизе ёфт нашуд', style: TextStyle(color: Shop.dim)),
          ),
      ]);
}
