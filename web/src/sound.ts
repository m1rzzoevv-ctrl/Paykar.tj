// Small synthesised sounds: no audio files to download.
let ctx: AudioContext | null = null;
let on = true;

export function setSound(v: boolean) {
  on = v;
}

function ac() {
  if (!on) return null;
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, when = 0, slide = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  add: () => {
    tone(520, 0.09, 'triangle', 0.07);
    tone(780, 0.12, 'triangle', 0.06, 0.07);
  },
  remove: () => tone(420, 0.14, 'triangle', 0.06, 0, 0.6),
  beep: () => tone(1870, 0.09, 'square', 0.035),
  deny: () => {
    tone(220, 0.12, 'sawtooth', 0.04);
    tone(180, 0.16, 'sawtooth', 0.04, 0.1);
  },
  cash: () => {
    tone(1320, 0.08, 'triangle', 0.06);
    tone(1760, 0.2, 'triangle', 0.06, 0.08);
    tone(2640, 0.3, 'sine', 0.03, 0.16);
  },
  click: () => tone(900, 0.03, 'square', 0.02),
  // unlock audio on the first gesture (browsers block it before)
  wake: () => void ac(),
};
