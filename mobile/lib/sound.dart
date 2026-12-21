// Sounds and the New Year music (web: src/sound.ts).
import 'sound_io.dart' if (dart.library.js_interop) 'sound_web.dart' as impl;

void setSound(bool v) => impl.setSound(v);

class Sfx {
  const Sfx();
  void add() => impl.playSound('add');
  void remove() => impl.playSound('remove');
  void beep() => impl.playSound('beep');
  void deny() => impl.playSound('deny');
  void cash() => impl.playSound('cash');
  void click() => impl.playSound('click');

  /// Unlocks sound on the first touch and starts the music.
  void wake() => impl.playSound('wake');
}

const sfx = Sfx();
