import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import type { Col, Lod } from './arvore';

// Árvores de flor, de cor de outono e de galharia à vista em estilo de miniatura (ferramentas e contrato em arvore.ts):
// a flor e o fruto são tufos pequenos de cor própria sobre os galhos. Um `case` por espécie; espécie sem `case` devolve
// null e fica com o desenho de antes.

export function florida(geo: TreeGeo, _trunk: Col, _lod: Lod): Part[] | null {
  switch (geo) {
    default:
      return null;
  }
}
