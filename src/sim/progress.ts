// Agenda diaria, resumen semanal y logros. Funciones puras sobre SaveGame.
// Todo en positivo: no hay notas, castigos ni comparaciones con otros jugadores.

import { ECONOMY } from './config';
import { dayKey, rollDay, stageOf } from './engine';
import { getItem } from './shop';
import type { ActionKind, SaveGame } from './types';

export interface Task { id: string; kinds: ActionKind[]; icon: string }

/** Tareas del día, adaptadas a la especie y a la etapa de crecimiento. */
export function agendaFor(save: SaveGame): Task[] {
  const pet = save.activePet;
  if (!pet) return [];
  const sp = pet.species;
  const tasks: Task[] = [
    { id: 'feed', kinds: ['feed'], icon: sp === 'parrot' ? '🌻' : '🥣' },
    { id: 'water', kinds: ['water'], icon: '💧' },
    { id: 'play', kinds: ['play'], icon: sp === 'cat' ? '🧶' : sp === 'parrot' ? '🔔' : sp === 'fish' ? '⭕' : '🎾' },
    { id: 'clean', kinds: sp === 'fish' ? ['clean'] : ['clean', 'tidy'], icon: sp === 'fish' ? '🧽' : '🫧' },
  ];
  if (sp === 'dog') tasks.push({ id: 'walk', kinds: ['walk'], icon: '🦮' });
  if (stageOf(pet) === 'baby') tasks.push({ id: 'pet', kinds: ['pet'], icon: '💛' }); // los bebés necesitan más mimos
  tasks.push({ id: 'sleep', kinds: ['sleep'], icon: '🌙' });
  return tasks;
}

export const doneOn = (save: SaveGame, day: string): Partial<Record<ActionKind, number>> =>
  save.rewards.day === day ? save.rewards.done : save.history.find((h) => h.day === day)?.done ?? {};
export const isTaskDone = (t: Task, done: Partial<Record<ActionKind, number>>) => t.kinds.some((k) => (done[k] ?? 0) > 0);

// ───────────── Logros ─────────────

export interface Achievement { id: string; icon: string; goal: number; value(save: SaveGame): number }
const st = (s: SaveGame, k: string) => s.stats[k] ?? 0;
const walker = (s: SaveGame) => s.activePet?.species === 'dog' || s.activePet?.species === 'cat';

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-pet', icon: '🐾', goal: 1, value: (s) => (s.activePet || s.archive.length ? 1 : 0) },
  { id: 'animal-friend', icon: '💛', goal: 30, value: (s) => st(s, 'pet') },
  { id: 'little-vet', icon: '🩺', goal: 1, value: (s) => st(s, 'vet') },
  { id: 'hygiene-expert', icon: '🫧', goal: 10, value: (s) => st(s, 'clean') + st(s, 'tidy') },
  { id: 'healthy-food', icon: '🥕', goal: 20, value: (s) => Math.min(st(s, 'feed'), 10) + Math.min(st(s, 'water'), 10) },
  { id: 'happy-home', icon: '🏡', goal: 3, value: (s) => s.inventory.filter((id) => { const i = getItem(id); return !!i && (!!i.slot || !!i.play); }).length },
  { id: 'adventure-buddy', icon: '🦮', goal: 5, value: (s) => (walker(s) ? st(s, 'walk') : Math.floor(st(s, 'play') / 3)) },
  { id: 'responsible', icon: '📋', goal: 3, value: (s) => s.agendaDays },
  { id: 'great-carer', icon: '🌟', goal: 7, value: (s) => s.agendaDays },
  { id: 'first-family', icon: '🌳', goal: 1, value: (s) => ((s.activePet?.generation ?? 1) > 1 ? 1 : 0) },
];

export interface Progress { tasks: Task[]; agendaComplete: boolean; unlocked: Achievement[] }

/**
 * Revisa la agenda y los logros tras cualquier cambio. Devuelve lo que hay que celebrar:
 * tareas recién cumplidas, la agenda completa (una vez al día) y logros nuevos (con premio).
 */
export function evaluate(save: SaveGame, now: number): Progress {
  const out: Progress = { tasks: [], agendaComplete: false, unlocked: [] };
  if (!save.activePet) return out;
  rollDay(save, now);
  const day = dayKey(now);
  if (save.agenda.day !== day) save.agenda = { day, seen: [], complete: false };
  const tasks = agendaFor(save);
  for (const t of tasks) {
    if (isTaskDone(t, save.rewards.done) && !save.agenda.seen.includes(t.id)) { save.agenda.seen.push(t.id); out.tasks.push(t); }
  }
  if (!save.agenda.complete && tasks.every((t) => isTaskDone(t, save.rewards.done))) {
    save.agenda.complete = true;
    save.agendaDays++;
    out.agendaComplete = true;
  }
  for (const a of ACHIEVEMENTS) {
    if (save.achievements.includes(a.id) || a.value(save) < a.goal) continue;
    save.achievements.push(a.id);
    if (a.id !== 'first-pet') save.credits += ECONOMY.achievementReward;
    out.unlocked.push(a);
  }
  return out;
}

// ───────────── Resumen semanal ─────────────

export interface WeekDay { day: string; tasks: { id: string; icon: string; done: boolean }[]; visited: boolean }
export interface Week { days: WeekDay[]; visited: number; best: string | null; remind: string[] }

export function weekSummary(save: SaveGame, now: number): Week {
  const tasks = agendaFor(save);
  const days: WeekDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = dayKey(d.getTime());
    const done = doneOn(save, key);
    days.push({ day: key, visited: Object.keys(done).length > 0, tasks: tasks.map((t) => ({ id: t.id, icon: t.icon, done: isTaskDone(t, done) })) });
  }
  const count = (id: string) => days.filter((d) => d.tasks.find((t) => t.id === id)?.done).length;
  const visited = days.filter((d) => d.visited).length;
  const ranked = tasks.map((t) => [t.id, count(t.id)] as const).sort((a, b) => b[1] - a[1]);
  return {
    days,
    visited,
    best: ranked[0] && ranked[0][1] > 0 ? ranked[0][0] : null,
    // Solo se sugiere lo que se ha hecho poco, y nunca si aún no ha habido visitas.
    remind: visited ? ranked.filter(([, n]) => n < Math.min(3, visited)).map(([id]) => id).slice(0, 2) : [],
  };
}
