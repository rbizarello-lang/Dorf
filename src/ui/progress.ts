import { DEFAULT_RULES, type Board } from '../core/board';
import { levelOfEra } from '../core/levels';
import type { SiteKind } from '../core/sites';
import { SPECIAL_KINDS, type SpecialKind } from '../core/specials';
import type { Theme } from '../themes/types';
import { isSessionId } from './save';

// Progresso entre partidas, guardado no navegador: totais que liberam as peças especiais e o
// registro de cada tema (o almanaque lê daqui). Uma partida entra nos totais uma vez só, ao
// acabar ou ao ser trocada por outra; as liberações valem já durante a partida, para a próxima.

export const SPECIAL_NAME: Record<SpecialKind, string> = { station: 'Estação', watermill: "Moinho d'água", lighthouse: 'Farol' };
/** O nome dela no tema da partida: a peça de época que tomou o lugar da de sempre pode ter o seu (`Theme.epoch`). */
export const specialName = (kind: SpecialKind, theme: Pick<Theme, 'epoch'>) => (kind === 'station' ? undefined : theme.epoch?.[kind]?.name) ?? SPECIAL_NAME[kind];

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

const MAX_SESSIONS = 50;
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
  /** Maior nível da vila alcançado (0 a 9). O registro de antes dos dez níveis só tem a era: vale o nível que a abre. */
  level: number;
  wonder: boolean;
}

interface Counts {
  totals: Totals;
  siteKinds: Record<SiteKind, number>;
  specialsPlaced: Record<SpecialKind, number>;
}

interface Contribution extends Counts {
  themeId: string;
}

interface ProgressData extends Counts {
  themes: Record<string, ThemeRecord>;
  unlocked: SpecialKind[];
  monuments: MonumentKind[];
  /** Última contribuição de cada uma das sessões recentes, para substituir os números ao encerrar de novo. */
  sessions: Record<string, Contribution>;
}

interface Store {
  get(k: string): string | null;
  set(k: string, v: string | null): void;
}

const zero = <K extends string>(keys: readonly K[]) => Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>;
const nat = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : 0);

const TOTAL_KEYS = ['games', 'tiles', 'quests', 'synergies', 'sites', 'perfects', 'wonders'] as const;

function readCounts(raw: Partial<Counts>): Counts {
  const d: Counts = {
    totals: zero(TOTAL_KEYS),
    siteKinds: zero(SITE_KINDS),
    specialsPlaced: zero(SPECIAL_KINDS),
  };
  for (const k of TOTAL_KEYS) d.totals[k] = nat(raw.totals?.[k]);
  for (const k of SITE_KINDS) d.siteKinds[k] = nat(raw.siteKinds?.[k]);
  for (const k of SPECIAL_KINDS) d.specialsPlaced[k] = nat(raw.specialsPlaced?.[k]);
  return d;
}

/** Lê o que veio do armazenamento campo a campo, contra listas fixas; o que não confere vira zero. */
function sanitize(raw: unknown, themeIds: readonly string[]): ProgressData {
  const r = (raw ?? {}) as Partial<ProgressData>;
  const d: ProgressData = { ...readCounts(r), themes: {}, unlocked: [], monuments: [], sessions: {} };
  const rec = (t: Partial<ThemeRecord>): ThemeRecord => {
    const era = Math.min(3, nat(t.era));
    return { games: nat(t.games), era, level: Math.min(DEFAULT_RULES.levelScores.length - 1, Math.max(levelOfEra(DEFAULT_RULES, era), nat(t.level))), wonder: t.wonder === true };
  };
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
  if (r.sessions && typeof r.sessions === 'object' && !Array.isArray(r.sessions)) {
    const remaining = readCounts(d);
    const themeGames = Object.fromEntries(Object.entries(d.themes).map(([id, t]) => [id, t.games]));
    const recent: [string, Contribution][] = [];
    for (const [id, s] of Object.entries(r.sessions).reverse()) {
      if (recent.length >= MAX_SESSIONS) break;
      if (!isSessionId(id) || !s || typeof s !== 'object' || typeof s.themeId !== 'string'
        || !Object.hasOwn(themeGames, s.themeId) || themeGames[s.themeId] < 1) continue;
      const c = readCounts(s);
      if (c.totals.games !== 1 || TOTAL_KEYS.some((k) => c.totals[k] > remaining.totals[k])
        || SITE_KINDS.some((k) => c.siteKinds[k] > remaining.siteKinds[k])
        || SPECIAL_KINDS.some((k) => c.specialsPlaced[k] > remaining.specialsPlaced[k])) continue;
      themeGames[s.themeId]--;
      for (const k of TOTAL_KEYS) remaining.totals[k] -= c.totals[k];
      for (const k of SITE_KINDS) remaining.siteKinds[k] -= c.siteKinds[k];
      for (const k of SPECIAL_KINDS) remaining.specialsPlaced[k] -= c.specialsPlaced[k];
      recent.push([id, { ...c, themeId: s.themeId }]);
    }
    d.sessions = Object.fromEntries(recent.reverse());
  }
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
function countBoard(b: Board, wonderDone: boolean): Counts {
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
  unlockMonuments(b: Board, wonderDone: boolean, sessionId?: string): MonumentKind[] {
    this.refresh();
    const prev = sessionId ? this.data.sessions[sessionId] : undefined;
    const due = monumentsDue(
      { lumber: b.synergyCount.lumber, relics: b.sites.filter((s) => s.found && s.kind === 'relic').length, wonder: wonderDone },
      { relics: this.data.siteKinds.relic - (prev?.siteKinds.relic ?? 0), wonders: this.data.totals.wonders - (prev?.totals.wonders ?? 0) },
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
  unlockLive(b: Board, sessionId?: string): SpecialKind[] {
    this.refresh();
    const cur = countBoard(b, false).totals;
    const prev = sessionId ? this.data.sessions[sessionId]?.totals : undefined;
    const fresh: SpecialKind[] = [];
    for (const k of SPECIAL_KINDS) {
      const u = UNLOCKS[k];
      if (!this.data.unlocked.includes(k) && this.data.totals[u.what] + cur[u.what] - (prev?.[u.what] ?? 0) >= u.need) {
        this.data.unlocked.push(k);
        fresh.push(k);
      }
    }
    if (fresh.length) this.save();
    return fresh;
  }

  hasContribution(sessionId: string): boolean {
    this.refresh();
    return Object.hasOwn(this.data.sessions, sessionId);
  }

  /** Atualiza os totais e o registro do tema com o tabuleiro do último encerramento da sessão. */
  commit(b: Board, themeId: string, wonderDone: boolean, sessionId?: string): SpecialKind[] {
    const fresh = this.unlockLive(b, sessionId);
    this.unlockMonuments(b, wonderDone, sessionId);
    const prev = sessionId ? this.data.sessions[sessionId] : undefined;
    const c = countBoard(b, wonderDone);
    for (const k of TOTAL_KEYS) this.data.totals[k] += c.totals[k] - (prev?.totals[k] ?? 0);
    for (const k of SITE_KINDS) this.data.siteKinds[k] += c.siteKinds[k] - (prev?.siteKinds[k] ?? 0);
    for (const k of SPECIAL_KINDS) this.data.specialsPlaced[k] += c.specialsPlaced[k] - (prev?.specialsPlaced[k] ?? 0);
    const t = (this.data.themes[themeId] ??= { games: 0, era: 0, level: 0, wonder: false });
    if (prev?.themeId !== themeId) {
      t.games++;
      if (prev) this.data.themes[prev.themeId].games--;
    }
    t.era = Math.max(t.era, b.era);
    t.level = Math.max(t.level, b.level);
    t.wonder ||= wonderDone;
    if (sessionId) {
      // Reencerrar substitui a contribuição, preservando a ordem de entrada da sessão.
      this.data.sessions[sessionId] = { ...c, themeId };
      const ids = Object.keys(this.data.sessions);
      if (ids.length > MAX_SESSIONS) delete this.data.sessions[ids[0]];
    }
    this.save();
    return fresh;
  }

  /** As peças ainda presas e quanto falta para cada uma (com a partida em andamento, se houver). */
  pending(b: Board | null, sessionId?: string): { kind: SpecialKind; have: number; need: number; label: string }[] {
    const cur = b ? countBoard(b, false).totals : null;
    const prev = b && sessionId ? this.data.sessions[sessionId]?.totals : undefined;
    return SPECIAL_KINDS.filter((k) => !this.data.unlocked.includes(k)).map((k) => {
      const u = UNLOCKS[k];
      return { kind: k, have: Math.min(u.need, this.data.totals[u.what] + (cur?.[u.what] ?? 0) - (prev?.[u.what] ?? 0)), need: u.need, label: u.label };
    });
  }
}
