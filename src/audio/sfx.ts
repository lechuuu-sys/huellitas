// Efectos de sonido sintetizados con Web Audio API (sin archivos externos ni licencias).
// Son sonidos provisionales estilizados; `SOUND_FILES` permite sustituirlos por grabaciones.
// El contexto de audio solo se crea tras la primera interacción del usuario.

import type { Species } from '../sim/types';
import { CLIPS, type ClipId } from './clips';

type Ctx = AudioContext;
let ctx: Ctx | null = null;
let master: GainNode | null = null;

let out: AudioNode | null = null; // salida común (efectos + música)
let meter: AnalyserNode | null = null;

function ensure(): Ctx | null {
  if (ctx) return ctx;
  try {
    // iPad/iPhone: sin esto, el interruptor de silencio apaga todo el audio web de la página.
    const nav = navigator as any;
    if (nav.audioSession) try { nav.audioSession.type = 'playback'; } catch { /* no disponible */ }
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    ctx = new AC();
    const c = ctx!;
    const comp = c.createDynamicsCompressor(); // evita saturar cuando suenan varias cosas a la vez
    comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(c.destination);
    out = comp;
    master = c.createGain();
    master.gain.value = 1.5;
    master.connect(out);
    loadClips(c);
    if (__DEBUG__) {
      meter = c.createAnalyser(); meter.fftSize = 1024; comp.connect(meter);
      (window as any).__audio = {
        state: () => c.state,
        level: () => { const d = new Float32Array(meter!.fftSize); meter!.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length); },
        music: () => !!music.timer,
        clips: () => Object.keys(buffers),
        last: () => lastClip,
      };
    }
  } catch { ctx = null; }
  return ctx;
}

/** Truco clásico de iOS: reproducir un búfer mudo dentro del propio gesto desbloquea el audio. */
function primeSilence(c: Ctx) {
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch { /* nada */ }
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

// ───────────── Voces de los animales ─────────────
// Sintetizadas: un oscilador con la forma de onda adecuada pasa por filtros que imitan
// la boca del animal. El tono depende de la edad (cachorro, infante, adulto) y de la raza.

export interface Voice { species: Species; pitch: number; kind: 'normal' | 'small' | 'gruff'; stage?: 'baby' | 'child' | 'adult'; breed?: string }
let voice: Voice = { species: 'dog', pitch: 1, kind: 'normal' };

// ───────────── Grabaciones ─────────────
const buffers: Partial<Record<ClipId, AudioBuffer>> = {};
const ready: Partial<Record<ClipId, Promise<AudioBuffer | null>>> = {};
let loading = false;
// Las grabaciones se descargan nada más abrir la app (no hace falta tocar nada para esto);
// solo la decodificación espera al primer toque, porque necesita el contexto de audio.
const raw: Partial<Record<ClipId, Promise<ArrayBuffer | null>>> = {};
if (typeof fetch !== 'undefined' && typeof window !== 'undefined')
  (Object.keys(CLIPS) as ClipId[]).forEach((id) => { raw[id] = fetch(CLIPS[id].url).then((r) => r.arrayBuffer()).catch(() => null); });
let lastClip = '';
/** Descarga y decodifica las grabaciones una sola vez (tras el primer toque). */
function loadClips(c: Ctx) {
  if (loading) return;
  loading = true;
  (Object.keys(CLIPS) as ClipId[]).forEach((id) => {
    ready[id] = (async () => {
      try {
        const data = (await raw[id]) ?? (await (await fetch(CLIPS[id].url)).arrayBuffer());
        const buf = await new Promise<AudioBuffer>((ok, ko) => c.decodeAudioData(data.slice(0), ok, ko));
        buffers[id] = buf;
        return buf;
      } catch { return null; } // si falla, se usa la voz sintetizada
    })();
  });
}

/** Qué grabación corresponde a cada animal, según su edad y su raza. */
function clipFor(v: Voice): { id: ClipId; rate: number; fixed?: boolean } | null {
  const st = v.stage ?? 'adult';
  switch (v.species) {
    case 'dog':
      if (v.kind === 'small') return { id: 'dogPuppy', rate: 1.04, fixed: true }; // razas pequeñas: siempre el mismo ladrido
      if (st === 'baby') return { id: 'dogPuppy', rate: 1.05 };
      if (st === 'child') return { id: 'dogPuppy', rate: 0.88 };
      return { id: 'dogAdult', rate: v.kind === 'gruff' ? 0.86 : v.pitch };
    case 'cat':
      if (st === 'baby') return { id: 'catKitten', rate: 1.04 };
      if (st === 'child') return { id: 'catKitten', rate: 0.9 };
      return { id: 'catAdult', rate: v.pitch };
    case 'parrot':
      if (st !== 'adult') return { id: 'birdBaby', rate: st === 'child' ? 0.93 : 1.03 };
      return v.breed === 'guacamayo' ? { id: 'birdMacaw', rate: 1 } : { id: 'birdSong', rate: 1 };
    default:
      return null; // el pez sigue con sus burbujas sintetizadas
  }
}

/** Reproduce un tramo de la grabación con un fundido muy corto para que no haga «clic». */
function playClip(c: Ctx, t: number, v: Voice): boolean {
  const pick = clipFor(v);
  if (!pick) return false;
  const buf = buffers[pick.id];
  if (!buf) {
    // Aún se está preparando (p. ej. el primer toque al abrir la app): suena en cuanto esté lista,
    // y solo si de verdad no se puede cargar se recurre a la voz sintetizada.
    const p = ready[pick.id];
    if (!p) return false;
    const asked = performance.now();
    void p.then((b) => {
      if (performance.now() - asked > 2500) return; // ya no viene a cuento
      if (b) playClip(c, c.currentTime + 0.01, v); else VOICE[v.species](c, c.currentTime + 0.01, v);
    });
    return true;
  }
  const clip = CLIPS[pick.id];
  const part = pick.fixed ? clip.parts[0] : clip.parts[Math.floor(Math.random() * clip.parts.length)];
  let from = part[0], len = part[1] - part[0];
  if (clip.window && len > clip.window) { from += Math.random() * (len - clip.window); len = clip.window; }
  len = Math.min(len, buf.duration - from);
  const src = c.createBufferSource(), g = c.createGain();
  src.buffer = buf;
  src.playbackRate.value = pick.rate;
  const real = len / pick.rate, vol = 0.9 * (clip.gain ?? 1);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + Math.max(0.02, real - 0.06));
  g.gain.linearRampToValueAtTime(0, t + real);
  src.connect(g).connect(master!);
  src.start(t, from, len);
  lastClip = `${pick.id}@${pick.rate}`;
  return true;
}

/** Un «guau»: arranque brusco, caída de tono y un golpe de aire. */
function woof(c: Ctx, t: number, p: number, len: number, rough: number) {
  const o = c.createOscillator(), bp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(380 * p, t);
  o.frequency.linearRampToValueAtTime(470 * p, t + len * 0.25);
  o.frequency.exponentialRampToValueAtTime(230 * p, t + len);
  bp.type = 'bandpass'; bp.frequency.setValueAtTime(900 * p, t); bp.frequency.exponentialRampToValueAtTime(520 * p, t + len); bp.Q.value = 1.6;
  lp.type = 'lowpass'; lp.frequency.value = 2600 * p;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.5, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(bp).connect(lp).connect(g).connect(master!);
  o.start(t); o.stop(t + len + 0.02);
  noise(c, t, len * 0.7, 1400 * p, 0.14 + rough, 1.2);
  if (rough > 0) noise(c, t + 0.01, len, 320 * p, rough * 1.4, 0.8); // ronquera del bulldog
}

/** Un «miau»: sube y baja el tono mientras la boca se abre (i → a → u). */
function meow(c: Ctx, t: number, p: number, len: number) {
  const o = c.createOscillator(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), g = c.createGain(), mix = c.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(430 * p, t);
  o.frequency.linearRampToValueAtTime(620 * p, t + len * 0.35);
  o.frequency.exponentialRampToValueAtTime(360 * p, t + len);
  f1.type = 'bandpass'; f1.Q.value = 5; f1.frequency.setValueAtTime(700, t); f1.frequency.linearRampToValueAtTime(1150, t + len * 0.4); f1.frequency.linearRampToValueAtTime(650, t + len);
  f2.type = 'bandpass'; f2.Q.value = 6; f2.frequency.setValueAtTime(2300, t); f2.frequency.linearRampToValueAtTime(1600, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.55, t + len * 0.2);
  g.gain.setValueAtTime(0.55, t + len * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  mix.gain.value = 0.9;
  o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(mix).connect(master!);
  o.start(t); o.stop(t + len + 0.02);
}

const VOICE: Record<Species, (c: Ctx, t: number, v: Voice) => void> = {
  dog: (c, t, v) => {
    if (v.kind === 'small') { // razas pequeñas: siempre el mismo «yip, yip» agudo
      [0, 0.16, 0.3].forEach((dt) => woof(c, t + dt, 2.1, 0.09, 0));
      return;
    }
    const len = 0.11 + 0.08 / v.pitch;
    const rough = v.kind === 'gruff' ? 0.12 : 0;
    woof(c, t, v.pitch, len, rough);
    woof(c, t + len + 0.12, v.pitch * 0.97, len, rough);
  },
  cat: (c, t, v) => meow(c, t, v.pitch, 0.32 + 0.28 / v.pitch),
  parrot: (c, t, v) => { [0, 0.11, 0.24].forEach((dt, i) => { tone(c, t + dt, (1700 + i * 380) * v.pitch, (2500 - i * 150) * v.pitch, 0.08, 'sine', 0.16); tone(c, t + dt, (3400 + i * 500) * v.pitch, 4200 * v.pitch, 0.05, 'triangle', 0.04); }); },
  fish: (c, t, v) => { [0, 0.13, 0.29, 0.38].forEach((dt, i) => tone(c, t + dt, (260 + i * 110) * v.pitch, (720 + i * 160) * v.pitch, 0.07, 'sine', 0.2)); },
};
let lastVoice = -10; // el reloj del audio empieza en 0: que el primer sonido no quede bloqueado

export const sfx = {
  enabled: true,
  /** Llamar desde un gesto del usuario. */
  unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state !== 'running') { // 'suspended' o, en iOS, 'interrupted' tras una llamada o al volver de segundo plano
      primeSilence(c);
      void c.resume().then(() => music.start()).catch(() => { /* se reintenta en el siguiente toque */ });
    } else music.start();
  },
  /** Voz de la mascota activa (especie, edad y raza). */
  setVoice(v: Voice) { voice = v; },
  play(name: string, species: Species = 'dog', override?: Partial<Voice>) {
    if (!this.enabled || !ctx || document.hidden) return;
    if (ctx.state !== 'running') { // recién desbloqueado: suena en cuanto el audio esté listo
      if (name === 'voice' || name === 'attention') void ctx.resume().then(() => { if (ctx!.state === 'running') this.play(name, species, override); }).catch(() => {});
      return;
    }
    const c = ctx, t = c.currentTime + 0.01;
    switch (name) {
      case 'voice': case 'attention': {
        if (c.currentTime - lastVoice < 0.7) break; // sin repetirse encima
        lastVoice = c.currentTime;
        // Con `override` es otro animal (p. ej. un perro del parque): adulto y con su propia voz.
        const v: Voice = !override && species === voice.species ? voice : { species, pitch: 1, kind: 'normal', stage: 'adult', ...override };
        if (!playClip(c, t, v)) VOICE[species](c, t, v); // sin grabación cargada: voz sintetizada
        break;
      }
      case 'feed': for (let i = 0; i < 4; i++) noise(c, t + 0.5 + i * 0.28, 0.09, 1400, 0.25, 2); break;
      case 'water': for (let i = 0; i < 5; i++) tone(c, t + i * 0.12, 500 + Math.random() * 300, 1100, 0.1, 'sine', 0.15); break;
      case 'clean': for (let i = 0; i < 8; i++) tone(c, t + i * 0.14, 700 + Math.random() * 900, 1500 + Math.random() * 900, 0.07, 'sine', 0.1); noise(c, t, 1.2, 3000, 0.05); break;
      case 'play': tone(c, t, 300, 620, 0.12, 'triangle', 0.25); tone(c, t + 0.14, 420, 840, 0.14, 'triangle', 0.2); break;
      case 'pet': if (species === 'cat') { for (let i = 0; i < 10; i++) noise(c, t + i * 0.05, 0.04, 90, 0.5, 4); } else tone(c, t, 660, 880, 0.15, 'sine', 0.12); break;
      case 'sleep': [523, 392, 330].forEach((f, i) => tone(c, t + i * 0.2, f, f, 0.35, 'sine', 0.15)); break;
      case 'wake': [330, 392, 523].forEach((f, i) => tone(c, t + i * 0.14, f, f, 0.25, 'sine', 0.15)); break;
      case 'grow': [392, 494, 587, 784].forEach((f, i) => tone(c, t + i * 0.13, f, f, 0.3, 'triangle', 0.18)); break;
      case 'tap': tone(c, t, 700, 900, 0.06, 'sine', 0.12); break;
      case 'knock': tone(c, t, 2400, 1900, 0.04, 'sine', 0.22); noise(c, t, 0.03, 3500, 0.12, 3); break; // toc en el cristal
      case 'ok': tone(c, t, 587, 587, 0.1, 'triangle', 0.15); tone(c, t + 0.1, 784, 784, 0.18, 'triangle', 0.15); break;
    }
  },
};

// ───────────── Música de fondo ─────────────
// Suave y alegre, generada en el momento (sin archivos): acordes de do mayor (C–G–Am–F),
// un bajo sencillo y una melodía pentatónica que varía cada vuelta. Va por su propio canal,
// así que se puede apagar aparte de los efectos.

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]; // C, G, Am, F
const PENTA = [72, 74, 76, 79, 81, 84];
const EIGHTH = 60 / 92 / 2;

export const music = {
  enabled: true,
  bus: null as GainNode | null,
  timer: 0 as ReturnType<typeof setInterval> | 0,
  next: 0,
  step: 0,
  last: 76,
  /** Arranca si está permitida y el audio ya se ha desbloqueado con un toque. */
  start() {
    const c = ensure();
    if (!c || !this.enabled || this.timer || c.state !== 'running') return;
    if (!this.bus) { this.bus = c.createGain(); this.bus.connect(out!); }
    this.bus.gain.cancelScheduledValues(c.currentTime);
    this.bus.gain.setValueAtTime(0.0001, c.currentTime);
    this.bus.gain.exponentialRampToValueAtTime(0.6, c.currentTime + 2.5); // entra poco a poco
    this.next = c.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 150);
  },
  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = 0;
    if (ctx && this.bus) { this.bus.gain.cancelScheduledValues(ctx.currentTime); this.bus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); }
  },
  setEnabled(on: boolean) { this.enabled = on; if (on) this.start(); else this.stop(); },
  schedule() {
    const c = ctx;
    if (!c || !this.bus || document.hidden) return;
    if (this.next < c.currentTime - 0.1) this.next = c.currentTime + 0.05; // tras una pausa, retoma sin amontonar notas
    while (this.next < c.currentTime + 0.6) {
      const t = this.next, i = this.step % 64, chord = CHORDS[Math.floor(i / 16)];
      if (i % 16 === 0) chord.forEach((n) => this.note(t, NOTE(n - 12), 16 * EIGHTH, 'sine', 0.05, 0.8)); // acorde suave
      if (i % 4 === 0) this.note(t, NOTE(chord[0] - 24), 3 * EIGHTH, 'triangle', 0.07, 0.02); // bajo
      if (Math.random() < (i % 2 ? 0.3 : 0.55)) { // melodía que pasea por la escala
        const near = PENTA.filter((n) => Math.abs(n - this.last) <= 5);
        const pool = near.length ? near : PENTA;
        const pick = Math.random() < 0.45 ? chord[Math.floor(Math.random() * 3)] + 12 : pool[Math.floor(Math.random() * pool.length)];
        this.last = pick;
        this.note(t, NOTE(pick), EIGHTH * 1.8, 'triangle', 0.045, 0.01);
        if (Math.random() < 0.15) this.note(t, NOTE(pick + 12), EIGHTH * 2.5, 'sine', 0.018, 0.01); // campanita
      }
      this.next += EIGHTH;
      this.step++;
    }
  },
  note(t: number, f: number, dur: number, type: OscillatorType, vol: number, attack: number) {
    const c = ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.max(0.01, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.bus!);
    o.start(t); o.stop(t + dur + 0.05);
  },
};

/** Punto de sustitución: mapear aquí nombres de efecto a archivos de audio con licencia verificada. */
export const SOUND_FILES: Record<string, string> = {};
