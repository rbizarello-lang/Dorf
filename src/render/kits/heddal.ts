import type * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';

// A maravilha do Inverno Nórdico: a stavkirke de Heddal (c. 1250), esculpida.

type Col = THREE.ColorRepresentation;

/** Partes da stavkirke de Heddal. `c0` = madeira das paredes, `c1` = telhado de ripas, `c2` = detalhe (ouro, cruz, dragões). */
export function heddalParts(P: Prims, [c0, c1, c2]: [Col, Col, Col], win: Col): KPart[] {
  void c2; void win;
  return [{ geo: P.box(0.4, 0.3, 0.3), color: c0 }, { geo: P.pyramid(0.45, 0.2, 0.35, 0.3), color: c1 }];
}
