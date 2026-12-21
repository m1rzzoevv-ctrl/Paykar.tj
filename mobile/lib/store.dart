// Catalog, basket, settings, saved customer and orders (web: src/store.ts).
import 'dart:convert';
import 'dart:ui' show Color;

import 'package:flutter/foundation.dart' hide Category;
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'i18n.dart';
import 'models.dart';

/// Department colours, in category order. A category keeps its colour on the map, signs and chips.
const deptColors = [
  0x3f9d3a,
  0x2f7fd0,
  0xc9822b,
  0xc23b3b,
  0x1d9aa8,
  0xd0459a,
  0x8a6b3d,
  0x6a5acd,
  0xe0a400,
  0x4c8c74,
  0xb3542e,
  0x567bb0,
  0x8f3f8f,
  0x5f8f2f,
  0xa0522d,
  0x2e6f8e,
];

class Settings {
  String lang;
  bool sound;
  double sens; // 0.3 … 2
  double fov; // 55 … 90
  Settings({
    required this.lang,
    this.sound = true,
    this.sens = 1,
    this.fov = 70,
  });
  Map<String, dynamic> toJson() => {
    'lang': lang,
    'sound': sound,
    'sens': sens,
    'fov': fov,
  };
}

typedef CartEvent = ({String type, int? id});

class Store extends ChangeNotifier {
  final SharedPreferences _prefs;
  final Api api;

  List<Category> categories = [];
  List<Product> products = [];
  Map<int, Product> byId = {};
  Map<int, Category> catById = {};
  Map<int, int> colorOf = {};

  late Settings settings;
  final Map<int, int> cart = {}; // insertion order = basket order
  Customer? customer;
  List<Customer> knownCustomers = [];
  List<SavedOrder> orders = [];

  final List<void Function(CartEvent)> _cartListeners = [];
  final List<VoidCallback> _langListeners = [];
  final List<VoidCallback> _settingsListeners = [];

  Store._(this._prefs, this.api);

  static const _key = 'paykar';

  static Future<Store> load() async {
    final prefs = await SharedPreferences.getInstance();
    final s = Store._(
      prefs,
      Api(prefs.getString('$_key.api') ?? defaultApiUrl()),
    );
    // Tajik is the shop's own language: it is the default, and once (when Tajik
    // was added) it replaces a language saved earlier, like on the website.
    const startLang = 'tg';
    final tajikOnce = !prefs.containsKey('$_key.tg');
    if (tajikOnce) await prefs.setString('$_key.tg', '1');
    s.settings = Settings(lang: startLang);
    T? read<T>(String name, T Function(dynamic) parse) {
      try {
        final raw = prefs.getString('$_key.$name');
        return raw == null ? null : parse(jsonDecode(raw));
      } catch (_) {
        return null;
      }
    }

    final st = read('settings', (j) => j as Map);
    if (st != null) {
      s.settings = Settings(
        lang: !tajikOnce && langs.any((l) => l.$1 == st['lang'])
            ? st['lang'] as String
            : startLang,
        sound: st['sound'] != false,
        sens: (st['sens'] as num?)?.toDouble() ?? 1,
        fov: (st['fov'] as num?)?.toDouble() ?? 70,
      );
    }
    for (final e in read('cart', (j) => j as List) ?? const []) {
      final l = e as List;
      s.cart[(l[0] as num).toInt()] = (l[1] as num).toInt();
    }
    s.customer = read<Customer?>(
      'customer',
      (j) => j == null
          ? null
          : Customer.fromJson(Map<String, dynamic>.from(j as Map)),
    );
    s.knownCustomers =
        read(
          'customers',
          (j) => (j as List)
              .map(
                (e) => Customer.fromJson(Map<String, dynamic>.from(e as Map)),
              )
              .toList(),
        ) ??
        [];
    s.orders =
        read(
          'orders',
          (j) => (j as List)
              .map(
                (e) => SavedOrder.fromJson(Map<String, dynamic>.from(e as Map)),
              )
              .toList(),
        ) ??
        [];
    return s;
  }

  void _save(String name, Object? value) {
    try {
      _prefs.setString('$_key.$name', jsonEncode(value));
    } catch (_) {
      // keep it in memory only
    }
  }

  // ---- events ----
  void onCart(void Function(CartEvent) fn) => _cartListeners.add(fn);
  void onLang(VoidCallback fn) => _langListeners.add(fn);
  void onSettings(VoidCallback fn) => _settingsListeners.add(fn);
  void _emitCart(String type, [int? id]) {
    for (final f in List.of(_cartListeners)) {
      f((type: type, id: id));
    }
    notifyListeners();
  }

  String t(String key, [Map<String, Object> vars = const {}]) =>
      translate(settings.lang, key, vars);
  String get lang => settings.lang;

  Color colorFor(int catId) => Color(0xFF000000 | (colorOf[catId] ?? 0x888888));

  void setCatalog(List<Category> cats, List<Product> prods) {
    final used = prods.map((p) => p.categoryId).toSet();
    categories = cats.where((c) => used.contains(c.id)).toList();
    products = prods;
    byId = {for (final p in prods) p.id: p};
    catById = {for (final c in cats) c.id: c};
    colorOf = {
      for (var i = 0; i < categories.length; i++)
        categories[i].id: deptColors[i % deptColors.length],
    };
    // Drop cart lines whose product is gone; cap the rest at the stock.
    for (final id in cart.keys.toList()) {
      final p = byId[id];
      if (p == null || p.stock <= 0) {
        cart.remove(id);
      } else if (cart[id]! > p.stock) {
        cart[id] = p.stock;
      }
    }
    _saveCart();
    notifyListeners();
  }

  void setLang(String v) {
    settings.lang = v;
    _save('settings', settings.toJson());
    for (final f in List.of(_langListeners)) {
      f();
    }
    notifyListeners();
  }

  void setSetting({bool? sound, double? sens, double? fov}) {
    if (sound != null) settings.sound = sound;
    if (sens != null) settings.sens = sens;
    if (fov != null) settings.fov = fov;
    _save('settings', settings.toJson());
    for (final f in List.of(_settingsListeners)) {
      f();
    }
    notifyListeners();
  }

  void setApiUrl(String url) {
    final u = url.trim().isEmpty ? defaultApiUrl() : url.trim();
    api.baseUrl = u;
    _prefs.setString('$_key.api', api.baseUrl);
    notifyListeners();
  }

  // ---- cart ----
  int qty(int id) => cart[id] ?? 0;
  int get count => cart.values.fold(0, (a, b) => a + b);
  List<({Product p, int q})> get lines => [
    for (final e in cart.entries)
      if (byId[e.key] != null) (p: byId[e.key]!, q: e.value),
  ];
  ({int total, int sub, int saved}) get sums {
    var total = 0;
    var sub = 0;
    for (final l in lines) {
      total += l.p.price * l.q;
      sub += (l.p.sale ? l.p.oldPrice! : l.p.price) * l.q;
    }
    return (total: total, sub: sub, saved: sub - total);
  }

  /// Returns a message key when the product cannot be added.
  String? add(int id, [int n = 1]) {
    final p = byId[id];
    if (p == null) return null;
    final have = qty(id);
    if (p.stock <= 0) return 'toast.out';
    if (have >= 100) return 'toast.cap';
    if (have + n > p.stock) return 'toast.max';
    cart[id] = have + n;
    _saveCart();
    _emitCart('add', id);
    return null;
  }

  bool remove(int id, [int n = 1]) {
    final have = qty(id);
    if (have == 0) return false;
    if (have - n <= 0) {
      cart.remove(id);
    } else {
      cart[id] = have - n;
    }
    _saveCart();
    _emitCart('remove', id);
    return true;
  }

  void clear() {
    cart.clear();
    _saveCart();
    _emitCart('clear');
  }

  void _saveCart() => _save('cart', [
    for (final e in cart.entries) [e.key, e.value],
  ]);

  // ---- customer and orders ----
  void setCustomer(Customer? c) {
    customer = c;
    _save('customer', c?.toJson());
    if (c != null) {
      knownCustomers = [
        c,
        ...knownCustomers.where((k) => k.id != c.id),
      ].take(10).toList();
      _save('customers', knownCustomers.map((e) => e.toJson()).toList());
    }
    notifyListeners();
  }

  void forgetKnown(int id) {
    knownCustomers = knownCustomers.where((k) => k.id != id).toList();
    _save('customers', knownCustomers.map((e) => e.toJson()).toList());
  }

  Customer? findKnown(String phone) {
    final d = phone.replaceAll(RegExp(r'\D'), '');
    for (final c in knownCustomers) {
      if (c.phone.replaceAll(RegExp(r'\D'), '') == d) return c;
    }
    return null;
  }

  void addOrder(SavedOrder o) {
    orders = [o, ...orders].take(30).toList();
    _save('orders', orders.map((e) => e.toJson()).toList());
    notifyListeners();
  }
}
