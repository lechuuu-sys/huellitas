import type { ActionKind, CareNeed, Settings, Species, Stage } from './types';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

// ───────────── Tabla central de deterioro (puntos por hora, de día y despierta) ─────────────
// Ritmo relajado: UNA visita al día basta para mantener a la mascota bien y subir sus niveles.
// En el pez: `water` = calidad del agua, `hygiene` = limpieza del acuario.
export const DECAY_PER_HOUR: Record<Species, Record<CareNeed, number>> = {
  dog: { food: 2.2, water: 2.4, rest: 2.0, fun: 2.2, hygiene: 0.9 },
  cat: { food: 2.0, water: 2.1, rest: 1.8, fun: 1.9, hygiene: 0.7 },
  parrot: { food: 2.2, water: 2.3, rest: 2.0, fun: 2.2, hygiene: 0.9 },
  fish: { food: 1.7, water: 1.5, rest: 1.5, fun: 1.4, hygiene: 1.1 },
};

/** Multiplicadores por etapa: las crías descansan más y comen algo más a menudo. */
export const STAGE_MULT: Record<Stage, Partial<Record<CareNeed, number>>> = {
  baby: { rest: 1.3, food: 1.1 },
  child: { fun: 1.15 },
  adult: { food: 0.9, rest: 0.9 },
};

export const INTENSITY_MULT: Record<Settings['intensity'], number> = { soft: 0.6, normal: 1, high: 1.3 };

export const SIM = {
  /** Paso máximo de integración. */
  stepMs: 10 * 60_000,
  /** De noche las necesidades bajan mucho más despacio y el descanso se recupera solo. */
  nightDecayMult: 0.15,
  nightRestPerHour: 10,
  /** Siesta diurna (el jugador la manda a dormir). */
  napDecayMult: 0.4,
  napRestPerHour: 18,
  /** Salud: solo se deteriora si las necesidades críticas llevan bajas este tiempo seguido. */
  lowThreshold: 25,
  criticalThreshold: 10,
  healthDelayMs: 36 * HOUR,
  healthDecayPerHour: 2,
  healthRecoverPerHour: 1.5,
  healthRecoverAvg: 55,
  /** La salud nunca baja de aquí: una mascota no fallece por descuido ni por ausencia. */
  healthFloor: 15,
  // ── Límites de seguridad por ausencia ──
  /** Un salto mayor que esto entre guardados se considera ausencia (app cerrada). */
  absenceMs: 8 * HOUR,
  /** Durante una ausencia ninguna necesidad baja de este valor… */
  absenceNeedFloor: 20,
  /** …ni la salud pierde más de estos puntos ni baja de este mínimo. */
  absenceHealthMaxLoss: 20,
  absenceHealthFloor: 40,
  /** Tiempo máximo que se simula de una ausencia. */
  absenceMaxSimMs: 72 * HOUR,
  /** Una mascota no crece más de esto mientras nadie la ve. */
  absenceMaxGrowthMs: 48 * HOUR,
  /** Tras ausencias de más de un día: período sin deterioro para ponerse al día con calma. */
  graceAfterMs: 24 * HOUR,
  graceMs: 2 * HOUR,
};

// ───────────── Ritmo con la app abierta ─────────────
// Sesiones de unos 15 minutos: con la app abierta las necesidades bajan deprisa para poder
// rellenarlas un par de veces por sesión. Con la app cerrada se usa el ritmo lento de arriba,
// así que una visita al día sigue bastando.
export const ACTIVE = {
  /** Un salto entre guardados menor que esto significa que la app ha seguido abierta. */
  gapMs: 90_000,
  /** Puntos por hora (perro de referencia; otras especies en proporción a su tabla). */
  perHour: { food: 600, water: 650, fun: 550, rest: 200, hygiene: 180 } as Record<CareNeed, number>,
  /** Dormida en plena sesión recupera el descanso en unos 15 minutos. */
  napRestPerHour: 400,
  /** Caca y pis también llegan durante la sesión (el perro, cada pocos minutos). */
  wasteMult: 25,
};

// ───────────── Caca y pis ─────────────
export const WASTE = {
  /** Horas despierta, de media, entre una y otra. */
  poopEveryH: 9,
  peeEveryH: 6,
  /** Los perros necesitan salir más a menudo: sus medidores avanzan más deprisa. */
  speciesMult: { dog: 1.7, cat: 1, parrot: 1, fish: 1 } as Record<Species, number>,
  /** Dormida, el medidor avanza mucho más despacio. */
  asleepMult: 0.2,
  /** Comer y beber adelantan el momento. */
  afterFeed: 0.4,
  afterWater: 0.45,
  /** Variación aleatoria tras cada vez (fracción del intervalo). */
  jitter: 0.5,
  /** Nunca se acumulan más de estas en la estancia (ni más de `maxAbsence` durante una ausencia). */
  max: 4,
  maxAbsence: 2,
  /** Cada una sin recoger resta higiene por hora; recogerla la recupera. */
  hygienePerHour: 0.5,
  hygieneOnClean: 6,
};

// ───────────── Crecimiento ─────────────
export const STAGE_END_DAY = { baby: 7, child: 14 } as const;
export const DEFAULT_CYCLE_DAYS = 28;

// ───────────── Efecto de las acciones ─────────────
export const ACTION_EFFECT = {
  feed: { food: 45 },
  water: { water: 50 },
  play: { fun: 40, rest: -5, food: -2, hygiene: -2 },
  clean: { hygiene: 50 },
  pet: { fun: 3 },
  walk: { fun: 35, rest: -10, hygiene: -6, water: -6 },
} as const;
/** Por encima de este valor, dar más comida no aporta nada (la sobrealimentación no premia). */
export const FULL_THRESHOLD = 92;
export const TOO_TIRED_TO_PLAY = 12;

// ───────────── Tabla central de economía ─────────────
export const ECONOMY = {
  startingCredits: 200,
  reward: { feed: 5, water: 5, play: 6, clean: 6, sleep: 4, pet: 2, tidy: 3, walk: 8 } as Record<ActionKind, number>,
  /** Nº de veces al día que cada acción da recompensa: no se premia repetir sin fin. */
  rewardLimit: { feed: 2, water: 2, play: 3, clean: 1, sleep: 1, pet: 1, tidy: 3, walk: 1 } as Record<ActionKind, number>,
  dailyCap: 50,
  /** Cada logro conseguido regala estas Huellitas (fuera del tope diario). */
  achievementReward: 20,
  prices: {
    basicFood: 0,
    water: 0,
    basicVet: 0,
    treat: 10,
    flavorFood: 15,
    basicToy: 25,
    customCollar: 40,
    decoBowl: 50,
    specialBed: 80,
    roomDeco: 100,
    aquariumUpgrade: 150,
    birdRestUpgrade: 200,
  },
};

export const DEFAULT_SETTINGS: Settings = {
  lifeMode: 'infinite',
  cycleDays: DEFAULT_CYCLE_DAYS,
  vacation: false,
  nightStart: 21,
  nightEnd: 8,
  intensity: 'normal',
  quality: 'auto',
  sfx: true,
  music: true,
  reducedMotion: false,
  farewell: 'religious',
  textScale: 1,
};

export const DEFAULT_ROOM: Record<Species, { wall: string; floor: string; rug: string }> = {
  dog: { wall: '#F3E3C3', floor: '#D9B48A', rug: '#9CAF88' },
  cat: { wall: '#EADDF0', floor: '#D6B899', rug: '#D98E6A' },
  parrot: { wall: '#DCEBD3', floor: '#CDAE86', rug: '#F2C76B' },
  fish: { wall: '#D5E8F3', floor: '#C9A983', rug: '#9CAF88' },
};
