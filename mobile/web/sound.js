// Made from web/src/sound.ts: the website's sounds and New Year carols (public domain tunes),
// synthesised in the browser. Change it there, then copy it here.
(() => {
// Small synthesised sounds: no audio files to download.
let ctx                      = null;
let on = true;

function setSound(v         ) {
  on = v;
  if (!v) music.stop();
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

function tone(freq        , dur        , type                 = 'sine', gain = 0.08, when = 0, slide = 0) {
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

const sfx = {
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
  // unlock audio on the first gesture (browsers block it before), and start the music
  wake: () => {
    if (ac()) music.start();
  },
};

// ---- New Year music: three public-domain carols in turn — "Jingle Bells" (J. Pierpont,
// 1857), "Deck the Halls" (Welsh traditional) and "We Wish You a Merry Christmas" (English
// traditional) — on a music box and celesta over a soft string pad, a warm bass and sleigh
// bells, with a hall echo. Synthesised: nothing to download. Loops while you shop.
const SEMI                         = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(n        ) {
  // 'C5', 'F#4', 'B3'
  const m = n.match(/^([A-G])(#?)(\d)$/) ;
  const midi = 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

const parse = (s        )                     => s.trim().split(/\s+/).map((t) => {
  const [n, b] = t.split(':');
  return [n, Number(b)];
});
const JB_A = 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4';
const SONGS         = [
  {
    bar: 4, beat: 0.4,
    notes: parse(`${JB_A} F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
      ${JB_A} F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 G5:1 G5:1 F5:1 D5:1 C5:4`),
  },
  {
    bar: 4, beat: 0.36,
    notes: parse(`G5:1.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 C5:1 B4:1 C5:2
      G5:1.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 C5:1 B4:1 C5:2
      D5:1.5 E5:0.5 F5:1 D5:1 E5:1.5 F5:0.5 G5:1 D5:1 E5:0.5 F#5:0.5 G5:1 A5:0.5 B5:0.5 C6:1 B5:1 A5:1 G5:2
      G5:1.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5 E5:1 D5:1 C5:2`),
  },
  {
    bar: 3, beat: 0.42,
    notes: parse(`G4:1 C5:1 C5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:1 A4:1 A4:1 D5:1 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:1 G4:1
      G4:1 E5:1 E5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:1 A4:1 G4:0.5 G4:0.5 A4:1 D5:1 B4:1 C5:2
      G4:1 C5:1 C5:0.5 D5:0.5 C5:0.5 B4:0.5 A4:1 A4:1 A4:1 D5:1 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4:1 G4:1
      G4:1 E5:1 E5:0.5 F5:0.5 E5:0.5 D5:0.5 C5:1 A4:1 G4:0.5 G4:0.5 A4:1 D5:1 B4:1 C5:3`),
  },
];
// the chord under a melody note: C major for C E G, F major for F A, G major for D B, D for F#
function chordOf(n        )           {
  const l = n[0] + (n[1] === '#' ? '#' : '');
  if ('CEG'.includes(l) && l.length === 1) return [freq('C3'), freq('E3'), freq('G3')];
  if (l === 'F' || l === 'A') return [freq('F3'), freq('A3'), freq('C4')];
  if (l === 'F#') return [freq('D3'), freq('F#3'), freq('A3')];
  return [freq('G3'), freq('B3'), freq('D4')];
}

const music = (() => {
  let timer                                        = null;
  let bus                  = null;
  let next = 0; // when the next song starts
  let song = 0;
  // music box / celesta: a pure tone with a bright, quickly fading overtone and a soft click
  const bell = (a              , out           , f        , t        , dur        ) => {
    for (const [mul, g, d] of [[1, 0.42, 1], [2, 0.14, 0.6], [3.01, 0.06, 0.35], [5.43, 0.03, 0.15]]) {
      const o = a.createOscillator();
      const gn = a.createGain();
      o.type = 'sine';
      o.frequency.value = f * mul;
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(g, t + 0.004);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, dur * 2.2) * d);
      o.connect(gn).connect(out);
      o.start(t);
      o.stop(t + dur * 2.3 + 0.1);
    }
  };
  const bass = (a              , out           , f        , t        , dur        ) => {
    const o = a.createOscillator();
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const gn = a.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    gn.gain.setValueAtTime(0, t);
    gn.gain.linearRampToValueAtTime(0.32, t + 0.02);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(gn).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const pad = (a              , out           , chord          , t        , dur        ) => {
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.3);
    g.gain.setValueAtTime(0.05, t + Math.max(0.35, dur - 0.25));
    g.gain.linearRampToValueAtTime(0, t + dur + 0.15);
    lp.connect(g).connect(out);
    for (const f of chord) {
      for (const det of [-7, 7]) {
        const o = a.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f * 2;
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.25);
      }
    }
  };
  let noise                     = null;
  const shake = (a              , out           , t        , g0        ) => {
    if (!noise) {
      noise = a.createBuffer(1, a.sampleRate * 0.2, a.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (a.sampleRate * 0.035));
    }
    const s = a.createBufferSource();
    s.buffer = noise;
    const hp = a.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = a.createGain();
    g.gain.value = g0;
    s.connect(hp).connect(g).connect(out);
    s.start(t);
  };
  // schedules one song from t0; returns its length in seconds (with two quiet bars after)
  const play = (a              , out           , sg      , t0        ) => {
    const B = sg.beat;
    let t = t0;
    let beats = 0;
    const starts                              = [];
    for (const [n, b] of sg.notes) {
      bell(a, out, freq(n), t, b * B);
      starts.push({ at: beats, n });
      t += b * B;
      beats += b;
    }
    const bars = Math.ceil(beats / sg.bar);
    for (let i = 0; i < bars; i++) {
      const at = i * sg.bar;
      const cur = [...starts].reverse().find((s) => s.at <= at + 1e-6) ?? starts[0];
      const ch = chordOf(cur.n);
      const bt = t0 + at * B;
      pad(a, out, ch, bt, sg.bar * B);
      bass(a, out, ch[0] / 2, bt, (sg.bar === 3 ? 1.5 : 2) * B);
      bass(a, out, ch[2] / 2, bt + (sg.bar === 3 ? 1.5 : 2) * B, (sg.bar === 3 ? 1.5 : 2) * B);
    }
    for (let k = 0; k < beats; k++) shake(a, out, t0 + k * B + (k % 2 ? B / 2 : 0), k % sg.bar === 0 ? 0.13 : 0.07);
    return (bars + 2) * sg.bar * B;
  };
  return {
    start() {
      const a = ac();
      if (!a || timer) return;
      bus = a.createGain();
      bus.gain.setValueAtTime(0, a.currentTime);
      bus.gain.linearRampToValueAtTime(0.24, a.currentTime + 1.5); // background music, clearly heard
      bus.connect(a.destination);
      // a soft echo, as in a big hall
      const dl = a.createDelay(1);
      dl.delayTime.value = 0.3;
      const fb = a.createGain();
      fb.gain.value = 0.3;
      const wet = a.createGain();
      wet.gain.value = 0.3;
      bus.connect(dl);
      dl.connect(fb).connect(dl);
      dl.connect(wet).connect(a.destination);
      next = a.currentTime + 0.3;
      const tick = () => {
        if (!bus) return;
        if (a.state === 'suspended') void a.resume();
        // schedule a song a little before it is due
        if (a.currentTime > next - 1.5) {
          if (a.currentTime > next + 1) next = a.currentTime + 0.2; // was asleep (tab hidden)
          next += play(a, bus, SONGS[song % SONGS.length], next);
          song++;
        }
      };
      tick();
      timer = setInterval(tick, 500);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      if (bus && ctx) {
        bus.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
        const old = bus;
        setTimeout(() => old.disconnect(), 600);
      }
      bus = null;
    },
  };
})();

// Browsers keep sound off until the page is touched: start the music on the first click or
// key anywhere, not only on the enter button.
if (typeof window !== 'undefined') {
  const first = () => {
    if (on) music.start();
    window.removeEventListener('pointerdown', first);
    window.removeEventListener('keydown', first);
  };
  window.addEventListener('pointerdown', first);
  window.addEventListener('keydown', first);
}

// Quiet while the phone is locked or another tab is open.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else if (on) void ctx.resume();
});
window.paykarSound = {
  play: (name) => sfx[name]?.(),
  set: (v) => { setSound(v); if (v && ctx) music.start(); },
};
})();
