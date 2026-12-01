import { DIRS, hkey, opposite } from './hex';
import { T } from './tiles';

// Modo Fazenda (docs/propostas/fazenda/PLANO.md). Uma fazenda é um grupo de plantação (os mesmos setores ligados
// que o grupo das missões). Ela ergue construções quando junta o que cada uma pede, no máximo uma de cada por fazenda:
//   celeiro  → a fazenda tem `barn` peças
//   poço     → `well` peças e uma peça da fazenda tem rio (a caixa-d'água bebe dele)
//   curral   → `penMin` peças e `pen` bordas de prado nas peças da fazenda (o pasto em volta)
//   silo     → um a cada `silo` peças (5, 10, 15…): a fazenda grande continua rendendo
//   moinho   → `mill` peças e uma peça da fazenda tem vila (o moinho mói para a vila)
//   carroça  → `cart` peças e uma peça da fazenda tem estrada (a carroça leva a colheita)
//   sede     → a fazenda já tem celeiro, poço, curral, silo e moinho: a casa grande (a fazenda completa)
// Tudo depende só das peças da fazenda, então a condição muda só quando ela ganha uma peça, e essa peça é sempre a
// jogada: a construção fica nela (`Placed.farm`). Duas fazendas que se juntam ficam com as construções das duas e não
// ganham de novo o que uma delas já tinha; uma fazenda nova, separada, pode ter o seu próprio celeiro.
// Puro e determinístico: o replay refaz tudo a partir das jogadas.

export type FarmKind = 'barn' | 'well' | 'pen' | 'silo' | 'mill' | 'cart' | 'house';
/** Ordem da escada: é a ordem em que a fazenda costuma juntar as condições, e a ordem de desenho na peça. A sede vem por último: depende das outras. */
export const FARM_KINDS: readonly FarmKind[] = ['barn', 'well', 'pen', 'silo', 'mill', 'cart', 'house'];
/** Nome de cada construção na interface. */
export const FARM_NAME: Record<FarmKind, string> = { barn: 'Celeiro', well: 'Poço', pen: 'Curral', silo: 'Silo', mill: 'Moinho', cart: 'Carroça', house: 'Sede' };
/** O que a sede pede já erguido na fazenda (a carroça não: estrada é rara). */
export const HOUSE_NEEDS: readonly FarmKind[] = ['barn', 'well', 'pen', 'silo', 'mill'];

export interface FarmSpec {
  barn: number;
  well: number;
  penMin: number;
  pen: number;
  silo: number;
  mill: number;
  cart: number;
  /** As construções só se erguem quando a fazenda fecha a cerca (nenhuma borda de plantação dela dá no vazio). */
  close: boolean;
  /** Peças e pontos de cada construção, na ordem de `FARM_KINDS`. */
  tiles: readonly number[];
  points: readonly number[];
}

export const FARM_SPEC: FarmSpec = {
  barn: 3,
  well: 2,
  penMin: 2,
  pen: 3,
  silo: 5,
  mill: 6,
  cart: 3,
  close: true,
  tiles: [2, 1, 2, 2, 3, 1, 4],
  points: [15, 15, 15, 25, 50, 20, 60],
};

/** Construção erguida numa peça: o tipo e o setor de plantação da fazenda onde ela fica (orientação do mundo). */
export interface FarmHit {
  kind: FarmKind;
  sector: number;
  /** A construção fica na beira desta peça virada para a fazenda (`sector` é a borda), não dentro da plantação: a peça fechou a cerca sem ser da fazenda. */
  edge?: boolean;
}

/** O que a fazenda tem: peças, o que as peças dela tocam e o que já foi erguido nela. */
export interface FarmFacts {
  tiles: number;
  /** Bordas de plantação da fazenda viradas para uma casa vazia (0 = a cerca está fechada). */
  open: number;
  water: boolean;
  grass: number;
  village: boolean;
  road: boolean;
  /** Construções já erguidas na fazenda, por tipo (o silo se repete). */
  built: Map<FarmKind, number>;
}

/** O mínimo do tabuleiro que a conta lê (o `Board` serve). */
export interface FarmBoard {
  tiles: ReadonlyMap<number, FarmTile>;
}
export interface FarmTile {
  q: number;
  r: number;
  edges: readonly T[];
  farm?: FarmHit[];
}

/**
 * Setores da fazenda que passa por (`p`, `sector`), por busca em largura: dentro da peça, setores vizinhos de plantação
 * se ligam; entre peças, a borda de plantação que encosta noutra de plantação.
 */
export function farmSectors(board: FarmBoard, p: FarmTile, sector: number): Array<[FarmTile, number]> {
  const out: Array<[FarmTile, number]> = [];
  const seen = new Map<FarmTile, number>();
  const mark = (t: FarmTile, s: number) => {
    const m = seen.get(t) ?? 0;
    if (m & (1 << s)) return false;
    seen.set(t, m | (1 << s));
    return true;
  };
  const stack: Array<[FarmTile, number]> = [[p, sector]];
  mark(p, sector);
  while (stack.length) {
    const [t, s] = stack.pop()!;
    out.push([t, s]);
    for (const s2 of [(s + 1) % 6, (s + 5) % 6]) if (t.edges[s2] === T.Field && mark(t, s2)) stack.push([t, s2]);
    const n = board.tiles.get(hkey(t.q + DIRS[s][0], t.r + DIRS[s][1]));
    const o = opposite(s);
    if (n && n.edges[o] === T.Field && mark(n, o)) stack.push([n, o]);
  }
  return out;
}

export function farmFacts(members: Array<[FarmTile, number]>, board?: FarmBoard): FarmFacts {
  const tiles = new Map<FarmTile, number>();
  let open = 0;
  for (const [t, s] of members) {
    tiles.set(t, (tiles.get(t) ?? 0) | (1 << s));
    if (board && !board.tiles.has(hkey(t.q + DIRS[s][0], t.r + DIRS[s][1]))) open++;
  }
  const f: FarmFacts = { tiles: tiles.size, open, water: false, grass: 0, village: false, road: false, built: new Map() };
  for (const [t, mask] of tiles) {
    for (let i = 0; i < 6; i++) {
      const e = t.edges[i];
      if (e === T.Water) f.water = true;
      else if (e === T.Grass) f.grass++;
      else if (e === T.Village) f.village = true;
      else if (e === T.Rail) f.road = true;
    }
    for (const h of t.farm ?? []) if (mask & (1 << h.sector)) f.built.set(h.kind, (f.built.get(h.kind) ?? 0) + 1);
  }
  return f;
}

/** Quantas construções do tipo a fazenda pede (0 ou 1; o silo, uma a cada `silo` peças). */
export function farmWant(spec: FarmSpec, f: FarmFacts, kind: FarmKind): number {
  switch (kind) {
    case 'barn':
      return +(f.tiles >= spec.barn);
    case 'well':
      return +(f.water && f.tiles >= spec.well);
    case 'pen':
      return +(f.tiles >= spec.penMin && f.grass >= spec.pen);
    case 'silo':
      return Math.floor(f.tiles / spec.silo);
    case 'mill':
      return +(f.village && f.tiles >= spec.mill);
    case 'cart':
      return +(f.road && f.tiles >= spec.cart);
    case 'house':
      return +HOUSE_NEEDS.every((k) => (f.built.get(k) ?? 0) > 0);
  }
}

/** Todas as fazendas do tabuleiro (grupos de plantação), com o que têm. Para a interface e os jogadores do laboratório. */
export function allFarms(board: FarmBoard): FarmFacts[] {
  const seen = new Map<FarmTile, number>();
  const out: FarmFacts[] = [];
  for (const t of board.tiles.values()) {
    for (let s = 0; s < 6; s++) {
      if (t.edges[s] !== T.Field || (seen.get(t) ?? 0) & (1 << s)) continue;
      const members = farmSectors(board, t, s);
      for (const [m, s2] of members) seen.set(m, (seen.get(m) ?? 0) | (1 << s2));
      out.push(farmFacts(members, board));
    }
  }
  return out;
}

/**
 * As construções que a peça `p`, recém-posta, ergue: para cada fazenda que passa por ela (cada grupo de plantação
 * distinto da peça), o que a fazenda pede e ainda não tem. O setor é o primeiro setor de plantação da peça nessa fazenda.
 */
export function farmBuild(board: FarmBoard, spec: FarmSpec, p: FarmTile): FarmHit[] {
  const out: FarmHit[] = [];
  const award = (members: Array<[FarmTile, number]>, sector: number, edge: boolean) => {
    const f = farmFacts(members, board);
    if (spec.close && f.open > 0) return;
    // Na ordem da escada: o que esta jogada ergue já conta para a sede.
    for (const kind of FARM_KINDS) {
      for (let n = farmWant(spec, f, kind) - (f.built.get(kind) ?? 0); n > 0; n--) {
        out.push(edge ? { kind, sector, edge } : { kind, sector });
        f.built.set(kind, (f.built.get(kind) ?? 0) + 1);
      }
    }
  };
  let done = 0;
  for (let s = 0; s < 6; s++) {
    if (p.edges[s] !== T.Field || done & (1 << s)) continue;
    const members = farmSectors(board, p, s);
    for (const [t, s2] of members) if (t === p) done |= 1 << s2;
    award(members, s, false);
  }
  // Com `close`, a peça que não é de plantação também fecha a cerca da fazenda vizinha (a borda de plantação dela deixa de dar no vazio).
  // As construções ficam nesta peça, na beira virada para a fazenda (`edge`).
  if (spec.close) {
    const seen = new Set<FarmTile>();
    for (let s = 0; s < 6; s++) {
      if (p.edges[s] === T.Field) continue;
      const n = board.tiles.get(hkey(p.q + DIRS[s][0], p.r + DIRS[s][1]));
      const o = opposite(s);
      if (!n || n.edges[o] !== T.Field) continue;
      const members = farmSectors(board, n, o);
      if (members.some(([t]) => seen.has(t))) continue;
      for (const [t] of members) seen.add(t);
      award(members, s, true);
    }
  }
  return out;
}

export const farmIndex = (kind: FarmKind) => FARM_KINDS.indexOf(kind);
