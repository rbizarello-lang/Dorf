// Encostas: o relevo de cada peça como função PURA do tabuleiro (sem three.js, DOM nem Math.random). Só aparência: nada daqui
// entra em regra, pontuação, replay nem save (invariante 15).
//
// Modelo do GPT Astra (jogo-entrepostos 75f92e0, `src/core/hills.ts`), trazido para o jogo todo e sem a trava do modo dele:
//  1. A altura de cada borda sai da "massa" do terreno dela: vila e mata altas, prado e cultivo formam o sopé, rio e trilho
//     passam no fundo do vale (altura 0). O lado alto da peça sai da massa e de um viés da semente.
//  2. Divisa: onde a borda de terra casa com a vizinha do mesmo terreno, a encosta atravessa a emenda. O "rim" (a altura na
//     divisa) vem da dupla de sementes (`seed ^ seedVizinha`) e do terreno comum, então é IGUAL dos dois lados. Onde não casa
//     (ou a vizinha ainda não veio), o perfil desce ao chão: nada de saia nem de bolo.
//  3. Bancadas suaves que seguem a curva de nível (faixas de 0,16 com transição suavizada).
//  4. O mundo responde: a cada encaixe igual a borda sobe um degrau (até 3), e a peça vizinha também muda.
//
// O perfil de uma peça depende só dela e das vizinhas ASSENTADAS (o conjunto, nunca a ordem): refeito do zero a cada vez, o
// estado final é o mesmo em qualquer ordem de jogadas, no replay e no desfazer.
import type { Board } from './board';
import { DIRS, INR, opposite } from './hex';
import { tileProfile } from './relief';
import { isStrict, rotateEdges, T, type TileDef } from './tiles';

/** Cotas na orientação original da peça (origem), inclusive depois que ela gira no mapa. */
export interface HillProfile {
  landform: 'Várzea' | 'Encosta' | 'Colina';
  /** Patamar da peça: o maior número de encaixes iguais de um mesmo terreno (0 a 3). */
  stage: number;
  shoulders: number[];
  rims: number[];
  /**
   * Relevo suave (D59, `softHill`): altura de cada canto (o canto `k` fica entre as bordas `k - 1` e `k`), a média das peças que
   * se tocam ali. Com `corners`, `rims` é a altura do meio de cada borda (de qualquer terreno, não só do encaixe igual), `center`
   * é o meio da peça e `bump` o morro do miolo, que não chega à borda. Sem `corners`, o modelo de antes (ombros e divisa).
   */
  corners?: number[];
  center?: number;
  bump?: number;
  /**
   * Relevo suave: quais bordas (orientação de origem) já têm vizinha assentada. A margem da água de uma vizinha só puxa a terra
   * para baixo na divisa com outra peça, onde as duas precisam chegar à mesma cota; na borda ainda aberta a terra fica como está
   * (a peça é refeita quando a vizinha chega, porque isto entra na assinatura).
   */
  seamed?: boolean[];
}

/** Normal para fora de cada borda (a borda `i` está a 30° + 60°·i). */
const NORMAL = Array.from({ length: 6 }, (_, i) => {
  const angle = ((i + 0.5) * Math.PI) / 3;
  return [Math.cos(angle), Math.sin(angle)] as const;
});
/** Altura própria de cada terreno (índice = `T`): mata e casario têm mais massa; prado e cultivo formam o sopé; rio e trilho, o vale. */
export const MASS: readonly number[] = [0.16, 0.3, 0.22, 0.26, 0, 0];
/** Quanto o ombro de uma borda sobe a cada encaixe igual (até 3). */
const RISE: readonly number[] = [0.085, 0.1, 0.09, 0.09, 0, 0];
/** Altura da faixa da bancada. */
const BAND = 0.075;
/** Relevo por peça (Relevo e Terra): quanto cada nível lógico de altura da borda ergue o ombro e a divisa (só aparência). */
const LOGIC_RISE = 0.05;

function ease(low: number, high: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

/** A direção alta acompanha um trecho de terra. O viés da semente desempata trechos semelhantes. */
export function handHill(def: TileDef, levels?: readonly number[]): HillProfile {
  const aspect = ((def.seed >>> 0) / 0x100000000) * Math.PI * 4;
  const scale = 0.88 + (0.25 * ((def.seed >>> 8) % 251)) / 250;
  const mass = def.edges.map((t) => MASS[t]);
  let high = 0, best = -Infinity;
  for (let side = 0; side < 6; side++) {
    const score = mass[side] * 2 + mass[(side + 5) % 6] + mass[(side + 1) % 6] + 0.09 * Math.cos(aspect - (side * Math.PI) / 3);
    if (score > best) {
      best = score;
      high = side;
    }
  }
  const shoulders = mass.map((value, side) => {
    const exposure = (1 + Math.cos(((side - high) * Math.PI) / 3)) / 2;
    return value * scale * (0.65 + 0.6 * exposure);
  });
  // Relevo por peça: o nível lógico da borda (0 a 2) ergue só o ombro de terra, para a altura da regra ser legível no chão.
  if (levels) for (let i = 0; i < 6; i++) if (!isStrict(def.edges[i])) shoulders[i] += LOGIC_RISE * (levels[i] ?? 0);
  const peak = Math.max(...shoulders);
  const landform = peak < 0.24 ? 'Várzea' : def.edges.some(isStrict) ? 'Encosta' : 'Colina';
  return { landform, stage: 0, shoulders, rims: [0, 0, 0, 0, 0, 0] };
}

/** Os níveis lógicos das 6 bordas (origem) de uma peça no modo Relevo; sem o modo, nada. */
export function logicLevels(board: Board, def: TileDef): readonly number[] | undefined {
  return board.rules.relief ? tileProfile(def.edges, def.seed).h : undefined;
}

/**
 * O perfil da peça de definição `def` em (q, r) com giro `rot`, dadas as vizinhas assentadas. Serve para a peça já posta, para o
 * fantasma (a casa e o giro candidatos: a peça ainda não está no tabuleiro) e para a prévia.
 *
 * `levelOf` (opcional): nível de platô da casa (`levelAt`). Entre casas de níveis diferentes há um penhasco, então a encosta não
 * atravessa a divisa (o `rim` fica em 0 dos dois lados).
 */
export function boardHill(board: Board, q: number, r: number, def: TileDef, rot: number, levelOf?: (q: number, r: number) => number): HillProfile {
  // Relevo: os níveis lógicos de ESTA peça nesta casa (a já assentada traz os dela, a inicial inclusive; o fantasma, os do perfil dela).
  const placed = board.get(q, r);
  const world = board.rules.relief ? (placed && placed.def === def ? placed.heights : board.heightsOf(def, rot)) : undefined;
  const levels = world ? [0, 1, 2, 3, 4, 5].map((i) => world[(i + rot) % 6]) : undefined;
  const profile = handHill(def, levels);
  const matches = [0, 0, 0, 0];
  const here = levelOf?.(q, r);
  for (let i = 0; i < 6; i++) {
    const terrain = def.edges[i];
    if (isStrict(terrain)) continue;
    const worldSide = (i + rot) % 6;
    const [dq, dr] = DIRS[worldSide];
    const adjacent = board.get(q + dq, r + dr);
    if (!adjacent || adjacent.edges[opposite(worldSide)] !== terrain) continue;
    matches[terrain]++;
    if (here !== undefined && levelOf!(adjacent.q, adjacent.r) !== here) continue;
    const pair = (def.seed ^ adjacent.def.seed) >>> 0;
    let rim = (0.12 + MASS[terrain] * 0.6) * (0.9 + (0.2 * (pair % 191)) / 190);
    // No Relevo a divisa também sobe com a média dos níveis lógicos dos dois lados (simétrica: a vizinha lê os mesmos dois números).
    const nb = adjacent.heights?.[opposite(worldSide)];
    if (levels && nb !== undefined) rim += (LOGIC_RISE * (levels[i] + nb)) / 2;
    profile.rims[i] = rim;
  }
  profile.stage = Math.min(3, Math.max(...matches));
  for (let i = 0; i < 6; i++) {
    const t = def.edges[i];
    if (!isStrict(t)) profile.shoulders[i] += Math.min(3, matches[t]) * RISE[t];
  }
  return profile;
}

/** A peça não tem relevo nenhum (só rio e trilho): a malha fica a de sempre. */
export function hillFlat(p: HillProfile) {
  // No relevo suave a cota pode ser negativa (platô acima do campo): plano só quando é tudo zero.
  if (p.corners) return [...p.corners, ...p.rims, p.center!, p.bump!].every((v) => Math.abs(v) < 1e-9);
  return p.shoulders.every((v) => v <= 0) && p.rims.every((v) => v <= 0);
}

// ----- Relevo suave (D59) -----
// O relevo de antes era uma almofada por peça: o chão descia ao nível 0 em toda borda sem encaixe igual e em TODO canto, então
// cada hexágono lia como um morrinho isolado, com bancadas em todo lugar. Aqui o chão é um campo só por cima do tabuleiro:
//  1. cada borda de cada peça tem uma altura própria (`softEdge`): metade a média da peça, metade o terreno da borda (prado e
//     cultivo baixos e iguais, então formam planície; mata e vila sobem; rio no fundo), mais o nível da casa (entre platôs da
//     semente a terra sobe em encosta; só o rio, preso ao platô, mostra o degrau e a cachoeira) e, no Relevo e na Terra, o
//     nível lógico da borda;
//  2. o meio de cada borda é a média dos dois lados, e cada canto é a média das peças que se tocam nele (até 3): a emenda casa
//     ponto a ponto e o canto é o mesmo para as três peças;
//  3. dentro da peça, o chão vai do meio (`center`) ao perfil da borda por r² (r = distância hexagonal ao centro): com o meio da
//     borda na média dos dois meios, a inclinação também casa na emenda. A mata ganha um morro no miolo (`bump`, maior com os
//     encaixes de mata), que some antes da borda.
// Só peças vizinhas entram na conta (a altura de uma borda depende só da própria peça), então refazer a peça nova e as 6 vizinhas
// a cada jogada chega ao mesmo estado da reconstrução, em qualquer ordem.

/** Altura própria de cada terreno (índice = `T`) no relevo suave: prado e cultivo iguais (planície), mata e vila acima, rio no fundo. */
export const SOFT_MASS: readonly number[] = [0.05, 0.24, 0.05, 0.12, 0, 0.05];
/** Altura de cada nível de platô da semente (`levelAt`), que no relevo suave vira colina. */
export const SOFT_LEVEL = 0.3;
/** Altura de cada nível lógico da borda (Relevo e Terra). */
export const SOFT_LOGIC = 0.07;
/** Morro do miolo das peças de mata: a base, e o que cada encaixe de mata soma (até 3). */
const SOFT_BUMP = [0.1, 0.04] as const;
const SQRT3 = Math.sqrt(3);

interface SoftTile {
  edges: readonly T[];
  heights?: readonly number[];
  level: number;
  /** Ondulado da casa (D60, temas sem platô), já em altura e já abrandado pelo rio e pela via da peça. */
  swell: number;
}

/** Quanto o rio e a via abaixam o ondulado da peça (por borda estrita, de 6): os vales seguem a água. */
const SWELL_STRICT = 0.5;

function softSwell(edges: readonly T[], raw: number) {
  if (!raw) return 0;
  return raw * (1 - (SWELL_STRICT * edges.filter(isStrict).length) / 6);
}

/** Altura da borda de mundo `w` de uma peça (arestas e níveis lógicos em orientação de mundo). */
function softEdge(tile: SoftTile, w: number) {
  let own = 0;
  for (const t of tile.edges) own += SOFT_MASS[t];
  return SOFT_LEVEL * tile.level + tile.swell + 0.5 * (own / 6) + 0.5 * SOFT_MASS[tile.edges[w]] + SOFT_LOGIC * (tile.heights?.[w] ?? 0);
}

/**
 * Perfil suave da peça `def` em (q, r) com giro `rot`, dadas as vizinhas assentadas (o fantasma e a prévia também). `levelOf`
 * (opcional): o nível de platô da semente de cada casa, que entra como altura. Sem `at`, a mão: só a própria peça.
 *
 * Platôs da semente: a peça continua levantada `lift` por nível (a água, o leito e a via ficam na altura do platô, então a
 * cachoeira e a escarpa voltam onde o rio troca de nível), e o perfil sai em cota LOCAL, a do campo menos o levantamento da
 * própria peça. A terra pode ficar abaixo do pé da peça (cota negativa): entre dois platôs a encosta de terra atravessa a
 * divisa como no resto do campo, e só o rio e a via, presos ao platô, mostram o degrau.
 */
export function softHill(board: Board | null, def: TileDef, at?: { q: number; r: number; rot: number }, levelOf?: (q: number, r: number) => number, lift = SOFT_LEVEL, swellOf?: (q: number, r: number) => number): HillProfile {
  const rot = at?.rot ?? 0;
  const edgesW = rotateEdges(def.edges, rot);
  const placed = at && board?.get(at.q, at.r);
  const heightsW = board?.rules.relief ? (placed && placed.def === def ? placed.heights : board.heightsOf(def, rot)) : undefined;
  const own: SoftTile = { edges: edgesW, heights: heightsW, level: at && levelOf ? levelOf(at.q, at.r) : 0, swell: at && swellOf ? softSwell(def.edges, swellOf(at.q, at.r)) : 0 };
  const nbOf = (w: number): SoftTile | undefined => {
    if (!at || !board) return undefined;
    const n = board.get(at.q + DIRS[w][0], at.r + DIRS[w][1]);
    return n && { edges: n.edges, heights: board.rules.relief ? n.heights : undefined, level: levelOf ? levelOf(n.q, n.r) : 0, swell: swellOf ? softSwell(n.edges, swellOf(n.q, n.r)) : 0 };
  };
  const nbs = [0, 1, 2, 3, 4, 5].map(nbOf);
  const rims = [0, 0, 0, 0, 0, 0], corners = [0, 0, 0, 0, 0, 0];
  let center = 0;
  for (let i = 0; i < 6; i++) {
    const w = (i + rot) % 6;
    const mine = softEdge(own, w);
    center += mine / 6;
    const nb = nbs[w];
    // Rio e trilho seguem no fundo do vale na divisa (o leito e a via cortam o resto).
    rims[i] = isStrict(def.edges[i]) ? 0 : nb ? (mine + softEdge(nb, opposite(w))) / 2 : mine;
    // Canto i: entre a borda i - 1 e a borda i; as vizinhas do outro lado delas (A e B) se tocam pela borda (wa + 2) de A.
    const wa = (i + 5 + rot) % 6, wb = w;
    let sum = (softEdge(own, wa) + softEdge(own, wb)) / 2, n = 1;
    const A = nbs[wa], B = nbs[wb];
    if (A) (sum += (softEdge(A, opposite(wa)) + softEdge(A, (wa + 2) % 6)) / 2), n++;
    if (B) (sum += (softEdge(B, opposite(wb)) + softEdge(B, (wa + 5) % 6)) / 2), n++;
    corners[i] = sum / n;
  }
  // Patamar (encaixes iguais) e o morro da mata: só o miolo, a borda não sente.
  const matches = [0, 0, 0, 0];
  for (let i = 0; i < 6; i++) {
    const t = def.edges[i], w = (i + rot) % 6;
    if (!isStrict(t) && nbs[w]?.edges[opposite(w)] === t) matches[t]++;
  }
  const forest = def.edges.filter((t) => t === T.Forest).length / 6;
  const bump = forest * forest * (SOFT_BUMP[0] + SOFT_BUMP[1] * Math.min(3, matches[T.Forest]));
  // Cota local: tira o levantamento do platô da própria peça (rio e trilho já estão em 0, na altura do platô).
  const base = lift * own.level;
  if (base) {
    for (let i = 0; i < 6; i++) {
      corners[i] -= base;
      if (!isStrict(def.edges[i])) rims[i] -= base;
    }
    center -= base;
  }
  const peak = Math.max(center + bump, ...corners);
  return {
    landform: peak < 0.24 ? 'Várzea' : def.edges.some(isStrict) ? 'Encosta' : 'Colina',
    stage: Math.min(3, Math.max(...matches)),
    shoulders: [center, center, center, center, center, center],
    rims,
    corners,
    center,
    bump,
    seamed: def.edges.map((_, i) => !!nbs[(i + rot) % 6]),
  };
}

/** Cota do meio de uma peça no relevo suave (a mesma do `center` de `softHill`, com o platô e o ondulado dentro). */
export function softMiddle(tile: { edges: readonly T[]; heights?: readonly number[] }, level: number, swell: number) {
  let sum = 0;
  const own: SoftTile = { edges: tile.edges, heights: tile.heights, level, swell: softSwell(tile.edges, swell) };
  for (let w = 0; w < 6; w++) sum += softEdge(own, w);
  return sum / 6;
}

/** Arrozal em patamares (`Theme.paddyFields.steps`): a encosta começa a virar degraus na primeira inclinação e é toda em degraus na segunda. */
const STEP_SLOPE = [0.08, 0.16] as const;
export const stepStrength = (slope: number) => ease(STEP_SLOPE[0], STEP_SLOPE[1], slope);

/** Quantas bordas de lavoura seguidas há no trecho de cada borda (0 fora da lavoura). */
export function fieldRuns(edges: readonly T[]): number[] {
  return edges.map((t, i) => {
    if (t !== T.Field) return 0;
    let run = 1;
    for (let k = 1; k < 6 && edges[(i + k) % 6] === T.Field; k++) run++;
    for (let k = 1; k < 6 && edges[(i + 6 - k) % 6] === T.Field; k++) run++;
    return Math.min(6, run);
  });
}

/** Acima desta força a divisa inteira entre dois arrozais é em degraus: sem comporta, com a água vertendo de um ao outro. */
export const STEP_SEAM = 0.5;

/** Força dos patamares do arrozal na divisa da peça (orientação de origem): o meio de cada borda e cada canto (o `k` abre a borda `k`). */
export interface StepSeams {
  /** Setores com campo que chegue para os degraus: num retalho pequeno, um degrau solto lê como caco no chão. */
  wide: boolean[];
  edges: number[];
  corners: number[];
}

/**
 * Os patamares atravessam a emenda entre dois arrozais: a força ali sai só das cotas do meio das peças que se tocam (`mid`, a daqui; `nbs`, a
 * das vizinhas de mundo, `undefined` onde a divisa não é de arrozal com arrozal), então é a mesma dos dois lados e nos três do canto.
 * `round[k]`: as vizinhas `k - 1` e `k` também se encostam por arrozal. `runs`: o `fieldRuns` da peça. O campo é largo com três bordas
 * seguidas, ou com duas que continuam em duas ou mais da vizinha (`nbs` só traz divisa assim).
 */
export function stepSeams(mid: number, runs: readonly number[], nbs: readonly (number | undefined)[], round: readonly boolean[]): StepSeams {
  // O perfil da peça vai por r²: na divisa a encosta tem o dobro da inclinação média entre os dois meios.
  const edges = nbs.map((n) => (n === undefined ? 0 : stepStrength(Math.abs(n - mid) / INR)));
  const corners = nbs.map((b, k) => {
    const a = nbs[(k + 5) % 6];
    if (a === undefined || b === undefined || !round[k]) return 0;
    const u = a - mid, v = b - mid;
    return stepStrength((2 / (SQRT3 * INR)) * Math.sqrt(Math.max(0, u * u + v * v - u * v)));
  });
  const joined = (i: number) => nbs[i] !== undefined;
  const wide = runs.map((run, i) => run > 2 || (run === 2 && (joined(i) || joined((i + (runs[(i + 1) % 6] ? 1 : 5)) % 6))));
  return { wide, edges, corners };
}

/** Altura do relevo suave no ponto local (x, z) da peça (orientação de origem). */
function softHeight(p: HillProfile, x: number, z: number) {
  let edge = 0, projection = -Infinity;
  for (let i = 0; i < 6; i++) {
    const dot = x * NORMAL[i][0] + z * NORMAL[i][1];
    if (dot > projection) {
      projection = dot;
      edge = i;
    }
  }
  const r = Math.min(1, Math.max(0, projection / INR)), r2 = r * r;
  const C = p.center!, bump = p.bump! * (1 - r2) * (1 - r2);
  if (projection <= 1e-9) return C + bump;
  const [nx, nz] = NORMAL[edge];
  // Posição ao longo da borda (projeção radial): -1 no canto `edge`, +1 no canto seguinte, igual nas duas peças de uma emenda.
  const s = Math.max(-1, Math.min(1, ((z * nx - x * nz) * SQRT3) / projection));
  const a = p.corners![edge], b = p.corners![(edge + 1) % 6], m = p.rims[edge];
  const P = m + ((b - a) / 2) * s + ((a + b) / 2 - m) * s * s;
  return C + (P - C) * r2 + bump;
}

/**
 * O centro recebe a mistura dos ombros. A aproximação da divisa converge para um único perfil transversal, com derivada nula
 * nas quinas e no encontro entre peças. (x, z) em coordenadas locais da peça, na orientação de origem.
 */
export function hillHeight(profile: HillProfile, x: number, z: number) {
  if (profile.corners) return softHeight(profile, x, z);
  let edge = 0, projection = -Infinity, sum = 0, weights = 0;
  for (let i = 0; i < 6; i++) {
    const [nx, nz] = NORMAL[i];
    const dot = x * nx + z * nz;
    if (dot > projection) {
      projection = dot;
      edge = i;
    }
    const dx = x - 0.64 * nx, dz = z - 0.64 * nz;
    const proximity = Math.max(0, 1 - (dx * dx + dz * dz) / 1.42);
    const weight = proximity * proximity * proximity;
    sum += weight * profile.shoulders[i];
    weights += weight;
  }
  // A pequena bancada acompanha a curva de nível. Esta curva é contínua e monótona.
  const raw = sum / weights;
  const band = Math.floor(raw / BAND), phase = raw / BAND - band;
  // Patamar plano e degrau curto: a faixa sobe quase toda numa subida estreita (o muro de arrimo), o resto é plano.
  const inner = BAND * (band + 0.04 * phase + 0.96 * ease(0.38, 0.62, phase));
  const radius = Math.max(0, projection / INR);
  const [nx, nz] = NORMAL[edge];
  // No miolo, a largura acompanha o setor triangular. Na divisa, ela fica fixa no espaço para que se possa cruzar o ombro sem
  // uma dobra entre os hexágonos.
  const breadth = radius + (1 - radius) * ease(0.8, 1, radius);
  const across = radius > 0 ? Math.abs(z * nx - x * nz) / (0.5 * breadth) : 0;
  const rim = profile.rims[edge] * (1 - ease(0.38, 0.8, across));
  const boundary = ease(0.56, 1, radius);
  return inner * (1 - boundary) + rim * boundary;
}

/**
 * Quanto o ponto está na subida entre duas bancadas (0 no patamar, 1 no meio do degrau): o desenho tinge essa faixa com a cor da
 * parede do tema, como um muro de arrimo baixo. Só olha o miolo da peça (na divisa a bancada some).
 */
export function hillRiser(profile: HillProfile, x: number, z: number) {
  if (profile.corners) return 0;
  let sum = 0, weights = 0, projection = -Infinity;
  for (let i = 0; i < 6; i++) {
    const [nx, nz] = NORMAL[i];
    projection = Math.max(projection, x * nx + z * nz);
    const dx = x - 0.64 * nx, dz = z - 0.64 * nz;
    const proximity = Math.max(0, 1 - (dx * dx + dz * dz) / 1.42);
    const weight = proximity * proximity * proximity;
    sum += weight * profile.shoulders[i];
    weights += weight;
  }
  const raw = sum / weights;
  if (raw < BAND * 0.5) return 0;
  const phase = raw / BAND - Math.floor(raw / BAND);
  const e = ease(0.38, 0.62, phase);
  return Math.min(1, 5 * e * (1 - e)) * (1 - ease(0.7, 0.95, Math.max(0, projection) / INR));
}

/** Identifica o perfil: duas peças com a mesma assinatura têm o mesmo chão (o mundo só refaz a peça quando ela muda). */
export function hillSignature(profile: HillProfile | undefined) {
  if (!profile) return '';
  const base = `${profile.shoulders.map((v) => v.toFixed(4)).join(',')}/${profile.rims.map((v) => v.toFixed(4)).join(',')}`;
  return profile.corners ? `${base}/${profile.corners.map((v) => v.toFixed(4)).join(',')}/${profile.bump!.toFixed(4)}/${profile.seamed?.map(Number).join('') ?? ''}` : base;
}
