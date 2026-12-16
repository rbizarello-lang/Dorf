// Marco da vila (P8 da direção de arte): qual peça de cada vila grande leva o marco, o dominante que dá centro à vila. Só aparência: não
// entra na pontuação, no replay nem no save (sem SAVE_VERSION). Função pura do TABULEIRO FINAL, como a Paisagem viva (`living.ts`): o
// resultado não depende da ordem das jogadas nem da ordem da lista, então fantasma, peça pousada, replay, desfazer e carregar o save dão
// o mesmo marco (invariante 3). O protótipo da P8 escolhia a peça pela ordem das jogadas e por isso foi reescrito aqui.
//
// Regra (números em `VILLAGE_CORE`):
//   1. LIGAÇÃO. Duas peças vizinhas se ligam pela borda i quando a borda i de uma e a borda oposta da outra são vila.
//   2. VILA = grupo de peças ligadas assim (por peça, não por setor: uma peça com duas faixas de vila separadas junta as duas).
//      Tamanho = número de peças do grupo.
//   3. Vila com `minTiles` peças ou mais ganha UM marco. Candidatas: as peças dela com `minVillageEdges` bordas de vila ou mais (chão para
//      o marco) que o renderizador aceita (`canHost`, opcional). Sem candidata, a vila fica sem marco.
//   4. Vence a candidata com (a) mais bordas ligadas, depois (b) menor soma das distâncias até as peças da vila (a mais central), depois
//      (c) mais bordas de vila, depois (d) menor `tie(q, r)` (hash da posição, para o empate não puxar sempre para o mesmo lado), depois
//      (e) menor chave.
//   O marco PODE mudar de peça quando a vila cresce ou duas vilas se juntam: sem guardar história não há como fixá-lo, e guardar a
//   história seria depender da ordem das jogadas. O critério (a) só cresce com o tabuleiro, o que deixa a troca rara no miolo.
import { DIRS, hexDistance, hkey, opposite } from './hex';
import { T } from './tiles';

export const VILLAGE_CORE = {
  /** Peças mínimas da vila que ganha marco. */
  minTiles: 4,
  /** Bordas de vila mínimas da peça que leva o marco (chão livre no meio). */
  minVillageEdges: 3,
} as const;

/** O que a regra lê de uma peça: a posição e as bordas no mundo (já giradas). `Placed` serve. */
export interface CoreCell {
  readonly q: number;
  readonly r: number;
  readonly edges: readonly T[];
}

/** Desempate pela posição (murmur3 de dois inteiros). */
function tie(q: number, r: number): number {
  let h = (Math.imul(q, 0x27d4eb2d) ^ Math.imul(r, 0x165667b1)) | 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return h >>> 0;
}

const villageEdges = (c: CoreCell) => c.edges.reduce((n, e) => n + (e === T.Village ? 1 : 0), 0);

/** Chaves das vizinhas ligadas à peça por borda de vila. */
function linked(at: Map<number, CoreCell>, c: CoreCell): number[] {
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    if (c.edges[i] !== T.Village) continue;
    const k = hkey(c.q + DIRS[i][0], c.r + DIRS[i][1]);
    if (at.get(k)?.edges[opposite(i)] === T.Village) out.push(k);
  }
  return out;
}

/** A vila (chaves das peças) que contém a peça de chave `start`, por busca em largura sobre as ligações. */
function groupOf(at: Map<number, CoreCell>, start: number, seen: Set<number>): number[] {
  const members = [start];
  seen.add(start);
  for (let i = 0; i < members.length; i++) {
    for (const k of linked(at, at.get(members[i])!)) {
      if (seen.has(k)) continue;
      seen.add(k);
      members.push(k);
    }
  }
  return members;
}

/** A peça da vila que leva o marco (chave), ou -1. */
function pick<C extends CoreCell>(at: Map<number, CoreCell>, members: number[], canHost?: (cell: C) => boolean): number {
  if (members.length < VILLAGE_CORE.minTiles) return -1;
  let best = -1, bL = 0, bD = 0, bV = 0, bT = 0;
  for (const k of members) {
    const c = at.get(k)!;
    const v = villageEdges(c);
    if (v < VILLAGE_CORE.minVillageEdges || (canHost && !canHost(c as C))) continue;
    const l = linked(at, c).length;
    let d = 0;
    for (const o of members) {
      const m = at.get(o)!;
      d += hexDistance(c.q, c.r, m.q, m.r);
    }
    const t = tie(c.q, c.r);
    const better = best < 0 || l > bL || (l === bL && (d < bD || (d === bD && (v > bV || (v === bV && (t < bT || (t === bT && k < best)))))));
    if (better) [best, bL, bD, bV, bT] = [k, l, d, v, t];
  }
  return best;
}

function index(cells: readonly CoreCell[]): Map<number, CoreCell> {
  const at = new Map<number, CoreCell>();
  for (const c of cells) if (c.edges.includes(T.Village)) at.set(hkey(c.q, c.r), c);
  return at;
}

/**
 * A peça que leva o marco em cada vila: chave `hkey(q, r)` (a mesma `Placed.key`) → tamanho da vila em peças. `cells` é em geral
 * `board.list`. `canHost`, se vier, tem de ser função só da peça (bordas, `def.seed`, tema), nunca da ordem das jogadas.
 */
export function villageCores<C extends CoreCell>(cells: readonly C[], canHost?: (cell: C) => boolean): Map<number, number> {
  const at = index(cells);
  const out = new Map<number, number>();
  const seen = new Set<number>();
  for (const k of at.keys()) {
    if (seen.has(k)) continue;
    const members = groupOf(at, k, seen);
    const core = pick(at, members, canHost);
    if (core >= 0) out.set(core, members.length);
  }
  return out;
}

/**
 * Fantasma: o tamanho da vila se a peça `ghost`, posta na casa vazia (ghost.q, ghost.r), levaria o marco; 0 se não. A casa tem de estar
 * vazia em `cells` (se não estiver, o fantasma toma o lugar da peça que está lá). É o mesmo que
 * `villageCores([...cells, ghost]).get(hkey(ghost.q, ghost.r)) ?? 0`, mas só percorre a vila do fantasma.
 */
export function previewVillageCore<C extends CoreCell>(cells: readonly C[], ghost: C, canHost?: (cell: C) => boolean): number {
  if (!ghost.edges.includes(T.Village)) return 0;
  const at = index(cells);
  const k = hkey(ghost.q, ghost.r);
  at.set(k, ghost);
  const members = groupOf(at, k, new Set());
  return pick(at, members, canHost) === k ? members.length : 0;
}
