import * as THREE from 'three/webgpu';
import type { Theme } from '../themes/types';

/** A via de terra e a de areia fazem barro e levantam pó; pedra, tijolo, laje e trilho não. */
export const looseRoad = (theme: Pick<Theme, 'road'>) => theme.road === 'dirt' || theme.road === 'sand';

const out = new THREE.Color(), powder = new THREE.Color();
/** Cor do que a roda levanta: a da via e, com neve no chão (`snow`, 0 a 1), a da neve solta (`Theme.smoke`, branca no Inverno). Reaproveitada a cada chamada. */
export function dustColor(theme: Pick<Theme, 'roadLook' | 'roadBed' | 'smoke'>, snow: number): THREE.Color {
  return out.set(theme.roadLook?.bed ?? theme.roadBed).lerp(powder.set(theme.smoke), snow);
}
