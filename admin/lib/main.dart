import 'package:flutter/material.dart';

import 'pages/home_shell.dart';
import 'pages/login_page.dart';
import 'session.dart';

void main() {
  final session = Session()..restore();
  runApp(PaykarAdminApp(session: session));
}

class PaykarAdminApp extends StatelessWidget {
  const PaykarAdminApp({super.key, required this.session});

  final Session session;

  @override
  Widget build(BuildContext context) {
    return SessionScope(
      session: session,
      child: ListenableBuilder(
        listenable: session,
        builder: (context, _) {
          final signedIn = session.admin != null;
          return MaterialApp(
            // A new key on sign-in and sign-out drops every open page.
            key: ValueKey(signedIn ? session.admin!.id : 0),
            title: 'Paykar.tj — Админ',
            debugShowCheckedModeBanner: false,
            theme: _theme(Brightness.light),
            darkTheme: _theme(Brightness.dark),
            home: !session.ready
                ? const Scaffold(body: Center(child: CircularProgressIndicator()))
                : signedIn
                    ? const HomeShell()
                    : const LoginPage(),
          );
        },
      ),
    );
  }

  static ThemeData _theme(Brightness brightness) => ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF1B8A4B), brightness: brightness),
        inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder()),
        cardTheme: const CardThemeData(margin: EdgeInsets.zero),
      );
}
