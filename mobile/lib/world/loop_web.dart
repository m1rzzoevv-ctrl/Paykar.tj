// In the browser the 3D canvas has its own frame loop, so Flutter only redraws the
// buttons when they change instead of on every frame of the store.
import 'dart:js_interop';

import 'package:web/web.dart' as web;

void Function()? startLoop(void Function() frame) {
  var on = true;
  void tick(double _) {
    if (!on) return;
    frame();
    web.window.requestAnimationFrame(tick.toJS);
  }

  web.window.requestAnimationFrame(tick.toJS);
  return () => on = false;
}
