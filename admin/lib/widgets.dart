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

const narrowWidth = 760.0;
bool isNarrow(BuildContext context) => MediaQuery.sizeOf(context).width < narrowWidth;

// ---------- Messages ----------

void showMessage(BuildContext context, String text, {bool error = false}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      width: isNarrow(context) ? null : 460,
      content: Row(children: [
        Icon(error ? Icons.error_outline : Icons.check_circle_outline, color: error ? Shop.band : Colors.white),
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
      icon: Icon(danger ? Icons.warning_amber_rounded : Icons.help_outline, size: 36, color: Shop.red),
      title: Text(question, textAlign: TextAlign.center, style: Shop.heading(20)),
      content: details == null
          ? null
          : ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 380),
              child: Text(details, textAlign: TextAlign.center),
            ),
      actionsAlignment: MainAxisAlignment.center,
      actions: [
        OutlinedButton(onPressed: () => Navigator.pop(context, false), child: const Text('Не, баргаштан')),
        FilledButton(onPressed: () => Navigator.pop(context, true), child: Text(yes)),
      ],
    ),
  );
  return ok ?? false;
}

/// Explains why something cannot be done.
Future<void> explain(BuildContext context, String title, String details) => showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        icon: const Icon(Icons.info_outline, size: 36, color: Shop.red),
        title: Text(title, textAlign: TextAlign.center, style: Shop.heading(20)),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: Text(details, textAlign: TextAlign.center),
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
double gutter(BuildContext context) => isNarrow(context) ? 16 : 28;

/// Every page starts the same way: its name, one line that says what it is
/// for, and one main button. On phones the name is in the top bar and the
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
            padding: narrow ? const EdgeInsets.fromLTRB(16, 12, 16, 6) : const EdgeInsets.fromLTRB(28, 26, 28, 14),
            child: narrow
                ? Text(hint, style: Theme.of(context).textTheme.bodySmall)
                : Row(children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(title, style: Shop.heading(32)),
                        const SizedBox(height: 4),
                        Text(hint, style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Shop.dim)),
                      ]),
                    ),
                    if (a != null) ...[
                      const SizedBox(width: 16),
                      FilledButton.icon(
                        onPressed: a.onPressed,
                        icon: Icon(a.icon),
                        label: Text(a.label),
                        style: FilledButton.styleFrom(minimumSize: const Size(0, 52), shape: Shop.leaf(15, 25)),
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

/// A paper card with a heading and, if it helps, one line of explanation.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, required this.title, required this.child, this.hint, this.trailing});

  final String title;
  final String? hint;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Material(
        color: Shop.paper,
        elevation: 1.5,
        shadowColor: Shop.shadow,
        borderRadius: BorderRadius.circular(10),
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Row(children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: Shop.heading(19)),
                  if (hint != null) ...[
                    const SizedBox(height: 3),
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

/// A price ticket from the shop's shelf: cut corners, soft shadow.
class Ticket extends StatelessWidget {
  const Ticket({
    super.key,
    required this.child,
    this.onTap,
    this.color = Shop.paper,
    this.padding = const EdgeInsets.all(14),
  });

  final Widget child;
  final VoidCallback? onTap;
  final Color color;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) {
    const shape = TicketShape(8);
    return Material(
      color: color,
      shape: shape,
      elevation: 2,
      shadowColor: Shop.shadow,
      clipBehavior: Clip.antiAlias,
      child: InkWell(onTap: onTap, customBorder: shape, child: Padding(padding: padding, child: child)),
    );
  }
}

class DashedLine extends StatelessWidget {
  const DashedLine({super.key, this.color = const Color(0xFFCDBFA9), this.space = 12});

  final Color color;
  final double space;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.symmetric(vertical: space / 2),
        child: CustomPaint(size: const Size(double.infinity, 1.5), painter: _Dashes(color)),
      );
}

class _Dashes extends CustomPainter {
  const _Dashes(this.color);

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1.5;
    for (var x = 0.0; x < size.width; x += 8) {
      canvas.drawLine(Offset(x, 0), Offset((x + 4.5).clamp(0, size.width), 0), paint);
    }
  }

  @override
  bool shouldRepaint(_Dashes old) => old.color != color;
}

/// A price as on the shelf: big slanted number, small currency.
class PriceText extends StatelessWidget {
  const PriceText(this.value, {super.key, this.size = 26, this.color = Shop.ink, this.unit = 'сомонӣ'});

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
              fontSize: (size * 0.5).clamp(13, 18).toDouble(),
              fontWeight: FontWeight.w500,
              fontStyle: FontStyle.normal,
            ),
          ),
        ]),
        maxLines: 1,
        softWrap: false,
        style: Shop.heading(size, color: color).copyWith(height: 1, fontWeight: FontWeight.w700),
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
            decoration: BoxDecoration(color: Shop.redSoft, borderRadius: Shop.leafRadius(26, 42)),
            child: Icon(icon, size: 40, color: Shop.red),
          ),
          const SizedBox(height: 16),
          Text(title, textAlign: TextAlign.center, style: Shop.heading(21)),
          if (hint != null) ...[
            const SizedBox(height: 6),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Text(hint!, textAlign: TextAlign.center, style: const TextStyle(color: Shop.dim)),
            ),
          ],
          if (a != null) ...[
            const SizedBox(height: 18),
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

// ---------- Badges and chips ----------

Color statusColor(OrderStatus s) => switch (s) {
      OrderStatus.new_ => Shop.red,
      OrderStatus.confirmed => Shop.blue,
      OrderStatus.delivering => Shop.amber,
      OrderStatus.delivered => Shop.green,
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
  const Tag(this.text, this.color, {super.key, this.icon});

  final String text;
  final Color color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: Shop.leafRadius(7, 12)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 15, color: color), const SizedBox(width: 5)],
          Flexible(
            child: Text(
              text,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(color: color, fontSize: 13, height: 1.25, fontWeight: FontWeight.w700),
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

/// A filter button, like the shop's department chips: colour bar, name, count.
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
          color: selected ? Shop.rail : Colors.white,
          shape: Shop.leaf(10, 17,
              side: selected ? BorderSide.none : const BorderSide(color: Color(0xFFB9AB98), width: 1.4)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                if (color != null) ...[
                  Container(
                    width: 8,
                    height: 18,
                    decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3)),
                  ),
                  const SizedBox(width: 8),
                ],
                Text(
                  label,
                  style: TextStyle(
                    color: selected ? Colors.white : Shop.ink,
                    fontSize: 15,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
                if (count > 0) ...[const SizedBox(width: 8), CountDot(count)],
              ]),
            ),
          ),
        ),
      );
}

/// The yellow number from the shop's basket button.
class CountDot extends StatelessWidget {
  const CountDot(this.count, {super.key});

  final int count;

  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minWidth: 22),
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(color: Shop.yellow, borderRadius: BorderRadius.circular(11)),
        child: Text(
          count > 99 ? '99+' : '$count',
          textAlign: TextAlign.center,
          style: const TextStyle(color: Shop.ink, fontSize: 13, height: 1.3, fontWeight: FontWeight.w700),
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

/// "−  2  +", as in the shop's basket.
class QuantityStepper extends StatelessWidget {
  const QuantityStepper({super.key, required this.value, required this.onChanged, this.min = 1, required this.max});

  final int value;
  final int min;
  final int max;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border.all(color: Shop.edge, width: 1.5),
          borderRadius: BorderRadius.circular(10),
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
            child: Text(
              '$value',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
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
      return const Center(child: CircularProgressIndicator());
    }
    final narrow = isNarrow(context);
    final side = gutter(context);
    final padding = EdgeInsets.fromLTRB(side, 8, side, narrow ? 96 : 28);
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
                child: widget.tileWidth != null && !narrow
                    ? GridView.builder(
                        padding: padding,
                        gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
                          maxCrossAxisExtent: widget.tileWidth!,
                          mainAxisExtent: widget.tileHeight,
                          crossAxisSpacing: 14,
                          mainAxisSpacing: 14,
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
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          TextButton.icon(
            onPressed: _page > 1 && !_loading ? () => _go(_page - 1) : null,
            icon: const Icon(Icons.chevron_left),
            label: const Text('Пеш'),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Text('$_page аз $pages', style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
          TextButton.icon(
            onPressed: _page < pages && !_loading ? () => _go(_page + 1) : null,
            iconAlignment: IconAlignment.end,
            icon: const Icon(Icons.chevron_right),
            label: const Text('Баъд'),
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
        decoration: BoxDecoration(color: Shop.redSoft, borderRadius: BorderRadius.circular(10)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.error_outline, color: Shop.redDark, size: 20),
          const SizedBox(width: 10),
          Expanded(child: Text(message, style: const TextStyle(color: Shop.redDark, fontWeight: FontWeight.w600))),
        ]),
      );
}

/// A form in a dialog (full screen on phones). [onSave] calls the server;
/// its error is shown inside the dialog. On success the dialog closes with
/// what [onSave] returned (the created or changed item), or `true`.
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
    final head = Container(
      color: Shop.red,
      padding: const EdgeInsets.fromLTRB(22, 10, 8, 10),
      child: Row(children: [
        Expanded(child: Text(widget.title, style: Shop.heading(23, color: Colors.white))),
        IconButton(
          onPressed: () => Navigator.pop(context),
          icon: const Icon(Icons.close, color: Colors.white),
          tooltip: 'Бастан',
        ),
      ]),
    );
    final fields = SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(22, 22, 22, 6),
      child: Form(
        key: _form,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          for (final c in widget.children) Padding(padding: const EdgeInsets.only(bottom: 16), child: c),
        ]),
      ),
    );
    final foot = Container(
      color: Shop.cream,
      padding: const EdgeInsets.fromLTRB(22, 12, 22, 14),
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
                      child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white),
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

    if (narrow) return Dialog.fullscreen(backgroundColor: Shop.paper, child: SafeArea(child: body));
    return Dialog(
      clipBehavior: Clip.antiAlias,
      child: Padding(
        padding: const EdgeInsets.all(3),
        child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 560), child: body),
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
