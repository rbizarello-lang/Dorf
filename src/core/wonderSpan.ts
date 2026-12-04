import type { Board, Placed } from './board';
import { DIRS, hexDistance, hexToWorld } from './hex';
import { T } from './tiles';

/**
 * Maravilha que atravessa o terreno (`Theme.wonder.span`, o viaduto dos Alpes): a regra continua a mesma (o canteiro é UMA peça,
 * a primeira de vila na última era, e a obra cresce uma etapa por jogada), mas o desenho sai do canteiro e passa por cima das
 * peças vizinhas até uma ponta mais adiante, escolhidas pelo terreno: o vale entre dois altos, o rio no meio, a mata na encosta
 * onde a via entra no túnel. Só aparência: nada disto vai para o save nem para a pontuação.
 *
 * Só entram peças postas ANTES do canteiro (`index` menor): elas já estavam no mapa quando a obra começou, então a escolha não
 * depende do que vem depois, e o replay, o desfazer e a reconstrução saem iguais (a mesma partida dá sempre a mesma travessia).
 */
export interface WonderSpan {
  /** Peças por onde a obra passa, do canteiro (a primeira) à ponta (a última). */
  cells: Placed[];
  /** Direção do canteiro para a ponta (índice em `DIRS`). */
  dir: number;
  /** Para que lado a via faz a curva: 1 ou -1 (da semente do canteiro). */
  bend: 1 | -1;
  /**
   * A montanha do túnel além da ponta: até duas peças mais velhas que o canteiro, encostadas na ponta do lado de lá (a direção do vão e
   * as duas vizinhas dela), de prado ou de mata só, por onde a serra continua em espinhaços de rocha e mata. Vazia se não houver.
   */
  mount: Placed[];
}

/** Pesos da escolha do vão. A conta é em níveis de altura (`levelOf`, 0 a 2) e em bordas de terreno. */
const SPAN_SCORE = {
  /** O vão de três peças (canteiro, meio e ponta) vale mais que o de duas: a obra fica do tamanho de uma maravilha. */
  long: 1.4,
  /** Por nível que o meio fica abaixo das duas pontas (o vale). */
  valley: 1.6,
  /** Por nível que o meio fica ACIMA da ponta mais baixa: o viaduto entraria no morro. */
  hill: 2,
  /** Rio no meio do vão (ou na emenda, no vão curto). */
  river: 1,
  riverSeam: 0.6,
  /** Por nível de diferença entre o canteiro e a ponta: a via quase não sobe. */
  climb: 1,
  /** Por borda de vila no meio e na ponta (os pilares e a rocha do túnel tirariam casas). */
  village: 0.35,
  /** Por borda de mata na ponta: a via entra no túnel por uma encosta de mata. */
  forest: 0.12,
  /** Ponta que é quase toda água (lago): a rocha do túnel ficaria no meio dele. */
  lake: 0.8,
  /** A montanha além da ponta: por borda de mata e por nível de altura da peça (a serra continua pelo alto e pela mata). */
  mountForest: 0.3,
  mountLevel: 0.5,
} as const;

/** Peças por onde a montanha do túnel continua além da ponta, no máximo. */
const MOUNT_MAX = 2;

const count = (p: Placed, t: T) => p.edges.filter((e) => e === t).length;

/**
 * A obra de paisagem não passa pelo que quem joga conquistou: o Centro da vila (a primeira peça), o marco de era, o sítio, a nascente, a
 * peça especial e o canteiro. Tudo isso é decidido quando a peça pousa e não muda depois, então a obra não pula.
 */
const spanFree = (p: Placed) => p.index !== 0 && p.eraMark === undefined && !p.site && !p.wonder && !p.spring && !p.def.special;

/** Desempate estável entre vãos de mesma nota (da semente do canteiro, nunca de `Math.random`). */
function jitter(seed: number, d: number, long: boolean): number {
  let h = (seed ^ Math.imul(d + 1, 0x9e3779b1) ^ (long ? 0x85ebca6b : 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * O vão do viaduto: das 6 direções, o de três peças em linha reta (canteiro, meio, ponta) ou, sem ele, o de duas (canteiro e
 * vizinha), o de maior nota. Devolve null sem canteiro. O canteiro sempre tem ao menos uma vizinha mais velha (a jogada exige
 * vizinha), então sempre há um vão.
 */
export function viaductSpan(board: Board, levelOf: (q: number, r: number) => number, skip?: (p: Placed) => boolean): WonderSpan | null {
  const w = board.wonder;
  if (!w) return null;
  const C = w.tile;
  const older = (q: number, r: number) => {
    const p = board.get(q, r);
    return p && p.index < C.index ? p : null;
  };
  const lc = levelOf(C.q, C.r);
  let best: { score: number; cells: Placed[]; dir: number } | null = null;
  for (let d = 0; d < 6; d++) {
    const [dq, dr] = DIRS[d];
    const M = older(C.q + dq, C.r + dr);
    if (!M) continue;
    const far = older(C.q + 2 * dq, C.r + 2 * dr);
    for (const cells of far ? [[C, M, far], [C, M]] : [[C, M]]) {
      const tip = cells[cells.length - 1], long = cells.length === 3;
      const lt = levelOf(tip.q, tip.r);
      let s = 0;
      if (long) {
        const lm = levelOf(M.q, M.r);
        const v = Math.min(lc, lt) - lm;
        s += SPAN_SCORE.long + (v > 0 ? SPAN_SCORE.valley * v : -SPAN_SCORE.hill * -v);
        if (count(M, T.Water)) s += SPAN_SCORE.river;
        s -= SPAN_SCORE.village * count(M, T.Village);
      } else if (C.edges[d] === T.Water) s += SPAN_SCORE.riverSeam;
      s -= SPAN_SCORE.climb * Math.abs(lc - lt);
      s -= SPAN_SCORE.village * count(tip, T.Village);
      s += SPAN_SCORE.forest * count(tip, T.Forest);
      if (count(tip, T.Water) >= 3) s -= SPAN_SCORE.lake;
      s += jitter(C.def.seed, d, long) * 1e-3;
      if (!best || s > best.score) best = { score: s, cells, dir: d };
    }
  }
  if (!best) return null;
  // A montanha do túnel continua além da ponta pelas peças mais velhas de prado e de mata (só terreno aberto: nada de vila, lavoura,
  // água ou via, que a serra cobriria), nunca pelo que foi conquistado (`spanFree`) nem pela peça que `skip` tira (o kit de um segredo).
  const tip = best.cells[best.cells.length - 1];
  const wild = (p: Placed) => p.edges.every((e) => e === T.Grass || e === T.Forest);
  const mount = [-1, 0, 1]
    .map((t) => {
      const e = (best.dir + t + 6) % 6, p = older(tip.q + DIRS[e][0], tip.r + DIRS[e][1]);
      if (!p || best.cells.includes(p) || !wild(p) || !spanFree(p) || skip?.(p)) return null;
      return { p, score: SPAN_SCORE.mountForest * count(p, T.Forest) + SPAN_SCORE.mountLevel * levelOf(p.q, p.r) + jitter(C.def.seed, e, true) * 1e-3 };
    })
    .filter((m): m is { p: Placed; score: number } => !!m)
    .sort((a, b) => b.score - a.score)
    .slice(0, MOUNT_MAX)
    .map((m) => m.p);
  return { cells: best.cells, dir: best.dir, bend: (C.def.seed >>> 3) & 1 ? 1 : -1, mount };
}

/**
 * Medidas da planta do viaduto, no mundo (a altura é do render, que lê o chão). A via vai do meio do canteiro ao meio da ponta numa
 * curva suave (a do Landwasser tem 100 m de raio): `at(t)`, com t de 0 (canteiro) a 1 (ponta). O comprimento ao longo da via é
 * `s = t · len` (a curva é rasa: a diferença fica abaixo de 1%).
 */
export const VIADUCT = {
  /** Flecha da curva, por unidade de comprimento do vão. */
  sag: 0.055,
  /** O terrapleno da estação no canteiro: de `back` atrás do meio da peça até `front` à frente dele (s). */
  back: 0.2,
  front: 0.36,
  /** Boca do túnel: `portal` antes do meio da ponta (s). A rocha fica em volta do meio da ponta. */
  portal: 0.17,
  /** A rocha do túnel: centro a `crag` à frente do meio da ponta, meio comprimento ao longo da via e meia largura. */
  crag: 0.04,
  cragAlong: 0.25,
  cragAcross: 0.33,
  /**
   * A montanha da ponta: o maciço atrás da boca, com o centro a `mountBack` além do meio da ponta e o raio do que sai (`mountR`, dentro
   * da peça); nas peças de além (`WonderSpan.mount`), o espinhaço no meio delas (`ridgeR`) e a sela de cada lado da emenda com a ponta
   * (`saddle`, a `saddleAt` do meio de cada peça), para a mata da emenda não furar a encosta.
   */
  mountBack: 0.2,
  mountR: 0.64,
  ridgeR: 0.55,
  saddle: 0.3,
  saddleAt: 0.45,
  /** Vão de um arco (distância entre pilares) desejado. */
  bay: 0.34,
  /** Raio do que sai de baixo da obra: em volta de cada pilar e ao longo da via (as copas e as casas tocariam o tabuleiro). */
  keepPier: 0.1,
  keepDeck: 0.1,
  /**
   * Na última peça a faixa é mais larga (`keepHill`, a partir de `hillFrom` antes do meio da ponta): quando a ponta é um morro, a via
   * entra no túnel antes do meio dela (`ViaductPlan` com `portal` ajustado pelo chão) e a rocha cobre o caminho até lá.
   */
  keepHill: 0.26,
  hillFrom: 0.75,
} as const;

export interface ViaductPlan {
  /** Comprimento do vão (do meio do canteiro ao meio da ponta). */
  len: number;
  /** Ponto da via no mundo, com t de 0 a 1 (fora da faixa a reta continua, para o terrapleno e o túnel). */
  at(t: number): [number, number];
  /** Rumo da via em t (radianos, atan2 de z por x). */
  heading(t: number): number;
  /** Onde começa a ponte (fim do terrapleno) e a boca do túnel, em s. */
  start: number;
  portal: number;
  /** Os pilares de dentro (s), do canteiro para a ponta. Os arcos ficam entre `start`, os pilares e `portal`. */
  piers: number[];
  /** Centro da rocha do túnel (s). */
  crag: number;
  /** O meio de cada peça por onde a montanha continua além da ponta (`WonderSpan.mount`), no mundo. */
  ridges: [number, number][];
  /** Círculos [x, z, raio] do mundo onde a decoração das peças sai (pilares, via e rocha). */
  keep: [number, number, number][];
}

/**
 * A planta do viaduto de um vão: pura, da posição das peças, da direção e da curva. `portal` (do render, pelo chão) adianta a boca do
 * túnel quando a via encontra o morro da ponta antes do lugar de sempre; os círculos de `keep` são sempre os da planta sem ajuste, então
 * o que sai das peças não depende do chão (a jogada e a reconstrução tiram o mesmo).
 */
export function viaductPlan(span: WonderSpan, portalAt?: number): ViaductPlan {
  const V = VIADUCT;
  const a = span.cells[0], b = span.cells[span.cells.length - 1];
  const A = hexToWorld(a.q, a.r), B = hexToWorld(b.q, b.r);
  const len = Math.hypot(B.x - A.x, B.z - A.z);
  const ux = (B.x - A.x) / len, uz = (B.z - A.z) / len, nx = -uz, nz = ux;
  const sag = V.sag * len * span.bend;
  const at = (t: number): [number, number] => {
    const o = t > 0 && t < 1 ? 4 * sag * t * (1 - t) : 0;
    return [A.x + ux * t * len + nx * o, A.z + uz * t * len + nz * o];
  };
  const heading = (t: number) => {
    const d = t > 0 && t < 1 ? (4 * sag * (1 - 2 * t)) / len : 0;
    return Math.atan2(uz + nz * d, ux + nx * d);
  };
  const start = V.front, full = len - V.portal;
  const portal = portalAt !== undefined && portalAt > start + 0.3 && portalAt < full ? portalAt : full;
  const arches = (p: number) => {
    const n = Math.max(3, Math.round((p - start) / V.bay));
    return Array.from({ length: n - 1 }, (_, i) => start + ((p - start) * (i + 1)) / n);
  };
  const piers = arches(portal);
  const crag = portal + V.portal + V.crag;
  const keep: [number, number, number][] = [];
  for (const s of arches(full)) keep.push([...at(s / len), V.keepPier]);
  const step = V.keepDeck, hill = len - V.hillFrom;
  for (let s = start - 0.1; s <= full; s += step) keep.push([...at(s / len), s < hill ? V.keepDeck : V.keepHill]);
  const [cx, cz] = at((len + V.crag) / len);
  keep.push([cx, cz, Math.max(V.cragAlong, V.cragAcross) + 0.02]);
  // A montanha da ponta e as peças de além, com as selas da emenda.
  keep.push([...at((len + V.mountBack) / len), V.mountR]);
  const ridges = span.mount.map((p): [number, number] => {
    const c = hexToWorld(p.q, p.r);
    return [c.x, c.z];
  });
  for (const [x, z] of ridges) {
    const dx = B.x - x, dz = B.z - z, l = Math.hypot(dx, dz);
    keep.push([x, z, V.ridgeR]);
    keep.push([x + (dx / l) * V.saddleAt, z + (dz / l) * V.saddleAt, V.saddle]);
    keep.push([B.x - (dx / l) * V.saddleAt, B.z - (dz / l) * V.saddleAt, V.saddle]);
  }
  return { len, at, heading, start, portal, piers, crag, ridges, keep };
}

/** Os círculos de `keep` que tocam a casa (q, r): o hexágono cabe no círculo de raio 1 em volta do meio da casa. */
export function keepIn(plan: { keep: [number, number, number][] }, q: number, r: number): [number, number, number][] {
  const o = hexToWorld(q, r);
  return plan.keep.filter(([x, z, rad]) => Math.hypot(x - o.x, z - o.z) < 1 + rad);
}

// ---------------------------------------------------------------- a muralha (`span: 'muralha'`)

/**
 * A Muralha do Oriente: a Torre de Porcelana fica no canteiro, como sempre, e a muralha é outra obra, que começa com ela mas noutro
 * lugar do mapa. A origem é a peça da passagem fortificada, de preferência num vale com estrada (o passo, como Juyongguan), e dela saem
 * um ou dois braços pelas peças vizinhas, procurando o alto: a crista dos morros, a mata, longe da vila e da água. Os braços viram até
 * 60° de uma peça para a outra, então a muralha serpenteia como a de verdade.
 *
 * Tabuleiro vivo: a escolha inicial só usa peças postas ANTES do canteiro; depois, cada peça que chega encostada na ponta de um braço
 * (em ordem de índice, até `WALL_ARM` peças por braço) estende a muralha, e uma peça encostada na passagem, do outro lado, abre o segundo
 * braço. É função do tabuleiro (as peças e o índice de cada uma), então a jogada, o replay e a reconstrução dão a mesma muralha.
 */
export interface WallSpan {
  /** A peça da passagem fortificada. */
  origin: Placed;
  /** Peças por onde a muralha passa: a origem primeiro, depois os braços, cada um da origem para fora. */
  cells: Placed[];
  /** Os braços (um ou dois), cada um da origem para fora (sem a origem). */
  arms: Placed[][];
  /** Quantas peças a muralha tinha quando começou (o resto veio com as peças que chegaram depois). */
  first: number;
  /** Lado de fora (o das ameias), da semente da origem: 1 = à esquerda de quem anda da ponta do 1º braço para a passagem. */
  side: 1 | -1;
  /** Semente da origem: o serpentear da muralha dentro das peças. */
  seed: number;
}

/** Pesos da escolha da muralha. A conta é em níveis de altura (`levelOf`, 0 a 2) e em bordas de terreno. */
const WALL_SCORE = {
  /** Por nível de altura de cada peça dos braços: a muralha procura a crista. */
  crest: 1.2,
  /** Por borda de mata ou de prado nos braços: a encosta aberta ou de mata, por onde ela corre. */
  forest: 0.16,
  meadow: 0.08,
  /** Por borda de vila e de lavoura nos braços (as casas e os arrozais sairiam do caminho). */
  village: 0.45,
  field: 0.15,
  /** Por borda de água, e a peça de lago (3 ou mais bordas): a muralha não fica de pé dentro dela. */
  water: 0.5,
  lake: 1.5,
  /** Por peça além da primeira em cada braço: a muralha comprida. */
  long: 0.55,
  /** Dois braços (a passagem fica no meio) e os dois em linha (180°). */
  pair: 1.3,
  straight: 0.25,
  /** A passagem: estrada na peça (o passo por onde ela atravessa a muralha), por nível que os braços sobem acima dela (o vale), e água ou vila nela. */
  road: 0.7,
  valley: 0.45,
  gateWater: 0.6,
  gateVillage: 0.12,
} as const;

/** Peças por braço, no máximo: a muralha cresce com as peças que chegam, até aqui. */
export const WALL_ARM = 3;

/** Nota de uma peça para os braços da muralha. */
function wallCell(p: Placed, level: number): number {
  const W = WALL_SCORE;
  const water = count(p, T.Water);
  return W.crest * level + W.forest * count(p, T.Forest) + W.meadow * count(p, T.Grass) - W.village * count(p, T.Village) - W.field * count(p, T.Field) - W.water * water - (water >= 3 ? W.lake : 0);
}

/** A peça que chega pode estender a muralha? Não a de lago nem a de vila quase inteira. */
const wallFits = (p: Placed) => count(p, T.Water) < 3 && count(p, T.Village) < 4;


/** Direção (índice em `DIRS`) de uma casa para a vizinha, ou -1. */
function dirTo(a: Placed, b: Placed): number {
  for (let d = 0; d < 6; d++) if (a.q + DIRS[d][0] === b.q && a.r + DIRS[d][1] === b.r) return d;
  return -1;
}

/**
 * A muralha: das peças postas antes do canteiro (menos o próprio canteiro, que é da torre), a origem e os braços de maior nota; depois,
 * as peças que chegaram depois do canteiro, em ordem, estendendo as pontas. Devolve null sem canteiro ou sem lugar (um mapa de uma
 * peça só, o canteiro, não tem muralha). `skip` tira outras peças, decididas também quando pousam (a do kit de um segredo, no `World`).
 */
export function wallSpan(board: Board, levelOf: (q: number, r: number) => number, skip?: (p: Placed) => boolean): WallSpan | null {
  const w = board.wonder;
  if (!w) return null;
  const C = w.tile;
  const free = (p: Placed) => spanFree(p) && !skip?.(p);
  const old = (q: number, r: number) => {
    const p = board.get(q, r);
    return p && p.index < C.index && p !== C && free(p) ? p : null;
  };
  const apart = (a: Placed[], b: Placed[]) => a.every((x) => b.every((y) => hexDistance(x.q, x.r, y.q, y.r) >= 2));
  let best: { score: number; origin: Placed; arms: Placed[][] } | null = null;
  for (const O of board.list) {
    if (O.index >= C.index || O === C || !free(O)) continue;
    const lo = levelOf(O.q, O.r);
    const arms: { cells: Placed[]; d: number; score: number; key: number }[] = [];
    for (let d = 0; d < 6; d++) {
      const A = old(O.q + DIRS[d][0], O.r + DIRS[d][1]);
      if (!A) continue;
      const la = levelOf(A.q, A.r), sa = wallCell(A, la) + WALL_SCORE.valley * (la - lo);
      arms.push({ cells: [A], d, score: sa, key: d * 4 });
      for (const t of [-1, 0, 1]) {
        const e = (d + t + 6) % 6, B = old(A.q + DIRS[e][0], A.r + DIRS[e][1]);
        if (B && B !== O && hexDistance(B.q, B.r, O.q, O.r) === 2) arms.push({ cells: [A, B], d, score: sa + wallCell(B, levelOf(B.q, B.r)) + WALL_SCORE.long, key: d * 4 + t + 2 });
      }
    }
    if (!arms.length) continue;
    const gate = (count(O, T.Rail) ? WALL_SCORE.road : 0) - WALL_SCORE.gateWater * count(O, T.Water) - WALL_SCORE.gateVillage * count(O, T.Village);
    const seed = O.def.seed;
    for (let i = 0; i < arms.length; i++) {
      const a = arms[i];
      const one = gate + a.score + jitter(seed, a.key, false) * 1e-3;
      if (!best || one > best.score) best = { score: one, origin: O, arms: [a.cells] };
      for (let j = i + 1; j < arms.length; j++) {
        const b = arms[j], turn = (b.d - a.d + 6) % 6;
        if (turn < 2 || turn > 4 || !apart(a.cells, b.cells)) continue;
        const s = gate + a.score + b.score + WALL_SCORE.pair + (turn === 3 ? WALL_SCORE.straight : 0) + jitter(seed, a.key * 32 + b.key, true) * 1e-3;
        if (s > best.score) best = { score: s, origin: O, arms: [a.cells, b.cells] };
      }
    }
  }
  if (!best) return null;
  const O = best.origin;
  const arms = best.arms.map((a) => [...a]);
  const first = 1 + arms.flat().length;
  // O tabuleiro vivo: as peças que chegaram depois do canteiro, na ordem, estendem as pontas ou abrem o segundo braço.
  const inWall = (p: Placed) => p === O || arms.some((a) => a.includes(p));
  for (const p of board.list) {
    if (p.index <= C.index || inWall(p) || !wallFits(p) || !free(p)) continue;
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i], tip = arm[arm.length - 1], prev = arm.length > 1 ? arm[arm.length - 2] : O;
      if (arm.length >= WALL_ARM) continue;
      const d = dirTo(tip, p), back = dirTo(prev, tip);
      if (d < 0 || ![0, 1, 5].includes((d - back + 6) % 6)) continue;
      const rest = [O, ...arms.flatMap((a) => a.filter((c) => c !== tip))];
      if (!apart([p], rest)) continue;
      arm.push(p);
      break;
    }
    if (inWall(p) || arms.length !== 1) continue;
    const d = dirTo(O, p), d0 = dirTo(O, arms[0][0]), turn = (d - d0 + 6) % 6;
    if (d >= 0 && turn >= 2 && turn <= 4 && apart([p], arms[0])) arms.push([p]);
  }
  return { origin: O, cells: [O, ...arms.flat()], arms, first, side: (O.def.seed >>> 5) & 1 ? 1 : -1, seed: O.def.seed };
}

/** Medidas da planta da muralha, no mundo (a altura é do render, que lê o chão). */
const WALL = {
  /** O quanto o caminho serpenteia de través dentro de cada peça e quanto a ponta passa do meio da última peça. */
  wobble: 0.24,
  tip: 0.42,
  /** No braço único, o toco de muro do outro lado da passagem. */
  stub: 0.34,
  /** Passo da amostragem do caminho e o espaço entre torres de vigia, contado da passagem (fixo: a torre não muda de lugar quando a muralha cresce). */
  step: 0.05,
  tower: 0.72,
  /** Nenhuma torre a menos disto da passagem nem da torre da ponta. */
  gateGap: 0.34,
  endGap: 0.36,
  /** Raio do que sai de perto da muralha (copas e casas tocariam o muro), das torres e da passagem. */
  keepWall: 0.18,
  keepTower: 0.19,
  keepGate: 0.36,
} as const;

export interface WallPlan {
  /** Pontos do caminho no mundo, amostrados de ~`WALL.step` em ~`WALL.step`, de uma ponta à outra. */
  pts: [number, number][];
  /** Comprimento acumulado em cada ponto (s) e o total. */
  s: number[];
  len: number;
  /** Onde fica a passagem fortificada (s) e se as pontas são torres (no braço único a ponta da frente é o toco depois da passagem). */
  gate: number;
  ends: [boolean, boolean];
  /** As torres de vigia (s), de uma ponta à outra, sem a passagem; as das pontas incluídas. */
  towers: number[];
  /** Lado de fora (o das ameias): 1 = à esquerda de quem anda no sentido de s. */
  side: 1 | -1;
  /** Ponto e rumo (radianos, atan2 de z por x) do caminho em s. */
  at(s: number): [number, number];
  heading(s: number): number;
  /** Círculos [x, z, raio] do mundo onde a decoração das peças sai. */
  keep: [number, number, number][];
}

/** Um número de 0 a 1 da semente e de um índice (o serpentear de cada peça), nunca de `Math.random`. */
const wob = (seed: number, i: number) => jitter(seed, i + 7, true);

/**
 * A planta da muralha: pura, da posição das peças dos braços e da semente da origem. O caminho passa pela passagem (o meio da origem) e
 * pelo meio de cada peça dos braços, deslocado de través pela semente (o deslocamento de cada peça só depende da posição dela no braço,
 * então a muralha que cresce não muda o que já estava), numa curva suave (Catmull-Rom), e termina numa torre um pouco além do meio da
 * última peça. As torres ficam a passo fixo a partir da passagem.
 */
export function wallPlan(span: WallSpan): WallPlan {
  const V = WALL;
  const O = hexToWorld(span.origin.q, span.origin.r);
  const unit = (x: number, z: number): [number, number] => {
    const l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  };
  /** Os pontos de um braço, da passagem para fora: o meio de cada peça deslocado de través e a ponta adiante. */
  const armPts = (arm: Placed[], ai: number): [number, number][] => {
    const out: [number, number][] = [];
    let px = O.x, pz = O.z;
    arm.forEach((p, i) => {
      const c = hexToWorld(p.q, p.r), [dx, dz] = unit(c.x - px, c.z - pz), o = (wob(span.seed, ai * 8 + i) * 2 - 1) * V.wobble;
      out.push([c.x - dz * o, c.z + dx * o]);
      px = c.x;
      pz = c.z;
    });
    const last = hexToWorld(arm[arm.length - 1].q, arm[arm.length - 1].r);
    const prev = arm.length > 1 ? hexToWorld(arm[arm.length - 2].q, arm[arm.length - 2].r) : O;
    const [dx, dz] = unit(last.x - prev.x, last.z - prev.z), [lx, lz] = out[out.length - 1];
    out.push([lx + dx * V.tip, lz + dz * V.tip]);
    return out;
  };
  // O caminho vai sempre da ponta do 1º braço para a passagem (e dela para a ponta do 2º): o lado de fora não troca quando o segundo
  // braço nasce. No braço único, um toco curto passa da passagem (o muro não acaba na face dela).
  const a = armPts(span.arms[0], 0).reverse();
  const two = span.arms.length === 2;
  const [ux, uz] = unit(O.x - a[a.length - 1][0], O.z - a[a.length - 1][1]);
  const ctrl: [number, number][] = [...a, [O.x, O.z], ...(two ? armPts(span.arms[1], 1) : [[O.x + ux * V.stub, O.z + uz * V.stub] as [number, number]])];
  const gi = a.length;
  // Catmull-Rom pelos pontos de controle, com as pontas repetidas; cada trecho em passos de ~`step`.
  const pts: [number, number][] = [];
  let gateIdx = 0;
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / V.step));
    if (i === gi) gateIdx = pts.length;
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      const f = (a0: number, a1: number, a2: number, a3: number) => 0.5 * (2 * a1 + (-a0 + a2) * t + (2 * a0 - 5 * a1 + 4 * a2 - a3) * t2 + (-a0 + 3 * a1 - 3 * a2 + a3) * t3);
      pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  pts.push(ctrl[ctrl.length - 1]);
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = s[s.length - 1], sg = s[gateIdx];
  const seek = (q: number) => {
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (s[m] <= q) lo = m;
      else hi = m;
    }
    return lo;
  };
  const at = (q: number): [number, number] => {
    const c = Math.min(len, Math.max(0, q)), i = Math.min(seek(c), pts.length - 2), f = (c - s[i]) / Math.max(1e-9, s[i + 1] - s[i]);
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
  };
  const heading = (q: number) => {
    const i = Math.min(seek(Math.min(len, Math.max(0, q))), pts.length - 2);
    return Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
  };
  // Torres a passo fixo da passagem para cada ponta, e a torre da ponta (sem uma colada nela).
  const run = (to: number) => {
    const L = Math.abs(to - sg), dir = Math.sign(to - sg), out: number[] = [];
    for (let d = V.gateGap + V.tower / 2; d < L - V.endGap; d += V.tower) out.push(sg + dir * d);
    out.push(to);
    return out;
  };
  const ends: [boolean, boolean] = [true, two];
  const towers = [...run(0).reverse(), ...(two ? run(len) : [])];
  const keep: [number, number, number][] = [];
  for (let q = 0; q <= len; q += 0.07) keep.push([...at(q), V.keepWall]);
  for (const t of towers) keep.push([...at(t), V.keepTower]);
  keep.push([...at(sg), V.keepGate]);
  return { pts, s, len, gate: sg, ends, towers, side: span.side, at, heading, keep };
}
