// Small sounds (web: src/sound.ts synthesises them in the browser).
// For now the app gives a short vibration on phones where the website plays a sound.
import 'package:flutter/services.dart';

bool _on = true;
void setSound(bool v) => _on = v;

class Sfx {
  const Sfx();
  void add() => _on ? HapticFeedback.lightImpact() : null;
  void remove() => _on ? HapticFeedback.selectionClick() : null;
  void beep() {}
  void deny() => _on ? HapticFeedback.heavyImpact() : null;
  void cash() => _on ? HapticFeedback.mediumImpact() : null;
  void click() => _on ? HapticFeedback.selectionClick() : null;
  void wake() {}
}

const sfx = Sfx();
