// Paykar.tj: the 3D supermarket as a mobile app — the same store as the website (../web).
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'store.dart';
import 'ui/checkout.dart';
import 'ui/hud.dart';
import 'ui/kit.dart';
import 'ui/panels.dart';
import 'ui/title.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
  final store = await Store.load();
  runApp(ChangeNotifierProvider.value(value: store, child: const PaykarApp()));
}

class PaykarApp extends StatelessWidget {
  const PaykarApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Paykar.tj',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: K.red, primary: K.red, surface: K.paper),
        fontFamily: 'Rubik',
        textSelectionTheme: const TextSelectionThemeData(cursorColor: K.red),
      ),
      home: const ShopScreen(),
    );
  } 
}

class ShopScreen extends StatefulWidget {
  const ShopScreen({super.key});
  @override
  State<ShopScreen> createState() => _ShopScreenState();
}

class _ShopScreenState extends State<ShopScreen> {
  late final ShopApp app;
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    app = ShopApp(context.read<Store>());
  }

  @override
  void dispose() {
    app.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF171413),
      resizeToAvoidBottomInset: false,
      body: Focus(
        focusNode: _focus,
        autofocus: true,
        onKeyEvent: (node, e) => app.key(e) ? KeyEventResult.handled : KeyEventResult.ignored,
        child: ListenableBuilder(
          listenable: Listenable.merge([app, app.store]),
          builder: (context, _) {
            final view = app.view;
            return LayoutBuilder(builder: (context, c) {
              app.viewSize = c.biggest;
              return Stack(
                children: [
                  // the store
                  Positioned.fill(child: RepaintBoundary(child: app.world.threeJs.build())),
                  // touch: stick, look, tap a product
                  Positioned.fill(
                    child: Listener(
                      behavior: HitTestBehavior.translucent,
                      onPointerDown: (e) {
                        _focus.requestFocus();
                        app.pointerDown(e.pointer, e.localPosition);
                      },
                      onPointerMove: (e) => app.pointerMove(e.pointer, e.localPosition),
                      onPointerUp: (e) => app.pointerUp(e.pointer, e.localPosition),
                      onPointerCancel: (e) => app.pointerUp(e.pointer, e.localPosition, cancel: true),
                    ),
                  ),
                  if (app.state == AppState.walk && view == null) Positioned.fill(child: Hud(app)),
                  // dim the store behind a panel
                  if (view != null)
                    Positioned.fill(
                      child: GestureDetector(
                        onTap: app.close,
                        child: ColoredBox(color: view == PanelName.receipt ? const Color(0xB81C120E) : const Color(0x471C120E)),
                      ),
                    ),
                  if (view != null) Positioned.fill(child: _panel(view)),
                  if (app.state == AppState.loading || app.state == AppState.title) Positioned.fill(child: TitleScreen(app)),
                  if (app.state == AppState.error) Positioned.fill(child: ErrorScreen(app)),
                  Positioned(
                    left: 12,
                    right: 12,
                    top: MediaQuery.paddingOf(context).top + 96,
                    child: IgnorePointer(child: Center(child: ToastView(app.toasts))),
                  ),
                ],
              );
            });
          },
        ),
      ),
    );
  }

  Widget _panel(PanelName v) => switch (v) {
        PanelName.basket => BasketPanel(app),
        PanelName.search => SearchPanel(app),
        PanelName.map => MapPanel(app),
        PanelName.menu => MenuPanel(app),
        PanelName.till => TillPanel(app),
        PanelName.receipt => ReceiptPanel(app),
      };
}
