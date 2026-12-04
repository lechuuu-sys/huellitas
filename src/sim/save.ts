// Creación, validación y migración de partidas. Todo lo que entra desde el almacenamiento
// o desde una importación pasa por `sanitizeSave`, que garantiza los invariantes del juego.

import { DEFAULT_ROOM, DEFAULT_SETTINGS, ECONOMY } from './config';
import { ALL_NEEDS, clamp, dayKey } from './engine';
import { BREEDS, PERSONALITIES } from './catalog';
import { sanitizeShop } from './shop';
import type { Pet, Personality, SaveGame, Sex, Species } from './types';
import { MAX_PHOTOS, SAVE_VERSION } from './types';

const SPECIES: Species[] = ['dog', 'cat', 'parrot', 'fish'];

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function createNewSave(now: number): SaveGame {
  return {
    version: SAVE_VERSION,
    activePet: null,
    archive: [],
    credits: ECONOMY.startingCredits,
    inventory: [],
    equipped: {},
    room: { ...DEFAULT_ROOM.dog, placed: [], lampOn: true, curtainClosed: false, current: 'living' },
    settings: { ...DEFAULT_SETTINGS },
    lastSimAt: now,
    rewards: { day: dayKey(now), counts: {}, done: {}, total: 0 },
    memories: [],
    vetLog: [],
    achievements: [],
    tutorialDone: false,
    messes: [],
    consumables: {},
    treats: { day: dayKey(now), count: 0 },
    photos: [],
    stats: {},
    history: [],
    agenda: { day: dayKey(now), seen: [], complete: false },
    agendaDays: 0,
  };
}

export interface AdoptionData {
  species: Species;
  breed: string;
  sex: Sex;
  colorIdx: number;
  name: string;
  tagColor: string;
  personality?: Personality;
}

export function cleanName(raw: string): string {
  return raw.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
}

export function createPet(data: AdoptionData, now: number, generation = 1, parentId: string | null = null): Pet {
  return {
    id: uid(),
    species: data.species,
    breed: data.breed,
    sex: data.sex,
    name: cleanName(data.name) || 'Huellitas',
    colorIdx: data.colorIdx,
    tagColor: data.tagColor,
    personality: data.personality ?? PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)],
    adoptedAt: now,
    activeMs: 0,
    needs: { food: 70, water: 75, rest: 85, fun: 65, hygiene: 85, health: 100 },
    lowSince: null,
    sleeping: false,
    graceUntil: 0,
    generation,
    parentId,
    poopMeter: 0.3,
    peeMeter: 0.4,
  };
}

/** Adopta la primera mascota. Falla si ya hay una activa: solo puede existir una por partida. */
export function adopt(save: SaveGame, data: AdoptionData, now: number): boolean {
  if (save.activePet) return false;
  const pet = createPet(data, now);
  save.activePet = pet;
  save.room = { ...DEFAULT_ROOM[pet.species], placed: [], lampOn: true, curtainClosed: false, current: 'living' };
  save.messes = [];
  save.equipped = {};
  save.lastSimAt = now;
  save.memories.push({ id: uid(), at: now, type: 'adoption', petId: pet.id, petName: pet.name });
  if (!save.achievements.includes('first-pet')) save.achievements.push('first-pet');
  return true;
}

const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d: string) => (typeof v === 'string' ? v : d);

function sanitizePet(raw: any, now: number): Pet | null {
  if (!raw || typeof raw !== 'object' || !SPECIES.includes(raw.species)) return null;
  const species = raw.species as Species;
  const breeds = BREEDS[species];
  const breed = breeds.find((b) => b.id === raw.breed) ?? breeds[0];
  const needs = {} as Pet['needs'];
  for (const k of ALL_NEEDS) needs[k] = clamp(num(raw.needs?.[k], 70));
  return {
    id: str(raw.id, uid()),
    species,
    breed: breed.id,
    sex: raw.sex === 'm' ? 'm' : 'f',
    name: cleanName(str(raw.name, '')) || 'Huellitas',
    colorIdx: Math.min(breed.colors.length - 1, Math.max(0, Math.floor(num(raw.colorIdx, 0)))),
    tagColor: /^#[0-9a-fA-F]{6}$/.test(raw.tagColor) ? raw.tagColor : '#D98E6A',
    personality: PERSONALITIES.includes(raw.personality) ? raw.personality : 'curious',
    adoptedAt: Math.min(now, num(raw.adoptedAt, now)),
    activeMs: Math.max(0, num(raw.activeMs, 0)),
    needs,
    lowSince: typeof raw.lowSince === 'number' ? Math.min(raw.lowSince, now) : null,
    sleeping: !!raw.sleeping,
    graceUntil: num(raw.graceUntil, 0),
    generation: Math.max(1, Math.floor(num(raw.generation, 1))),
    parentId: typeof raw.parentId === 'string' ? raw.parentId : null,
    poopMeter: Math.min(1, Math.max(-1, num(raw.poopMeter, 0.3))),
    peeMeter: Math.min(1, Math.max(-1, num(raw.peeMeter, 0.4))),
  };
}

/** Migraciones entre versiones de esquema. Cada paso transforma vN → vN+1. */
const MIGRATIONS: Record<number, (raw: any) => any> = {
  // 0 → 1: las primeras maquetas guardaban `pet` y `coins`.
  0: (raw) => ({ ...raw, version: 1, activePet: raw.activePet ?? raw.pet ?? null, credits: raw.credits ?? raw.coins }),
};

/**
 * Convierte cualquier dato leído (almacenamiento local o archivo importado) en una partida válida,
 * o lanza un error si no es reconocible. Garantiza:
 *  - como máximo UNA mascota activa (las sobrantes pasan al archivo histórico);
 *  - necesidades dentro de 0-100; créditos enteros no negativos;
 *  - marcas temporales nunca en el futuro.
 */
export function sanitizeSave(input: unknown, now: number): SaveGame {
  if (!input || typeof input !== 'object') throw new Error('Formato de partida no válido');
  let raw: any = input;
  let v = num(raw.version, 0);
  if (v > SAVE_VERSION) throw new Error('La partida es de una versión más reciente de Huellitas');
  while (v < SAVE_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error('No se puede migrar la partida');
    raw = m(raw);
    v++;
  }

  const base = createNewSave(now);
  // Invariante: una sola mascota activa, aunque el archivo importado traiga varias.
  const candidates: any[] = Array.isArray(raw.activePet) ? raw.activePet : raw.activePet ? [raw.activePet] : [];
  const pets = candidates.map((p) => sanitizePet(p, now)).filter(Boolean) as Pet[];
  const activePet = pets[0] ?? null;
  const archive = [
    ...(Array.isArray(raw.archive) ? raw.archive.map((p: any) => sanitizePet(p, now)).filter(Boolean) : []),
    ...pets.slice(1),
  ].filter((p: Pet) => p.id !== activePet?.id) as Pet[];

  const s = raw.settings ?? {};
  const pick = <T,>(val: unknown, allowed: readonly T[], d: T): T => (allowed.includes(val as T) ? (val as T) : d);
  const settings: SaveGame['settings'] = {
    lifeMode: pick(s.lifeMode, ['infinite', 'finite'] as const, 'infinite'),
    cycleDays: Math.min(84, Math.max(14, Math.floor(num(s.cycleDays, base.settings.cycleDays)))),
    vacation: !!s.vacation,
    nightStart: Math.min(23, Math.max(17, Math.floor(num(s.nightStart, 21)))),
    nightEnd: Math.min(11, Math.max(5, Math.floor(num(s.nightEnd, 8)))),
    intensity: pick(s.intensity, ['soft', 'normal', 'high'] as const, 'normal'),
    quality: pick(s.quality, ['auto', 'low', 'medium', 'high'] as const, 'auto'),
    sfx: s.sfx !== false,
    music: s.music !== false,
    reducedMotion: !!s.reducedMotion,
    farewell: pick(s.farewell, ['religious', 'symbolic'] as const, 'religious'),
    textScale: Math.min(1.4, Math.max(0.9, num(s.textScale, 1))),
  };

  const color = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
  const roomDef = DEFAULT_ROOM[activePet?.species ?? 'dog'];
  const rw = raw.rewards ?? {};
  const out: SaveGame = {
    version: SAVE_VERSION,
    activePet,
    archive,
    credits: Math.max(0, Math.floor(num(raw.credits, base.credits))),
    inventory: Array.isArray(raw.inventory) ? raw.inventory.filter((x: unknown) => typeof x === 'string') : [],
    equipped: raw.equipped && typeof raw.equipped === 'object' ? { ...raw.equipped } : {},
    room: {
      wall: color(raw.room?.wall, roomDef.wall),
      floor: color(raw.room?.floor, roomDef.floor),
      rug: color(raw.room?.rug, roomDef.rug),
      placed: Array.isArray(raw.room?.placed) ? raw.room.placed : [],
      lampOn: raw.room?.lampOn !== false,
      curtainClosed: !!raw.room?.curtainClosed,
      current: (raw.room?.current === 'bedroom' || raw.room?.current === 'bathroom') && activePet?.species !== 'fish' ? raw.room.current : 'living',
    },
    settings,
    lastSimAt: Math.min(now, num(raw.lastSimAt, now)),
    rewards: {
      day: str(rw.day, base.rewards.day),
      counts: rw.counts && typeof rw.counts === 'object' ? { ...rw.counts } : {},
      done: rw.done && typeof rw.done === 'object' ? { ...rw.done } : {},
      total: Math.max(0, num(rw.total, 0)),
    },
    memories: Array.isArray(raw.memories) ? raw.memories.slice(-500) : [],
    vetLog: Array.isArray(raw.vetLog) ? raw.vetLog.slice(-200) : [],
    achievements: Array.isArray(raw.achievements) ? raw.achievements.filter((x: unknown) => typeof x === 'string') : [],
    tutorialDone: !!raw.tutorialDone,
    messes: activePet && Array.isArray(raw.messes)
      ? raw.messes.filter((m: any) => m && typeof m.id === 'string' && (m.type === 'poop' || m.type === 'pee')).slice(0, 4)
          .map((m: any) => ({ id: m.id, type: m.type, at: Math.min(now, num(m.at, now)), pos: Array.isArray(m.pos) && m.pos.length === 3 && m.pos.every((x: unknown) => typeof x === 'number' && Number.isFinite(x)) ? m.pos : null, room: m.room === 'bedroom' || m.room === 'bathroom' ? m.room : 'living' }))
      : [],
    consumables: raw.consumables && typeof raw.consumables === 'object' ? { ...raw.consumables } : {},
    stats: {},
    history: [],
    agenda: base.agenda,
    agendaDays: 0,
    treats: { day: str(raw.treats?.day, base.treats.day), count: Math.max(0, Math.floor(num(raw.treats?.count, 0))) },
    // Solo imágenes JPEG incrustadas y de tamaño razonable: nunca enlaces externos.
    photos: (Array.isArray(raw.photos) ? raw.photos : [])
      .filter((p: any) => p && typeof p.data === 'string' && p.data.startsWith('data:image/jpeg;base64,') && p.data.length < 400_000)
      .slice(-MAX_PHOTOS)
      .map((p: any) => ({ id: str(p.id, uid()), at: Math.min(now, num(p.at, now)), data: p.data, petId: str(p.petId, ''), petName: cleanName(str(p.petName, '')), day: Math.max(1, Math.floor(num(p.day, 1))) })),
  };
  const st = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  for (const [k, v] of Object.entries(st)) if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.stats[k] = Math.floor(v);
  out.history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((h: any) => h && typeof h.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.day) && h.done && typeof h.done === 'object')
    .slice(-14)
    .map((h: any) => ({ day: h.day, done: Object.fromEntries(Object.entries(h.done).filter(([, v]) => typeof v === 'number' && v > 0)) }));
  const ag = raw.agenda ?? {};
  out.agenda = { day: str(ag.day, base.agenda.day), seen: Array.isArray(ag.seen) ? ag.seen.filter((x: unknown) => typeof x === 'string') : [], complete: !!ag.complete };
  out.agendaDays = Math.max(0, Math.floor(num(raw.agendaDays, 0)));
  sanitizeShop(out);
  return out;
}

export function exportSave(save: SaveGame): string {
  return JSON.stringify({ app: 'huellitas', exportedAt: new Date().toISOString(), save });
}

export function importSave(text: string, now: number): SaveGame {
  let data: any;
  try { data = JSON.parse(text); } catch { throw new Error('El archivo no es una copia de Huellitas'); }
  if (data?.app !== 'huellitas' || !data.save) throw new Error('El archivo no es una copia de Huellitas');
  return sanitizeSave(data.save, now);
}
