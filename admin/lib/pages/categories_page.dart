import 'package:flutter/material.dart';

import '../departments.dart';
import '../models.dart';
import '../nav.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';

/// The departments of the shop, in the order customers see them.
class CategoriesPage extends StatefulWidget {
  const CategoriesPage({super.key});

  @override
  State<CategoriesPage> createState() => _CategoriesPageState();
}

class _CategoriesPageState extends State<CategoriesPage> {
  final _reloader = Reloader();
  Departments _departments = Departments(const []);

  @override
  void dispose() {
    _reloader.dispose();
    super.dispose();
  }

  Future<void> _edit([CategoryWithCountDto? c]) async {
    final saved = await showDialog<Object>(
      context: context,
      builder: (_) => CategoryDialog(category: c, nextOrder: (_departments.all.lastOrNull?.sortOrder ?? 0) + 1),
    );
    if (saved == null || !mounted) return;
    if (saved is Category) showMessage(context, 'Нигоҳ дошта шуд: ${saved.title}');
    _reloader.reload();
  }

  @override
  Widget build(BuildContext context) {
    final add = PageAction('Категорияи нав', Icons.add, () => _edit());
    return PageFrame(
      title: 'Категорияҳо',
      hint: 'Бахшҳои мағоза. Рақам тартиби онҳоро нишон медиҳад, ранг дар мағоза ҳам ҳамин аст.',
      action: add,
      child: PagedList<CategoryWithCountDto>(
        reloader: _reloader,
        tileWidth: 360,
        tileHeight: 156,
        empty: EmptyView(
          icon: Icons.grid_view_outlined,
          title: 'Ҳоло категория нест',
          hint: 'Аввал категория созед, баъд ба он мол илова кунед.',
          action: add,
        ),
        load: (page) async {
          final r = await context.api.categories.findAll(page: page, limit: 100);
          _departments = Departments(r.data);
          return PageResult(_departments.all, r.meta);
        },
        itemBuilder: (context, c) {
          final color = _departments.color(c.id);
          return Ticket(
            onTap: () => _edit(c),
            padding: EdgeInsets.zero,
            child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              Container(
                width: 76,
                color: color,
                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                  Icon(departmentIcon(c.slug), color: Colors.white, size: 34),
                  const SizedBox(height: 6),
                  Text('${c.sortOrder}', style: Shop.heading(20, color: Colors.white)),
                ]),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 14, 12, 6),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(c.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: Shop.heading(19)),
                    const SizedBox(height: 2),
                    Text(
                      '${c.nameRu} · ${c.nameEn}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 14, height: 1.25, color: Shop.dim),
                    ),
                    const Spacer(),
                    Row(children: [
                      Expanded(
                        child: Text('${c.productCount} мол', style: const TextStyle(fontWeight: FontWeight.w700)),
                      ),
                      TextButton(
                        onPressed: () => context.nav.go(AppSection.products, category: c.id),
                        child: const Text('Молҳоро дидан'),
                      ),
                    ]),
                  ]),
                ),
              ),
            ]),
          );
        },
      ),
    );
  }
}

class CategoryDialog extends StatefulWidget {
  const CategoryDialog({super.key, this.category, this.nextOrder = 1});

  final CategoryWithCountDto? category;

  /// The place of a new category: after all the others.
  final int nextOrder;

  @override
  State<CategoryDialog> createState() => _CategoryDialogState();
}

class _CategoryDialogState extends State<CategoryDialog> {
  late final c = widget.category;
  late final _slug = TextEditingController(text: c?.slug);
  late final _tg = TextEditingController(text: c?.nameTg);
  late final _ru = TextEditingController(text: c?.nameRu);
  late final _en = TextEditingController(text: c?.nameEn);
  late final _order = TextEditingController(text: '${c?.sortOrder ?? widget.nextOrder}');

  /// The code follows the English name until someone types their own.
  late bool _autoCode = c == null;

  @override
  void dispose() {
    for (final f in [_slug, _tg, _ru, _en, _order]) {
      f.dispose();
    }
    super.dispose();
  }

  Future<Category> _save() {
    final slug = _slug.text.trim();
    final tg = _tg.text.trim();
    final ru = _ru.text.trim();
    final en = _en.text.trim();
    final order = int.parse(_order.text);
    if (c == null) {
      return context.api.categories
          .create(CreateCategoryDto(slug: slug, nameTg: tg, nameRu: ru, nameEn: en, sortOrder: order));
    }
    return context.api.categories.update(
      c!.id,
      UpdateCategoryDto(slug: slug, nameTg: tg, nameRu: ru, nameEn: en, sortOrder: order),
    );
  }

  Future<void> _delete() async {
    if (c!.productCount > 0) {
      return explain(context, 'Ҳоло нест кардан мумкин нест',
          'Дар ин категория ${c!.productCount} мол ҳаст. Аввал онҳоро ба категорияи дигар гузаронед.');
    }
    if (!await confirm(context, '«${c!.title}»-ро нест мекунед?', yes: 'Нест кардан', danger: true)) return;
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.categories.remove(c!.id), success: 'Категория нест шуд');
    if (ok && mounted) Navigator.pop<Object>(context, true);
  }

  @override
  Widget build(BuildContext context) {
    Widget name(TextEditingController field, String label, String hint, {ValueChanged<String>? onChanged}) =>
        TextFormField(
          controller: field,
          decoration: InputDecoration(labelText: label, hintText: hint, counterText: ''),
          validator: requiredRule,
          maxLength: 120,
          onChanged: onChanged,
        );
    return EditDialog(
      title: c == null ? 'Категорияи нав' : 'Таҳрири категория',
      onSave: _save,
      children: [
        const Text('Мағоза бо се забон кор мекунад, барои ҳамин се ном лозим аст.', style: TextStyle(color: Shop.dim)),
        name(_tg, 'Ном бо тоҷикӣ', 'Масалан: Нӯшокиҳо'),
        name(_ru, 'Ном бо русӣ', 'Масалан: Напитки'),
        name(_en, 'Ном бо англисӣ', 'Масалан: Drinks', onChanged: (v) {
          if (!_autoCode) return;
          final code = slugify(v);
          _slug.text = code.length > 60 ? code.substring(0, 60) : code;
        }),
        TextFormField(
          controller: _order,
          decoration: const InputDecoration(labelText: 'Ҷой дар рӯйхат', helperText: '1 аввал меистад'),
          keyboardType: TextInputType.number,
          inputFormatters: digitsOnly,
          validator: intRule,
        ),
        TextFormField(
          controller: _slug,
          decoration: InputDecoration(
            labelText: 'Коди категория',
            helperText: _autoCode ? 'Худаш навишта мешавад' : 'Танҳо ҳарфҳои a-z, рақам ва -',
            counterText: '',
          ),
          validator: slugRule,
          maxLength: 60,
          onChanged: (_) => _autoCode = false,
        ),
        if (c != null)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: _delete,
              icon: const Icon(Icons.delete_outline),
              label: const Text('Ин категорияро нест кардан'),
            ),
          ),
      ],
    );
  }
}
