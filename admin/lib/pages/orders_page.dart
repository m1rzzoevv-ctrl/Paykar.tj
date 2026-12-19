import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';
import 'new_order_page.dart';

/// Opens one order. Returns true if it was changed or deleted.
Future<bool> openOrder(BuildContext context, int id) async {
  final changed = await Navigator.of(context).push<bool>(
    MaterialPageRoute(builder: (_) => OrderDetailsPage(orderId: id)),
  );
  return changed ?? false;
}

/// One row of an order list, used here and on a customer's page.
class OrderTile extends StatelessWidget {
  const OrderTile(this.order, {super.key, required this.onTap, this.showCustomer = true});

  final Order order;
  final VoidCallback onTap;
  final bool showCustomer;

  @override
  Widget build(BuildContext context) {
    final o = order;
    final who = o.customer?.fullName ?? 'Мизоҷ ${o.customerId}';
    return Card(
      child: ListTile(
        onTap: onTap,
        title: Text(showCustomer ? '№${o.id} · $who' : 'Фармоиши №${o.id}'),
        subtitle: Text([
          dateTime(o.createdAt),
          if (showCustomer && o.customer != null) o.customer!.phone,
          '${o.items.length} мол',
        ].join(' · ')),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(money(o.total), style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            StatusBadge(o.status),
          ],
        ),
      ),
    );
  }
}

class OrdersPage extends StatefulWidget {
  const OrdersPage({super.key});

  @override
  State<OrdersPage> createState() => _OrdersPageState();
}

class _OrdersPageState extends State<OrdersPage> {
  OrderStatus? _status = OrderStatus.new_;
  final _reloader = Reloader();

  @override
  void dispose() {
    _reloader.dispose();
    super.dispose();
  }

  Future<void> _newOrder() async {
    final id = await Navigator.of(context).push<int>(MaterialPageRoute(builder: (_) => const NewOrderPage()));
    if (id == null || !mounted) return;
    _reloader.reload();
    if (await openOrder(context, id)) _reloader.reload();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _newOrder,
        icon: const Icon(Icons.add_shopping_cart),
        label: const Text('Фармоиши нав'),
      ),
      body: PageBody(
        child: Column(children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
            child: Row(children: [
              for (final s in <OrderStatus?>[null, ...OrderStatus.values])
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: ChoiceChip(
                    label: Text(s?.label ?? 'Ҳама'),
                    selected: _status == s,
                    onSelected: (_) => setState(() => _status = s),
                  ),
                ),
            ]),
          ),
          Expanded(
            child: PagedList<Order>(
              key: ValueKey(_status),
              reloader: _reloader,
              emptyText: 'Фармоиш нест',
              load: (page) async {
                final r = await context.api.orders.findAll(page: page, limit: 20, status: _status);
                return PageResult(r.data, r.meta);
              },
              itemBuilder: (context, o) => OrderTile(o, onTap: () async {
                if (await openOrder(context, o.id)) _reloader.reload();
              }),
            ),
          ),
        ]),
      ),
    );
  }
}

class OrderDetailsPage extends StatefulWidget {
  const OrderDetailsPage({super.key, required this.orderId});

  final int orderId;

  @override
  State<OrderDetailsPage> createState() => _OrderDetailsPageState();
}

class _OrderDetailsPageState extends State<OrderDetailsPage> {
  Order? _order;
  String? _error;
  bool _busy = false;
  bool _changed = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final order = await context.api.orders.findOne(widget.orderId);
      if (mounted) setState(() => _order = order);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  Future<void> _move(OrderStatus to) async {
    if (to == OrderStatus.cancelled &&
        !await confirm(context, 'Фармоишро бекор кунем? Мол ба захира бармегардад.', yes: 'Бекор кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    setState(() => _busy = true);
    final ok = await runAction(
      context,
      () => context.api.orders.updateStatus(widget.orderId, UpdateOrderStatusDto(status: to)),
      success: 'Статус: ${to.label}',
    );
    if (ok) {
      _changed = true;
      await _load();
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _edit() async {
    final o = _order!;
    final address = TextEditingController(text: o.deliveryAddress);
    final note = TextEditingController(text: o.note ?? '');
    final saved = await showDialog<Object>(
      context: context,
      builder: (_) => EditDialog(
        title: 'Фармоиши №${o.id}',
        onSave: () => context.api.orders.update(
          o.id,
          UpdateOrderDto(deliveryAddress: address.text.trim(), note: emptyToNull(note.text)),
        ),
        children: [
          TextFormField(
            controller: address,
            decoration: const InputDecoration(labelText: 'Суроғаи расонидан'),
            maxLength: 300,
            validator: requiredRule,
          ),
          TextFormField(
            controller: note,
            decoration: const InputDecoration(labelText: 'Эзоҳ'),
            maxLength: 500,
            maxLines: 3,
          ),
        ],
      ),
    );
    if (saved != null) {
      _changed = true;
      _load();
    }
  }

  Future<void> _delete() async {
    if (!await confirm(context, 'Фармоиши №${widget.orderId}-ро нест кунем?', yes: 'Нест кардан', danger: true)) return;
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.orders.remove(widget.orderId), success: 'Нест шуд');
    if (ok && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final o = _order;
    final me = context.me;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) Navigator.pop(context, _changed);
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text('Фармоиши №${widget.orderId}'),
          actions: [
            if (o != null && o.status.editable)
              IconButton(onPressed: _edit, icon: const Icon(Icons.edit), tooltip: 'Иваз кардани суроға ва эзоҳ'),
            if (o != null && o.status.deletable && me.canDeleteOrders)
              IconButton(onPressed: _delete, icon: const Icon(Icons.delete_outline), tooltip: 'Нест кардан'),
          ],
        ),
        body: o == null
            ? (_error != null ? ErrorView(message: _error!, onRetry: _load) : const Center(child: CircularProgressIndicator()))
            : RefreshIndicator(
                onRefresh: _load,
                child: ListView(padding: const EdgeInsets.all(16), children: [
                  PageBody(
                    maxWidth: 800,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      _statusCard(o),
                      const SizedBox(height: 16),
                      _customerCard(o),
                      const SizedBox(height: 16),
                      _itemsCard(o),
                    ]),
                  ),
                ]),
              ),
      ),
    );
  }

  Widget _statusCard(Order o) {
    final next = o.status.next;
    return SectionCard(
      title: 'Статус',
      trailing: StatusBadge(o.status),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _Steps(o.status),
        const SizedBox(height: 12),
        Text('Сана: ${dateTime(o.createdAt)}'),
        if (next.isNotEmpty) ...[
          const SizedBox(height: 12),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final s in next)
              s == OrderStatus.cancelled
                  ? OutlinedButton.icon(
                      onPressed: _busy ? null : () => _move(s),
                      icon: const Icon(Icons.close),
                      label: Text(s.actionLabel),
                      style: OutlinedButton.styleFrom(foregroundColor: Theme.of(context).colorScheme.error),
                    )
                  : FilledButton.icon(
                      onPressed: _busy ? null : () => _move(s),
                      icon: const Icon(Icons.arrow_forward),
                      label: Text(s.actionLabel),
                    ),
          ]),
        ],
      ]),
    );
  }

  Widget _customerCard(Order o) {
    final c = o.customer;
    Widget row(IconData icon, String text, {bool copy = false}) => ListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          leading: Icon(icon, size: 20),
          title: SelectableText(text),
          trailing: copy
              ? IconButton(
                  icon: const Icon(Icons.copy, size: 18),
                  tooltip: 'Нусха',
                  onPressed: () {
                    Clipboard.setData(ClipboardData(text: text));
                    showMessage(context, 'Нусха шуд');
                  },
                )
              : null,
        );
    return SectionCard(
      title: 'Мизоҷ ва расонидан',
      child: Column(children: [
        row(Icons.person, c?.fullName ?? 'Мизоҷ ${o.customerId}'),
        if (c != null) row(Icons.phone, c.phone, copy: true),
        row(Icons.location_on, o.deliveryAddress, copy: true),
        if (o.note != null && o.note!.isNotEmpty) row(Icons.sticky_note_2, o.note!),
      ]),
    );
  }

  Widget _itemsCard(Order o) {
    final theme = Theme.of(context);
    return SectionCard(
      title: 'Мол (${o.items.length})',
      child: Column(children: [
        for (final i in o.items)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text(i.productName),
            subtitle: Text('${money(i.price)} × ${i.quantity}${i.productId == null ? ' · маҳсулот нест шудааст' : ''}'),
            trailing: Text(money(i.lineTotal)),
          ),
        const Divider(),
        Row(children: [
          Text('Ҳамагӣ', style: theme.textTheme.titleMedium),
          const Spacer(),
          Text(money(o.total), style: theme.textTheme.titleMedium),
        ]),
      ]),
    );
  }
}

/// new → confirmed → delivering → delivered, with the reached steps filled.
class _Steps extends StatelessWidget {
  const _Steps(this.status);

  final OrderStatus status;

  @override
  Widget build(BuildContext context) {
    if (status == OrderStatus.cancelled) {
      return Text('Фармоиш бекор шудааст', style: TextStyle(color: statusColor(status)));
    }
    const steps = [OrderStatus.new_, OrderStatus.confirmed, OrderStatus.delivering, OrderStatus.delivered];
    final reached = steps.indexOf(status);
    final scheme = Theme.of(context).colorScheme;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final (i, s) in steps.indexed) ...[
        if (i > 0)
          Expanded(
            child: Container(
              height: 2,
              margin: const EdgeInsets.only(top: 11),
              color: i <= reached ? scheme.primary : scheme.outlineVariant,
            ),
          ),
        Column(mainAxisSize: MainAxisSize.min, children: [
          CircleAvatar(
            radius: 12,
            backgroundColor: i <= reached ? scheme.primary : scheme.outlineVariant,
            child: Icon(Icons.check, size: 14, color: i <= reached ? scheme.onPrimary : scheme.surface),
          ),
          const SizedBox(height: 4),
          Text(s.label, style: Theme.of(context).textTheme.labelSmall),
        ]),
      ],
    ]);
  }
}
