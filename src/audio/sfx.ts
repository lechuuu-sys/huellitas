// Efectos de sonido sintetizados con Web Audio API (sin archivos externos ni licencias).
// Son sonidos provisionales estilizados; `SOUND_FILES` permite sustituirlos por grabaciones.
// El contexto de audio solo se crea tras la primera interacción del usuario.

import type { Species } from '../sim/types';

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode | null = null;

function ensure(): Ctx | null {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
  return ctx;
}

function tone(c: Ctx, t: number, f0: number, f1: number, dur: number, type: OscillatorType = 'sine', vol = 0.3) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.03, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(c: Ctx, t: number, dur: number, freq: number, vol = 0.2, q = 1) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master!);
  src.start(t);
}

const VOICE: Record<Species, (c: Ctx, t: number) => void> = {
  dog: (c, t) => { // ladrido corto y agudo, de cachorro
    for (const dt of [0, 0.22]) { tone(c, t + dt, 520, 300, 0.12, 'sawtooth', 0.18); noise(c, t + dt, 0.1, 900, 0.12); }
  },
  cat: (c, t) => { tone(c, t, 620, 880, 0.18, 'triangle', 0.2); tone(c, t + 0.16, 880, 520, 0.3, 'triangle', 0.2); },
  parrot: (c, t) => { [0, 0.12, 0.26].forEach((dt, i) => tone(c, t + dt, 1800 + i * 300, 2600 - i * 200, 0.09, 'square', 0.07)); },
  fish: (c, t) => { [0, 0.14, 0.3].forEach((dt, i) => tone(c, t + dt, 300 + i * 120, 700 + i * 150, 0.09, 'sine', 0.2)); },
};

export const sfx = {
  enabled: true,
  /** Llamar desde un gesto del usuario. */
  unlock() { const c = ensure(); if (c?.state === 'suspended') void c.resume(); },
  play(name: string, species: Species = 'dog') {
    if (!this.enabled || !ctx || ctx.state !== 'running' || document.hidden) return;
    const c = ctx, t = c.currentTime + 0.01;
    switch (name) {
      case 'voice': case 'attention': VOICE[species](c, t); break;
      case 'feed': for (let i = 0; i < 4; i++) noise(c, t + 0.5 + i * 0.28, 0.09, 1400, 0.25, 2); break;
      case 'water': for (let i = 0; i < 5; i++) tone(c, t + i * 0.12, 500 + Math.random() * 300, 1100, 0.1, 'sine', 0.15); break;
      case 'clean': for (let i = 0; i < 8; i++) tone(c, t + i * 0.14, 700 + Math.random() * 900, 1500 + Math.random() * 900, 0.07, 'sine', 0.1); noise(c, t, 1.2, 3000, 0.05); break;
      case 'play': tone(c, t, 300, 620, 0.12, 'triangle', 0.25); tone(c, t + 0.14, 420, 840, 0.14, 'triangle', 0.2); break;
      case 'pet': if (species === 'cat') { for (let i = 0; i < 10; i++) noise(c, t + i * 0.05, 0.04, 90, 0.5, 4); } else tone(c, t, 660, 880, 0.15, 'sine', 0.12); break;
      case 'sleep': [523, 392, 330].forEach((f, i) => tone(c, t + i * 0.2, f, f, 0.35, 'sine', 0.15)); break;
      case 'wake': [330, 392, 523].forEach((f, i) => tone(c, t + i * 0.14, f, f, 0.25, 'sine', 0.15)); break;
      case 'grow': [392, 494, 587, 784].forEach((f, i) => tone(c, t + i * 0.13, f, f, 0.3, 'triangle', 0.18)); break;
      case 'tap': tone(c, t, 700, 900, 0.06, 'sine', 0.12); break;
      case 'ok': tone(c, t, 587, 587, 0.1, 'triangle', 0.15); tone(c, t + 0.1, 784, 784, 0.18, 'triangle', 0.15); break;
    }
  },
};

/** Punto de sustitución: mapear aquí nombres de efecto a archivos de audio con licencia verificada. */
export const SOUND_FILES: Record<string, string> = {};
