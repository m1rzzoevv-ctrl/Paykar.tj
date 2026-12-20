// The till and the receipt (web: src/ui/checkout.ts and the .till / .receipt styles).
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../api.dart';
import '../app.dart';
import '../i18n.dart';
import '../models.dart';
import '../sound.dart';
import 'icons.dart';
import 'kit.dart';
import 'panels.dart';

final _phoneRe = RegExp(r'^\+?[0-9]{9,15}$');

// ------------------------------------------------------------------ till
class TillPanel extends StatefulWidget {
  final ShopApp app;
  const TillPanel(this.app, {super.key});
  @override
  State<TillPanel> createState() => _TillPanelState();
}

class _TillPanelState extends State<TillPanel> {
  int _run = 0;
  int _scanned = 0;
  final List<({Product p, int q})> _belt = [];
  bool _ready = false;
  bool _busy = false;
  late bool _editing;
  String _err = '';
  final _scroll = ScrollController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  final _note = TextEditingController();
  late int _cartSig;

  ShopApp get app => widget.app;

  @override
  void initState() {
    super.initState();
    _cartSig = _sig();
    app.store.addListener(_onStore);
    _scan();
  }

  int _sig() => Object.hashAll(app.store.cart.entries.map((e) => Object.hash(e.key, e.value)));

  void _onStore() {
    // the basket changed while the till was open: scan again
    final sig = _sig();
    if (sig != _cartSig && !_busy) {
      _cartSig = sig;
      _scan();
    }
  }

  @override
  void dispose() {
    app.store.removeListener(_onStore);
    _scroll.dispose();
    for (final c in [_name, _phone, _address, _note]) {
      c.dispose();
    }
    super.dispose();
  }

  // Called each time the till opens: scan the basket item by item.
  void _scan() {
    final run = ++_run;
    _scanned = 0;
    _ready = false;
    _busy = false;
    _editing = app.store.customer == null;
    _err = '';
    _belt.clear();
    final lines = app.store.lines;
    if (mounted) setState(() {});
    if (lines.isEmpty) return;
    var i = 0;
    void tick() {
      if (run != _run || !mounted) return;
      if (i >= lines.length) {
        setState(() => _ready = true);
        _fillForm();
        return;
      }
      final l = lines[i++];
      _scanned += l.p.price * l.q;
      sfx.beep();
      setState(() => _belt.add(l));
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
      });
      Timer(Duration(milliseconds: math.max(120, 520 - lines.length * 25)), tick);
    }

    Timer(const Duration(milliseconds: 350), tick);
  }

  void _fillForm() {
    final c = app.store.customer;
    if (c != null && _name.text.isEmpty) {
      _name.text = c.fullName;
      _phone.text = c.phone;
    }
    if (_address.text.isEmpty) _address.text = c?.address ?? '';
  }

  void _fail(String msg) {
    setState(() => _err = msg);
    sfx.deny();
  }

  Future<void> _submit(String method) async {
    if (!_ready || _busy) return;
    final s = app.store;
    final name = _name.text.trim();
    final phone = _phone.text.replaceAll(RegExp(r'[\s()-]'), '');
    final address = _address.text.trim();
    if (name.isEmpty) return _fail(s.t('till.errName'));
    if (!_phoneRe.hasMatch(phone)) return _fail(s.t('till.errPhone'));
    if (address.isEmpty) return _fail(s.t('till.errAddress'));
    setState(() {
      _err = '';
      _busy = true;
    });
    app.tillBusy = true;
    final lines = s.lines;
    final sub = s.sums.sub;
    try {
      var customer = await _customerFor(name, phone, address);
      Future<SavedOrder> send() => s.api.placeOrder(
            customerId: customer.id,
            items: [for (final l in lines) (productId: l.p.id, quantity: l.q)],
            deliveryAddress: address,
            note: [s.t('pay.$method'), _note.text.trim()].where((e) => e.isNotEmpty).join(' · '),
          );
      SavedOrder order;
      try {
        order = await send();
      } on ApiError catch (e) {
        // the saved customer no longer exists on the server (database was reset): register again
        if ((e.status == 400 || e.status == 404) && RegExp(r'customer \d+ (does not exist|not found)', caseSensitive: false).hasMatch(e.message)) {
          s.forgetKnown(customer.id);
          s.setCustomer(null);
          customer = await _customerFor(name, phone, address, fresh: true);
          order = await send();
        } else {
          rethrow;
        }
      }
      sfx.cash();
      final saved = order.withLocal(pay: s.t('pay.$method'), sub: sub, customerName: customer.fullName, savedAt: DateTime.now().millisecondsSinceEpoch);
      s.addOrder(saved);
      _busy = false;
      app.tillBusy = false;
      _note.clear();
      _cartSig = 0;
      s.clear();
      app.showReceipt(saved);
    } catch (e) {
      _busy = false;
      app.tillBusy = false;
      final msg = e is ApiError ? (e.status == 409 && RegExp('phone', caseSensitive: false).hasMatch(e.message) ? s.t('till.errTaken') : e.message) : '$e';
      if (mounted) _fail(msg);
    }
  }

  Future<Customer> _customerFor(String name, String phone, String address, {bool fresh = false}) async {
    final s = app.store;
    final digits = phone.replaceAll(RegExp(r'\D'), '');
    final c = s.customer;
    if (!fresh && c != null && c.phone.replaceAll(RegExp(r'\D'), '') == digits) return c;
    final known = fresh ? null : s.findKnown(phone);
    if (known != null) {
      s.setCustomer(known);
      return known;
    }
    final made = await s.api.createCustomer(fullName: name, phone: phone, address: address);
    s.setCustomer(made);
    return made;
  }

  @override
  Widget build(BuildContext context) {
    final s = app.store;
    final lines = s.lines;
    final bottom = MediaQuery.paddingOf(context).bottom;
    final h = MediaQuery.sizeOf(context).height;
    final step = _busy
        ? s.t('till.sending')
        : _ready
            ? s.t('till.ready')
            : s.count > 0
                ? s.t('till.scanning')
                : s.t('hud.tillEmpty');
    final light = rb(15, color: K.onRail);
    return Drawer2(
      color: K.rail,
      child: DefaultTextStyle(
        style: rb(16, color: K.onRail),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          PanelHead(app, s.t('till.title'), sub: _belt.isEmpty ? null : '${_belt.length} / ${lines.length}', color: Colors.transparent),
          Container(
            constraints: BoxConstraints(minHeight: 60, maxHeight: h * (_ready ? 0.22 : 0.38)),
            margin: const EdgeInsets.symmetric(horizontal: 14),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(color: const Color(0xFF232226), borderRadius: BorderRadius.circular(8)),
            child: ListView(
              controller: _scroll,
              shrinkWrap: true,
              children: [
                for (final l in _belt)
                  Container(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: Color(0x26FFFFFF)))),
                    child: Row(children: [
                      ProductPic(s, l.p, size: 40),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(l.p.name, style: light),
                          Text('${l.q} × ${money(l.p.price)}', style: rb(13, color: K.onRail.withValues(alpha: 0.7))),
                        ]),
                      ),
                      Text(money(l.p.price * l.q), style: rb(15, w: 700, color: K.onRail)),
                    ]),
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 12, 18, 0),
            child: Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
              Text(s.t('till.total'), style: rb(18, color: K.onRail)),
              const Spacer(),
              Price(s, _scanned, size: 36, color: K.band, unitColor: K.onRail),
            ]),
          ),
          Padding(padding: const EdgeInsets.fromLTRB(18, 8, 18, 8), child: Text(step, style: rb(15, color: K.onRail.withValues(alpha: 0.85)))),
          Expanded(
            child: !_ready
                ? const SizedBox.shrink()
                : ListView(padding: const EdgeInsets.fromLTRB(18, 0, 18, 10), children: [
                    Text(s.t('till.who'), style: rb(18, w: 700, italic: true, color: K.onRail)),
                    const SizedBox(height: 8),
                    if (s.customer != null && !_editing)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        decoration: BoxDecoration(color: const Color(0x14FFFFFF), borderRadius: BorderRadius.circular(12)),
                        child: Row(children: [
                          const Ico('user', color: K.onRail),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(s.customer!.fullName, style: rb(16, w: 700, color: K.onRail)),
                              Text(s.customer!.phone, style: light),
                            ]),
                          ),
                          LinkBtn(s.t('till.change'), color: K.band, onTap: () => setState(() => _editing = true)),
                        ]),
                      )
                    else ...[
                      _field(s.t('till.name'), _name),
                      _field(s.t('till.phone'), _phone, hint: '+998 90 123 45 67', type: TextInputType.phone),
                    ],
                    _field(s.t('till.address'), _address),
                    _field(s.t('till.note'), _note),
                    const SizedBox(height: 10),
                    Text(s.t('till.payWith'), style: rb(18, w: 700, italic: true, color: K.onRail)),
                    const SizedBox(height: 8),
                    Row(children: [
                      for (final (m, icon) in const [('cash', 'cash'), ('card', 'card'), ('qr', 'qr')]) ...[
                        if (m != 'cash') const SizedBox(width: 10),
                        Expanded(
                          child: GestureDetector(
                            onTap: () => _submit(m),
                            child: Container(
                              constraints: const BoxConstraints(minHeight: 84),
                              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 10),
                              decoration: BoxDecoration(color: _busy ? const Color(0xFF6B6460) : K.red, borderRadius: corners(14, 22)),
                              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                Ico(icon, size: 30, color: Colors.white),
                                const SizedBox(height: 6),
                                Text(s.t('pay.$m'), textAlign: TextAlign.center, style: rb(16, w: 700, italic: true, color: Colors.white, height: 1.1)),
                              ]),
                            ),
                          ),
                        ),
                      ],
                    ]),
                    if (_err.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_err, style: rb(16, w: 500, color: const Color(0xFFFFB3A8)))),
                  ]),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(18, 10, 18, 10 + bottom),
            child: Text(s.t('till.demo'), style: rb(13, color: K.onRail.withValues(alpha: 0.7))),
          ),
        ]),
      ),
    );
  }

  Widget _field(String label, TextEditingController c, {String? hint, TextInputType? type}) => Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: rb(14, color: K.onRail)),
          const SizedBox(height: 4),
          TextField(
            controller: c,
            keyboardType: type,
            style: rb(16),
            decoration: InputDecoration(
              isDense: true,
              filled: true,
              fillColor: Colors.white,
              hintText: hint,
              hintStyle: rb(16, color: K.dim),
              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFF8D8071), width: 1.5)),
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: Color(0xFF8D8071), width: 1.5)),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: const BorderSide(color: K.ink, width: 2.5)),
            ),
          ),
        ]),
      );
}

// ------------------------------------------------------------------ receipt
const _till = TextStyle(fontFamily: 'monospace', fontFamilyFallback: ['Cascadia Mono', 'Consolas', 'Menlo', 'Roboto Mono'], fontSize: 14, height: 1.4, color: K.ink);

class ReceiptPanel extends StatelessWidget {
  final ShopApp app;
  const ReceiptPanel(this.app, {super.key});

  @override
  Widget build(BuildContext context) {
    final o = app.receiptOrder;
    if (o == null) return const SizedBox.shrink();
    final s = app.store;
    final d = DateTime.tryParse(o.createdAt ?? '')?.toLocal() ?? DateTime.fromMillisecondsSinceEpoch(o.savedAt);
    String two(int v) => v.toString().padLeft(2, '0');
    final date = '${two(d.day)}.${two(d.month)}.${d.year} ${two(d.hour)}:${two(d.minute)}';
    final saved = math.max(0, o.sub - o.total);
    final vat = o.total * 14 / 114;
    Widget row(String a, String b, [TextStyle st = _till]) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(child: Text(a, style: st)),
          const SizedBox(width: 12),
          Flexible(child: Text(b, textAlign: TextAlign.right, style: st)),
        ]);
    Widget section(List<Widget> kids) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Dashed(color: Color(0x992B2829)),
          Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: kids)),
        ]);
    final paper = ClipPath(
      clipper: _Tear(),
      child: Container(
        width: 372,
        color: const Color(0xFFFBFAF6),
        padding: const EdgeInsets.fromLTRB(22, 20, 22, 30),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text(s.t('rc.store'), textAlign: TextAlign.center, style: rb(38, w: 800, italic: true, color: K.red, height: 1)),
          Padding(padding: const EdgeInsets.only(top: 6, bottom: 16), child: Text(s.t('rc.hello'), textAlign: TextAlign.center, style: _till)),
          section([
            row(s.t('rc.order'), o.id.toString().padLeft(6, '0')),
            row(s.t('rc.date'), date),
            row(s.t('rc.customer'), o.customerName),
            row(s.t('rc.address'), o.deliveryAddress),
          ]),
          section([
            for (final it in o.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 9),
                child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                  Text(it.productName, style: _till.copyWith(fontWeight: FontWeight.w600)),
                  row('${it.quantity} × ${money(it.price)}', money(it.lineTotal)),
                ]),
              ),
          ]),
          section([
            if (saved > 0) row(s.t('rc.sub'), money(o.sub)),
            if (saved > 0) row(s.t('rc.saved'), '−${money(saved)}'),
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 7),
              child: row(s.t('rc.total'), '${money(o.total)} ${s.t('cur')}', _till.copyWith(fontSize: 20, fontWeight: FontWeight.w700, height: 1.2)),
            ),
            row(s.t('rc.vat'), money(vat)),
            row(s.t('rc.paid'), o.pay),
            row(s.t('rc.status'), s.t('status.${o.status}')),
          ]),
          const Dashed(color: Color(0x992B2829)),
          const SizedBox(height: 10),
          Text(s.t('rc.thanks'), textAlign: TextAlign.center, style: _till.copyWith(fontSize: 16, fontWeight: FontWeight.w700)),
          Text(s.t('rc.back'), textAlign: TextAlign.center, style: _till),
          const SizedBox(height: 12),
          Center(child: SizedBox(width: 372 * 0.78 - 44, height: 44, child: CustomPaint(painter: _Barcode(o.id)))),
          const SizedBox(height: 12),
          Center(
            child: Transform.rotate(
              angle: -4 * math.pi / 180,
              child: Container(
                padding: const EdgeInsets.fromLTRB(12, 1, 12, 2),
                decoration: BoxDecoration(border: Border.all(color: K.red.withValues(alpha: 0.86), width: 3), borderRadius: corners(8, 13)),
                child: Text(s.t('rc.demo'), style: rb(25, w: 800, italic: true, color: K.red.withValues(alpha: 0.86), height: 1.2)),
              ),
            ),
          ),
        ]),
      ),
    );
    final side = Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text(s.t('rc.thanks'), style: rb(34, w: 800, italic: true, color: Colors.white, height: 1.12)),
      const SizedBox(height: 22),
      Btn(s.t('rc.again'), icon: 'basket', large: true, onTap: app.close),
    ]);
    final narrow = MediaQuery.sizeOf(context).width < 760;
    final pad = MediaQuery.paddingOf(context);
    final feed = TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 1100),
      curve: const Cubic(0.2, 0.8, 0.3, 1),
      builder: (context, k, c) => ClipRect(child: FractionalTranslation(translation: Offset(0, k - 1), child: c)),
      child: paper,
    );
    final slot = Container(
      height: 20,
      margin: const EdgeInsets.symmetric(horizontal: 0),
      width: 416,
      decoration: const BoxDecoration(
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(8)),
        gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF4B4B54), Color(0xFF232226), Color(0xFF0C0B0D)], stops: [0, 0.7, 1]),
        boxShadow: [BoxShadow(color: Color(0x88000000), blurRadius: 12, offset: Offset(0, 5))],
      ),
    );
    if (narrow) {
      return SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(16, pad.top, 16, pad.bottom + 24),
        child: Column(children: [
          slot,
          feed,
          const SizedBox(height: 16),
          SizedBox(width: math.min(372, MediaQuery.sizeOf(context).width - 32), child: side),
        ]),
      );
    }
    return Center(
      child: Row(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Flexible(child: SingleChildScrollView(padding: EdgeInsets.only(bottom: 40 + pad.bottom), child: Column(children: [slot, feed]))),
        const SizedBox(width: 40),
        Padding(padding: const EdgeInsets.only(top: 160), child: SizedBox(width: 290, child: side)),
      ]),
    );
  }
}

/// The torn zigzag edge at the bottom of the receipt.
class _Tear extends CustomClipper<Path> {
  @override
  Path getClip(Size s) {
    const z = 10.0;
    final p = Path()
      ..moveTo(0, 0)
      ..lineTo(s.width, 0)
      ..lineTo(s.width, s.height - z / 2);
    for (var x = s.width; x > 0; x -= z) {
      p.lineTo(x - z / 2, s.height);
      p.lineTo(math.max(0, x - z), s.height - z / 2);
    }
    return p..close();
  }

  @override
  bool shouldReclip(_Tear o) => false;
}

/// A barcode-looking stripe pattern made from the order number.
class _Barcode extends CustomPainter {
  final int seed;
  _Barcode(this.seed);
  @override
  void paint(Canvas c, Size size) {
    final k = size.width / 200;
    final paint = Paint()..color = K.ink;
    var x = 0.0;
    var s = (seed * 2654435761) & 0xFFFFFFFF;
    while (x < 196) {
      final w = 1 + (s & 3) * 0.9;
      c.drawRect(Rect.fromLTWH(x * k, 0, w * k, size.height), paint);
      x += w + 1.2 + ((s >> 2) & 3) * 0.8;
      s = ((s >> 3) | ((s << 29) & 0xFFFFFFFF)) & 0xFFFFFFFF;
    }
  }

  @override
  bool shouldRepaint(_Barcode o) => o.seed != seed;
}
