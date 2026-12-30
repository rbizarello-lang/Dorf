import * as THREE from 'three/webgpu';
import { T } from '../core/tiles';
import type { Theme } from '../themes/types';

/** A via de terra e a de areia fazem barro e levantam pó; pedra, tijolo, laje e trilho não. */
export const looseRoad = (theme: Pick<Theme, 'road'>) => theme.road === 'dirt' || theme.road === 'sand';

const out = new THREE.Color(), powder = new THREE.Color();
/** Cor do que a roda levanta: a da via e, com neve no chão (`snow`, 0 a 1), a da neve solta (`Theme.smoke`, branca no Inverno). Reaproveitada a cada chamada. */
export function dustColor(theme: Pick<Theme, 'roadLook' | 'roadBed' | 'smoke'>, snow: number): THREE.Color {
  return out.set(theme.roadLook?.bed ?? theme.roadBed).lerp(powder.set(theme.smoke), snow);
}

/** A neve solta: branca com o azul do céu dentro, nunca o cinza da fumaça. */
const SNOW = '#eef3f8';
/** Quanto a cor do próprio chão entra no pó, por terreno; no resto dele vem a terra do tema. Sob a relva e a mata o que sobe é a terra, não o verde. */
const OWN: Partial<Record<T, number>> = { [T.Village]: 0.3, [T.Rail]: 0.35 };
/**
 * Cor do pó que sai de um terreno (`null` = fora do mapa); na água, nada (`null`). Com neve no chão (`snow`, 0 a 1), sobe neve solta.
 * Cor nova a cada chamada: a partícula a guarda.
 */
export function dustAt(theme: Pick<Theme, 'dust' | 'ground' | 'roadLook' | 'roadBed'>, terrain: T | null, snow: number): THREE.Color | null {
  if (terrain === T.Water) return null;
  const own = terrain === null ? 0 : (OWN[terrain] ?? 0);
  const c = new THREE.Color(theme.dust);
  if (own) c.lerp(powder.set(terrain === T.Rail ? (theme.roadLook?.bed ?? theme.roadBed) : theme.ground[terrain!]), own);
  return c.lerp(powder.set(SNOW), snow);
}
