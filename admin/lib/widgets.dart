import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'models.dart';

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

/// "18.12.2026 14:05", in this device's time zone.
String dateTime(DateTime? date) {
  if (date == null) return '—';
  final d = date.toLocal();
  return '${two(d.day)}.${two(d.month)}.${d.year} ${two(d.hour)}:${two(d.minute)}';
}

const narrowWidth = 700.0;
bool isNarrow(BuildContext context) => MediaQuery.sizeOf(context).width < narrowWidth;

// ---------- Messages ----------

void showMessage(BuildContext context, String text, {bool error = false}) {
  final scheme = Theme.of(context).colorScheme;
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: Text(text),
      backgroundColor: error ? scheme.error : null,
      behavior: SnackBarBehavior.floating,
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

Future<bool> confirm(BuildContext context, String question, {String yes = 'Ҳа', bool danger = false}) async {
  final scheme = Theme.of(context).colorScheme;
  final ok = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      content: Text(question),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Не')),
        FilledButton(
          style: danger ? FilledButton.styleFrom(backgroundColor: scheme.error) : null,
          onPressed: () => Navigator.pop(context, true),
          child: Text(yes),
        ),
      ],
    ),
  );
  return ok ?? false;
}

// ---------- Layout ----------

/// Keeps page content readable on wide screens.
class PageBody extends StatelessWidget {
  const PageBody({super.key, required this.child, this.maxWidth = 1100});

  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(constraints: BoxConstraints(maxWidth: maxWidth), child: child),
      );
}

class SectionCard extends StatelessWidget {
  const SectionCard({super.key, required this.title, required this.child, this.trailing});

  final String title;
  final Widget child;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(children: [
                Expanded(child: Text(title, style: Theme.of(context).textTheme.titleMedium)),
                ?trailing,
              ]),
              const SizedBox(height: 12),
              child,
            ],
          ),
        ),
      );
}

class ErrorView extends StatelessWidget {
  const ErrorView({super.key, required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.cloud_off, size: 48, color: Theme.of(context).colorScheme.error),
            const SizedBox(height: 12),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 12),
            OutlinedButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Боз кӯшиш')),
          ]),
        ),
      );
}

// ---------- Badges ----------

Color statusColor(OrderStatus s) => switch (s) {
      OrderStatus.new_ => Colors.blue,
      OrderStatus.confirmed => Colors.indigo,
      OrderStatus.delivering => Colors.orange,
      OrderStatus.delivered => Colors.green,
      OrderStatus.cancelled => Colors.grey,
    };

class Tag extends StatelessWidget {
  const Tag(this.text, this.color, {super.key});

  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(20),
        ),
        child: Text(text, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w600)),
      );
}

class StatusBadge extends StatelessWidget {
  const StatusBadge(this.status, {super.key});

  final OrderStatus status;

  @override
  Widget build(BuildContext context) => Tag(status.label, statusColor(status));
}

// ---------- Paged list ----------

/// Tell a [PagedList] to load its current page again.
class Reloader extends ChangeNotifier {
  void reload() => notifyListeners();
}

/// A list that loads one page at a time from the server, with pull-to-refresh
/// and page buttons. Give it a new `key` when its filters change.
class PagedList<T> extends StatefulWidget {
  const PagedList({
    super.key,
    required this.load,
    required this.itemBuilder,
    this.reloader,
    this.emptyText = 'Ҳоло ҳеҷ чиз нест',
  });

  final Future<PageResult<T>> Function(int page) load;
  final Widget Function(BuildContext context, T item) itemBuilder;
  final Reloader? reloader;
  final String emptyText;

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
    return Column(children: [
      if (_loading) const LinearProgressIndicator(minHeight: 2) else const SizedBox(height: 2),
      if (_error != null)
        MaterialBanner(
          content: Text(_error!),
          actions: [TextButton(onPressed: _load, child: const Text('Боз кӯшиш'))],
        ),
      Expanded(
        child: RefreshIndicator(
          onRefresh: _load,
          child: result.items.isEmpty
              ? ListView(children: [
                  const SizedBox(height: 80),
                  Center(child: Text(widget.emptyText, style: TextStyle(color: Theme.of(context).hintColor))),
                ])
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 88),
                  itemCount: result.items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 6),
                  itemBuilder: (context, i) => widget.itemBuilder(context, result.items[i]),
                ),
        ),
      ),
      if (result.totalPages > 1)
        Material(
          elevation: 2,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              IconButton(
                onPressed: _page > 1 && !_loading ? () => _go(_page - 1) : null,
                icon: const Icon(Icons.chevron_left),
                tooltip: 'Пеш',
              ),
              Text('Саҳифаи $_page аз ${result.totalPages} · ҳамагӣ ${result.total}'),
              IconButton(
                onPressed: _page < result.totalPages && !_loading ? () => _go(_page + 1) : null,
                icon: const Icon(Icons.chevron_right),
                tooltip: 'Баъд',
              ),
            ]),
          ),
        ),
    ]);
  }
}

// ---------- Forms ----------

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
    if (!_form.currentState!.validate()) return;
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
    final scheme = Theme.of(context).colorScheme;
    final form = Form(
      key: _form,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final c in widget.children) Padding(padding: const EdgeInsets.only(bottom: 12), child: c),
          if (_error != null)
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: scheme.errorContainer, borderRadius: BorderRadius.circular(8)),
              child: Text(_error!, style: TextStyle(color: scheme.onErrorContainer)),
            ),
        ],
      ),
    );
    final saveButton = FilledButton(
      onPressed: _saving ? null : _save,
      child: _saving
          ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
          : Text(widget.saveLabel),
    );

    if (isNarrow(context)) {
      return Dialog.fullscreen(
        child: Scaffold(
          appBar: AppBar(
            title: Text(widget.title),
            actions: [Padding(padding: const EdgeInsets.only(right: 12), child: saveButton)],
          ),
          body: SingleChildScrollView(padding: const EdgeInsets.all(16), child: form),
        ),
      );
    }
    return AlertDialog(
      title: Text(widget.title),
      content: SizedBox(width: 480, child: SingleChildScrollView(child: form)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Бекор')),
        saveButton,
      ],
    );
  }
}

String? requiredRule(String? v) => (v == null || v.trim().isEmpty) ? 'Пур кунед' : null;

String? slugRule(String? v) {
  if (v == null || v.isEmpty) return 'Пур кунед';
  if (!RegExp(r'^[a-z0-9-]+$').hasMatch(v)) return 'Танҳо a-z, 0-9 ва -';
  return null;
}

final digitsOnly = [FilteringTextInputFormatter.digitsOnly];

String? intRule(String? v, {bool optional = false}) {
  if (v == null || v.isEmpty) return optional ? null : 'Пур кунед';
  return int.tryParse(v) == null ? 'Рақам нависед' : null;
}

int? intOrNull(String text) => text.trim().isEmpty ? null : int.tryParse(text.trim());

String? emptyToNull(String text) => text.trim().isEmpty ? null : text.trim();
