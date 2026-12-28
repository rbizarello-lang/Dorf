// As ajudas do "Onde encaixa" (pedido do Roger, 26/12/2026: o alvo à mão o tempo todo facilitava demais). A partida começa com
// `HINT_START`, cada missão cumprida e cada era nova da vila trazem mais uma, e cada peça em que se pede ajuda gasta uma: pedir de novo
// na mesma peça não gasta outra. O que foi gasto fica fora do save, em `retalhos.ajudas`, pela identidade da partida (recarregar e
// desfazer não devolvem ajuda). Não muda ponto nem peça. Puro, testado em tests/clareza.ts.
import type { Rules } from '../core/board';
import { plural } from './plural';

/** Ajudas com que toda partida começa. */
export const HINT_START = 3;
/** Partidas de que se guarda o gasto: a em andamento e as que um link deixou de lado. */
const KEEP = 3;

type StockRules = Pick<Rules, 'maxQuests' | 'questChance' | 'eraScores' | 'riverTrade'>;

/** O modo tem missões que se cumprem. */
export const hasQuests = (R: StockRules) => R.maxQuests > 0 && R.questChance > 0;
/** O modo mostra as eras e os níveis da vila. */
export const hasEras = (R: StockRules) => R.eraScores.length > 1 && !R.riverTrade;

/** Quantas ajudas a partida já deu, com as do começo. */
export const hintsEarned = (R: StockRules, b: { questsCompleted: number; era: number }) => HINT_START + b.questsCompleted + (hasEras(R) ? b.era : 0);

/** De onde vem a próxima ajuda, com ponto final ("Cada missão cumprida traz mais uma."); vazio se este modo não dá outra. */
export function hintSource(R: StockRules, era: number) {
  const quests = hasQuests(R), eras = hasEras(R) && era + 1 < R.eraScores.length;
  if (quests && eras) return 'Cada missão cumprida e cada era nova da vila trazem mais uma.';
  return quests ? 'Cada missão cumprida traz mais uma.' : eras ? 'Cada era nova da vila traz mais uma.' : '';
}

/** O rótulo do botão; sem ajudas, diz de onde vem mais. */
export const hintLabel = (left: number, source: string) => (left > 0 ? `Onde encaixa: ${plural(left, 'ajuda', 'ajudas')} (O)` : `Onde encaixa: sem ajudas agora. ${source}`.trim());

/** O gasto guardado: partida → jogadas em que a ajuda foi pedida. O que não tiver o formato sai. */
export function cleanHintLog(raw: string | null): Record<string, number[]> {
  let v: unknown;
  try {
    v = JSON.parse(raw ?? '');
  } catch {
    return {};
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const ok = Object.entries(v).filter(([id, l]) => id.length <= 64 && Array.isArray(l) && l.length <= 2000 && l.every((n) => Number.isInteger(n) && n >= 0));
  return Object.fromEntries(ok.slice(-KEEP)) as Record<string, number[]>;
}

export class HintStock {
  private id = '';
  /** Jogadas (peças já postas ao pedir) em que a ajuda foi gasta. */
  private spent = new Set<number>();

  constructor(private readonly store: { get(k: string): string | null; set(k: string, v: string | null): void }) {}

  /** Abre a partida `id`: o gasto guardado dela volta; partida nova começa sem gasto. */
  open(id: string) {
    this.id = id;
    const log = cleanHintLog(this.store.get('ajudas'));
    this.spent = new Set(Object.hasOwn(log, id) ? log[id] : []);
  }

  /** Quantas ajudas sobram, das `earned` que a partida deu. O desfazer pode tirar a que já foi gasta: nunca abaixo de zero. */
  left(earned: number) {
    return Math.max(0, earned - this.spent.size);
  }

  /** A ajuda desta jogada já foi paga. */
  paid(move: number) {
    return this.spent.has(move);
  }

  pay(move: number) {
    if (this.spent.has(move)) return;
    this.spent.add(move);
    const log = cleanHintLog(this.store.get('ajudas'));
    delete log[this.id];
    this.store.set('ajudas', JSON.stringify(Object.fromEntries([...Object.entries(log), [this.id, [...this.spent]]].slice(-KEEP))));
  }
}
