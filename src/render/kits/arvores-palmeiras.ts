import * as THREE from 'three/webgpu';
import type { Part } from '../lib';
import type { TreeGeo } from '../../themes/types';
import { bole, frond, parts, rnd, type Col, type Lod, type V3 } from './arvore';

// Palmeiras e formas especiais (bambu, cacto, árvores de poste) em estilo de miniatura (ferramentas e contrato em
// arvore.ts). Um `case` por espécie; espécie sem `case` devolve null e fica com o desenho de antes.

export function palmeira(geo: TreeGeo, trunk: Col, lod: Lod): Part[] | null {
  switch (geo) {
    case 'palm': {
      // Tamareira: estipe que pende e se endireita, com os anéis das folhas velhas, miolo cheio e as frondes em dois
      // andares (as de cima sobem, as de baixo caem), mais um cacho de tâmaras.
      const top: V3 = [0.04, 0.33, 0.006];
      const out: Part[] = parts(bole([[0, 0, 0], [0.012, 0.11, 0.002], [0.034, 0.23, 0.005], top], 0.021, 0.015, trunk, lod, { flare: 0.5, bark: 0.22 }));
      if (lod === 0) for (let i = 1; i < 6; i++) out.push({ geo: new THREE.CylinderGeometry(0.019, 0.0205, 0.008, 7, 1, true).translate(0.007 * i, 0.05 * i + 0.02, 0.001 * i), color: trunk, grad: [0.62, 0.7, 0, 1] });
      out.push({ geo: new THREE.OctahedronGeometry(0.04, lod === 0 ? 1 : 0).scale(1.1, 0.7, 1.1).translate(top[0], top[1] + 0.004, top[2]), color: '#fff', tint: 1, grad: [0.72, 1.05, 0.3, 0.37], round: lod === 0 });
      const n = lod === 2 ? 5 : 11;
      for (let i = 0; i < n; i++) {
        const upper = i % 2 === 0, a = (i / n) * Math.PI * 2 + 0.3;
        out.push(frond([top[0], top[1] + 0.012, top[2]], a, (upper ? 0.19 : 0.21) * (0.92 + rnd(i, 4) * 0.16), lod === 2 ? 0.04 : 0.03, lod, { rise: upper ? 0.42 : 0.12, droop: upper ? 0.5 : 0.62 }));
      }
      if (lod === 0) out.push({ geo: new THREE.OctahedronGeometry(0.014, 0).scale(1, 1.5, 1).translate(top[0] + 0.022, top[1] - 0.03, top[2] + 0.012), color: '#b0672c' });
      return out;
    }
    default:
      return null;
  }
}
