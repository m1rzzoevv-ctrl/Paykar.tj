import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:paykar_admin/api/api_client.dart';
import 'package:paykar_admin/models.dart';
import 'package:paykar_admin/pages/telegram_card.dart';
import 'package:paykar_admin/session.dart';
import 'package:paykar_admin/theme.dart';

/// A server that knows only /admin/telegram.
class _Server extends ApiClient {
  _Server() : super(baseUrl: 'http://test');

  bool configured = true;
  String? account;
  Duration linkLives = const Duration(minutes: 10);
  ApiException? fail;
  final calls = <String>[];

  @override
  Future<Object?> send(String method, String path, {Map<String, Object?>? query, Object? body}) async {
    final call = '$method ${path.replaceFirst('/admin/telegram', '')}'.trim();
    calls.add(call);
    final error = fail;
    if (error != null && method != 'GET') throw error;
    if (call == 'DELETE') account = null;
    return switch (call) {
      'GET' => {'configured': configured, 'connected': account != null, 'account': account},
      'POST /link' => {
          'url': 'https://t.me/shop_bot?start=abc',
          'expiresAt': DateTime.now().add(linkLives).toUtc().toIso8601String(),
        },
      _ => null,
    };
  }
}

void main() {
  late _Server server;
  late List<Uri> opened;

  Future<void> show(WidgetTester tester) async {
    opened = [];
    final session = Session()..api = KorzinkaApi(server);
    await tester.pumpWidget(SessionScope(
      session: session,
      child: MaterialApp(
        theme: shopTheme(),
        home: Scaffold(
          body: SingleChildScrollView(
            child: TelegramCard(openLink: (link) async {
              opened.add(link);
              return true;
            }),
          ),
        ),
      ),
    ));
    await tester.pump();
  }

  setUp(() => server = _Server());

  testWidgets('connects: link, Start in Telegram, then the card notices by itself', (tester) async {
    await show(tester);
    await tester.tap(find.text('Telegram-ро пайваст кардан'));
    await tester.pump();
    await tester.tap(find.text('Telegram-ро кушодан'));
    expect(opened, [Uri.parse('https://t.me/shop_bot?start=abc')]);

    await tester.pump(const Duration(seconds: 3));
    expect(find.textContaining('Пайваст аст'), findsNothing);
    server.account = '@aziz';
    await tester.pump(const Duration(seconds: 3));
    await tester.pump();
    expect(find.text('Пайваст аст: @aziz'), findsOneWidget);

    // Connected: it stops asking.
    final asked = server.calls.length;
    await tester.pump(const Duration(seconds: 30));
    expect(server.calls.length, asked);
  });

  testWidgets('stops asking when cancelled, expired or closed', (tester) async {
    await show(tester);
    await tester.tap(find.text('Telegram-ро пайваст кардан'));
    await tester.pump();
    await tester.tap(find.text('Бекор'));
    await tester.pump();
    var asked = server.calls.length;
    await tester.pump(const Duration(seconds: 10));
    expect(server.calls.length, asked);

    server.linkLives = const Duration(seconds: -1);
    await tester.tap(find.text('Telegram-ро пайваст кардан'));
    await tester.pump(const Duration(seconds: 3));
    await tester.pump();
    expect(find.text('Вақти линк гузашт. Аз нав пайваст кунед.'), findsOneWidget);
    expect(find.text('Telegram-ро пайваст кардан'), findsOneWidget);

    server.linkLives = const Duration(minutes: 10);
    await tester.tap(find.text('Telegram-ро пайваст кардан'));
    await tester.pump();
    // Leaving the page: a timer left behind would fail this test.
    await tester.pumpWidget(const SizedBox());
    asked = server.calls.length;
    await tester.pump(const Duration(seconds: 10));
    expect(server.calls.length, asked);
  });

  testWidgets('test message, a blocked bot, and disconnecting', (tester) async {
    server.account = '@aziz';
    await show(tester);
    await tester.tap(find.text('Хабари санҷишӣ'));
    await tester.pump();
    expect(server.calls.last, 'POST /test');

    // Blocked in Telegram: the server has forgotten the chat, the card follows.
    server
      ..account = null
      ..fail = ApiException(409, inTajik('The bot is blocked in Telegram'));
    await tester.tap(find.text('Хабари санҷишӣ'));
    await tester.pumpAndSettle();
    expect(find.textContaining('баста шудааст'), findsOneWidget);
    expect(find.text('Telegram-ро пайваст кардан'), findsOneWidget);

    server
      ..account = '@aziz'
      ..fail = null;
    await show(tester);
    await tester.pumpWidget(const SizedBox());
    await show(tester);
    await tester.tap(find.text('Қатъ кардан'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Қатъ кардан'));
    await tester.pumpAndSettle();
    expect(server.calls, contains('DELETE'));
    expect(find.text('Telegram-ро пайваст кардан'), findsOneWidget);
  });

  testWidgets('says so when the server has no bot', (tester) async {
    server.configured = false;
    await show(tester);
    expect(find.text('Бот ҳоло омода нест'), findsOneWidget);
    expect(find.byType(FilledButton), findsNothing);
  });
}
