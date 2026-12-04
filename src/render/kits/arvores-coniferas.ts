import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { bole, parts, roots, skirt, type Col, type Lod } from './arvore';

// Coníferas em estilo de miniatura (ferramentas e contrato em arvore.ts): andares de ramos em estrela, com as pontas
// caídas e o tronco à vista embaixo. Um `case` por espécie; espécie sem `case` devolve null e fica com o desenho de antes.

export function conifera(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'conifer': {
      // Abeto de taiga: cinco andares que encolhem para a ponta, cada um girado em relação ao de baixo.
      const tiers: [number, number, number][] = [[0.085, 0.118, 0.1], [0.155, 0.1, 0.1], [0.225, 0.08, 0.095], [0.295, 0.06, 0.09], [0.36, 0.04, 0.1]];
      return parts(
        lod < 2 && bole([[0, 0, 0], [0.002, 0.2, 0], [0, 0.42, 0]], 0.02, 0.005, trunk, lod, { flare: 0.9 }),
        roots(3, 0.02, 0.045, trunk, lod, 2),
        // De longe ficam três andares (um sim, um não), mais altos para cobrir o vão; o da ponta guarda a altura da árvore.
        tiers.filter((_, i) => lod < 2 || i % 2 === 0).map(([y, r, h], i) => skirt(r, lod === 2 && i < 2 ? h * 1.7 : h, y, lod, { turn: i * 0.9, light: [0.7 + i * 0.04, 1.0 + i * 0.03] })),
      );
    }
    default:
      return null;
  }
}
