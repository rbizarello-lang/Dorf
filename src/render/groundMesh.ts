// Chão compacto (O1, docs/propostas/otimizacao/PLANO.md). O `buildTile` entrega o chão de uma peça como triângulos soltos: 3 vértices
// por triângulo, cada um com posição, cor e pesos de terreno em float32 (40 bytes). Mais da metade desses vértices repete um vizinho
// bit a bit (a malha é uma grade e os decalques dividem cantos). Aqui os repetidos são soldados e o chão passa a ter índice, e a cor
// e os pesos viram 16 bits normalizados (RGBA e 4 pesos, 8 bytes cada): 28 bytes por vértice único mais 4 por índice.
// A cor vai dividida por `GROUND_COLOR_RANGE` (há cor de vértice acima de 1) e o material do chão a multiplica de volta.
// A imagem não muda: só se solda o que é idêntico nos três atributos, o chão tem sombreamento plano (a normal sai da derivada da
// posição, não de um atributo) e 1/16384 de passo na cor fica muito abaixo do que a tela mostra.
// Os blocos do mapa (`Chunk`, chunk.ts) e a peça viva (`LiveTile`) usam o MESMO formato: com tipos diferentes de atributo o material
// do chão compilaria um programa a mais.
import * as THREE from 'three/webgpu';

/** O que a soldagem precisa do `TileBuild`: os três atributos do chão, por vértice de triângulo solto. */
interface GroundSoup {
  pos: Float32Array;
  col: Float32Array;
  splat: Float32Array;
  /** Floração das tulipas (`Theme.tulipFields`), 0 a 3, no alfa da cor (livre: o chão é opaco). Sem ela o alfa vai cheio. */
  tulipStage?: number;
  /** Rumo (seno, cosseno locais) através das fileiras da lavoura (`Theme.fieldRows`): o alfa vira a distância do ponto ao centro, nesse rumo. */
  rowAcross?: readonly [number, number];
}

/** Resultado de `weldGround`. Os vetores são de rascunho, reaproveitados: valem só até a chamada seguinte. */
export interface Weld {
  /** Vértices soltos (3 por triângulo): é o número de índices. */
  n: number;
  /** Vértices únicos. */
  unique: number;
  /** Por vértice solto, o índice do único correspondente (0 a unique - 1), na ordem de aparição. */
  remap: Uint32Array;
  /** Por vértice único, o primeiro vértice solto com aqueles valores. */
  first: Uint32Array;
}

let table = new Int32Array(0);
let remap = new Uint32Array(0);
let first = new Uint32Array(0);

const bits = (a: Float32Array) => new Uint32Array(a.buffer, a.byteOffset, a.length);

/** Solda os vértices idênticos do chão de uma peça (posição, cor e pesos iguais bit a bit). Tabela de dispersão aberta, sem alocar por chamada. */
export function weldGround(b: GroundSoup): Weld {
  return weldTriangles(b.pos, b.col, b.splat, 3);
}

/** Mesma soldagem para malhas com três atributos float32 (posição, cor ou fluxo, pesos ou leito). */
export function weldTriangles(pos: Float32Array, middle: Float32Array, last: Float32Array, middleSize: 2 | 3): Weld {
  const n = pos.length / 3;
  if (remap.length < n) {
    remap = new Uint32Array(n);
    first = new Uint32Array(n);
  }
  let size = 1024;
  while (size < n * 2) size *= 2;
  if (table.length < size) table = new Int32Array(size);
  else table.fill(0, 0, size);
  const mask = size - 1;
  const P = bits(pos), C = bits(middle), S = bits(last);
  let u = 0;
  for (let i = 0; i < n; i++) {
    const p = i * 3, c = i * middleSize, s = i * 4;
    let h = Math.imul(P[p], 0x9e3779b1) ^ Math.imul(P[p + 1], 0x85ebca6b) ^ Math.imul(P[p + 2], 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) ^ Math.imul(C[c], 0x297a2d39) ^ Math.imul(C[c + 1], 0x9e3779b1);
    if (middleSize === 3) h ^= Math.imul(C[c + 2], 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) ^ Math.imul(S[s], 0x27d4eb2f) ^ Math.imul(S[s + 1], 0x165667b1) ^ Math.imul(S[s + 2], 0x9e3779b1) ^ Math.imul(S[s + 3], 0x85ebca6b);
    h ^= h >>> 16;
    for (let at = h & mask; ; at = (at + 1) & mask) {
      const e = table[at];
      if (e === 0) {
        table[at] = u + 1;
        first[u] = i;
        remap[i] = u++;
        break;
      }
      const j = first[e - 1], q = j * 3, d = j * middleSize, t = j * 4;
      if (
        P[p] === P[q] && P[p + 1] === P[q + 1] && P[p + 2] === P[q + 2] &&
        C[c] === C[d] && C[c + 1] === C[d + 1] && (middleSize === 2 || C[c + 2] === C[d + 2]) &&
        S[s] === S[t] && S[s + 1] === S[t + 1] && S[s + 2] === S[t + 2] && S[s + 3] === S[t + 3]
      ) {
        remap[i] = e - 1;
        break;
      }
    }
  }
  return { n, unique: u, remap, first };
}

/**
 * Teto da cor do chão. A cor de vértice passa de 1 em alguns pontos de propósito (o borbulho da nascente é branco × 1,25, para estourar
 * no bloom), então os 16 bits guardam cor ÷ 4 e o material do chão multiplica de volta (`makeGroundMaterial`): passo de 1/16384, ainda
 * muito abaixo do que a tela mostra. Os pesos de terreno ficam entre 0 e 1.
 */
export const GROUND_COLOR_RANGE = 4;

/** Valores que a compactação precisou cortar desde o início: cor fora de 0 a `GROUND_COLOR_RANGE` ou peso fora de 0 a 1. Deve ficar em 0 (o smoke confere). */
export const groundClip = { n: 0 };

/** Fundura máxima (unidades do mundo) que o vértice da parede de falésia guarda nos pesos (`cliffSplat`, `tileBuilder`). */
export const CLIFF_DEPTH_MAX = 4;
const Q = 65535;
/** Alfa do canteiro maduro e da peça fora das faixas (lido no material do chão, `makeGroundMaterial`). */
export const TULIP_TOP = 0.9;
export const TULIP_OFF = 0.95;
/** Estágio e alfa da peça de arrozal alagado (`Theme.paddyFields`): o material do chão desenha a água e as taipas nela. */
export const PADDY_STAGE = -2;
export const PADDY_A = 0.8;
/** Fileiras da lavoura (`Theme.fieldRows`): unidades do mundo que cabem no alfa inteiro. A peça vai de -1 a 1, e a deformação da emenda passa um pouco disso. */
export const ROW_SPAN = 2.8;
/** Peso de lavoura do gelo do lago (Theme.iceFields): cresce da margem para o meio, abaixo do 1 do chão de lavoura sem gelo. */
export const ICE_SPLAT = { shore: 0.56, deep: 0.74 };
const q16 = (v: number) => {
  if (v >= 0 && v <= 1) return Math.round(v * Q);
  // Folga de arredondamento do float32 não conta como corte.
  if (v < -1e-4 || v > 1 + 1e-4 || v !== v) groundClip.n++;
  return v > 1 ? Q : 0;
};

/** Grava em `col` e `spl` (RGBA e 4 pesos em 16 bits, a partir do vértice `at`) a cor e os pesos dos vértices únicos de `w`. O alfa leva a floração (`tulipStage` ÷ 3) ou a distância através das fileiras (`rowAcross`); cheio sem nenhuma das duas. */
export function packGround(b: GroundSoup, w: Weld, col: Uint16Array, spl: Uint16Array, at: number) {
  const k4 = 1 / GROUND_COLOR_RANGE;
  const alpha = tulipAlpha(b.tulipStage), rows = b.tulipStage === undefined ? b.rowAcross : undefined;
  for (let k = 0; k < w.unique; k++) {
    const i = w.first[k], o = (at + k) * 4;
    col[o] = q16(b.col[i * 3] * k4);
    col[o + 1] = q16(b.col[i * 3 + 1] * k4);
    col[o + 2] = q16(b.col[i * 3 + 2] * k4);
    // Linear na posição local: o triângulo interpola sem erro, e o giro da peça leva o desenho junto.
    col[o + 3] = rows ? q16(0.5 + (b.pos[i * 3] * rows[0] + b.pos[i * 3 + 2] * rows[1]) / ROW_SPAN) : alpha;
    spl[o] = q16(b.splat[i * 4]);
    spl[o + 1] = q16(b.splat[i * 4 + 1]);
    spl[o + 2] = q16(b.splat[i * 4 + 2]);
    spl[o + 3] = q16(b.splat[i * 4 + 3]);
  }
}

/**
 * O alfa da cor do chão para a floração das tulipas, em 16 bits: o estágio (0 a 3) vai de 0 a `TULIP_TOP`; a peça de lavoura fora
 * das faixas (`NO_BAND`, estágio negativo) leva `TULIP_OFF`; sem estágio, o alfa cheio (o canteiro maduro, como sempre).
 */
export const tulipAlpha = (stage?: number) => (stage === undefined ? Q : stage === PADDY_STAGE ? Math.round(PADDY_A * Q) : stage < 0 ? Math.round(TULIP_OFF * Q) : Math.round((Math.max(0, Math.min(3, stage)) / 3) * TULIP_TOP * Q));

/** Atributo de cor ou de pesos do chão: 4 componentes de 16 bits normalizados (no WebGPU, `unorm16x4`, sem cópia de ajuste). */
export const groundAttr16 = (a: Uint16Array) => new THREE.BufferAttribute(a, 4, true);

/** Geometria do chão de uma peça avulsa (fantasma, queda, pilha), no mesmo formato dos blocos do mapa. */
export function groundGeometry(b: GroundSoup): THREE.BufferGeometry {
  const w = weldGround(b);
  const pos = new Float32Array(w.unique * 3);
  for (let k = 0; k < w.unique; k++) {
    const i = w.first[k] * 3;
    pos[k * 3] = b.pos[i];
    pos[k * 3 + 1] = b.pos[i + 1];
    pos[k * 3 + 2] = b.pos[i + 2];
  }
  const col = new Uint16Array(w.unique * 4), spl = new Uint16Array(w.unique * 4);
  packGround(b, w, col, spl, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', groundAttr16(col));
  g.setAttribute('splat', groundAttr16(spl));
  g.setIndex(new THREE.BufferAttribute(w.remap.slice(0, w.n), 1));
  return g;
}
