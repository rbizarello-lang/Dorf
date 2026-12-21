import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import type { SPart } from './escultura';

// O Norte (Inverno Nórdico, docs/propostas/arquitetura/): o Centro da vila em quatro eras. Kits esculpidos.

type Col = THREE.ColorRepresentation;

export interface TunColors {
  /** Vermelho de Falun, ocre e branco das tábuas pintadas, moldura branca, telhado alcatroado, tronco, turfa, pedra, janela, porta. */
  red: Col; ochre: Col; white: Col; trim: Col; tar: Col; log: Col; turf: Col; stone: Col; win: Col; door: Col;
}

/**
 * As quatro eras do Centro da vila do Norte (`center: 'tun'`). `flags` = [x, y, z, altura] dos mastros, que levam a cor da casa.
 */
export function tunCenterParts(P: Prims, era: number, c: TunColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  void era;
  return { parts: [{ geo: P.box(0.2, 0.1, 0.2), color: c.red }], flags: [] };
}
