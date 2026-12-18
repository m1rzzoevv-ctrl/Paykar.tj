import 'package:flutter/material.dart';

import '../api.dart';
import '../models.dart';
import '../session.dart';
import '../widgets.dart';
import 'orders_page.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key});

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  static const _lowStockLimit = 10;
  int _days = 30;
  Dashboard? _data;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final json = await context.api.get('/admin/dashboard', {'days': _days, 'lowStock': _lowStockLimit});
      if (mounted) setState(() => _data = Dashboard.fromJson(json));
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    }
  }

  Future<void> _openOrder(int id) async {
    if (await openOrder(context, id)) _load();
  }

  @override
  Widget build(BuildContext context) {
    final d = _data;
    if (d == null) {
      return _error != null ? ErrorView(message: _error!, onRetry: _load) : const Center(child: CircularProgressIndicator());
    }

    final lists = [
      _topProducts(d),
      _lowStock(d),
    ];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          PageBody(
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
                ),
              _Tiles([
                _Stat('Фармоишҳо', grouped(d.totals['orders'] ?? 0), Icons.receipt_long),
                _Stat('Мизоҷон', grouped(d.totals['customers'] ?? 0), Icons.people),
                _Stat('Маҳсулот', '${d.totals['activeProducts']} / ${d.totals['products']}', Icons.inventory_2,
                    hint: 'фаъол / ҳама'),
                _Stat('Категорияҳо', grouped(d.totals['categories'] ?? 0), Icons.category),
              ]),
              const SizedBox(height: 12),
              _Tiles([
                _Stat('Имрӯз', money(d.revenue['today'] ?? 0), Icons.today),
                _Stat('Ин моҳ', money(d.revenue['thisMonth'] ?? 0), Icons.calendar_month),
                _Stat('Супоридашуда', money(d.revenue['delivered'] ?? 0), Icons.check_circle),
                _Stat('Дар интизор', money(d.revenue['pending'] ?? 0), Icons.hourglass_top),
                _Stat('Миёнаи фармоиш', money(d.revenue['averageOrder'] ?? 0), Icons.functions),
              ]),
              const SizedBox(height: 16),
              SectionCard(
                title: 'Фурӯш',
                trailing: SegmentedButton<int>(
                  segments: const [
                    ButtonSegment(value: 7, label: Text('7 р')),
                    ButtonSegment(value: 30, label: Text('30 р')),
                    ButtonSegment(value: 90, label: Text('90 р')),
                  ],
                  selected: {_days},
                  showSelectedIcon: false,
                  onSelectionChanged: (s) {
                    setState(() => _days = s.first);
                    _load();
                  },
                ),
                child: _SalesChart(d.salesByDay),
              ),
              const SizedBox(height: 16),
              SectionCard(
                title: 'Фармоишҳо аз рӯи статус',
                child: Wrap(spacing: 8, runSpacing: 8, children: [
                  for (final s in OrderStatus.values) Tag('${s.label}: ${d.ordersByStatus[s] ?? 0}', statusColor(s)),
                ]),
              ),
              const SizedBox(height: 16),
              LayoutBuilder(
                builder: (context, c) => c.maxWidth > 800
                    ? Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Expanded(child: lists[0]),
                        const SizedBox(width: 16),
                        Expanded(child: lists[1]),
                      ])
                    : Column(children: [lists[0], const SizedBox(height: 16), lists[1]]),
              ),
              const SizedBox(height: 16),
              SectionCard(
                title: 'Фармоишҳои охирин',
                child: d.recentOrders.isEmpty
                    ? const _Empty('Ҳоло фармоиш нест')
                    : Column(children: [
                        for (final o in d.recentOrders)
                          ListTile(
                            contentPadding: EdgeInsets.zero,
                            onTap: () => _openOrder(o.id),
                            title: Text('№${o.id} · ${o.customer?.fullName ?? 'Мизоҷ ${o.customerId}'}'),
                            subtitle: Text(dateTime(o.createdAt)),
                            trailing: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [Text(money(o.total)), const SizedBox(height: 4), StatusBadge(o.status)],
                            ),
                          ),
                      ]),
              ),
            ]),
          ),
        ],
      ),
    );
  }

  Widget _topProducts(Dashboard d) => SectionCard(
        title: 'Бештар фурӯхташуда',
        child: d.topProducts.isEmpty
            ? const _Empty('Ҳоло фурӯш нест')
            : Column(children: [
                for (final (i, p) in d.topProducts.indexed)
                  ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(radius: 14, child: Text('${i + 1}', style: const TextStyle(fontSize: 12))),
                    title: Text(p.name),
                    subtitle: Text('${grouped(p.quantity)} адад'),
                    trailing: Text(money(p.revenue)),
                  ),
              ]),
      );

  Widget _lowStock(Dashboard d) => SectionCard(
        title: 'Захира кам (≤ $_lowStockLimit)',
        child: d.lowStock.isEmpty
            ? const _Empty('Ҳама маҳсулот кофӣ ҳаст')
            : Column(children: [
                for (final p in d.lowStock)
                  ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    title: Text(p.name),
                    subtitle: Text(p.sku),
                    trailing: Tag('${p.stock}', p.stock == 0 ? Colors.red : Colors.orange),
                  ),
              ]),
      );
}

class _Stat {
  const _Stat(this.label, this.value, this.icon, {this.hint});

  final String label;
  final String value;
  final IconData icon;
  final String? hint;
}

class _Tiles extends StatelessWidget {
  const _Tiles(this.stats);

  final List<_Stat> stats;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return LayoutBuilder(builder: (context, c) {
      final perRow = c.maxWidth > 900 ? stats.length : (c.maxWidth > 500 ? 3 : 2);
      final width = (c.maxWidth - 12 * (perRow - 1)) / perRow;
      return Wrap(spacing: 12, runSpacing: 12, children: [
        for (final s in stats)
          SizedBox(
            width: width,
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Icon(s.icon, size: 18, color: theme.colorScheme.primary),
                    const SizedBox(width: 6),
                    Expanded(child: Text(s.label, style: theme.textTheme.bodySmall, overflow: TextOverflow.ellipsis)),
                  ]),
                  const SizedBox(height: 8),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerLeft,
                    child: Text(s.value, style: theme.textTheme.titleLarge),
                  ),
                  if (s.hint != null) Text(s.hint!, style: theme.textTheme.labelSmall),
                ]),
              ),
            ),
          ),
      ]);
    });
  }
}

/// Revenue per day as bars. Hover or long-press a bar for the numbers.
class _SalesChart extends StatelessWidget {
  const _SalesChart(this.days);

  final List<({String date, int orders, int revenue})> days;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final max = days.fold<int>(0, (m, d) => d.revenue > m ? d.revenue : m);
    final totalRevenue = days.fold<int>(0, (s, d) => s + d.revenue);
    final totalOrders = days.fold<int>(0, (s, d) => s + d.orders);
    String short(String date) => '${date.substring(8, 10)}.${date.substring(5, 7)}';

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('${money(totalRevenue)} · $totalOrders фармоиш', style: theme.textTheme.bodyMedium),
      const SizedBox(height: 12),
      SizedBox(
        height: 160,
        child: max == 0
            ? const _Empty('Дар ин рӯзҳо фурӯш набуд')
            : Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                for (final d in days)
                  Expanded(
                    child: Tooltip(
                      message: '${short(d.date)}: ${money(d.revenue)}, ${d.orders} фармоиш',
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: days.length > 60 ? 0.5 : 1.5),
                        child: Container(
                          height: d.revenue == 0 ? 2 : 4 + 156 * d.revenue / max,
                          decoration: BoxDecoration(
                            color: d.revenue == 0 ? theme.dividerColor : theme.colorScheme.primary,
                            borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                          ),
                        ),
                      ),
                    ),
                  ),
              ]),
      ),
      if (days.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Text(short(days.first.date), style: theme.textTheme.labelSmall),
            Text(short(days.last.date), style: theme.textTheme.labelSmall),
          ]),
        ),
    ]);
  }
}

class _Empty extends StatelessWidget {
  const _Empty(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 16),
        child: Center(child: Text(text, style: TextStyle(color: Theme.of(context).hintColor))),
      );
}
