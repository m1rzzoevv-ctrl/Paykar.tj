import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'models.dart';
import 'theme.dart';

// ---------- Formatting ----------

/// 12500 -> "12 500 сомонӣ" (the API's prices are whole somoni, TJS)
String money(num value) => '${grouped(value)} сомонӣ';

String grouped(num value) {
  final digits = value.round().abs().toString();
  final out = StringBuffer(value < 0 ? '-' : '');
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) out.write('\u202F');
    out.write(digits[i]);
  }
  return out.toString();
}

String two(int n) => n.toString().padLeft(2, '0');

/// "имрӯз, 14:05", "дирӯз, 14:05" or "18.12.2026, 14:05", in this device's time zone.
String dateTime(DateTime? date, {DateTime? now}) {
  if (date == null) return '—';
  final d = date.toLocal();
  final n = now ?? DateTime.now();
  // UTC days, so a clock change never makes a day 23 hours long.
  final days = DateTime.utc(n.year, n.month, n.day).difference(DateTime.utc(d.year, d.month, d.day)).inDays;
  final day = switch (days) {
    0 => 'имрӯз',
    1 => 'дирӯз',
    _ => '${two(d.day)}.${two(d.month)}.${d.year}',
  };
  return '$day, ${two(d.hour)}:${two(d.minute)}';
}

/// How long something has waited: "ҳозир", "12 дақиқа", "3 соат", "2 рӯз".
String waited(DateTime since, {DateTime? now}) {
  final d = (now ?? DateTime.now()).difference(since);
  if (d.inMinutes < 1) return 'ҳозир';
  if (d.inHours < 1) return '${d.inMinutes} дақиқа';
  if (d.inDays < 1) return '${d.inHours} соат';
  return '${d.inDays} рӯз';
}

const narrowWidth = 760.0;
bool isNarrow(BuildContext context) => MediaQuery.sizeOf(context).width < narrowWidth;

/// People who asked their system for less motion get none.
bool calm(BuildContext context) => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

// ---------- Messages ----------

void showMessage(BuildContext context, String text, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      width: isNarrow(context) ? null : 460,
      backgroundColor: error ? Shop.magentaDeep : Shop.indigo,
      content: Row(children: [
        Icon(error ? Icons.error_outline : Icons.check_circle_outline,
            color: error ? Colors.white : Shop.saffron),
        const SizedBox(width: 12),
        Expanded(child: Text(text)),
      ]),
    ));
}

/// Runs a server call; shows [success] or the server's error. Returns true on success.
Future<bool> runAction(BuildContext context, Future<void> Function() action, {String? success}) async {
  try {
    await action();
    if (context.mounted && success != null) showMessage(context, success);
    return true;
  } on ApiException catch (e) {
    if (context.mounted) showMessage(context, e.message, error: true);
    return false;
  }
}

Widget _roundIcon(IconData icon, Color color, Color ground) => Container(
      width: 56,
      height: 56,
      decoration: BoxDecoration(color: ground, shape: BoxShape.circle),
      child: Icon(icon, size: 28, color: color),
    );

/// Asks before something that cannot be taken back.
Future<bool> confirm(
  BuildContext context,
  String question, {
  String? details,
  String yes = 'Ҳа',
  bool danger = false,
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      icon: danger
          ? _roundIcon(Icons.warning_amber_rounded, Shop.magentaDeep, Shop.magentaBlush)
          : _roundIcon(Icons.help_outline, Shop.indigo, Shop.ground),
      title: Text(question, textAlign: TextAlign.center, style: Shop.title(19)),
      content: details == null
          ? null
          : ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 380),
              child: Text(details, textAlign: TextAlign.center, style: const TextStyle(color: Shop.dim)),
            ),
      actionsAlignment: MainAxisAlignment.center,
      actions: [
        OutlinedButton(onPressed: () => Navigator.pop(context, false), child: const Text('Не, баргаштан')),
        FilledButton(
          onPressed: () => Navigator.pop(context, true),
          // Something that cannot be undone is never the cheerful saffron.
          style: danger
              ? FilledButton.styleFrom(backgroundColor: Shop.magentaDeep, foregroundColor: Colors.white)
              : null,
          child: Text(yes),
        ),
      ],
    ),
  );
  return ok ?? false;
}

/// Explains why something cannot be done.
Future<void> explain(BuildContext context, String title, String details) => showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        icon: _roundIcon(Icons.info_outline, Shop.indigo, Shop.ground),
        title: Text(title, textAlign: TextAlign.center, style: Shop.title(19)),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: Text(details, textAlign: TextAlign.center, style: const TextStyle(color: Shop.dim)),
        ),
        actionsAlignment: MainAxisAlignment.center,
        actions: [FilledButton(onPressed: () => Navigator.pop(context), child: const Text('Фаҳмо'))],
      ),
    );

// ---------- Page layout ----------

/// Keeps page content readable on wide screens.
class PageBody extends StatelessWidget {
  const PageBody({super.key, required this.child, this.maxWidth = 1180});

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(constraints: BoxConstraints(maxWidth: maxWidth), child: child),
      );
}

/// The main button of a page.
class PageAction {
  const PageAction(this.label, this.icon, this.onPressed);

  final String label;
  final IconData icon;
  final VoidCallback onPressed;
}

/// Side padding of every page.
double gutter(BuildContext context) => isNarrow(context) ? 16 : 32;

/// Every page starts the same way: its name, one line that says what it is
/// for, and its one main button. On phones the name is in the top bar and the
/// button floats at the bottom.
class PageFrame extends StatelessWidget {
  const PageFrame({super.key, required this.title, required this.hint, this.action, this.filters, required this.child});

  final String title;
  final String hint;
  final PageAction? action;
  final Widget? filters;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final narrow = isNarrow(context);
    final a = action;
    return Scaffold(
      floatingActionButton: narrow && a != null
          ? FloatingActionButton.extended(onPressed: a.onPressed, icon: Icon(a.icon), label: Text(a.label))
          : null,
      body: PageBody(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: narrow ? const EdgeInsets.fromLTRB(16, 14, 16, 6) : const EdgeInsets.fromLTRB(32, 30, 32, 16),
            child: narrow
                ? Text(hint, style: Theme.of(context).textTheme.bodySmall)
                : Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(title, style: Shop.title(30)),
                        const SizedBox(height: 6),
                        Text(hint, style: const TextStyle(fontSize: 15, color: Shop.dim)),
                      ]),
                    ),
                    if (a != null) ...[
                      const SizedBox(width: 16),
                      FilledButton.icon(
                        onPressed: a.onPressed,
                        icon: Icon(a.icon),
                        label: Text(a.label),
                        style: FilledButton.styleFrom(minimumSize: const Size(0, 50)),
                      ),
                    ],
                  ]),
          ),
          ?filters,
          Expanded(child: child),
        ]),
      ),
    );
  }
}

/// A white plate on the silk ground with a heading and, when it helps, one
/// line of explanation. The shop rings plates on silk; it does not shadow them.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, required this.title, required this.child, this.hint, this.trailing});

  final String title;
  final String? hint;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(Shop.panel),
          border: Border.all(color: Shop.line, width: 2),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: Shop.title(17)),
                  if (hint != null) ...[
                    const SizedBox(height: 4),
                    Text(hint!, style: Theme.of(context).textTheme.bodySmall),
                  ],
                ]),
              ),
              ?trailing,
            ]),
            const SizedBox(height: 14),
            child,
          ]),
        ),
      );
}

/// A plate you can press: white, ringed, lifted while the pointer is on it.
class Plate extends StatefulWidget {
  const Plate({
    super.key,
    required this.child,
    this.onTap,
    this.color = Colors.white,
    this.ring = Shop.line,
    this.radius = Shop.panel,
    this.padding = const EdgeInsets.all(16),
  });

  final Widget child;
  final VoidCallback? onTap;
  final Color color;
  final Color ring;
  final double radius;
  final EdgeInsets padding;

  @override
  State<Plate> createState() => _PlateState();
}

class _PlateState extends State<Plate> {
  bool _hover = false;

  @override
  Widget build(BuildContext context) {
    final lifted = _hover && widget.onTap != null;
    final shape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(widget.radius));
    return AnimatedContainer(
      duration: calm(context) ? Duration.zero : const Duration(milliseconds: 180),
      curve: Curves.easeOutCubic,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(widget.radius),
        boxShadow: lifted ? Shop.lift : const [],
      ),
      child: Material(
        color: widget.color,
        shape: shape.copyWith(side: BorderSide(color: lifted ? Shop.rule : widget.ring, width: 2)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: widget.onTap,
          onHover: (v) => setState(() => _hover = v),
          customBorder: shape,
          hoverColor: Colors.transparent,
          splashColor: Shop.ground,
          highlightColor: Shop.ground.withValues(alpha: 0.5),
          child: Padding(padding: widget.padding, child: widget.child),
        ),
      ),
    );
  }
}

class DashedLine extends StatelessWidget {
  const DashedLine({super.key, this.color = Shop.line, this.space = 12});

  final Color color;
  final double space;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: space / 2),
        child: CustomPaint(size: const Size(double.infinity, 2), painter: _Dashes(color)),
      );
}

class _Dashes extends CustomPainter {
  const _Dashes(this.color);

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2;
    for (var x = 0.0; x < size.width; x += 9) {
      canvas.drawLine(Offset(x, 1), Offset((x + 5).clamp(0, size.width), 1), paint);
    }
  }

  @override
  bool shouldRepaint(_Dashes old) => old.color != color;
}

/// A price as in the shop: the number in the display face, the currency small.
class PriceText extends StatelessWidget {
  const PriceText(this.value, {super.key, this.size = 24, this.color = Shop.indigo, this.unit = 'сомонӣ'});

  final num value;
  final double size;
  final Color color;
  final String unit;

  @override
  Widget build(BuildContext context) => Text.rich(
        TextSpan(children: [
          TextSpan(text: grouped(value)),
          TextSpan(
            text: ' $unit',
            style: TextStyle(
              fontFamily: 'Golos',
              fontSize: (size * 0.5).clamp(12, 16).toDouble(),
              fontWeight: FontWeight.w500,
              letterSpacing: 0,
              color: color == Shop.indigo ? Shop.dim : color,
            ),
          ),
        ]),
        maxLines: 1,
        softWrap: false,
        style: Shop.number(size, color: color).copyWith(height: 1),
      );
}

// ---------- Nothing here, something wrong ----------

/// An empty list that says why it is empty and what to do next.
class EmptyView extends StatelessWidget {
  const EmptyView({super.key, required this.icon, required this.title, this.hint, this.action});

  final IconData icon;
  final String title;
  final String? hint;
  final PageAction? action;

  @override
  Widget build(BuildContext context) {
    final a = action;
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(28),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Container(
            width: 84,
            height: 84,
            decoration: const BoxDecoration(color: Shop.magentaBlush, shape: BoxShape.circle),
            child: Icon(icon, size: 38, color: Shop.magenta),
          ),
          const SizedBox(height: 18),
          Text(title, textAlign: TextAlign.center, style: Shop.title(20)),
          if (hint != null) ...[
            const SizedBox(height: 8),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Text(hint!, textAlign: TextAlign.center, style: const TextStyle(color: Shop.dim)),
            ),
          ],
          if (a != null) ...[
            const SizedBox(height: 20),
            FilledButton.icon(onPressed: a.onPressed, icon: Icon(a.icon), label: Text(a.label)),
          ],
        ]),
      ),
    );
  }
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => EmptyView(
        icon: Icons.cloud_off,
        title: 'Маълумот наомад',
        hint: message,
        action: PageAction('Боз кӯшиш кардан', Icons.refresh, onRetry),
      );
}

/// Grey bars where content is about to appear: the page keeps its shape.
class LoadingPlates extends StatelessWidget {
  const LoadingPlates({super.key, this.count = 4, this.height = 92});

  final int count;
  final double height;

  @override
  Widget build(BuildContext context) => ListView(
        physics: const NeverScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(gutter(context), 8, gutter(context), 0),
        children: [
          for (var i = 0; i < count; i++)
            Container(
              height: height,
              margin: const EdgeInsets.only(bottom: 10),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 1 - i * 0.18),
                borderRadius: BorderRadius.circular(Shop.panel),
                border: Border.all(color: Shop.line, width: 2),
              ),
            ),
        ],
      );
}

// ---------- Badges and chips ----------

/// Order status colours: magenta wants attention, emerald is done.
Color statusColor(OrderStatus s) => switch (s) {
      OrderStatus.new_ => Shop.magentaDeep,
      OrderStatus.confirmed => Shop.indigoLine,
      OrderStatus.delivering => Shop.saffronDeep,
      OrderStatus.delivered => Shop.emerald,
      OrderStatus.cancelled => Shop.dim,
    };

IconData statusIcon(OrderStatus s) => switch (s) {
      OrderStatus.new_ => Icons.notifications_active_outlined,
      OrderStatus.confirmed => Icons.inventory_2_outlined,
      OrderStatus.delivering => Icons.local_shipping_outlined,
      OrderStatus.delivered => Icons.check_circle_outline,
      OrderStatus.cancelled => Icons.cancel_outlined,
    };

class Tag extends StatelessWidget {
  const Tag(this.text, this.color, {super.key, this.icon, this.ground});

  final String text;
  final Color color;
  final IconData? icon;
  final Color? ground;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: ShapeDecoration(color: ground ?? color.withValues(alpha: 0.1), shape: Shop.pill),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 15, color: color), const SizedBox(width: 5)],
          Flexible(
            child: Text(
              text,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(color: color, fontSize: 13, height: 1.25, fontWeight: FontWeight.w600),
            ),
          ),
        ]),
      );
}

class StatusBadge extends StatelessWidget {
  const StatusBadge(this.status, {super.key});

  final OrderStatus status;

  @override
  Widget build(BuildContext context) => Tag(status.label, statusColor(status), icon: statusIcon(status));
}

/// A filter pill, like the shop's category bar: a coloured dot, the name, a count.
class ShopChip extends StatelessWidget {
  const ShopChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    this.color,
    this.count = 0,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final Color? color;
  final int count;

  @override
  Widget build(BuildContext context) => Semantics(
        selected: selected,
        button: true,
        child: Material(
          color: selected ? Shop.indigo : Colors.white,
          shape: StadiumBorder(side: BorderSide(color: selected ? Shop.indigo : Shop.line, width: 2)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            hoverColor: selected ? Colors.transparent : Shop.ground,
            child: Padding(
              padding: EdgeInsets.fromLTRB(color != null ? 12 : 16, 8, 16, 8),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                if (color != null) ...[
                  Container(width: 10, height: 10, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
                  const SizedBox(width: 8),
                ],
                Text(
                  label,
                  style: TextStyle(
                    color: selected ? Colors.white : Shop.ink,
                    fontSize: 14,
                    fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
                if (count > 0) ...[const SizedBox(width: 8), CountDot(count)],
              ]),
            ),
          ),
        ),
      );
}

/// The shop's count badge: magenta, white number.
class CountDot extends StatelessWidget {
  const CountDot(this.count, {super.key});

  final int count;

  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minWidth: 22),
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: const ShapeDecoration(color: Shop.magenta, shape: Shop.pill),
        child: Text(
          count > 99 ? '99+' : '$count',
          textAlign: TextAlign.center,
          style: const TextStyle(color: Colors.white, fontSize: 12, height: 1.4, fontWeight: FontWeight.w700),
        ),
      );
}

/// Chips in a row. On phones it scrolls sideways, on wide screens it wraps.
class ChipRow extends StatelessWidget {
  const ChipRow({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final padding = EdgeInsets.symmetric(horizontal: gutter(context), vertical: 6);
    if (!isNarrow(context)) {
      return Padding(padding: padding, child: Wrap(spacing: 8, runSpacing: 8, children: children));
    }
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: padding,
      child: Row(children: [
        for (final c in children) Padding(padding: const EdgeInsets.only(right: 8), child: c),
      ]),
    );
  }
}

/// "−  2  +", the shop's quiet stepper.
class QuantityStepper extends StatelessWidget {
  const QuantityStepper({super.key, required this.value, required this.onChanged, this.min = 1, required this.max});

  final int value;
  final int min;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Container(
        decoration: const ShapeDecoration(
          color: Colors.white,
          shape: StadiumBorder(side: BorderSide(color: Shop.line, width: 2)),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: value > min ? () => onChanged(value - 1) : null,
            icon: const Icon(Icons.remove, size: 20),
            tooltip: 'Кам кардан',
          ),
          ConstrainedBox(
            constraints: const BoxConstraints(minWidth: 28),
            child: Text('$value', textAlign: TextAlign.center, style: Shop.number(15)),
          ),
          IconButton(
            visualDensity: VisualDensity.compact,
            onPressed: value < max ? () => onChanged(value + 1) : null,
            icon: const Icon(Icons.add, size: 20),
            tooltip: 'Зиёд кардан',
          ),
        ]),
      );
}

// ---------- Paged list ----------

/// Tell a [PagedList] to load its current page again.
class Reloader extends ChangeNotifier {
  void reload() => notifyListeners();
}

/// A list that loads one page at a time from the server, with pull-to-refresh
/// and page buttons. Give it a new `key` when its filters change.
/// With [tileWidth] and [tileHeight] the items stand in a grid; on phones
/// always one under another.
class PagedList<T> extends StatefulWidget {
  const PagedList({
    super.key,
    required this.load,
    required this.itemBuilder,
    required this.empty,
    this.reloader,
    this.tileWidth,
    this.tileHeight,
  });

  final Future<PageResult<T>> Function(int page) load;
  final Widget Function(BuildContext context, T item) itemBuilder;
  final Widget empty;
  final Reloader? reloader;
  final double? tileWidth;
  final double? tileHeight;

  @override
  State<PagedList<T>> createState() => _PagedListState<T>();
}

class _PagedListState<T> extends State<PagedList<T>> {
  int _page = 1;
  PageResult<T>? _result;
  String? _error;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    widget.reloader?.addListener(_load);
    _load();
  }

  @override
  void dispose() {
    widget.reloader?.removeListener(_load);
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await widget.load(_page);
      if (!mounted) return;
      // An item was deleted from the last page: step back.
      if (result.items.isEmpty && _page > 1) {
        _page = result.totalPages < 1 ? 1 : result.totalPages;
        await _load();
        return;
      }
      setState(() => _result = result);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _go(int page) {
    _page = page;
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final result = _result;
    if (result == null) {
      if (_error != null) return ErrorView(message: _error!, onRetry: _load);
      return LoadingPlates(height: widget.tileHeight ?? 92);
    }
    final narrow = isNarrow(context);
    final side = gutter(context);
    final padding = EdgeInsets.fromLTRB(side, 8, side, narrow ? 96 : 32);
    final pager = result.totalPages > 1 ? _pager(result.totalPages) : null;
    // On phones the page buttons end the list: the floating button would cover them.
    final rows = result.items.length + (narrow && pager != null ? 1 : 0);
    Widget item(BuildContext context, int i) {
      if (i == result.items.length) return pager!;
      final child = widget.itemBuilder(context, result.items[i]);
      return narrow && widget.tileHeight != null ? SizedBox(height: widget.tileHeight, child: child) : child;
    }

    return Column(children: [
      SizedBox(height: 3, child: _loading ? const LinearProgressIndicator(minHeight: 3) : null),
      if (_error != null)
        Padding(padding: EdgeInsets.symmetric(horizontal: side, vertical: 6), child: FormError(_error!)),
      Expanded(
        child: result.items.isEmpty
            ? widget.empty
            : RefreshIndicator(
                onRefresh: _load,
                color: Shop.indigo,
                child: widget.tileWidth != null && !narrow
                    ? GridView.builder(
                        padding: padding,
                        gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                          maxCrossAxisExtent: widget.tileWidth!,
                          mainAxisExtent: widget.tileHeight,
                          crossAxisSpacing: 16,
                          mainAxisSpacing: 16,
                        ),
                        itemCount: rows,
                        itemBuilder: item,
                      )
                    : ListView.separated(
                        padding: padding,
                        itemCount: rows,
                        separatorBuilder: (_, _) => const SizedBox(height: 10),
                        itemBuilder: item,
                      ),
              ),
      ),
      if (!narrow) ?pager,
    ]);
  }

  Widget _pager(int pages) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          OutlinedButton.icon(
            onPressed: _page > 1 && !_loading ? () => _go(_page - 1) : null,
            icon: const Icon(Icons.chevron_left),
            label: const Text('Пеш'),
            style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40)),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text('$_page аз $pages', style: Shop.number(15)),
          ),
          OutlinedButton.icon(
            onPressed: _page < pages && !_loading ? () => _go(_page + 1) : null,
            iconAlignment: IconAlignment.end,
            icon: const Icon(Icons.chevron_right),
            label: const Text('Баъд'),
            style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40)),
          ),
        ]),
      );
}

// ---------- Forms ----------

class FormError extends StatelessWidget {
  const FormError(this.message, {super.key});

  final String message;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: Shop.magentaBlush, borderRadius: BorderRadius.circular(Shop.plate)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.error_outline, color: Shop.magentaDeep, size: 20),
          const SizedBox(width: 10),
          Expanded(child: Text(message, style: const TextStyle(color: Shop.magentaDeep, fontWeight: FontWeight.w600))),
        ]),
      );
}

/// A form in a panel (full screen on phones) with the shop's indigo head and
/// atlas selvedge. It unrolls from its top edge, as the shop's panels do.
/// [onSave] calls the server; its error is shown inside. On success the panel
/// closes with what [onSave] returned (the created or changed item), or `true`.
/// Open it with `showDialog<Object>` and check the result for null.
class EditDialog extends StatefulWidget {
  const EditDialog({
    super.key,
    required this.title,
    required this.children,
    required this.onSave,
    this.saveLabel = 'Нигоҳ доштан',
  });

  final String title;
  final List<Widget> children;
  final Future<Object?> Function() onSave;
  final String saveLabel;

  @override
  State<EditDialog> createState() => _EditDialogState();
}

class _EditDialogState extends State<EditDialog> {
  final _form = GlobalKey<FormState>();
  bool _saving = false;
  String? _error;

  Future<void> _save() async {
    if (!_form.currentState!.validate()) {
      setState(() => _error = 'Майдонҳои сурхро дуруст кунед.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final result = await widget.onSave();
      if (mounted) Navigator.pop<Object>(context, result ?? true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final narrow = isNarrow(context);
    final head = Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Container(
        color: Shop.indigo,
        padding: const EdgeInsets.fromLTRB(24, 12, 10, 12),
        child: Row(children: [
          Expanded(child: Text(widget.title, style: Shop.title(20, color: Colors.white))),
          IconButton(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.close, color: Shop.onIndigo),
            tooltip: 'Бастан',
          ),
        ]),
      ),
      const AtlasBand(height: 10),
    ]);
    final fields = SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(24, 22, 24, 6),
      child: Form(
        key: _form,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          for (final c in widget.children) Padding(padding: const EdgeInsets.only(bottom: 16), child: c),
        ]),
      ),
    );
    final foot = Container(
      decoration: const BoxDecoration(
        color: Shop.ground,
        border: Border(top: BorderSide(color: Shop.line, width: 2)),
      ),
      padding: const EdgeInsets.fromLTRB(24, 12, 24, 14),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        if (_error != null) ...[FormError(_error!), const SizedBox(height: 12)],
        Row(children: [
          OutlinedButton(onPressed: () => Navigator.pop(context), child: const Text('Бекор')),
          const SizedBox(width: 12),
          Expanded(
            child: FilledButton(
              onPressed: _saving ? null : _save,
              child: _saving
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2.4, color: Shop.indigo),
                    )
                  : Text(widget.saveLabel),
            ),
          ),
        ]),
      ]),
    );
    final body = Column(
      mainAxisSize: narrow ? MainAxisSize.max : MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [head, narrow ? Expanded(child: fields) : Flexible(child: fields), foot],
    );

    if (narrow) return Dialog.fullscreen(backgroundColor: Colors.white, child: SafeArea(child: body));
    return Dialog(
      clipBehavior: Clip.antiAlias,
      child: _Unroll(
        child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 560), child: body),
      ),
    );
  }
}

/// Opens from the top edge down (the shop's Unroll Rule); instant with reduced motion.
class _Unroll extends StatelessWidget {
  const _Unroll({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (calm(context)) return child;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.6, end: 1),
      duration: const Duration(milliseconds: 240),
      curve: const Cubic(0.16, 1, 0.3, 1),
      child: child,
      builder: (context, t, child) => ClipRect(
        // widthFactor 1: without it Align takes the whole screen width.
        child: Align(alignment: Alignment.topCenter, widthFactor: 1, heightFactor: t, child: child),
      ),
    );
  }
}

String? requiredRule(String? v) => (v == null || v.trim().isEmpty) ? 'Инро пур кунед' : null;

String? slugRule(String? v) {
  if (v == null || v.isEmpty) return 'Инро пур кунед';
  if (!RegExp(r'^[a-z0-9-]+$').hasMatch(v)) return 'Танҳо ҳарфҳои a-z, рақам ва -';
  return null;
}

final digitsOnly = [FilteringTextInputFormatter.digitsOnly];

String? intRule(String? v, {bool optional = false}) {
  if (v == null || v.isEmpty) return optional ? null : 'Инро пур кунед';
  return int.tryParse(v) == null ? 'Рақам нависед' : null;
}

int? intOrNull(String text) => text.trim().isEmpty ? null : int.tryParse(text.trim());

String? emptyToNull(String text) => text.trim().isEmpty ? null : text.trim();

const _latin = {
  'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': 'gh', 'д': 'd', 'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', //
  'и': 'i', 'ӣ': 'i', 'й': 'y', 'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o', 'п': 'p',
  'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ӯ': 'u', 'ф': 'f', 'х': 'kh', 'ҳ': 'h', 'ч': 'ch', 'ҷ': 'j',
  'ш': 'sh', 'ъ': '', 'э': 'e', 'ю': 'yu', 'я': 'ya', 'ц': 'ts', 'щ': 'sh', 'ы': 'i', 'ь': '',
};

/// "Шир 3,2% 1 л" -> "shir-3-2-1-l": a code for links and the stock list,
/// so nobody has to invent one.
String slugify(String text) => text
    .toLowerCase()
    .split('')
    .map((c) => _latin[c] ?? c)
    .join()
    .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
    .replaceAll(RegExp(r'^-+|-+$'), '');
