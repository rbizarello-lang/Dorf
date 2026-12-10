import type { Board } from '../core/board';
import type { SiteKind } from '../core/sites';
import { SPECIAL_KINDS, type SpecialKind } from '../core/specials';

// Progresso entre partidas, guardado no navegador: totais que liberam as peças especiais e o
// registro de cada tema (o almanaque lê daqui). Uma partida entra nos totais uma vez só, ao
// acabar ou ao ser trocada por outra; as liberações valem já durante a partida, para a próxima.

export const SPECIAL_NAME: Record<SpecialKind, string> = { station: 'Estação', watermill: "Moinho d'água", lighthouse: 'Farol' };

/** Enfeites da praça do Centro, desbloqueados por conquista e guardados entre as partidas. */
export const MONUMENT_KINDS = ['log', 'statue', 'reliquary'] as const;
export type MonumentKind = (typeof MONUMENT_KINDS)[number];
export const MONUMENT_NAME: Record<MonumentKind, string> = {
  log: 'Tora entalhada',
  statue: 'Estátua dourada',
  reliquary: 'Relicário',
};

/**
 * Quais monumentos esta partida já merece, junto do que veio de partidas anteriores.
 * A tora pede 10 serrarias nesta partida; a estátua, a primeira maravilha; o relicário, 20 relíquias no total.
 */
export function monumentsDue(have: { lumber: number; relics: number; wonder: boolean }, prior: { relics: number; wonders: number }): MonumentKind[] {
  const out: MonumentKind[] = [];
  if (have.lumber >= 10) out.push('log');
  if (have.wonder || prior.wonders > 0) out.push('statue');
  if (prior.relics + have.relics >= 20) out.push('reliquary');
  return out;
}

type Counted = 'quests' | 'synergies' | 'sites';
/** O que libera cada peça especial (total somado de todas as partidas). */
export const UNLOCKS: Record<SpecialKind, { what: Counted; need: number; label: string }> = {
  station: { what: 'quests', need: 8, label: 'missões cumpridas' },
  watermill: { what: 'synergies', need: 30, label: 'interações' },
  lighthouse: { what: 'sites', need: 6, label: 'sítios descobertos' },
};

const SITE_KINDS: readonly SiteKind[] = ['ruin', 'treasure', 'relic', 'lookout'];

interface Totals {
  games: number;
  tiles: number;
  quests: number;
  synergies: number;
  sites: number;
  perfects: number;
  wonders: number;
}

interface ThemeRecord {
  games: number;
  /** Maior era alcançada (0 a 3). */
  era: number;
  wonder: boolean;
}

interface ProgressData {
  totals: Totals;
  siteKinds: Record<SiteKind, number>;
  specialsPlaced: Record<SpecialKind, number>;
  themes: Record<string, ThemeRecord>;
  unlocked: SpecialKind[];
  monuments: MonumentKind[];
}

interface Store {
  get(k: string): string | null;
  set(k: string, v: string | null): void;
}

const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
const nat = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);

function empty(): ProgressData {
  return {
    totals: { games: 0, tiles: 0, quests: 0, synergies: 0, sites: 0, perfects: 0, wonders: 0 },
    siteKinds: zero(SITE_KINDS),
    specialsPlaced: zero(SPECIAL_KINDS),
    themes: {},
    unlocked: [],
    monuments: [],
  };
}

/** Lê o que veio do armazenamento campo a campo, contra listas fixas; o que não confere vira zero. */
function sanitize(raw: unknown, themeIds: readonly string[]): ProgressData {
  const d = empty();
  const r = (raw ?? {}) as { totals?: Record<string, unknown>; siteKinds?: Record<string, unknown>; specialsPlaced?: Record<string, unknown>; themes?: Record<string, unknown>; unlocked?: unknown; monuments?: unknown };
  for (const k of Object.keys(d.totals) as (keyof Totals)[]) d.totals[k] = nat(r.totals?.[k]);
  for (const k of SITE_KINDS) d.siteKinds[k] = nat(r.siteKinds?.[k]);
  for (const k of SPECIAL_KINDS) d.specialsPlaced[k] = nat(r.specialsPlaced?.[k]);
  const rec = (t: Partial<ThemeRecord>): ThemeRecord => ({ games: nat(t.games), era: Math.min(3, nat(t.era)), wonder: t.wonder === true });
  for (const id of themeIds) {
    const t = r.themes?.[id] as Partial<ThemeRecord> | undefined;
    if (t && typeof t === 'object') d.themes[id] = rec(t);
  }
  // Temas que saíram do jogo (14 viraram 5): o registro fica guardado, sem uso, para não se perder nem quebrar.
  // O id só entra com o formato de um id de tema e o registro, campo a campo, como os outros; no máximo 40.
  if (r.themes && typeof r.themes === 'object' && !Array.isArray(r.themes)) {
    let kept = 0;
    for (const [id, t] of Object.entries(r.themes)) {
      if (kept >= 40) break;
      if (Object.hasOwn(d.themes, id) || !/^[a-z][a-z0-9_-]{0,31}$/.test(id) || !t || typeof t !== 'object') continue;
      d.themes[id] = rec(t as Partial<ThemeRecord>);
      kept++;
    }
  }
  const un = r.unlocked;
  if (Array.isArray(un)) d.unlocked = SPECIAL_KINDS.filter((k) => un.includes(k));
  const mon = r.monuments;
  if (Array.isArray(mon)) d.monuments = MONUMENT_KINDS.filter((k) => mon.includes(k));
  return d;
}

/** Para importar: só aceita um objeto JSON e devolve a versão limpa (campo a campo); null se não for progresso. */
export function cleanProgress(text: string, themeIds: readonly string[]): string | null {
  try {
    const raw = JSON.parse(text) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return JSON.stringify(sanitize(raw, themeIds));
  } catch {
    return null;
  }
}

/** Contagens de uma partida, tiradas do tabuleiro (a peça inicial não conta). */
function countBoard(b: Board, wonderDone: boolean) {
  const siteKinds = zero(SITE_KINDS);
  for (const s of b.sites) if (s.found) siteKinds[s.kind]++;
  const specialsPlaced = zero(SPECIAL_KINDS);
  for (const t of b.list) if (t.def.special) specialsPlaced[t.def.special]++;
  return {
    totals: {
      games: 1,
      tiles: b.list.length - 1,
      quests: b.questsCompleted,
      synergies: Object.values(b.synergyCount).reduce((a, c) => a + c, 0),
      sites: b.sites.filter((s) => s.found).length,
      perfects: b.perfects,
      wonders: wonderDone ? 1 : 0,
    },
    siteKinds,
    specialsPlaced,
  };
}

export class Progress {
  data: ProgressData;
  /** O texto guardado como este objeto o viu pela última vez (lido ou gravado): mudou, foi outra aba. */
  private seen: string | null;

  constructor(
    private store: Store,
    private themeIds: readonly string[],
  ) {
    this.seen = store.get('progress');
    let raw: unknown = null;
    try {
      raw = JSON.parse(this.seen ?? 'null');
    } catch {
      /* ilegível: começa do zero */
    }
    this.data = sanitize(raw, themeIds);
  }

  private save() {
    this.store.set('progress', JSON.stringify(this.data));
    // Relido, e não o texto que acabou de sair: se o navegador recusou a gravação, o guardado ficou velho, e lembrar dele
    // impede o `refresh` de trocar o progresso da sessão por ele.
    this.seen = this.store.get('progress');
  }

  /**
   * Antes de somar qualquer coisa, pega o que outra aba gravou. Cada aba guardava a cópia que leu ao abrir e gravava por cima:
   * com o jogo aberto em duas abas, a partida acabada numa apagava dos totais a partida acabada na outra (e as peças
   * liberadas lá). Sem nada guardado ou com o guardado ilegível, fica a cópia da memória.
   */
  private refresh() {
    const raw = this.store.get('progress');
    if (raw === null || raw === this.seen) return;
    this.seen = raw;
    try {
      this.data = sanitize(JSON.parse(raw), this.themeIds);
    } catch {
      /* ilegível: fica a cópia da memória */
    }
  }

  /** Peças liberadas, na ordem fixa. */
  get unlocked(): SpecialKind[] {
    return SPECIAL_KINDS.filter((k) => this.data.unlocked.includes(k));
  }

  /** Monumentos da praça, na ordem fixa. */
  get monuments(): MonumentKind[] {
    return MONUMENT_KINDS.filter((k) => this.data.monuments.includes(k));
  }

  /**
   * Libera os monumentos que a partida em andamento já conquistou. Devolve os recém-liberados.
   * A maravilha pronta nesta partida conta, mesmo antes de a partida entrar nos totais.
   */
  unlockMonuments(b: Board, wonderDone: boolean): MonumentKind[] {
    this.refresh();
    const due = monumentsDue(
      { lumber: b.synergyCount.lumber, relics: b.sites.filter((s) => s.found && s.kind === 'relic').length, wonder: wonderDone },
      { relics: this.data.siteKinds.relic, wonders: this.data.totals.wonders },
    );
    const fresh = due.filter((k) => !this.data.monuments.includes(k));
    if (fresh.length) {
      this.data.monuments.push(...fresh);
      this.save();
    }
    return fresh;
  }

  /**
   * Libera as peças cujo total (o guardado mais a partida em andamento) chegou à meta.
   * Devolve as recém-liberadas, para avisar na hora.
   */
  unlockLive(b: Board): SpecialKind[] {
    this.refresh();
    const cur = countBoard(b, false).totals;
    const fresh: SpecialKind[] = [];
    for (const k of SPECIAL_KINDS) {
      const u = UNLOCKS[k];
      if (!this.data.unlocked.includes(k) && this.data.totals[u.what] + cur[u.what] >= u.need) {
        this.data.unlocked.push(k);
        fresh.push(k);
      }
    }
    if (fresh.length) this.save();
    return fresh;
  }

  /** Soma a partida aos totais e ao registro do tema (uma vez por partida). */
  commit(b: Board, themeId: string, wonderDone: boolean): SpecialKind[] {
    const fresh = this.unlockLive(b);
    // A jogada já avisou; aqui só garante, antes de somar os totais (senão a relíquia contaria duas vezes).
    this.unlockMonuments(b, wonderDone);
    const c = countBoard(b, wonderDone);
    for (const k of Object.keys(c.totals) as (keyof Totals)[]) this.data.totals[k] += c.totals[k];
    for (const k of SITE_KINDS) this.data.siteKinds[k] += c.siteKinds[k];
    for (const k of SPECIAL_KINDS) this.data.specialsPlaced[k] += c.specialsPlaced[k];
    const t = (this.data.themes[themeId] ??= { games: 0, era: 0, wonder: false });
    t.games++;
    t.era = Math.max(t.era, b.era);
    t.wonder ||= wonderDone;
    this.save();
    return fresh;
  }

  /** As peças ainda presas e quanto falta para cada uma (com a partida em andamento, se houver). */
  pending(b: Board | null): { kind: SpecialKind; have: number; need: number; label: string }[] {
    const cur = b ? countBoard(b, false).totals : null;
    return SPECIAL_KINDS.filter((k) => !this.data.unlocked.includes(k)).map((k) => {
      const u = UNLOCKS[k];
      return { kind: k, have: Math.min(u.need, this.data.totals[u.what] + (cur?.[u.what] ?? 0)), need: u.need, label: u.label };
    });
  }
}
