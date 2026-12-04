// Modelo de datos de Huellitas (versión de esquema 1).
// Este módulo no depende de React ni de Three.js: es el contrato del motor de simulación.

export type Species = 'dog' | 'cat' | 'parrot' | 'fish';
export type Sex = 'f' | 'm';
export type Stage = 'baby' | 'child' | 'adult';
export type NeedKey = 'food' | 'water' | 'rest' | 'fun' | 'hygiene' | 'health';
export type CareNeed = Exclude<NeedKey, 'health'>;
export type Personality = 'playful' | 'curious' | 'calm' | 'loving' | 'shy' | 'adventurous';
export type ActionKind = 'feed' | 'water' | 'play' | 'clean' | 'sleep' | 'pet' | 'tidy' | 'walk';

/** Caca o pis pendiente de limpiar. `pos` es null hasta que la mascota lo deja en la estancia. */
export interface Mess { id: string; type: 'poop' | 'pee'; at: number; pos: [number, number, number] | null; room?: RoomId }
export type RoomId = 'living' | 'bedroom' | 'bathroom';

export type Needs = Record<NeedKey, number>;

export interface Pet {
  id: string;
  species: Species;
  breed: string;
  sex: Sex;
  name: string;
  /** Índice de la variante de color dentro de la raza. */
  colorIdx: number;
  /** Color del collar / placa / pegatina de identificación. */
  tagColor: string;
  personality: Personality;
  adoptedAt: number;
  /** Tiempo de vida "activo" (ms). No avanza en vacaciones ni en pausa. Determina edad y etapa. */
  activeMs: number;
  needs: Needs;
  /** Marca temporal desde la que las necesidades críticas están bajas (null si no lo están). */
  lowSince: number | null;
  sleeping: boolean;
  /** Hasta este instante no hay deterioro (período de gracia tras una ausencia larga). */
  graceUntil: number;
  generation: number;
  parentId: string | null;
  /** Medidores internos (0→1): al llenarse, la mascota hace caca o pis. */
  poopMeter: number;
  peeMeter: number;
}

export interface Settings {
  lifeMode: 'infinite' | 'finite';
  cycleDays: number;
  vacation: boolean;
  /** Hora local (0-23) de inicio y fin del horario nocturno. */
  nightStart: number;
  nightEnd: number;
  intensity: 'soft' | 'normal' | 'high';
  quality: 'auto' | 'low' | 'medium' | 'high';
  sfx: boolean;
  music: boolean;
  reducedMotion: boolean;
  farewell: 'religious' | 'symbolic';
  textScale: number;
}

export interface Memory {
  id: string;
  at: number;
  type: string;
  petId: string;
  petName: string;
}

/** Fotografía virtual de la escena 3D (nunca de la cámara del dispositivo). */
export interface Photo { id: string; at: number; data: string; petId: string; petName: string; day: number }
export const MAX_PHOTOS = 24;

export interface RoomConfig {
  wall: string;
  floor: string;
  rug: string;
  /** Objetos colocados en puntos de anclaje (editor de decoración, fase 3). */
  placed: { item: string; anchor: string; rot: number }[];
  lampOn: boolean;
  /** Estancia de la vivienda que se está viendo (la mascota está en ella). */
  current: RoomId;
  curtainClosed: boolean;
}

export interface DailyRewards {
  day: string;
  counts: Partial<Record<ActionKind, number>>;
  /** Acciones de cuidado realizadas hoy (para la agenda), aunque ya no den recompensa. */
  done: Partial<Record<ActionKind, number>>;
  total: number;
}

export interface SaveGame {
  version: 1;
  activePet: Pet | null;
  /** Generaciones anteriores ("Mis recuerdos"). Nunca son mascotas activas. */
  archive: Pet[];
  credits: number;
  inventory: string[];
  equipped: Record<string, string>;
  room: RoomConfig;
  settings: Settings;
  lastSimAt: number;
  rewards: DailyRewards;
  memories: Memory[];
  vetLog: { at: number; petId: string; kind: string; note: string }[];
  achievements: string[];
  tutorialDone: boolean;
  messes: Mess[];
  /** Consumibles comprados (id → unidades). Los equipables van en `inventory`. */
  consumables: Record<string, number>;
  treats: { day: string; count: number };
  photos: Photo[];
  /** Totales de por vida de cada cuidado (para los logros). */
  stats: Record<string, number>;
  /** Cuidados de días anteriores (últimos 14), para el resumen semanal. */
  history: { day: string; done: Partial<Record<ActionKind, number>> }[];
  /** Agenda de hoy: tareas ya celebradas y si se completó entera. */
  agenda: { day: string; seen: string[]; complete: boolean };
  /** Días en los que se completó la agenda entera. */
  agendaDays: number;
}

export const SAVE_VERSION = 1 as const;
