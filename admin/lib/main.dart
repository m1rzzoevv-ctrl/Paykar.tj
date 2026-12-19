import 'package:flutter/material.dart';

import 'pages/home_shell.dart';
import 'pages/login_page.dart';
import 'session.dart';
import 'theme.dart';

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
            theme: shopTheme(),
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
}
