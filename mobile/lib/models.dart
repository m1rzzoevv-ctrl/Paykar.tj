// Data from the shop API (see ../API_GUIDE.md and web/src/api.ts).

int _int(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
int? _intOrNull(dynamic v) => v == null ? null : _int(v);
String _s(dynamic v) => v == null ? '' : '$v';
String? _sOrNull(dynamic v) => (v == null || '$v'.isEmpty) ? null : '$v';

class Category {
  final int id;
  final String slug;
  final String nameUz;
  final String nameRu;
  final String nameEn;
  final int sortOrder;

  const Category({
    required this.id,
    required this.slug,
    required this.nameUz,
    required this.nameRu,
    required this.nameEn,
    this.sortOrder = 0,
  });

  factory Category.fromJson(Map<String, dynamic> j) => Category(
        id: _int(j['id']),
        slug: _s(j['slug']),
        nameUz: _s(j['nameUz']),
        nameRu: _s(j['nameRu']),
        nameEn: _s(j['nameEn']),
        sortOrder: _int(j['sortOrder']),
      );
}

class Product {
  final int id;
  final String sku;
  final String name;
  final String brand;
  final String size;
  final int price; // whole UZS from the API
  final int? oldPrice;
  final String unit; // 'pc' or 'kg'
  final String? imageUrl;
  final int stock;
  final bool isActive;
  final int categoryId;

  const Product({
    required this.id,
    required this.sku,
    required this.name,
    this.brand = '',
    this.size = '',
    required this.price,
    this.oldPrice,
    this.unit = 'pc',
    this.imageUrl,
    required this.stock,
    this.isActive = true,
    required this.categoryId,
  });

  bool get sale => oldPrice != null && oldPrice! > price;

  factory Product.fromJson(Map<String, dynamic> j) => Product(
        id: _int(j['id']),
        sku: _s(j['sku']),
        name: _s(j['name']),
        brand: _s(j['brand']),
        size: _s(j['size']),
        price: _int(j['price']),
        oldPrice: _intOrNull(j['oldPrice']),
        unit: j['unit'] == 'kg' ? 'kg' : 'pc',
        imageUrl: _sOrNull(j['imageUrl']),
        stock: _int(j['stock']),
        isActive: j['isActive'] != false,
        categoryId: _int(j['categoryId']),
      );
}

class Customer {
  final int id;
  final String fullName;
  final String phone;
  final String? email;
  final String? address;

  const Customer({required this.id, required this.fullName, required this.phone, this.email, this.address});

  factory Customer.fromJson(Map<String, dynamic> j) => Customer(
        id: _int(j['id']),
        fullName: _s(j['fullName']),
        phone: _s(j['phone']),
        email: _sOrNull(j['email']),
        address: _sOrNull(j['address']),
      );

  Map<String, dynamic> toJson() => {'id': id, 'fullName': fullName, 'phone': phone, 'email': email, 'address': address};
}

class OrderItem {
  final int? productId;
  final String productName;
  final int price;
  final int quantity;
  final int lineTotal;

  const OrderItem({this.productId, required this.productName, required this.price, required this.quantity, required this.lineTotal});

  factory OrderItem.fromJson(Map<String, dynamic> j) => OrderItem(
        productId: _intOrNull(j['productId']),
        productName: _s(j['productName']),
        price: _int(j['price']),
        quantity: _int(j['quantity']),
        lineTotal: _int(j['lineTotal']),
      );

  Map<String, dynamic> toJson() =>
      {'productId': productId, 'productName': productName, 'price': price, 'quantity': quantity, 'lineTotal': lineTotal};
}

/// An order as the server returned it, plus what the receipt needs (web: SavedOrder).
class SavedOrder {
  final int id;
  final int customerId;
  final String status;
  final int total;
  final String deliveryAddress;
  final String? note;
  final List<OrderItem> items;
  final String? createdAt;
  // kept on the device
  final String pay;
  final int sub;
  final String customerName;
  final int savedAt;

  const SavedOrder({
    required this.id,
    required this.customerId,
    required this.status,
    required this.total,
    required this.deliveryAddress,
    this.note,
    required this.items,
    this.createdAt,
    this.pay = '',
    this.sub = 0,
    this.customerName = '',
    this.savedAt = 0,
  });

  factory SavedOrder.fromJson(Map<String, dynamic> j) => SavedOrder(
        id: _int(j['id']),
        customerId: _int(j['customerId']),
        status: _s(j['status']).isEmpty ? 'new' : _s(j['status']),
        total: _int(j['total']),
        deliveryAddress: _s(j['deliveryAddress']),
        note: _sOrNull(j['note']),
        items: ((j['items'] as List?) ?? []).map((e) => OrderItem.fromJson(Map<String, dynamic>.from(e as Map))).toList(),
        createdAt: _sOrNull(j['createdAt']),
        pay: _s(j['pay']),
        sub: _int(j['sub']),
        customerName: _s(j['customerName']),
        savedAt: _int(j['savedAt']),
      );

  SavedOrder withLocal({required String pay, required int sub, required String customerName, required int savedAt}) => SavedOrder(
        id: id,
        customerId: customerId,
        status: status,
        total: total,
        deliveryAddress: deliveryAddress,
        note: note,
        items: items,
        createdAt: createdAt,
        pay: pay,
        sub: sub,
        customerName: customerName,
        savedAt: savedAt,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'customerId': customerId,
        'status': status,
        'total': total,
        'deliveryAddress': deliveryAddress,
        'note': note,
        'items': items.map((e) => e.toJson()).toList(),
        'createdAt': createdAt,
        'pay': pay,
        'sub': sub,
        'customerName': customerName,
        'savedAt': savedAt,
      };
}
