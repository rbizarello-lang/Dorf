// Molde dos maciços da cordilheira do entorno (`core/ranges.ts`, `render/rangeLayer.ts`): a forma, sem three.js. Fica no núcleo porque a
// lei da vista precisa da forma de verdade (os ombros ficam acima do cone do cume) e os testes a conferem em Node. Só aparência.
import { mulberry32 } from './rng';

/** Moldes diferentes de maciço (cada um é um lote no render). */
export const MASSIF_KINDS = 3;
/** Divisões da grade do molde por lado: cheia (~170 triângulos) e leve (~60, Baixa e Média). */
export const MASSIF_CELLS = 11;
export const MASSIF_CELLS_LIGHT = 7;

interface Summit {
  x: number;
  z: number;
  r: number;
  h: number;
  lobes: number;
  phase: number;
}

export interface MassifMould {
  /** Triângulos soltos (x, y, z), face para cima, e o tom de cada vértice (r, g, b). */
  pos: Float32Array;
  col: Float32Array;
}

/**
 * Molde de um maciço na medida 1 (pegada de raio 1, cume principal de altura 1): um campo de alturas facetado, união de um cume
 * principal e de dois ou três ombros ao longo de uma linha de cumeada, cada um com cristas e grotas (o raio do cone varia com o
 * ângulo em dente de serra). Um campo só, e não cones que se atravessam: os cumes ficam ligados por selas, como numa serra de
 * verdade. A cor do vértice é só o tom da faceta (o material põe mata, pasto, rocha e neve pela cota do mundo).
 */
export function massifMould(kind: number, cells: number): MassifMould {
  const rng = mulberry32(0x5e22a1 + kind * 7919);
  const axis = rng() * Math.PI;
  const ax = Math.cos(axis), az = Math.sin(axis);
  const summits: Summit[] = [{ x: (rng() - 0.5) * 0.1, z: (rng() - 0.5) * 0.1, r: 0.78, h: 1, lobes: 5 + (kind % 2), phase: rng() * 6.28 }];
  const extra = 2 + (kind % 2);
  for (let k = 0; k < extra; k++) {
    // Ombros alternados dos dois lados do cume, cada vez mais longe e mais baixos, um pouco fora da linha.
    const side = k % 2 ? -1 : 1;
    const t = side * (0.3 + 0.12 * k + rng() * 0.1);
    const off = (rng() - 0.5) * 0.26;
    const x = ax * t - az * off, z = az * t + ax * off;
    const r = Math.min(0.5 - 0.05 * k + rng() * 0.08, 0.95 - Math.hypot(x, z)) / 1.18;
    summits.push({ x, z, r, h: 0.74 - 0.12 * k + rng() * 0.1, lobes: 4 + Math.floor(rng() * 3), phase: rng() * 6.28 });
  }
  const height = (x: number, z: number) => {
    let best = 0;
    for (const s of summits) {
      const dx = x - s.x, dz = z - s.z;
      const turn = (Math.atan2(dz, dx) * s.lobes) / (Math.PI * 2) + s.phase;
      // Dente de serra: 1 na crista, 0 na grota.
      const ridge = Math.abs(2 * (turn - Math.floor(turn)) - 1);
      const t = Math.hypot(dx, dz) / (s.r * (0.82 + 0.36 * ridge));
      // Encosta côncava (mais em pé perto do cume, deitada no pé) e a crista um pouco mais alta que a grota.
      if (t < 1) best = Math.max(best, s.h * Math.pow(1 - t, 1.28) * (0.9 + 0.1 * ridge));
    }
    return best;
  };
  // Grade triangular (linhas alternadas deslocadas meio passo), com cada nó sorteado em até 28% do passo.
  const step = 2 / cells, rows = Math.ceil(2 / (step * 0.866)) + 1, cols = cells + 2;
  const node: [number, number, number][] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = -1 - step * 0.5 + (i + (j & 1) * 0.5 + (rng() - 0.5) * 0.56) * step;
      const z = -1 + (j + (rng() - 0.5) * 0.56) * step * 0.866;
      node.push([x, 0, z]);
    }
  }
  // O nó mais perto de cada cume vai para o cume: a ponta existe na malha.
  for (const s of summits) {
    let near = 0, nd = Infinity;
    node.forEach((n, k) => {
      const d = Math.hypot(n[0] - s.x, n[2] - s.z);
      if (d < nd) {
        nd = d;
        near = k;
      }
    });
    node[near][0] = s.x;
    node[near][2] = s.z;
  }
  for (const n of node) {
    const h = height(n[0], n[2]);
    // Fora do maciço o nó afunda um pouco: a encosta entra no chão do vale em vez de acabar numa quina no ar.
    n[1] = h > 0 ? h : -0.035;
  }
  const pos: number[] = [], col: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    const A = node[a], B = node[b], C = node[c];
    if (Math.max(A[1], B[1], C[1]) <= 0) return;
    const ux = B[0] - A[0], uz = B[2] - A[2];
    const vx = C[0] - A[0], vz = C[2] - A[2];
    // Face para cima: o y da normal (u × v) positivo.
    const order = uz * vx - ux * vz >= 0 ? [A, B, C] : [A, C, B];
    const tone = 0.86 + rng() * 0.26;
    for (const p of order) {
      pos.push(p[0], p[1], p[2]);
      col.push(tone, tone * (0.98 + rng() * 0.04), tone);
    }
  };
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < cols; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      if (j & 1) {
        tri(a, b, d);
        tri(a, d, c);
      } else {
        tri(a, b, c);
        tri(b, d, c);
      }
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col) };
}

export interface MassifProfile {
  /** Até onde a parte de cima do chão chega, em raios da pegada (o pé de verdade, contando a aresta que cruza o chão). */
  reach: number;
  /**
   * Coroa: os pontos [distância ao eixo, altura] do molde que nenhum outro vence nas duas medidas ao mesmo tempo. É o que a lei da
   * vista precisa: um raio que passa por cima de todos eles passa por cima do maciço inteiro, em qualquer giro.
   */
  crown: readonly (readonly [number, number])[];
}

const PROFILES: (MassifProfile | undefined)[] = [];

/** Perfil do molde `kind`, do molde cheio e do leve juntos (o render troca um pelo outro pela qualidade). Calculado uma vez. */
export function massifProfile(kind: number): MassifProfile {
  const k = ((kind % MASSIF_KINDS) + MASSIF_KINDS) % MASSIF_KINDS;
  const done = PROFILES[k];
  if (done) return done;
  const pts: [number, number][] = [];
  let reach = 0;
  for (const cells of [MASSIF_CELLS, MASSIF_CELLS_LIGHT]) {
    const { pos } = massifMould(k, cells);
    for (let t = 0; t < pos.length; t += 9) {
      for (let a = 0; a < 3; a++) {
        const i = t + a * 3, j = t + ((a + 1) % 3) * 3;
        const y = pos[i + 1];
        if (y > 0) {
          const rho = Math.hypot(pos[i], pos[i + 2]);
          pts.push([rho, y]);
          reach = Math.max(reach, rho);
        }
        // A aresta que cruza o chão: o ponto em que ela sai da terra também é pé.
        const y2 = pos[j + 1];
        if (y > 0 !== y2 > 0) {
          const u = y / (y - y2);
          reach = Math.max(reach, Math.hypot(pos[i] + (pos[j] - pos[i]) * u, pos[i + 2] + (pos[j + 2] - pos[i + 2]) * u));
        }
      }
    }
  }
  // Fronteira de Pareto: do mais longe para o mais perto do eixo, fica quem é mais alto que todos os que estão mais longe.
  pts.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const crown: [number, number][] = [];
  let top = 0;
  for (const p of pts) {
    if (p[1] > top) {
      top = p[1];
      crown.push(p);
    }
  }
  return (PROFILES[k] = { reach, crown });
}
