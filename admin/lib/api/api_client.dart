import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

typedef Json = Map<String, dynamic>;

/// An error from the server, or no answer at all ([statusCode] 0).
class ApiException implements Exception {
  ApiException(this.statusCode, this.message);

  final int statusCode;
  final String message;

  @override
  String toString() => message;
}

/// Sends JSON requests to the API: server address, admin token, errors.
/// The calls themselves are generated from Swagger: see korzinka_api.g.dart.
class ApiClient {
  ApiClient({required String baseUrl, this.token, this.onUnauthorized})
      : baseUrl = baseUrl.replaceAll(RegExp(r'/+$'), '');

  final String baseUrl;
  String? token;

  /// Called when the server says the token is no longer good (401).
  final void Function()? onUnauthorized;

  final http.Client _http = http.Client();

  /// Sends one request and returns the decoded JSON answer (null when empty).
  /// Query values that are null or empty are left out.
  Future<Object?> send(String method, String path, {Map<String, Object?>? query, Object? body}) async {
    var uri = Uri.parse('$baseUrl$path');
    final params = <String, String>{
      for (final e in (query ?? const {}).entries)
        if (e.value != null && e.value.toString().isNotEmpty) e.key: e.value.toString(),
    };
    if (params.isNotEmpty) uri = uri.replace(queryParameters: params);

    final request = http.Request(method, uri)..headers['Accept'] = 'application/json';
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
      throw ApiException(0, 'Сервер ҷавоб намедиҳад. Интернет ва суроғаи серверро санҷед: $baseUrl');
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
    if (status == 429) return 'Аз ҳад зиёд пароли хато. 15 дақиқа баъд боз кӯшиш кунед.';
    final raw = data is Map ? data['message'] : null;
    final messages = raw is List ? raw.map((m) => '$m') : [if (raw != null) '$raw'];
    final text = messages.where((m) => m.isNotEmpty).map(inTajik).join('\n');
    return text.isNotEmpty ? text : 'Хатои сервер ($status)';
  }
}

/// The server speaks English, the staff read Tajik. A message that is not
/// listed here is shown as the server sent it.
String inTajik(String message) {
  for (final (pattern, tajik) in _messages) {
    final m = RegExp(pattern).firstMatch(message);
    if (m != null) return tajik.replaceAllMapped(RegExp(r'\{(\d)\}'), (g) => m[int.parse(g[1]!)] ?? '');
  }
  return message;
}

const _messages = [
  (r'^Not enough "(.+)": (\d+) left, (\d+) wanted$', 'Моли «{1}» намерасад: {2} мондааст, {3} лозим аст.'),
  (r'^Product \d+ is not available$', 'Яке аз молҳо дигар фурӯхта намешавад. Онро аз фармоиш хориҷ кунед.'),
  (r'^deliveryAddress is required', 'Суроғаи расониданро нависед.'),
  (r'^Cannot move from ', 'Ҳолати ин фармоиш аллакай иваз шудааст. Саҳифаро нав кунед.'),
  (r'^Category has (\d+) products', 'Дар ин категория {1} мол ҳаст. Аввал онҳоро ба категорияи дигар гузаронед.'),
  (r'^Category \d+ does not exist$', 'Ин категория дигар нест. Категорияи дигарро интихоб кунед.'),
  (r'^Customer has (\d+) orders and cannot be deleted$', 'Ин мизоҷ {1} фармоиш дорад, барои ҳамин нест намешавад.'),
  (r'^Phone already registered', 'Ин рақами телефон аллакай сабт шудааст.'),
  (r'^Already exists$', 'Чунин чиз аллакай ҳаст. Код, логин ё рақами дигарро нависед.'),
  (r'^Linked record exists or is missing$', 'Ин ба маълумоти дигар пайваст аст, барои ҳамин намешавад.'),
  (r'^Only new orders can be changed$', 'Танҳо фармоиши навро иваз кардан мумкин аст.'),
  (r'^Only new or cancelled orders can be deleted$', 'Танҳо фармоиши нав ё бекоршударо нест кардан мумкин аст.'),
  (r'^Stock cannot go below 0$', 'Захира аз 0 кам шуда наметавонад.'),
  (r'^There must be at least one active super admin$', 'Ақаллан як супер-админи фаъол бояд бошад.'),
  (r'^You cannot block yourself or change your own role$', 'Худро бастан ё нақши худро иваз кардан мумкин нест.'),
  (r'^You cannot delete yourself$', 'Ҳисоби худро нест кардан мумкин нест.'),
  (r'^Current password is wrong$', 'Пароли ҳозира нодуруст аст.'),
  (r'^Needs role: ', 'Барои ин амал ҳуқуқ надоред.'),
  (r'^TELEGRAM_BOT_TOKEN is not set', 'Дар сервер токени бот навишта нашудааст.'),
  (r'^Telegram does not accept the bot token$', 'Токени бот нодуруст аст. Аз @BotFather токени нав гиред.'),
  (r'^Telegram does not answer$', 'Telegram ҷавоб намедиҳад. Каме баъд боз кӯшиш кунед.'),
  (r'^Telegram is not connected$', 'Telegram пайваст нест.'),
  (r'^from must not be after to$', 'Санаи аввал набояд аз санаи охир дертар бошад.'),
  (r'^A report covers at most (\d+) days$', 'Ҳисобот на зиёда аз {1} рӯзро дар бар мегирад. Давраро кӯтоҳтар кунед.'),
  (r'^(from|to) (is not|must be) a day', 'Сана нодуруст аст.'),
  (r'^The bot is blocked in Telegram$', 'Бот дар Telegram баста шудааст. Онро аз нав пайваст кунед.'),
  (r'^phone must be ', 'Рақами телефон бояд 9-15 рақам бошад.'),
  (r'^email must be an email$', 'Email-и дуруст нависед.'),
  (r'^imageUrl must be a URL address$', 'Линки сурат нодуруст аст.'),
  (r'^(Order|Product|Customer|Category|Admin) .*not found$', 'Ин чиз ёфт нашуд. Шояд онро касе нест кардааст.'),
];
