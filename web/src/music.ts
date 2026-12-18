// New Year dance music, synthesised live: four-on-the-floor drums, pumping bass, chord stabs,
// an arpeggio, sleigh bells and a supersaw lead play three public-domain songs one after another:
//   Jingle Bells (J. Pierpont, 1857), Deck the Halls (traditional),
//   В лесу родилась ёлочка (L. Bekman, 1905).
// No audio files are downloaded.

// [semitones from C5 or null for a rest, beats]
type Ev = [number | null, number];
interface Song {
  bpm: number;
  bar: number; // beats per bar
  pickup: number; // beats before the first full bar
  melody: Ev[];
  chords: string[]; // one per full bar
}

// ---- Jingle Bells (C major, 4/4) ----
const E = 4, D = 2, C = 0, G = 7, F = 5, A = 9, B3 = -1, G3 = -5, A3 = -3;
const jbVerse: Ev[] = [
  [G3, 1], [E, 1], [D, 1], [C, 1], [G3, 3], [G3, 0.5], [G3, 0.5],
  [G3, 1], [E, 1], [D, 1], [C, 1], [A3, 4],
  [A3, 1], [F, 1], [E, 1], [D, 1], [B3, 4],
  [G, 1], [G, 1], [F, 1], [D, 1], [E, 4],
  [G3, 1], [E, 1], [D, 1], [C, 1], [G3, 4],
  [G3, 1], [E, 1], [D, 1], [C, 1], [A3, 3], [A3, 1],
  [A3, 1], [F, 1], [E, 1], [D, 1], [G, 1], [G, 1], [G, 1], [G, 1],
  [A, 1], [G, 1], [F, 1], [D, 1], [C, 3], [null, 1],
];
const jbA: Ev[] = [
  [E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2],
  [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4],
  [F, 1], [F, 1], [F, 1.5], [F, 0.5], [F, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5],
];
const jbChorus: Ev[] = [
  ...jbA, [E, 1], [D, 1], [D, 1], [E, 1], [D, 2], [G, 2],
  ...jbA, [G, 1], [G, 1], [F, 1], [D, 1], [C, 3], [null, 1],
];
const JINGLE: Song = {
  bpm: 184, bar: 4, pickup: 0,
  melody: [...jbVerse, ...jbChorus, ...jbChorus],
  chords: [
    'C', 'C', 'C', 'Am', 'F', 'G', 'G', 'C', 'C', 'C', 'C', 'Am', 'F', 'G', 'G', 'C',
    'C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C',
    'C', 'C', 'C', 'C', 'F', 'C', 'D', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G', 'C',
  ],
};


// ---- В лесу родилась ёлочка (F major, 2/4 played as 4/4) ----
const YOLKA: Song = {
  bpm: 160, bar: 4, pickup: 0,
  melody: [
    [0, 1], [9, 1], [9, 1], [7, 1], [9, 1], [5, 1], [0, 1], [0, 1],
    [0, 1], [9, 1], [9, 1], [10, 1], [7, 1], [12, 3],
    [12, 1], [2 + 12, 1], [14, 1], [10, 1], [10, 1], [9, 1], [7, 1], [5, 1],
    [5, 1], [9, 1], [9, 1], [7, 1], [9, 1], [5, 3],
    [0, 1], [9, 1], [9, 1], [7, 1], [9, 1], [5, 1], [0, 1], [0, 1],
    [0, 1], [9, 1], [9, 1], [10, 1], [7, 1], [12, 3],
    [12, 1], [14, 1], [14, 1], [10, 1], [10, 1], [9, 1], [7, 1], [5, 1],
    [5, 1], [9, 1], [9, 1], [7, 1], [9, 1], [5, 2], [null, 1],
  ],
  chords: ['F', 'F', 'F', 'C', 'Bb', 'C', 'C', 'F', 'F', 'F', 'F', 'C', 'Bb', 'C', 'C', 'F'],
};

// ---- Deck the Halls (traditional Welsh, C major, 4/4) ----
const DECK_A: Ev[] = [
  [7, 1.5], [5, 0.5], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [0, 1],
  [2, 0.5], [4, 0.5], [5, 0.5], [2, 0.5], [4, 1.5], [2, 0.5], [0, 1], [-1, 1], [0, 2],
];
const DECK: Song = {
  bpm: 148, bar: 4, pickup: 0,
  melody: [
    ...DECK_A, ...DECK_A,
    [2, 1.5], [4, 0.5], [5, 1], [2, 1], [4, 1.5], [5, 0.5], [7, 1], [2, 1],
    [4, 0.5], [6, 0.5], [7, 1], [9, 0.5], [11, 0.5], [12, 1], [11, 1], [9, 1], [7, 2],
    [7, 1.5], [5, 0.5], [4, 1], [2, 1], [0, 1], [2, 1], [4, 1], [0, 1],
    [9, 0.5], [9, 0.5], [9, 0.5], [9, 0.5], [7, 1.5], [5, 0.5], [4, 1], [2, 1], [0, 2],
  ],
  chords: ['C', 'C', 'G', 'C', 'C', 'C', 'G', 'C', 'G', 'C', 'D', 'G', 'C', 'C', 'F', 'C'],
};

const SONGS = [JINGLE, DECK, YOLKA];

// chord name → semitones (from C) of its notes
const ROOT: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, Bb: 10 };
function chordNotes(name: string): number[] {
  const minor = name.endsWith('m');
  const r = ROOT[minor ? name.slice(0, -1) : name];
  return [r, r + (minor ? 3 : 4), r + 7];
}

let ctx: AudioContext | null = null;
let out: GainNode | null = null; // everything but the kick goes through `duck`
let duck: GainNode | null = null; // dips on every kick: the "pumping" dance sound
let echo: DelayNode | null = null;
let timer = 0;
let playing = false;
let song = 0;
let idx = 0; // next melody note
let next = 0; // when it starts (ctx time)
let beat = 0; // beats into the song at `next`
let grid = 0; // next sixteenth the band plays
let round = 0; // how many times the playlist went round (adds energy)

const hz = (semi: number, base: number) => base * 2 ** (semi / 12);

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function osc(a: AudioContext, type: OscillatorType, f: number, t: number, peak: number, attack: number, decay: number, dest: AudioNode, wet = false, detune = 0) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = detune;
  env(g, t, peak, attack, decay);
  o.connect(g).connect(dest);
  if (wet && echo) g.connect(echo);
  o.start(t);
  o.stop(t + attack + decay + 0.05);
}

// the lead: a wide supersaw through a bright filter, plus a bell on top
function lead(a: AudioContext, f: number, t: number, len: number) {
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(5200, t);
  lp.frequency.exponentialRampToValueAtTime(1800, t + Math.max(0.15, len));
  lp.Q.value = 2;
  lp.connect(duck!);
  if (echo) lp.connect(echo);
  const d = Math.max(0.18, len * 0.95);
  for (const det of [-14, -5, 0, 6, 15]) osc(a, 'sawtooth', f, t, 0.032, 0.006, d, lp, false, det);
  osc(a, 'square', f / 2, t, 0.03, 0.006, d, lp);
  osc(a, 'sine', f * 2, t, 0.09, 0.002, 0.5, duck!, true);
  osc(a, 'sine', f * 5.4, t, 0.02, 0.002, 0.14, duck!);
}

// big stabbing chords on the off-beats
function stab(a: AudioContext, notes: number[], t: number) {
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3800, t);
  lp.frequency.exponentialRampToValueAtTime(700, t + 0.18);
  lp.connect(duck!);
  for (const n of notes) for (const det of [-9, 9]) osc(a, 'sawtooth', hz(n, 261.63), t, 0.022, 0.004, 0.2, lp, false, det);
}

// a plucky sixteenth-note arpeggio
function pluck(a: AudioContext, f: number, t: number) {
  osc(a, 'square', f, t, 0.035, 0.002, 0.1, duck!, true);
}

// pumping octave bass
function bass(a: AudioContext, f: number, t: number, len: number) {
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(220, t + len);
  lp.Q.value = 6;
  lp.connect(duck!);
  osc(a, 'sawtooth', f, t, 0.2, 0.004, len, lp);
  osc(a, 'sine', f / 2, t, 0.22, 0.004, len, duck!);
}

let noise: AudioBuffer | null = null;
function noiseBuf(a: AudioContext) {
  if (!noise) {
    noise = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noise;
}
function hit(a: AudioContext, t: number, type: BiquadFilterType, f: number, peak: number, decay: number, dest: AudioNode = duck!) {
  const s = a.createBufferSource();
  s.buffer = noiseBuf(a);
  const fl = a.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  const g = a.createGain();
  env(g, t, peak, 0.002, decay);
  s.connect(fl).connect(g).connect(dest);
  s.start(t);
  s.stop(t + decay + 0.05);
}
function kick(a: AudioContext, t: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.setValueAtTime(170, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
  env(g, t, 0.95, 0.002, 0.3);
  o.connect(g).connect(out!);
  o.start(t);
  o.stop(t + 0.35);
  // the click on top
  hit(a, t, 'highpass', 3000, 0.12, 0.012, out!);
  // duck the rest of the band under the kick
  duck!.gain.setValueAtTime(0.35, t);
  duck!.gain.linearRampToValueAtTime(1, t + 0.2);
}
function clap(a: AudioContext, t: number) {
  for (const k of [0, 0.011, 0.023]) hit(a, t + k, 'bandpass', 1500, 0.4, k === 0.023 ? 0.2 : 0.03);
  hit(a, t, 'bandpass', 220, 0.25, 0.08); // body
}

// Schedules everything that starts in the next 0.35 s; runs every 100 ms.
function tick() {
  if (!ctx || !playing) return;
  // a background tab slows timers down: skip ahead instead of playing a backlog
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  const s = SONGS[song];
  const B = 60 / s.bpm;
  const songStart = next - beat * B;
  // the band, on a sixteenth grid
  while (songStart + grid * B < ctx.currentTime - 0.02) grid += 0.25;
  while (songStart + grid * B < ctx.currentTime + 0.35 && grid < beat + 8) {
    const t = songStart + grid * B;
    const inBar = grid - s.pickup;
    if (inBar >= 0) {
      const barN = Math.floor(inBar / s.bar);
      const pos = inBar - barN * s.bar;
      const notes = chordNotes(s.chords[barN % s.chords.length]);
      const sixteenth = Math.round(pos * 4);
      const firstBars = barN < 2 && round === 0; // a short build-up at the very start
      if (pos % 1 === 0) {
        kick(ctx, t);
        if (pos === 1 || pos === 3) clap(ctx, t);
      }
      // off-beat open hat and chord stab
      if (pos % 1 === 0.5) {
        hit(ctx, t, 'highpass', 7000, 0.11, 0.14);
        if (!firstBars) stab(ctx, notes, t);
      }
      // closed hats and sleigh bells on every sixteenth
      hit(ctx, t, 'highpass', 9500, sixteenth % 2 ? 0.035 : 0.055, 0.03);
      if (sixteenth % 2 === 0) hit(ctx, t + 0.006, 'bandpass', 7500, 0.05, 0.07);
      // octave bass on eighths
      if (sixteenth % 2 === 0) bass(ctx, hz(notes[0] - 24 + (sixteenth % 4 === 2 ? 12 : 0), 261.63), t, B * 0.45);
      // arpeggio up and down the chord
      if (!firstBars) {
        const arp = [0, 1, 2, 1, 2, 0, 1, 2];
        pluck(ctx, hz(notes[arp[sixteenth % 8]] + 12, 261.63), t);
      }
      // a snare roll into every fourth bar
      if (barN % 4 === 3 && pos >= 3) hit(ctx, t, 'bandpass', 2200, 0.12 + (pos - 3) * 0.3, 0.07);
    }
    grid += 0.25;
  }
  // the melody
  while (next < ctx.currentTime + 0.35) {
    const [note, len] = s.melody[idx];
    if (note !== null) lead(ctx, hz(note, 523.25), next, len * B);
    next += len * B;
    beat += len;
    idx++;
    if (idx >= s.melody.length) {
      // the next song, straight in after one bar
      song = (song + 1) % SONGS.length;
      if (song === 0) round++;
      idx = 0;
      beat = 0;
      grid = 0;
      next += B * 4;
      return;
    }
  }
}

export function musicOn(): boolean {
  return playing;
}

export function startMusic() {
  if (playing) return;
  try {
    ctx ??= new AudioContext();
  } catch {
    return;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  out = ctx.createGain();
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 0.6);
  duck = ctx.createGain();
  duck.connect(out);
  // a tempo echo on the lead
  echo = ctx.createDelay(1);
  echo.delayTime.value = (60 / SONGS[song].bpm) * 0.75;
  const fb = ctx.createGain();
  fb.gain.value = 0.3;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  echo.connect(fb).connect(echo);
  echo.connect(wet).connect(duck);
  // glue and loudness
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 5;
  comp.attack.value = 0.004;
  comp.release.value = 0.15;
  const make = ctx.createGain();
  make.gain.value = 1.4;
  out.connect(comp).connect(make).connect(ctx.destination);
  playing = true;
  idx = 0;
  beat = 0;
  grid = 0;
  round = 0;
  next = ctx.currentTime + 0.1;
  timer = window.setInterval(tick, 100);
  tick();
}

export function stopMusic() {
  if (!playing || !ctx || !out) return;
  playing = false;
  clearInterval(timer);
  const o = out;
  o.gain.cancelScheduledValues(ctx.currentTime);
  o.gain.setValueAtTime(o.gain.value, ctx.currentTime);
  o.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
  setTimeout(() => o.disconnect(), 600);
}
