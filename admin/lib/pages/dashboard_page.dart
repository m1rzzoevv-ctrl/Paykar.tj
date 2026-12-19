import 'package:flutter/material.dart';

import '../models.dart';
import '../nav.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'customers_page.dart';
import 'new_order_page.dart';
import 'orders_page.dart';
import 'products_page.dart';

/// The first page: what has to be done now, then how the shop is doing.
class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key});

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  static const _lowStockLimit = 10;
  int _days = 30;
  DashboardDto? _data;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final data = await context.api.dashboard.get(days: _days, lowStock: _lowStockLimit);
      if (!mounted) return;
      setState(() => _data = data);
      context.nav.setCounts(data.ordersByStatus);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  Future<void> _openOrder(int id) async {
    if (await openOrder(context, id)) _load();
  }

  Future<void> _newOrder() async {
    final id = await Navigator.of(context).push<int>(MaterialPageRoute(builder: (_) => const NewOrderPage()));
    if (id == null || !mounted) return;
    await openOrder(context, id);
    if (mounted) _load();
  }

  Future<void> _newCustomer() async {
    final saved = await showDialog<Object>(context: context, builder: (_) => const CustomerDialog());
    if (saved is Customer && mounted) {
      showMessage(context, 'Мизоҷ илова шуд: ${saved.fullName}');
      _load();
    }
  }

  /// Fills up a product right here, without looking for it in the list.
  Future<void> _refill(int productId) async {
    Product? product;
    if (!await runAction(context, () async => product = await context.api.products.findOne(productId))) return;
    if (!mounted) return;
    final saved = await showDialog<Object>(context: context, builder: (_) => StockDialog(product: product!));
    if (saved != null && mounted) _load();
  }

  @override
  Widget build(BuildContext context) {
    final d = _data;
    if (d == null) {
      return _error != null
          ? ErrorView(message: _error!, onRetry: _load)
          : const Center(child: CircularProgressIndicator());
    }
    final side = gutter(context);
    const gap = SizedBox(height: 18);

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(padding: EdgeInsets.fromLTRB(side, isNarrow(context) ? 16 : 26, side, 32), children: [
        PageBody(
          child: LayoutBuilder(builder: (context, box) {
            final wide = box.maxWidth > 820;
            Widget pair(Widget a, Widget b) => wide
                ? Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Expanded(child: a),
                    const SizedBox(width: 18),
                    Expanded(child: b),
                  ])
                : Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [a, gap, b]);
            return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              if (_error != null) ...[FormError(_error!), gap],
              _Poster(name: context.me.fullName, waiting: _waiting(d)),
              gap,
              _Tasks(data: d, columns: wide ? 4 : 2),
              gap,
              Wrap(spacing: 10, runSpacing: 10, children: [
                FilledButton.icon(
                  onPressed: _newOrder,
                  icon: const Icon(Icons.add_shopping_cart),
                  label: const Text('Фармоиши нав'),
                ),
                OutlinedButton.icon(
                  onPressed: _newCustomer,
                  icon: const Icon(Icons.person_add_alt),
                  label: const Text('Мизоҷи нав'),
                ),
                OutlinedButton.icon(
                  onPressed: () => context.nav.go(AppSection.products),
                  icon: const Icon(Icons.shopping_basket_outlined),
                  label: const Text('Ба маҳсулот'),
                ),
              ]),
              gap,
              _Money(data: d, columns: wide ? 4 : 2),
              gap,
              pair(
                Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [_lowStock(d), gap, _sales(d)]),
                Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [_recent(d), gap, _topProducts(d)]),
              ),
            ]);
          }),
        ),
      ]),
    );
  }

  static int _waiting(DashboardDto d) => d.ordersByStatus
      .where((s) => s.status == OrderStatus.new_ || s.status == OrderStatus.confirmed || s.status == OrderStatus.delivering)
      .fold(0, (sum, s) => sum + s.count);

  Widget _lowStock(DashboardDto d) => SectionCard(
        title: 'Мол кам мондааст',
        hint: d.lowStock.isEmpty ? null : 'Вақте моли нав омад, «Пур кардан»-ро пахш кунед.',
        child: d.lowStock.isEmpty
            ? const _Quiet(Icons.check_circle_outline, 'Ҳамаи мол кофӣ аст')
            : Column(children: [
                for (final (i, p) in d.lowStock.take(6).indexed) ...[
                  if (i > 0) const DashedLine(),
                  Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(p.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                        Text(
                          p.stock == 0 ? 'Тамом шуд' : 'Мондааст: ${p.stock}',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: p.stock == 0 ? Shop.redDark : Shop.amber,
                          ),
                        ),
                      ]),
                    ),
                    TextButton(onPressed: () => _refill(p.id), child: const Text('Пур кардан')),
                  ]),
                ],
              ]),
      );

  Widget _recent(DashboardDto d) => SectionCard(
        title: 'Фармоишҳои охирин',
        hint: d.recentOrders.isEmpty ? null : 'Барои дидани фармоиш онро пахш кунед.',
        child: d.recentOrders.isEmpty
            ? const _Quiet(Icons.receipt_long_outlined, 'Ҳоло фармоиш нест')
            : Column(children: [
                for (final (i, o) in d.recentOrders.indexed) ...[
                  if (i > 0) const DashedLine(space: 4),
                  InkWell(
                    onTap: () => _openOrder(o.id),
                    borderRadius: BorderRadius.circular(8),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(children: [
                        Expanded(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(
                              o.customer?.fullName ?? 'Мизоҷ ${o.customerId}',
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                            Text('№${o.id} · ${dateTime(o.createdAt)}', style: Theme.of(context).textTheme.bodySmall),
                          ]),
                        ),
                        const SizedBox(width: 8),
                        Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                          PriceText(o.total, size: 19),
                          const SizedBox(height: 5),
                          StatusBadge(o.status),
                        ]),
                      ]),
                    ),
                  ),
                ],
              ]),
      );

  Widget _sales(DashboardDto d) => SectionCard(
        title: 'Фурӯш аз рӯи рӯзҳо',
        trailing: SegmentedButton<int>(
          segments: const [
            ButtonSegment(value: 7, label: Text('7 рӯз')),
            ButtonSegment(value: 30, label: Text('30')),
            ButtonSegment(value: 90, label: Text('90')),
          ],
          selected: {_days},
          showSelectedIcon: false,
          onSelectionChanged: (s) {
            setState(() => _days = s.first);
            _load();
          },
        ),
        child: _SalesChart(d.salesByDay),
      );

  Widget _topProducts(DashboardDto d) => SectionCard(
        title: 'Аз ҳама бештар мехаранд',
        child: d.topProducts.isEmpty
            ? const _Quiet(Icons.emoji_events_outlined, 'Ҳоло фурӯш нест')
            : Column(children: [
                for (final (i, p) in d.topProducts.take(6).indexed) ...[
                  if (i > 0) const DashedLine(),
                  Row(children: [
                    SizedBox(width: 30, child: Text('${i + 1}', style: Shop.heading(20, color: Shop.red))),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(p.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                        Text('${grouped(p.quantity)} адад фурӯхта шуд', style: Theme.of(context).textTheme.bodySmall),
                      ]),
                    ),
                    PriceText(p.revenue, size: 18),
                  ]),
                ],
              ]),
      );
}

/// The shop's red poster with its yellow band: hello, and how much is waiting.
class _Poster extends StatelessWidget {
  const _Poster({required this.name, required this.waiting});

  final String name;
  final int waiting;

  @override
  Widget build(BuildContext context) {
    final narrow = isNarrow(context);
    return Material(
      color: Shop.red,
      elevation: 3,
      shadowColor: Shop.shadow,
      borderRadius: BorderRadius.circular(6),
      clipBehavior: Clip.antiAlias,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Padding(
          padding: EdgeInsets.fromLTRB(narrow ? 18 : 26, narrow ? 16 : 20, 20, narrow ? 14 : 18),
          child: Text(
            'Салом, $name!',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: Shop.heading(narrow ? 26 : 34, color: Colors.white),
          ),
        ),
        Container(
          color: Shop.band,
          padding: EdgeInsets.symmetric(horizontal: narrow ? 18 : 26, vertical: 9),
          child: Text(
            waiting == 0 ? 'Ҳамаи фармоишҳо иҷро шудаанд' : '$waiting фармоиш кори шуморо интизор аст',
            style: Shop.heading(narrow ? 16 : 19, color: const Color(0xFFB0160E)),
          ),
        ),
      ]),
    );
  }
}

/// The way of an order as three steps, each with its number and a way in.
class _Tasks extends StatelessWidget {
  const _Tasks({required this.data, required this.columns});

  final DashboardDto data;
  final int columns;

  @override
  Widget build(BuildContext context) {
    int count(OrderStatus s) => data.ordersByStatus.where((c) => c.status == s).fold(0, (n, c) => n + c.count);
    Widget orders(OrderStatus status, String title, String todo) => _Task(
          icon: statusIcon(status),
          color: statusColor(status),
          count: count(status),
          title: title,
          todo: todo,
          onTap: () => context.nav.go(AppSection.orders, status: status),
        );
    return _Grid(columns: columns, children: [
      orders(OrderStatus.new_, 'Фармоиши нав', 'Занг занед ва тасдиқ кунед'),
      orders(OrderStatus.confirmed, 'Бояд ҷамъ шавад', 'Молро ҷамъ карда фиристед'),
      orders(OrderStatus.delivering, 'Дар роҳ', 'Гирифтани мизоҷро қайд кунед'),
      _Task(
        icon: Icons.production_quantity_limits,
        color: Shop.amber,
        count: data.lowStock.length,
        title: 'Мол кам мондааст',
        todo: 'Захираро пур кунед',
        onTap: () => context.nav.go(AppSection.products),
      ),
    ]);
  }
}

class _Task extends StatelessWidget {
  const _Task({
    required this.icon,
    required this.color,
    required this.count,
    required this.title,
    required this.todo,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final int count;
  final String title;
  final String todo;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final idle = count == 0;
    final tone = idle ? Shop.dim : color;
    return Ticket(
      onTap: onTap,
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Text('$count', style: Shop.heading(38, color: tone).copyWith(height: 1)),
          const Spacer(),
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(color: tone.withValues(alpha: 0.12), borderRadius: Shop.leafRadius(12, 20)),
            child: Icon(icon, color: tone, size: 22),
          ),
        ]),
        const SizedBox(height: 10),
        Text(title, style: const TextStyle(fontSize: 16, height: 1.2, fontWeight: FontWeight.w700)),
        const SizedBox(height: 3),
        Text(idle ? 'Ҳоло нест' : todo, style: const TextStyle(fontSize: 14, height: 1.25, color: Shop.dim)),
      ]),
    );
  }
}

/// Money as price tags; today's is the yellow one.
class _Money extends StatelessWidget {
  const _Money({required this.data, required this.columns});

  final DashboardDto data;
  final int columns;

  @override
  Widget build(BuildContext context) {
    Widget tag(String title, int value, String about, {bool yellow = false}) => Ticket(
          color: yellow ? Shop.yellow : Shop.paper,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: PriceText(value, size: 29)),
            const SizedBox(height: 6),
            Text(about,
                style: TextStyle(fontSize: 13, height: 1.25, color: yellow ? const Color(0xFF574B33) : Shop.dim)),
          ]),
        );
    final r = data.revenue;
    return _Grid(columns: columns, children: [
      tag('Имрӯз', r.today, 'фармоишҳои имрӯза', yellow: true),
      tag('Ин моҳ', r.thisMonth, 'аз аввали моҳ'),
      tag('Гирифта шуд', r.delivered, 'фармоишҳои супоридашуда'),
      tag('Интизорӣ', r.pending, 'ҳанӯз нарасидааст'),
    ]);
  }
}

/// Cards of one height, [columns] in a row.
class _Grid extends StatelessWidget {
  const _Grid({required this.columns, required this.children});

  final int columns;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Column(children: [
        for (var i = 0; i < children.length; i += columns) ...[
          if (i > 0) const SizedBox(height: 14),
          IntrinsicHeight(
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final (j, c) in children.skip(i).take(columns).indexed) ...[
                if (j > 0) const SizedBox(width: 14),
                Expanded(child: c),
              ],
            ]),
          ),
        ],
      ]);
}

/// Revenue per day as bars. Hover or long-press a bar for the numbers.
class _SalesChart extends StatelessWidget {
  const _SalesChart(this.days);

  final List<DaySalesDto> days;

  @override
  Widget build(BuildContext context) {
    final max = days.fold<int>(0, (m, d) => d.revenue > m ? d.revenue : m);
    final total = days.fold<int>(0, (s, d) => s + d.revenue);
    final orders = days.fold<int>(0, (s, d) => s + d.orders);
    String short(String date) => date.length >= 10 ? '${date.substring(8, 10)}.${date.substring(5, 7)}' : date;
    if (max == 0) return const _Quiet(Icons.bar_chart, 'Дар ин рӯзҳо фурӯш набуд');

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        Flexible(child: FittedBox(fit: BoxFit.scaleDown, child: PriceText(total, size: 28))),
        const SizedBox(width: 12),
        Text('$orders фармоиш', style: Theme.of(context).textTheme.bodySmall),
      ]),
      const SizedBox(height: 16),
      SizedBox(
        height: 150,
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          for (final d in days)
            Expanded(
              child: Tooltip(
                message: '${short(d.date)}: ${money(d.revenue)}, ${d.orders} фармоиш',
                child: Container(
                  margin: EdgeInsets.symmetric(horizontal: days.length > 60 ? 0.5 : 1.5),
                  height: d.revenue == 0 ? 2 : 6 + 144 * d.revenue / max,
                  decoration: BoxDecoration(
                    color: d.revenue == 0 ? Shop.line : Shop.red,
                    borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                  ),
                ),
              ),
            ),
        ]),
      ),
      const SizedBox(height: 6),
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Text(short(days.first.date), style: Theme.of(context).textTheme.labelSmall),
        Text('имрӯз', style: Theme.of(context).textTheme.labelSmall),
      ]),
    ]);
  }
}

/// A calm line where there is nothing to show.
class _Quiet extends StatelessWidget {
  const _Quiet(this.icon, this.text);

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 14),
        child: Row(children: [
          Icon(icon, color: Shop.dim),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: const TextStyle(color: Shop.dim))),
        ]),
      );
}
