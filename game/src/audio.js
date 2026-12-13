// Synthesised sound: every noise the game makes is built from oscillators
// and filtered noise, so the game ships no audio files. The context starts
// on the first user gesture; M mutes. Ambient water and dawn birds run on a
// gentle loop whose mood follows the hour.

let ctx = null;
let master = null;
let muted = false;
let ambientNodes = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.2, freq = 800, q = 0.8, type = 'bandpass', delay = 0, slideTo = null } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t0);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sounds = {
  cast() { noise(0.45, { gain: 0.16, freq: 500, slideTo: 2400, q: 2 }); },
  plop() {
    tone(420, 0.16, { gain: 0.22, slideTo: 120 });
    noise(0.22, { gain: 0.12, freq: 900, slideTo: 300 });
  },
  nibble() { tone(900, 0.07, { type: 'triangle', gain: 0.08, slideTo: 700 }); },
  bite() {
    noise(0.35, { gain: 0.3, freq: 1400, slideTo: 500 });
    tone(660, 0.14, { type: 'triangle', gain: 0.16, slideTo: 990 });
  },
  hookPerfect() { tone(880, 0.12, { type: 'triangle', gain: 0.18 }); tone(1320, 0.2, { type: 'triangle', gain: 0.16, delay: 0.07 }); },
  reelClick() { noise(0.03, { gain: 0.07, freq: 3200, q: 4 }); },
  surge() { noise(0.5, { gain: 0.2, freq: 600, slideTo: 1800, q: 1.5 }); },
  splash() { noise(0.4, { gain: 0.26, freq: 1100, slideTo: 350 }); },
  snap() {
    noise(0.12, { gain: 0.3, freq: 2600, q: 3 });
    tone(1400, 0.25, { gain: 0.14, slideTo: 300 });
  },
  slip() { tone(520, 0.3, { type: 'triangle', gain: 0.14, slideTo: 240 }); },
  coin() { tone(1568, 0.1, { type: 'square', gain: 0.05 }); tone(2093, 0.22, { type: 'square', gain: 0.05, delay: 0.06 }); },
  buy() { sounds.coin(); tone(1047, 0.18, { type: 'triangle', gain: 0.12, delay: 0.12 }); },
  denied() { tone(220, 0.16, { type: 'square', gain: 0.06 }); tone(185, 0.2, { type: 'square', gain: 0.06, delay: 0.1 }); },
  catchFanfare(rarity) {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.16, delay: i * 0.09 }));
    if (rarity >= 2) [1319, 1568].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.15, delay: 0.36 + i * 0.11 }));
    if (rarity >= 3) tone(2093, 0.7, { type: 'sine', gain: 0.16, delay: 0.6 });
  },
  dayEnd() { [392, 523, 659].forEach((f, i) => tone(f, 0.4, { type: 'sine', gain: 0.12, delay: i * 0.14 })); },
  uiClick() { tone(740, 0.06, { type: 'triangle', gain: 0.07 }); },
};

// A soft water bed: looped filtered noise breathing on a slow LFO, plus a
// dawn chorus of tiny chirps while the light is young.
export function startAmbient(hour) {
  if (!ctx || ambientNodes) return;
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.94 + white * 0.06;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.022;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
  ambientNodes = { src, lfo, gain: g };
  scheduleBirds(hour);
}

function scheduleBirds(hour) {
  if (!ctx) return;
  const dawn = hour < 10 || hour > 17;
  const wait = dawn ? 1400 + Math.random() * 2600 : 6000 + Math.random() * 8000;
  setTimeout(() => {
    if (ctx && !muted) {
      const base = 2200 + Math.random() * 1400;
      const chirps = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < chirps; i += 1) {
        tone(base + Math.random() * 500, 0.09, { gain: 0.035, slideTo: base * 0.82, delay: i * 0.13 });
      }
    }
    scheduleBirds(hour);
  }, wait);
}
