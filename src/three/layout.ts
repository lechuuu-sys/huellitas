// Puntos de interés de la estancia de cada especie. El cerebro de la mascota y el decorado
// comparten esta tabla: mover un mueble aquí mueve también el comportamiento asociado.
import type { Species } from '../sim/types';

export type V3 = [number, number, number];
export type MoveMode = 'ground' | 'perch' | 'swim';

/** Objeto de la estancia al que el jugador puede enviar a la mascota. */
export interface Target {
  /** Dónde se coloca la mascota. */
  stand: V3;
  /** Qué hace al llegar (o qué cuidado se activa, si el objeto tiene función propia). */
  action?: 'peek' | 'sniff' | 'sit' | 'attention' | 'groom' | 'happy';
  effect?: 'feed' | 'water' | 'play' | 'clean';
  /** Estancia en la que está el objeto (por defecto, el salón). */
  room?: 'bedroom';
  dur?: number;
  /** Rumbo al llegar (radianes; 0 = hacia la cámara frontal, π = hacia la pared del fondo). */
  face?: number;
  icon: string;
}

export interface Layout {
  mode: MoveMode;
  bed: V3; food: V3; water: V3; toy: V3; wash: V3; front: V3; center: V3;
  /** Lugares por los que deambula (suelo: se generan dentro de `bounds`). */
  spots: V3[];
  bounds: { min: V3; max: V3 };
  /** Punto junto a la puerta en cada estancia (solo especies con varias estancias). */
  doors?: { living: V3; bedroom: V3 };
  /** Plato extra donde aparecen premios y menús comprados. */
  plate?: V3;
  /** Dónde descansa cada juguete comprado. */
  toySpots: Record<string, V3>;
  targets: Record<string, Target>;
  camera: { pos: V3; target: V3 };
  scale: number;
}

/** Acuario: centro e interior útil (se respeta siempre el espacio de natación). */
export const TANK = { center: [0, 1.62, -1.2] as V3, size: [3.0, 1.3, 1.2] as V3, standH: 0.95 };

export const LAYOUT: Record<Species, Layout> = {
  dog: {
    mode: 'ground', scale: 1.55,
    bed: [-1.9, 0.12, 1.5], food: [1.2, 0, -2.4], water: [2.1, 0, -2.4], toy: [1.5, 0, 1.5],
    doors: { living: [3.25, 0, -2.9], bedroom: [-2.9, 0, 2.7] },
    wash: [0.2, 0, 0.8], front: [2.3, 0, 2.7], center: [0, 0, 0.2], spots: [],
    bounds: { min: [-3.0, 0, -1.9], max: [3.0, 0, 3.0] },
    plate: [0.2, 0, -2.4], toySpots: { stick: [-1.5, 0.06, 2.5], rope: [0.6, 0.07, 2.9], plush: [2.9, 0, 0.3] },
    targets: {
      window: { stand: [-0.6, 0, -2.7], action: 'peek', dur: 6, face: Math.PI, icon: '🪟' },
      plant: { stand: [-2.2, 0, -0.3], action: 'sniff', dur: 4, face: -Math.PI / 2, icon: '🌿' },
      sofa: { stand: [-3.1, 0.62, -2.2], action: 'sit', dur: 6, face: Math.PI / 2, icon: '🛋️' },
      bed: { stand: [-1.9, 0.12, 1.5], action: 'sit', dur: 6, face: 0.7, icon: '🛏️', room: 'bedroom' },
      bigbed: { stand: [1.6, 0.78, -2.1], action: 'sit', dur: 7, face: 0.3, icon: '🛌', room: 'bedroom' },
      wardrobe: { stand: [-2.5, 0, -0.9], action: 'sniff', dur: 4, face: -Math.PI / 2, icon: '🚪', room: 'bedroom' },
      window2: { stand: [-1.0, 0, -2.7], action: 'peek', dur: 6, face: Math.PI, icon: '🪟', room: 'bedroom' },
      rug2: { stand: [0.6, 0, 1.6], action: 'groom', dur: 4, face: 0.4, icon: '🧶', room: 'bedroom' },
      food: { stand: [1.2, 0, -1.5], effect: 'feed', icon: '🥣' },
      water: { stand: [2.1, 0, -1.5], effect: 'water', icon: '💧' },
      ball: { stand: [0, 0, 0], effect: 'play', icon: '🎾' },
    },
    camera: { pos: [7.9, 6.6, 9.6], target: [0, 0.7, -0.2] },
  },
  cat: {
    mode: 'ground', scale: 1.55,
    bed: [-1.9, 0.12, 1.5], food: [1.2, 0, -2.4], water: [2.1, 0, -2.4], toy: [1.2, 0, 1.6],
    doors: { living: [3.25, 0, -2.9], bedroom: [-2.9, 0, 2.7] },
    wash: [0.2, 0, 0.8], front: [2.3, 0, 2.7], center: [0, 0, 0.2], spots: [[-2.9, 0, 1.1], [2.6, 0, 1.0]],
    bounds: { min: [-2.9, 0, -1.9], max: [3.0, 0, 3.0] },
    plate: [0.2, 0, -2.4], toySpots: { plush: [2.9, 0, -0.4], mouse: [-1.2, 0.08, 2.5], wand: [0.6, 0, 2.95] },
    targets: {
      window: { stand: [-0.6, 0, -2.7], action: 'peek', dur: 6, face: Math.PI, icon: '🪟' },
      plant: { stand: [-2.2, 0, -0.3], action: 'sniff', dur: 4, face: -Math.PI / 2, icon: '🌿' },
      sofa: { stand: [-3.1, 0.62, -2.2], action: 'sit', dur: 6, face: Math.PI / 2, icon: '🛋️' },
      bed: { stand: [-1.9, 0.12, 1.5], action: 'sit', dur: 6, face: 0.7, icon: '🛏️', room: 'bedroom' },
      bigbed: { stand: [1.6, 0.78, -2.1], action: 'sit', dur: 7, face: 0.3, icon: '🛌', room: 'bedroom' },
      wardrobe: { stand: [-2.5, 0, -0.9], action: 'sniff', dur: 4, face: -Math.PI / 2, icon: '🚪', room: 'bedroom' },
      window2: { stand: [-1.0, 0, -2.7], action: 'peek', dur: 6, face: Math.PI, icon: '🪟', room: 'bedroom' },
      rug2: { stand: [0.6, 0, 1.6], action: 'groom', dur: 4, face: 0.4, icon: '🧶', room: 'bedroom' },
      food: { stand: [1.2, 0, -1.5], effect: 'feed', icon: '🥣' },
      water: { stand: [2.1, 0, -1.5], effect: 'water', icon: '💧' },
      ball: { stand: [0, 0, 0], effect: 'play', icon: '🎾' },
      scratcher: { stand: [-2.05, 0, 1.1], action: 'peek', dur: 5, face: -Math.PI / 2, icon: '🐾' },
      litter: { stand: [2.45, 0, 2.9], action: 'sit', dur: 3.5, face: Math.PI / 2, icon: '🧺' },
    },
    camera: { pos: [7.9, 6.6, 9.6], target: [0, 0.7, -0.2] },
  },
  parrot: {
    mode: 'perch', scale: 1.5,
    doors: { living: [3.25, 0, -2.9], bedroom: [-2.9, 0, 2.7] },
    bed: [-2.6, 1.72, -2.6], food: [0.62, 1.6, -0.6], water: [-0.62, 1.6, -0.6], toy: [2.5, 1.25, 0.8],
    wash: [0.3, 0.1, 1.5], front: [2.2, 0, 2.6], center: [0, 1.6, -0.6],
    spots: [[0, 1.6, -0.6], [-0.62, 1.6, -0.6], [0.62, 1.6, -0.6], [2.5, 1.25, 0.8], [2.0, 1.25, 0.8], [1.9, 1.52, -3.55], [-1.2, 0, 1.4], [1.0, 0, 0.6], [-3.3, 1.0, 0.9]],
    bounds: { min: [-3, 0, -3], max: [3, 3, 3] },
    plate: [-1.3, 0, 0.5], toySpots: { ladder: [-1.9, 0, 2.0] },
    targets: {
      window: { stand: [1.9, 1.52, -3.55], action: 'peek', dur: 6, face: Math.PI, icon: '🪟' },
      plant: { stand: [-2.5, 0, -0.3], action: 'sniff', dur: 4, face: -Math.PI / 2, icon: '🌿' },
      sofa: { stand: [-3.1, 1.25, -2.2], action: 'sit', dur: 6, face: Math.PI / 2, icon: '🛋️' },
      bed: { stand: [-2.6, 1.72, -2.6], action: 'sit', dur: 6, face: 0.7, icon: '🛏️', room: 'bedroom' },
      bigbed: { stand: [1.6, 1.55, -3.6], action: 'sit', dur: 7, face: 0, icon: '🛌', room: 'bedroom' },
      wardrobe: { stand: [-3.4, 3.05, 0.9], action: 'groom', dur: 4, face: Math.PI / 2, icon: '🚪', room: 'bedroom' },
      window2: { stand: [-1.0, 1.52, -3.55], action: 'peek', dur: 6, face: Math.PI, icon: '🪟', room: 'bedroom' },
      perch: { stand: [0, 1.6, -0.6], action: 'groom', dur: 4, face: 0.6, icon: '🪵' },
      branch: { stand: [-3.3, 1.0, 0.9], action: 'sit', dur: 4, face: Math.PI / 2, icon: '🪵' },
      food: { stand: [0.62, 1.6, -0.6], effect: 'feed', icon: '🌻' },
      water: { stand: [-0.62, 1.6, -0.6], effect: 'water', icon: '💧' },
      gym: { stand: [2.5, 1.25, 0.8], effect: 'play', icon: '🔔' },
      bath: { stand: [0.3, 0.1, 1.5], effect: 'clean', icon: '💦' },
    },
    camera: { pos: [7.9, 6.6, 9.6], target: [0, 0.9, -0.2] },
  },
  fish: {
    mode: 'swim', scale: 0.8,
    bed: [-1.05, 1.5, -1.4], food: [0.35, 2.02, -1.15], water: [0, 1.6, -1.2], toy: [0.85, 1.45, -1.15],
    wash: [0, 1.65, -1.15], front: [0.3, 1.7, -0.86], center: [0, 1.62, -1.2], spots: [],
    bounds: { min: [-1.2, 1.42, -1.5], max: [1.2, 2.0, -0.88] },
    toySpots: {},
    targets: {},
    camera: { pos: [4.2, 3.6, 6.6], target: [0, 1.35, -1.2] },
  },
};
