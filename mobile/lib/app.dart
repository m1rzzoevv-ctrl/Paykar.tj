// The shop: start-up, frame loop, input, panels and routes (web: src/app.ts).
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart' hide Category;
import 'package:flutter/services.dart';

import 'i18n.dart';
import 'models.dart';
import 'sound.dart';
import 'store.dart';
import 'ui/kit.dart';
import 'world/layout.dart';
import 'world/path.dart';
import 'world/player.dart';
import 'world/world.dart';

enum AppState { loading, title, walk, error }

enum PanelName { basket, search, map, menu, till, receipt }

sealed class RouteTarget {
  const RouteTarget();
}

class ToProduct extends RouteTarget {
  final int id;
  const ToProduct(this.id);
}

class ToDept extends RouteTarget {
  final int catId;
  const ToDept(this.catId);
}

class ToTills extends RouteTarget {
  const ToTills();
}

class Guide {
  final String title;
  final double dist;
  final bool here;
  const Guide(this.title, this.dist, this.here);
}

class Strip {
  final int id;
  final Product p;
  final bool minus;
  const Strip(this.id, this.p, this.minus);
}

class ShopApp extends ChangeNotifier {
  final Store store;
  final Player player = Player();
  late final World world;
  final Toasts toasts = Toasts();

  /// Repaints the minimap and the map panel: a few times a second, and only after a move.
  final ValueNotifier<int> miniTick = ValueNotifier(0);

  /// Repaints the joystick while a finger moves it.
  final ValueNotifier<int> stickTick = ValueNotifier(0);
  double _miniAt = 0;
  double _miniKey = 0;
  int _frameN = 0;

  AppState state = AppState.loading;
  PanelName? view;
  Layout? lay;
  PathGrid? _grid;
  Pick? hover;
  String stepKey = 'title.catalog';
  double progress = 0;
  String? errorWhy;
  String? errorDetail;

  // hud state
  String? deptName;
  int deptColor = 0xd8232a;
  int deptBump = 0; // grows when the department label changes (for its swing)
  Guide? guide;
  bool nearTill = false;
  int bagBump = 0;
  final List<Strip> strips = [];
  int _stripN = 0;
  SavedOrder? receiptOrder;

  // route
  Pt? _goal;
  String Function() _goalTitle = () => '';
  List<Pt> routePts = [];
  double _routeAt = 0;
  Pt _routeFrom = const Pt(0, 0);
  double _hereSince = 0;
  double _deptAt = 0;

  // touch
  int _stickId = -1;
  Offset stickO = Offset.zero;
  Offset? stickKnob; // null when the stick is not held
  int _lookId = -1;
  Offset _lookP = Offset.zero;
  Offset _look0 = Offset.zero;
  double _lookT = 0;
  Size viewSize = const Size(400, 800);

  double _clock = 0;
  final Stopwatch _sw = Stopwatch()..start();
  double get now => _sw.elapsedMicroseconds / 1000;

  ShopApp(this.store) {
    setSound(store.settings.sound);
    world = World(store);
    world.onFrame = _frame;
    store.onCart((e) {
      if (e.type != 'clear') {
        bagBump++;
        final p = e.id != null ? store.byId[e.id] : null;
        if (p != null) {
          strips.insert(0, Strip(++_stripN, p, e.type == 'remove'));
          while (strips.length > 3) {
            strips.removeLast();
          }
          final id = _stripN;
          Timer(const Duration(milliseconds: 2700), () {
            strips.removeWhere((s) => s.id == id);
            notifyListeners();
          });
        }
      }
      if (lay != null) world.setCart(store.lines);
      notifyListeners();
    });
    store.onLang(_relabel);
    store.onSettings(() {
      setSound(store.settings.sound);
      world.setFov(store.settings.fov);
    });
    unawaited(boot());
  }

  // ---------------------------------------------------------------- start
  Future<void> boot() async {
    state = AppState.loading;
    errorWhy = null;
    _step('title.catalog', 0.2);
    ({List<Category> categories, List<Product> products}) cat;
    try {
      cat = await store.api.loadCatalog();
    } catch (e) {
      _fail(store.t('err.why'), '$e');
      return;
    }
    if (cat.products.isEmpty) {
      _fail(store.t('err.empty'), 'GET /products → 0');
      return;
    }
    store.setCatalog(cat.categories, cat.products);
    _step('title.build', 0.6);
    try {
      await _build();
    } catch (e, st) {
      debugPrint('$e\n$st');
      _fail(store.t('err.webgl'), '$e');
      return;
    }
    _step('title.build', 1);
    state = AppState.title;
    notifyListeners();
  }

  void _step(String key, double p) {
    stepKey = key;
    progress = p;
    notifyListeners();
  }

  Future<void> _build() async {
    final l = planStore(store.categories, store.products, store.colorOf);
    await world.build(l, progress: (p) => _step('title.build', p));
    lay = l;
    player.setSolids(l.solids);
    _grid = PathGrid(l.W, l.D, l.solids);
    world.setCart(store.lines);
  }

  void _fail(String why, String detail) {
    state = AppState.error;
    errorWhy = why;
    errorDetail = '${store.api.baseUrl} · $detail';
    notifyListeners();
  }

  void enter() {
    if (state != AppState.title) return;
    sfx.wake();
    final st = lay!.start;
    player.place(st.x, st.z, st.yaw);
    state = AppState.walk;
    notifyListeners();
  }

  Future<void> reload() async {
    try {
      final cat = await store.api.loadCatalog();
      store.setCatalog(cat.categories, cat.products);
    } catch (e) {
      toast('$e');
      return;
    }
    final (x, z, yaw) = (player.x, player.z, player.yaw);
    await _build();
    player.place(x, z, yaw);
    clearRoute();
    notifyListeners();
    toast('${store.t('menu.reload')}: ✓');
  }

  void toast(String msg, [int ms = 2600]) => toasts.show(msg, ms);

  // ---------------------------------------------------------------- frame
  void _frame(double dt) {
    _clock += dt;
    final l = lay;
    if (l == null) {
      world.update(dt, 0, 0, 0, 0, 0);
      return;
    }
    final p = player;
    if (state == AppState.walk) {
      p.cart = world.carrying;
      // the parked trolley and the other shoppers are obstacles too
      final pr = world.parkedRect();
      p.extra = [for (final b in world.shopperBodies()) Rect(b.x - 0.22, b.z - 0.22, b.x + 0.22, b.z + 0.22), ?pr];
      if (view == null) p.update(dt);
      if (_frameN++ % 3 == 0) _interact();
      _followRoute(now);
      _where(now);
    } else {
      // the store behind the title screen: look around slowly from the door
      final st = l.start;
      p.place(st.x - 1.5, st.z - 1, st.yaw + 0.35 + math.sin(_clock * 0.25) * 0.45);
    }
    world.update(dt, p.x, p.z, p.yaw, p.pitch, p.bob);
    final t = now;
    final key = p.x * 31 + p.z * 17 + p.yaw * 7 + routePts.length;
    if (t - _miniAt > 90 && (key - _miniKey).abs() > 0.02) {
      _miniAt = t;
      _miniKey = key;
      miniTick.value++;
    }
  }

  void _interact() {
    Pick? pick;
    // on a phone the cross in the middle of the screen aims
    if (view == null) pick = world.pick(0, 0);
    final changed = pick?.slot != hover?.slot;
    final productChanged = pick?.product.id != hover?.product.id;
    hover = pick;
    if (changed) world.showHighlight(pick?.slot);
    if (productChanged) notifyListeners();
  }

  // Department under the minimap, and the "pay here" prompt at the tills.
  void _where(double now) {
    if (now - _deptAt < 250) return;
    _deptAt = now;
    final p = player;
    final l = lay!;
    final tz = l.tillZone;
    final atTill = p.x > tz.x0 && p.x < tz.x1 && p.z > tz.z0 && p.z < tz.z1;
    var dirty = false;
    if (atTill != nearTill) {
      nearTill = atTill;
      dirty = true;
    }
    ({String name, int color, double d})? best;
    for (final f in l.faces) {
      final dx = p.x - f.x;
      final dz = p.z - f.z;
      final along = dx * math.cos(f.rot) - dz * math.sin(f.rot);
      final out = dx * math.sin(f.rot) + dz * math.cos(f.rot);
      if (along.abs() < f.length / 2 + 0.3 && out > 0 && out < 2.4 && (best == null || out < best.d)) {
        best = (name: catName(f.cat, store.lang), color: store.colorOf[f.cat.id] ?? 0xd8232a, d: out);
      }
    }
    String? name;
    var color = 0xd8232a;
    if (best != null) {
      name = best.name;
      color = best.color;
    } else if (atTill) {
      name = store.t('guide.tills');
      color = 0x3b3b42;
    }
    if (name != deptName) {
      deptName = name;
      deptColor = color;
      if (name != null) deptBump++;
      dirty = true;
    }
    if (dirty) notifyListeners();
  }

  // ---------------------------------------------------------------- shopping
  bool take([int? id]) {
    final pid = id ?? hover?.product.id;
    if (pid == null) return false;
    final p = store.byId[pid];
    if (p == null) return false;
    // the pack under the crosshair is the one that leaves the shelf
    final aimed = hover != null && hover!.product.id == pid && view == null ? hover : null;
    world.aimAt(aimed);
    final err = store.add(pid);
    world.aimAt(null);
    if (err != null) {
      sfx.deny();
      toast(store.t(err, {'what': p.name, 'n': p.stock}));
      return false;
    }
    sfx.add();
    if (aimed != null) world.flyToBasket(aimed);
    if (view != null) toast(store.t('toast.added', {'what': p.name, 'sum': '${money(store.sums.total)} ${store.t('cur')}'}), 1800);
    return true;
  }

  void put() {
    final p = hover?.product;
    if (p == null || store.qty(p.id) == 0) return;
    store.remove(p.id);
    sfx.remove();
  }

  void toggleCart() {
    final r = world.toggleCart(player.x, player.z, player.yaw);
    toast(store.t('cart.$r'), 2600);
    r != 'far' ? sfx.click() : sfx.deny();
  }

  // ---------------------------------------------------------------- panels
  void open(PanelName name) {
    if (state != AppState.walk) return;
    if (name == PanelName.till && store.count == 0) {
      sfx.deny();
      toast(store.t('hud.tillEmpty'));
      return;
    }
    if (view == name && name != PanelName.receipt) {
      close();
      return;
    }
    if (view == PanelName.till && tillBusy) return;
    view = name;
    // the nearest cashier scans while the till is open
    world.setScanning(name == PanelName.till ? _nearestTill() : null);
    player.keys.clear();
    player.stickX = player.stickY = 0;
    stickKnob = null;
    stickTick.value++;
    _stickId = _lookId = -1;
    world.showHighlight(null);
    hover = null;
    notifyListeners();
  }

  bool tillBusy = false;

  int _nearestTill() {
    final tills = lay!.tills;
    var best = 0;
    for (var i = 0; i < tills.length; i++) {
      if ((tills[i].x + 1 - player.x).abs() < (tills[best].x + 1 - player.x).abs()) best = i;
    }
    return best;
  }

  void close() {
    if (view == null) return;
    if (view == PanelName.till && tillBusy) return;
    world.setScanning(null);
    view = null;
    notifyListeners();
  }

  void showReceipt(SavedOrder o) {
    tillBusy = false;
    receiptOrder = o;
    clearRoute();
    view = null;
    open(PanelName.receipt);
  }

  void _relabel() {
    unawaited(world.relabel());
    _deptAt = 0;
    deptName = null;
    if (_goal != null) guide = Guide(_goalTitle(), pathLength(routePts), _hereSince != 0);
    notifyListeners();
  }

  // ---------------------------------------------------------------- routes
  void routeTo(RouteTarget t) {
    final l = lay!;
    switch (t) {
      case ToProduct(:final id):
        final spot = l.spotOf[id];
        final p = store.byId[id];
        if (spot == null || p == null) return;
        _goal = Pt(spot.x, spot.z);
        _goalTitle = () => p.name;
      case ToDept(:final catId):
        final d = l.depts.where((x) => x.cat.id == catId).firstOrNull;
        if (d == null) return;
        _goal = d.spot;
        _goalTitle = () => catName(d.cat, store.lang);
      case ToTills():
        _goal = l.tillSpot;
        _goalTitle = () => store.t('guide.tills');
    }
    _hereSince = 0;
    _routeAt = 0;
    close();
    _followRoute(now);
  }

  void _followRoute(double now) {
    final goal = _goal;
    if (goal == null) return;
    final p = player;
    final moved = math.sqrt(math.pow(p.x - _routeFrom.x, 2) + math.pow(p.z - _routeFrom.z, 2));
    if (now - _routeAt > 450 || moved > 0.6 || routePts.isEmpty) {
      _routeAt = now;
      _routeFrom = Pt(p.x, p.z);
      routePts = _grid!.find(Pt(p.x, p.z), goal);
      world.setRoute(routePts);
    }
    final dist = pathLength(routePts);
    final here = math.sqrt(math.pow(p.x - goal.x, 2) + math.pow(p.z - goal.z, 2)) < 1.3;
    if (here && _hereSince == 0) {
      _hereSince = now;
      sfx.click();
    }
    if (!here) _hereSince = 0;
    final g = Guide(_goalTitle(), dist, here);
    final old = guide;
    guide = g;
    if (old == null || old.here != g.here || old.dist.round() != g.dist.round() || old.title != g.title) notifyListeners();
    if (here) {
      world.setRoute([]);
      routePts = [];
      if (now - _hereSince > 3500) clearRoute();
    }
  }

  void clearRoute([bool said = false]) {
    if (_goal == null) return;
    _goal = null;
    routePts = [];
    world.setRoute(null);
    guide = null;
    if (said) toast(store.t('toast.routeOff'), 1500);
    notifyListeners();
  }

  // ---------------------------------------------------------------- input
  // touch: stick in the bottom-left, drag elsewhere to look, tap a product to take it
  void pointerDown(int id, Offset pos) {
    if (state != AppState.walk || view != null) return;
    sfx.wake();
    final inStick = pos.dx < viewSize.width * 0.46 && pos.dy > viewSize.height * 0.55;
    if (inStick && _stickId < 0) {
      _stickId = id;
      stickO = pos;
      _moveStick(pos);
    } else if (_lookId < 0) {
      _lookId = id;
      _lookP = pos;
      _look0 = pos;
      _lookT = now;
    }
  }

  void pointerMove(int id, Offset pos) {
    if (id == _stickId) {
      _moveStick(pos);
    } else if (id == _lookId) {
      final k = 0.0055 * store.settings.sens;
      player.look((pos.dx - _lookP.dx) * k, (pos.dy - _lookP.dy) * k);
      _lookP = pos;
    }
  }

  void pointerUp(int id, Offset pos, {bool cancel = false}) {
    if (id == _stickId) {
      _stickId = -1;
      player.stickX = player.stickY = 0;
      stickKnob = null;
      stickTick.value++;
    } else if (id == _lookId) {
      _lookId = -1;
      final tap = (pos - _look0).distance < 12 && now - _lookT < 350;
      if (tap && !cancel) {
        final pick = world.pick((pos.dx / viewSize.width) * 2 - 1, -(pos.dy / viewSize.height) * 2 + 1, 4);
        if (pick != null) {
          hover = pick;
          take(pick.product.id);
          world.flyToBasket(pick);
        }
      }
    }
  }

  void _moveStick(Offset pos) {
    const r = 50.0;
    var d = pos - stickO;
    if (d.distance > r) d = d / d.distance * r;
    player.stickX = d.dx / r;
    player.stickY = d.dy / r;
    stickKnob = d;
    stickTick.value++;
  }

  static final _moveKeys = {
    LogicalKeyboardKey.keyW: 'KeyW', LogicalKeyboardKey.keyA: 'KeyA', LogicalKeyboardKey.keyS: 'KeyS', LogicalKeyboardKey.keyD: 'KeyD',
    LogicalKeyboardKey.arrowUp: 'ArrowUp', LogicalKeyboardKey.arrowDown: 'ArrowDown',
    LogicalKeyboardKey.arrowLeft: 'ArrowLeft', LogicalKeyboardKey.arrowRight: 'ArrowRight',
    LogicalKeyboardKey.shiftLeft: 'Shift', LogicalKeyboardKey.shiftRight: 'Shift',
  };

  /// Keys work too when the phone or computer has a keyboard.
  bool key(KeyEvent e) {
    final k = e.logicalKey;
    if (e is KeyUpEvent) {
      final code = _moveKeys[k];
      if (code != null) player.keys.remove(code);
      return code != null;
    }
    if (state == AppState.title) {
      if (k == LogicalKeyboardKey.enter) enter();
      return k == LogicalKeyboardKey.enter;
    }
    if (state != AppState.walk) return false;
    if (view != null) {
      if (k == LogicalKeyboardKey.escape) {
        close();
        return true;
      }
      return false;
    }
    final code = _moveKeys[k];
    if (code != null) {
      player.keys.add(code);
      return true;
    }
    if (e is KeyRepeatEvent) return false;
    if (k == LogicalKeyboardKey.keyE) {
      take();
    } else if (k == LogicalKeyboardKey.keyQ) {
      put();
    } else if (k == LogicalKeyboardKey.keyT) {
      toggleCart();
    } else if (k == LogicalKeyboardKey.keyB) {
      open(PanelName.basket);
    } else if (k == LogicalKeyboardKey.keyF || k == LogicalKeyboardKey.slash) {
      open(PanelName.search);
    } else if (k == LogicalKeyboardKey.keyM) {
      open(PanelName.map);
    } else if (k == LogicalKeyboardKey.escape) {
      open(PanelName.menu);
    } else if (k == LogicalKeyboardKey.enter) {
      if (nearTill) open(PanelName.till);
    } else {
      return false;
    }
    return true;
  }

  @override
  void dispose() {
    world.dispose();
    miniTick.dispose();
    stickTick.dispose();
    super.dispose();
  }
}
