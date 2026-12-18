import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

/// An error from the server, or no answer at all ([statusCode] 0).
class ApiException implements Exception {
  ApiException(this.statusCode, this.message);

  final int statusCode;
  final String message;

  @override
  String toString() => message;
}

/// Talks JSON to the Korzinka API. Adds the admin token to every call.
class ApiClient {
  ApiClient({required String baseUrl, this.token, this.onUnauthorized})
      : baseUrl = baseUrl.replaceAll(RegExp(r'/+$'), '');

  final String baseUrl;
  String? token;

  /// Called when the server says the token is no longer good (401).
  final void Function()? onUnauthorized;

  final http.Client _http = http.Client();

  Future<dynamic> get(String path, [Map<String, Object?>? query]) =>
      _send('GET', path, query: query);

  Future<dynamic> post(String path, Object? body) =>
      _send('POST', path, body: body);

  Future<dynamic> patch(String path, Object? body) =>
      _send('PATCH', path, body: body);

  Future<dynamic> delete(String path) => _send('DELETE', path);

  Future<dynamic> _send(
    String method,
    String path, {
    Map<String, Object?>? query,
    Object? body,
  }) async {
    var uri = Uri.parse('$baseUrl$path');
    final params = <String, String>{
      for (final e in (query ?? const {}).entries)
        if (e.value != null && e.value.toString().isNotEmpty)
          e.key: e.value.toString(),
    };
    if (params.isNotEmpty) uri = uri.replace(queryParameters: params);

    final request = http.Request(method, uri)
      ..headers['Accept'] = 'application/json';
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }

    final http.Response res;
    try {
      res = await http.Response.fromStream(
        await _http.send(request).timeout(const Duration(seconds: 20)),
      );
    } catch (_) {
      throw ApiException(0, 'Сервер ҷавоб намедиҳад: $baseUrl');
    }

    final text = utf8.decode(res.bodyBytes);
    Object? data;
    if (text.isNotEmpty) {
      try {
        data = jsonDecode(text);
      } catch (_) {
        data = text;
      }
    }

    if (res.statusCode >= 200 && res.statusCode < 300) return data;

    if (res.statusCode == 401 && token != null) onUnauthorized?.call();
    throw ApiException(res.statusCode, _messageOf(res.statusCode, data));
  }

  static String _messageOf(int status, Object? data) {
    final raw = data is Map ? data['message'] : null;
    final message = raw is List ? raw.join('\n') : raw?.toString();
    if (status == 429) return 'Аз ҳад зиёд пароли хато. 15 дақиқа баъд боз кӯшиш кунед.';
    if (status == 403) return 'Барои ин амал ҳуқуқ надоред.';
    if (message != null && message.isNotEmpty) return message;
    return 'Хатои сервер ($status)';
  }
}
