import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { loft, sculpt, type V3 } from './escultura';

// Kits da lavoura em curvas de nível (Theme.terraces.contour, o arrozal do Oriente): o trecho de sebe do chá e o varal de
// secagem do arroz. Seguem o contrato dos kits de lib.ts (cor por vértice, `tint` = a cor da instância tinge a parte) e saem
// esculpidos (normais suaves): no chabatake a fileira é uma almofada redonda e contínua, não uma fila de pés soltos.

/** Comprimento do trecho de sebe no espaço do kit: o `tileBuilder` o estica (escala em x) até cobrir o passo da fileira. */
export const TEA_ROW_LEN = 0.1;
/** Folhas maduras e brotos claros por trecho, só de perto. */
const LEAVES = 34, SHOOTS = 16;

/**
 * Folhagem do chá: folhas largas de um triângulo deitadas sobre a almofada, com a ponta um pouco levantada, em posições fixas. De pé
 * e estreitas, elas liam como espinhos de cacto.
 */
function shoots(sec: (x: number, k: number) => V3[], L: number, seed: number, count: number): THREE.BufferGeometry {
  const out: number[] = [];
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const x = -L * 0.86 + (1.72 * L * (i + r())) / count, ring = sec(x, 1), t = 0.5 + r() * (ring.length - 2), k = Math.min(ring.length - 2, Math.floor(t)), f = t - k;
    const y = ring[k][1] + (ring[k + 1][1] - ring[k][1]) * f, z = ring[k][2] + (ring[k + 1][2] - ring[k][2]) * f;
    // Base local: `u` para fora da seção, `v` em volta dela e o eixo x da fileira; a folha deita num ângulo qualquer entre `v` e x.
    const o = Math.hypot(y * 0.8 + 0.004, z) || 1, uy = (y * 0.8 + 0.004) / o, uz = z / o, a = r() * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const at = (along: number, side: number, up: number): V3 => {
      const dx = ca * along - sa * side, dv = sa * along + ca * side;
      return [x + dx, y + uy * up - uz * dv, z + uz * up + uy * dv];
    };
    const len = 0.0115 + r() * 0.005, w = 0.0062 + r() * 0.002;
    out.push(...at(-len * 0.45, w, 0.0005), ...at(len * 0.6, 0, 0.0052), ...at(-len * 0.45, -w, 0.0005));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/**
 * Trecho da sebe de chá (chabatake), deitado em x: a seção é um arco largo e cheio (o topo podado em almofada, os flancos que
 * descem quase retos até o chão) e as pontas afinam, para dois trechos seguidos se emendarem numa fileira só, também nas
 * curvas. O topo é mais claro (as folhas novas da colheita) e o pé mais escuro. Sem base (fica no chão). De perto, a folhagem solta
 * quebra o contorno: lisa, a fileira lia como uma cápsula de plástico. ~134 triângulos de perto, ~20 na versão de longe.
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
  const xs: [number, number][] = far ? [[-L, 0.62], [L, 0.62]] : [[-L, 0.6], [-L + 0.016, 1], [-0.012, 0.93], [0.014, 1.03], [L - 0.016, 0.98], [L, 0.6]];
  const body = loft(xs.map(([x, k]) => sec(x, k)), [true, true]);
  const parts: (KPart & { soft?: number })[] = [{ geo: body, color: '#fff', tint: 1, soft: 70, grad: far ? [0.66, 1.14, 0, h] : [0.52, 0.98, 0, h] }];
  if (!far) {
    parts.push({ geo: shoots(sec, L, 77, LEAVES), color: '#eef6da', tint: 1, grad: [0.62, 1.1, 0.004, h] });
    parts.push({ geo: shoots(sec, L, 4242, SHOOTS), color: '#ffffc4', tint: 1, grad: [0.8, 1.34, 0.008, h] });
  }
  const g = sculpt(P, parts), bodyN = (body.index ?? body.getAttribute('position')).count;
  // A normal perde o que aponta ao longo da fileira: o afinamento da ponta (escondido dentro do trecho seguinte) não escurece nem
  // clareia a emenda, e a sebe lê como um corpo só, sem gomos.
  const nor = g.getAttribute('normal'), pos = g.getAttribute('position');
  for (let i = 0; i < nor.count; i++) {
    // O broto leva a normal da almofada embaixo dele: com a própria, o traço de tinta contornaria cada folha.
    const leaf = i >= bodyN, x = leaf ? 0 : nor.getX(i) * 0.12, y = leaf ? pos.getY(i) + 0.006 : nor.getY(i), z = leaf ? pos.getZ(i) * 0.8 : nor.getZ(i), l = Math.hypot(x, y, z) || 1;
    nor.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}

/** A cor `hex` multiplicada por `k`. */
const shadeOf = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

/**
 * Varal de secagem do arroz (hazakake): três pares de pernas em tesoura, a vara de bambu por cima e os feixes de arroz
 * cortado montados nela, separados, de comprimentos diferentes (a espiga mais escura embaixo). Corre em x,
 * com ~0,24 de comprimento e 0,08 de altura (da altura de uma casa térrea até o beiral). `wood` e `straw` vêm do tema;
 * a instância não tinge nada. ~420 triângulos; um ou dois por talhão colhido.
 */
export function hazakakeGeometry(P: Prims, wood: string, straw: string): THREE.BufferGeometry {
  const L = 0.12, top = 0.074;
  const parts: (KPart & { soft?: number })[] = [];
  // Pernas em tesoura nas pontas e no meio, um pouco abertas, e a vara.
  for (const x of [-L, 0, L]) {
    for (const s of [-1, 1]) parts.push({ geo: P.strut([x, 0, s * 0.014], [x, top + 0.006, -s * 0.004], 0.0028), color: wood });
  }
  parts.push({ geo: P.strut([-L - 0.008, top, 0], [L + 0.008, top, 0], 0.0032), color: wood });
  // Os feixes, um a um, montados na vara: largos embaixo, cada um com o seu comprimento e o seu tom, com vão entre eles. Numa cortina
  // só, o varal lia como uma tora deitada no meio do campo.
  const n = 7, step = (2 * L - 0.02) / (n - 1);
  for (let k = 0; k < n; k++) {
    const x = -L + 0.01 + k * step, j = ((k * 37) % 11) / 11, low = 0.01 + j * 0.018, lean = (((k * 53) % 7) / 7 - 0.5) * 0.006;
    const ring = (y: number, hx: number, hz: number, dx: number): V3[] => [[x + dx - hx, y, -hz], [x + dx + hx, y, -hz], [x + dx + hx * 1.15, y, 0], [x + dx + hx, y, hz], [x + dx - hx, y, hz], [x + dx - hx * 1.15, y, 0]];
    const w = step * 0.33;
    parts.push({
      geo: loft([ring(low, w * 1.25, 0.019 + j * 0.006, lean), ring(0.044, w * 0.95, 0.016, lean * 0.5), ring(top - 0.01, w * 0.5, 0.0075, 0), ring(top + 0.009 + j * 0.004, w * 0.85, 0.006, 0)], [true, true]),
      color: k % 3 === 1 ? shadeOf(straw, 0.86) : straw, grad: [0.7, 1.16, 0.016, top],
    });
  }
  return sculpt(P, parts);
}
