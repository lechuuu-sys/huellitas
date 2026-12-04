// Catálogo de especies, variedades y apariencias. Añadir una raza = añadir una entrada aquí.
// Los "looks" son parámetros que consumen los modelos procedurales (src/three/pets) y que
// en el futuro pueden sustituirse por la ruta de un modelo GLB (campo `model`).

import type { Personality, Species } from './types';

export interface QuadLook {
  kind: 'quad';
  base: string;        // pelaje principal
  second: string;      // hocico, pecho, patas
  ears?: string;       // color de orejas (por defecto, base oscurecida)
  mask?: string;       // manto / máscara oscura (pastor, husky, beagle)
  points?: string;     // extremidades oscuras (siamés, ragdoll)
  eye?: string;
  ear: 'floppy' | 'long' | 'pointy' | 'big' | 'round' | 'mixed' | 'tuft' | 'bat';
  tail: 'long' | 'curl' | 'fluffy' | 'thin' | 'pom' | 'cat' | 'catfluffy' | 'stub';
  /** Cuerpo más ancho (bulldog) o más largo (salchicha). */
  wide?: number;
  long?: number;
  /** Mofletes caídos (bulldog). */
  jowls?: boolean;
  size: number;
  snout: number;       // longitud relativa del hocico
  legs: number;        // longitud relativa de las patas
  fluff?: boolean;     // pompones / melena
  stripes?: string;    // atigrado
}
export interface BirdLook {
  kind: 'bird';
  base: string; wing: string; belly: string; beak: string;
  face?: string; cheek?: string; crest?: string;
  tail: number; size: number;
}
export interface FishLook {
  kind: 'fish';
  base: string; fin: string; belly: string;
  tall: number; long: number; tailSize: number; veil?: boolean; stripes?: string; size: number;
  /** Franjas verticales con borde oscuro (pez payaso). */
  bands?: string;
}
export type Look = QuadLook | BirdLook | FishLook;

export interface Breed {
  id: string;
  name: string;
  /** Rasgo de comportamiento propio de la variedad (texto + modificadores del cerebro). */
  trait: string;
  energy: number;     // 0.7 tranquilo … 1.4 muy activo
  /** Cuánto se hace oír (1 = normal). */
  vocal?: number;
  /** Voz: las razas pequeñas ladran siempre igual; el bulldog, más grave y ronco. */
  voice?: 'small' | 'gruff';
  colors: { name: string; look: Look }[];
  /** Ruta a un modelo GLB profesional. Si existe, sustituye al modelo procedural. */
  model?: string;
}

type Q = Omit<QuadLook, 'kind' | 'base' | 'second'>;
const q = (shape: Q, variants: [string, string, string, Partial<QuadLook>?][]) =>
  variants.map(([name, base, second, extra]) => ({ name, look: { kind: 'quad', base, second, ...shape, ...extra } as QuadLook }));
const b = (shape: { tail: number; size: number }, variants: [string, Omit<BirdLook, 'kind' | 'tail' | 'size'>][]) =>
  variants.map(([name, c]) => ({ name, look: { kind: 'bird', ...shape, ...c } as BirdLook }));
const f = (shape: Omit<FishLook, 'kind' | 'base' | 'fin' | 'belly'>, variants: [string, string, string, string, Partial<FishLook>?][]) =>
  variants.map(([name, base, fin, belly, extra]) => ({ name, look: { kind: 'fish', base, fin, belly, ...shape, ...extra } as FishLook }));

const W = '#FBF7EF';

export const BREEDS: Record<Species, Breed[]> = {
  dog: [
    { id: 'golden', name: 'Golden Retriever', trait: 'Le encanta traer la pelota', energy: 1.1,
      colors: q({ ear: 'floppy', tail: 'fluffy', size: 1.05, snout: 1, legs: 1 }, [['Dorado', '#E2AC5F', '#F4DDAE'], ['Crema', '#EDD6A6', '#FBF0D6'], ['Rojizo', '#C98444', '#E9C08C']]) },
    { id: 'labrador', name: 'Labrador', trait: 'Siempre tiene ganas de comer y jugar', energy: 1.15,
      colors: q({ ear: 'floppy', tail: 'long', size: 1.05, snout: 1, legs: 1 }, [['Amarillo', '#EBCB8E', '#F8E8C4'], ['Chocolate', '#7A4F33', '#946646'], ['Negro', '#3F3A38', '#57504C']]) },
    { id: 'beagle', name: 'Beagle', trait: 'Lo olfatea absolutamente todo', energy: 1.1, vocal: 1.3,
      colors: q({ ear: 'long', tail: 'long', size: 0.88, snout: 0.95, legs: 0.8 }, [['Tricolor', '#C2823F', W, { mask: '#4B372A', ears: '#8A5A30' }], ['Limón', '#E5C078', W, { ears: '#D0A255' }]]) },
    { id: 'pastor', name: 'Pastor alemán', trait: 'Atento y muy obediente', energy: 1.05,
      colors: q({ ear: 'pointy', tail: 'fluffy', size: 1.12, snout: 1.15, legs: 1.05 }, [['Fuego y negro', '#C48B4B', '#DDB07A', { mask: '#3B302A', ears: '#3B302A' }], ['Sable', '#A98B63', '#CDB48E', { mask: '#5A4A3A', ears: '#5A4A3A' }]]) },
    { id: 'husky', name: 'Husky siberiano', trait: 'Aúlla bajito y adora correr', energy: 1.25, vocal: 1.6,
      colors: q({ ear: 'pointy', tail: 'curl', size: 1.05, snout: 1.05, legs: 1, eye: '#6EC1E8' }, [['Gris y blanco', W, W, { mask: '#7F8A97', ears: '#7F8A97' }], ['Negro y blanco', W, W, { mask: '#45454B', ears: '#45454B' }], ['Cobre', W, W, { mask: '#B9774A', ears: '#B9774A', eye: '#8A5A33' }]]) },
    { id: 'caniche', name: 'Caniche', trait: 'Aprende trucos enseguida', energy: 1.0,
      colors: q({ ear: 'floppy', tail: 'pom', size: 0.85, snout: 0.9, legs: 1, fluff: true }, [['Blanco', '#F7F3EC', '#FFFFFF'], ['Albaricoque', '#E8B98A', '#F3D2AE'], ['Negro', '#45403E', '#5A5350']]) },
    { id: 'chihuahua', name: 'Chihuahua', trait: 'Pequeño y con muchísima energía: corre, juega y ladra', energy: 1.4, vocal: 2.2, voice: 'small',
      colors: q({ ear: 'big', tail: 'thin', size: 0.66, snout: 0.7, legs: 0.85 }, [['Canela', '#D9A66B', '#F3DFC0'], ['Crema', '#F0DDB8', '#FBF2DC'], ['Chocolate', '#7C5236', '#D9B48A']]) },
    { id: 'bulldog', name: 'Bulldog francés', trait: 'Juguetón, mimoso y algo cabezota; ronca al dormir', energy: 0.95, vocal: 0.8, voice: 'gruff',
      colors: q({ ear: 'bat', tail: 'stub', size: 0.9, snout: 0.2, legs: 0.6, wide: 1.16, jowls: true }, [['Atigrado', '#5A4636', '#F3E8DA', { stripes: '#3A2C22', ears: '#4A3A2E' }], ['Leonado', '#D6A46C', '#F4E6D0', { ears: '#B9844F' }], ['Crema', '#EFDDBE', '#FBF3E4', { ears: '#E2C9A2' }], ['Blanco y negro', '#F7F3EC', '#FFFFFF', { mask: '#2F2A28', ears: '#2F2A28' }]]) },
    { id: 'salchicha', name: 'Salchicha', trait: 'Cuerpo larguísimo, patas cortitas y nariz de detective', energy: 1.15, vocal: 1.7, voice: 'small',
      colors: q({ ear: 'long', tail: 'long', size: 0.84, snout: 1.25, legs: 0.42, long: 1.55 }, [['Rojo', '#B9653A', '#D08A5C'], ['Negro y fuego', '#3E3432', '#C47C45', { ears: '#2E2624' }], ['Chocolate', '#6B4530', '#B9805A']]) },
    { id: 'mestizo', name: 'Mestizo', trait: 'Único en el mundo, como cada mestizo', energy: 1.05,
      colors: q({ ear: 'mixed', tail: 'curl', size: 0.95, snout: 0.95, legs: 0.95 }, [['Canela y blanco', '#C99562', W, { ears: '#8E5F38' }], ['Negro y fuego', '#4A423E', '#C99562', { ears: '#3A3330' }], ['Manchitas', W, W, { mask: '#B9896A', ears: '#6E5140' }]]) },
  ],
  cat: [
    { id: 'europeo', name: 'Europeo común', trait: 'Curioso y buen explorador', energy: 1.05,
      colors: q({ ear: 'pointy', tail: 'cat', size: 0.82, snout: 0.5, legs: 0.85 }, [['Atigrado gris', '#A3A39F', W, { stripes: '#6F6F6B' }], ['Naranja', '#E69C55', '#FAE3C2', { stripes: '#C9772F' }], ['Negro y blanco', '#3E3B3A', W]]) },
    { id: 'persa', name: 'Persa', trait: 'Tranquilo; necesita cepillado frecuente', energy: 0.7, vocal: 0.5,
      colors: q({ ear: 'round', tail: 'catfluffy', size: 0.86, snout: 0.3, legs: 0.7, fluff: true, eye: '#E0A33A' }, [['Blanco', '#F8F5EF', '#FFFFFF'], ['Crema', '#EFD9B4', '#FAEED6'], ['Gris azulado', '#9AA3AD', '#C3CAD1']]) },
    { id: 'siames', name: 'Siamés', trait: 'Muy hablador: maúlla para todo', energy: 1.15, vocal: 2,
      colors: q({ ear: 'big', tail: 'cat', size: 0.8, snout: 0.5, legs: 0.95, eye: '#5DB7E8' }, [['Seal point', '#F1E4CC', '#F7EEDD', { points: '#5B4436', ears: '#5B4436' }], ['Blue point', '#EEEAE3', '#F7F4EE', { points: '#7E8791', ears: '#7E8791' }]]) },
    { id: 'mainecoon', name: 'Maine Coon', trait: 'Un gigante amable al que le gusta trepar', energy: 1.0,
      colors: q({ ear: 'tuft', tail: 'catfluffy', size: 1.0, snout: 0.55, legs: 0.95, fluff: true }, [['Marrón atigrado', '#9A7453', '#E9D6BA', { stripes: '#5F4630' }], ['Rojo', '#D98B4A', '#F6DDBA', { stripes: '#B66A2C' }], ['Humo', '#6F6F73', '#B9B9BD']]) },
    { id: 'british', name: 'British Shorthair', trait: 'Calmado y muy dormilón', energy: 0.75, vocal: 0.5,
      colors: q({ ear: 'round', tail: 'cat', size: 0.88, snout: 0.4, legs: 0.75, eye: '#E39A2D' }, [['Azul', '#8E9AA8', '#A9B3BF'], ['Lila', '#B9A9AE', '#D2C6CA'], ['Crema', '#EBD2AE', '#F6E6CD']]) },
    { id: 'ragdoll', name: 'Ragdoll', trait: 'Cariñoso: se relaja en cuanto lo acaricias', energy: 0.85,
      colors: q({ ear: 'pointy', tail: 'catfluffy', size: 0.92, snout: 0.5, legs: 0.85, fluff: true, eye: '#63B6E6' }, [['Seal', '#F4EBDB', '#FFFFFF', { points: '#7A5D4B', ears: '#7A5D4B' }], ['Azul', '#F2EFEA', '#FFFFFF', { points: '#99A2AC', ears: '#99A2AC' }]]) },
  ],
  parrot: [
    { id: 'guacamayo', name: 'Guacamayo', trait: 'Grande y ruidoso; necesita mucho espacio', energy: 1.15, vocal: 1.6,
      colors: b({ tail: 1.6, size: 1.15 }, [['Rojo', { base: '#D9483B', wing: '#3F7FC4', belly: '#E8604E', beak: '#F2E6CF', face: '#FBF4EA' }], ['Azul y amarillo', { base: '#3D8BD0', wing: '#2F6FB0', belly: '#F4C542', beak: '#3A3836', face: '#FBF4EA' }]]) },
    { id: 'amazonico', name: 'Loro amazónico', trait: 'Sociable; silba melodías', energy: 1.0,
      colors: b({ tail: 0.7, size: 1.0 }, [['Frente azul', { base: '#5DAE5B', wing: '#3F8F4A', belly: '#79C272', beak: '#4A4643', face: '#F2D34F', crest: undefined }], ['Frente amarilla', { base: '#58A856', wing: '#D9483B', belly: '#7CC474', beak: '#E9DEC8', face: '#F4D03F' }]]) },
    { id: 'periquito', name: 'Periquito', trait: 'Pequeño, alegre y muy parlanchín', energy: 1.2, vocal: 1.8,
      colors: b({ tail: 1.1, size: 0.7 }, [['Verde', { base: '#F0DA5A', wing: '#8DBB4E', belly: '#8FCB5B', beak: '#E9B95A', cheek: '#5D6FD0' }], ['Azul', { base: '#F7F7F2', wing: '#9BB6C9', belly: '#5FB3E0', beak: '#E9B95A', cheek: '#5D6FD0' }]]) },
    { id: 'ninfa', name: 'Ninfa', trait: 'Levanta la cresta cuando algo le interesa', energy: 0.95,
      colors: b({ tail: 1.3, size: 0.82 }, [['Gris', { base: '#9C9FA3', wing: '#8A8D91', belly: '#A9ACB0', beak: '#B9B4AA', face: '#F2DC6B', cheek: '#EE8A3C', crest: '#F2DC6B' }], ['Lutino', { base: '#FAF3D0', wing: '#F5EBB5', belly: '#FBF6DE', beak: '#EBD8B8', face: '#F7E27A', cheek: '#EE8A3C', crest: '#F7E27A' }]]) },
    { id: 'agapornis', name: 'Agapornis', trait: 'Muy cariñoso y juguetón', energy: 1.15,
      colors: b({ tail: 0.5, size: 0.68 }, [['Rosicollis', { base: '#7BC46A', wing: '#5DA853', belly: '#8ED07C', beak: '#F1DDB5', face: '#F08A6B' }], ['Fischer', { base: '#73BE62', wing: '#4F9E4B', belly: '#F2C94C', beak: '#E2503F', face: '#EE8B3A' }]]) },
    { id: 'cotorra', name: 'Cotorra', trait: 'Inteligente; le gustan los juguetes de pensar', energy: 1.05,
      colors: b({ tail: 1.2, size: 0.85 }, [['Argentina', { base: '#74B55A', wing: '#4F86B8', belly: '#C8CDBE', beak: '#E3C9A0', face: '#C8CDBE' }], ['De Kramer', { base: '#8CCB5E', wing: '#6FB24C', belly: '#A4D873', beak: '#E2503F' }]]) },
  ],
  fish: [
    { id: 'goldfish', name: 'Goldfish', trait: 'Glotón: pide comida aunque ya haya comido', energy: 0.9,
      colors: f({ tall: 1, long: 1, tailSize: 1.1, size: 1 }, [['Naranja', '#F28C38', '#F7B267', '#FAD7A1'], ['Rojo y blanco', '#F4F1EA', '#F0563D', '#FFFFFF', { stripes: '#F0563D' }], ['Calicó', '#F3C9A0', '#E8793A', '#FBEBD3', { stripes: '#4A4A52' }]]) },
    { id: 'betta', name: 'Betta', trait: 'Vive solo y luce sus aletas con orgullo', energy: 0.85,
      colors: f({ tall: 0.85, long: 1.1, tailSize: 1.7, veil: true, size: 0.9 }, [['Azul', '#3B6FD4', '#6C4FD0', '#5FA6E8'], ['Rojo', '#D4433B', '#A82D3A', '#EE7A5F'], ['Turquesa', '#2FB3A8', '#3B6FD4', '#7EDBC8']]) },
    { id: 'guppy', name: 'Guppy', trait: 'Pequeño y rapidísimo', energy: 1.3,
      colors: f({ tall: 0.75, long: 1.05, tailSize: 1.4, size: 0.65 }, [['Arcoíris', '#C9CED6', '#F0763D', '#E9EDF2'], ['Azul neón', '#9FB7C9', '#3C8FE0', '#DDE7EE'], ['Amarillo', '#E8DFA8', '#F2C53D', '#F7F1CF']]) },
    { id: 'payaso', name: 'Pez payaso', trait: 'Le encanta esconderse entre las anémonas', energy: 1.05,
      colors: f({ tall: 1.05, long: 0.95, tailSize: 1.0, size: 0.82 }, [['Naranja clásico', '#F2761E', '#F07A22', '#F59A4F', { bands: '#FFFFFF' }], ['Negro y blanco', '#2E2E33', '#2E2E33', '#46464C', { bands: '#FFFFFF' }]]) },
    { id: 'angel', name: 'Pez ángel', trait: 'Nada despacio, con mucha elegancia', energy: 0.8,
      colors: f({ tall: 1.6, long: 0.8, tailSize: 0.9, size: 1 }, [['Plateado', '#D9DEE3', '#BFC6CD', '#F1F3F5', { stripes: '#3F4349' }], ['Dorado', '#F0D58A', '#E3B95A', '#F8EBC0'], ['Mármol', '#E6E6E3', '#55555B', '#F5F5F2', { stripes: '#2F2F35' }]]) },
  ],
};

export const getBreed = (species: Species, id: string): Breed =>
  BREEDS[species].find((x) => x.id === id) ?? BREEDS[species][0];
export const getLook = (species: Species, breedId: string, colorIdx: number): Look => {
  const br = getBreed(species, breedId);
  return br.colors[Math.min(br.colors.length - 1, Math.max(0, colorIdx))].look;
};

export const PERSONALITIES: Personality[] = ['playful', 'curious', 'calm', 'loving', 'shy', 'adventurous'];

/** Modificadores suaves del comportamiento. Ninguna personalidad hace a la mascota más difícil de cuidar. */
export const PERSONALITY_MODS: Record<Personality, { idle: number; speed: number; approach: number; vocal: number }> = {
  playful: { idle: 0.7, speed: 1.15, approach: 1.2, vocal: 1.2 },
  curious: { idle: 0.8, speed: 1.0, approach: 1.0, vocal: 1.0 },
  calm: { idle: 1.5, speed: 0.85, approach: 0.9, vocal: 0.7 },
  loving: { idle: 1.0, speed: 1.0, approach: 1.8, vocal: 1.0 },
  shy: { idle: 1.2, speed: 0.95, approach: 0.5, vocal: 0.6 },
  adventurous: { idle: 0.6, speed: 1.1, approach: 0.9, vocal: 1.0 },
};

export const TAG_COLORS = ['#D98E6A', '#9CAF88', '#7FB8DA', '#F2C76B', '#E79AB0', '#B79AD9'];
