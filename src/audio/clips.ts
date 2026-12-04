// Voces grabadas de los animales (efectos generados con ElevenLabs y aportados por el usuario).
// Cada archivo tiene varias vocalizaciones separadas por silencios: aquí se apuntan los tramos
// para que cada vez suene una distinta (o siempre la misma, en las razas pequeñas).
// Medidos con `ffmpeg -af silencedetect=noise=-35dB:d=0.12`.

import dogPuppy from '../assets/sounds/dog-puppy.mp3';
import dogAdult from '../assets/sounds/dog-adult.mp3';
import catKitten from '../assets/sounds/cat-kitten.mp3';
import catAdult from '../assets/sounds/cat-adult.mp3';
import birdBaby from '../assets/sounds/bird-baby.mp3';
import birdMacaw from '../assets/sounds/bird-macaw.mp3';
import birdSong from '../assets/sounds/bird-songbird.mp3';

export type ClipId = 'dogPuppy' | 'dogAdult' | 'catKitten' | 'catAdult' | 'birdBaby' | 'birdMacaw' | 'birdSong';

/** Tramos [inicio, fin] en segundos. `window` = trozo continuo del que se toma un fragmento al azar. */
export const CLIPS: Record<ClipId, { url: string; parts: [number, number][]; window?: number; gain?: number }> = {
  dogPuppy: { url: dogPuppy, parts: [[0, 0.3], [1.15, 1.4], [2.38, 2.66]] },
  dogAdult: { url: dogAdult, parts: [[0.2, 0.45], [0.69, 0.94], [1.47, 2.08], [2.65, 2.88], [3.43, 3.97]] },
  catKitten: { url: catKitten, parts: [[0.2, 1.07], [1.7, 2.4], [3.22, 3.83]] },
  catAdult: { url: catAdult, parts: [[0.25, 1.14], [2.48, 3.22]] },
  birdBaby: { url: birdBaby, parts: [[0.28, 4.5]], window: 1.3 },
  birdMacaw: { url: birdMacaw, parts: [[0, 0.56], [2.8, 3.56], [4.88, 5.84], [7.56, 8.33], [9.64, 10.03]], gain: 0.85 },
  birdSong: { url: birdSong, parts: [[2.6, 5.2], [8.5, 10.77]], window: 1.6 },
};
