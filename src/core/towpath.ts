// Caminho de sirga (tabuleiro vivo, leva 3; `Theme.towboat`): que rios ganham o caminho do cavalo na margem, e de que lado. Só aparência:
// não entra na pontuação, no replay nem no save. Função pura do TABULEIRO FINAL, como a Paisagem viva (`living.ts`) e o marco da vila.
//
// Regra:
//   1. CANAL = peças ligadas por água em fila, cada uma com exatamente duas bordas de água (lago de passagem vale; peça especial fica fora) e no
//      mesmo nível da vizinha.
//   2. O canal com `minTiles` peças ou mais que passa por uma peça com vila ganha o caminho, de ponta a ponta.
//   3. MARGEM: a que tem menos vila, mata e estrada nas `minTiles` peças mais antigas do canal. Elas não mudam quando o canal cresce,
//      então a obra se estende pela mesma margem (só a junção de dois canais prontos pode trocar o lado do mais novo).
//   4. Onde três peças de rio fecham um canto (`drowned`), a margem de dentro da curva fica debaixo d'água: o caminho vai pela outra, e o canal
//      com cantos assim dos dois lados fica sem ele. É o outro caso em que o lado pode trocar: o canal inteiro é refeito.
import { DIRS, hkey, opposite } from './hex';
import { T } from './tiles';

export const TOWPATH = { minTiles: 2 } as const;

/** O que a regra lê de uma peça (`Placed` serve). */
interface TowCell {
  readonly key: number;
  readonly q: number;
  readonly r: number;
  readonly index: number;
  readonly edges: readonly T[];
}
/** Passagem do canal pela peça: entra pela borda `a`, sai pela `b` (do mundo). */
export interface Reach<P> {
  p: P;
  a: number;
  b: number;
}
export interface TowChain<P> {
  reaches: Reach<P>[];
  /** Margem do caminho: +1 = direita de quem vai da primeira peça para a última. */
  side: 1 | -1;
}

/** Quanto a margem `side` da passagem atrapalha: vila, mata e estrada nos setores dela, e a curva fechada, que não deixa chão. */
function trouble({ p, a, b }: Reach<TowCell>, side: 1 | -1): number {
  let sum = 0, n = 0;
  // À direita de quem sai por `b` ficam os setores seguintes a ela, até `a`.
  for (let i = side > 0 ? (b + 1) % 6 : (a + 1) % 6; i !== (side > 0 ? a : b); i = (i + 1) % 6, n++) sum += p.edges[i] === T.Village ? 3 : p.edges[i] === T.Rail ? 2 : p.edges[i] === T.Forest ? 1 : 0;
  return n ? sum : 1.5;
}

export function towpaths<P extends TowCell>(list: readonly P[], accepts: (p: P) => boolean, joins: (a: P, b: P) => boolean, drowned: (p: P, corner: number) => boolean = () => false): TowChain<P>[] {
  const at = new Map<number, P>(), ends = (p: P) => p.edges.flatMap((t, i) => (t === T.Water ? [i] : []));
  for (const p of list) if (ends(p).length === 2 && accepts(p)) at.set(p.key, p);
  const next = (p: P, e: number) => {
    const n = at.get(hkey(p.q + DIRS[e][0], p.r + DIRS[e][1]));
    return n && n.edges[opposite(e)] === T.Water && joins(p, n) ? n : undefined;
  };
  const seen = new Set<number>(), out: TowChain<P>[] = [];
  // Da mais antiga para a mais nova, para o resultado não depender da ordem da lista.
  for (const start of [...at.values()].sort((a, b) => a.index - b.index)) {
    if (seen.has(start.key)) continue;
    // Volta até uma ponta (ou, no canal em anel, até a própria peça) e dali percorre o canal inteiro.
    let p = start, a = Math.min(...ends(start));
    for (let n = next(p, a); n && n !== start; n = next(p, a)) {
      const came = opposite(a);
      p = n;
      a = ends(p).find((e) => e !== came)!;
    }
    const reaches: Reach<P>[] = [];
    for (let n: P | undefined = p; n && !seen.has(n.key); ) {
      const b: number = ends(n).find((e) => e !== a)!;
      seen.add(n.key);
      reaches.push({ p: n, a, b });
      n = next(n, b);
      a = opposite(b);
    }
    if (reaches.length < TOWPATH.minTiles || !reaches.some((o) => o.p.edges.includes(T.Village))) continue;
    // Margens que não existem: só a curva fechada (bordas vizinhas) tem canto alagado, e ele fica do lado de dentro dela.
    const sunk = (s: 1 | -1) => reaches.some(({ p, a, b }) => (s > 0 ? (b + 1) % 6 === a && drowned(p, b) : (a + 1) % 6 === b && drowned(p, a)));
    const noRight = sunk(1), noLeft = sunk(-1);
    if (noRight && noLeft) continue;
    const first = [...reaches].sort((x, y) => x.p.index - y.p.index).slice(0, TOWPATH.minTiles);
    const right = first.reduce((s, o) => s + trouble(o, 1), 0), left = first.reduce((s, o) => s + trouble(o, -1), 0);
    // Empate: decide a passagem mais antiga, pela borda de número menor, seja qual for o sentido da fila.
    out.push({ reaches, side: noLeft || (!noRight && (right < left || (right === left && first[0].a < first[0].b))) ? 1 : -1 });
  }
  return out;
}
