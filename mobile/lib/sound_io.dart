// On Android and iOS there is no synthesiser yet: a short vibration instead.
import 'package:flutter/services.dart';

bool _on = true;
void setSound(bool v) => _on = v;

void playSound(String name) {
  if (!_on) return;
  switch (name) {
    case 'add':
      HapticFeedback.lightImpact();
    case 'deny':
      HapticFeedback.heavyImpact();
    case 'cash':
      HapticFeedback.mediumImpact();
    case 'remove' || 'click':
      HapticFeedback.selectionClick();
  }
}
