// A* on a grid over the floor, then string-pulling so the route is a few straight legs
// (web: src/world/path.ts).
import 'dart:math' as math;
import 'dart:typed_data';

import 'layout.dart';

class PathGrid {
  final double cell = 0.25;
  late final int cols;
  late final int rows;
  late final Uint8List _blocked;

  PathGrid(double W, double D, List<Rect> solids, [double pad = 0.42]) {
    cols = (W / cell).ceil();
    rows = (D / cell).ceil();
    _blocked = Uint8List(cols * rows);
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        final x = (c + 0.5) * cell;
        final z = -(r + 0.5) * cell;
        final hit = x < pad || x > W - pad || z > -pad || z < -D + pad ||
            solids.any((s) => x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad);
        if (hit) _blocked[r * cols + c] = 1;
      }
    }
  }

  int _idx(double x, double z) {
    final c = math.min(cols - 1, math.max(0, (x / cell).floor()));
    final r = math.min(rows - 1, math.max(0, (-z / cell).floor()));
    return r * cols + c;
  }

  bool _free(int i) => _blocked[i] == 0;
  Pt _pos(int i) => Pt(((i % cols) + 0.5) * cell, -((i ~/ cols) + 0.5) * cell);

  // nearest open cell (spiral search)
  int _open(int i) {
    if (_free(i)) return i;
    final c0 = i % cols;
    final r0 = i ~/ cols;
    for (var d = 1; d < 40; d++) {
      for (var dr = -d; dr <= d; dr++) {
        for (var dc = -d; dc <= d; dc++) {
          if (math.max(dr.abs(), dc.abs()) != d) continue;
          final r = r0 + dr;
          final c = c0 + dc;
          if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
          final j = r * cols + c;
          if (_free(j)) return j;
        }
      }
    }
    return i;
  }

  /// Is the straight line between two points clear?
  bool sees(Pt a, Pt b) {
    final dist = math.sqrt(math.pow(b.x - a.x, 2) + math.pow(b.z - a.z, 2));
    final steps = (dist / (cell * 0.5)).ceil();
    for (var s = 1; s < steps; s++) {
      final t = s / steps;
      if (!_free(_idx(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t))) return false;
    }
    return true;
  }

  List<Pt> find(Pt from, Pt to) {
    final start = _open(_idx(from.x, from.z));
    final goal = _open(_idx(to.x, to.z));
    final n = cols * rows;
    final g = Float32List(n)..fillRange(0, n, double.infinity);
    final came = Int32List(n)..fillRange(0, n, -1);
    final closed = Uint8List(n);
    // binary heap of (f, i)
    final hf = <double>[];
    final hi = <int>[];
    void push(double f, int i) {
      hf.add(f);
      hi.add(i);
      var k = hf.length - 1;
      while (k > 0) {
        final p = (k - 1) >> 1;
        if (hf[p] <= hf[k]) break;
        final tf = hf[p];
        hf[p] = hf[k];
        hf[k] = tf;
        final ti = hi[p];
        hi[p] = hi[k];
        hi[k] = ti;
        k = p;
      }
    }

    int pop() {
      final top = hi[0];
      final lf = hf.removeLast();
      final li = hi.removeLast();
      if (hf.isNotEmpty) {
        hf[0] = lf;
        hi[0] = li;
        var k = 0;
        for (;;) {
          final l = 2 * k + 1;
          final r = l + 1;
          var m = k;
          if (l < hf.length && hf[l] < hf[m]) m = l;
          if (r < hf.length && hf[r] < hf[m]) m = r;
          if (m == k) break;
          final tf = hf[m];
          hf[m] = hf[k];
          hf[k] = tf;
          final ti = hi[m];
          hi[m] = hi[k];
          hi[k] = ti;
          k = m;
        }
      }
      return top;
    }

    final gc = goal % cols;
    final gr = goal ~/ cols;
    double h(int i) {
      final dc = ((i % cols) - gc).abs();
      final dr = ((i ~/ cols) - gr).abs();
      return math.max(dc, dr) + 0.414 * math.min(dc, dr);
    }

    g[start] = 0;
    push(h(start), start);
    const nb = [
      [1, 0, 1.0], [-1, 0, 1.0], [0, 1, 1.0], [0, -1, 1.0],
      [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414],
    ];
    var found = false;
    while (hf.isNotEmpty) {
      final i = pop();
      if (closed[i] == 1) continue;
      if (i == goal) {
        found = true;
        break;
      }
      closed[i] = 1;
      final c = i % cols;
      final r = i ~/ cols;
      for (final e in nb) {
        final dc = e[0] as int;
        final dr = e[1] as int;
        final cost = e[2] as double;
        final cc = c + dc;
        final rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        final j = rr * cols + cc;
        if (!_free(j) || closed[j] == 1) continue;
        if (dc != 0 && dr != 0 && (!_free(r * cols + cc) || !_free(rr * cols + c))) continue;
        final ng = g[i] + cost;
        if (ng < g[j]) {
          g[j] = ng;
          came[j] = i;
          push(ng + h(j), j);
        }
      }
    }
    if (!found) return [from, to];
    final cells = <Pt>[];
    for (var i = goal; i != -1; i = came[i]) {
      cells.add(_pos(i));
    }
    final path = cells.reversed.toList();
    path[0] = from;
    // string pulling
    final out = [path[0]];
    var k = 0;
    while (k < path.length - 1) {
      var far = k + 1;
      for (var j = path.length - 1; j > k + 1; j--) {
        if (sees(path[k], path[j])) {
          far = j;
          break;
        }
      }
      out.add(path[far]);
      k = far;
    }
    return out;
  }
}

double pathLength(List<Pt> pts) {
  var d = 0.0;
  for (var i = 1; i < pts.length; i++) {
    final dx = pts[i].x - pts[i - 1].x;
    final dz = pts[i].z - pts[i - 1].z;
    d += math.sqrt(dx * dx + dz * dz);
  }
  return d;
}
