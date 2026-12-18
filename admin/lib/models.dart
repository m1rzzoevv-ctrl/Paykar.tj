// Data the API returns. Field names match the server's JSON.

typedef Json = Map<String, dynamic>;

int _int(Object? v) => (v as num?)?.toInt() ?? 0;
int? _intOrNull(Object? v) => (v as num?)?.toInt();
DateTime? _date(Object? v) => v == null ? null : DateTime.tryParse(v as String)?.toLocal();

/// One page of a list: `{ data: [...], meta: {...} }`.
class PageResult<T> {
  PageResult(this.items, this.total, this.page, this.totalPages);

  factory PageResult.fromJson(Json json, T Function(Json) item) {
    final meta = json['meta'] as Json;
    return PageResult(
      [for (final e in json['data'] as List) item(e as Json)],
      _int(meta['total']),
      _int(meta['page']),
      _int(meta['totalPages']),
    );
  }

  final List<T> items;
  final int total;
  final int page;
  final int totalPages;
}

enum Role {
  superAdmin('super_admin', 'Супер-админ'),
  admin('admin', 'Админ'),
  manager('manager', 'Менеҷер');

  const Role(this.value, this.label);
  final String value;
  final String label;

  static Role parse(String v) => values.firstWhere((r) => r.value == v, orElse: () => manager);
}

class Admin {
  Admin.fromJson(Json j)
      : id = _int(j['id']),
        username = j['username'] as String,
        fullName = j['fullName'] as String,
        role = Role.parse(j['role'] as String),
        isActive = j['isActive'] as bool? ?? true,
        lastLoginAt = _date(j['lastLoginAt']);

  final int id;
  final String username;
  final String fullName;
  final Role role;
  final bool isActive;
  final DateTime? lastLoginAt;

  bool get isSuper => role == Role.superAdmin;

  /// Categories and products: create, edit, delete.
  bool get canEditCatalog => role != Role.manager;

  /// Customers: edit and delete. Orders: delete.
  bool get canEditCustomers => role != Role.manager;
  bool get canDeleteOrders => role != Role.manager;

  bool get canManageAdmins => isSuper;
}

class Category {
  Category.fromJson(Json j)
      : id = _int(j['id']),
        slug = j['slug'] as String,
        nameUz = j['nameUz'] as String,
        nameRu = j['nameRu'] as String,
        nameEn = j['nameEn'] as String,
        sortOrder = _int(j['sortOrder']),
        productCount = _intOrNull(j['productCount']);

  final int id;
  final String slug;
  final String nameUz;
  final String nameRu;
  final String nameEn;
  final int sortOrder;
  final int? productCount;
}

enum Unit {
  piece('pc', 'дона'),
  kilogram('kg', 'кг');

  const Unit(this.value, this.label);
  final String value;
  final String label;

  static Unit parse(String? v) => v == 'kg' ? kilogram : piece;
}

class Product {
  Product.fromJson(Json j)
      : id = _int(j['id']),
        sku = j['sku'] as String,
        name = j['name'] as String,
        brand = j['brand'] as String? ?? '',
        size = j['size'] as String? ?? '',
        price = _int(j['price']),
        oldPrice = _intOrNull(j['oldPrice']),
        unit = Unit.parse(j['unit'] as String?),
        imageUrl = j['imageUrl'] as String?,
        stock = _int(j['stock']),
        isActive = j['isActive'] as bool? ?? true,
        categoryId = _int(j['categoryId']),
        category = j['category'] == null ? null : Category.fromJson(j['category'] as Json);

  final int id;
  final String sku;
  final String name;
  final String brand;
  final String size;
  final int price;
  final int? oldPrice;
  final Unit unit;
  final String? imageUrl;
  final int stock;
  final bool isActive;
  final int categoryId;
  final Category? category;

  bool get onSale => oldPrice != null && oldPrice! > price;
}

class Customer {
  Customer.fromJson(Json j)
      : id = _int(j['id']),
        fullName = j['fullName'] as String,
        phone = j['phone'] as String,
        email = j['email'] as String?,
        address = j['address'] as String?,
        createdAt = _date(j['createdAt']);

  final int id;
  final String fullName;
  final String phone;
  final String? email;
  final String? address;
  final DateTime? createdAt;
}

enum OrderStatus {
  newOrder('new', 'Нав'),
  confirmed('confirmed', 'Тасдиқшуда'),
  delivering('delivering', 'Дар роҳ'),
  delivered('delivered', 'Супорида шуд'),
  cancelled('cancelled', 'Бекоршуда');

  const OrderStatus(this.value, this.label);
  final String value;
  final String label;

  static OrderStatus parse(String v) => values.firstWhere((s) => s.value == v, orElse: () => newOrder);

  /// Where an order may go from here. Same rules as the server.
  List<OrderStatus> get next => switch (this) {
        newOrder => const [confirmed, cancelled],
        confirmed => const [delivering, cancelled],
        delivering => const [delivered],
        delivered || cancelled => const [],
      };

  /// Text for the button that moves an order to this status.
  String get actionLabel => switch (this) {
        confirmed => 'Тасдиқ кардан',
        delivering => 'Ба роҳ фиристодан',
        delivered => 'Супорида шуд',
        cancelled => 'Бекор кардан',
        newOrder => 'Нав',
      };

  /// Address and note can be changed only while the order is new.
  bool get editable => this == newOrder;

  /// Only new or cancelled orders can be deleted.
  bool get deletable => this == newOrder || this == cancelled;
}

class OrderItem {
  OrderItem.fromJson(Json j)
      : productId = _intOrNull(j['productId']),
        productName = j['productName'] as String,
        price = _int(j['price']),
        quantity = _int(j['quantity']),
        lineTotal = _int(j['lineTotal']);

  final int? productId;
  final String productName;
  final int price;
  final int quantity;
  final int lineTotal;
}

class Order {
  Order.fromJson(Json j)
      : id = _int(j['id']),
        customerId = _int(j['customerId']),
        customer = j['customer'] == null ? null : Customer.fromJson(j['customer'] as Json),
        status = OrderStatus.parse(j['status'] as String),
        total = _int(j['total']),
        deliveryAddress = j['deliveryAddress'] as String? ?? '',
        note = j['note'] as String?,
        items = [for (final e in (j['items'] as List? ?? const [])) OrderItem.fromJson(e as Json)],
        createdAt = _date(j['createdAt']);

  final int id;
  final int customerId;
  final Customer? customer;
  final OrderStatus status;
  final int total;
  final String deliveryAddress;
  final String? note;
  final List<OrderItem> items;
  final DateTime? createdAt;
}

class Dashboard {
  Dashboard.fromJson(Json j)
      : totals = Map<String, int>.from(
            (j['totals'] as Json).map((k, v) => MapEntry(k, _int(v)))),
        revenue = Map<String, int>.from(
            (j['revenue'] as Json).map((k, v) => MapEntry(k, _int(v)))),
        ordersByStatus = {
          for (final e in j['ordersByStatus'] as List)
            OrderStatus.parse((e as Json)['status'] as String): _int(e['count']),
        },
        salesByDay = [
          for (final e in j['salesByDay'] as List)
            (date: (e as Json)['date'] as String, orders: _int(e['orders']), revenue: _int(e['revenue'])),
        ],
        topProducts = [
          for (final e in j['topProducts'] as List)
            (name: (e as Json)['name'] as String, quantity: _int(e['quantity']), revenue: _int(e['revenue'])),
        ],
        lowStock = [
          for (final e in j['lowStock'] as List)
            (id: _int((e as Json)['id']), name: e['name'] as String, sku: e['sku'] as String, stock: _int(e['stock'])),
        ],
        recentOrders = [for (final e in j['recentOrders'] as List) Order.fromJson(e as Json)];

  final Map<String, int> totals;
  final Map<String, int> revenue;
  final Map<OrderStatus, int> ordersByStatus;
  final List<({String date, int orders, int revenue})> salesByDay;
  final List<({String name, int quantity, int revenue})> topProducts;
  final List<({int id, String name, String sku, int stock})> lowStock;
  final List<Order> recentOrders;
}
