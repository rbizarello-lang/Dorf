import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { bole, bough, crown, parts, roots, type Col, type Lod, type V3 } from './arvore';

// Folhosas em estilo de miniatura (ferramentas e contrato em arvore.ts): copa em tufos sobre galhos à vista.
// Um `case` por espécie; espécie sem `case` devolve null e fica com o desenho de antes.

export function folhosa(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'oak': {
      // Carvalho: tronco curto e grosso que abre cedo em três braços; a copa é mais larga que alta, em três massas
      // desiguais com o vão entre elas, e uma menor no alto.
      const fork: V3 = [0.004, 0.11, 0];
      const arms: [V3, number, number][] = [[[-0.095, 0.2, 0.03], 0.082, 1], [[0.09, 0.215, -0.035], 0.088, 2], [[0.005, 0.2, 0.1], 0.07, 3]];
      return parts(
        bole([[0, 0, 0], [0.008, 0.05, 0.002], fork], 0.03, 0.023, trunk, lod),
        roots(3, 0.03, 0.07, trunk, lod, 5),
        arms.map(([at, r, k]) => [bough(fork, [at[0] * 0.8, at[1] - 0.03, at[2] * 0.8], 0.017, 0.009, trunk, lod), crown(r, at, 300 + k, lod, { s: [1.15, 0.8, 1.1], sprigs: 3, sprig: 0.5 })]).flat(),
        crown(0.07, [0.0, 0.285, 0.01], 310, lod, { s: [1.15, 0.8, 1.15], light: [0.9, 1.14], sprigs: 2, sprig: 0.5 }),
      );
    }
    default:
      return null;
  }
}
