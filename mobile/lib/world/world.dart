// The 3D store (web: src/world/world.ts), drawn with three_js (a Dart port of three.js).
import 'dart:async';
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart' show ValueNotifier;

import 'package:dio/dio.dart';
import 'package:flutter/painting.dart' show Color;
import 'package:three_js/three_js.dart' as three;

import '../i18n.dart';
import '../models.dart';
import '../store.dart';
import 'decor.dart';
import 'layout.dart';
import 'loop_io.dart' if (dart.library.js_interop) 'loop_web.dart';
import 'outside.dart';
import 'shoppers.dart';
import 'textures.dart' as tx;
import 'util.dart';
import 'view.dart';

const eye = 1.62;
const brand = 'Paykar.tj';

class Pick {
  final Product product;
  final Slot slot;
  final double dist;
  const Pick(this.product, this.slot, this.dist);
}

class _Visual {
  final tx.Shape shape;
  final three.BufferGeometry geo;
  final three.Material mat;
  final three.InstancedMesh mesh;
  final List<Slot> slots; // slot of each instance
  final List<three.Matrix4> base; // where each pack stands when the shelf is full
  final List<int> order; // which pack goes first when one is taken
  final List<int> hidden = []; // packs taken off the shelf, in the order they were taken
  final three.MeshBasicMaterial tagMat;
  final three.InstancedMesh tagMesh;
  late final double cx, cz, r; // circle on the floor that holds every slot
  _Visual(this.shape, this.geo, this.mat, this.mesh, this.slots, this.base, this.order, this.tagMat, this.tagMesh, List<Slot> all) {
    var x0 = double.infinity, z0 = double.infinity, x1 = -double.infinity, z1 = -double.infinity;
    for (final s in all) {
      for (final u in [s.u - s.w / 2, s.u + s.w / 2]) {
        final p = frontPoint(s.face, u, 0);
        x0 = math.min(x0, p.x);
        x1 = math.max(x1, p.x);
        z0 = math.min(z0, p.z);
        z1 = math.max(z1, p.z);
      }
    }
    cx = (x0 + x1) / 2;
    cz = (z0 + z1) / 2;
    r = math.sqrt(math.pow(x1 - x0, 2) + math.pow(z1 - z0, 2)) / 2 + 0.9;
  }
}

class _Anim {
  final three.Object3D obj;
  double t = 0;
  final double dur;
  final void Function(double k) step;
  _Anim(this.obj, this.dur, this.step);
}

class World {
  final Store store;
  late final three.ThreeJS threeJs;
  final _ready = Completer<void>();
  Future<void> get ready => _ready.future;

  late Layout layout;
  late three.Scene scene;
  late three.PerspectiveCamera camera;
  final _root = three.Group();
  final _visuals = <int, _Visual>{};
  late three.LineSegments _highlight;
  late three.InstancedMesh _route;
  final _routeEnd = three.Group();
  late three.Mesh _pin;
  List<Pt> _routePts = [];
  double _routePhase = 0;
  final _signs = <Future<void> Function()>[];
  final _anims = <_Anim>[];
  late three.Group _trolley;
  final _cartLoad = three.Group();
  three.Group? _hands;
  double _cartYaw = 0;
  bool carrying = true;
  ({double x, double z, double yaw}) _parked = (x: 0, z: 0, yaw: 0);
  Decor? _decor;
  Shoppers? _shoppers;
  Outside? _outside;
  double _time = 0;
  Pick? _aim;

  /// Called once per frame before drawing, with the seconds since the last frame.
  void Function(double dt)? onFrame;
  final _sw = Stopwatch()..start();
  int _last = 0;

  /// True once the engine can show a picture.
  final ValueNotifier<bool> viewReady = ValueNotifier(false);
  final View _view = View();
  void Function()? _stopLoop;

  World(this.store) {
    // The website draws at pixel ratio 1; a phone screen looks better a little above it.
    final dpr = ui.PlatformDispatcher.instance.views.first.devicePixelRatio;
    threeJs = three.ThreeJS(
      onSetupComplete: () {
        _stopLoop = startLoop(() => threeJs.animate(Duration.zero));
        if (_stopLoop != null) {
          threeJs.ticker?.dispose();
          threeJs.ticker = null;
        }
        viewReady.value = true;
      },
      setup: _setup,
      rendererUpdate: _tick,
      settings: three.Settings(
        screenResolution: math.min(dpr, 1.25),
        clearColor: 0x1c2433,
        antialias: true,
        enableShadowMap: false,
        toneMapping: three.ACESFilmicToneMapping,
        toneMappingExposure: 0.82,
      ),
    );
  }

  void dispose() {
    _stopLoop?.call();
    viewReady.dispose();
    threeJs.dispose();
  }

  void _tick() {
    final now = _sw.elapsedMicroseconds;
    final dt = math.min(0.05, (now - _last) / 1e6);
    _last = now;
    onFrame?.call(dt);
  }

  Future<void> _setup() async {
    scene = three.Scene();
    scene.background = lin(0x1c2433);
    // a faint haze gives the long aisles depth
    scene.fog = three.Fog(0x3b342d, 14, 52)..color.convertSRGBToLinear();
    camera = three.PerspectiveCamera(store.settings.fov, threeJs.width / threeJs.height, 0.05, 90);
    camera.rotation.order = three.RotationOrders.yxz;
    threeJs.scene = scene;
    threeJs.camera = camera;
    scene.add(_root);

    _highlight = three.LineSegments(
      three.EdgesGeometry(three.BoxGeometry(1, 1, 1), null),
      three.LineBasicMaterial.fromMap({'color': lin(0xffdf3a), 'linewidth': 2}),
    );
    _highlight.visible = false;
    _highlight.matrixAutoUpdate = false;
    scene.add(_highlight);

    // route chevrons on the floor
    final ch = three.Shape()
      ..moveTo(-0.16, -0.2)
      ..lineTo(0, 0.06)
      ..lineTo(0.16, -0.2)
      ..lineTo(0.16, -0.04)
      ..lineTo(0, 0.24)
      ..lineTo(-0.16, -0.04);
    ch.closePath();
    _route = three.InstancedMesh(
      three.ShapeGeometry([ch])..rotateX(-math.pi / 2),
      basic(0xd8232a, transparent: true, opacity: 0.92, depthWrite: false),
      400,
    );
    _route.count = 0;
    _route.frustumCulled = false;
    _route.renderOrder = 2;
    scene.add(_route);
    final ring = three.Mesh(three.RingGeometry(0.32, 0.42, 32)..rotateX(-math.pi / 2), basic(0xd8232a, transparent: true, opacity: 0.9, depthWrite: false));
    ring.position.y = 0.012;
    _pin = three.Mesh(three.ConeGeometry(0.12, 0.3, 16)..rotateX(math.pi), std(0xd8232a, emissive: 0x5a0a0a));
    _pin.position.y = 2.25;
    _routeEnd.add(ring);
    _routeEnd.add(_pin);
    _routeEnd.visible = false;
    scene.add(_routeEnd);

    // Lights. The website also lights the store with a soft room environment map;
    // an ambient light stands in for it here.
    scene.add(three.AmbientLight(0xfff3e6, 1.0));
    scene.add(three.HemisphereLight(0xfff2e2, 0x4a3426, 0.6));
    final sun = three.DirectionalLight(0xffe6c4, 1.9);
    sun.position.setValues(0.4, 1, 0.65);
    scene.add(sun);
    _trolley = await _buildTrolley();
    scene.add(_trolley);
    _last = _sw.elapsedMicroseconds;
    if (!_ready.isCompleted) _ready.complete();
  }

  void setFov(double fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  tx.TagText tagText() =>
      tx.TagText(cur: store.t('cur'), unitKg: store.t('unit.kg'), sale: store.t('card.sale'), out: store.t('card.out'));

  // ---------------------------------------------------------------- build
  Future<void> build(Layout l, {void Function(double)? progress}) async {
    await ready;
    layout = l;
    for (final c in List.of(_root.children)) {
      _root.remove(c);
    }
    _visuals.clear();
    _signs.clear();
    final b = Batch();
    _atlas ??= std(0xffffff, map: await atlasTex(), roughness: 0.6);
    await _buildRoom(b);
    await _ensureMats();
    await _endPanels();
    for (final f in l.faces) {
      _buildFixture(b, f);
    }
    await _buildTills(b);
    progress?.call(0.7);
    await _buildProducts();
    progress?.call(0.85);
    await _buildSigns();
    b.build(_root);
    _decor = await buildDecor(l);
    _root.add(_decor!.group);
    _shoppers = Shoppers(l, 6);
    _root.add(_shoppers!.group);
    progress?.call(0.95);
    _outside = await buildOutside(l);
    _root.add(_outside!.group);
  }

  Future<void> _buildRoom(Batch b) async {
    final l = layout;
    final W = l.W, D = l.D, H = l.H;
    final door = l.door;
    final ft = await drawTex(1024, 1024, tx.drawFloor, repeat: true);
    ft.repeat.setValues(W / 2.4, D / 2.4); // tiles of 60 cm
    final floor = three.Mesh(three.PlaneGeometry(W, D), std(0xffffff, map: ft, roughness: 0.42));
    floor.rotation.x = -math.pi / 2;
    floor.position.setValues(W / 2, 0, -D / 2);
    _root.add(floor);

    final box = three.BoxGeometry(1, 1, 1);
    final wall = std(0xf1e0c8, roughness: 0.85);
    final lowWall = std(0x48457f, roughness: 0.6);
    final gold = std(0xf6b512, roughness: 0.4, emissive: 0xf6b512, emissiveIntensity: 0.12);
    final skirting = std(0x23215a);
    b.add(box, wall, at(W / 2, H / 2, -D - 0.1, W + 0.4, H, 0.2));
    b.add(box, wall, at(-0.1, H / 2, -D / 2, 0.2, H, D));
    b.add(box, wall, at(W + 0.1, H / 2, -D / 2, 0.2, H, D));
    // south wall: a long shop window between the tills and the door looks out on the street
    final wx0 = l.tills.last.x + 2.2;
    final wx1 = door.x0 - 0.8;
    const wy0 = 1.35;
    const wy1 = 3.4;
    b.add(box, wall, at(wx0 / 2, H / 2, 0.1, wx0, H, 0.2));
    b.add(box, wall, at((wx0 + wx1) / 2, wy0 / 2, 0.1, wx1 - wx0, wy0, 0.2));
    b.add(box, wall, at((wx0 + wx1) / 2, (H + wy1) / 2, 0.1, wx1 - wx0, H - wy1, 0.2));
    b.add(box, wall, at((wx1 + door.x0) / 2, H / 2, 0.1, door.x0 - wx1, H, 0.2));
    {
      final glassW = std(0xdceef6, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false);
      final pane = three.Mesh(three.PlaneGeometry(wx1 - wx0, wy1 - wy0), glassW);
      pane.position.setValues((wx0 + wx1) / 2, (wy0 + wy1) / 2, 0.02);
      pane.rotation.y = math.pi;
      _root.add(pane);
      final mull = std(0x2c2e33, roughness: 0.4, metalness: 0.4);
      final n = math.max(2, ((wx1 - wx0) / 2.2).round());
      for (var i = 0; i <= n; i++) {
        b.add(box, mull, at(wx0 + ((wx1 - wx0) / n) * i, (wy0 + wy1) / 2, 0.03, 0.07, wy1 - wy0, 0.1));
      }
      b.add(box, mull, at((wx0 + wx1) / 2, wy0, 0.03, wx1 - wx0, 0.08, 0.14));
      b.add(box, mull, at((wx0 + wx1) / 2, wy1, 0.03, wx1 - wx0, 0.08, 0.14));
      // a garland of snow-white frost painted along the bottom of the glass
      b.add(box, std(0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2), at((wx0 + wx1) / 2, wy0 + 0.08, 0.005, wx1 - wx0, 0.06, 0.01));
    }
    b.add(box, wall, at((door.x1 + W) / 2, H / 2, 0.1, W - door.x1, H, 0.2));
    b.add(box, wall, at((door.x0 + door.x1) / 2, (H + 2.4) / 2, 0.1, door.x1 - door.x0, H - 2.4, 0.2));
    // red band, dark skirting and the dark lower part of the walls all round
    for (final (x, z, sx, sz) in [
      (W / 2, -D + 0.01, W, 0.02), (0.01, -D / 2, 0.02, D), (W - 0.01, -D / 2, 0.02, D), (W / 2, -0.01, W, 0.02),
    ]) {
      // atlas silk under the ceiling, saffron lines, an indigo lower wall
      final long = math.max(sx, sz);
      final rot = sx > sz ? (z < -1 ? 0.0 : math.pi) : (x < 1 ? math.pi / 2 : -math.pi / 2);
      final off = rot == 0 ? (0.0, 0.012) : rot == math.pi ? (0.0, -0.012) : (x < 1 ? 0.012 : -0.012, 0.0);
      b.add(tiled(long, 0.42, 0.5), _atlas!, at(x + off.$1, H - 0.23, z + off.$2, 1, 1, 1, rot));
      b.add(box, gold, at(x, H - 0.46, z, sx, 0.04, sz + (sx > sz ? 0.02 : 0)));
      b.add(box, skirting, at(x, 0.06, z, sx, 0.12, sz));
      if (z == -0.01) {
        // south wall: leave the doorway open
        b.add(box, lowWall, at(door.x0 / 2, 0.65, z, door.x0, 1.3, sz));
        b.add(box, lowWall, at((door.x1 + W) / 2, 0.65, z, W - door.x1, 1.3, sz));
        b.add(box, gold, at(door.x0 / 2, 1.32, z - 0.005, door.x0, 0.035, sz));
        b.add(box, gold, at((door.x1 + W) / 2, 1.32, z - 0.005, W - door.x1, 0.035, sz));
      } else {
        b.add(box, lowWall, at(x, 0.65, z, sx, 1.3, sz));
        b.add(box, gold, at(x, 1.32, z, sx + 0.01, 0.035, sz + 0.01));
      }
    }
    // silk banners along the side walls, short ones where a shelf stands in front
    final posterZ = [-D * 0.32, -D * 0.62, -D * 0.38, -D * 0.68];
    for (var z = -2.7; z > -D + 2; z -= 3.4) {
      for (final west in [true, false]) {
        final mine = west ? posterZ.take(2) : posterZ.skip(2);
        if (mine.any((p) => (p - z).abs() < 1)) continue;
        final short = west && z < -7;
        final h = short ? 0.95 : 1.75;
        final y = 3.55 - h / 2;
        final x = west ? 0.03 : W - 0.03;
        final rot = west ? math.pi / 2 : -math.pi / 2;
        b.add(tiled(0.8, h, 0.8), _atlas!, at(x, y, z, 1, 1, 1, rot));
        b.add(box, gold, at(x, 3.57, z, 0.05, 0.05, 0.95));
        b.add(box, gold, at(x, y - h / 2, z, 0.03, 0.04, 0.8));
      }
    }
    // glass doors
    final glass = std(0xcfe8f2, transparent: true, opacity: 0.28, depthWrite: false);
    final frame = std(0x56565f);
    final dw = door.x1 - door.x0;
    for (final k in [0.25, 0.75]) {
      final pane = three.Mesh(three.PlaneGeometry(dw / 2 - 0.08, 2.3), glass);
      pane.position.setValues(door.x0 + dw * k, 1.17, 0.02);
      pane.rotation.y = math.pi;
      _root.add(pane);
    }
    b.add(box, frame, at(door.x0 + dw / 2, 1.2, 0.03, 0.06, 2.4, 0.08));
    b.add(box, frame, at(door.x0, 1.2, 0.03, 0.08, 2.4, 0.1));
    b.add(box, frame, at(door.x1, 1.2, 0.03, 0.08, 2.4, 0.1));
    b.add(box, frame, at(door.x0 + dw / 2, 2.36, 0.03, dw, 0.08, 0.1));
    b.add(box, std(0x4a4a52), at(door.x0 + dw / 2, 0.005, -1.1, dw, 0.01, 1.8));

    // fake soft shadows under fixtures
    final sh = basic(0xffffff, map: await drawTex(64, 64, tx.drawShadow), transparent: true, depthWrite: false);
    final shGeo = three.PlaneGeometry(1, 1)..rotateX(-math.pi / 2);
    for (final f in l.faces) {
      b.add(shGeo, sh, faceMatrix(f).multiply(at(0, 0.004, 0.25, f.length, 1, 0.5)));
    }

    // store name board above the tills, the sale posters, the New Year banner over the walkway
    await _board(() => brand.toUpperCase(), 6, 1.1, (l.tills.first.x + l.tills.last.x) / 2, H - 1.0, -0.05, math.pi, band: () => store.t('rc.hello'), bg: 0x17163f, bandBg: 0xf6b512, bandFg: 0x17163f);
    await _posters();
    await _board(() => 'Соли нав муборак!', 6.4, 1.15, W / 2 + 2, H - 1.05, -7.6, 0,
        band: () => 'Yangi yilingiz bilan! · С Новым годом! · Happy New Year!', bg: 0xa20d55, fg: 0xffe27a, bandBg: 0xf6b512, bandFg: 0x17163f);
  }

  Future<three.Mesh> _board(String Function() text, double w, double h, double x, double y, double z, double rot,
      {String Function()? band, int bg = 0xd8232a, int fg = 0xffffff, int bandBg = 0xffe36b, int bandFg = 0xc01c14, bool both = false}) async {
    const cw = 1024;
    final chh = (((1024 * h) / w / 64).round() * 64).clamp(128, 1024);
    final mat = three.MeshBasicMaterial.fromMap({'map': three.Texture()});
    if (both) mat.side = three.DoubleSide;
    Future<void> draw() async {
      final old = mat.map;
      mat.map = await drawTex(cw, chh, (c) => tx.drawBoard(c, cw.toDouble(), chh.toDouble(), text(), bg: Color(0xFF000000 | bg), fg: Color(0xFF000000 | fg), bandText: band?.call(), bandBg: Color(0xFF000000 | bandBg), bandFg: Color(0xFF000000 | bandFg)));
      mat.needsUpdate = true;
      old?.dispose();
    }

    await draw();
    _signs.add(draw);
    final m = three.Mesh(three.PlaneGeometry(w, h), mat);
    m.position.setValues(x, y, z);
    m.rotation.y = rot;
    _root.add(m);
    return m;
  }

  Future<void> _posters() async {
    final l = layout;
    final sale = store.products.where((p) => p.sale && p.stock > 0).take(4).toList();
    final spots = [
      (0.02, -l.D * 0.32, math.pi / 2),
      (0.02, -l.D * 0.62, math.pi / 2),
      (l.W - 0.02, -l.D * 0.38, -math.pi / 2),
      (l.W - 0.02, -l.D * 0.68, -math.pi / 2),
    ];
    for (var i = 0; i < sale.length; i++) {
      final p = sale[i];
      final (x, z, rot) = spots[i];
      final mat = three.MeshBasicMaterial.fromMap({'map': three.Texture()});
      Future<void> draw() async {
        final old = mat.map;
        mat.map = await drawTex(512, 768,
            (c) => tx.drawPoster(c, p, tx.shapeOf(p, store.catById[p.categoryId]), store.t('card.sale').toUpperCase(), store.t('cur')));
        mat.needsUpdate = true;
        old?.dispose();
      }

      await draw();
      _signs.add(draw);
      final m = three.Mesh(three.PlaneGeometry(0.7, 1.05), mat);
      m.position.setValues(x, l.H - 0.8, z);
      m.rotation.y = rot;
      _root.add(m);
    }
  }

  three.MeshStandardMaterial? _atlas; // woven silk: wall band, banners, tills
  Map<String, three.Material>? _mats;
  Future<void> _ensureMats() async {
    if (_mats != null) return;
    final peg = await drawTex(128, 128, tx.drawPegboard, repeat: true);
    peg.repeat.setValues(12, 2);
    _mats = {
      'rail': std(0x26282d, roughness: 0.5, metalness: 0.3),
      'back': std(0xffffff, map: peg, roughness: 0.55, metalness: 0.25),
      'metal': std(0xd6d8dc, roughness: 0.38, metalness: 0.45),
      'frame': std(0x33324a, roughness: 0.45, metalness: 0.35),
      'white': std(0xf7f6f2),
      'coldBack': std(0xdfeef5, emissive: 0x4a6a78, emissiveIntensity: 0.35),
      'coldLight': basic(0xf4fbff),
      'green': std(0x2c8a5f, roughness: 0.6),
      'rib': std(0x237350, roughness: 0.6),
      'wood': std(0x8b5e36),
      'slat': std(0x6f4826),
      'crate': std(0xa8773f),
      'crateEdge': std(0xc99a5a),
      'till': std(0x48457f, roughness: 0.5),
      'top': std(0xe9dcc6, roughness: 0.35),
      'gold': std(0xf6b512, roughness: 0.4, emissive: 0xf6b512, emissiveIntensity: 0.12),
      'belt': std(0x1e1e22),
      'steel': std(0xb9bcc2, metalness: 0.6, roughness: 0.35),
      'screen': std(0x17163f, roughness: 0.4),
      'basket': std(0xd8232a),
    };
  }

  final _deptCache = <int, three.Material>{};
  three.Material _deptMat(int color) => _deptCache[color] ??= std(color, emissive: color, emissiveIntensity: 0.15);

  final _endCache = <(int, int), three.Material>{}; // by department and aisle

  /// The printed panel on the ends of a department's shelves.
  Future<void> _endPanels() async {
    _endCache.clear();
    for (final f in layout.faces) {
      if (f.kind != FaceKind.shelf || _endCache.containsKey((f.cat.id, f.aisle))) continue;
      final mat = std(0xffffff, map: three.Texture(), roughness: 0.55);
      Future<void> draw() async {
        final old = mat.map;
        mat.map = await drawTex(256, 960, (c) => tx.drawEndPanel(c, catName(f.cat, store.lang), Color(0xFF000000 | (store.colorOf[f.cat.id] ?? 0x888888)), '${f.aisle}'));
        mat.needsUpdate = true;
        old?.dispose();
      }

      await draw();
      _signs.add(draw);
      _endCache[(f.cat.id, f.aisle)] = mat;
    }
  }

  void _buildFixture(Batch b, Face f) {
    final M = faceMatrix(f);
    final box = three.BoxGeometry(1, 1, 1);
    final color = store.colorOf[f.cat.id] ?? 0x888888;
    final L = f.length;
    final d = f.depth;
    void add(three.Material mat, double x, double y, double z, double sx, double sy, double sz) =>
        b.add(box, mat, M.clone().multiply(at(x, y, z, sx, sy, sz)));
    final m = _mats!;
    final dept = _deptMat(color);
    switch (f.kind) {
      case FaceKind.shelf:
        // graphite gondola: kick plate, perforated back, solid end panels
        add(m['rail']!, 0, 0.07, -d / 2 + 0.02, L, 0.14, d - 0.04);
        add(m['back']!, 0, f.height / 2, -d + 0.015, L, f.height, 0.03);
        if (f.outer) {
          // the back of the last shelf looks at the fruit: a green panel between two bands of silk
          add(m['green']!, 0, f.height / 2, -d - 0.012, L, f.height, 0.02);
          for (final (y, h) in [(f.height - 0.2, 0.36), (0.3, 0.3)]) {
            b.add(tiled(L, h, 0.6), _atlas!, M.clone().multiply(at(0, y, -d - 0.025, 1, 1, 1, math.pi)));
            add(m['gold']!, 0, y + (y > 1 ? -h / 2 : h / 2), -d - 0.02, L, 0.03, 0.03);
          }
          for (var u = -L / 2 + 1.2; u < L / 2; u += 1.2) {
            add(m['rib']!, u, f.height / 2, -d - 0.02, 0.03, f.height - 0.8, 0.02);
          }
        }
        for (final e in [-1, 1]) {
          add(m['frame']!, e * (L / 2 + 0.02), f.height / 2 + 0.01, -d / 2, 0.04, f.height + 0.02, d);
          b.add(three.PlaneGeometry(d, f.height), _endCache[(f.cat.id, f.aisle)]!, M.clone().multiply(at(e * (L / 2 + 0.043), f.height / 2, -d / 2, 1, 1, 1, e * math.pi / 2)));
          // white end-cap trim
          add(m['white']!, e * (L / 2 + 0.042), f.height / 2, 0.002, 0.006, f.height, 0.02);
        }
        for (final y in f.levels) {
          add(m['metal']!, 0, y - 0.0125, -(d - 0.04) / 2, L, 0.025, d - 0.04);
          // white price rail with a thin department accent line
          add(m['white']!, 0, y - 0.04, 0.006, L, 0.06, 0.014);
          add(dept, 0, y - 0.072, 0.012, L, 0.006, 0.004);
        }
        add(m['metal']!, 0, f.height - 0.01, -(d - 0.04) / 2, L, 0.02, d - 0.04);
        final bays = (L / f.bay).round();
        for (var k = 0; k <= bays; k++) {
          add(m['frame']!, -L / 2 + (L / bays) * k, f.height / 2, -d + 0.05, 0.04, f.height, 0.06);
        }
        // a header in the department's colour
        add(m['frame']!, 0, f.height + 0.02, -d / 2, L + 0.08, 0.04, d);
        add(dept, 0, f.height + 0.14, -0.05, L + 0.08, 0.2, 0.05);
        add(m['gold']!, 0, f.height + 0.05, -0.022, L + 0.08, 0.02, 0.008);
      case FaceKind.chiller:
        add(m['white']!, 0, 0.12, -d / 2, L, 0.24, d);
        add(m['coldBack']!, 0, f.height / 2, -d + 0.02, L, f.height, 0.04);
        add(m['white']!, -L / 2 + 0.03, f.height / 2, -d / 2, 0.06, f.height, d);
        add(m['white']!, L / 2 - 0.03, f.height / 2, -d / 2, 0.06, f.height, d);
        for (final y in f.levels) {
          add(m['metal']!, 0, y - 0.0125, -(d - 0.1) / 2, L - 0.12, 0.025, d - 0.1);
          add(dept, 0, y - 0.035, 0.004, L - 0.12, 0.05, 0.01);
        }
        add(m['white']!, 0, f.height + 0.2, -d / 2 - 0.1, L, 0.4, d + 0.2);
        add(m['coldLight']!, 0, f.height - 0.015, -d / 2, L - 0.2, 0.02, d * 0.6);
        add(m['white']!, 0, 0.3, 0.02, L - 0.12, 0.12, 0.04);
      case FaceKind.produce:
        add(m['wood']!, 0, 0.33, -d / 2, L, 0.66, d);
        // planks, and a strip of silk under the crates
        for (final y in const [0.13, 0.27, 0.41]) {
          add(m['slat']!, 0, y, 0.001, L, 0.014, 0.004);
        }
        b.add(tiled(L, 0.1, 0.25), _atlas!, M.clone().multiply(at(0, 0.49, 0.004)));
        for (var k = 0; k < (L / f.bay).round(); k++) {
          final u = -L / 2 + f.bay * (k + 0.5);
          add(m['crate']!, u, 0.7, -d / 2, f.bay - 0.06, 0.08, d - 0.06);
          add(m['crateEdge']!, u, 0.78, -0.03, f.bay - 0.06, 0.08, 0.04);
          add(m['crateEdge']!, u - f.bay / 2 + 0.05, 0.78, -d / 2, 0.04, 0.08, d - 0.06);
        }
    }
  }

  Future<void> _buildTills(Batch b) async {
    final box = three.BoxGeometry(1, 1, 1);
    final m = _mats!;
    final screen = basic(0xffffff, map: three.Texture());
    Future<void> drawScreen() async {
      final old = screen.map;
      screen.map = await drawTex(320, 224, (c) => tx.drawTillScreen(c, store.t('rc.hello')));
      screen.needsUpdate = true;
      old?.dispose();
    }

    await drawScreen();
    _signs.add(drawScreen);
    for (final t in layout.tills) {
      final len = t.z0 - t.z1;
      final cz = (t.z0 + t.z1) / 2;
      b.add(box, m['till']!, at(t.x, 0.4, cz, 0.68, 0.8, len - 0.02));
      b.add(box, m['top']!, at(t.x, 0.82, cz, 0.74, 0.04, len + 0.04));
      // a strip of silk round the counter
      b.add(tiled(len, 0.16, 0.3), _atlas!, at(t.x + 0.342, 0.68, cz, 1, 1, 1, math.pi / 2));
      b.add(tiled(0.68, 0.16, 0.3), _atlas!, at(t.x, 0.68, t.z0 - 0.008, 1, 1, 1));
      b.add(tiled(0.68, 0.16, 0.3), _atlas!, at(t.x, 0.68, t.z1 + 0.008, 1, 1, 1, math.pi));
      b.add(box, m['gold']!, at(t.x, 0.59, cz, 0.69, 0.012, len));
      b.add(three.PlaneGeometry(0.32, 0.224), screen, at(t.x + 0.267, 1.3, t.z0 - 0.35, 1, 1, 1, math.pi / 2));
      b.add(box, m['belt']!, at(t.x - 0.05, 0.85, cz - 0.25, 0.42, 0.02, len - 0.6));
      b.add(box, m['steel']!, at(t.x + 0.22, 0.86, t.z0 - 0.4, 0.2, 0.04, 0.5));
      b.add(box, m['steel']!, at(t.x + 0.25, 1.05, t.z0 - 0.35, 0.04, 0.4, 0.04));
      b.add(box, m['screen']!, at(t.x + 0.25, 1.3, t.z0 - 0.35, 0.03, 0.22, 0.32));
      b.add(box, m['steel']!, at(t.x - 0.3, 1.25, t.z1 + 0.15, 0.05, 2.5, 0.05));
    }
    for (final t in layout.tills) {
      final mat = basic(0xffffff, map: await drawTex(256, 256, (c) => tx.drawLaneNumber(c, t.num)));
      final cube = three.Mesh(three.BoxGeometry(0.34, 0.34, 0.34), mat);
      cube.position.setValues(t.x - 0.3, 2.6, t.z1 + 0.15);
      _root.add(cube);
    }
    final tl = layout.tills;
    await _board(() => store.t('guide.tills').toUpperCase(), 4.2, 0.7, (tl.first.x + tl.last.x) / 2, 2.85, -5.2, 0, bg: 0x17163f, fg: 0xf6b512, both: true);
    final door = layout.door;
    for (var k = 0; k < 6; k++) {
      b.add(box, m['basket']!, at(door.x0 - 0.6, 0.15 + k * 0.07, -0.7, 0.45, 0.06, 0.32));
    }
    b.add(box, m['basket']!, at(door.x0 - 0.6, 0.06, -0.7, 0.45, 0.12, 0.32));
  }

  // ---------------------------------------------------------------- products
  Future<void> _buildProducts() async {
    final bySlot = <int, List<Slot>>{};
    for (final s in layout.slots) {
      bySlot.putIfAbsent(s.p.id, () => []).add(s);
    }
    final geoCache = <String, three.BufferGeometry>{};
    final tagGeo = three.PlaneGeometry(0.16, 0.08);
    final tt = tagText();
    for (final e in bySlot.entries) {
      final pid = e.key;
      final slots = e.value;
      final p = slots.first.p;
      final shape = tx.shapeOf(p, store.catById[p.categoryId]);
      final dims = tx.dimsOf(shape, p);
      final key = '${shape.name}:${shape == tx.Shape.fruit ? tx.skinOf(p).name : ''}:${dims.map((v) => v.toStringAsFixed(3)).join(',')}';
      final geo = geoCache[key] ??= _geometry(shape, dims, p);
      final mat = await _material(p, shape);
      final matrices = <three.Matrix4>[];
      final colors = <three.Color>[];
      final instSlots = <Slot>[];
      final prio = <double>[];
      for (final s in slots) {
        _fill(s, shape, dims, matrices, colors, instSlots, p, prio);
      }
      final mesh = three.InstancedMesh(geo, mat, matrices.length);
      for (var i = 0; i < matrices.length; i++) {
        mesh.setMatrixAt(i, matrices[i]);
      }
      // Taking order: top and front packs first, one slot after another,
      // so every slot of the product thins out evenly.
      final perSlot = [
        for (final s in slots) [for (var i = 0; i < instSlots.length; i++) if (instSlots[i] == s) i]..sort((a, b) => prio[a].compareTo(prio[b])),
      ];
      final order = <int>[];
      for (var r = 0; order.length < matrices.length; r++) {
        for (final list in perSlot) {
          if (r < list.length) order.add(list[r]);
        }
      }
      if (shape == tx.Shape.fruit) {
        for (var i = 0; i < colors.length; i++) {
          mesh.setColorAt(i, colors[i]);
        }
      }
      mesh.frustumCulled = false;
      _root.add(mesh);

      // one tag per slot
      final tagMat = basic(0xffffff, map: await drawTex(256, 128, (c) => tx.drawTag(c, p, tt)));
      final tagMesh = three.InstancedMesh(tagGeo, tagMat, slots.length);
      for (var i = 0; i < slots.length; i++) {
        final s = slots[i];
        final f = s.face;
        final y = f.kind == FaceKind.produce ? 0.6 : f.levels[s.level] - 0.035;
        final z = f.kind == FaceKind.produce ? 0.012 : 0.011;
        tagMesh.setMatrixAt(i, faceMatrix(f).multiply(at(s.u, y, z)));
      }
      tagMesh.frustumCulled = false;
      _root.add(tagMesh);
      _visuals[pid] = _Visual(shape, geo, mat, mesh, instSlots, matrices, order, tagMat, tagMesh, slots);
    }
  }

  three.BufferGeometry _geometry(tx.Shape shape, List<double> d, Product p) {
    final w = d[0], h = d[1], dd = d[2];
    switch (shape) {
      case tx.Shape.bottle:
        final r = w / 2;
        double prof(double t) => t < 0.04
            ? r * (0.85 + t * 3.7)
            : t < 0.62
                ? r
                : t < 0.82
                    ? r * (1 - ((t - 0.62) / 0.2) * 0.62)
                    : t < 0.92
                        ? r * 0.38
                        : r * 0.4;
        return three.LatheGeometry([
          for (final t in const [0.0, 0.03, 0.62, 0.7, 0.8, 0.9, 1.0]) three.Vector2(t == 0 || t == 1 ? 0.0001 : prof(t), t * h),
          
        ], segments: 10);
      case tx.Shape.fruit:
        // a slightly lumpy, squashed sphere; apples and the like get dimples at both poles
        final kind = tx.skinOf(p);
        final g = three.SphereGeometry(w / 2, 10, 7);
        final pos = g.getAttributeFromString('position');
        final arr = pos.array as Float32List;
        final r = w / 2;
        for (var i = 0; i < arr.length; i += 3) {
          var x = arr[i], y = arr[i + 1], z = arr[i + 2];
          final yy = y / r;
          var k = 1 + 0.025 * math.sin(x * 90 + z * 70) * math.cos(y * 80);
          if (kind == tx.Skin.smooth) k *= 1 - 0.16 * math.exp(-math.pow((1 - yy.abs()) / 0.12, 2));
          if (kind == tx.Skin.pored) k *= 1 + 0.012 * math.sin(x * 400) * math.sin(z * 400);
          x *= k;
          y *= k;
          z *= k;
          y *= kind == tx.Skin.smooth ? 0.9 : 0.95;
          arr[i] = x;
          arr[i + 1] = y;
          arr[i + 2] = z;
        }
        g.computeVertexNormals();
        g.translate(0, w / 2, 0);
        return g;
      case tx.Shape.cake:
        return three.CylinderGeometry(w / 2, w / 2, h, 18)..translate(0, h / 2, 0);
      case tx.Shape.loaf:
        return three.CapsuleGeometry(radius: h / 2, length: w - h, capSegments: 4, radialSegments: 10)
          ..rotateZ(math.pi / 2)
          ..scale(1, 1, dd / h)
          ..translate(0, h / 2, 0);
      case tx.Shape.flat:
        return three.CylinderGeometry(w / 2, w / 2 * 0.94, h, 14)..translate(0, h / 2, 0);
      default:
        return three.BoxGeometry(w, h, dd)..translate(0, h / 2, 0);
    }
  }

  three.DataTexture? _crustTex;
  final _skinTex = <tx.Skin, three.DataTexture>{};

  Future<three.Material> _material(Product p, tx.Shape shape) async {
    switch (shape) {
      case tx.Shape.fruit:
        final kind = tx.skinOf(p);
        final t = _skinTex[kind] ??= await drawTex(256, 128, (c) => tx.drawFruitSkin(c, kind));
        return std(0xffffff, map: t, roughness: kind == tx.Skin.pored ? 0.62 : kind == tx.Skin.striped ? 0.45 : 0.3);
      case tx.Shape.cake:
        final sideT = await drawTex(512, 128, (c) => tx.drawCakeSide(c, p), repeat: true);
        final topT = await drawTex(256, 256, (c) => tx.drawCakeTop(c, p));
        return three.GroupMaterial([std(0xffffff, map: sideT, roughness: 0.55), std(0xffffff, map: topT, roughness: 0.3), std(0xe8dccb)]);
      case tx.Shape.loaf:
        _crustTex ??= await drawTex(256, 128, tx.drawCrust);
        return std(0xffffff, map: _crustTex, roughness: 0.55);
      case tx.Shape.flat:
        final sesame = p.name.toLowerCase().contains('кунҷид') || tx.hash(p.sku) % 2 == 0;
        _crustTex ??= await drawTex(256, 128, tx.drawCrust);
        final top = await drawTex(256, 256, (c) => tx.drawNonTop(c, sesame));
        return three.GroupMaterial([std(0xffffff, map: _crustTex, roughness: 0.55), std(0xffffff, map: top, roughness: 0.4), std(0xb8743a)]);
      case tx.Shape.bottle:
        final water = tx.isWater(p);
        final a = tx.labelArt(p, shape);
        return std(0xffffff, map: await drawTex(a.w, a.h, a.draw), roughness: water ? 0.08 : 0.22, metalness: water ? 0.1 : 0, transparent: water, depthWrite: !water);
      case tx.Shape.tray:
        final dark = std(0x232326, roughness: 0.35);
        final a = tx.labelArt(p, shape);
        final top = std(0xffffff, map: await drawTex(a.w, a.h, a.draw));
        return three.GroupMaterial([dark, dark, top, dark, dark, dark]);
      default:
        final a = tx.labelArt(p, shape);
        final label = std(0xffffff, map: await drawTex(a.w, a.h, a.draw), roughness: 0.5);
        if (p.imageUrl != null) unawaited(_loadPhoto(p.imageUrl!, label));
        final side = std(hexOf(tx.productColor(p)), roughness: 0.5);
        side.color.scale(0.85);
        return shape == tx.Shape.carton || shape == tx.Shape.bag
            ? three.GroupMaterial([label, label, side, side, label, label])
            : three.GroupMaterial([side, side, side, side, label, label]);
    }
  }

  /// When the product has a photo, it replaces the drawn label on the front.
  Future<void> _loadPhoto(String url, three.MeshStandardMaterial mat) async {
    try {
      final res = await Dio().get<List<int>>(url, options: Options(responseType: ResponseType.bytes));
      final codec = await ui.instantiateImageCodec(Uint8List.fromList(res.data!));
      final frame = await codec.getNextFrame();
      final old = mat.map;
      mat.map = await texOf(frame.image);
      mat.needsUpdate = true;
      old?.dispose();
    } catch (_) {
      // keep the drawn label
    }
  }

  /// Places copies of a product in a slot: facings across, rows into the depth, stacks for flat goods.
  void _fill(Slot s, tx.Shape shape, List<double> d, List<three.Matrix4> out, List<three.Color> colors, List<Slot> slots, Product p, List<double> prio) {
    final w = d[0], h = d[1], dd = d[2];
    final f = s.face;
    final F = faceMatrix(f);
    final rnd = tx.mulberry(tx.hash('${p.id}:${f.id}:${_jsNum(s.u)}:${s.level}'));
    if (f.kind == FaceKind.produce) {
      // a heap of fruit in a tilted crate
      final look = tx.fruitLook(p);
      final base = lin(hexOf(look.color));
      final scale = look.scale;
      final r = w / 2;
      final big = scale > 1.5;
      final cols = ((s.w - 0.12) / (w * 1.02 * (big ? 1.2 : 1))).floor();
      final rows = ((f.depth - 0.12) / (w * 1.02)).floor();
      for (var layer = 0; layer < 2; layer++) {
        for (var i = 0; i < cols - layer; i++) {
          for (var j = 0; j < rows - layer; j++) {
            final u = s.u - s.w / 2 + 0.06 + w * 1.02 * (big ? 1.2 : 1) * (i + 0.5 + layer * 0.5);
            final zz = -0.06 - w * 1.02 * (j + 0.5 + layer * 0.5);
            final y = 0.74 + layer * r * 1.4 + (j / rows) * 0.06;
            final q = three.Quaternion().setFromEuler(three.Euler(rnd() * 0.6, rnd() * math.pi * 2, rnd() * 0.6));
            final k = 0.9 + rnd() * 0.2;
            final sc = three.Vector3(big ? scale * 0.7 * k : k * math.min(scale, 1.3), k * (big ? 0.62 : 1), k * (big ? 0.62 : 1));
            out.add(F.clone().multiply(three.Matrix4().compose(three.Vector3(u, y, zz), q, sc)));
            colors.add(base.clone().offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.1, (rnd() - 0.5) * 0.1));
            slots.add(s);
            prio.add((1 - layer) * 10000 + j * 100 + (i - (cols - layer - 1) / 2).abs() * 2);
          }
        }
      }
      return;
    }
    final y0 = f.levels[s.level];
    final clear = (s.level + 1 < f.levels.length ? f.levels[s.level + 1] : f.height) - y0 - 0.04;
    const gap = 0.012;
    final across = math.max(1, ((s.w - 0.04) / (w + gap)).floor());
    final deep = math.max(1, math.min(2, ((f.depth - 0.08) / (dd + gap)).floor()));
    final flatGoods = shape == tx.Shape.loaf || shape == tx.Shape.flat || shape == tx.Shape.tray || shape == tx.Shape.cake;
    final stack = flatGoods ? math.max(1, math.min(shape == tx.Shape.flat ? 3 : 2, (clear / (h + 0.005)).floor())) : 1;
    final span = across * (w + gap) - gap;
    for (var i = 0; i < across; i++) {
      for (var j = 0; j < deep; j++) {
        for (var k = 0; k < stack; k++) {
          final u = s.u - span / 2 + w / 2 + i * (w + gap) + (rnd() - 0.5) * 0.006;
          final zz = -0.03 - dd / 2 - j * (dd + gap) - rnd() * 0.01;
          final turn = (rnd() - 0.5) * (shape == tx.Shape.bottle ? 3 : 0.06);
          out.add(F.clone().multiply(at(u, y0 + k * (h + 0.004), zz, 1, 1, 1, turn)));
          slots.add(s);
          // top of the stack first, then the front row, then the pack nearest the tag (slot middle)
          prio.add((stack - 1 - k) * 10000 + j * 100 + (i - (across - 1) / 2).abs() * 2);
        }
      }
    }
  }

  /// A number printed the way JavaScript prints it in a template string.
  static String _jsNum(double v) {
    if (v == v.roundToDouble() && v.abs() < 1e15) return v.toInt().toString();
    return v.toString();
  }

  Future<void> _buildSigns() async {
    final l = layout;
    for (final a in l.aisles) {
      if (a.faces.isEmpty) continue;
      String names() => {for (final f in a.faces) catName(f.cat, store.lang)}.join(' · ');
      final color = store.colorOf[a.faces.first.cat.id] ?? 0x888888;
      final s1 = await _sign(names, color, '${a.num}', 2.4, 0.6);
      s1.position.setValues(a.x, 2.75, a.z0 - 0.3);
      final s2 = await _sign(names, color, '${a.num}', 2.4, 0.6);
      s2.position.setValues(a.x, 2.75, a.z1 + 0.3);
      s2.rotation.y = math.pi;
    }
    for (final f in l.faces) {
      if (f.kind != FaceKind.chiller) continue;
      final color = store.colorOf[f.cat.id] ?? 0x888888;
      final num = store.categories.indexWhere((c) => c.id == f.cat.id) + 1;
      final s = await _sign(() => catName(f.cat, store.lang), color, '$num', 3.2, 0.5);
      final p = frontPoint(f, 0, 0.12);
      s.position.setValues(p.x, f.height + 0.25, p.z);
      s.rotation.y = f.rot;
    }
    final produce = l.produce;
    if (produce != null) {
      final freshCats = <Category>[];
      for (final f in l.faces.where((f) => f.kind == FaceKind.produce)) {
        if (!freshCats.any((c) => c.id == f.cat.id)) freshCats.add(f.cat);
      }
      final color = store.colorOf[freshCats.first.id] ?? 0x3f9d3a;
      final num = store.categories.indexWhere((c) => c.id == freshCats.first.id) + 1;
      final s = await _sign(() => freshCats.map((c) => catName(c, store.lang)).join(' · '), color, '$num', 3.4, 0.7, both: true);
      s.position.setValues((produce.x0 + produce.x1) / 2, 2.8, produce.z1 - 0.5);
    }
  }

  Future<three.Mesh> _sign(String Function() text, int color, String num, double w, double h, {bool both = false}) async {
    const cw = 1024;
    final ch = ((1024 * h) / w).round();
    final mat = three.MeshBasicMaterial.fromMap({'map': three.Texture(), 'transparent': true});
    if (both) mat.side = three.DoubleSide;
    Future<void> draw() async {
      final old = mat.map;
      mat.map = await drawTex(cw, ch, (c) => tx.drawSign(c, cw.toDouble(), ch.toDouble(), text(), Color(0xFF000000 | color), num));
      mat.needsUpdate = true;
      old?.dispose();
    }

    await draw();
    _signs.add(draw);
    final m = three.Mesh(three.PlaneGeometry(w, h), mat);
    final wireMat = std(0x56565f);
    for (final k in [-0.4, 0.4]) {
      final ww = three.Mesh(three.BoxGeometry(0.01, 2, 0.01), wireMat);
      ww.position.setValues(k * w, h / 2 + 1, 0);
      m.add(ww);
    }
    _root.add(m);
    return m;
  }

  /// New language: redraw every printed thing.
  Future<void> relabel() async {
    for (final d in _signs) {
      await d();
    }
    await retag(store.products);
  }

  /// Prices or stock changed without the shelves changing.
  Future<void> retag(List<Product> products) async {
    final tt = tagText();
    for (final p in products) {
      final v = _visuals[p.id];
      if (v == null) continue;
      final old = v.tagMat.map;
      v.tagMat.map = await drawTex(256, 128, (c) => tx.drawTag(c, p, tt));
      v.tagMat.needsUpdate = true;
      old?.dispose();
    }
  }

  // ---------------------------------------------------------------- interaction
  /// The product under a screen point (−1…1), found by testing the camera ray
  /// against the shelf slots near the shopper.
  Pick? pick(double ndcX, double ndcY, [double far = 3.2]) {
    if (_visuals.isEmpty) return null;
    final t = math.tan(camera.fov * math.pi / 360);
    var dx = ndcX * t * camera.aspect;
    var dy = ndcY * t;
    var dz = -1.0;
    final cp = math.cos(camera.rotation.x), sp = math.sin(camera.rotation.x);
    final y1 = dy * cp - dz * sp;
    final z1 = dy * sp + dz * cp;
    dy = y1;
    dz = z1;
    final cy = math.cos(camera.rotation.y), sy = math.sin(camera.rotation.y);
    final x2 = dx * cy + dz * sy;
    final z2 = -dx * sy + dz * cy;
    dx = x2;
    dz = z2;
    final len = math.sqrt(dx * dx + dy * dy + dz * dz);
    dx /= len;
    dy /= len;
    dz /= len;
    final ox = camera.position.x, oy = camera.position.y, oz = camera.position.z;
    Pick? best;
    for (final s in layout.slots) {
      final f = s.face;
      final c = frontPoint(f, s.u, 0);
      if ((c.x - ox).abs() > far + 1 || (c.z - oz).abs() > far + 1) continue;
      final b = _slotBox(s);
      final rc = math.cos(-f.rot), rs = math.sin(-f.rot);
      final px = ox - f.x, pz = oz - f.z;
      final lox = px * rc + pz * rs;
      final loz = -px * rs + pz * rc;
      final ldx = dx * rc + dz * rs;
      final ldz = -dx * rs + dz * rc;
      final hit = _rayBox(lox, oy, loz, ldx, dy, ldz, b);
      if (hit != null && hit <= far && (best == null || hit < best.dist)) best = Pick(s.p, s, hit);
    }
    return best;
  }

  // slot box in face space (the highlight box, plus the tag under it)
  List<double> _slotBox(Slot s) {
    final f = s.face;
    double y0, y1;
    if (f.kind == FaceKind.produce) {
      y0 = 0.55;
      y1 = 0.95;
    } else {
      y0 = f.levels[s.level] - 0.08;
      y1 = s.level + 1 < f.levels.length ? f.levels[s.level + 1] - 0.05 : f.height - 0.04;
    }
    return [s.u - s.w / 2 + 0.02, y0, -f.depth + 0.02, s.u + s.w / 2 - 0.02, y1, 0.02];
  }

  double? _rayBox(double ox, double oy, double oz, double dx, double dy, double dz, List<double> b) {
    var tmin = 0.0, tmax = double.infinity;
    final o = [ox, oy, oz], d = [dx, dy, dz];
    for (var i = 0; i < 3; i++) {
      if (d[i].abs() < 1e-9) {
        if (o[i] < b[i] || o[i] > b[i + 3]) return null;
        continue;
      }
      var t1 = (b[i] - o[i]) / d[i];
      var t2 = (b[i + 3] - o[i]) / d[i];
      if (t1 > t2) (t1, t2) = (t2, t1);
      tmin = math.max(tmin, t1);
      tmax = math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
    return tmin;
  }

  void showHighlight(Slot? slot) {
    if (slot == null) {
      _highlight.visible = false;
      return;
    }
    final f = slot.face;
    double y0, y1;
    if (f.kind == FaceKind.produce) {
      y0 = 0.7;
      y1 = 0.95;
    } else {
      y0 = f.levels[slot.level];
      y1 = slot.level + 1 < f.levels.length ? f.levels[slot.level + 1] - 0.05 : f.height - 0.04;
    }
    final m = faceMatrix(f).multiply(at(slot.u, (y0 + y1) / 2, -f.depth / 2 + 0.02, slot.w - 0.04, y1 - y0, f.depth - 0.02));
    _highlight.matrix.setFrom(m);
    _highlight.matrixWorldNeedsUpdate = true;
    _highlight.visible = true;
  }

  /// The pack the shopper is aiming at when they take one: a pack from that slot leaves the shelf.
  void aimAt(Pick? pick) => _aim = pick;

  // Each pack in the basket leaves a gap on the shelf; putting it back fills the gap.
  void _thinShelves(List<({Product p, int q})> lines) {
    final q = {for (final l in lines) l.p.id: l.q};
    final gone = three.Matrix4().makeScale(0, 0, 0);
    for (final e in _visuals.entries) {
      final v = e.value;
      final n = math.min(q[e.key] ?? 0, v.order.length);
      if (n == v.hidden.length) continue;
      while (v.hidden.length < n) {
        final inst = _packToTake(e.key, v);
        v.hidden.add(inst);
        v.mesh.setMatrixAt(inst, gone);
      }
      // putting back: the last pack taken goes back to its own place
      while (v.hidden.length > n) {
        final inst = v.hidden.removeLast();
        v.mesh.setMatrixAt(inst, v.base[inst]);
      }
      v.mesh.instanceMatrix?.needsUpdate = true;
    }
    _aim = null;
  }

  // A pack from the aimed slot; otherwise (basket, search) the next pack in order.
  int _packToTake(int pid, _Visual v) {
    final a = _aim;
    bool free(int i) => i >= 0 && !v.hidden.contains(i);
    if (a != null && a.product.id == pid) {
      for (final i in v.order) {
        if (v.slots[i] == a.slot && free(i)) return i;
      }
    }
    return v.order.firstWhere(free, orElse: () => v.order.first);
  }

  /// A copy of the pack flies from the shelf into the trolley (or towards the bottom of the screen).
  void flyToBasket(Pick pick) {
    final v = _visuals[pick.product.id];
    if (v == null) return;
    // the shelf has already lost the pack: it flies from the gap it left
    final inst = v.hidden.isNotEmpty ? v.hidden.last : v.slots.indexOf(pick.slot);
    if (inst < 0) return;
    final from = v.base[inst].clone();
    final mat = v.shape == tx.Shape.fruit ? std(hexOf(tx.fruitLook(pick.product).color)) : v.mat;
    final obj = three.Mesh(v.geo, mat);
    obj.matrixAutoUpdate = false;
    scene.add(obj);
    final p0 = three.Vector3();
    final q0 = three.Quaternion();
    final s0 = three.Vector3();
    from.decompose(p0, q0, s0);
    _anims.add(_Anim(obj, 0.38, (k) {
      final three.Vector3 target;
      if (carrying) {
        _trolley.updateMatrixWorld(true);
        target = _trolley.localToWorld(three.Vector3(0, 0.75, -0.5));
      } else {
        camera.updateMatrixWorld(true);
        target = three.Vector3(0.35, -0.42, -0.6)..applyMatrix4(camera.matrixWorld);
      }
      final e = k * k * (3 - 2 * k);
      final p = p0.clone()..lerp(target, e);
      p.y += math.sin(k * math.pi) * 0.15;
      final s = s0.clone()..scale(1 - e * 0.75);
      obj.matrix.compose(p, q0, s);
      obj.matrixWorldNeedsUpdate = true;
    }));
  }

  // ---------------------------------------------------------------- trolley
  Future<three.Group> _buildTrolley() async {
    final g = three.Group();
    final b = Batch();
    final wire = std(0x9aa1ab, metalness: 0.85, roughness: 0.28);
    final redM = std(0xd8232a, roughness: 0.4);
    final dark = std(0x26262a, roughness: 0.6);
    final cyl = three.CylinderGeometry(1, 1, 1, 6);
    void rod(List<double> a, List<double> c, [double r = 0.0045, three.Material? mat]) {
      final A = three.Vector3(a[0], a[1], a[2]);
      final C = three.Vector3(c[0], c[1], c[2]);
      final dir = C.clone().sub(A);
      final len = dir.length;
      final q = three.Quaternion().setFromUnitVectors(up, dir.normalize());
      final mid = three.Vector3((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
      b.add(cyl, mat ?? wire, three.Matrix4().compose(mid, q, three.Vector3(r, len, r)));
    }

    double lerp(double a, double c, double t) => a + (c - a) * t;
    ({double z, double hw, double y}) mix(({double z, double hw, double y}) a, ({double z, double hw, double y}) c, double t) =>
        (z: lerp(a.z, c.z, t), hw: lerp(a.hw, c.hw, t), y: lerp(a.y, c.y, t));
    ({double z, double hw, double y}) rim(double t) => (z: lerp(-0.1, -0.92, t), hw: lerp(0.29, 0.24, t), y: lerp(0.98, 0.95, t));
    ({double z, double hw, double y}) bot(double t) => (z: lerp(-0.16, -0.86, t), hw: lerp(0.26, 0.22, t), y: 0.5);
    for (var i = 0; i <= 14; i++) {
      final r = rim(i / 14);
      final o = bot(i / 14);
      for (final sd in [-1, 1]) {
        rod([sd * o.hw, o.y, o.z], [sd * r.hw, r.y, r.z]);
      }
    }
    for (var k = 0; k <= 4; k++) {
      final p0 = mix(bot(0), rim(0), k / 4);
      final p1 = mix(bot(1), rim(1), k / 4);
      for (final sd in [-1, 1]) {
        rod([sd * p0.hw, p0.y, p0.z], [sd * p1.hw, p1.y, p1.z], k == 4 ? 0.008 : 0.0045);
      }
    }
    for (final t in [0.0, 1.0]) {
      final r = rim(t);
      final o = bot(t);
      for (var i = 0; i <= 10; i++) {
        final x = -1 + (2 * i) / 10;
        rod([x * o.hw, o.y, o.z], [x * r.hw, r.y, r.z]);
      }
      for (var k = 0; k <= 4; k++) {
        final p = mix(o, r, k / 4);
        rod([-p.hw, p.y, p.z], [p.hw, p.y, p.z], k == 4 ? 0.008 : 0.0045);
      }
    }
    for (var i = 0; i <= 8; i++) {
      final x = -1 + (2 * i) / 8;
      rod([x * bot(0).hw, 0.5, bot(0).z], [x * bot(1).hw, 0.5, bot(1).z]);
    }
    for (var k = 0; k <= 10; k++) {
      final o = bot(k / 10);
      rod([-o.hw, 0.5, o.z], [o.hw, 0.5, o.z]);
    }
    for (final sd in [-1, 1]) {
      rod([sd * 0.27, 0.98, -0.08], [sd * 0.25, 0.12, -0.12], 0.011);
      rod([sd * 0.25, 0.12, -0.12], [sd * 0.2, 0.12, -0.95], 0.011);
      rod([sd * 0.22, 0.5, -0.86], [sd * 0.2, 0.12, -0.95], 0.009);
      rod([sd * 0.29, 0.98, -0.1], [sd * 0.31, 1.03, 0.08], 0.01);
    }
    for (var i = 0; i <= 6; i++) {
      rod([-0.22, 0.16, -0.2 - i * 0.11], [0.22, 0.16, -0.2 - i * 0.11], 0.004);
    }
    final wheel = three.CylinderGeometry(0.05, 0.05, 0.035, 14)..rotateZ(math.pi / 2);
    for (final (x, z) in [(-0.25, -0.12), (0.25, -0.12), (-0.2, -0.95), (0.2, -0.95)]) {
      b.add(wheel, dark, at(x, 0.05, z));
      rod([x, 0.12, z], [x, 0.06, z], 0.01, dark);
    }
    rod([-0.33, 1.03, 0.08], [0.33, 1.03, 0.08], 0.02, redM);
    b.build(g);
    final plateMat = basic(0xffffff, map: await drawTex(512, 96, (c) => tx.drawBrandPlate(c, brand)), toneMapped: false);
    final plate = three.Mesh(three.PlaneGeometry(0.42, 0.078), plateMat);
    plate.position.setValues(0, 1.0, 0.105);
    plate.rotation.x = -0.35;
    g.add(plate);
    g.add(_cartLoad);
    _hands = _buildHands();
    g.add(_hands);
    return g;
  }

  /// The shopper's own arms and hands gripping the handle (trolley space: the eye is at z = +0.7).
  /// An overhand grip: the back of the hand on top, jointed fingers over the far side of the bar,
  /// the thumb under it; coat sleeves with soft folds.
  three.Group _buildHands() {
    final g = three.Group();
    final b = Batch();
    final skin = std(0xb4805f, roughness: 0.6);
    final nail = std(0xd9a99a, roughness: 0.3);
    final coat = std(0x46506a, roughness: 0.9);
    final rib = std(0x2a3142, roughness: 0.95);
    three.Vector3 v3(double x, double y, double z) => three.Vector3(x, y, z);
    three.Vector3 mix(three.Vector3 a, three.Vector3 c, double t) => a.clone()..lerp(c, t);
    three.Matrix4 along(three.Vector3 a, three.Vector3 c) =>
        three.Matrix4().compose(mix(a, c, 0.5), three.Quaternion().setFromUnitVectors(up, (c.clone().sub(a)).normalize()), v3(1, 1, 1));
    void seg(three.Vector3 a, three.Vector3 c, double r, three.Material mat) => b.add(
        three.CapsuleGeometry(radius: r, length: math.max(0.001, a.distanceTo(c)), capSegments: 4, radialSegments: 10), mat, along(a, c));
    void ball(three.Vector3 p, double r, three.Material mat) => b.add(three.SphereGeometry(r, 12, 8), mat, at(p.x, p.y, p.z));

    var fold = 7;
    void sleeve(three.Vector3 a, three.Vector3 c, double r0, double r1) {
      final len = a.distanceTo(c);
      final geo = three.CylinderGeometry(r1, r0, len, 20, 16, true);
      final arr = geo.getAttributeFromString('position').array as Float32List;
      final ph = fold++;
      for (var i = 0; i < arr.length; i += 3) {
        final t = arr[i + 1] / len + 0.5;
        final ang = math.atan2(arr[i + 2], arr[i]);
        final w = 1 + 0.07 * math.sin(t * 19 + ph + math.sin(ang * 2 + ph) * 1.4) * math.sin(t * math.pi) + 0.03 * math.sin(ang * 3 + t * 7);
        arr[i] *= w;
        arr[i + 2] *= w;
      }
      geo.computeVertexNormals();
      b.add(geo, coat, along(a, c));
    }

    const by = 1.03, bz = 0.08; // the handle's axis
    // a point around the bar: angle 0 on top, growing over the far side and under
    three.Vector3 around(double x, double th, double r) => v3(x, by + math.cos(th) * r, bz - math.sin(th) * r);
    for (final sd in [-1.0, 1.0]) {
      final hx = sd * 0.19;
      final wrist = v3(hx + sd * 0.008, 1.07, 0.175);
      final elbow = v3(sd * 0.3, 1.16, 0.5);
      sleeve(v3(sd * 0.25, 1.36, 0.7), elbow, 0.056, 0.052);
      ball(elbow, 0.054, coat);
      final cuffAt = mix(wrist, elbow, 0.12);
      sleeve(elbow, cuffAt, 0.053, 0.048);
      final cuffEnd = mix(wrist, elbow, 0.035);
      b.add(three.CylinderGeometry(0.044, 0.047, cuffAt.distanceTo(cuffEnd), 18), rib, along(cuffEnd, cuffAt));
      seg(mix(wrist, elbow, 0.08), wrist, 0.03, skin);
      // the back of the hand, and the ball of the thumb under it
      final front = around(hx, -0.3, 0.036);
      final dir = front.clone().sub(wrist);
      final len = dir.length;
      final palmQ = three.Quaternion().setFromUnitVectors(v3(0, 0, -1), dir.normalize());
      final sphere = three.SphereGeometry(1, 16, 12);
      final mid = mix(wrist, front, 0.5);
      b.add(sphere, skin, three.Matrix4().compose(v3(mid.x, mid.y - 0.004, mid.z), palmQ, v3(0.042, 0.015, len * 0.6)));
      final heel = mix(wrist, front, 0.35);
      b.add(sphere, skin, three.Matrix4().compose(v3(heel.x - sd * 0.026, heel.y - 0.016, heel.z), palmQ, v3(0.019, 0.017, 0.033)));
      for (var k = 0; k < 4; k++) {
        final fx = hx - sd * (1.5 - k) * 0.0215; // the index finger toward the middle of the bar
        final back = const [0.004, 0.0, 0.003, 0.01][k];
        final s = const [0.95, 1.0, 0.96, 0.8][k];
        final r = const [0.0098, 0.0103, 0.0096, 0.0085][k];
        final knuckle = around(fx, -0.3 - back * 8, 0.036 + back);
        final j1 = around(fx, 0.75 * s + 0.1, 0.03);
        final j2 = around(fx, 1.75 * s + 0.15, 0.029);
        ball(knuckle, r, skin);
        seg(knuckle, j1, r, skin);
        seg(j1, j2, r * 0.93, skin);
        seg(j2, around(fx, 2.35 * s + 0.2, 0.028), r * 0.85, skin);
        ball(around(fx, 1.75 * s + 0.35, 0.031), r * 0.6, nail);
      }
      // the thumb: from the heel of the hand down and under the bar, toward the middle
      final t0 = v3(wrist.x - sd * 0.03, wrist.y - 0.022, wrist.z - 0.022);
      final t1 = v3(hx - sd * 0.044, 1.012, 0.112);
      final t2 = v3(hx - sd * 0.048, 0.999, 0.097);
      seg(t0, t1, 0.0125, skin);
      seg(t1, t2, 0.0112, skin);
      seg(t2, v3(hx - sd * 0.046, 0.996, 0.08), 0.0102, skin);
    }
    b.build(g);
    return g;
  }

  /// The cashier at till i scans goods (null: everybody rests).
  void setScanning(int? i) => _decor?.setScanning(i);

  /// Where the other shoppers stand, so you cannot walk through them.
  List<Pt> shopperBodies() => _shoppers?.bodies() ?? const [];

  /// Floor area of the parked trolley, so you cannot walk through it.
  Rect? parkedRect() {
    if (carrying) return null;
    final cx = _parked.x - math.sin(_parked.yaw) * 0.5;
    final cz = _parked.z - math.cos(_parked.yaw) * 0.5;
    const r = 0.42;
    return Rect(cx - r, cz - r, cx + r, cz + r);
  }

  /// Leave the trolley where it stands, or take it back when it is near.
  String toggleCart(double x, double z, double yaw) {
    if (carrying) {
      carrying = false;
      _parked = (x: _trolley.position.x, z: _trolley.position.z, yaw: _trolley.rotation.y);
      return 'park';
    }
    if (math.sqrt(math.pow(x - _parked.x, 2) + math.pow(z - _parked.z, 2)) > 2) return 'far';
    carrying = true;
    _cartYaw = yaw;
    return 'take';
  }

  /// Piles the basket's goods into the trolley.
  void setCart(List<({Product p, int q})> lines) {
    _thinShelves(lines);
    for (final c in List.of(_cartLoad.children)) {
      _cartLoad.remove(c);
    }
    const cols = 4;
    const rows = 6;
    final hm = List<double>.filled(cols * rows, 0.51);
    final per = <int, List<three.Matrix4>>{};
    final tint = <int, List<three.Color>>{};
    var turn = 0;
    outer:
    for (final l in lines) {
      final v = _visuals[l.p.id];
      if (v == null) continue;
      final shape = v.shape;
      final d = tx.dimsOf(shape, l.p);
      final h = d[1], dd = d[2];
      final n = shape == tx.Shape.fruit ? math.min(16, l.q * 4) : math.min(8, l.q);
      final rnd = tx.mulberry(tx.hash('cart:${l.p.id}'));
      for (var i = 0; i < n; i++) {
        var best = -1;
        for (var k = 0; k < hm.length; k++) {
          final c = (k + turn) % hm.length;
          if (best < 0 || hm[c] < hm[best] - 0.01) best = c;
        }
        turn += 5;
        if (hm[best] > 0.98) break outer;
        final cx = -0.18 + (best % cols) * 0.12 + (rnd() - 0.5) * 0.03;
        final cz = -0.22 - (best ~/ cols) * 0.115 + (rnd() - 0.5) * 0.03;
        final lie = const [tx.Shape.box, tx.Shape.carton, tx.Shape.bag, tx.Shape.bar, tx.Shape.bottle].contains(shape);
        final yaw = rnd() * math.pi * 2;
        final three.Matrix4 m;
        if (lie) {
          final rot = three.Matrix4().makeRotationY(yaw).multiply(three.Matrix4().makeRotationX(-math.pi / 2 + (rnd() - 0.5) * 0.3));
          m = three.Matrix4().makeTranslation(cx, hm[best] + dd / 2, cz).multiply(rot).multiply(three.Matrix4().makeTranslation(0, -h / 2, 0));
          hm[best] += dd * 0.95;
        } else {
          final k = shape == tx.Shape.fruit ? 0.9 + rnd() * 0.2 : 1.0;
          m = three.Matrix4().compose(
            three.Vector3(cx, hm[best] - (shape == tx.Shape.fruit ? h * 0.15 : 0), cz),
            three.Quaternion().setFromEuler(three.Euler((rnd() - 0.5) * 0.4, yaw, (rnd() - 0.5) * 0.4)),
            three.Vector3(k, k, k),
          );
          hm[best] += h * (shape == tx.Shape.fruit ? 0.75 : 0.95);
        }
        per.putIfAbsent(l.p.id, () => []).add(m);
        if (shape == tx.Shape.fruit) {
          tint.putIfAbsent(l.p.id, () => []).add(lin(hexOf(tx.fruitLook(l.p).color))..offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.1));
        }
      }
    }
    for (final e in per.entries) {
      final v = _visuals[e.key]!;
      final mesh = three.InstancedMesh(v.geo, v.mat, e.value.length);
      for (var i = 0; i < e.value.length; i++) {
        mesh.setMatrixAt(i, e.value[i]);
      }
      final t = tint[e.key];
      if (t != null) {
        for (var i = 0; i < t.length; i++) {
          mesh.setColorAt(i, t[i]);
        }
      }
      mesh.frustumCulled = false;
      _cartLoad.add(mesh);
    }
  }

  void _moveTrolley(double dt, double x, double z, double yaw) {
    _hands?.visible = carrying;
    if (!carrying) {
      _trolley.position.setValues(_parked.x, 0, _parked.z);
      _trolley.rotation.y = _parked.yaw;
      return;
    }
    var d = yaw - _cartYaw;
    d = math.atan2(math.sin(d), math.cos(d));
    // follows the view closely, so it never swings outside the collision circles
    _cartYaw += d * math.min(1, dt * 30);
    const off = 0.7;
    _trolley.position.setValues(x - math.sin(_cartYaw) * off, 0, z - math.cos(_cartYaw) * off);
    _trolley.rotation.y = _cartYaw;
  }

  // ---------------------------------------------------------------- route
  void setRoute(List<Pt>? pts) {
    _routePts = pts ?? [];
    _routeEnd.visible = pts != null && pts.isNotEmpty;
    if (pts != null && pts.isNotEmpty) _routeEnd.position.setValues(pts.last.x, 0, pts.last.z);
    _layRoute();
  }

  void _layRoute() {
    final pts = _routePts;
    var n = 0;
    if (pts.length > 1) {
      const stepLen = 0.75;
      var carry = (_routePhase % 1) * stepLen + 0.6;
      for (var i = 1; i < pts.length && n < 400; i++) {
        final a = pts[i - 1];
        final b = pts[i];
        final dx = b.x - a.x;
        final dz = b.z - a.z;
        final len = math.sqrt(dx * dx + dz * dz);
        final ang = math.atan2(-dx, -dz);
        var s = carry;
        for (; s < len && n < 400; s += stepLen) {
          _route.setMatrixAt(n++, at(a.x + (dx * s) / len, 0.012, a.z + (dz * s) / len, 1, 1, 1, ang));
        }
        carry = s - len;
      }
    }
    _route.count = n;
    _route.instanceMatrix?.needsUpdate = true;
  }

  // ---------------------------------------------------------------- frame
  void update(double dt, double x, double z, double yaw, double pitch, double bob) {
    camera.position.setValues(x, eye + bob, z);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
    _moveTrolley(dt, x, z, yaw);
    _time += dt;
    // draw only what is in the picture
    final v = _view..set(x, z, yaw, pitch, camera.fov, camera.aspect);
    for (final p in _visuals.values) {
      final on = v.sees(p.cx, p.cz, p.r, 34);
      p.mesh.visible = on;
      p.tagMesh.visible = on && v.dist(p.cx, p.cz) - p.r < 9; // too small to read farther away
    }
    final o = _outside;
    if (o != null) {
      o.group.visible = v.seesStreet;
      if (o.group.visible) o.update(_time, dt);
    }
    _decor?.update(_time, dt, v);
    _shoppers?.update(dt, _time, Pt(x, z), v);
    for (var i = _anims.length - 1; i >= 0; i--) {
      final a = _anims[i];
      a.t += dt;
      final k = math.min(1.0, a.t / a.dur);
      a.step(k);
      if (k >= 1) {
        scene.remove(a.obj);
        _anims.removeAt(i);
      }
    }
    if (_routePts.length > 1) {
      _routePhase += dt * 1.2;
      _layRoute();
      _pin.position.y = 2.1 + math.sin(_routePhase * 3) * 0.08;
      _pin.rotation.y += dt * 2;
    }
  }
}
