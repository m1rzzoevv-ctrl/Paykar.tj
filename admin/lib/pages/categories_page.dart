import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';

class CategoriesPage extends StatefulWidget {
  const CategoriesPage({super.key});

  @override
  State<CategoriesPage> createState() => _CategoriesPageState();
}

class _CategoriesPageState extends State<CategoriesPage> {
  final _reloader = Reloader();

  @override
  void dispose() {
    _reloader.dispose();
    super.dispose();
  }

  Future<void> _edit([Category? c]) async {
    final saved = await showDialog<bool>(context: context, builder: (_) => CategoryDialog(category: c));
    if (saved == true) _reloader.reload();
  }

  Future<void> _delete(Category c) async {
    if ((c.productCount ?? 0) > 0) {
      showMessage(context, 'Дар категория ${c.productCount} маҳсулот ҳаст. Аввал онҳоро гузаронед.', error: true);
      return;
    }
    if (!await confirm(context, '«${c.nameRu}»-ро нест кунем?', yes: 'Нест кардан', danger: true)) return;
    if (!mounted) return;
    if (await runAction(context, () => context.api.delete('/categories/${c.id}'), success: 'Нест шуд')) {
      _reloader.reload();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _edit(),
        icon: const Icon(Icons.add),
        label: const Text('Категория'),
      ),
      body: PageBody(
        child: PagedList<Category>(
          reloader: _reloader,
          emptyText: 'Категория нест',
          load: (page) async => PageResult.fromJson(
            await context.api.get('/categories', {'page': page, 'limit': 50}),
            Category.fromJson,
          ),
          itemBuilder: (context, c) => Card(
            child: ListTile(
              onTap: () => _edit(c),
              leading: CircleAvatar(child: Text('${c.sortOrder}')),
              isThreeLine: true,
              title: Text(c.nameRu),
              subtitle: Text('${c.nameUz} · ${c.nameEn}\n${c.slug} · ${c.productCount ?? 0} маҳсулот'),
              trailing: PopupMenuButton<String>(
                onSelected: (v) => v == 'edit' ? _edit(c) : _delete(c),
                itemBuilder: (_) => const [
                  PopupMenuItem(value: 'edit', child: Text('Таҳрир')),
                  PopupMenuItem(value: 'delete', child: Text('Нест кардан')),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class CategoryDialog extends StatefulWidget {
  const CategoryDialog({super.key, this.category});

  final Category? category;

  @override
  State<CategoryDialog> createState() => _CategoryDialogState();
}

class _CategoryDialogState extends State<CategoryDialog> {
  late final c = widget.category;
  late final _slug = TextEditingController(text: c?.slug);
  late final _ru = TextEditingController(text: c?.nameRu);
  late final _uz = TextEditingController(text: c?.nameUz);
  late final _en = TextEditingController(text: c?.nameEn);
  late final _order = TextEditingController(text: (c?.sortOrder ?? 0).toString());

  Future<void> _save() async {
    final body = {
      'slug': _slug.text.trim(),
      'nameRu': _ru.text.trim(),
      'nameUz': _uz.text.trim(),
      'nameEn': _en.text.trim(),
      'sortOrder': int.parse(_order.text),
    };
    if (c == null) {
      await context.api.post('/categories', body);
    } else {
      await context.api.patch('/categories/${c!.id}', body);
    }
  }

  @override
  Widget build(BuildContext context) {
    return EditDialog(
      title: c == null ? 'Категорияи нав' : 'Таҳрири категория',
      onSave: _save,
      children: [
        TextFormField(
          controller: _ru,
          decoration: const InputDecoration(labelText: 'Ном (русӣ) *'),
          validator: requiredRule,
          maxLength: 120,
        ),
        TextFormField(
          controller: _uz,
          decoration: const InputDecoration(labelText: 'Ном (ӯзбекӣ) *'),
          validator: requiredRule,
          maxLength: 120,
        ),
        TextFormField(
          controller: _en,
          decoration: const InputDecoration(labelText: 'Ном (англисӣ) *'),
          validator: requiredRule,
          maxLength: 120,
        ),
        TextFormField(
          controller: _slug,
          decoration: const InputDecoration(
            labelText: 'Slug (код барои линк) *',
            helperText: 'Танҳо a-z, 0-9 ва -, масалан dairy',
          ),
          validator: slugRule,
          maxLength: 60,
        ),
        TextFormField(
          controller: _order,
          decoration: const InputDecoration(labelText: 'Тартиб', helperText: 'Рақами хурд пештар меояд'),
          keyboardType: TextInputType.number,
          inputFormatters: digitsOnly,
          validator: intRule,
        ),
      ],
    );
  }
}
