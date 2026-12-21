// Shared 3D helpers (web: src/world/util.ts).
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/painting.dart' show Color;
import 'package:three_js/three_js.dart' as three;

import 'package:flutter/services.dart' show rootBundle;

import 'layout.dart';
import 'textures.dart' as tx;

final up = three.Vector3(0, 1, 0);

/// sRGB hex → the linear colour three.js works in.
three.Color lin(int hex) => three.Color.fromHex32(hex & 0xFFFFFF)..convertSRGBToLinear();
int hexOf(Color c) => c.toARGB32() & 0xFFFFFF;

three.Matrix4 at(double x, double y, double z, [double sx = 1, double sy = 1, double sz = 1, double rotY = 0]) {
  final q = three.Quaternion().setFromAxisAngle(up, rotY);
  return three.Matrix4().compose(three.Vector3(x, y, z), q, three.Vector3(sx, sy, sz));
}

three.Matrix4 faceMatrix(Face f) => at(f.x, 0, f.z, 1, 1, 1, f.rot);

/// Physically based material (the website's `lambert`).
three.MeshStandardMaterial std(int hex,
    {three.Texture? map, double roughness = 0.72, double metalness = 0, int? emissive, double emissiveIntensity = 1, bool transparent = false, double opacity = 1, bool depthWrite = true}) {
  // Metal needs an environment to mirror. There is none here, so real metalness
  // turns black (gold stars went green): keep only a hint of it.
  final m = three.MeshStandardMaterial.fromMap({
    'color': lin(hex),
    'roughness': roughness,
    'metalness': metalness * 0.2,
    'map': ?map,
    if (emissive != null) 'emissive': lin(emissive),
    if (emissive != null) 'emissiveIntensity': emissiveIntensity,
    if (transparent) 'transparent': true,
    if (opacity != 1) 'opacity': opacity,
    if (!depthWrite) 'depthWrite': false,
  });
  m.fog = true;
  return m;
}

three.MeshBasicMaterial basic(int hex, {three.Texture? map, bool transparent = false, double opacity = 1, bool depthWrite = true, bool toneMapped = true, bool fog = true}) {
  final m = three.MeshBasicMaterial.fromMap({
    'color': lin(hex),
    'map': ?map,
    if (transparent) 'transparent': true,
    if (opacity != 1) 'opacity': opacity,
    if (!depthWrite) 'depthWrite': false,
    if (!toneMapped) 'toneMapped': false,
  });
  m.fog = fog;
  return m;
}

/// Image → texture (sRGB, mipmapped).
Future<three.DataTexture> texOf(ui.Image img, {bool repeat = false}) async {
  final bd = await img.toByteData(format: ui.ImageByteFormat.rawStraightRgba);
  final t = three.DataTexture(Uint8List.fromList(bd!.buffer.asUint8List()), img.width, img.height);
  t.flipY = true;
  t.colorSpace = three.SRGBColorSpace;
  t.magFilter = three.LinearFilter;
  t.minFilter = three.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = three.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

Future<three.DataTexture> drawTex(int w, int h, void Function(ui.Canvas) draw, {bool repeat = false}) =>
    texOf(tx.raster(w, h, draw), repeat: repeat);

/// Loads the atlas silk pattern for the textures and returns it as a repeating texture.
Future<three.DataTexture> atlasTex() async {
  if (tx.atlasImg == null) {
    final bd = await rootBundle.load('assets/img/atlas.png');
    final codec = await ui.instantiateImageCodec(bd.buffer.asUint8List(bd.offsetInBytes, bd.lengthInBytes));
    tx.atlasImg = (await codec.getNextFrame()).image;
  }
  return texOf(tx.atlasImg!, repeat: true);
}

/// A flat w×h panel whose picture repeats every [tile] metres across (atlas is 192×320).
three.BufferGeometry tiled(double w, double h, double tile) {
  final g = three.PlaneGeometry(w, h);
  final uv = g.getAttributeFromString('uv').array as Float32List;
  for (var i = 0; i < uv.length; i += 2) {
    uv[i] *= w / tile;
    uv[i + 1] *= h / (tile * 320 / 192);
  }
  return g;
}

/// Collects static pieces and merges them into one mesh per material.
class Batch {
  final _groups = <three.Material, List<three.BufferGeometry>>{};
  void add(three.BufferGeometry geo, three.Material mat, three.Matrix4 m) {
    final g = geo.index != null ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m);
    _groups.putIfAbsent(mat, () => []).add(g);
  }

  void build(three.Object3D parent) {
    for (final e in _groups.entries) {
      var n = 0;
      for (final g in e.value) {
        n += (g.getAttributeFromString('position').count as num).toInt();
      }
      final pos = Float32List(n * 3);
      final nor = Float32List(n * 3);
      final uv = Float32List(n * 2);
      var o = 0;
      for (final g in e.value) {
        final p = g.getAttributeFromString('position');
        final nn = g.getAttributeFromString('normal');
        final u = g.getAttributeFromString('uv');
        final c = (p.count as num).toInt();
        for (var i = 0; i < c * 3; i++) {
          pos[o * 3 + i] = (p.array[i] as num).toDouble();
          if (nn != null) nor[o * 3 + i] = (nn.array[i] as num).toDouble();
        }
        if (u != null) {
          for (var i = 0; i < c * 2; i++) {
            uv[o * 2 + i] = (u.array[i] as num).toDouble();
          }
        }
        o += c;
        g.dispose();
      }
      final merged = three.BufferGeometry()
        ..setAttributeFromString('position', three.Float32BufferAttribute(pos, 3))
        ..setAttributeFromString('normal', three.Float32BufferAttribute(nor, 3))
        ..setAttributeFromString('uv', three.Float32BufferAttribute(uv, 2));
      final mesh = three.Mesh(merged, e.key);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      parent.add(mesh);
    }
    _groups.clear();
  }
}

/// The Park–Miller generator the website uses for decoration ("seed * 16807 % 2147483647").
double Function() lcg(int seed) {
  var s = seed;
  return () {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/// A star outline for extruded stars.
three.Shape starShape(double r1, double r2) {
  final s = three.Shape();
  for (var i = 0; i < 10; i++) {
    final r = i.isOdd ? r2 : r1;
    final a = (i / 10) * math.pi * 2 + math.pi / 2;
    final x = math.cos(a) * r;
    final y = math.sin(a) * r;
    if (i == 0) {
      s.moveTo(x, y);
    } else {
      s.lineTo(x, y);
    }
  }
  s.closePath();
  return s;
}

/// A capsule hanging down from its top end (arms and legs).
three.Mesh limb(double len, double r, three.Material mat) {
  final g = three.CapsuleGeometry(radius: r, length: math.max(0.01, len - 2 * r), capSegments: 4, radialSegments: 10)..translate(0, -len / 2, 0);
  return three.Mesh(g, mat);
}
