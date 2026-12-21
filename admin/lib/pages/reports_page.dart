import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'orders_page.dart' show openOrder;

/// The periods people ask about. [custom] opens a calendar.
enum ReportPeriod {
  today('Имрӯз'),
  yesterday('Дирӯз'),
  week('7 рӯз'),
  month('Ин моҳ'),
  lastMonth('Моҳи гузашта'),
  custom('Санаҳо…');

  const ReportPeriod(this.label);
  final String label;
}

/// First and last day of a period, both included.
(DateTime, DateTime) periodDays(ReportPeriod p, DateTime now) {
  final today = DateTime(now.year, now.month, now.day);
  return switch (p) {
    ReportPeriod.today || ReportPeriod.custom => (today, today),
    ReportPeriod.yesterday => (DateTime(now.year, now.month, now.day - 1), DateTime(now.year, now.month, now.day - 1)),
    ReportPeriod.week => (DateTime(now.year, now.month, now.day - 6), today),
    ReportPeriod.month => (DateTime(now.year, now.month), today),
    // Day 0 of this month is the last day of the one before.
    ReportPeriod.lastMonth => (DateTime(now.year, now.month - 1), DateTime(now.year, now.month, 0)),
  };
}

/// "2026-12-21", as the server takes days.
String isoDay(DateTime d) => '${d.year}-${two(d.month)}-${two(d.day)}';

/// "21.12.2026".
String shortDay(DateTime d) => '${two(d.day)}.${two(d.month)}.${d.year}';

const _weekdays = ['Душанбе', 'Сешанбе', 'Чоршанбе', 'Панҷшанбе', 'Ҷумъа', 'Шанбе', 'Якшанбе'];

/// Every sale of a period, counted: from the shop, the app and this panel.
class ReportsPage extends StatefulWidget {
  const ReportsPage({super.key});

  @override
  State<ReportsPage> createState() => _ReportsPageState();
}

class _ReportsPageState extends State<ReportsPage> {
  ReportPeriod _period = ReportPeriod.month;
  late DateTime _from;
  late DateTime _to;
  SalesReportDto? _report;
  String? _error;
  bool _loading = false;
  bool _allProducts = false;

  /// Only the newest request may show its answer.
  int _asked = 0;

  @override
  void initState() {
    super.initState();
    final (from, to) = periodDays(_period, DateTime.now());
    _from = from;
    _to = to;
    _load();
  }

  Future<void> _load() async {
    final ask = ++_asked;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final report = await context.api.reports.sales(from: isoDay(_from), to: isoDay(_to));
      if (mounted && ask == _asked) setState(() => _report = report);
    } on ApiException catch (e) {
      if (mounted && ask == _asked) setState(() => _error = e.message);
    } finally {
      if (mounted && ask == _asked) setState(() => _loading = false);
    }
  }

  Future<void> _choose(ReportPeriod p) async {
    var (from, to) = periodDays(p, DateTime.now());
    if (p == ReportPeriod.custom) {
      final picked = await showDateRangePicker(
        context: context,
        firstDate: DateTime(2024),
        lastDate: to,
        initialDateRange: DateTimeRange(start: _from, end: _to),
        helpText: 'Давраи ҳисобот',
        saveText: 'Нишон додан',
        cancelText: 'Бекор',
      );
      if (picked == null || !mounted) return;
      (from, to) = (picked.start, picked.end);
    }
    setState(() {
      _period = p;
      _from = from;
      _to = to;
      _allProducts = false;
    });
    await _load();
  }

  Future<void> _open(int id) async {
    if (await openOrder(context, id)) _load();
  }

  @override
  Widget build(BuildContext context) => PageFrame(
        title: 'Ҳисобот',
        hint: 'Ҳар фурӯш аз сайт, барнома ва панел ҳисоб мешавад. Бекоршудаҳо ба ҳисоб дохил намешаванд.',
        filters: ChipRow(children: [
          for (final p in ReportPeriod.values)
            ShopChip(
              label: p == ReportPeriod.custom && _period == p ? '${shortDay(_from)} – ${shortDay(_to)}' : p.label,
              selected: _period == p,
              onTap: () => _choose(p),
            ),
        ]),
        child: _body(),
      );

  Widget _body() {
    final r = _report;
    if (r == null) {
      return _error != null ? ErrorView(message: _error!, onRetry: _load) : const LoadingPlates(count: 3, height: 120);
    }
    final side = gutter(context);
    const gap = SizedBox(height: 18);
    return Column(children: [
      SizedBox(height: 3, child: _loading ? const LinearProgressIndicator(minHeight: 3) : null),
      Expanded(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(padding: EdgeInsets.fromLTRB(side, 8, side, isNarrow(context) ? 96 : 32), children: [
            PageBody(
              child: LayoutBuilder(builder: (context, box) {
                final wide = box.maxWidth > 860;
                return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  if (_error != null) ...[FormError(_error!), gap],
                  Text(
                    _from == _to ? shortDay(_from) : '${shortDay(_from)} – ${shortDay(_to)}',
                    style: Shop.title(18),
                  ),
                  const SizedBox(height: 12),
                  _Totals(r.totals, columns: wide ? 4 : 2),
                  gap,
                  if (r.salesCount == 0)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: EmptyView(
                        icon: Icons.receipt_long_outlined,
                        title: 'Дар ин давра фурӯш набуд',
                        hint: 'Давраи дигарро интихоб кунед.',
                      ),
                    )
                  else ...[
                    if (wide)
                      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Expanded(child: _days(r)),
                        const SizedBox(width: 18),
                        Expanded(child: Column(children: [_products(r), gap, _categories(r)])),
                      ])
                    else ...[_days(r), gap, _products(r), gap, _categories(r)],
                    gap,
                    _sales(r),
                  ],
                ]);
              }),
            ),
          ]),
        ),
      ),
    ]);
  }

  Widget _days(SalesReportDto r) {
    final sold = r.days.where((d) => d.orders > 0).toList().reversed.toList();
    final best = r.days.fold<int>(0, (m, d) => d.revenue > m ? d.revenue : m);
    return SectionCard(
      title: 'Аз рӯи рӯзҳо',
      hint: 'Рӯзҳои бефурӯш дар ҷадвал нестанд.',
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (r.days.length > 1) ...[
          SizedBox(
            height: 90,
            child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
              for (final d in r.days)
                Expanded(
                  child: Tooltip(
                    message: '${d.date.substring(8)}.${d.date.substring(5, 7)}: ${money(d.revenue)}, ${d.orders} фармоиш',
                    child: Container(
                      margin: EdgeInsets.symmetric(horizontal: r.days.length > 60 ? 0.4 : 1.5),
                      height: d.revenue == 0 ? 2 : 6 + 84 * d.revenue / best,
                      decoration: BoxDecoration(
                        color: d.revenue == 0 ? Shop.line : Shop.indigo,
                        borderRadius: const BorderRadius.vertical(top: Radius.circular(3)),
                      ),
                    ),
                  ),
                ),
            ]),
          ),
          const SizedBox(height: 10),
        ],
        const _Row(head: true, cells: ['Рӯз', 'Фармоиш', 'Мол', 'Фурӯш']),
        for (final d in sold) ...[
          const DashedLine(space: 2),
          _Row(cells: [
            () {
              final day = DateTime.parse(d.date);
              return '${two(day.day)}.${two(day.month)} · ${_weekdays[day.weekday - 1]}';
            }(),
            grouped(d.orders),
            grouped(d.items),
            grouped(d.revenue),
          ]),
        ],
      ]),
    );
  }

  Widget _products(SalesReportDto r) {
    final shown = _allProducts ? r.products : r.products.take(12).toList();
    return SectionCard(
      title: 'Аз рӯи мол',
      hint: '${r.products.length} хел мол фурӯхта шуд, аз ҳама бештараш дар боло.',
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        const _Row(head: true, cells: ['Мол', 'Адад', 'Фурӯш'], flex: [5, 2, 3]),
        for (final p in shown) ...[
          const DashedLine(space: 2),
          _Row(cells: [p.name, grouped(p.quantity), grouped(p.revenue)], flex: const [5, 2, 3]),
        ],
        if (r.products.length > shown.length || _allProducts && r.products.length > 12)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton(
              onPressed: () => setState(() => _allProducts = !_allProducts),
              child: Text(_allProducts ? 'Камтар нишон додан' : 'Ҳамаашро нишон додан (${r.products.length})'),
            ),
          ),
      ]),
    );
  }

  Widget _categories(SalesReportDto r) {
    final best = r.categories.fold<int>(0, (m, c) => c.revenue > m ? c.revenue : m);
    return SectionCard(
      title: 'Аз рӯи категория',
      child: Column(children: [
        for (final (i, c) in r.categories.indexed) ...[
          if (i > 0) const SizedBox(height: 12),
          Row(children: [
            Expanded(child: Text(c.name ?? 'Бе категория', style: const TextStyle(fontWeight: FontWeight.w600))),
            Text('${grouped(c.quantity)} адад · ', style: Theme.of(context).textTheme.bodySmall),
            Text(grouped(c.revenue), style: Shop.number(15)),
          ]),
          const SizedBox(height: 5),
          ClipRRect(
            borderRadius: BorderRadius.circular(3),
            child: LinearProgressIndicator(
              value: best == 0 ? 0 : c.revenue / best,
              minHeight: 6,
              color: Shop.indigo,
              backgroundColor: Shop.ground,
            ),
          ),
        ],
      ]),
    );
  }

  Widget _sales(SalesReportDto r) => SectionCard(
        title: 'Ҳамаи фурӯшҳо',
        hint: r.salesCount > r.sales.length
            ? 'Охирин ${r.sales.length} аз ${grouped(r.salesCount)} фармоиш. Барои дидан пахш кунед.'
            : '${grouped(r.salesCount)} фармоиш, бекоршудаҳо ҳам. Барои дидан пахш кунед.',
        child: Column(children: [
          for (final (i, s) in r.sales.indexed) ...[
            if (i > 0) const DashedLine(space: 4),
            InkWell(
              onTap: () => _open(s.id),
              borderRadius: BorderRadius.circular(8),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                child: Row(children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(
                        s.customerName ?? 'Мизоҷ ${s.customerId}',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      Text(
                        ['№${s.id}', dateTime(s.createdAt), '${grouped(s.items)} адад', ?s.phone].join(' · '),
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ]),
                  ),
                  const SizedBox(width: 8),
                  Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
                    PriceText(
                      s.total,
                      size: 18,
                      color: s.status == OrderStatus.cancelled ? Shop.dim : Shop.indigo,
                    ),
                    const SizedBox(height: 4),
                    StatusBadge(s.status),
                  ]),
                ]),
              ),
            ),
          ],
        ]),
      );
}

/// The four numbers first, then where the money stands.
class _Totals extends StatelessWidget {
  const _Totals(this.t, {required this.columns});

  final SalesTotalsDto t;
  final int columns;

  @override
  Widget build(BuildContext context) {
    Widget tile(String title, Widget value, String about, {bool main = false}) => Plate(
          color: main ? Shop.saffronBlush : Colors.white,
          ring: main ? Shop.saffron : Shop.line,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: Shop.ink)),
            const SizedBox(height: 8),
            FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: value),
            const SizedBox(height: 6),
            Text(about, style: const TextStyle(fontSize: 13, height: 1.3, color: Shop.dim)),
          ]),
        );
    Widget count(int n, String unit) => Text.rich(TextSpan(children: [
          TextSpan(text: grouped(n), style: Shop.number(28)),
          TextSpan(text: ' $unit', style: Shop.title(13, color: Shop.dim, weight: FontWeight.w600)),
        ]));
    final tiles = [
      tile('Фурӯш', PriceText(t.revenue, size: 28), '${grouped(t.orders)} фармоиш', main: true),
      tile('Мол фурӯхта шуд', count(t.items, 'адад'), 'ҳамаи молҳо якҷоя'),
      tile('Чеки миёна', PriceText(t.average, size: 28), 'як фармоиш ба ҳисоби миёна'),
      tile('Харидорон', count(t.customers, 'нафар'), 'мизоҷони гуногун'),
    ];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (var i = 0; i < tiles.length; i += columns) ...[
        if (i > 0) const SizedBox(height: 14),
        IntrinsicHeight(
          child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            for (final (j, tile) in tiles.skip(i).take(columns).indexed) ...[
              if (j > 0) const SizedBox(width: 14),
              Expanded(child: tile),
            ],
          ]),
        ),
      ],
      const SizedBox(height: 14),
      Wrap(spacing: 10, runSpacing: 8, children: [
        Tag('Пулаш гирифта шуд: ${money(t.deliveredRevenue)} · ${grouped(t.delivered)} фармоиш', Shop.emerald,
            icon: Icons.check_circle_outline),
        Tag('Ҳанӯз нарасида: ${money(t.revenue - t.deliveredRevenue)} · ${grouped(t.orders - t.delivered)} фармоиш',
            Shop.saffronDeep,
            icon: Icons.local_shipping_outlined),
        if (t.cancelled > 0)
          Tag('Бекор шуд: ${money(t.cancelledRevenue)} · ${grouped(t.cancelled)} фармоиш', Shop.dim,
              icon: Icons.cancel_outlined),
      ]),
    ]);
  }
}

/// One table line: the first cell reads left, the numbers line up right.
class _Row extends StatelessWidget {
  const _Row({required this.cells, this.flex = const [4, 2, 2, 3], this.head = false});

  final List<String> cells;
  final List<int> flex;
  final bool head;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 7),
        child: Row(children: [
          for (final (i, text) in cells.indexed)
            Expanded(
              flex: flex[i],
              child: Text(
                text,
                textAlign: i == 0 ? TextAlign.start : TextAlign.end,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: head
                    ? const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Shop.dim)
                    : i == 0
                        ? const TextStyle(fontSize: 15, color: Shop.ink)
                        : Shop.number(15, color: Shop.ink),
              ),
            ),
        ]),
      );
}
