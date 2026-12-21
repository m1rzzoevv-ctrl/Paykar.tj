// In the browser: the website's own sounds and carols (web/sound.js).
import 'dart:js_interop';

@JS('paykarSound')
external _PaykarSound? get _sound;

extension type _PaykarSound(JSObject _) implements JSObject {
  external void play(String name);
  external void set(bool on);
}

void setSound(bool v) => _sound?.set(v);
void playSound(String name) => _sound?.play(name);
