import type * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { loft, sculpt, type V3 } from './escultura';

// Kits da lavoura em curvas de nível (Theme.terraces.contour, o arrozal do Oriente): o trecho de sebe do chá e o varal de
// secagem do arroz. Seguem o contrato dos kits de lib.ts (cor por vértice, `tint` = a cor da instância tinge a parte) e saem
// esculpidos (normais suaves): no chabatake a fileira é uma almofada redonda e contínua, não uma fila de pés soltos.

/** Comprimento do trecho de sebe no espaço do kit: o `tileBuilder` o estica (escala em x) até cobrir o passo da fileira. */
export const TEA_ROW_LEN = 0.1;

/**
 * Trecho da sebe de chá (chabatake), deitado em x: a seção é um arco largo e cheio (o topo podado em almofada, os flancos que
 * descem quase retos até o chão) e as pontas afinam, para dois trechos seguidos se emendarem numa fileira só, também nas
 * curvas. O topo é mais claro (as folhas novas da colheita) e o pé mais escuro. Sem base (fica no chão). ~56 triângulos
 * de perto, ~20 na versão de longe.
 */
export function teaRowGeometry(P: Prims, far = false): THREE.BufferGeometry {
  const n = far ? 5 : 7, w = 0.026, h = 0.034, L = TEA_ROW_LEN / 2;
  const sec = (x: number, k: number): V3[] => {
    const out: V3[] = [];
    for (let i = 0; i < n; i++) {
      // Do flanco +z (no chão) pelo topo até o flanco -z: superelipse de expoente 2,6, o topo achatado da poda.
      const t = (i / (n - 1)) * Math.PI, c = Math.cos(t), s = Math.sin(t);
      out.push([x, h * k * Math.abs(s) ** (2 / 2.6), w * k * Math.sign(c) * Math.abs(c) ** (2 / 2.6)]);
    }
    return out;
  };
  const xs: [number, number][] = far ? [[-L, 0.62], [L, 0.62]] : [[-L, 0.6], [-L + 0.016, 1], [L - 0.016, 1], [L, 0.6]];
  const body = loft(xs.map(([x, k]) => sec(x, k)), [true, true]);
  const g = sculpt(P, [{ geo: body, color: '#fff', tint: 1, soft: 70, grad: [0.66, 1.14, 0, h] }]);
  // A normal perde o que aponta ao longo da fileira: o afinamento da ponta (escondido dentro do trecho seguinte) não escurece nem
  // clareia a emenda, e a sebe lê como um corpo só, sem gomos.
  const nor = g.getAttribute('normal');
  for (let i = 0; i < nor.count; i++) {
    const x = nor.getX(i) * 0.12, y = nor.getY(i), z = nor.getZ(i), l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}

/**
 * Varal de secagem do arroz (hazakake): três pares de pernas em tesoura, a vara de bambu por cima e os feixes de arroz
 * cortado pendurados nela, a cortina dourada de palha (gomos de feixe a feixe, a espiga mais escura embaixo). Corre em x,
 * com ~0,24 de comprimento e 0,08 de altura (da altura de uma casa térrea até o beiral). `wood` e `straw` vêm do tema;
 * a instância não tinge nada. ~520 triângulos; um ou dois por talhão colhido.
 */
export function hazakakeGeometry(P: Prims, wood: string, straw: string): THREE.BufferGeometry {
  const L = 0.12, top = 0.074;
  const parts: (KPart & { soft?: number })[] = [];
  // Pernas em tesoura nas pontas e no meio, um pouco abertas, e a vara.
  for (const x of [-L, 0, L]) {
    for (const s of [-1, 1]) parts.push({ geo: P.strut([x, 0, s * 0.014], [x, top + 0.006, -s * 0.004], 0.0028), color: wood });
  }
  parts.push({ geo: P.strut([-L - 0.008, top, 0], [L + 0.008, top, 0], 0.0032), color: wood });
  // A cortina: um gomo por feixe ao longo da vara; cada um é a palha dobrada sobre a vara, mais larga embaixo (a espiga).
  const n = 9, rings: V3[][] = [];
  for (let k = 0; k <= n * 2; k++) {
    const x = -L + 0.004 + ((2 * L - 0.008) * k) / (n * 2);
    const bump = k % 2 ? 1 : 0.8;
    const ring: V3[] = [];
    // Seção: gota invertida pendurada na vara (de 0,019 a 0,077 de altura), cheia como os feixes dobrados sobre ela.
    for (const [y, z] of [[top + 0.003, 0], [top - 0.01, 0.014], [0.036, 0.021], [0.022, 0.014], [0.019, 0], [0.022, -0.014], [0.036, -0.021], [top - 0.01, -0.014]] as const) {
      ring.push([x, y, z * bump]);
    }
    rings.push(ring);
  }
  parts.push({ geo: loft(rings, [true, true]), color: straw, soft: 60, grad: [0.72, 1.12, 0.024, top] });
  return sculpt(P, parts);
}
