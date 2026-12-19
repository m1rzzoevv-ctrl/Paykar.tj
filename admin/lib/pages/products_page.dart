import 'dart:async';

import 'package:flutter/material.dart';

import '../models.dart';
import '../session.dart';
import '../widgets.dart';

class ProductsPage extends StatefulWidget {
  const ProductsPage({super.key});

  @override
  State<ProductsPage> createState() => _ProductsPageState();
}

class _ProductsPageState extends State<ProductsPage> {
  final _reloader = Reloader();
  final _searchField = TextEditingController();
  Timer? _debounce;
  String _search = '';
  int? _categoryId;
  List<CategoryWithCountDto> _categories = const [];

  @override
  void initState() {
    super.initState();
    _loadCategories();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _reloader.dispose();
    _searchField.dispose();
    super.dispose();
  }

  Future<void> _loadCategories() async {
    try {
      final r = await context.api.categories.findAll(limit: 100);
      if (mounted) setState(() => _categories = r.data);
    } on ApiException {
      // The filter just stays empty; the list itself shows any server error.
    }
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => setState(() => _search = text.trim()));
  }

  Future<void> _edit([Product? p]) async {
    if (_categories.isEmpty) await _loadCategories();
    if (!mounted) return;
    if (_categories.isEmpty) {
      showMessage(context, 'Аввал категория илова кунед', error: true);
      return;
    }
    final saved = await showDialog<Object>(
      context: context,
      builder: (_) => ProductDialog(product: p, categories: _categories),
    );
    if (saved != null) _reloader.reload();
  }

  Future<void> _stock(Product p) async {
    final saved = await showDialog<Object>(context: context, builder: (_) => StockDialog(product: p));
    if (saved != null) _reloader.reload();
  }

  Future<void> _delete(Product p) async {
    if (!await confirm(context, '«${p.name}»-ро нест кунем?', yes: 'Нест кардан', danger: true)) return;
    if (!mounted) return;
    if (await runAction(context, () => context.api.products.remove(p.id), success: 'Нест шуд')) {
      _reloader.reload();
    }
  }

  @override
  Widget build(BuildContext context) {
    final me = context.me;
    final narrow = isNarrow(context);
    final search = TextField(
      controller: _searchField,
      decoration: const InputDecoration(
        hintText: 'Ҷустуҷӯ: ном ё бренд',
        prefixIcon: Icon(Icons.search),
        isDense: true,
      ),
      onChanged: _onSearch,
    );
    final category = DropdownButtonFormField<int?>(
      initialValue: _categoryId,
      isExpanded: true,
      decoration: const InputDecoration(isDense: true, labelText: 'Категория'),
      items: [
        const DropdownMenuItem(value: null, child: Text('Ҳама')),
        for (final c in _categories) DropdownMenuItem(value: c.id, child: Text(c.title, overflow: TextOverflow.ellipsis)),
      ],
      onChanged: (v) => setState(() => _categoryId = v),
    );

    return Scaffold(
      floatingActionButton: me.canEditCatalog
          ? FloatingActionButton.extended(
              onPressed: () => _edit(),
              icon: const Icon(Icons.add),
              label: const Text('Маҳсулот'),
            )
          : null,
      body: PageBody(
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
            child: narrow
                ? Column(children: [search, const SizedBox(height: 8), category])
                : Row(children: [
                    Expanded(flex: 3, child: search),
                    const SizedBox(width: 12),
                    Expanded(flex: 2, child: category),
                  ]),
          ),
          Expanded(
            child: PagedList<Product>(
              key: ValueKey((_search, _categoryId)),
              reloader: _reloader,
              emptyText: 'Маҳсулот ёфт нашуд',
              load: (page) async {
                final r = await context.api.products.findAll(
                  page: page,
                  limit: 20,
                  includeInactive: true,
                  sort: ProductSort.name,
                  search: _search,
                  categoryId: _categoryId,
                );
                return PageResult(r.data, r.meta);
              },
              itemBuilder: (context, p) => _ProductTile(
                product: p,
                onTap: () => me.canEditCatalog ? _edit(p) : _stock(p),
                onStock: () => _stock(p),
                onEdit: me.canEditCatalog ? () => _edit(p) : null,
                onDelete: me.canEditCatalog ? () => _delete(p) : null,
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

class _ProductTile extends StatelessWidget {
  const _ProductTile({required this.product, required this.onTap, required this.onStock, this.onEdit, this.onDelete});

  final Product product;
  final VoidCallback onTap;
  final VoidCallback onStock;
  final VoidCallback? onEdit;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final p = product;
    final theme = Theme.of(context);
    final stockColor = p.stock == 0 ? Colors.red : (p.stock <= 10 ? Colors.orange : Colors.green);
    final details = [p.brand, p.size, p.category?.title, p.sku].whereType<String>().where((s) => s.isNotEmpty);
    return Card(
      child: ListTile(
        onTap: onTap,
        isThreeLine: true,
        leading: ProductImage(p.imageUrl),
        title: Row(children: [
          Flexible(child: Text(p.name, overflow: TextOverflow.ellipsis)),
          if (!p.isActive) ...[const SizedBox(width: 8), const Tag('пинҳон', Colors.grey)],
        ]),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(details.join(' · '), maxLines: 1, overflow: TextOverflow.ellipsis),
            const SizedBox(height: 4),
            Wrap(spacing: 8, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
              Text(
                '${money(p.price)} / ${p.unit.label}',
                style: TextStyle(fontWeight: FontWeight.w600, color: theme.colorScheme.onSurface),
              ),
              if (p.onSale) Text(money(p.oldPrice!), style: const TextStyle(decoration: TextDecoration.lineThrough)),
              Tag('захира: ${p.stock}', stockColor),
            ]),
          ],
        ),
        trailing: PopupMenuButton<VoidCallback>(
          onSelected: (action) => action(),
          itemBuilder: (_) => [
            PopupMenuItem(value: onStock, child: const Text('Тағйири захира')),
            if (onEdit != null) PopupMenuItem(value: onEdit!, child: const Text('Таҳрир')),
            if (onDelete != null) PopupMenuItem(value: onDelete!, child: const Text('Нест кардан')),
          ],
        ),
      ),
    );
  }
}

class ProductImage extends StatelessWidget {
  const ProductImage(this.url, {super.key, this.size = 48});

  final String? url;
  final double size;

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      width: size,
      height: size,
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      child: Icon(Icons.image_outlined, color: Theme.of(context).hintColor),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(8),
      child: url == null || url!.isEmpty
          ? placeholder
          : Image.network(
              url!,
              width: size,
              height: size,
              fit: BoxFit.cover,
              // In the browser, show pictures from sites that do not allow CORS too.
              webHtmlElementStrategy: WebHtmlElementStrategy.fallback,
              errorBuilder: (_, _, _) => placeholder,
            ),
    );
  }
}

class ProductDialog extends StatefulWidget {
  const ProductDialog({super.key, this.product, required this.categories});

  final Product? product;
  final List<CategoryWithCountDto> categories;

  @override
  State<ProductDialog> createState() => _ProductDialogState();
}

class _ProductDialogState extends State<ProductDialog> {
  late final p = widget.product;
  late final _sku = TextEditingController(text: p?.sku);
  late final _name = TextEditingController(text: p?.name);
  late final _brand = TextEditingController(text: p?.brand);
  late final _size = TextEditingController(text: p?.size);
  late final _price = TextEditingController(text: p?.price.toString());
  late final _oldPrice = TextEditingController(text: p?.oldPrice?.toString());
  late final _image = TextEditingController(text: p?.imageUrl);
  late final _stock = TextEditingController(text: (p?.stock ?? 0).toString());
  late ProductUnit _unit = p?.unit ?? ProductUnit.pc;
  late int? _categoryId = widget.categories.any((c) => c.id == p?.categoryId) ? p!.categoryId : null;
  late bool _active = p?.isActive ?? true;

  Future<Product> _save() {
    if (p == null) {
      return context.api.products.create(CreateProductDto(
        sku: _sku.text.trim(),
        name: _name.text.trim(),
        brand: _brand.text.trim(),
        size: _size.text.trim(),
        price: int.parse(_price.text),
        oldPrice: intOrNull(_oldPrice.text),
        unit: _unit,
        imageUrl: emptyToNull(_image.text),
        stock: int.parse(_stock.text),
        isActive: _active,
        categoryId: _categoryId!,
      ));
    }
    // No stock here: it changes only by +/- (StockDialog), so saving this
    // form never undoes stock that orders took meanwhile.
    return context.api.products.update(
      p!.id,
      UpdateProductDto(
        sku: _sku.text.trim(),
        name: _name.text.trim(),
        brand: _brand.text.trim(),
        size: _size.text.trim(),
        price: int.parse(_price.text),
        oldPrice: intOrNull(_oldPrice.text),
        unit: _unit,
        imageUrl: emptyToNull(_image.text),
        isActive: _active,
        categoryId: _categoryId,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget pair(Widget a, Widget b) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: a),
          const SizedBox(width: 12),
          Expanded(child: b),
        ]);
    return EditDialog(
      title: p == null ? 'Маҳсулоти нав' : 'Таҳрири маҳсулот',
      onSave: _save,
      children: [
        TextFormField(
          controller: _name,
          decoration: const InputDecoration(labelText: 'Ном *'),
          validator: requiredRule,
          maxLength: 160,
        ),
        pair(
          TextFormField(controller: _brand, decoration: const InputDecoration(labelText: 'Бренд'), maxLength: 80),
          TextFormField(
            controller: _size,
            decoration: const InputDecoration(labelText: 'Андоза', hintText: '1 л, 500 г'),
            maxLength: 40,
          ),
        ),
        TextFormField(
          controller: _sku,
          decoration: const InputDecoration(labelText: 'SKU (код) *', helperText: 'Танҳо a-z, 0-9 ва -, масалан milk-1l'),
          validator: slugRule,
          maxLength: 80,
        ),
        DropdownButtonFormField<int>(
          initialValue: _categoryId,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Категория *'),
          items: [
            for (final c in widget.categories) DropdownMenuItem(value: c.id, child: Text(c.title)),
          ],
          validator: (v) => v == null ? 'Интихоб кунед' : null,
          onChanged: (v) => setState(() => _categoryId = v),
        ),
        pair(
          TextFormField(
            controller: _price,
            decoration: const InputDecoration(labelText: 'Нарх (сомонӣ) *'),
            keyboardType: TextInputType.number,
            inputFormatters: digitsOnly,
            validator: intRule,
          ),
          TextFormField(
            controller: _oldPrice,
            decoration: const InputDecoration(labelText: 'Нархи кӯҳна', helperText: 'Барои тахфиф'),
            keyboardType: TextInputType.number,
            inputFormatters: digitsOnly,
            validator: (v) {
              final old = intOrNull(v ?? '');
              final price = intOrNull(_price.text);
              if (old != null && price != null && old <= price) return 'Аз нарх калон бошад';
              return null;
            },
          ),
        ),
        pair(
          DropdownButtonFormField<ProductUnit>(
            initialValue: _unit,
            decoration: const InputDecoration(labelText: 'Нарх барои'),
            items: [for (final u in ProductUnit.values) DropdownMenuItem(value: u, child: Text('1 ${u.label}'))],
            onChanged: (v) => setState(() => _unit = v!),
          ),
          p == null
              ? TextFormField(
                  controller: _stock,
                  decoration: const InputDecoration(labelText: 'Захира *'),
                  keyboardType: TextInputType.number,
                  inputFormatters: digitsOnly,
                  validator: intRule,
                )
              : TextFormField(
                  initialValue: '${p!.stock}',
                  enabled: false,
                  decoration: const InputDecoration(labelText: 'Захира', helperText: 'Иваз: «Тағйири захира»'),
                ),
        ),
        TextFormField(
          controller: _image,
          decoration: const InputDecoration(labelText: 'Линки сурат', hintText: 'https://...'),
          keyboardType: TextInputType.url,
          onChanged: (_) => setState(() {}),
          validator: (v) {
            if (v == null || v.trim().isEmpty) return null;
            final uri = Uri.tryParse(v.trim());
            return uri != null && uri.hasScheme && uri.host.isNotEmpty ? null : 'Линки дуруст нависед';
          },
        ),
        if (_image.text.trim().isNotEmpty) Center(child: ProductImage(_image.text.trim(), size: 96)),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Дар мағоза нишон дода шавад'),
          value: _active,
          onChanged: (v) => setState(() => _active = v),
        ),
      ],
    );
  }
}

class StockDialog extends StatefulWidget {
  const StockDialog({super.key, required this.product});

  final Product product;

  @override
  State<StockDialog> createState() => _StockDialogState();
}

class _StockDialogState extends State<StockDialog> {
  final _delta = TextEditingController(text: '0');

  int get _value => int.tryParse(_delta.text) ?? 0;

  void _add(int n) => setState(() => _delta.text = (_value + n).toString());

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final after = p.stock + _value;
    return EditDialog(
      title: 'Захира: ${p.name}',
      onSave: () async {
        if (_value == 0) return null;
        return context.api.products.changeStock(p.id, StockChangeDto(delta: _value));
      },
      children: [
        Text('Ҳоло: ${p.stock} ${p.unit.label}'),
        TextFormField(
          controller: _delta,
          decoration: const InputDecoration(
            labelText: 'Чанд илова ё кам шавад',
            helperText: 'Масалан 10 (омад) ё -3 (рафт)',
          ),
          keyboardType: const TextInputType.numberWithOptions(signed: true),
          onChanged: (_) => setState(() {}),
          validator: (v) {
            final n = int.tryParse(v ?? '');
            if (n == null) return 'Рақам нависед';
            if (p.stock + n < 0) return 'Захира аз 0 кам шуда наметавонад';
            return null;
          },
        ),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final n in const [-10, -1, 1, 10, 50])
            ActionChip(label: Text(n > 0 ? '+$n' : '$n'), onPressed: () => _add(n)),
        ]),
        Text('Баъд: $after ${p.unit.label}',
            style: TextStyle(fontWeight: FontWeight.w600, color: after < 0 ? Theme.of(context).colorScheme.error : null)),
      ],
    );
  }
}
