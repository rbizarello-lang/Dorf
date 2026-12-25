// A ferrovia que chega (`Theme.railway`): que estradas viram trilho quando a vila cresce. Só aparência: não entra na pontuação, no replay nem
// no save. Função pura do TABULEIRO FINAL, como a Paisagem viva (`living.ts`) e o caminho de sirga (`towpath.ts`).
//
// Regra: da era `era` em diante, toda rede de estrada com `min[0]` peças ou mais é de trilho; na era seguinte bastam `min[1]`, e assim por
// diante. As menores continuam estrada, com a carroça de sempre. A rede e a era só crescem, e a exigência só cai: trilho nunca volta a ser
// estrada (só no desfazer).
import { DIRS, hkey, opposite } from './hex';
import { T } from './tiles';

/** O que a regra lê de uma peça (`Placed` serve). */
interface RailCell {
  readonly key: number;
  readonly q: number;
  readonly r: number;
  readonly index: number;
  readonly edges: readonly T[];
}
export interface RailRule {
  era: number;
  min: readonly number[];
}

export interface Railway {
  /** Peças de trilho e a ordem em que ele chega a cada uma: 0 na cabeça da linha, mais um a cada peça. */
  order: Map<number, number>;
  /** Rede (de trilho ou não) de cada peça com estrada, e o tamanho de cada rede. */
  net: Map<number, number>;
  size: number[];
  /** Quantas peças a rede precisa ter nesta era (infinito = a ferrovia ainda não chegou). */
  need: number;
}

export function railway(list: readonly RailCell[], era: number, rule: RailRule): Railway {
  const at = new Map<number, RailCell>(), net = new Map<number, number>(), size: number[] = [], order = new Map<number, number>();
  const need = era < rule.era ? Infinity : rule.min[Math.min(era - rule.era, rule.min.length - 1)];
  for (const p of list) if (p.edges.includes(T.Rail)) at.set(p.key, p);
  const walk = (start: RailCell, seen: { has(k: number): boolean }, visit: (p: RailCell, d: number) => void) => {
    let ring = [start];
    visit(start, 0);
    for (let d = 1; ring.length; d++) {
      const next: RailCell[] = [];
      for (const p of ring) for (let i = 0; i < 6; i++) {
        if (p.edges[i] !== T.Rail) continue;
        const n = at.get(hkey(p.q + DIRS[i][0], p.r + DIRS[i][1]));
        if (!n || seen.has(n.key) || n.edges[opposite(i)] !== T.Rail) continue;
        visit(n, d);
        next.push(n);
      }
      ring = next;
    }
  };
  // Da peça mais antiga para a mais nova: o número da rede e a cabeça da linha não dependem da ordem da lista.
  for (const start of [...at.values()].sort((a, b) => a.index - b.index)) {
    if (net.has(start.key)) continue;
    const id = size.length, cells: RailCell[] = [];
    walk(start, net, (p) => (net.set(p.key, id), cells.push(p)));
    size.push(cells.length);
    if (cells.length < need) continue;
    // O trilho sai da vila: a peça mais antiga da rede com casas (sem nenhuma, a mais antiga).
    const old = cells.sort((a, b) => a.index - b.index);
    walk(old.find((p) => p.edges.includes(T.Village)) ?? old[0], order, (p, d) => order.set(p.key, d));
  }
  return { order, net, size, need };
}

/** A peça que ainda vai ser posta em (q, r), com as bordas do mundo: ela já nasce de trilho? */
export function railwayAt(way: Railway, q: number, r: number, edges: readonly T[]): boolean {
  const nets = new Set<number>();
  for (let i = 0; i < 6; i++) {
    const id = edges[i] === T.Rail ? way.net.get(hkey(q + DIRS[i][0], r + DIRS[i][1])) : undefined;
    if (id !== undefined) nets.add(id);
  }
  return nets.size > 0 && [...nets].reduce((n, id) => n + way.size[id], 1) >= way.need;
}

/**
 * A linha que nasce nesta jogada: a peça de onde ela parte, ou nada quando o trilho só cresce numa rede que já o tinha. `queue` são as peças
 * que ainda vão virar trilho, `waiting` as que já esperavam antes da jogada e `landed` a peça que acabou de pousar: ela pode já ter
 * nascido de trilho, e é ela que completa a rede, então não conta como ferrovia de antes.
 */
export function newLine(way: Railway, queue: readonly number[], waiting: ReadonlySet<number>, laid: (key: number) => boolean, landed?: number): number | undefined {
  const old = new Set<number>();
  for (const key of way.order.keys()) if (waiting.has(key) || (key !== landed && laid(key))) old.add(way.net.get(key)!);
  const next = queue.find((key) => !old.has(way.net.get(key)!));
  if (next === undefined) return undefined;
  return [...way.order.keys()].find((key) => way.net.get(key) === way.net.get(next) && way.order.get(key) === 0);
}
