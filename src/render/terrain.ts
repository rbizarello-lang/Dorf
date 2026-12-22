// Campo de altura contínuo de UMA peça (modo Relevo). Substitui os setores planos em degraus: a altura de cada ponto sai
// das alturas-alvo das 6 bordas e do pico do meio (kernel gaussiano normalizado: encostas arredondadas, sem quinas) mais
// um ruído baixo da semente da peça, e uma correção que prende a borda ao perfil COMPARTILHADO com a vizinha.
//
// Emenda: o perfil de uma borda é função só de (altura do canto de cada ponta, altura do meio da borda), nunca da peça.
// Duas peças que concordam nesses três números têm a mesma borda, ponto a ponto, e não há fresta. Onde a vizinha já estava
// assentada, a peça nova adota o perfil dela (`he`, `co`) e a encosta desce em talude suave até a altura-alvo do interior.
//
// Borda virada para o vazio: a peça não termina num paredão. Ela ganha uma SAIA, uma encosta arredondada que desce da altura da
// borda até o chão comum, do lado de fora, na casa vizinha (`skirtDrop`). A peça que chegar depois nessa casa já nasce sabendo
// da saia (`env`): o chão dela nunca passa abaixo dela, então a saia some embaixo e nada fura o chão novo. Os dois lados usam a
// mesma função, que só depende do perfil da borda compartilhada.
//
// Sem three.js: a altura é em NÍVEIS (1 nível = LEVEL_STEP), relativa ao `own` da peça. Só o render usa isto.
import { corner, edgeMid, INR } from '../core/hex';
import { MAGRA, onMagra } from './magra';
import { T } from '../core/tiles';
import { mulberry32 } from '../core/rng';
import { hyp } from './hyp';

export interface TerrainSpec {
  /** Altura-alvo de cada borda/setor (origem) e do meio da peça, em níveis relativos ao `own`. */
  h: readonly number[];
  c: number;
  /** Perfil da emenda (origem): altura do meio de cada borda e do canto `k` (o começo da borda `k`). Iguais a `h` sem vizinha. */
  he: readonly number[];
  co: readonly number[];
  /** Peso de vila de cada setor (0 ou 1): a vila aplaina um platô pequeno em volta de si. */
  vil: readonly number[];
  seed: number;
  /** Nível do chão local (a origem da peça no mundo): as saias são medidas em níveis do mundo. */
  own?: number;
  /**
   * Onde a peça está no mundo (centro, giro e semente da partida): o relevo miúdo (o ondulado) é um ruído do MUNDO, não da peça,
   * então duas peças vizinhas leem o mesmo valor na divisa e o terreno é contínuo por cima das emendas, sem pontos de costura.
   * Sem isto (testes), não há ondulado.
   */
  world?: { x: number; z: number; rot: number; seed: number };
  /** Bordas (origem) em que a vizinha já assentada tem uma saia dentro desta peça (terra com terra, a vizinha veio antes). */
  env?: readonly boolean[];
}

interface Terrain {
  /** Altura em níveis no ponto (x, z) da peça; `k` (0 a 1) atenua o relevo, mas a saia da vizinha não some (a peça de rio segura as margens). */
  at(x: number, z: number, k?: number): number;
  /** Módulo da inclinação (níveis por unidade do mundo): a decoração foge do que é íngreme. */
  slope(x: number, z: number): number;
}

/** Altura de um nível no mundo (a mesma de `LEVEL_STEP`, em tileBuilder) e a espessura da peça (`TILE_T`): o pé da saia desce até o fundo dela. */
let LV = 0.3;
let FLOOR_W = 0.28;
/** Largura máxima da saia (fica dentro da casa vizinha) e inclinação média alvo (altura por largura, no mundo: ~35°). */
export let SKIRT_MAX = 1.0;
let SKIRT_SLOPE = 0.7;
/**
 * Perfil da saia: mistura de uma curva em S (ombro arredondado, pé deitado) com uma curva de talude (começa mais firme e se deita
 * devagar até o chão). Menos S e mais talude: o topo fica chato com uma quina macia e o pé corre longo e suave, sem a barriga de almofada.
 */
const SKIRT_S = 0.3;
let SKIRT_TALUS = 1.4;
/**
 * Fundo do pé da saia, em níveis abaixo do chão comum (0): a borda baixa desce até o fundo da peça (sem parede), a alta termina
 * mais acima e deixa um beiral curto. Depende só da altura da borda, então os dois lados concordam.
 */
export const skirtEnd = (hb: number) => (FLOOR_W - 0.095 * MAGRA.beiral * Math.min(2, Math.max(0, hb))) / LV;
/** Largura da saia numa borda de altura `hb` (níveis do mundo): a que dá a inclinação alvo até o pé, no máximo `SKIRT_MAX`. */
export const skirtWidth = (hb: number) => Math.min(SKIRT_MAX, ((hb + skirtEnd(hb)) * LV) / SKIRT_SLOPE);
/**
 * Quanto a saia desce da altura da borda (`hb`, níveis do mundo) a `rho` de distância dela: de 0 até `hb + skirtEnd(hb)`, o pé
 * sempre na mesma altura absoluta. Curva de morro: ombro arredondado, flanco quase reto e pé deitado.
 */
export function skirtDrop(hb: number, rho: number): number {
  const w = skirtWidth(hb);
  const total = hb + skirtEnd(hb);
  if (rho <= 0) return 0;
  if (rho >= w) return total;
  const t = rho / w;
  return total * ((1 - SKIRT_S) * (1 - (1 - t) ** SKIRT_TALUS) + SKIRT_S * t * t * (3 - 2 * t));
}

/** Um perfil por peça seca, na orientação de origem. A crista acompanha a mata e deixa o miolo livre. */
export function dryRelief(edges: readonly T[], seed: number, center: boolean) {
  if (edges.includes(T.Water) || edges.includes(T.Rail)) return;
  const rng = mulberry32(seed ^ 0x47b39);
  const draw = rng();
  const forest = edges.indexOf(T.Forest);
  const village = center || edges.includes(T.Village);
  if (!center && draw < (village ? 0.18 : 0.36)) return;
  const shelf = !village && (edges.includes(T.Field) || draw > 0.75);
  const [dx, dz] = edgeMid(forest >= 0 ? forest : Math.floor(rng() * 6));
  const amplitude = forest >= 0 ? 0.115 : 0.056;
  return {
    shelf,
    // Ombro excêntrico de raio limitado. Zera antes de toda divisa, inclusive nos seis cantos.
    rise(x: number, z: number) {
      const radius = Math.max(0, 1 - ((x - dx * 0.54) ** 2 + (z - dz * 0.54) ** 2) / 0.15);
      return amplitude * radius * radius;
    },
  };
}

/** Fração da queda na costa. Preserva o topo, o pé e a direção da descida mesmo entre os dois patamares. */
export function bankDrop(t: number, shelf: boolean) {
  return shelf ? 0.46 * smooth(0.08, 0.36, t) + 0.54 * smooth(0.65, 0.96, t) : smooth(0.25, 0.78, t);
}

const SIGMA = 0.72;
/** Peso do pico do meio no kernel: segura o morro, que o vizinho de borda dilui (baixo: a cúpula por peça não incha o morro). */
let CENTER_W = 1.5;
/** Largura (da borda para dentro) em que a correção da emenda some: o talude. */
const TALUS = 0.85;
/**
 * O ondulado do mundo: amplitude (níveis) e as três oitavas (peso, comprimento de onda em unidades do mundo). Colinas de 4 a 5
 * peças de largura (a peça tem 1,7), não uma saliência por peça: o relevo é do mundo e atravessa as emendas.
 */
let SWELL_AMP = 0.8;
// Os valores acima seguem o `MAGRA` (base no Clássico, a variante escolhida no Relevo).
onMagra((m) => {
  LV = m.levelStep;
  FLOOR_W = m.tileT;
  SKIRT_MAX = m.skirtMax;
  SKIRT_SLOPE = m.skirtSlope;
  SKIRT_TALUS = m.skirtTalus;
  CENTER_W = m.centerW;
  SWELL_AMP = 0.8 * m.swell;
});
const SWELL: ReadonlyArray<readonly [number, number]> = [[0.65, 9], [0.27, 4], [0.08, 1.7]];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function lattice(seed: number, ix: number, iz: number): number {
  let n = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed | 0, 2246822519)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 16), 2246822519);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}

/** Ruído de valor suave em [-1, 1]. */
function vnoise(seed: number, x: number, z: number): number {
  const fx = Math.floor(x), fz = Math.floor(z);
  const u = smooth(0, 1, x - fx), v = smooth(0, 1, z - fz);
  const a = lattice(seed, fx, fz), b = lattice(seed, fx + 1, fz), c = lattice(seed, fx, fz + 1), d = lattice(seed, fx + 1, fz + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

const CORNERS = [0, 1, 2, 3, 4, 5].map((i) => corner(i));
const MIDS = [0, 1, 2, 3, 4, 5].map((i) => edgeMid(i));
/** Direção unitária do meio de cada borda (a normal para fora). */
const NORMS = MIDS.map(([x, z]) => [x / INR, z / INR] as const);

/** A peça é plana: nada a levantar (a malha fica a de sempre). Com o ondulado do mundo ligado nenhuma é: a divisa tem de casar com a vizinha. */
export function isFlat(s: TerrainSpec): boolean {
  if (s.world) return false;
  const v = s.h[0];
  return s.c === v && s.h.every((x) => x === v) && s.he.every((x) => x === v) && s.co.every((x) => x === v);
}

/** Perfil da borda `i` na fração `t` (0 no canto `i`, 1 no canto `i + 1`): parábola pelos dois cantos e pelo meio. */
export function edgeProfile(s: TerrainSpec, i: number, t: number): number {
  const a = s.co[i], b = s.co[(i + 1) % 6];
  return a + (b - a) * t + (s.he[i] - (a + b) / 2) * 4 * t * (1 - t);
}

/** O ponto da borda `i` (origem) mais perto de (x, z): a fração `t` ao longo dela e a distância. */
export function nearestOnEdge(i: number, x: number, z: number): { t: number; rho: number } {
  const [ax, az] = CORNERS[i], [bx, bz] = CORNERS[(i + 1) % 6];
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return { t, rho: hyp(x - (ax + dx * t), z - (az + dz * t)) };
}

/** Ondulado do mundo (níveis) no ponto (X, Z): colinas largas com um pouco de textura, contínuas entre as peças. */
export function swellAt(seed: number, X: number, Z: number): number {
  let v = 0;
  for (let k = 0; k < SWELL.length; k++) v += SWELL[k][0] * vnoise((seed ^ Math.imul(k + 1, 0x9e3779b1)) | 0, X / SWELL[k][1] + 3.1 * k, Z / SWELL[k][1] - 1.7 * k);
  // Topo chato: a crista satura (tanh) e vira um platô largo em vez de uma cúpula; as encostas ficam longas e suaves.
  v = Math.tanh(v * 2.4) / 0.95 * SWELL_AMP;
  // Os vales são mais rasos que os morros são altos: o chão de nível 0 nunca afunda perto da água do mar nem dos rios.
  return v >= 0 ? v : v * 0.4;
}

/** Constantes por borda, em vetores planos (sem alocar na conta de cada ponto): normal, meio e os dois cantos, e o quadrado do comprimento. */
const NX = new Float64Array(6), NZ = new Float64Array(6), MX = new Float64Array(6), MZ = new Float64Array(6);
const AX = new Float64Array(6), AZ = new Float64Array(6), BX = new Float64Array(6), BZ = new Float64Array(6), LEN2 = new Float64Array(6);
for (let i = 0; i < 6; i++) {
  NX[i] = NORMS[i][0];
  NZ[i] = NORMS[i][1];
  MX[i] = MIDS[i][0];
  MZ[i] = MIDS[i][1];
  AX[i] = CORNERS[i][0];
  AZ[i] = CORNERS[i][1];
  BX[i] = CORNERS[(i + 1) % 6][0];
  BZ[i] = CORNERS[(i + 1) % 6][1];
  LEN2[i] = (BX[i] - AX[i]) ** 2 + (BZ[i] - AZ[i]) ** 2;
}
const SIG2 = SIGMA * SIGMA;

export function makeTerrain(s: TerrainSpec): Terrain {
  const own = s.own ?? 0;
  const wd = s.world;
  // O giro da peça no mundo não muda: seno e cosseno uma vez só, não a cada ponto.
  const th = wd ? (-wd.rot * Math.PI) / 3 : 0, cosR = Math.cos(th), sinR = Math.sin(th);
  /** Ondulado no ponto local (x, z): o ponto vai para o mundo pelo giro da peça. */
  const swell = (x: number, z: number): number => {
    if (!wd) return 0;
    return swellAt(wd.seed, wd.x + x * cosR + z * sinR, wd.z - x * sinR + z * cosR);
  };
  const nv = s.vil.reduce((p, v) => p + v, 0);
  const sc = s.c;
  const hh = s.h;
  const base = (x: number, z: number): number => {
    let sw = CENTER_W * Math.exp(-(x * x + z * z) / SIG2);
    let sv = sw * sc;
    for (let i = 0; i < 6; i++) {
      const dx = x - MX[i], dz = z - MZ[i];
      const w = Math.exp(-(dx * dx + dz * dz) / SIG2);
      sw += w;
      sv += w * hh[i];
    }
    return sv / sw;
  };
  const centerBase = base(0, 0);
  /** Platô da vila: perto do meio, nos setores de vila, o chão puxa para o valor do centro. */
  const plateau = (x: number, z: number): number => {
    if (!nv) return 0;
    const r = hyp(x, z);
    if (r < 1e-6) return 0.85;
    let wsum = 0;
    for (let i = 0; i < 6; i++) {
      const cos = (x * NX[i] + z * NZ[i]) / r;
      wsum += s.vil[i] * smooth(0.2, 0.9, cos);
    }
    return Math.min(0.85, (wsum / 1.6) * 0.85) * (1 - smooth(0.5, 0.88, r));
  };
  /** Chão mínimo imposto pelas saias das vizinhas que vieram antes (níveis relativos a `own`; -Infinity sem nenhuma). */
  const env = (x: number, z: number): number => {
    let m = -Infinity;
    for (let i = 0; i < 6; i++) {
      if (!s.env?.[i]) continue;
      // Ponto da borda `i` mais perto de (x, z) (fração `t` e distância `rho`), igual a `nearestOnEdge`, sem alocar.
      const dx = BX[i] - AX[i], dz = BZ[i] - AZ[i];
      const t = Math.max(0, Math.min(1, ((x - AX[i]) * dx + (z - AZ[i]) * dz) / (dx * dx + dz * dz)));
      const rho = hyp(x - (AX[i] + dx * t), z - (AZ[i] + dz * t));
      if (rho > SKIRT_MAX) continue;
      // A altura da borda da vizinha já traz o ondulado: é a mesma que o `skirtFor` lê no vértice dela.
      const hb = own + edgeProfile(s, i, t) + swell(AX[i] + (BX[i] - AX[i]) * t, AZ[i] + (BZ[i] - AZ[i]) * t);
      m = Math.max(m, hb - skirtDrop(hb, rho) - own);
    }
    return m;
  };
  const soft = (x: number, z: number): number => {
    let b = base(x, z);
    const pl = plateau(x, z);
    if (pl > 0) b += (centerBase - b) * pl;
    // Distância às 6 retas das bordas e fração ao longo de cada uma.
    let num = 0, den = 0;
    for (let i = 0; i < 6; i++) {
      const d = Math.max(0, INR - (x * NX[i] + z * NZ[i]));
      const w = 1 / (d * d + 1e-12);
      den += w;
      const lam = 1 - smooth(0, TALUS, d);
      if (lam <= 0) continue;
      const t = Math.max(0, Math.min(1, ((x - AX[i]) * (BX[i] - AX[i]) + (z - AZ[i]) * (BZ[i] - AZ[i])) / LEN2[i]));
      const ex = AX[i] + (BX[i] - AX[i]) * t, ez = AZ[i] + (BZ[i] - AZ[i]) * t;
      const r = edgeProfile(s, i, t) - base(ex, ez);
      num += w * lam * r;
    }
    const corr = num / den;
    // O ondulado é do mundo (a vizinha lê o mesmo valor na divisa); a vila o aplaina.
    return b + corr + swell(x, z) * (1 - 0.6 * pl);
  };
  const hasEnv = !!s.env?.some(Boolean);
  const at = (x: number, z: number, k = 1): number => (hasEnv ? Math.max(soft(x, z) * k, env(x, z)) : soft(x, z) * k);
  const slope = (x: number, z: number): number => {
    const e = 0.04;
    const gx = (at(x + e, z) - at(x - e, z)) / (2 * e), gz = (at(x, z + e) - at(x, z - e)) / (2 * e);
    return hyp(gx, gz);
  };
  return { at, slope };
}
