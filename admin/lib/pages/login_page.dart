import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';

/// The way in, drawn like the poster at the shop's entrance.
class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _form = GlobalKey<FormState>();
  late final _url = TextEditingController(text: context.session.baseUrl);
  final _username = TextEditingController();
  final _password = TextEditingController();
  bool _hidePassword = true;
  bool _busy = false;
  bool _showServer = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _error = context.session.notice;
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.session.login(_url.text, _username.text, _password.text);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          _error = e.message;
          if (e.statusCode == 0) _showServer = true;
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Shop.railLight, Shop.rail, Shop.railDark],
              stops: [0, 0.25, 1],
            ),
          ),
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 400),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    _poster(),
                    const SizedBox(height: 13),
                    _sheet(context),
                  ]),
                ),
              ),
            ),
          ),
        ),
      );

  Widget _poster() => Material(
        color: Shop.red,
        elevation: 8,
        shadowColor: Colors.black,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(5), bottom: Radius.circular(2)),
        clipBehavior: Clip.antiAlias,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Padding(
            padding: EdgeInsets.fromLTRB(24, 26, 20, 24),
            child: Row(children: [
              Expanded(child: FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: ShopName(size: 56))),
              SizedBox(width: 12),
              Icon(Icons.shopping_basket_outlined, color: Colors.white, size: 46),
            ]),
          ),
          Container(
            color: Shop.band,
            padding: const EdgeInsets.symmetric(vertical: 9),
            child: Text(
              'Барои кормандони мағоза',
              textAlign: TextAlign.center,
              style: Shop.heading(20, color: const Color(0xFFB0160E)),
            ),
          ),
        ]),
      );

  Widget _sheet(BuildContext context) => Material(
        color: Shop.paper,
        elevation: 8,
        shadowColor: Colors.black,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(4),
          side: const BorderSide(color: Shop.red, width: 4),
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 16),
          child: Form(
            key: _form,
            child: AutofillGroup(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                TextFormField(
                  controller: _username,
                  decoration: const InputDecoration(labelText: 'Логин', prefixIcon: Icon(Icons.person_outline)),
                  autofillHints: const [AutofillHints.username],
                  textInputAction: TextInputAction.next,
                  autocorrect: false,
                  validator: requiredRule,
                ),
                const SizedBox(height: 14),
                TextFormField(
                  controller: _password,
                  obscureText: _hidePassword,
                  decoration: InputDecoration(
                    labelText: 'Парол',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(_hidePassword ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                      tooltip: _hidePassword ? 'Паролро нишон додан' : 'Паролро пинҳон кардан',
                      onPressed: () => setState(() => _hidePassword = !_hidePassword),
                    ),
                  ),
                  autofillHints: const [AutofillHints.password],
                  onFieldSubmitted: (_) => _submit(),
                  validator: requiredRule,
                ),
                if (_showServer) ...[
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _url,
                    decoration: const InputDecoration(
                      labelText: 'Суроғаи сервер',
                      helperText: 'Масалан: http://192.168.1.10:3000',
                      prefixIcon: Icon(Icons.dns_outlined),
                    ),
                    keyboardType: TextInputType.url,
                    validator: (v) {
                      final uri = Uri.tryParse((v ?? '').trim());
                      final ok = uri != null && (uri.scheme == 'http' || uri.scheme == 'https') && uri.host.isNotEmpty;
                      return ok ? null : 'Бо http:// ё https:// сар кунед';
                    },
                  ),
                ],
                if (_error != null) ...[const SizedBox(height: 16), FormError(_error!)],
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: _busy ? null : _submit,
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(58),
                    shape: Shop.leaf(17, 28),
                    textStyle: Shop.heading(22),
                  ),
                  child: _busy
                      ? const SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2.6, color: Colors.white),
                        )
                      : const Text('Даромадан'),
                ),
                const SizedBox(height: 6),
                if (!_showServer)
                  TextButton(
                    onPressed: () => setState(() => _showServer = true),
                    child: const Text('Суроғаи серверро иваз кардан'),
                  )
                else
                  const SizedBox(height: 8),
              ]),
            ),
          ),
        ),
      );
}
