import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import type { MigrantKit } from '../../themes/types';

// Aves de arribação (`Theme.migration`): o bando grande que atravessa o céu em V, de um lado do tabuleiro ao outro. Convenções
// dos pássaros do lib: a frente fica em +x, as asas abrem em z (o `Life` bate as asas escalando z) e a origem é o meio do corpo.
// As cores vêm do tema, já na geometria: o lote é um só e a instância não tinge.

type V3 = [number, number, number];

/** Painel fino de asa (quadrilátero com as duas faces): a, b no ombro, c, d na ponta. */
function panel(a: V3, b: V3, c: V3, d: V3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c]), 3));
  return g;
}

const mix = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

/**
 * As duas asas, espelhadas em z, em 2 × 2 painéis: do ombro até `mid` da meia envergadura e dali à ponta; e, no sentido da
 * corda, da borda de ataque até `split` e dali à borda de fuga. `cols` = [[dentro na frente, dentro atrás], [ponta na frente,
 * ponta atrás]]: as rêmiges pretas da cegonha e do flamingo ficam atrás e na ponta. A asa afina, sobe um pouco (diedro) e
 * a ponta vai para trás.
 */
function wings(span: number, chord: number, cols: [[string, string], [string, string]], mid = 0.5, split = 0.5): KPart[] {
  const parts: KPart[] = [];
  const lift = span * 0.07, sweep = chord * 0.35;
  for (const s of [1, -1]) {
    // Bordas de ataque (L) e de fuga (T) no ombro, no meio e na ponta.
    const L: V3[] = [[chord * 0.45, 0.002, s * 0.008], [chord * 0.4 - sweep * 0.3, 0.003 + lift * mid, s * span * mid], [-sweep, 0.004 + lift, s * span]];
    const T: V3[] = [[-chord * 0.55, 0.002, s * 0.008], [-chord * 0.55 - sweep * 0.2, 0.003 + lift * mid, s * span * mid], [-sweep - chord * 0.3, 0.004 + lift, s * span * 0.94]];
    for (let i = 0; i < 2; i++) {
      const M0 = mix(L[i], T[i], split), M1 = mix(L[i + 1], T[i + 1], split);
      const quads: [V3, V3, V3, V3, string][] = [[L[i], M0, M1, L[i + 1], cols[i][0]], [M0, T[i], T[i + 1], M1, cols[i][1]]];
      for (const [a, b, c, d, color] of quads) parts.push({ geo: panel(a, b, c, d), color });
    }
  }
  return parts;
}

/**
 * Ave de arribação vista de baixo e de lado: corpo, pescoço esticado para a frente, cabeça, bico e, nas pernaltas, as pernas
 * para trás. `colors` = [corpo, pescoço e cabeça (no ganso) ou rêmiges (nas pernaltas), bico e pernas (ou a mancha do ganso)].
 */
export function migrantGeometry(P: Prims, kit_: MigrantKit, [c0, c1, c2]: [string, string, string]): THREE.BufferGeometry {
  switch (kit_) {
    case 'ganso': {
      // Ganso-do-canadá: corpo pardo, pescoço e cabeça pretos com a mancha branca do queixo, cauda curta escura.
      return P.kit([
        { geo: P.oct(0.02).scale(2.1, 0.75, 0.85), color: c0, grad: [0.75, 1.1, -0.015, 0.015] },
        { geo: P.strut([0.034, 0.003, 0], [0.066, 0.007, 0], 0.0072), color: c1 },
        { geo: P.oct(0.0085).scale(1.5, 0.9, 0.85).translate(0.072, 0.008, 0), color: c1 },
        { geo: P.box(0.008, 0.004, 0.011, 0.071, 0.003, 0), color: c2 },
        { geo: P.cone(0.0035, 0.012, 4, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.084, 0.008, 0), color: '#1a1816' },
        { geo: P.oct(0.01).scale(1.4, 0.5, 1).translate(-0.042, 0.001, 0), color: '#2a2622' },
        ...wings(0.085, 0.042, [[c0, c0], ['#3e352c', '#3e352c']], 0.55, 0.5),
      ]);
    }
    case 'cegonha': {
      // Cegonha-branca: corpo e pescoço brancos, rêmiges pretas na metade de trás da asa, bico e pernas vermelhos, pernas para trás.
      return P.kit([
        { geo: P.oct(0.019).scale(2.0, 0.78, 0.85), color: c0, grad: [0.82, 1.06, -0.015, 0.015] },
        { geo: P.strut([0.032, 0.002, 0], [0.072, 0.004, 0], 0.0062), color: c0 },
        { geo: P.oct(0.0075).scale(1.4, 0.9, 0.85).translate(0.077, 0.004, 0), color: c0 },
        { geo: P.cone(0.0032, 0.026, 4, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.096, 0.003, 0), color: c2 },
        { geo: P.strut([-0.03, -0.004, 0.004], [-0.088, -0.006, 0.003], 0.0028), color: c2 },
        { geo: P.strut([-0.03, -0.004, -0.004], [-0.088, -0.006, -0.003], 0.0028), color: c2 },
        ...wings(0.09, 0.05, [[c0, c1], [c1, c1]], 0.6, 0.45),
      ]);
    }
    case 'flamingo': {
      // Flamingo: corpo rosa, pescoço longo e fino esticado, bico curvo de ponta preta, rêmiges pretas, pernas compridas para trás.
      return P.kit([
        { geo: P.oct(0.018).scale(1.9, 0.78, 0.82), color: c0, grad: [0.85, 1.08, -0.014, 0.014] },
        { geo: P.strut([0.03, 0.002, 0], [0.09, 0.003, 0], 0.0048), color: c0 },
        { geo: P.oct(0.0065).scale(1.4, 0.9, 0.85).translate(0.094, 0.003, 0), color: c0 },
        { geo: P.cone(0.0034, 0.014, 4, 0, 0, 0).rotateZ(-Math.PI / 2 - 0.35).translate(0.104, 0.0, 0), color: '#f1e6dc' },
        { geo: P.oct(0.0028).translate(0.111, -0.004, 0), color: '#1a1816' },
        { geo: P.strut([-0.028, -0.003, 0.004], [-0.104, -0.005, 0.003], 0.0026), color: c2 },
        { geo: P.strut([-0.028, -0.003, -0.004], [-0.104, -0.005, -0.003], 0.0026), color: c2 },
        ...wings(0.08, 0.044, [[c2, c1], [c1, c1]], 0.6, 0.5),
      ]);
    }
  }
}
