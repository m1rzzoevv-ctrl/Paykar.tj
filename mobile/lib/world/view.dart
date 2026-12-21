// What the shopper can see right now, so the rest of the store is not drawn.
import 'dart:math' as math;

class View {
  double x = 0, z = 0;
  double _fx = 0, _fz = -1; // forward on the floor
  double _sin = 1, _cos = 0; // of half the horizontal angle
  bool _steep = false;

  void set(double x, double z, double yaw, double pitch, double fovDeg, double aspect) {
    this.x = x;
    this.z = z;
    _fx = -math.sin(yaw);
    _fz = -math.cos(yaw);
    // a little wider than the picture, so nothing pops in at the edge
    final half = math.min(1.45, math.atan(math.tan(fovDeg * math.pi / 360) * aspect) + 0.06);
    _sin = math.sin(half);
    _cos = math.cos(half);
    _steep = pitch.abs() > 0.75;
  }

  double dist(double px, double pz) => math.sqrt((px - x) * (px - x) + (pz - z) * (pz - z));

  /// Can any part of a circle on the floor be in the picture, no farther than [far]?
  bool sees(double px, double pz, double r, double far) {
    final dx = px - x, dz = pz - z;
    final d2 = dx * dx + dz * dz;
    if (d2 > (far + r) * (far + r)) return false;
    final near = r + 1.5;
    if (d2 < near * near) return true;
    final fwd = dx * _fx + dz * _fz;
    // looking steeply up or down the picture reaches round to the sides
    if (_steep) return fwd > -r - 3;
    if (fwd < -r) return false;
    final side = (dx * _fz - dz * _fx).abs();
    return side * _cos - fwd * _sin < r;
  }

  /// Is the street in front of the shop (z > 0) in the picture?
  bool get seesStreet => _steep || z > -1 || _fz > -_sin;
}
