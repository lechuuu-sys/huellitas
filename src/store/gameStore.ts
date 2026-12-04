import { create } from 'zustand';
import { DAY, HOUR } from '../sim/config';
import { advance, advanceActive, ageDay, applyAction, cleanMess, fastForwardSleep, relievedOutside, afterPark, mostUrgent, stageOf, vetCheck, type ActionResult, type VetResult } from '../sim/engine';
import { adopt, createNewSave, exportSave, importSave, sanitizeSave, uid, type AdoptionData } from '../sim/save';
import type { ActionKind, NeedKey, SaveGame, Settings, Species, Stage } from '../sim/types';
import { kvGet, kvSet, kvSetSync, requestPersistence } from './persistence';
import { photo } from '../three/common';
import { evaluate, type Progress } from '../sim/progress';
import { ECONOMY } from '../sim/config';
import { MAX_PHOTOS, type RoomId } from '../sim/types';
import { sfx } from '../audio/sfx';
import { buy, equip, getItem, useConsumable, type ShopResult } from '../sim/shop';

export interface SceneEvent {
  id: number;
  kind: ActionKind | 'attention' | 'happy' | 'grow' | 'goto' | 'interact' | 'serve' | 'toy' | 'no' | 'room';
  /** Destino (goto) u objeto (interact) elegido por el jugador. */
  point?: [number, number, number];
  target?: string;
}
export interface Bubble { id: number; icon: string; key: string; until: number }
export interface Toast { id: number; text: string; icon: string }

/** Resumen de una partida guardada (cada partida tiene su propia mascota). */
export interface SlotInfo { id: string; name: string; species: Species; sex: string; day: number; stage: Stage; updatedAt: number }
export const MAX_SLOTS = 8;

interface GameState {
  ready: boolean;
  /** Partida abierta (null = pantalla «Mis mascotas»). */
  slotId: string | null;
  slots: SlotInfo[];
  goHome(): void;
  openSlot(id: string): Promise<void>;
  newSlot(): void;
  deleteSlot(id: string): void;
  skipSleep(): number;
  buy(id: string): ShopResult;
  equip(id: string): ShopResult;
  useItem(id: string): ShopResult;
  /** La mascota deja en la estancia una caca/pis pendiente. */
  placeMess(id: string, pos: [number, number, number]): void;
  tidy(id: string): void;
  save: SaveGame;
  /** Último evento para la escena 3D (la mascota reacciona a él). */
  event: SceneEvent | null;
  bubble: Bubble | null;
  celebration: { id: number; icon: string; title: string; sub: string; kind: 'achievement' | 'agenda' } | null;
  toast: Toast | null;
  petting: boolean;
  recovered: boolean;
  /** Producto de comida servido en el plato, a la espera de que la mascota se lo coma. */
  served: string | null;
  /** Comida servida en su cuenco. Se vacía cuando la mascota se la come; al empezar la sesión está vacío. */
  bowlFull: boolean;
  emptyBowl(): void;
  clearServed(): void;
  playWith(id: string): void;
  toggleRoom(key: 'lampOn' | 'curtainClosed'): void;
  finishGroom(): void;
  setRoom(id: RoomId): void;
  /** Emoji que la mascota «piensa» por iniciativa propia (p. ej. 🦮 al rascar la puerta). */
  thought: string | null;
  setThought(e: string | null): void;
  /** Petición de baño (perro y gato lo hacen por gestos en el cuarto de baño). */
  groomReq: number;
  requestClean(): void;
  /** Paseo (perros y gatos): la pantalla pasa a la calle y el parque. */
  walking: boolean;
  startWalk(): void;
  endWalk(relieved: boolean, park?: boolean): void;
  /** Momento en que volvió del parque (para que llegue rascándose y oliendo mal). */
  backFromPark: number;
  /** Hace una foto de la escena 3D y la guarda en el álbum. */
  takePhoto(): boolean;
  deletePhoto(id: string): void;
  init(): Promise<void>;
  tick(): void;
  adopt(data: AdoptionData): void;
  act(kind: ActionKind): ActionResult;
  poke(): void;
  /** El jugador conduce a la mascota: a un punto de la estancia o hacia un objeto. */
  command(kind: 'goto' | 'interact' | 'room', payload: { point?: [number, number, number]; target?: string }): void;
  vet(): VetResult | null;
  say(icon: string, key: string, ms?: number): void;
  setPetting(v: boolean): void;
  setSettings(patch: Partial<Settings>): void;
  finishTutorial(): void;
  exportText(): string;
  importText(text: string): void;
  reset(): void;
  debug(cmd: string, arg?: number): void;
}

let evId = 1;
const clone = (s: SaveGame): SaveGame => structuredClone(s);
const now = () => Date.now();

const NEED_BUBBLE: Record<NeedKey, [string, string]> = {
  food: ['🍖', 'bubble.food'], water: ['💧', 'bubble.water'], rest: ['😴', 'bubble.rest'],
  fun: ['🎾', 'bubble.fun'], hygiene: ['🫧', 'bubble.hygiene'], health: ['🩺', 'bubble.health'],
};

let lastStage: Stage | null = null;
let lastNeedBubble = 0;

export const useGame = create<GameState>((set, get) => {
  /** Aplica una mutación sobre una copia de la partida y programa el guardado. */
  const mutate = (fn: (s: SaveGame) => void) => {
    const s = clone(get().save);
    fn(s);
    const p = s.activePet ? evaluate(s, now()) : null;
    set({ save: s });
    scheduleSave();
    if (p) celebrate(p);
  };
  /** Celebra lo conseguido: logros (lo más importante), agenda completa o una tarea suelta. */
  const celebrate = (p: Progress) => {
    const a = p.unlocked[0];
    if (a) {
      const c = { id: evId++, icon: a.icon, title: `ach.${a.id}`, sub: a.id === 'first-pet' ? '' : `+${ECONOMY.achievementReward}`, kind: 'achievement' as const };
      setTimeout(() => { set({ celebration: c }); sfx.play('grow'); }, 900);
      setTimeout(() => get().celebration?.id === c.id && set({ celebration: null }), 4800);
    } else if (p.agendaComplete) {
      const c = { id: evId++, icon: '📋', title: 'agenda.complete', sub: 'agenda.complete.sub', kind: 'agenda' as const };
      setTimeout(() => { set({ celebration: c }); sfx.play('grow'); }, 900);
      setTimeout(() => get().celebration?.id === c.id && set({ celebration: null }), 4200);
    } else if (p.tasks[0]) {
      const task = p.tasks[0];
      setTimeout(() => toast('✅', `agenda.task.${task.id}`), 1400);
    }
  };
  const emit = (kind: SceneEvent['kind']) => set({ event: { id: evId++, kind } });
  const toast = (icon: string, text: string) => {
    const t = { id: evId++, icon, text };
    set({ toast: t });
    setTimeout(() => get().toast?.id === t.id && set({ toast: null }), 2600);
  };

  return {
    ready: false,
    slotId: null,
    slots: [],
    save: createNewSave(now()),
    event: null,
    bubble: null,
    celebration: null,
    toast: null,
    petting: false,
    recovered: false,
    served: null,
    bowlFull: false,
    emptyBowl() { if (get().bowlFull) set({ bowlFull: false }); },
    clearServed() { set({ served: null }); },

    playWith(id) {
      let res!: ActionResult;
      mutate((s) => { res = applyAction(s, 'play', now()); });
      if (res.ok) { set({ event: { id: evId++, kind: 'toy', target: id } }); if (res.reward > 0) toast('🐾', `+${res.reward}`); }
      else if (res.reason === 'tired') get().say('😴', 'bubble.tired', 3000);
      else if (res.reason === 'asleep') get().say('💤', 'bubble.asleep', 2500);
    },

    toggleRoom(key) {
      mutate((s) => { s.room[key] = !s.room[key]; });
      sfx.play('tap');
    },

    setRoom(id) { mutate((s) => { s.room.current = id; }); },

    thought: null,
    setThought(e) {
      if (get().thought === e) return;
      set({ thought: e });
      const pet = get().save.activePet;
      if (e && pet) sfx.play('voice', pet.species);
    },

    groomReq: 0,
    requestClean() {
      const pet = get().save.activePet;
      if (pet && (pet.species === 'dog' || pet.species === 'cat')) set({ groomReq: get().groomReq + 1 });
      else get().act('clean');
    },

    walking: false,
    backFromPark: 0,
    startWalk() {
      const pet = get().save.activePet;
      if (!pet) return;
      if (pet.sleeping) { get().say('💤', 'bubble.asleep', 2500); return; }
      let res!: ActionResult;
      mutate((s) => { res = applyAction(s, 'walk', now()); if (res.ok) s.room.current = 'living'; });
      if (!res.ok) { emit('no'); get().say('😴', 'bubble.tired', 3000); return; }
      if (res.reward > 0) toast('🐾', `+${res.reward}`);
      sfx.play('ok');
      set({ walking: true, bubble: null });
    },
    endWalk(relieved, park = false) {
      mutate((s) => {
        if (relieved) relievedOutside(s);
        if (park) afterPark(s);
        s.room.current = 'living'; // al volver de la calle siempre se entra al salón
        const pet = s.activePet;
        if (pet && !s.memories.some((m) => m.type === 'first-walk' && m.petId === pet.id)) s.memories.push({ id: uid(), at: now(), type: 'first-walk', petId: pet.id, petName: pet.name });
      });
      set({ walking: false, event: null, backFromPark: park ? Date.now() : 0 });
      setTimeout(() => get().say('🏡', 'bubble.home', 3000), 800);
    },

    takePhoto() {
      const data = photo.take?.();
      const pet = get().save.activePet;
      if (!data || !pet) return false;
      mutate((s) => {
        s.photos.push({ id: uid(), at: now(), data, petId: pet.id, petName: pet.name, day: ageDay(pet) });
        if (s.photos.length > MAX_PHOTOS) s.photos.splice(0, s.photos.length - MAX_PHOTOS);
        if (!s.memories.some((m) => m.type === 'first-photo' && m.petId === pet.id)) s.memories.push({ id: uid(), at: now(), type: 'first-photo', petId: pet.id, petName: pet.name });
      });
      sfx.play('tap');
      toast('📷', 'album.saved');
      return true;
    },

    deletePhoto(id) { mutate((s) => { s.photos = s.photos.filter((p) => p.id !== id); }); },

    finishGroom() {
      let res!: ActionResult;
      mutate((s) => {
        res = applyAction(s, 'clean', now());
        const pet = s.activePet;
        if (!res.ok && pet) pet.needs.hygiene = Math.max(pet.needs.hygiene, 95);
        if (pet && !s.memories.some((m) => m.type === 'first-clean' && m.petId === pet.id)) s.memories.push({ id: uid(), at: now(), type: 'first-clean', petId: pet.id, petName: pet.name });
      });
      emit('happy');
      sfx.play('ok');
      if (res.ok && res.reward > 0) toast('🐾', `+${res.reward}`);
      setTimeout(() => get().say('✨', 'bubble.clean', 3500), 600);
    },

    async init() {
      const idx = await loadIndex();
      let slotId = idx.current;
      let loaded = slotId ? await loadSlot(slotId) : null;
      if (!loaded) slotId = null;
      if (!slotId && idx.list.length === 0) { slotId = uid(); loaded = { save: createNewSave(now()), recovered: false }; } // primera vez
      const save = loaded?.save ?? createNewSave(now());
      advance(save, now());
      if (save.activePet) save.activePet.sleeping = false; // cada sesión empieza de día, con la mascota despierta
      lastStage = save.activePet ? stageOf(save.activePet) : null;
      set({ save, slotId, slots: idx.list, ready: true, recovered: !!loaded?.recovered });
      if (slotId && save.activePet) void kvSet(`backup:${slotId}`, JSON.stringify(save));
      void requestPersistence();
      scheduleSave();
    },

    goHome() {
      flushSave();
      set({ walking: false });
      lastStage = null;
      set({ slotId: null, bubble: null, event: null, toast: null });
      persistIndex();
    },

    async openSlot(id) {
      const loaded = await loadSlot(id);
      if (!loaded) return;
      advance(loaded.save, now());
      if (loaded.save.activePet) loaded.save.activePet.sleeping = false;
      lastStage = loaded.save.activePet ? stageOf(loaded.save.activePet) : null;
      lastNeedBubble = now();
      set({ save: loaded.save, slotId: id, recovered: loaded.recovered, bubble: null, event: null });
      void kvSet(`backup:${id}`, JSON.stringify(loaded.save));
      scheduleSave();
    },

    newSlot() {
      if (get().slots.length >= MAX_SLOTS) return;
      lastStage = null;
      set({ save: createNewSave(now()), slotId: uid(), recovered: false, bubble: null, event: null });
    },

    deleteSlot(id) {
      set({ slots: get().slots.filter((x) => x.id !== id) });
      void kvSet(`save:${id}`, '');
      void kvSet(`backup:${id}`, '');
      persistIndex();
    },

    buy(id) {
      let r!: ShopResult;
      mutate((s) => { r = buy(s, id); if (r.ok && getItem(id)?.slot) equip(s, id); }); // lo comprado se estrena al momento
      sfx.play(r.ok ? 'ok' : 'tap');
      return r;
    },

    equip(id) {
      let r!: ShopResult;
      mutate((s) => { r = equip(s, id); });
      if (r.ok) { sfx.play('tap'); emit('happy'); }
      return r;
    },

    useItem(id) {
      let r!: ShopResult;
      mutate((s) => { r = useConsumable(s, id, now()); });
      const kind = getItem(id)?.consumable;
      if (r.ok) {
        if (kind === 'care') emit('clean');
        else { const v = getItem(id)!.value; set({ served: v, event: { id: evId++, kind: 'serve', target: v } }); } // aparece en su plato y va a comérselo
        sfx.play(kind === 'flavor' ? 'feed' : kind === 'care' ? 'clean' : 'ok', get().save.activePet?.species);
        setTimeout(() => get().say('😋', kind === 'care' ? 'bubble.thanks' : 'bubble.yum', 3000), kind === 'care' ? 1200 : 4500);
      } else if (r.reason === 'enough') { emit('no'); get().say('🙅', 'bubble.enough', 3500); }
      else if (r.reason === 'full') { emit('no'); get().say('🙅', kind === 'flavor' ? 'bubble.full.feed' : 'bubble.full.clean', 3000); }
      else if (r.reason === 'asleep') get().say('💤', 'bubble.asleep', 2500);
      return r;
    },

    placeMess(id, pos) {
      mutate((s) => { const m = s.messes.find((x) => x.id === id); if (m) { m.pos = pos; if (s.activePet?.species === 'cat') m.room = 'living'; else m.room = s.room.current; } });
    },

    tidy(id) {
      let reward: number | null = null;
      mutate((s) => { reward = cleanMess(s, id, now()); });
      if (reward === null) return;
      sfx.play('water');
      if (reward > 0) toast('🐾', `+${reward}`);
      if (get().save.messes.length === 0) get().say('✨', 'bubble.tidy', 3000);
    },

    skipSleep() {
      let hours = 0;
      mutate((s) => { hours = fastForwardSleep(s, now()); });
      if (hours >= 0 && !get().save.activePet?.sleeping) { sfx.play('wake'); get().say('☀️', 'bubble.morning', 3000); }
      return hours;
    },

    tick() {
      const st = get();
      if (!st.ready || !st.save.activePet) return;
      const s = clone(st.save);
      advance(s, now());
      const pet = s.activePet!;
      const stage = stageOf(pet);
      if (lastStage && stage !== lastStage) {
        s.memories.push({ id: uid(), at: now(), type: `stage-${stage}`, petId: pet.id, petName: pet.name });
        emit('grow');
        toast('🌱', stage === 'child' ? 'stage.toChild' : 'stage.toAdult');
        sfx.play('grow');
      }
      lastStage = stage;
      set({ save: s });
      scheduleSave();
      // Mensaje de necesidad, con límite de frecuencia para no agobiar.
      const urgent = mostUrgent(pet);
      if (urgent && !pet.sleeping && !st.bubble && now() - lastNeedBubble > 45_000) {
        lastNeedBubble = now();
        get().say(...NEED_BUBBLE[urgent], 6000);
      }
    },

    adopt(data) {
      mutate((s) => { adopt(s, data, now()); });
      lastStage = 'baby';
      lastNeedBubble = now();
    },

    act(kind) {
      let res!: ActionResult;
      mutate((s) => {
        res = applyAction(s, kind, now());
        if (res.ok && kind === 'feed') set({ bowlFull: true }); // se sirve la comida en el cuenco
        if (res.ok && res.firstToday && kind !== 'pet' && kind !== 'sleep') {
          const pet = s.activePet!;
          const type = `first-${kind}`;
          if (!s.memories.some((m) => m.type === type && m.petId === pet.id)) {
            s.memories.push({ id: uid(), at: now(), type, petId: pet.id, petName: pet.name });
          }
        }
      });
      const pet = get().save.activePet;
      if (res.ok) {
        emit(kind);
        sfx.play(kind === 'sleep' ? (pet?.sleeping ? 'sleep' : 'wake') : kind, pet?.species);
        if (res.reward > 0) toast('🐾', `+${res.reward}`);
        if (kind === 'sleep') get().say(pet?.sleeping ? '🌙' : '☀️', pet?.sleeping ? 'bubble.goodnight' : 'bubble.morning', 3000);
        else if (kind !== 'pet') setTimeout(() => get().say('💛', 'bubble.thanks', 3000), 2600);
      } else if (res.reason === 'full') { emit('no'); sfx.play('voice', pet?.species); get().say('🙅', `bubble.full.${kind}`, 3000); }
      else if (res.reason === 'tired') { emit('no'); get().say('😴', 'bubble.tired', 3000); }
      else if (res.reason === 'asleep') get().say('💤', 'bubble.asleep', 2500);
      return res;
    },

    vet() {
      let res: VetResult | null = null;
      mutate((s) => {
        res = vetCheck(s, now());
        const pet = s.activePet;
        if (res && pet && !s.memories.some((m) => m.type === 'first-vet' && m.petId === pet.id)) {
          s.memories.push({ id: uid(), at: now(), type: 'first-vet', petId: pet.id, petName: pet.name });
        }
      });
      if (res) emit('happy');
      return res;
    },

    command(kind, payload) {
      const pet = get().save.activePet;
      if (!pet) return;
      if (pet.sleeping) { get().say('💤', 'bubble.asleep', 2000); return; }
      sfx.play('tap');
      set({ event: { id: evId++, kind, ...payload } });
    },

    poke() {
      const pet = get().save.activePet;
      if (!pet || pet.sleeping) return;
      emit('attention');
      sfx.play('voice', pet.species);
    },

    say(icon, key, ms = 4000) {
      const pet = get().save.activePet;
      if (pet && !pet.sleeping && !/asleep|goodnight/.test(key)) sfx.play('voice', pet.species); // ladra, maúlla… al decirte algo
      const b = { id: evId++, icon, key, until: now() + ms };
      set({ bubble: b });
      setTimeout(() => get().bubble?.id === b.id && set({ bubble: null }), ms);
    },

    setPetting(v) { set({ petting: v }); },

    setSettings(patch) {
      mutate((s) => { advance(s, now()); Object.assign(s.settings, patch); });
      sfx.enabled = get().save.settings.sfx;
    },

    finishTutorial() { mutate((s) => { s.tutorialDone = true; }); },

    exportText() { return exportSave(get().save); },

    importText(text) {
      const save = importSave(text, now()); // lanza si no es válida; no se toca la partida actual
      advance(save, now());
      lastStage = save.activePet ? stageOf(save.activePet) : null;
      set({ save });
      scheduleSave();
    },

    reset() {
      lastStage = null;
      set({ save: createNewSave(now()), bubble: null, event: null, slots: get().slots.filter((x) => x.id !== get().slotId) });
      scheduleSave();
    },

    // ── Panel de pruebas (solo desarrollo / demo) ──
    debug(cmd, arg = 0) {
      if (!__DEBUG__) return;
      mutate((s) => {
        const pet = s.activePet;
        const shift = (ms: number) => {
          s.lastSimAt -= ms;
          if (pet) { pet.adoptedAt -= ms; pet.graceUntil -= ms; if (pet.lowSince !== null) pet.lowSince -= ms; }
        };
        switch (cmd) {
          case 'advance': shift(arg * HOUR); advanceActive(s, now()); break;       // como si la app siguiera abierta
          case 'absence': shift(arg * HOUR); advance(s, now()); break;             // cierre prolongado (con límites)
          case 'needs': if (pet) for (const k of ['food', 'water', 'rest', 'fun', 'hygiene'] as const) pet.needs[k] = arg; break;
          case 'health': if (pet) pet.needs.health = arg; break;
          case 'credits': s.credits += arg; break;
          case 'day': if (pet) pet.activeMs = (arg - 1) * DAY + HOUR; break;
          case 'tutorial': s.tutorialDone = false; break;
          case 'mess': if (pet) { pet.poopMeter = 1; if (pet.species === 'dog' || pet.species === 'cat') pet.peeMeter = 1; s.lastSimAt -= 60_000; advance(s, now()); } break;
        }
      });
      get().tick();
    },
  };
});

// ── Guardado automático (por partida) ──
// Claves: `slots` (índice), `save:<id>` (estado) y `backup:<id>` (último estado válido cargado).

async function loadIndex(): Promise<{ current: string | null; list: SlotInfo[] }> {
  try {
    const raw = await kvGet('slots');
    if (raw) { const d = JSON.parse(raw); return { current: typeof d.current === 'string' ? d.current : null, list: Array.isArray(d.list) ? d.list : [] }; }
  } catch { /* índice ilegible: se reconstruye */ }
  // Migración desde la versión de una sola partida.
  const legacy = await kvGet('save');
  if (legacy) { await kvSet('save:p1', legacy); return { current: 'p1', list: [] }; }
  return { current: null, list: [] };
}

async function loadSlot(id: string): Promise<{ save: SaveGame; recovered: boolean } | null> {
  for (const key of [`save:${id}`, `backup:${id}`]) {
    try {
      const raw = await kvGet(key);
      if (raw) return { save: sanitizeSave(JSON.parse(raw), Date.now()), recovered: key.startsWith('backup') };
    } catch { /* prueba la copia */ }
  }
  return null;
}

function slotInfo(id: string, save: SaveGame): SlotInfo | null {
  const p = save.activePet;
  return p ? { id, name: p.name, species: p.species, sex: p.sex, day: ageDay(p), stage: stageOf(p), updatedAt: Date.now() } : null;
}

/** Actualiza el índice de partidas con la que está abierta. Devuelve el JSON a guardar. */
function syncIndex(save?: SaveGame): string {
  const st = useGame.getState();
  let list = st.slots;
  const info = st.slotId ? slotInfo(st.slotId, save ?? st.save) : null;
  if (info) {
    list = [info, ...list.filter((x) => x.id !== info.id)];
    useGame.setState({ slots: list });
  }
  return JSON.stringify({ current: st.slotId, list });
}
function persistIndex() { void kvSet('slots', syncIndex()); }

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const st = useGame.getState();
    if (!st.ready || !st.slotId) return;
    void kvSet(`save:${st.slotId}`, JSON.stringify(st.save));
    persistIndex();
  }, 400);
}

/** Guardado inmediato al ocultar o cerrar la app (Safari puede suspenderla sin avisar más). */
export function flushSave() {
  const st = useGame.getState();
  if (!st.ready || !st.slotId) return;
  const s = clone(st.save);
  advance(s, now());
  kvSetSync(`save:${st.slotId}`, JSON.stringify(s));
  kvSetSync('slots', syncIndex(s));
}

// Acceso para pruebas automatizadas en navegador (solo desarrollo / demo).
if (__DEBUG__ && typeof window !== 'undefined') (window as any).__huellitas = useGame;
