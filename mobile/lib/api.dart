// Talks to the backend in ../backend. See ../API_GUIDE.md, section "Shop app" (web: src/api.ts).
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart' hide Category;

import 'models.dart';

/// Default server: `--dart-define=API_URL=https://...` at build time,
/// or change it in the app (Menu → Server address).
String defaultApiUrl() {
  const fromEnv = String.fromEnvironment('API_URL');
  if (fromEnv.isNotEmpty) return fromEnv.replaceAll(RegExp(r'/+$'), '');
  // The Android emulator reaches the computer's localhost at 10.0.2.2.
  if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
    return 'http://10.0.2.2:3000';
  }
  return 'http://localhost:3000';
}

class ApiError implements Exception {
  final int status;
  final String message;
  ApiError(this.status, this.message);
  @override
  String toString() => message;
}

class Api {
  final Dio _dio;

  Api(String baseUrl)
    : _dio = Dio(
        BaseOptions(
          baseUrl: baseUrl,
          connectTimeout: const Duration(seconds: 15),
          receiveTimeout: const Duration(seconds: 30),
          headers: {'Content-Type': 'application/json'},
        ),
      );

  String get baseUrl => _dio.options.baseUrl;
  set baseUrl(String v) =>
      _dio.options.baseUrl = v.replaceAll(RegExp(r'/+$'), '');

  Future<dynamic> _call(Future<Response> Function() req) async {
    try {
      return (await req()).data;
    } on DioException catch (e) {
      final res = e.response;
      if (res == null) throw ApiError(0, '$baseUrl: network error');
      final body = res.data;
      final msg = body is Map ? body['message'] : null;
      throw ApiError(
        res.statusCode ?? 0,
        msg is List
            ? msg.join('\n')
            : (msg?.toString() ?? 'HTTP ${res.statusCode}'),
      );
    }
  }

  Future<List<Map<String, dynamic>>> _all(
    String path, [
    Map<String, dynamic> q = const {},
  ]) async {
    final first = await _call(
      () => _dio.get(path, queryParameters: {...q, 'limit': 100, 'page': 1}),
    );
    final pages =
        ((first['meta'] as Map?)?['totalPages'] as num?)?.toInt() ?? 1;
    final rest = await Future.wait([
      for (var p = 2; p <= pages; p++)
        _call(
          () =>
              _dio.get(path, queryParameters: {...q, 'limit': 100, 'page': p}),
        ),
    ]);
    return [first, ...rest]
        .expand((b) => (b['data'] as List? ?? []))
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  /// Every category and every active product (web: loadCatalog).
  Future<({List<Category> categories, List<Product> products})>
  loadCatalog() async {
    final r = await Future.wait([
      _all('/categories'),
      _all('/products', {'sort': 'name'}),
    ]);
    final categories = r[0].map(Category.fromJson).toList()
      ..sort(
        (a, b) => a.sortOrder != b.sortOrder
            ? a.sortOrder - b.sortOrder
            : a.id - b.id,
      );
    final products = r[1]
        .map(Product.fromJson)
        .where((p) => p.isActive)
        .toList();
    return (categories: categories, products: products);
  }

  Future<Customer> createCustomer({
    required String fullName,
    required String phone,
    String? address,
  }) async {
    final b = await _call(
      () => _dio.post(
        '/customers',
        data: {
          'fullName': fullName,
          'phone': phone,
          if (address != null && address.isNotEmpty) 'address': address,
        },
      ),
    );
    return Customer.fromJson(Map<String, dynamic>.from(b as Map));
  }

  /// The server counts the prices and the total itself.
  Future<SavedOrder> placeOrder({
    required int customerId,
    required List<({int productId, int quantity})> items,
    String? deliveryAddress,
    String? note,
  }) async {
    final b = await _call(
      () => _dio.post(
        '/orders',
        data: {
          'customerId': customerId,
          'items': [
            for (final i in items)
              {'productId': i.productId, 'quantity': i.quantity},
          ],
          if (deliveryAddress != null && deliveryAddress.isNotEmpty)
            'deliveryAddress': deliveryAddress,
          if (note != null && note.isNotEmpty) 'note': note,
        },
      ),
    );
    return SavedOrder.fromJson(Map<String, dynamic>.from(b as Map));
  }
}


