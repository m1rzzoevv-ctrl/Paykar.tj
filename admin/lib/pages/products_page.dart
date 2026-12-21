import 'dart:async';

import 'package:flutter/material.dart';

import '../departments.dart';
import '../models.dart';
import '../nav.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';

/// The shelf: every product as its price ticket.
class ProductsPage extends StatefulWidget {
  const ProductsPage({super.key});

  @override
  State<ProductsPage> createState() => _ProductsPageState();
}

class _ProductsPageState extends State<ProductsPage> {
  final _reloader = Reloader();
  Timer? _debounce;
  String _search = '';
  Departments _departments = Departments(const []);

  @override
  void initState() {
    super.initState();
    _loadCategories();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _reloader.dispose();
    super.dispose();
  }

  Future<void> _loadCategories() async {
    try {
      final r = await context.api.categories.findAll(limit: 100);
      if (mounted) setState(() => _departments = Departments(r.data));
    } on ApiException {
      // The chips just stay away; the list itself shows any server error.
    }
  }

  void _onSearch(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () => setState(() => _search = text.trim()));
  }

  Future<void> _edit([Product? p]) async {
    if (_departments.all.isEmpty) await _loadCategories();
    if (!mounted) return;
    if (_departments.all.isEmpty) {
      showMessage(context, 'Аввал дар «Категорияҳо» ақаллан як категория созед', error: true);
      return;
    }
    final saved = await showDialog<Object>(
      context: context,
      builder: (_) => ProductDialog(product: p, departments: _departments, categoryId: context.nav.productCategory),
    );
    if (saved == null || !mounted) return;
    if (saved is Product) showMessage(context, p == null ? 'Мол илова шуд: ${saved.name}' : 'Нигоҳ дошта шуд: ${saved.name}');
    _reloader.reload();
  }

  Future<void> _stock(Product p) async {
    final saved = await showDialog<Object>(context: context, builder: (_) => StockDialog(product: p));
    if (saved is Product && mounted) showMessage(context, '${saved.name}: ҳоло ${saved.stock} ${saved.unit.label}');
    if (saved != null) _reloader.reload();
  }

  @override
  Widget build(BuildContext context) {
    final canEdit = context.me.canEditCatalog;
    final nav = context.watchNav;
    final category = nav.productCategory;
    final add = PageAction('Моли нав', Icons.add, () => _edit());

    return PageFrame(
      title: 'Маҳсулот',
      hint: canEdit
          ? 'Ҳар корт як мол аст, ҳамон тавре ки мизоҷ дар сайт мебинад. Барои иваз кардан онро пахш кунед.'
          : 'Вақте мол омад ё рафт, «Захира»-ро пахш кунед.',
      action: canEdit ? add : null,
      filters: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Padding(
          padding: EdgeInsets.fromLTRB(gutter(context), 4, gutter(context), 4),
          child: Align(
            alignment: Alignment.centerLeft,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: TextField(
                decoration: const InputDecoration(
                  hintText: 'Номи мол ё бренд',
                  prefixIcon: Icon(Icons.search),
                  isDense: true,
                ),
                onChanged: _onSearch,
              ),
            ),
          ),
        ),
        if (_departments.all.isNotEmpty)
          ChipRow(children: [
            ShopChip(label: 'Ҳама', selected: category == null, onTap: () => nav.showCategory(null)),
            for (final c in _departments.all)
              ShopChip(
                label: c.title,
                color: _departments.color(c.id),
                selected: category == c.id,
                onTap: () => nav.showCategory(c.id),
              ),
          ]),
      ]),
      child: PagedList<Product>(
        key: ValueKey((_search, category)),
        reloader: _reloader,
        tileWidth: 280,
        tileHeight: isNarrow(context) ? 216 : 310,
        empty: _search.isNotEmpty
            ? EmptyView(
                icon: Icons.search_off,
                title: '«$_search» ёфт нашуд',
                hint: 'Номи кӯтоҳтар нависед ё «Ҳама»-ро интихоб кунед.',
              )
            : EmptyView(
                icon: Icons.shopping_basket_outlined,
                title: 'Дар ин ҷо ҳоло мол нест',
                action: canEdit ? add : null,
              ),
        load: (page) async {
          final r = await context.api.products.findAll(
            page: page,
            limit: 24,
            includeInactive: true,
            sort: ProductSort.name,
            search: _search,
            categoryId: category,
          );
          return PageResult(r.data, r.meta);
        },
        itemBuilder: (context, p) => _ProductCard(
          product: p,
          color: _departments.color(p.categoryId),
          onStock: () => _stock(p),
          onEdit: canEdit ? () => _edit(p) : null,
        ),
      ),
    );
  }
}

/// One product as the shop's product card, with what staff need under it:
/// how much is left and the two buttons.
class _ProductCard extends StatelessWidget {
  const _ProductCard({required this.product, required this.color, required this.onStock, this.onEdit});

  final Product product;
  final Color color;
  final VoidCallback onStock;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) {
    final p = product;
    final (stockText, stockColor) = switch (p.stock) {
      0 => ('Тамом шуд', Shop.magentaDeep),
      <= 10 => ('Кам монд: ${p.stock} ${p.unit.label}', Shop.saffronDeep),
      _ => ('Дар анбор: ${grouped(p.stock)} ${p.unit.label}', Shop.emerald),
    };
    final compact = OutlinedButton.styleFrom(
      minimumSize: const Size(0, 38),
      padding: const EdgeInsets.symmetric(horizontal: 10),
      textStyle: const TextStyle(fontFamily: 'Golos', fontSize: 14, fontWeight: FontWeight.w600),
    );
    return Plate(
      onTap: onEdit ?? onStock,
      radius: Shop.card,
      padding: const EdgeInsets.all(12),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        PriceTag(
          name: p.name,
          brand: p.brand ?? '',
          size: p.size ?? '',
          price: p.price,
          oldPrice: p.onSale ? p.oldPrice : null,
          unit: p.unit,
          imageUrl: p.imageUrl,
          category: p.category?.title ?? '',
          slug: p.category?.slug,
          color: color,
          hidden: !p.isActive,
          across: isNarrow(context),
        ),
        const Spacer(),
        Row(children: [
          Container(width: 9, height: 9, decoration: BoxDecoration(color: stockColor, shape: BoxShape.circle)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              stockText,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: stockColor),
            ),
          ),
        ]),
        const SizedBox(height: 10),
        Row(children: [
          Expanded(
            child: OutlinedButton.icon(
              style: compact,
              onPressed: onStock,
              icon: const Icon(Icons.inventory_2_outlined, size: 18),
              label: const Text('Захира'),
            ),
          ),
          if (onEdit != null) ...[
            const SizedBox(width: 8),
            Expanded(
              child: OutlinedButton.icon(
                style: compact,
                onPressed: onEdit,
                icon: const Icon(Icons.edit_outlined, size: 18),
                label: const Text('Таҳрир'),
              ),
            ),
          ],
        ]),
      ]),
    );
  }
}

/// What a customer sees in the shop: the picture well with its pills, the
/// name, the price. [across] lays it out sideways, for phones.
class PriceTag extends StatelessWidget {
  const PriceTag({
    super.key,
    required this.name,
    required this.price,
    required this.unit,
    required this.category,
    required this.color,
    this.brand = '',
    this.size = '',
    this.oldPrice,
    this.imageUrl,
    this.slug,
    this.hidden = false,
    this.across = false,
  });

  final String name;
  final String brand;
  final String size;
  final int price;
  final int? oldPrice;
  final ProductUnit unit;
  final String? imageUrl;
  final String category;
  final String? slug;
  final Color color;
  final bool hidden;
  final bool across;

  @override
  Widget build(BuildContext context) {
    final details = [brand, size].where((s) => s.isNotEmpty).join(' · ');
    final old = oldPrice;
    final sale = old == null || old <= 0 ? null : _Pill('−${((old - price) * 100 / old).round()}%');
    final hiddenTag = hidden ? const Tag('Пинҳон', Shop.dim, icon: Icons.visibility_off, ground: Colors.white) : null;
    final words = Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      if (across) ...[_CategoryPill(category, color), const SizedBox(height: 6)],
      Text(
        name,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(fontSize: 16, height: 1.25, fontWeight: FontWeight.w600, color: Shop.ink),
      ),
      if (details.isNotEmpty)
        Text(details, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 14, color: Shop.dim)),
      const SizedBox(height: 6),
      FittedBox(
        fit: BoxFit.scaleDown,
        alignment: Alignment.centerLeft,
        child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
          PriceText(price, size: 22, color: sale != null ? Shop.magentaDeep : Shop.indigo, unit: 'сомонӣ / ${unit.label}'),
          if (sale != null) ...[
            const SizedBox(width: 10),
            Text(
              grouped(old!),
              style: const TextStyle(
                fontSize: 15,
                height: 1.3,
                color: Shop.dim,
                decoration: TextDecoration.lineThrough,
                decorationColor: Shop.dim,
              ),
            ),
          ],
        ]),
      ),
    ]);

    if (across) {
      return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _Well(
          width: 96,
          height: 96,
          topLeft: sale,
          bottomLeft: hiddenTag == null ? null : const Icon(Icons.visibility_off, size: 18, color: Shop.dim),
          child: ProductImage(imageUrl, size: 72, color: color, slug: slug),
        ),
        const SizedBox(width: 12),
        Expanded(child: words),
      ]);
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _Well(
        height: 104,
        topLeft: category.isEmpty ? null : _CategoryPill(category, color),
        topRight: sale,
        bottomLeft: hiddenTag,
        child: ProductImage(imageUrl, size: 80, color: color, slug: slug),
      ),
      const SizedBox(height: 10),
      words,
    ]);
  }
}

/// The shop's picture well: a soft silk hollow the picture sits in.
class _Well extends StatelessWidget {
  const _Well({required this.child, required this.height, this.width, this.topLeft, this.topRight, this.bottomLeft});

  final Widget child;
  final double height;
  final double? width;
  final Widget? topLeft;
  final Widget? topRight;
  final Widget? bottomLeft;

  @override
  Widget build(BuildContext context) => Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(14),
          gradient: const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFF7F2F6), Color(0xFFEFE7EE)],
          ),
        ),
        child: Stack(children: [
          Center(child: child),
          if (topLeft != null) Positioned(top: 8, left: 8, right: topRight == null ? 8 : 64, child: Align(alignment: Alignment.topLeft, child: topLeft)),
          if (topRight != null) Positioned(top: 8, right: 8, child: topRight!),
          if (bottomLeft != null) Positioned(bottom: 8, left: 8, child: bottomLeft!),
        ]),
      );
}

/// The magenta offer pill: "−15%".
class _Pill extends StatelessWidget {
  const _Pill(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
        decoration: const ShapeDecoration(color: Shop.magenta, shape: Shop.pill),
        child: Text(text, style: Shop.number(13, color: Colors.white)),
      );
}

/// A department as the shop names it: a white pill with its coloured dot.
class _CategoryPill extends StatelessWidget {
  const _CategoryPill(this.name, this.color);

  final String name;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(8, 3, 10, 3),
        decoration: const ShapeDecoration(
          color: Colors.white,
          shape: StadiumBorder(side: BorderSide(color: Shop.line, width: 1.5)),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              name,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: Shop.ink),
            ),
          ),
        ]),
      );
}

class ProductImage extends StatelessWidget {
  const ProductImage(this.url, {super.key, this.size = 48, this.color = Shop.dim, this.slug});

  final String? url;
  final double size;
  final Color color;
  final String? slug;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(size * 0.22);
    final placeholder = Container(
      width: size,
      height: size,
      decoration: BoxDecoration(color: Color.alphaBlend(color.withValues(alpha: 0.16), Colors.white), borderRadius: radius),
      child: Icon(departmentIcon(slug), color: color, size: size * 0.5),
    );
    if (url == null || url!.isEmpty) return placeholder;
    return ClipRRect(
      borderRadius: radius,
      child: Image.network(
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

/// Adds a product or edits one. The ticket on top shows at once how the
/// customer will see it.
class ProductDialog extends StatefulWidget {
  const ProductDialog({super.key, this.product, required this.departments, this.categoryId});

  final Product? product;
  final Departments departments;

  /// The category to start a new product in.
  final int? categoryId;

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
  final _stock = TextEditingController();
  late ProductUnit _unit = p?.unit ?? ProductUnit.pc;
  late int? _categoryId = widget.departments.byId(p?.categoryId ?? widget.categoryId)?.id;
  late bool _active = p?.isActive ?? true;
  late bool _sale = p?.oldPrice != null;

  /// The code follows the name until someone types their own.
  late bool _autoCode = p == null;

  @override
  void dispose() {
    for (final c in [_sku, _name, _brand, _size, _price, _oldPrice, _image, _stock]) {
      c.dispose();
    }
    super.dispose();
  }

  void _typed(String _) => setState(() {
        if (!_autoCode) return;
        final code = slugify('${_name.text} ${_size.text}');
        _sku.text = code.length > 80 ? code.substring(0, 80) : code;
      });

  Future<Product> _save() {
    final oldPrice = _sale ? intOrNull(_oldPrice.text) : null;
    if (p == null) {
      return context.api.products.create(CreateProductDto(
        sku: _sku.text.trim(),
        name: _name.text.trim(),
        brand: _brand.text.trim(),
        size: _size.text.trim(),
        price: int.parse(_price.text),
        oldPrice: oldPrice,
        unit: _unit,
        imageUrl: emptyToNull(_image.text),
        stock: intOrNull(_stock.text) ?? 0,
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
        oldPrice: oldPrice,
        unit: _unit,
        imageUrl: emptyToNull(_image.text),
        isActive: _active,
        categoryId: _categoryId,
      ),
    );
  }

  Future<void> _delete() async {
    if (!await confirm(context, '«${p!.name}»-ро нест мекунед?',
        details: 'Агар мол танҳо муваққатан набошад, беҳтар аст онро пинҳон кунед.', yes: 'Нест кардан', danger: true)) {
      return;
    }
    if (!mounted) return;
    final ok = await runAction(context, () => context.api.products.remove(p!.id), success: 'Мол нест шуд');
    if (ok && mounted) Navigator.pop<Object>(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final category = widget.departments.byId(_categoryId);
    final oldPrice = _sale ? intOrNull(_oldPrice.text) : null;
    final price = intOrNull(_price.text) ?? 0;
    Widget pair(Widget a, Widget b) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: a),
          const SizedBox(width: 12),
          Expanded(child: b),
        ]);

    return EditDialog(
      title: p == null ? 'Моли нав' : 'Таҳрири мол',
      saveLabel: p == null ? 'Ба мағоза гузоштан' : 'Нигоҳ доштан',
      onSave: _save,
      children: [
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Мизоҷ чунин мебинад:', style: TextStyle(fontSize: 14, color: Shop.dim)),
          const SizedBox(height: 8),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 280),
            child: Plate(
              radius: Shop.card,
              padding: const EdgeInsets.all(12),
              child: PriceTag(
                name: _name.text.trim().isEmpty ? 'Номи мол' : _name.text.trim(),
                brand: _brand.text.trim(),
                size: _size.text.trim(),
                price: price,
                oldPrice: oldPrice != null && oldPrice > price ? oldPrice : null,
                unit: _unit,
                imageUrl: emptyToNull(_image.text),
                category: category?.title ?? 'Категория',
                slug: category?.slug,
                color: category == null ? Shop.dim : widget.departments.color(category.id),
                hidden: !_active,
              ),
            ),
          ),
        ]),
        TextFormField(
          controller: _name,
          decoration: const InputDecoration(labelText: 'Номи мол', hintText: 'Масалан: Шир 3,2%', counterText: ''),
          validator: requiredRule,
          maxLength: 160,
          onChanged: _typed,
        ),
        DropdownButtonFormField<int>(
          initialValue: _categoryId,
          isExpanded: true,
          decoration: const InputDecoration(labelText: 'Категория', helperText: 'Мол дар кадом бахши мағоза меистад'),
          items: [
            for (final c in widget.departments.all)
              DropdownMenuItem(
                value: c.id,
                child: Row(children: [
                  Container(
                    width: 8,
                    height: 20,
                    decoration: BoxDecoration(
                      color: widget.departments.color(c.id),
                      borderRadius: BorderRadius.circular(3),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(child: Text(c.title, overflow: TextOverflow.ellipsis)),
                ]),
              ),
          ],
          validator: (v) => v == null ? 'Категорияро интихоб кунед' : null,
          onChanged: (v) => setState(() => _categoryId = v),
        ),
        pair(
          TextFormField(
            controller: _price,
            decoration: const InputDecoration(labelText: 'Нарх', suffixText: 'сомонӣ'),
            keyboardType: TextInputType.number,
            inputFormatters: digitsOnly,
            validator: intRule,
            onChanged: _typed,
          ),
          DropdownButtonFormField<ProductUnit>(
            initialValue: _unit,
            decoration: const InputDecoration(labelText: 'Барои'),
            items: [for (final u in ProductUnit.values) DropdownMenuItem(value: u, child: Text('1 ${u.label}'))],
            onChanged: (v) => setState(() => _unit = v!),
          ),
        ),
        Column(children: [
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Бо тахфиф'),
            subtitle: const Text('Дар корт тамғаи «−%» пайдо мешавад, нархи кӯҳна хат зада мешавад'),
            value: _sale,
            onChanged: (v) => setState(() => _sale = v),
          ),
          if (_sale)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: TextFormField(
                controller: _oldPrice,
                decoration: const InputDecoration(labelText: 'Нархи пеш аз тахфиф', suffixText: 'сомонӣ'),
                keyboardType: TextInputType.number,
                inputFormatters: digitsOnly,
                onChanged: _typed,
                validator: (v) {
                  final old = intOrNull(v ?? '');
                  if (old == null) return 'Нархи кӯҳнаро нависед ё тахфифро хомӯш кунед';
                  return old <= (intOrNull(_price.text) ?? 0) ? 'Бояд аз нархи ҳозира зиёд бошад' : null;
                },
              ),
            ),
        ]),
        pair(
          TextFormField(
            controller: _size,
            decoration: const InputDecoration(labelText: 'Андоза', hintText: '1 л, 500 г', counterText: ''),
            maxLength: 40,
            onChanged: _typed,
          ),
          TextFormField(
            controller: _brand,
            decoration: const InputDecoration(labelText: 'Бренд', hintText: 'Агар бошад', counterText: ''),
            maxLength: 80,
            onChanged: _typed,
          ),
        ),
        if (p == null)
          TextFormField(
            controller: _stock,
            decoration: InputDecoration(labelText: 'Ҳоло дар анбор чанд аст', suffixText: _unit.label),
            keyboardType: TextInputType.number,
            inputFormatters: digitsOnly,
          ),
        TextFormField(
          controller: _image,
          decoration: const InputDecoration(
            labelText: 'Линки сурат',
            hintText: 'https://...',
            helperText: 'Агар холӣ бошад, нишонаи категория мебарояд',
          ),
          keyboardType: TextInputType.url,
          onChanged: _typed,
          validator: (v) {
            if (v == null || v.trim().isEmpty) return null;
            final uri = Uri.tryParse(v.trim());
            return uri != null && uri.hasScheme && uri.host.isNotEmpty ? null : 'Линки дуруст нависед';
          },
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Дар мағоза намоён'),
          subtitle: Text(_active ? 'Мизоҷон молро мебинанд ва мехаранд' : 'Мизоҷон ин молро намебинанд'),
          value: _active,
          onChanged: (v) => setState(() => _active = v),
        ),
        TextFormField(
          controller: _sku,
          decoration: InputDecoration(
            labelText: 'Коди мол',
            helperText: _autoCode ? 'Худаш навишта мешавад' : 'Танҳо ҳарфҳои a-z, рақам ва -',
            counterText: '',
          ),
          validator: slugRule,
          maxLength: 80,
          onChanged: (_) => _autoCode = false,
        ),
        if (p != null)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: _delete,
              icon: const Icon(Icons.delete_outline),
              label: const Text('Ин молро нест кардан'),
            ),
          ),
      ],
    );
  }
}

/// Goods came in, or went out. No minus signs: two buttons and a number.
class StockDialog extends StatefulWidget {
  const StockDialog({super.key, required this.product});

  final Product product;

  @override
  State<StockDialog> createState() => _StockDialogState();
}

class _StockDialogState extends State<StockDialog> {
  final _amount = TextEditingController();
  bool _came = true;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  int get _delta => (intOrNull(_amount.text) ?? 0) * (_came ? 1 : -1);

  @override
  Widget build(BuildContext context) {
    final p = widget.product;
    final after = p.stock + _delta;
    Widget number(String label, int n, Color color) => Expanded(
          child: Column(children: [
            Text(label, style: const TextStyle(fontSize: 14, color: Shop.dim)),
            const SizedBox(height: 4),
            FittedBox(fit: BoxFit.scaleDown, child: PriceText(n, size: 34, unit: p.unit.label, color: color)),
          ]),
        );
    return EditDialog(
      title: p.name,
      onSave: () => context.api.products.changeStock(p.id, StockChangeDto(delta: _delta)),
      children: [
        SegmentedButton<bool>(
          segments: const [
            ButtonSegment(value: true, icon: Icon(Icons.add), label: Text('Мол омад')),
            ButtonSegment(value: false, icon: Icon(Icons.remove), label: Text('Мол рафт')),
          ],
          selected: {_came},
          showSelectedIcon: false,
          style: const ButtonStyle(visualDensity: VisualDensity.standard),
          onSelectionChanged: (s) => setState(() => _came = s.first),
        ),
        TextFormField(
          controller: _amount,
          autofocus: true,
          decoration: InputDecoration(
            labelText: _came ? 'Чанд омад' : 'Чанд рафт',
            suffixText: p.unit.label,
            helperText: _came ? null : 'Масалан: вайрон ё гум шуд',
          ),
          keyboardType: TextInputType.number,
          inputFormatters: digitsOnly,
          onChanged: (_) => setState(() {}),
          validator: (v) {
            if ((intOrNull(v ?? '') ?? 0) == 0) return 'Миқдорро нависед';
            return after < 0 ? 'Дар анбор танҳо ${p.stock} ${p.unit.label} ҳаст' : null;
          },
        ),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final n in const [1, 5, 10, 50, 100])
            ShopChip(
              label: '$n',
              selected: _amount.text == '$n',
              onTap: () => setState(() => _amount.text = '$n'),
            ),
        ]),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 14),
          decoration: BoxDecoration(color: Shop.ground, borderRadius: BorderRadius.circular(Shop.plate)),
          child: Row(children: [
            number('Ҳоло', p.stock, Shop.ink),
            const Icon(Icons.arrow_forward, color: Shop.dim),
            number('Мешавад', after, after < 0 ? Shop.magentaDeep : Shop.emerald),
          ]),
        ),
      ],
    );
  }
}
