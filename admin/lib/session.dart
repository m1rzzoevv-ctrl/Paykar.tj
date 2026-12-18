import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'models.dart';

/// Server address used until the admin types another one on the sign-in page.
/// Build with `--dart-define=API_URL=https://...` to change it.
String get defaultApiUrl {
  const fromBuild = String.fromEnvironment('API_URL');
  if (fromBuild.isNotEmpty) return fromBuild;
  // The Android emulator reaches the computer it runs on at 10.0.2.2.
  if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) return 'http://10.0.2.2:3000';
  return 'http://localhost:3000';
}

/// Who is signed in, the server address and the token. Kept between app starts.
class Session extends ChangeNotifier {
  static const _kUrl = 'api_url';
  static const _kToken = 'token';

  String baseUrl = defaultApiUrl;
  Admin? admin;
  bool ready = false;

  /// Why the admin is on the sign-in page, if not by choice.
  String? notice;

  late ApiClient api = _client(null);

  ApiClient _client(String? token) =>
      ApiClient(baseUrl: baseUrl, token: token, onUnauthorized: _expired);

  /// On app start: sign back in with the saved token, if there is one.
  Future<void> restore() async {
    final prefs = await SharedPreferences.getInstance();
    baseUrl = prefs.getString(_kUrl) ?? defaultApiUrl;
    final token = prefs.getString(_kToken);
    api = _client(token);
    if (token != null) {
      try {
        admin = Admin.fromJson(await api.get('/auth/me'));
      } on ApiException catch (e) {
        if (e.statusCode == 401) {
          // The saved token is no longer good: forget it.
          await prefs.remove(_kToken);
          api = _client(null);
        } else {
          notice = e.message;
        }
      }
    }
    ready = true;
    notifyListeners();
  }

  Future<void> login(String url, String username, String password) async {
    baseUrl = url.trim().replaceAll(RegExp(r'/+$'), '');
    api = _client(null);
    final dynamic res;
    try {
      res = await api.post('/auth/login', {'username': username.trim(), 'password': password});
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        throw ApiException(401, 'Логин ё парол нодуруст, ё ҳисоб баста шудааст.');
      }
      rethrow;
    }
    final token = res['accessToken'] as String;
    api.token = token;
    admin = Admin.fromJson(res['admin']);
    notice = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kUrl, baseUrl);
    await prefs.setString(_kToken, token);
    notifyListeners();
  }

  Future<void> refreshMe() async {
    admin = Admin.fromJson(await api.get('/auth/me'));
    notifyListeners();
  }

  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kToken);
    api = _client(null);
    admin = null;
    notifyListeners();
  }

  void _expired() {
    if (admin == null) return;
    notice = 'Вақти даромад тамом шуд. Боз дароед.';
    logout();
  }
}

/// Gives every page the [Session]: `Session.of(context)`.
class SessionScope extends InheritedWidget {
  const SessionScope({super.key, required this.session, required super.child});

  final Session session;

  @override
  bool updateShouldNotify(SessionScope oldWidget) => session != oldWidget.session;
}

extension SessionOf on BuildContext {
  Session get session => getInheritedWidgetOfExactType<SessionScope>()!.session;
  ApiClient get api => session.api;
  Admin get me => session.admin!;
}
