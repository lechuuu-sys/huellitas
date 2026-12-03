import type { Species } from '../../sim/types';
import type { PetModelProps } from '../common';
import { Bird } from './Bird';
import { Fish } from './Fish';
import { Quadruped } from './Quadruped';

/**
 * Punto único de selección de modelo. Para usar modelos profesionales, cargar aquí el GLB
 * indicado en `Breed.model` (useGLTF) y mapear `anim.current.action` a sus clips.
 */
export function PetModel({ species, ...props }: PetModelProps & { species: Species }) {
  switch (species) {
    case 'dog': return <Quadruped {...props} />;
    case 'cat': return <Quadruped {...props} cat />;
    case 'parrot': return <Bird {...props} />;
    case 'fish': return <Fish {...props} />;
  }
}
