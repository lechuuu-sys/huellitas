// Motor de simulación temporal. Funciones puras sobre SaveGame: sin React, sin Three.js, sin Date.now().
// El "ahora" siempre llega como parámetro, lo que permite probarlo con un reloj simulado.

import {
  ACTION_EFFECT, DAY, DECAY_PER_HOUR, ECONOMY, FULL_THRESHOLD, HOUR, INTENSITY_MULT, SIM,
  STAGE_END_DAY, STAGE_MULT, TOO_TIRED_TO_PLAY, WASTE, ACTIVE,
} from './config';
import type { ActionKind, CareNeed, NeedKey, Needs, Pet, SaveGame, Settings, Stage } from './types';

export const CARE_NEEDS: CareNeed[] = ['food', 'water', 'rest', 'fun', 'hygiene'];
export const ALL_NEEDS: NeedKey[] = [...CARE_NEEDS, 'health'];

export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

export function isNight(t: number, s: Pick<Settings, 'nightStart' | 'nightEnd'>): boolean {
  const d = new Date(t);
  const h = d.getHours() + d.getMinutes() / 60;
  return s.nightStart > s.nightEnd ? h >= s.nightStart || h < s.nightEnd : h >= s.nightStart && h < s.nightEnd;
}

export const ageDay = (pet: Pick<Pet, 'activeMs'>) => Math.floor(pet.activeMs / DAY) + 1;

export function stageOf(pet: Pick<Pet, 'activeMs'>): Stage {
  const d = ageDay(pet);
  return d <= STAGE_END_DAY.baby ? 'baby' : d <= STAGE_END_DAY.child ? 'child' : 'adult';
}

/** Escala física continua (0.66 → 1) para que el crecimiento sea visible día a día. */
export function growthScale(pet: Pick<Pet, 'activeMs'>): number {
  const days = pet.activeMs / DAY;
  return 0.66 + 0.34 * Math.min(1, days / STAGE_END_DAY.child);
}

/** 1 = recién nacida, 0 = adulta. Controla las proporciones infantiles del modelo. */
export const youthOf = (pet: Pick<Pet, 'activeMs'>) => 1 - Math.min(1, pet.activeMs / DAY / STAGE_END_DAY.child);

/** En modo finito, el ciclo se completa al superar los días configurados. Nunca fuerza una despedida. */
export function cycleComplete(save: SaveGame): boolean {
  const p = save.activePet;
  return !!p && save.settings.lifeMode === 'finite' && ageDay(p) > save.settings.cycleDays;
}

export function needStatus(v: number): 'excellent' | 'good' | 'attention' | 'care' | 'priority' {
  return v >= 80 ? 'excellent' : v >= 60 ? 'good' : v >= 40 ? 'attention' : v >= 20 ? 'care' : 'priority';
}

export function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

interface Floors { need: number; health: number; maxMess: number }

let seq = 0;
const messId = (t: number) => `m${t.toString(36)}${(seq++).toString(36)}`;
/** Solo perros y gatos dejan pis visible; aves y peces, únicamente excrementos. */
export const hasPee = (sp: Pet['species']) => sp === 'dog' || sp === 'cat';

function isLow(n: Needs): boolean {
  const low = CARE_NEEDS.filter((k) => n[k] < SIM.lowThreshold).length;
  return low >= 2 || n.food < SIM.criticalThreshold || n.water < SIM.criticalThreshold;
}

/** Integra un intervalo corto [t, t+dt]. */
function step(save: SaveGame, t: number, dt: number, floors: Floors, active = false) {
  const pet = save.activePet!;
  const settings = save.settings;
  const h = dt / HOUR;
  // Con la app abierta siempre es de día en casa: el horario nocturno solo cuenta mientras está cerrada.
  const night = !active && isNight(t, settings);
  const stage = stageOf(pet);
  const n = pet.needs;
  const inGrace = t < pet.graceUntil;
  const resting = night || pet.sleeping;
  const decayMult = (night ? SIM.nightDecayMult : pet.sleeping ? SIM.napDecayMult : 1) * INTENSITY_MULT[settings.intensity];

  for (const k of CARE_NEEDS) {
    if (k === 'rest' && resting) {
      n.rest = clamp(n.rest + (night ? SIM.nightRestPerHour : active ? ACTIVE.napRestPerHour : SIM.napRestPerHour) * h);
      continue;
    }
    if (inGrace) continue;
    const base = active ? ACTIVE.perHour[k] * (DECAY_PER_HOUR[pet.species][k] / DECAY_PER_HOUR.dog[k]) : DECAY_PER_HOUR[pet.species][k];
    const rate = base * (STAGE_MULT[stage][k] ?? 1) * decayMult;
    n[k] = clamp(n[k] - rate * h, Math.min(floors.need, n[k]));
  }

  // Caca y pis: medidores que se llenan con el tiempo (más despacio dormida) y con algo de azar.
  const wm = (resting ? WASTE.asleepMult : 1) * h * WASTE.speciesMult[pet.species] * (active ? ACTIVE.wasteMult : 1);
  pet.poopMeter += wm / WASTE.poopEveryH;
  if (hasPee(pet.species)) pet.peeMeter += wm / WASTE.peeEveryH;
  for (const type of ['poop', 'pee'] as const) {
    const key = type === 'poop' ? 'poopMeter' : 'peeMeter';
    if (pet[key] < 1) continue;
    if (save.messes.length >= floors.maxMess) { pet[key] = 1; continue; }
    save.messes.push({ id: messId(t), type, at: t + dt, pos: null, room: save.room.current });
    pet[key] = -Math.random() * WASTE.jitter;
  }
  if (save.messes.length && !inGrace) n.hygiene = clamp(n.hygiene - save.messes.length * WASTE.hygienePerHour * h, Math.min(floors.need, n.hygiene));

  // La siesta termina sola cuando ya ha descansado y es de día.
  if (pet.sleeping && !night && n.rest >= 97) pet.sleeping = false;

  // Salud: nunca cae por un bache puntual; solo tras un período prolongado de varias necesidades bajas.
  if (isLow(n)) {
    if (pet.lowSince === null) pet.lowSince = t;
    if (!inGrace && t + dt - pet.lowSince >= SIM.healthDelayMs) {
      n.health = clamp(n.health - SIM.healthDecayPerHour * h, Math.min(floors.health, n.health));
    }
  } else {
    pet.lowSince = null;
    const avg = CARE_NEEDS.reduce((a, k) => a + n[k], 0) / CARE_NEEDS.length;
    if (avg >= SIM.healthRecoverAvg) n.health = clamp(n.health + SIM.healthRecoverPerHour * h);
  }
}

/**
 * Pone al día la partida hasta `now` a partir de la última marca temporal guardada.
 * Aplica los límites de seguridad cuando el salto corresponde a una ausencia (app cerrada).
 * Muta y devuelve `save`.
 */
export function advance(save: SaveGame, now: number): SaveGame {
  const pet = save.activePet;
  const elapsed = now - save.lastSimAt;
  if (elapsed <= 0 || !pet) {
    save.lastSimAt = now; // también cubre cambios de reloj hacia atrás
    return save;
  }
  if (save.settings.vacation) {
    // Modo vacaciones / pausa de cuidados: ni deterioro ni crecimiento.
    if (pet.graceUntil > save.lastSimAt) pet.graceUntil += elapsed;
    if (pet.lowSince !== null) pet.lowSince += elapsed;
    save.lastSimAt = now;
    return save;
  }

  const absence = elapsed > SIM.absenceMs;
  const active = elapsed <= ACTIVE.gapMs;
  const simMs = absence ? Math.min(elapsed, SIM.absenceMaxSimMs) : elapsed;
  const floors: Floors = absence
    ? { need: SIM.absenceNeedFloor, health: Math.max(SIM.absenceHealthFloor, pet.needs.health - SIM.absenceHealthMaxLoss), maxMess: Math.max(save.messes.length, WASTE.maxAbsence) }
    : { need: 0, health: SIM.healthFloor, maxMess: WASTE.max };

  let t = now - simMs;
  if (absence && pet.lowSince !== null) pet.lowSince = Math.max(pet.lowSince, t);
  while (t < now) {
    const dt = Math.min(SIM.stepMs, now - t);
    step(save, t, dt, floors, active);
    t += dt;
  }

  pet.activeMs += absence ? Math.min(elapsed, SIM.absenceMaxGrowthMs) : elapsed;
  if (absence) {
    if (elapsed >= SIM.graceAfterMs) pet.graceUntil = now + SIM.graceMs;
    pet.sleeping = isNight(now, save.settings);
  }
  save.lastSimAt = now;
  return save;
}

/**
 * Avanza el tiempo como si la app hubiera estado abierta (sin límites de ausencia).
 * Lo usan el panel de pruebas y los tests para recorrer el ciclo de 28 días.
 */
export function advanceActive(save: SaveGame, now: number): SaveGame {
  while (save.lastSimAt < now) advance(save, Math.min(now, save.lastSimAt + HOUR));
  return save;
}

// ───────────── Acciones de cuidado ─────────────

export type ActionResult =
  | { ok: true; reward: number; firstToday: boolean }
  | { ok: false; reason: 'no-pet' | 'full' | 'tired' | 'asleep' };

export function rollDay(save: SaveGame, now: number) {
  const key = dayKey(now);
  if (save.rewards.day === key) return;
  if (Object.keys(save.rewards.done).length) {
    save.history.push({ day: save.rewards.day, done: { ...save.rewards.done } });
    if (save.history.length > 14) save.history.splice(0, save.history.length - 14);
  }
  save.rewards = { day: key, counts: {}, done: {}, total: 0 };
}

/** Concede la recompensa de una actividad respetando el límite por acción y el tope diario. */
export function grantReward(save: SaveGame, kind: ActionKind, now: number): number {
  rollDay(save, now);
  const r = save.rewards;
  r.done[kind] = (r.done[kind] ?? 0) + 1;
  save.stats[kind] = (save.stats[kind] ?? 0) + 1;
  const used = r.counts[kind] ?? 0;
  if (used >= ECONOMY.rewardLimit[kind]) return 0;
  const amount = Math.min(ECONOMY.reward[kind], ECONOMY.dailyCap - r.total);
  if (amount <= 0) return 0;
  r.counts[kind] = used + 1;
  r.total += amount;
  save.credits += amount;
  return amount;
}

export function applyAction(save: SaveGame, kind: ActionKind, now: number): ActionResult {
  const pet = save.activePet;
  if (!pet) return { ok: false, reason: 'no-pet' };
  advance(save, now);
  rollDay(save, now);
  const n = pet.needs;
  const firstToday = !save.rewards.done[kind];

  if (kind === 'sleep') {
    pet.sleeping = !pet.sleeping;
    return { ok: true, reward: pet.sleeping ? grantReward(save, 'sleep', now) : 0, firstToday };
  }
  if (kind === 'tidy') return { ok: false, reason: 'no-pet' }; // se limpia con cleanMess()
  if (pet.sleeping && kind !== 'pet') return { ok: false, reason: 'asleep' };
  if (kind === 'feed' && n.food >= FULL_THRESHOLD) return { ok: false, reason: 'full' };
  if (kind === 'water' && n.water >= FULL_THRESHOLD) return { ok: false, reason: 'full' };
  if (kind === 'clean' && n.hygiene >= FULL_THRESHOLD) return { ok: false, reason: 'full' };
  if ((kind === 'play' || kind === 'walk') && n.rest < TOO_TIRED_TO_PLAY) return { ok: false, reason: 'tired' };
  if (kind === 'walk' && pet.species !== 'dog' && pet.species !== 'cat') return { ok: false, reason: 'no-pet' }; // solo perros y gatos salen a pasear

  const eff = ACTION_EFFECT[kind] as Partial<Record<NeedKey, number>>;
  for (const k of Object.keys(eff) as NeedKey[]) n[k] = clamp(n[k] + (eff[k] ?? 0));
  if (kind === 'feed') pet.poopMeter += WASTE.afterFeed;
  if (kind === 'water' && hasPee(pet.species)) pet.peeMeter += WASTE.afterWater;
  // Limpiar el acuario retira también los residuos del fondo.
  if (kind === 'clean' && pet.species === 'fish') save.messes = [];
  return { ok: true, reward: grantReward(save, kind, now), firstToday };
}

/** Gasta créditos. Nunca permite saldo negativo. */
export function spend(save: SaveGame, amount: number): boolean {
  if (!Number.isFinite(amount) || amount < 0 || amount > save.credits) return false;
  save.credits -= amount;
  return true;
}

/** La necesidad que más atención requiere, o null si todo va bien. */
export function mostUrgent(pet: Pet): NeedKey | null {
  let worst: NeedKey | null = null;
  let v = 45;
  for (const k of ALL_NEEDS) if (pet.needs[k] < v) { v = pet.needs[k]; worst = k; }
  return worst;
}

// ───────────── Veterinario (asistencia básica, siempre gratuita) ─────────────

export interface VetResult { treated: boolean; before: number; after: number; advice: CareNeed[] }
export const VET = { treatBelow: 70, healTo: 85, recoveryMs: 2 * HOUR, nextCheckDays: 7 };

/**
 * Revisión veterinaria básica. Si la mascota tiene malestar recibe tratamiento y un período
 * de recuperación sin deterioro. Nunca cuesta créditos. Devuelve consejos de cuidado.
 */
export function vetCheck(save: SaveGame, now: number): VetResult | null {
  const pet = save.activePet;
  if (!pet) return null;
  advance(save, now);
  const before = pet.needs.health;
  const treated = before < VET.treatBelow;
  if (treated) {
    pet.needs.health = Math.max(before, VET.healTo);
    pet.lowSince = null;
    pet.graceUntil = Math.max(pet.graceUntil, now + VET.recoveryMs);
  }
  const advice = CARE_NEEDS.filter((k) => pet.needs[k] < 50);
  save.vetLog.push({ at: now, petId: pet.id, kind: treated ? 'treatment' : 'checkup', note: advice.join(',') });
  save.stats.vet = (save.stats.vet ?? 0) + 1;
  return { treated, before, after: pet.needs.health, advice };
}

/**
 * Adelanta el sueño: la mascota duerme de golpe el tiempo que le falta para llenar el descanso
 * y se despierta. El resto de necesidades bajan como en una siesta de esa duración, pero el reloj
 * de crecimiento NO avanza (no sirve para hacerla crecer más deprisa). Devuelve las horas dormidas.
 */
export function fastForwardSleep(save: SaveGame, now: number): number {
  const pet = save.activePet;
  if (!pet || !pet.sleeping) return 0;
  advance(save, now);
  const night = isNight(now, save.settings);
  const rate = night ? SIM.nightRestPerHour : SIM.napRestPerHour;
  const hours = Math.max(0, (100 - pet.needs.rest) / rate);
  const mult = (night ? SIM.nightDecayMult : SIM.napDecayMult) * INTENSITY_MULT[save.settings.intensity];
  const stage = stageOf(pet);
  if (!save.settings.vacation) {
    for (const k of CARE_NEEDS) {
      if (k === 'rest') continue;
      pet.needs[k] = clamp(pet.needs[k] - DECAY_PER_HOUR[pet.species][k] * (STAGE_MULT[stage][k] ?? 1) * mult * hours, Math.min(SIM.absenceNeedFloor, pet.needs[k]));
    }
  }
  pet.needs.rest = 100;
  pet.sleeping = false;
  return hours;
}

/** Recoge una caca o un pis. Devuelve la recompensa (0 si no existía o ya no toca premio). */
export function cleanMess(save: SaveGame, id: string, now: number): number | null {
  const i = save.messes.findIndex((m) => m.id === id);
  if (i < 0) return null;
  save.messes.splice(i, 1);
  if (save.activePet) save.activePet.needs.hygiene = clamp(save.activePet.needs.hygiene + WASTE.hygieneOnClean);
  return grantReward(save, 'tidy', now);
}

/** En el parque el perro hace sus necesidades fuera: al volver tarda más en hacerlas en casa. */
export function relievedOutside(save: SaveGame) {
  const pet = save.activePet;
  if (pet) { pet.peeMeter = -0.4; pet.poopMeter = Math.min(pet.poopMeter, 0); }
}

/** Al volver del parque: muy sucia, con hambre y con sed (y ya ha hecho sus necesidades fuera). */
export function afterPark(save: SaveGame) {
  const n = save.activePet?.needs;
  if (!n) return;
  n.hygiene = Math.min(n.hygiene, 12);
  n.food = Math.min(n.food, 30);
  n.water = Math.min(n.water, 25);
}
