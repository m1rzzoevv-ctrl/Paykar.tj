import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models.dart';
import '../nav.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'new_order_page.dart';

/// Opens one order. Returns true if it was changed or deleted.
Future<bool> openOrder(BuildContext context, int id) async {
  final changed = await Navigator.of(context).push<bool>(
    MaterialPageRoute(builder: (_) => OrderDetailsPage(orderId: id)),
  );
  return changed ?? false;
}

/// Moves an order on; asks first before cancelling. Returns true when done.
Future<bool> moveOrder(BuildContext context, int id, OrderStatus to) async {
  if (to == OrderStatus.cancelled &&
      !await confirm(context, 'Фармоиши №$id-ро бекор мекунед?',
          details: 'Мол ба захира бармегардад. Баъд фармоишро барқарор кардан мумкин нест.',
          yes: 'Бекор кардан',
          danger: true)) {
    return false;
  }
  if (!context.mounted) return false;
  return runAction(
    context,
    () => context.api.orders.updateStatus(id, UpdateOrderStatusDto(status: to)),
    success: 'Фармоиши №$id: ${to.label}',
  );
}

/// One order in a list, used here and on a customer's page. With [onMoved]
/// it carries the button for the next step, so most orders never need opening.
class OrderTile extends StatelessWidget {
  const OrderTile(this.order, {super.key, required this.onTap, this.onMoved, this.showCustomer = true});

  final Order order;
  final VoidCallback onTap;
  final VoidCallback? onMoved;
  final bool showCustomer;

  @override
  Widget build(BuildContext context) {
    final o = order;
    final small = Theme.of(context).textTheme.bodySmall;
    final goods = o.items.map((i) => '${i.productName} ×${i.quantity}').join(', ');
    final next = o.status.next.where((s) => s != OrderStatus.cancelled).firstOrNull;
    // How long the customer has waited, while the shop still owes them a step.
    final (String, Color)? wait = switch (o.status) {
      OrderStatus.new_ || OrderStatus.confirmed => (
          waited(o.createdAt) == 'ҳозир' ? 'ҳозир омад' : '${waited(o.createdAt)} интизор',
          o.status == OrderStatus.new_ ? Shop.magentaDeep : Shop.dim,
        ),
      _ => null,
    };
    final button = next == null || onMoved == null
        ? null
        : FilledButton(
            onPressed: () async {
              if (await moveOrder(context, o.id, next)) onMoved!();
            },
            child: Text(next.actionLabel),
          );

    final what = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Wrap(spacing: 10, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
        Text(
          showCustomer ? (o.customer?.fullName ?? 'Мизоҷ ${o.customerId}') : 'Фармоиши №${o.id}',
          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        ),
        StatusBadge(o.status),
        if (wait != null)
          Row(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.schedule, size: 16, color: wait.$2),
            const SizedBox(width: 4),
            Text(wait.$1, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: wait.$2)),
          ]),
      ]),
      const SizedBox(height: 4),
      Text(
        [if (showCustomer) '№${o.id}', dateTime(o.createdAt), if (showCustomer) ?o.customer?.phone].join(' · '),
        style: small,
      ),
      const SizedBox(height: 4),
      Text(goods, maxLines: 2, overflow: TextOverflow.ellipsis),
    ]);

    return Plate(
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(18, 14, 16, 14),
      child: isNarrow(context)
          ? Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              what,
              const DashedLine(space: 18),
              Row(children: [
                Expanded(child: PriceText(o.total, size: 24)),
                ?button,
              ]),
            ])
          : Row(children: [
              Expanded(child: what),
              const SizedBox(width: 18),
              PriceText(o.total, size: 26),
              if (button != null) ...[const SizedBox(width: 18), SizedBox(width: 200, child: button)],
            ]),
    );
  }
}

class OrdersPage extends StatefulWidget {
  const OrdersPage({super.key});

  @override
  State<OrdersPage> createState() => _OrdersPageState();
}

class _OrdersPageState extends State<OrdersPage> {
  final _reloader = Reloader();

  @override
  void dispose() {
    _reloader.dispose();
    super.dispose();
  }

  void _changed() {
    if (!mounted) return;
    _reloader.reload();
    context.nav.refreshCounts(context.api);
  }

  Future<void> _newOrder() async {
    final id = await Navigator.of(context).push<int>(MaterialPageRoute(builder: (_) => const NewOrderPage()));
    if (id == null || !mounted) return;
    _changed();
    if (await openOrder(context, id)) _changed();
  }

  @override
  Widget build(BuildContext context) {
    final nav = context.watchNav;
    final status = nav.orderStatus;
    return PageFrame(
      title: 'Фармоишҳо',
      hint: status?.todo ?? 'Ҳамаи фармоишҳо, навтаринаш дар боло.',
      action: PageAction('Фармоиши нав', Icons.add_shopping_cart, _newOrder),
      filters: ChipRow(children: [
        for (final s in OrderStatus.values)
          ShopChip(
            label: s.label,
            color: statusColor(s),
            selected: status == s,
            // Numbers only where work is waiting.
            count: s.next.isEmpty ? 0 : nav.count(s),
            onTap: () => nav.showOrders(s),
          ),
        ShopChip(label: 'Ҳама', selected: status == null, onTap: () => nav.showOrders(null)),
      ]),
      child: PagedList<Order>(
        key: ValueKey(status),
        reloader: _reloader,
        empty: switch (status) {
          OrderStatus.new_ => const EmptyView(
              icon: Icons.done_all,
              title: 'Фармоиши нав нест',
              hint: 'Вақте мизоҷ дар мағоза фармоиш диҳад, он дар ин ҷо пайдо мешавад.',
            ),
          null => EmptyView(
              icon: Icons.receipt_long_outlined,
              title: 'Ҳоло ягон фармоиш нест',
              hint: 'Агар мизоҷ занг занад, фармоишро худатон илова кунед.',
              action: PageAction('Фармоиши нав', Icons.add_shopping_cart, _newOrder),
            ),
          final s => EmptyView(icon: statusIcon(s), title: 'Дар ин ҷо фармоиш нест'),
        },
        load: (page) async {
          final r = await context.api.orders.findAll(page: page, limit: 20, status: status);
          return PageResult(r.data, r.meta);
        },
        itemBuilder: (context, o) => OrderTile(
          o,
          onMoved: _changed,
          onTap: () async {
            if (await openOrder(context, o.id)) _changed();
          },
        ),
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
    setState(() => _busy = true);
    if (await moveOrder(context, widget.orderId, to)) {
      _changed = true;
      if (mounted) await _load();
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
        title: 'Суроға ва эзоҳ',
        onSave: () => context.api.orders.update(
          o.id,
          UpdateOrderDto(deliveryAddress: address.text.trim(), note: emptyToNull(note.text)),
        ),
        children: [
          TextFormField(
            controller: address,
            decoration: const InputDecoration(labelText: 'Ба куҷо мебарем'),
            maxLength: 300,
            maxLines: 2,
            validator: requiredRule,
          ),
          TextFormField(
            controller: note,
            decoration: const InputDecoration(labelText: 'Эзоҳ барои курер'),
            maxLength: 500,
            maxLines: 3,
          ),
        ],
      ),
    );
    if (saved != null && mounted) {
      _changed = true;
      _load();
    }
  }

  Future<void> _delete() async {
    if (!await confirm(context, 'Фармоиши №${widget.orderId}-ро нест мекунед?',
        details: 'Онро баъд баргардонидан мумкин нест.', yes: 'Нест кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.orders.remove(widget.orderId), success: 'Фармоиш нест шуд');
    if (ok && mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final o = _order;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) Navigator.pop(context, _changed);
      },
      child: Scaffold(
        appBar: AppBar(title: Text('Фармоиши №${widget.orderId}')),
        body: o == null
            ? (_error != null
                ? ErrorView(message: _error!, onRetry: _load)
                : const Center(child: CircularProgressIndicator()))
            : RefreshIndicator(
                onRefresh: _load,
                child: ListView(padding: EdgeInsets.all(isNarrow(context) ? 16 : 28), children: [
                  PageBody(maxWidth: 1000, child: _body(o)),
                ]),
              ),
      ),
    );
  }

  Widget _body(Order o) {
    final canDelete = o.status.deletable && context.me.canDeleteOrders;
    final left = Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _stepCard(o),
      const SizedBox(height: 18),
      _customerCard(o),
      if (canDelete) ...[
        const SizedBox(height: 10),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: _delete,
            icon: const Icon(Icons.delete_outline),
            label: const Text('Ин фармоишро нест кардан'),
          ),
        ),
      ],
    ]);
    if (isNarrow(context)) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        left,
        const SizedBox(height: 18),
        Receipt(o),
      ]);
    }
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Expanded(child: left),
      const SizedBox(width: 24),
      SizedBox(width: 370, child: Receipt(o)),
    ]);
  }

  Widget _stepCard(Order o) {
    final next = o.status.next;
    return SectionCard(
      title: next.isEmpty ? o.status.label : 'Ҳоло чӣ бояд кард?',
      hint: o.status.todo,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        _Steps(o.status),
        if (next.isNotEmpty) ...[
          const SizedBox(height: 18),
          Wrap(spacing: 10, runSpacing: 10, children: [
            for (final s in next)
              s == OrderStatus.cancelled
                  ? OutlinedButton.icon(
                      onPressed: _busy ? null : () => _move(s),
                      icon: const Icon(Icons.close),
                      label: Text(s.actionLabel),
                    )
                  : FilledButton.icon(
                      onPressed: _busy ? null : () => _move(s),
                      icon: Icon(statusIcon(s)),
                      label: Text(s.actionLabel),
                    ),
          ]),
        ],
      ]),
    );
  }

  Widget _customerCard(Order o) {
    final c = o.customer;
    Widget row(IconData icon, String label, String text, {bool copy = false}) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 7),
          child: Row(children: [
            Icon(icon, size: 22, color: Shop.indigo),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(label, style: const TextStyle(fontSize: 13, color: Shop.dim)),
                SelectableText(text, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
              ]),
            ),
            if (copy)
              IconButton(
                icon: const Icon(Icons.copy, size: 20),
                tooltip: 'Нусха гирифтан',
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: text));
                  showMessage(context, 'Нусха гирифта шуд: $text');
                },
              ),
          ]),
        );
    return SectionCard(
      title: 'Мизоҷ ва расонидан',
      trailing: o.status.editable
          ? TextButton.icon(onPressed: _edit, icon: const Icon(Icons.edit_outlined), label: const Text('Иваз'))
          : null,
      child: Column(children: [
        row(Icons.person_outline, 'Мизоҷ', c?.fullName ?? 'Мизоҷ ${o.customerId}'),
        if (c != null) row(Icons.phone_outlined, 'Телефон', c.phone, copy: true),
        row(Icons.place_outlined, 'Ба куҷо мебарем', o.deliveryAddress, copy: true),
        if (o.note != null && o.note!.isNotEmpty) row(Icons.chat_bubble_outline, 'Эзоҳ', o.note!),
      ]),
    );
  }
}

/// The order as the shop's till receipt, torn off at the bottom.
class Receipt extends StatelessWidget {
  const Receipt(this.order, {super.key});

  final Order order;

  @override
  Widget build(BuildContext context) {
    final o = order;
    const small = TextStyle(fontSize: 14, color: Shop.dim);
    return PhysicalShape(
      clipper: const _TornEdge(),
      color: const Color(0xFFFBFAF6),
      elevation: 3,
      shadowColor: Shop.shadow,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 22, 22, 32),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Center(child: ShopName(size: 32, color: Shop.indigo, tjColor: Shop.saffronDeep)),
          const SizedBox(height: 8),
          Text('Фармоиши №${o.id}', textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w600)),
          Text(dateTime(o.createdAt), textAlign: TextAlign.center, style: small),
          const DashedLine(color: Color(0x992B2829), space: 28),
          for (final i in o.items)
            Padding(
              padding: const EdgeInsets.only(bottom: 11),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(i.productName, style: const TextStyle(fontWeight: FontWeight.w600)),
                    Text(
                      '${i.quantity} × ${money(i.price)}${i.productId == null ? ' · мол дигар дар мағоза нест' : ''}',
                      style: small,
                    ),
                  ]),
                ),
                const SizedBox(width: 12),
                Text(grouped(i.lineTotal), style: const TextStyle(fontWeight: FontWeight.w600)),
              ]),
            ),
          const DashedLine(color: Color(0x992B2829), space: 16),
          Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            Text('Ҳамагӣ', style: Shop.title(20)),
            const SizedBox(width: 12),
            Expanded(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerRight,
                child: PriceText(o.total, size: 32),
              ),
            ),
          ]),
        ]),
      ),
    );
  }
}

class _TornEdge extends CustomClipper<Path> {
  const _TornEdge();

  @override
  Path getClip(Size size) {
    const tooth = 10.0;
    final n = (size.width / tooth).round();
    final w = size.width / n;
    final path = Path()
      ..lineTo(size.width, 0)
      ..lineTo(size.width, size.height);
    for (var i = n; i > 0; i--) {
      path
        ..lineTo((i - 0.5) * w, size.height - tooth * 0.6)
        ..lineTo((i - 1) * w, size.height);
    }
    return path..close();
  }

  @override
  bool shouldReclip(_TornEdge oldClipper) => false;
}

/// new → confirmed → delivering → delivered, with the reached steps filled.
class _Steps extends StatelessWidget {
  const _Steps(this.status);

  final OrderStatus status;

  @override
  Widget build(BuildContext context) {
    if (status == OrderStatus.cancelled) {
      return const Align(alignment: Alignment.centerLeft, child: StatusBadge(OrderStatus.cancelled));
    }
    const steps = [OrderStatus.new_, OrderStatus.confirmed, OrderStatus.delivering, OrderStatus.delivered];
    final reached = steps.indexOf(status);
    // Indigo on the way, emerald once the customer has it.
    final tone = status == OrderStatus.delivered ? Shop.emerald : Shop.indigo;
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final (i, s) in steps.indexed)
        Expanded(
          child: Column(children: [
            Row(children: [
              Expanded(child: Container(height: 3, color: i == 0 ? null : (i <= reached ? tone : Shop.line))),
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: i <= reached ? tone : Colors.white,
                  shape: BoxShape.circle,
                  border: i <= reached ? null : Border.all(color: Shop.rule, width: 2),
                ),
                child: Icon(
                  i < reached ? Icons.check : statusIcon(s),
                  size: 19,
                  color: i <= reached ? Colors.white : Shop.dim,
                ),
              ),
              Expanded(
                child: Container(height: 3, color: i == steps.length - 1 ? null : (i < reached ? tone : Shop.line)),
              ),
            ]),
            const SizedBox(height: 6),
            Text(
              s.label,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: isNarrow(context) ? 12 : 13,
                height: 1.2,
                letterSpacing: 0,
                color: i <= reached ? Shop.ink : Shop.dim,
                fontWeight: i == reached ? FontWeight.w700 : FontWeight.w500,
              ),
            ),
          ]),
        ),
    ]);
  }
}
