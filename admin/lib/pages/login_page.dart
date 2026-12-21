import 'package:flutter/material.dart';

import '../api/api_client.dart';
import '../festive.dart';
import '../session.dart';
import '../theme.dart';
import '../widgets.dart';

/// The way in: one white plate on the shop's atlas cloth, like its front poster.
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
        backgroundColor: Shop.indigo,
        body: Stack(children: [
          // The shop's atlas cloth, as behind its front poster.
          const Positioned.fill(child: ExcludeSemantics(child: CustomPaint(painter: AtlasPainter(1)))),
          // New Year snow over the cloth, behind the form.
          if (newYearSeason() && context.session.snow) const Positioned.fill(child: Snowfall(seed: 11, edge: true, density: 1.3)),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(20),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: _plate(context),
                ),
              ),
            ),
          ),
        ]),
      );

  Widget _plate(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(Shop.card),
          border: Border.all(color: Shop.saffron, width: 4),
          boxShadow: const [BoxShadow(color: Color(0x5517163F), offset: Offset(0, 18), blurRadius: 48)],
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(26, 28, 26, 14),
          child: Form(
            key: _form,
            child: AutofillGroup(
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                const Row(children: [
                  ShopLogo(size: 48),
                  SizedBox(width: 12),
                  Expanded(
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.centerLeft,
                      child: ShopName(size: 36, color: Shop.indigo, tjColor: Shop.saffronDeep),
                    ),
                  ),
                ]),
                const SizedBox(height: 18),
                Text('Панели кормандон', style: Shop.title(22)),
                const SizedBox(height: 6),
                const Text(
                  'Логин ва пароли худро нависед. Онҳоро сардори мағоза медиҳад.',
                  style: TextStyle(fontSize: 15, height: 1.4, color: Shop.dim),
                ),
                const SizedBox(height: 22),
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
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: _busy ? null : _submit,
                  style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(54),
                    textStyle: Shop.title(18),
                  ),
                  child: _busy
                      ? const SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2.6, color: Shop.indigo),
                        )
                      : const Text('Даромадан'),
                ),
                const SizedBox(height: 8),
                if (!_showServer)
                  TextButton.icon(
                    onPressed: () => setState(() => _showServer = true),
                    style: TextButton.styleFrom(foregroundColor: Shop.dim),
                    icon: const Icon(Icons.dns_outlined, size: 18),
                    label: const Text('Сервери дигар'),
                  )
                else
                  const SizedBox(height: 8),
              ]),
            ),
          ),
        ),
      );
}
