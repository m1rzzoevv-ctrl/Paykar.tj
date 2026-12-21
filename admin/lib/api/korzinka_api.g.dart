// GENERATED CODE. Do not edit by hand.
//
// Made by tool/generate_api.dart from the Swagger file of Korzinka API 1.1.0.
// When the API changes, run: dart run tool/generate_api.dart
//
// toJson() sends every required field, and every field the API allows to be
// null (null clears it). Other fields are left out while they are null.

// ignore_for_file: type=lint

import 'api_client.dart';

int _int(Object? v) => (v as num).toInt();
int? _intOrNull(Object? v) => (v as num?)?.toInt();
DateTime _date(Object? v) => DateTime.parse(v as String);
DateTime? _dateOrNull(Object? v) =>
    v == null ? null : DateTime.parse(v as String);

/// `new`, `confirmed`, `delivering`, `delivered`, `cancelled`
enum OrderStatus {
  new_('new'),
  confirmed('confirmed'),
  delivering('delivering'),
  delivered('delivered'),
  cancelled('cancelled');

  const OrderStatus(this.value);

  /// What the API sends and expects.
  final String value;

  static OrderStatus fromJson(Object? json) => values.firstWhere(
    (e) => e.value == json,
    orElse: () => throw FormatException('Unknown OrderStatus: $json'),
  );

  String toJson() => value;
}

/// `super_admin`, `admin`, `manager`
enum AdminRole {
  superAdmin('super_admin'),
  admin('admin'),
  manager('manager');

  const AdminRole(this.value);

  /// What the API sends and expects.
  final String value;

  static AdminRole fromJson(Object? json) => values.firstWhere(
    (e) => e.value == json,
    orElse: () => throw FormatException('Unknown AdminRole: $json'),
  );

  String toJson() => value;
}

/// `pc`, `kg`
enum ProductUnit {
  pc('pc'),
  kg('kg');

  const ProductUnit(this.value);

  /// What the API sends and expects.
  final String value;

  static ProductUnit fromJson(Object? json) => values.firstWhere(
    (e) => e.value == json,
    orElse: () => throw FormatException('Unknown ProductUnit: $json'),
  );

  String toJson() => value;
}

/// `newest`, `price_asc`, `price_desc`, `name`
enum ProductSort {
  newest('newest'),
  priceAsc('price_asc'),
  priceDesc('price_desc'),
  name('name');

  const ProductSort(this.value);

  /// What the API sends and expects.
  final String value;

  static ProductSort fromJson(Object? json) => values.firstWhere(
    (e) => e.value == json,
    orElse: () => throw FormatException('Unknown ProductSort: $json'),
  );

  String toJson() => value;
}

class LoginDto {
  const LoginDto({required this.username, required this.password});

  factory LoginDto.fromJson(Json json) => LoginDto(
    username: json['username'] as String,
    password: json['password'] as String,
  );

  /// Example: `admin`.
  final String username;

  /// Example: `your-password`.
  final String password;

  Json toJson() => {'username': username, 'password': password};
}

class Admin {
  const Admin({
    required this.id,
    required this.createdAt,
    required this.updatedAt,
    required this.username,
    required this.fullName,
    required this.role,
    required this.isActive,
    this.lastLoginAt,
  });

  factory Admin.fromJson(Json json) => Admin(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    updatedAt: _date(json['updatedAt']),
    username: json['username'] as String,
    fullName: json['fullName'] as String,
    role: AdminRole.fromJson(json['role']),
    isActive: json['isActive'] as bool,
    lastLoginAt: _dateOrNull(json['lastLoginAt']),
  );

  /// Example: `1`.
  final int id;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime createdAt;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime updatedAt;

  /// Example: `admin`.
  final String username;

  /// Example: `Админи асосӣ`.
  final String fullName;

  /// Example: `admin`.
  final AdminRole role;

  /// Blocked admins cannot sign in
  ///
  /// Example: `true`.
  final bool isActive;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime? lastLoginAt;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'updatedAt': updatedAt.toIso8601String(),
    'username': username,
    'fullName': fullName,
    'role': role.value,
    'isActive': isActive,
    'lastLoginAt': lastLoginAt?.toIso8601String(),
  };
}

class LoginResponseDto {
  const LoginResponseDto({
    required this.accessToken,
    required this.expiresIn,
    required this.admin,
  });

  factory LoginResponseDto.fromJson(Json json) => LoginResponseDto(
    accessToken: json['accessToken'] as String,
    expiresIn: json['expiresIn'] as String,
    admin: Admin.fromJson(json['admin'] as Json),
  );

  /// Send as: Authorization: Bearer <token>
  ///
  /// Example: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`.
  final String accessToken;

  /// How long the token works
  ///
  /// Example: `7d`.
  final String expiresIn;

  final Admin admin;

  Json toJson() => {
    'accessToken': accessToken,
    'expiresIn': expiresIn,
    'admin': admin.toJson(),
  };
}

class ChangePasswordDto {
  const ChangePasswordDto({
    required this.currentPassword,
    required this.newPassword,
  });

  factory ChangePasswordDto.fromJson(Json json) => ChangePasswordDto(
    currentPassword: json['currentPassword'] as String,
    newPassword: json['newPassword'] as String,
  );

  /// Example: `old-password`.
  final String currentPassword;

  /// At least 8 characters. Example: `new-strong-password`.
  final String newPassword;

  Json toJson() => {
    'currentPassword': currentPassword,
    'newPassword': newPassword,
  };
}

class RegisterDto {
  const RegisterDto({
    required this.fullName,
    required this.phone,
    this.email,
    this.address,
    required this.password,
  });

  factory RegisterDto.fromJson(Json json) => RegisterDto(
    fullName: json['fullName'] as String,
    phone: json['phone'] as String,
    email: json['email'] as String?,
    address: json['address'] as String?,
    password: json['password'] as String,
  );

  /// Example: `Азиз Каримов`.
  final String fullName;

  /// Phone with country code
  ///
  /// Example: `+992931234567`.
  final String phone;

  /// Example: `aziz@example.com`.
  final String? email;

  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? address;

  /// At least 8 characters. Example: `my-strong-password`.
  final String password;

  Json toJson() => {
    'fullName': fullName,
    'phone': phone,
    'email': email,
    'address': address,
    'password': password,
  };
}

class Customer {
  const Customer({
    required this.id,
    required this.createdAt,
    required this.updatedAt,
    required this.fullName,
    required this.phone,
    this.email,
    this.address,
  });

  factory Customer.fromJson(Json json) => Customer(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    updatedAt: _date(json['updatedAt']),
    fullName: json['fullName'] as String,
    phone: json['phone'] as String,
    email: json['email'] as String?,
    address: json['address'] as String?,
  );

  /// Example: `1`.
  final int id;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime createdAt;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime updatedAt;

  /// Example: `Азиз Каримов`.
  final String fullName;

  /// Unique phone number
  ///
  /// Example: `+992931234567`.
  final String phone;

  /// Example: `aziz@example.com`.
  final String? email;

  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? address;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'updatedAt': updatedAt.toIso8601String(),
    'fullName': fullName,
    'phone': phone,
    'email': email,
    'address': address,
  };
}

class CustomerAuthResponseDto {
  const CustomerAuthResponseDto({
    required this.accessToken,
    required this.expiresIn,
    required this.customer,
  });

  factory CustomerAuthResponseDto.fromJson(Json json) =>
      CustomerAuthResponseDto(
        accessToken: json['accessToken'] as String,
        expiresIn: json['expiresIn'] as String,
        customer: Customer.fromJson(json['customer'] as Json),
      );

  /// Send as: Authorization: Bearer <token>
  ///
  /// Example: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`.
  final String accessToken;

  /// How long the token works
  ///
  /// Example: `7d`.
  final String expiresIn;

  final Customer customer;

  Json toJson() => {
    'accessToken': accessToken,
    'expiresIn': expiresIn,
    'customer': customer.toJson(),
  };
}

class CustomerLoginDto {
  const CustomerLoginDto({required this.phone, required this.password});

  factory CustomerLoginDto.fromJson(Json json) => CustomerLoginDto(
    phone: json['phone'] as String,
    password: json['password'] as String,
  );

  /// Example: `+992931234567`.
  final String phone;

  /// Example: `my-strong-password`.
  final String password;

  Json toJson() => {'phone': phone, 'password': password};
}

class UpdateMeDto {
  const UpdateMeDto({this.fullName, this.phone, this.email, this.address});

  factory UpdateMeDto.fromJson(Json json) => UpdateMeDto(
    fullName: json['fullName'] as String?,
    phone: json['phone'] as String?,
    email: json['email'] as String?,
    address: json['address'] as String?,
  );

  /// Example: `Азиз Каримов`.
  final String? fullName;

  /// Phone with country code
  ///
  /// Example: `+992931234567`.
  final String? phone;

  /// Example: `aziz@example.com`.
  final String? email;

  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? address;

  Json toJson() => {
    'fullName': ?fullName,
    'phone': ?phone,
    'email': email,
    'address': address,
  };
}

class OrderItem {
  const OrderItem({
    required this.id,
    required this.productId,
    required this.productName,
    required this.price,
    required this.quantity,
    required this.lineTotal,
  });

  factory OrderItem.fromJson(Json json) => OrderItem(
    id: _int(json['id']),
    productId: _intOrNull(json['productId']),
    productName: json['productName'] as String,
    price: _int(json['price']),
    quantity: _int(json['quantity']),
    lineTotal: _int(json['lineTotal']),
  );

  /// Example: `1`.
  final int id;

  /// Null if the product was later deleted
  ///
  /// Example: `3`.
  final int? productId;

  /// Product name at the time of the order
  ///
  /// Example: `Шир 3,2%`.
  final String productName;

  /// Unit price at the time of the order
  ///
  /// Example: `11`.
  final int price;

  /// Example: `3`.
  final int quantity;

  /// Example: `33`.
  final int lineTotal;

  Json toJson() => {
    'id': id,
    'productId': productId,
    'productName': productName,
    'price': price,
    'quantity': quantity,
    'lineTotal': lineTotal,
  };
}

class Order {
  const Order({
    required this.id,
    required this.createdAt,
    required this.updatedAt,
    required this.customerId,
    this.customer,
    required this.status,
    required this.total,
    required this.deliveryAddress,
    this.note,
    required this.items,
  });

  factory Order.fromJson(Json json) => Order(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    updatedAt: _date(json['updatedAt']),
    customerId: _int(json['customerId']),
    customer: json['customer'] == null
        ? null
        : Customer.fromJson(json['customer'] as Json),
    status: OrderStatus.fromJson(json['status']),
    total: _int(json['total']),
    deliveryAddress: json['deliveryAddress'] as String,
    note: json['note'] as String?,
    items: [
      for (final e0 in json['items'] as List) OrderItem.fromJson(e0 as Json),
    ],
  );

  /// Example: `1`.
  final int id;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime createdAt;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime updatedAt;

  /// Example: `1`.
  final int customerId;

  final Customer? customer;

  /// Example: `new`.
  final OrderStatus status;

  /// Sum of all items in TJS
  ///
  /// Example: `33`.
  final int total;

  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String deliveryAddress;

  /// Example: `Call before coming`.
  final String? note;

  final List<OrderItem> items;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'updatedAt': updatedAt.toIso8601String(),
    'customerId': customerId,
    'customer': ?customer?.toJson(),
    'status': status.value,
    'total': total,
    'deliveryAddress': deliveryAddress,
    'note': note,
    'items': [for (final e0 in items) e0.toJson()],
  };
}

class OrderItemInputDto {
  const OrderItemInputDto({required this.productId, required this.quantity});

  factory OrderItemInputDto.fromJson(Json json) => OrderItemInputDto(
    productId: _int(json['productId']),
    quantity: _int(json['quantity']),
  );

  /// Example: `1`.
  final int productId;

  /// Minimum 1. Maximum 100. Example: `2`.
  final int quantity;

  Json toJson() => {'productId': productId, 'quantity': quantity};
}

class PlaceMyOrderDto {
  const PlaceMyOrderDto({required this.items, this.deliveryAddress, this.note});

  factory PlaceMyOrderDto.fromJson(Json json) => PlaceMyOrderDto(
    items: [
      for (final e0 in json['items'] as List)
        OrderItemInputDto.fromJson(e0 as Json),
    ],
    deliveryAddress: json['deliveryAddress'] as String?,
    note: json['note'] as String?,
  );

  final List<OrderItemInputDto> items;

  /// Leave empty to use the customer's saved address
  ///
  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? deliveryAddress;

  /// Example: `Call before coming`.
  final String? note;

  Json toJson() => {
    'items': [for (final e0 in items) e0.toJson()],
    'deliveryAddress': ?deliveryAddress,
    'note': ?note,
  };
}

class CreateOrderDto {
  const CreateOrderDto({
    required this.customerId,
    required this.items,
    this.deliveryAddress,
    this.note,
  });

  factory CreateOrderDto.fromJson(Json json) => CreateOrderDto(
    customerId: _int(json['customerId']),
    items: [
      for (final e0 in json['items'] as List)
        OrderItemInputDto.fromJson(e0 as Json),
    ],
    deliveryAddress: json['deliveryAddress'] as String?,
    note: json['note'] as String?,
  );

  /// Example: `1`.
  final int customerId;

  final List<OrderItemInputDto> items;

  /// Leave empty to use the customer's saved address
  ///
  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? deliveryAddress;

  /// Example: `Call before coming`.
  final String? note;

  Json toJson() => {
    'customerId': customerId,
    'items': [for (final e0 in items) e0.toJson()],
    'deliveryAddress': ?deliveryAddress,
    'note': ?note,
  };
}

class PageMetaDto {
  const PageMetaDto({
    required this.total,
    required this.page,
    required this.limit,
    required this.totalPages,
  });

  factory PageMetaDto.fromJson(Json json) => PageMetaDto(
    total: _int(json['total']),
    page: _int(json['page']),
    limit: _int(json['limit']),
    totalPages: _int(json['totalPages']),
  );

  /// Example: `42`.
  final int total;

  /// Example: `1`.
  final int page;

  /// Example: `20`.
  final int limit;

  /// Example: `3`.
  final int totalPages;

  Json toJson() => {
    'total': total,
    'page': page,
    'limit': limit,
    'totalPages': totalPages,
  };
}

class OrderListDto {
  const OrderListDto({required this.data, required this.meta});

  factory OrderListDto.fromJson(Json json) => OrderListDto(
    data: [for (final e0 in json['data'] as List) Order.fromJson(e0 as Json)],
    meta: PageMetaDto.fromJson(json['meta'] as Json),
  );

  final List<Order> data;

  final PageMetaDto meta;

  Json toJson() => {
    'data': [for (final e0 in data) e0.toJson()],
    'meta': meta.toJson(),
  };
}

class UpdateOrderDto {
  const UpdateOrderDto({this.deliveryAddress, this.note});

  factory UpdateOrderDto.fromJson(Json json) => UpdateOrderDto(
    deliveryAddress: json['deliveryAddress'] as String?,
    note: json['note'] as String?,
  );

  /// Example: `Душанбе, кӯчаи Айнӣ 7, хонаи 3`.
  final String? deliveryAddress;

  /// Example: `Leave at the door`.
  final String? note;

  Json toJson() => {'deliveryAddress': ?deliveryAddress, 'note': note};
}

class UpdateOrderStatusDto {
  const UpdateOrderStatusDto({required this.status});

  factory UpdateOrderStatusDto.fromJson(Json json) =>
      UpdateOrderStatusDto(status: OrderStatus.fromJson(json['status']));

  /// new → confirmed → delivering → delivered. new or confirmed → cancelled.
  ///
  /// Example: `confirmed`.
  final OrderStatus status;

  Json toJson() => {'status': status.value};
}

class TelegramStatusDto {
  const TelegramStatusDto({
    required this.configured,
    required this.connected,
    required this.account,
  });

  factory TelegramStatusDto.fromJson(Json json) => TelegramStatusDto(
    configured: json['configured'] as bool,
    connected: json['connected'] as bool,
    account: json['account'] as String?,
  );

  /// The server has a bot token
  ///
  /// Example: `true`.
  final bool configured;

  /// New orders are sent to my Telegram
  ///
  /// Example: `true`.
  final bool connected;

  /// My connected Telegram account
  ///
  /// Example: `@aziz`.
  final String? account;

  Json toJson() => {
    'configured': configured,
    'connected': connected,
    'account': account,
  };
}

class TelegramLinkDto {
  const TelegramLinkDto({required this.url, required this.expiresAt});

  factory TelegramLinkDto.fromJson(Json json) => TelegramLinkDto(
    url: json['url'] as String,
    expiresAt: _date(json['expiresAt']),
  );

  /// Open it in Telegram and press Start. Works once.
  ///
  /// Example: `https://t.me/paykartj_bot?start=3fKx0vQ2`.
  final String url;

  /// Example: `2026-12-16T10:10:00.000Z`.
  final DateTime expiresAt;

  Json toJson() => {'url': url, 'expiresAt': expiresAt.toIso8601String()};
}

class CreateAdminDto {
  const CreateAdminDto({
    required this.username,
    required this.password,
    required this.fullName,
    this.role,
    this.isActive,
  });

  factory CreateAdminDto.fromJson(Json json) => CreateAdminDto(
    username: json['username'] as String,
    password: json['password'] as String,
    fullName: json['fullName'] as String,
    role: json['role'] == null ? null : AdminRole.fromJson(json['role']),
    isActive: json['isActive'] as bool?,
  );

  /// 3-50 characters: a-z, 0-9, _ . -
  ///
  /// Example: `manager1`.
  final String username;

  /// At least 8 characters. Example: `strong-password-1`.
  final String password;

  /// Example: `Дилшод Раҳимов`.
  final String fullName;

  /// Default: `admin`.
  final AdminRole? role;

  /// Default: `true`. Example: `true`.
  final bool? isActive;

  Json toJson() => {
    'username': username,
    'password': password,
    'fullName': fullName,
    'role': ?role?.value,
    'isActive': ?isActive,
  };
}

class AdminListDto {
  const AdminListDto({required this.data, required this.meta});

  factory AdminListDto.fromJson(Json json) => AdminListDto(
    data: [for (final e0 in json['data'] as List) Admin.fromJson(e0 as Json)],
    meta: PageMetaDto.fromJson(json['meta'] as Json),
  );

  final List<Admin> data;

  final PageMetaDto meta;

  Json toJson() => {
    'data': [for (final e0 in data) e0.toJson()],
    'meta': meta.toJson(),
  };
}

class UpdateAdminDto {
  const UpdateAdminDto({
    this.password,
    this.fullName,
    this.role,
    this.isActive,
  });

  factory UpdateAdminDto.fromJson(Json json) => UpdateAdminDto(
    password: json['password'] as String?,
    fullName: json['fullName'] as String?,
    role: json['role'] == null ? null : AdminRole.fromJson(json['role']),
    isActive: json['isActive'] as bool?,
  );

  /// At least 8 characters. Example: `strong-password-1`.
  final String? password;

  /// Example: `Дилшод Раҳимов`.
  final String? fullName;

  /// Default: `admin`.
  final AdminRole? role;

  /// Default: `true`. Example: `true`.
  final bool? isActive;

  Json toJson() => {
    'password': ?password,
    'fullName': ?fullName,
    'role': ?role?.value,
    'isActive': ?isActive,
  };
}

class TotalsDto {
  const TotalsDto({
    required this.products,
    required this.activeProducts,
    required this.categories,
    required this.customers,
    required this.orders,
  });

  factory TotalsDto.fromJson(Json json) => TotalsDto(
    products: _int(json['products']),
    activeProducts: _int(json['activeProducts']),
    categories: _int(json['categories']),
    customers: _int(json['customers']),
    orders: _int(json['orders']),
  );

  /// Example: `26`.
  final int products;

  /// Example: `24`.
  final int activeProducts;

  /// Example: `8`.
  final int categories;

  /// Example: `120`.
  final int customers;

  /// Example: `340`.
  final int orders;

  Json toJson() => {
    'products': products,
    'activeProducts': activeProducts,
    'categories': categories,
    'customers': customers,
    'orders': orders,
  };
}

class RevenueDto {
  const RevenueDto({
    required this.delivered,
    required this.pending,
    required this.today,
    required this.thisMonth,
    required this.averageOrder,
  });

  factory RevenueDto.fromJson(Json json) => RevenueDto(
    delivered: _int(json['delivered']),
    pending: _int(json['pending']),
    today: _int(json['today']),
    thisMonth: _int(json['thisMonth']),
    averageOrder: _int(json['averageOrder']),
  );

  /// Delivered orders, TJS
  ///
  /// Example: `12500`.
  final int delivered;

  /// Not yet delivered, not cancelled
  ///
  /// Example: `3800`.
  final int pending;

  /// Orders placed today (not cancelled)
  ///
  /// Example: `950`.
  final int today;

  /// Orders placed this month (not cancelled)
  ///
  /// Example: `21000`.
  final int thisMonth;

  /// Average order (not cancelled)
  ///
  /// Example: `365`.
  final int averageOrder;

  Json toJson() => {
    'delivered': delivered,
    'pending': pending,
    'today': today,
    'thisMonth': thisMonth,
    'averageOrder': averageOrder,
  };
}

class StatusCountDto {
  const StatusCountDto({required this.status, required this.count});

  factory StatusCountDto.fromJson(Json json) => StatusCountDto(
    status: OrderStatus.fromJson(json['status']),
    count: _int(json['count']),
  );

  final OrderStatus status;

  /// Example: `12`.
  final int count;

  Json toJson() => {'status': status.value, 'count': count};
}

class DaySalesDto {
  const DaySalesDto({
    required this.date,
    required this.orders,
    required this.revenue,
  });

  factory DaySalesDto.fromJson(Json json) => DaySalesDto(
    date: json['date'] as String,
    orders: _int(json['orders']),
    revenue: _int(json['revenue']),
  );

  /// Example: `2026-12-16`.
  final String date;

  /// Example: `5`.
  final int orders;

  /// Example: `1800`.
  final int revenue;

  Json toJson() => {'date': date, 'orders': orders, 'revenue': revenue};
}

class TopProductDto {
  const TopProductDto({
    required this.productId,
    required this.name,
    required this.quantity,
    required this.revenue,
  });

  factory TopProductDto.fromJson(Json json) => TopProductDto(
    productId: _intOrNull(json['productId']),
    name: json['name'] as String,
    quantity: _int(json['quantity']),
    revenue: _int(json['revenue']),
  );

  /// Example: `6`.
  final int? productId;

  /// Example: `Шир 3,2%`.
  final String name;

  /// Example: `42`.
  final int quantity;

  /// Example: `462`.
  final int revenue;

  Json toJson() => {
    'productId': productId,
    'name': name,
    'quantity': quantity,
    'revenue': revenue,
  };
}

class LowStockDto {
  const LowStockDto({
    required this.id,
    required this.sku,
    required this.name,
    required this.stock,
  });

  factory LowStockDto.fromJson(Json json) => LowStockDto(
    id: _int(json['id']),
    sku: json['sku'] as String,
    name: json['name'] as String,
    stock: _int(json['stock']),
  );

  /// Example: `20`.
  final int id;

  /// Example: `halva-sunflower-350`.
  final String sku;

  /// Example: `Ҳалвои офтобпараст`.
  final String name;

  /// Example: `3`.
  final int stock;

  Json toJson() => {'id': id, 'sku': sku, 'name': name, 'stock': stock};
}

class DashboardDto {
  const DashboardDto({
    required this.totals,
    required this.revenue,
    required this.ordersByStatus,
    required this.salesByDay,
    required this.topProducts,
    required this.lowStock,
    required this.recentOrders,
  });

  factory DashboardDto.fromJson(Json json) => DashboardDto(
    totals: TotalsDto.fromJson(json['totals'] as Json),
    revenue: RevenueDto.fromJson(json['revenue'] as Json),
    ordersByStatus: [
      for (final e0 in json['ordersByStatus'] as List)
        StatusCountDto.fromJson(e0 as Json),
    ],
    salesByDay: [
      for (final e0 in json['salesByDay'] as List)
        DaySalesDto.fromJson(e0 as Json),
    ],
    topProducts: [
      for (final e0 in json['topProducts'] as List)
        TopProductDto.fromJson(e0 as Json),
    ],
    lowStock: [
      for (final e0 in json['lowStock'] as List)
        LowStockDto.fromJson(e0 as Json),
    ],
    recentOrders: [
      for (final e0 in json['recentOrders'] as List) Order.fromJson(e0 as Json),
    ],
  );

  final TotalsDto totals;

  final RevenueDto revenue;

  final List<StatusCountDto> ordersByStatus;

  /// One row per day, oldest first, days without orders included
  final List<DaySalesDto> salesByDay;

  /// Top 10 by quantity (not cancelled)
  final List<TopProductDto> topProducts;

  final List<LowStockDto> lowStock;

  /// Last 5 orders
  final List<Order> recentOrders;

  Json toJson() => {
    'totals': totals.toJson(),
    'revenue': revenue.toJson(),
    'ordersByStatus': [for (final e0 in ordersByStatus) e0.toJson()],
    'salesByDay': [for (final e0 in salesByDay) e0.toJson()],
    'topProducts': [for (final e0 in topProducts) e0.toJson()],
    'lowStock': [for (final e0 in lowStock) e0.toJson()],
    'recentOrders': [for (final e0 in recentOrders) e0.toJson()],
  };
}

class SalesTotalsDto {
  const SalesTotalsDto({
    required this.orders,
    required this.revenue,
    required this.items,
    required this.average,
    required this.customers,
    required this.delivered,
    required this.deliveredRevenue,
    required this.cancelled,
    required this.cancelledRevenue,
  });

  factory SalesTotalsDto.fromJson(Json json) => SalesTotalsDto(
    orders: _int(json['orders']),
    revenue: _int(json['revenue']),
    items: _int(json['items']),
    average: _int(json['average']),
    customers: _int(json['customers']),
    delivered: _int(json['delivered']),
    deliveredRevenue: _int(json['deliveredRevenue']),
    cancelled: _int(json['cancelled']),
    cancelledRevenue: _int(json['cancelledRevenue']),
  );

  /// Orders placed in the period, not cancelled
  ///
  /// Example: `42`.
  final int orders;

  /// Their sum, TJS
  ///
  /// Example: `15800`.
  final int revenue;

  /// Units sold
  ///
  /// Example: `230`.
  final int items;

  /// Average order, TJS
  ///
  /// Example: `376`.
  final int average;

  /// Different customers who bought
  ///
  /// Example: `31`.
  final int customers;

  /// Of the orders, delivered
  ///
  /// Example: `35`.
  final int delivered;

  /// Delivered, TJS
  ///
  /// Example: `13100`.
  final int deliveredRevenue;

  /// Cancelled in the period, not counted above
  ///
  /// Example: `3`.
  final int cancelled;

  /// Cancelled, TJS
  ///
  /// Example: `950`.
  final int cancelledRevenue;

  Json toJson() => {
    'orders': orders,
    'revenue': revenue,
    'items': items,
    'average': average,
    'customers': customers,
    'delivered': delivered,
    'deliveredRevenue': deliveredRevenue,
    'cancelled': cancelled,
    'cancelledRevenue': cancelledRevenue,
  };
}

class SalesDayDto {
  const SalesDayDto({
    required this.date,
    required this.orders,
    required this.items,
    required this.revenue,
  });

  factory SalesDayDto.fromJson(Json json) => SalesDayDto(
    date: json['date'] as String,
    orders: _int(json['orders']),
    items: _int(json['items']),
    revenue: _int(json['revenue']),
  );

  /// Day in shop time
  ///
  /// Example: `2026-12-20`.
  final String date;

  /// Example: `6`.
  final int orders;

  /// Units sold
  ///
  /// Example: `31`.
  final int items;

  /// TJS
  ///
  /// Example: `2140`.
  final int revenue;

  Json toJson() => {
    'date': date,
    'orders': orders,
    'items': items,
    'revenue': revenue,
  };
}

class SalesProductDto {
  const SalesProductDto({
    required this.productId,
    required this.name,
    required this.quantity,
    required this.revenue,
  });

  factory SalesProductDto.fromJson(Json json) => SalesProductDto(
    productId: _intOrNull(json['productId']),
    name: json['name'] as String,
    quantity: _int(json['quantity']),
    revenue: _int(json['revenue']),
  );

  /// Null when the product was deleted
  ///
  /// Example: `12`.
  final int? productId;

  /// Name on the orders
  ///
  /// Example: `Шир 3,2% 1 л`.
  final String name;

  /// Units sold
  ///
  /// Example: `40`.
  final int quantity;

  /// TJS
  ///
  /// Example: `520`.
  final int revenue;

  Json toJson() => {
    'productId': productId,
    'name': name,
    'quantity': quantity,
    'revenue': revenue,
  };
}

class SalesCategoryDto {
  const SalesCategoryDto({
    required this.categoryId,
    required this.name,
    required this.quantity,
    required this.revenue,
  });

  factory SalesCategoryDto.fromJson(Json json) => SalesCategoryDto(
    categoryId: _intOrNull(json['categoryId']),
    name: json['name'] as String?,
    quantity: _int(json['quantity']),
    revenue: _int(json['revenue']),
  );

  /// Null for deleted products
  ///
  /// Example: `2`.
  final int? categoryId;

  /// Example: `Маҳсулоти ширӣ`.
  final String? name;

  /// Units sold
  ///
  /// Example: `95`.
  final int quantity;

  /// TJS
  ///
  /// Example: `1480`.
  final int revenue;

  Json toJson() => {
    'categoryId': categoryId,
    'name': name,
    'quantity': quantity,
    'revenue': revenue,
  };
}

class SaleDto {
  const SaleDto({
    required this.id,
    required this.createdAt,
    required this.customerId,
    required this.customerName,
    required this.phone,
    required this.items,
    required this.total,
    required this.status,
  });

  factory SaleDto.fromJson(Json json) => SaleDto(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    customerId: _int(json['customerId']),
    customerName: json['customerName'] as String?,
    phone: json['phone'] as String?,
    items: _int(json['items']),
    total: _int(json['total']),
    status: OrderStatus.fromJson(json['status']),
  );

  /// Example: `57`.
  final int id;

  /// Example: `2026-12-20T09:05:00.000Z`.
  final DateTime createdAt;

  /// Example: `3`.
  final int customerId;

  /// Example: `Фирӯза Раҳимова`.
  final String? customerName;

  /// Example: `+992931112233`.
  final String? phone;

  /// Units in the order
  ///
  /// Example: `4`.
  final int items;

  /// TJS
  ///
  /// Example: `132`.
  final int total;

  final OrderStatus status;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'customerId': customerId,
    'customerName': customerName,
    'phone': phone,
    'items': items,
    'total': total,
    'status': status.value,
  };
}

class SalesReportDto {
  const SalesReportDto({
    required this.from,
    required this.to,
    required this.timeZone,
    required this.totals,
    required this.days,
    required this.products,
    required this.categories,
    required this.sales,
    required this.salesCount,
  });

  factory SalesReportDto.fromJson(Json json) => SalesReportDto(
    from: json['from'] as String,
    to: json['to'] as String,
    timeZone: json['timeZone'] as String,
    totals: SalesTotalsDto.fromJson(json['totals'] as Json),
    days: [
      for (final e0 in json['days'] as List) SalesDayDto.fromJson(e0 as Json),
    ],
    products: [
      for (final e0 in json['products'] as List)
        SalesProductDto.fromJson(e0 as Json),
    ],
    categories: [
      for (final e0 in json['categories'] as List)
        SalesCategoryDto.fromJson(e0 as Json),
    ],
    sales: [
      for (final e0 in json['sales'] as List) SaleDto.fromJson(e0 as Json),
    ],
    salesCount: _int(json['salesCount']),
  );

  /// Example: `2026-12-01`.
  final String from;

  /// Example: `2026-12-21`.
  final String to;

  /// Days are counted in this time zone
  ///
  /// Example: `Asia/Dushanbe`.
  final String timeZone;

  final SalesTotalsDto totals;

  /// Every day of the period, oldest first
  final List<SalesDayDto> days;

  /// Sold products, best first (up to 300)
  final List<SalesProductDto> products;

  /// Sold by category, best first
  final List<SalesCategoryDto> categories;

  /// Orders of the period, newest first (up to 500), cancelled too
  final List<SaleDto> sales;

  /// All orders of the period, cancelled too
  ///
  /// Example: `45`.
  final int salesCount;

  Json toJson() => {
    'from': from,
    'to': to,
    'timeZone': timeZone,
    'totals': totals.toJson(),
    'days': [for (final e0 in days) e0.toJson()],
    'products': [for (final e0 in products) e0.toJson()],
    'categories': [for (final e0 in categories) e0.toJson()],
    'sales': [for (final e0 in sales) e0.toJson()],
    'salesCount': salesCount,
  };
}

class CreateCategoryDto {
  const CreateCategoryDto({
    required this.slug,
    required this.nameTg,
    required this.nameRu,
    required this.nameEn,
    this.sortOrder,
  });

  factory CreateCategoryDto.fromJson(Json json) => CreateCategoryDto(
    slug: json['slug'] as String,
    nameTg: json['nameTg'] as String,
    nameRu: json['nameRu'] as String,
    nameEn: json['nameEn'] as String,
    sortOrder: _intOrNull(json['sortOrder']),
  );

  /// Lowercase letters, digits and dashes
  ///
  /// Example: `dairy`.
  final String slug;

  /// Example: `Маҳсулоти ширӣ`.
  final String nameTg;

  /// Example: `Молочные продукты`.
  final String nameRu;

  /// Example: `Dairy`.
  final String nameEn;

  /// Default: `0`. Example: `1`.
  final int? sortOrder;

  Json toJson() => {
    'slug': slug,
    'nameTg': nameTg,
    'nameRu': nameRu,
    'nameEn': nameEn,
    'sortOrder': ?sortOrder,
  };
}

class Category {
  const Category({
    required this.id,
    required this.createdAt,
    required this.updatedAt,
    required this.slug,
    required this.nameTg,
    required this.nameRu,
    required this.nameEn,
    required this.sortOrder,
  });

  factory Category.fromJson(Json json) => Category(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    updatedAt: _date(json['updatedAt']),
    slug: json['slug'] as String,
    nameTg: json['nameTg'] as String,
    nameRu: json['nameRu'] as String,
    nameEn: json['nameEn'] as String,
    sortOrder: _int(json['sortOrder']),
  );

  /// Example: `1`.
  final int id;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime createdAt;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime updatedAt;

  /// Unique short code used in URLs
  ///
  /// Example: `dairy`.
  final String slug;

  /// Name in Tajik
  ///
  /// Example: `Маҳсулоти ширӣ`.
  final String nameTg;

  /// Name in Russian
  ///
  /// Example: `Молочные продукты`.
  final String nameRu;

  /// Name in English
  ///
  /// Example: `Dairy`.
  final String nameEn;

  /// Display order, smaller comes first
  ///
  /// Example: `1`.
  final int sortOrder;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'updatedAt': updatedAt.toIso8601String(),
    'slug': slug,
    'nameTg': nameTg,
    'nameRu': nameRu,
    'nameEn': nameEn,
    'sortOrder': sortOrder,
  };
}

class CategoryWithCountDto {
  const CategoryWithCountDto({
    required this.id,
    required this.createdAt,
    required this.updatedAt,
    required this.slug,
    required this.nameTg,
    required this.nameRu,
    required this.nameEn,
    required this.sortOrder,
    required this.productCount,
  });

  factory CategoryWithCountDto.fromJson(Json json) => CategoryWithCountDto(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    updatedAt: _date(json['updatedAt']),
    slug: json['slug'] as String,
    nameTg: json['nameTg'] as String,
    nameRu: json['nameRu'] as String,
    nameEn: json['nameEn'] as String,
    sortOrder: _int(json['sortOrder']),
    productCount: _int(json['productCount']),
  );

  /// Example: `1`.
  final int id;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime createdAt;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime updatedAt;

  /// Unique short code used in URLs
  ///
  /// Example: `dairy`.
  final String slug;

  /// Name in Tajik
  ///
  /// Example: `Маҳсулоти ширӣ`.
  final String nameTg;

  /// Name in Russian
  ///
  /// Example: `Молочные продукты`.
  final String nameRu;

  /// Name in English
  ///
  /// Example: `Dairy`.
  final String nameEn;

  /// Display order, smaller comes first
  ///
  /// Example: `1`.
  final int sortOrder;

  /// Number of products in this category
  ///
  /// Example: `12`.
  final int productCount;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'updatedAt': updatedAt.toIso8601String(),
    'slug': slug,
    'nameTg': nameTg,
    'nameRu': nameRu,
    'nameEn': nameEn,
    'sortOrder': sortOrder,
    'productCount': productCount,
  };
}

class CategoryListDto {
  const CategoryListDto({required this.data, required this.meta});

  factory CategoryListDto.fromJson(Json json) => CategoryListDto(
    data: [
      for (final e0 in json['data'] as List)
        CategoryWithCountDto.fromJson(e0 as Json),
    ],
    meta: PageMetaDto.fromJson(json['meta'] as Json),
  );

  final List<CategoryWithCountDto> data;

  final PageMetaDto meta;

  Json toJson() => {
    'data': [for (final e0 in data) e0.toJson()],
    'meta': meta.toJson(),
  };
}

class UpdateCategoryDto {
  const UpdateCategoryDto({
    this.slug,
    this.nameTg,
    this.nameRu,
    this.nameEn,
    this.sortOrder,
  });

  factory UpdateCategoryDto.fromJson(Json json) => UpdateCategoryDto(
    slug: json['slug'] as String?,
    nameTg: json['nameTg'] as String?,
    nameRu: json['nameRu'] as String?,
    nameEn: json['nameEn'] as String?,
    sortOrder: _intOrNull(json['sortOrder']),
  );

  /// Lowercase letters, digits and dashes
  ///
  /// Example: `dairy`.
  final String? slug;

  /// Example: `Маҳсулоти ширӣ`.
  final String? nameTg;

  /// Example: `Молочные продукты`.
  final String? nameRu;

  /// Example: `Dairy`.
  final String? nameEn;

  /// Default: `0`. Example: `1`.
  final int? sortOrder;

  Json toJson() => {
    'slug': ?slug,
    'nameTg': ?nameTg,
    'nameRu': ?nameRu,
    'nameEn': ?nameEn,
    'sortOrder': ?sortOrder,
  };
}

class CreateProductDto {
  const CreateProductDto({
    required this.sku,
    required this.name,
    this.brand,
    this.size,
    required this.price,
    this.oldPrice,
    this.unit,
    this.imageUrl,
    this.stock,
    this.isActive,
    required this.categoryId,
  });

  factory CreateProductDto.fromJson(Json json) => CreateProductDto(
    sku: json['sku'] as String,
    name: json['name'] as String,
    brand: json['brand'] as String?,
    size: json['size'] as String?,
    price: _int(json['price']),
    oldPrice: _intOrNull(json['oldPrice']),
    unit: json['unit'] == null ? null : ProductUnit.fromJson(json['unit']),
    imageUrl: json['imageUrl'] as String?,
    stock: _intOrNull(json['stock']),
    isActive: json['isActive'] as bool?,
    categoryId: _int(json['categoryId']),
  );

  /// Example: `milk-nestle-1l`.
  final String sku;

  /// Example: `Шир 3,2%`.
  final String name;

  /// Example: `Nestle`.
  final String? brand;

  /// Example: `1 л`.
  final String? size;

  /// Price in TJS (somoni)
  ///
  /// Example: `11`.
  final int price;

  /// Example: `13`.
  final int? oldPrice;

  /// Default: `pc`.
  final ProductUnit? unit;

  /// Example: `https://example.com/milk.png`.
  final String? imageUrl;

  /// Default: `0`. Example: `50`.
  final int? stock;

  /// Default: `true`. Example: `true`.
  final bool? isActive;

  /// Category id
  ///
  /// Example: `1`.
  final int categoryId;

  Json toJson() => {
    'sku': sku,
    'name': name,
    'brand': ?brand,
    'size': ?size,
    'price': price,
    'oldPrice': oldPrice,
    'unit': ?unit?.value,
    'imageUrl': imageUrl,
    'stock': ?stock,
    'isActive': ?isActive,
    'categoryId': categoryId,
  };
}

class Product {
  const Product({
    required this.id,
    required this.createdAt,
    required this.updatedAt,
    required this.sku,
    required this.name,
    this.brand,
    this.size,
    required this.price,
    this.oldPrice,
    required this.unit,
    this.imageUrl,
    required this.stock,
    required this.isActive,
    required this.categoryId,
    this.category,
  });

  factory Product.fromJson(Json json) => Product(
    id: _int(json['id']),
    createdAt: _date(json['createdAt']),
    updatedAt: _date(json['updatedAt']),
    sku: json['sku'] as String,
    name: json['name'] as String,
    brand: json['brand'] as String?,
    size: json['size'] as String?,
    price: _int(json['price']),
    oldPrice: _intOrNull(json['oldPrice']),
    unit: ProductUnit.fromJson(json['unit']),
    imageUrl: json['imageUrl'] as String?,
    stock: _int(json['stock']),
    isActive: json['isActive'] as bool,
    categoryId: _int(json['categoryId']),
    category: json['category'] == null
        ? null
        : Category.fromJson(json['category'] as Json),
  );

  /// Example: `1`.
  final int id;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime createdAt;

  /// Example: `2026-12-16T10:00:00.000Z`.
  final DateTime updatedAt;

  /// Unique product code
  ///
  /// Example: `milk-nestle-1l`.
  final String sku;

  /// Example: `Шир 3,2%`.
  final String name;

  /// Example: `Nestle`.
  final String? brand;

  /// Pack size as printed on the label
  ///
  /// Example: `1 л`.
  final String? size;

  /// Price in TJS (somoni), per piece or per kg
  ///
  /// Example: `11`.
  final int price;

  /// Old price before discount
  ///
  /// Example: `13`.
  final int? oldPrice;

  /// Example: `pc`.
  final ProductUnit unit;

  /// Example: `https://example.com/milk.png`.
  final String? imageUrl;

  /// How many are in stock
  ///
  /// Example: `50`.
  final int stock;

  /// Hidden from the shop when false
  ///
  /// Example: `true`.
  final bool isActive;

  /// Example: `1`.
  final int categoryId;

  final Category? category;

  Json toJson() => {
    'id': id,
    'createdAt': createdAt.toIso8601String(),
    'updatedAt': updatedAt.toIso8601String(),
    'sku': sku,
    'name': name,
    'brand': ?brand,
    'size': ?size,
    'price': price,
    'oldPrice': oldPrice,
    'unit': unit.value,
    'imageUrl': imageUrl,
    'stock': stock,
    'isActive': isActive,
    'categoryId': categoryId,
    'category': ?category?.toJson(),
  };
}

class ProductListDto {
  const ProductListDto({required this.data, required this.meta});

  factory ProductListDto.fromJson(Json json) => ProductListDto(
    data: [for (final e0 in json['data'] as List) Product.fromJson(e0 as Json)],
    meta: PageMetaDto.fromJson(json['meta'] as Json),
  );

  final List<Product> data;

  final PageMetaDto meta;

  Json toJson() => {
    'data': [for (final e0 in data) e0.toJson()],
    'meta': meta.toJson(),
  };
}

class UpdateProductDto {
  const UpdateProductDto({
    this.sku,
    this.name,
    this.brand,
    this.size,
    this.price,
    this.oldPrice,
    this.unit,
    this.imageUrl,
    this.stock,
    this.isActive,
    this.categoryId,
  });

  factory UpdateProductDto.fromJson(Json json) => UpdateProductDto(
    sku: json['sku'] as String?,
    name: json['name'] as String?,
    brand: json['brand'] as String?,
    size: json['size'] as String?,
    price: _intOrNull(json['price']),
    oldPrice: _intOrNull(json['oldPrice']),
    unit: json['unit'] == null ? null : ProductUnit.fromJson(json['unit']),
    imageUrl: json['imageUrl'] as String?,
    stock: _intOrNull(json['stock']),
    isActive: json['isActive'] as bool?,
    categoryId: _intOrNull(json['categoryId']),
  );

  /// Example: `milk-nestle-1l`.
  final String? sku;

  /// Example: `Шир 3,2%`.
  final String? name;

  /// Example: `Nestle`.
  final String? brand;

  /// Example: `1 л`.
  final String? size;

  /// Price in TJS (somoni)
  ///
  /// Example: `11`.
  final int? price;

  /// Example: `13`.
  final int? oldPrice;

  /// Default: `pc`.
  final ProductUnit? unit;

  /// Example: `https://example.com/milk.png`.
  final String? imageUrl;

  /// Default: `0`. Example: `50`.
  final int? stock;

  /// Default: `true`. Example: `true`.
  final bool? isActive;

  /// Category id
  ///
  /// Example: `1`.
  final int? categoryId;

  Json toJson() => {
    'sku': ?sku,
    'name': ?name,
    'brand': ?brand,
    'size': ?size,
    'price': ?price,
    'oldPrice': oldPrice,
    'unit': ?unit?.value,
    'imageUrl': imageUrl,
    'stock': ?stock,
    'isActive': ?isActive,
    'categoryId': ?categoryId,
  };
}

class StockChangeDto {
  const StockChangeDto({required this.delta});

  factory StockChangeDto.fromJson(Json json) =>
      StockChangeDto(delta: _int(json['delta']));

  /// Positive adds to stock, negative takes away
  ///
  /// Example: `10`.
  final int delta;

  Json toJson() => {'delta': delta};
}

class CreateCustomerDto {
  const CreateCustomerDto({
    required this.fullName,
    required this.phone,
    this.email,
    this.address,
  });

  factory CreateCustomerDto.fromJson(Json json) => CreateCustomerDto(
    fullName: json['fullName'] as String,
    phone: json['phone'] as String,
    email: json['email'] as String?,
    address: json['address'] as String?,
  );

  /// Example: `Азиз Каримов`.
  final String fullName;

  /// Phone with country code
  ///
  /// Example: `+992931234567`.
  final String phone;

  /// Example: `aziz@example.com`.
  final String? email;

  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? address;

  Json toJson() => {
    'fullName': fullName,
    'phone': phone,
    'email': email,
    'address': address,
  };
}

class CustomerListDto {
  const CustomerListDto({required this.data, required this.meta});

  factory CustomerListDto.fromJson(Json json) => CustomerListDto(
    data: [
      for (final e0 in json['data'] as List) Customer.fromJson(e0 as Json),
    ],
    meta: PageMetaDto.fromJson(json['meta'] as Json),
  );

  final List<Customer> data;

  final PageMetaDto meta;

  Json toJson() => {
    'data': [for (final e0 in data) e0.toJson()],
    'meta': meta.toJson(),
  };
}

class UpdateCustomerDto {
  const UpdateCustomerDto({
    this.fullName,
    this.phone,
    this.email,
    this.address,
  });

  factory UpdateCustomerDto.fromJson(Json json) => UpdateCustomerDto(
    fullName: json['fullName'] as String?,
    phone: json['phone'] as String?,
    email: json['email'] as String?,
    address: json['address'] as String?,
  );

  /// Example: `Азиз Каримов`.
  final String? fullName;

  /// Phone with country code
  ///
  /// Example: `+992931234567`.
  final String? phone;

  /// Example: `aziz@example.com`.
  final String? email;

  /// Example: `Душанбе, хиёбони Рӯдакӣ 25, хонаи 12`.
  final String? address;

  Json toJson() => {
    'fullName': ?fullName,
    'phone': ?phone,
    'email': email,
    'address': address,
  };
}

/// Every call of the API, grouped like the backend's controllers.
class KorzinkaApi {
  KorzinkaApi(this.client);

  /// Sends the requests: server address, token, errors.
  final ApiClient client;

  /// System
  late final app = AppApi(client);

  /// Auth
  late final auth = AuthApi(client);

  /// Customer account
  late final account = AccountApi(client);

  /// Orders
  late final orders = OrdersApi(client);

  /// Admin: telegram
  late final telegram = TelegramApi(client);

  /// Admin: admins
  late final admins = AdminsApi(client);

  /// Admin: dashboard
  late final dashboard = DashboardApi(client);

  /// Admin: reports
  late final reports = ReportsApi(client);

  /// Categories
  late final categories = CategoriesApi(client);

  /// Products
  late final products = ProductsApi(client);

  /// Customers
  late final customers = CustomersApi(client);
}

class AppApi {
  AppApi(this._client);

  final ApiClient _client;

  /// API info
  ///
  /// `GET /`
  Future<Json> getInfo() async {
    final json = await _client.send('GET', '/');
    return json as Json;
  }

  /// Health check (used by Railway)
  ///
  /// `GET /health`
  Future<Json> health() async {
    final json = await _client.send('GET', '/health');
    return json as Json;
  }
}

class AuthApi {
  AuthApi(this._client);

  final ApiClient _client;

  /// Admin sign-in
  ///
  /// Returns a token. In Swagger press **Authorize** (top right) and paste the token to try admin routes.
  ///
  /// `POST /auth/login`
  Future<LoginResponseDto> login(LoginDto body) async {
    final json = await _client.send('POST', '/auth/login', body: body.toJson());
    return LoginResponseDto.fromJson(json as Json);
  }

  /// Who am I (the signed-in admin)
  ///
  /// `GET /auth/me` · needs the admin token
  Future<Admin> me() async {
    final json = await _client.send('GET', '/auth/me');
    return Admin.fromJson(json as Json);
  }

  /// Change my password
  ///
  /// `PATCH /auth/password` · needs the admin token
  Future<void> changePassword(ChangePasswordDto body) async {
    await _client.send('PATCH', '/auth/password', body: body.toJson());
  }
}

class AccountApi {
  AccountApi(this._client);

  final ApiClient _client;

  /// Customer sign-up
  ///
  /// Makes an account and signs in at once. Press **Authorize**, and paste `accessToken` under **customer**.
  ///
  /// `POST /account/register`
  Future<CustomerAuthResponseDto> register(RegisterDto body) async {
    final json = await _client.send(
      'POST',
      '/account/register',
      body: body.toJson(),
    );
    return CustomerAuthResponseDto.fromJson(json as Json);
  }

  /// Customer sign-in
  ///
  /// Phone and password. Returns a customer token.
  ///
  /// `POST /account/login`
  Future<CustomerAuthResponseDto> login(CustomerLoginDto body) async {
    final json = await _client.send(
      'POST',
      '/account/login',
      body: body.toJson(),
    );
    return CustomerAuthResponseDto.fromJson(json as Json);
  }

  /// My profile
  ///
  /// `GET /account/me` · needs the customer token
  Future<Customer> me() async {
    final json = await _client.send('GET', '/account/me');
    return Customer.fromJson(json as Json);
  }

  /// Change my name, phone, email or address
  ///
  /// `PATCH /account/me` · needs the customer token
  Future<Customer> updateMe(UpdateMeDto body) async {
    final json = await _client.send(
      'PATCH',
      '/account/me',
      body: body.toJson(),
    );
    return Customer.fromJson(json as Json);
  }

  /// Change my password
  ///
  /// `PATCH /account/password` · needs the customer token
  Future<void> changePassword(ChangePasswordDto body) async {
    await _client.send('PATCH', '/account/password', body: body.toJson());
  }

  /// My orders, newest first
  ///
  /// `GET /account/orders` · needs the customer token
  Future<List<Order>> myOrders() async {
    final json = await _client.send('GET', '/account/orders');
    return [for (final e0 in json as List) Order.fromJson(e0 as Json)];
  }

  /// Place an order as me
  ///
  /// Same as POST /orders, without customerId.
  ///
  /// `POST /account/orders` · needs the customer token
  Future<Order> placeOrder(PlaceMyOrderDto body) async {
    final json = await _client.send(
      'POST',
      '/account/orders',
      body: body.toJson(),
    );
    return Order.fromJson(json as Json);
  }
}

class OrdersApi {
  OrdersApi(this._client);

  final ApiClient _client;

  /// List orders
  ///
  /// `GET /orders` · needs the admin token
  ///
  /// * `page`: Page number, starts at 1
  /// * `limit`: Items per page
  Future<OrderListDto> findAll({
    int? page,
    int? limit,
    OrderStatus? status,
    int? customerId,
  }) async {
    final json = await _client.send(
      'GET',
      '/orders',
      query: {
        'page': page,
        'limit': limit,
        'status': status?.value,
        'customerId': customerId,
      },
    );
    return OrderListDto.fromJson(json as Json);
  }

  /// Place an order
  ///
  /// Checks stock, takes items from stock and counts the total.
  ///
  /// `POST /orders`
  Future<Order> create(CreateOrderDto body) async {
    final json = await _client.send('POST', '/orders', body: body.toJson());
    return Order.fromJson(json as Json);
  }

  /// Get an order with its items
  ///
  /// `GET /orders/{id}` · needs the admin token
  Future<Order> findOne(int id) async {
    final json = await _client.send('GET', '/orders/${id}');
    return Order.fromJson(json as Json);
  }

  /// Delete an order (new or cancelled only)
  ///
  /// `DELETE /orders/{id}` · needs the admin token
  Future<void> remove(int id) async {
    await _client.send('DELETE', '/orders/${id}');
  }

  /// Change address or note (new orders only)
  ///
  /// `PATCH /orders/{id}` · needs the admin token
  Future<Order> update(int id, UpdateOrderDto body) async {
    final json = await _client.send(
      'PATCH',
      '/orders/${id}',
      body: body.toJson(),
    );
    return Order.fromJson(json as Json);
  }

  /// Change order status
  ///
  /// new → confirmed → delivering → delivered. Cancelling returns the items to stock.
  ///
  /// `PATCH /orders/{id}/status` · needs the admin token
  Future<Order> updateStatus(int id, UpdateOrderStatusDto body) async {
    final json = await _client.send(
      'PATCH',
      '/orders/${id}/status',
      body: body.toJson(),
    );
    return Order.fromJson(json as Json);
  }
}

class TelegramApi {
  TelegramApi(this._client);

  final ApiClient _client;

  /// Do new orders come to my Telegram?
  ///
  /// `GET /admin/telegram` · needs the admin token
  Future<TelegramStatusDto> status() async {
    final json = await _client.send('GET', '/admin/telegram');
    return TelegramStatusDto.fromJson(json as Json);
  }

  /// Stop sending new orders to my Telegram
  ///
  /// `DELETE /admin/telegram` · needs the admin token
  Future<void> disconnect() async {
    await _client.send('DELETE', '/admin/telegram');
  }

  /// Connect my Telegram
  ///
  /// Returns a one-time link to the bot. Open it and press Start within 10 minutes, then ask for the status again.
  ///
  /// `POST /admin/telegram/link` · needs the admin token
  Future<TelegramLinkDto> link() async {
    final json = await _client.send('POST', '/admin/telegram/link');
    return TelegramLinkDto.fromJson(json as Json);
  }

  /// Send me a test message
  ///
  /// `POST /admin/telegram/test` · needs the admin token
  Future<void> test() async {
    await _client.send('POST', '/admin/telegram/test');
  }
}

class AdminsApi {
  AdminsApi(this._client);

  final ApiClient _client;

  /// List admins
  ///
  /// `GET /admin/admins` · needs the admin token
  ///
  /// * `page`: Page number, starts at 1
  /// * `limit`: Items per page
  Future<AdminListDto> findAll({int? page, int? limit}) async {
    final json = await _client.send(
      'GET',
      '/admin/admins',
      query: {'page': page, 'limit': limit},
    );
    return AdminListDto.fromJson(json as Json);
  }

  /// Add an admin (super admin only)
  ///
  /// `POST /admin/admins` · needs the admin token
  Future<Admin> create(CreateAdminDto body) async {
    final json = await _client.send(
      'POST',
      '/admin/admins',
      body: body.toJson(),
    );
    return Admin.fromJson(json as Json);
  }

  /// Get an admin
  ///
  /// `GET /admin/admins/{id}` · needs the admin token
  Future<Admin> findOne(int id) async {
    final json = await _client.send('GET', '/admin/admins/${id}');
    return Admin.fromJson(json as Json);
  }

  /// Delete an admin
  ///
  /// `DELETE /admin/admins/{id}` · needs the admin token
  Future<void> remove(int id) async {
    await _client.send('DELETE', '/admin/admins/${id}');
  }

  /// Change name, role, password, or block/unblock an admin
  ///
  /// `PATCH /admin/admins/{id}` · needs the admin token
  Future<Admin> update(int id, UpdateAdminDto body) async {
    final json = await _client.send(
      'PATCH',
      '/admin/admins/${id}',
      body: body.toJson(),
    );
    return Admin.fromJson(json as Json);
  }
}

class DashboardApi {
  DashboardApi(this._client);

  final ApiClient _client;

  /// Shop numbers for the admin home page
  ///
  /// Totals, revenue, orders by status, daily sales, top products, low stock, latest orders.
  ///
  /// `GET /admin/dashboard` · needs the admin token
  ///
  /// * `days`: Days for the sales chart
  /// * `lowStock`: Products with stock at or below this are "low"
  Future<DashboardDto> get({int? days, int? lowStock}) async {
    final json = await _client.send(
      'GET',
      '/admin/dashboard',
      query: {'days': days, 'lowStock': lowStock},
    );
    return DashboardDto.fromJson(json as Json);
  }
}

class ReportsApi {
  ReportsApi(this._client);

  final ApiClient _client;

  /// Every sale of a period
  ///
  /// Counts every order placed between from and to (shop days, both included): totals, each day, each product, each category, and the list of orders. Cancelled orders are listed, not counted.
  ///
  /// `GET /admin/reports/sales` · needs the admin token
  ///
  /// * `from`: First day, shop time (Asia/Dushanbe)
  /// * `to`: Last day, included. At most 366 days after from
  Future<SalesReportDto> sales({
    required String from,
    required String to,
  }) async {
    final json = await _client.send(
      'GET',
      '/admin/reports/sales',
      query: {'from': from, 'to': to},
    );
    return SalesReportDto.fromJson(json as Json);
  }
}

class CategoriesApi {
  CategoriesApi(this._client);

  final ApiClient _client;

  /// List categories with product counts
  ///
  /// `GET /categories`
  ///
  /// * `page`: Page number, starts at 1
  /// * `limit`: Items per page
  Future<CategoryListDto> findAll({int? page, int? limit}) async {
    final json = await _client.send(
      'GET',
      '/categories',
      query: {'page': page, 'limit': limit},
    );
    return CategoryListDto.fromJson(json as Json);
  }

  /// Create a category
  ///
  /// `POST /categories` · needs the admin token
  Future<Category> create(CreateCategoryDto body) async {
    final json = await _client.send('POST', '/categories', body: body.toJson());
    return Category.fromJson(json as Json);
  }

  /// Get a category by slug
  ///
  /// `GET /categories/slug/{slug}`
  Future<Category> findBySlug(String slug) async {
    final json = await _client.send(
      'GET',
      '/categories/slug/${Uri.encodeComponent(slug)}',
    );
    return Category.fromJson(json as Json);
  }

  /// Get a category by id
  ///
  /// `GET /categories/{id}`
  Future<Category> findOne(int id) async {
    final json = await _client.send('GET', '/categories/${id}');
    return Category.fromJson(json as Json);
  }

  /// Delete a category (only when it has no products)
  ///
  /// `DELETE /categories/{id}` · needs the admin token
  Future<void> remove(int id) async {
    await _client.send('DELETE', '/categories/${id}');
  }

  /// Update a category
  ///
  /// `PATCH /categories/{id}` · needs the admin token
  Future<Category> update(int id, UpdateCategoryDto body) async {
    final json = await _client.send(
      'PATCH',
      '/categories/${id}',
      body: body.toJson(),
    );
    return Category.fromJson(json as Json);
  }
}

class ProductsApi {
  ProductsApi(this._client);

  final ApiClient _client;

  /// List products with search, filters, sorting and pages
  ///
  /// `GET /products`
  ///
  /// * `page`: Page number, starts at 1
  /// * `limit`: Items per page
  /// * `search`: Search in name and brand
  /// * `category`: Category slug, instead of categoryId
  /// * `onSale`: Only products that have an old price
  /// * `inStock`: Only products with stock > 0
  /// * `includeInactive`: Include hidden products (default false)
  Future<ProductListDto> findAll({
    int? page,
    int? limit,
    String? search,
    int? categoryId,
    String? category,
    int? minPrice,
    int? maxPrice,
    bool? onSale,
    bool? inStock,
    bool? includeInactive,
    ProductSort? sort,
  }) async {
    final json = await _client.send(
      'GET',
      '/products',
      query: {
        'page': page,
        'limit': limit,
        'search': search,
        'categoryId': categoryId,
        'category': category,
        'minPrice': minPrice,
        'maxPrice': maxPrice,
        'onSale': onSale,
        'inStock': inStock,
        'includeInactive': includeInactive,
        'sort': sort?.value,
      },
    );
    return ProductListDto.fromJson(json as Json);
  }

  /// Create a product
  ///
  /// `POST /products` · needs the admin token
  Future<Product> create(CreateProductDto body) async {
    final json = await _client.send('POST', '/products', body: body.toJson());
    return Product.fromJson(json as Json);
  }

  /// Get a product by SKU
  ///
  /// `GET /products/sku/{sku}`
  Future<Product> findBySku(String sku) async {
    final json = await _client.send(
      'GET',
      '/products/sku/${Uri.encodeComponent(sku)}',
    );
    return Product.fromJson(json as Json);
  }

  /// Get a product by id
  ///
  /// `GET /products/{id}`
  Future<Product> findOne(int id) async {
    final json = await _client.send('GET', '/products/${id}');
    return Product.fromJson(json as Json);
  }

  /// Delete a product
  ///
  /// `DELETE /products/{id}` · needs the admin token
  Future<void> remove(int id) async {
    await _client.send('DELETE', '/products/${id}');
  }

  /// Update a product
  ///
  /// `PATCH /products/{id}` · needs the admin token
  Future<Product> update(int id, UpdateProductDto body) async {
    final json = await _client.send(
      'PATCH',
      '/products/${id}',
      body: body.toJson(),
    );
    return Product.fromJson(json as Json);
  }

  /// Add to or take from stock
  ///
  /// `PATCH /products/{id}/stock` · needs the admin token
  Future<Product> changeStock(int id, StockChangeDto body) async {
    final json = await _client.send(
      'PATCH',
      '/products/${id}/stock',
      body: body.toJson(),
    );
    return Product.fromJson(json as Json);
  }
}

class CustomersApi {
  CustomersApi(this._client);

  final ApiClient _client;

  /// List customers
  ///
  /// `GET /customers` · needs the admin token
  ///
  /// * `page`: Page number, starts at 1
  /// * `limit`: Items per page
  /// * `search`: Search in name, phone and email
  Future<CustomerListDto> findAll({
    int? page,
    int? limit,
    String? search,
  }) async {
    final json = await _client.send(
      'GET',
      '/customers',
      query: {'page': page, 'limit': limit, 'search': search},
    );
    return CustomerListDto.fromJson(json as Json);
  }

  /// Register a customer
  ///
  /// `POST /customers`
  Future<Customer> create(CreateCustomerDto body) async {
    final json = await _client.send('POST', '/customers', body: body.toJson());
    return Customer.fromJson(json as Json);
  }

  /// Get a customer
  ///
  /// `GET /customers/{id}` · needs the admin token
  Future<Customer> findOne(int id) async {
    final json = await _client.send('GET', '/customers/${id}');
    return Customer.fromJson(json as Json);
  }

  /// Delete a customer (only when they have no orders)
  ///
  /// `DELETE /customers/{id}` · needs the admin token
  Future<void> remove(int id) async {
    await _client.send('DELETE', '/customers/${id}');
  }

  /// Update a customer
  ///
  /// `PATCH /customers/{id}` · needs the admin token
  Future<Customer> update(int id, UpdateCustomerDto body) async {
    final json = await _client.send(
      'PATCH',
      '/customers/${id}',
      body: body.toJson(),
    );
    return Customer.fromJson(json as Json);
  }

  /// List one customer's orders
  ///
  /// `GET /customers/{id}/orders` · needs the admin token
  Future<List<Order>> findOrders(int id) async {
    final json = await _client.send('GET', '/customers/${id}/orders');
    return [for (final e0 in json as List) Order.fromJson(e0 as Json)];
  }
}
