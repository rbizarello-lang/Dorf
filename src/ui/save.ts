// O save da partida (invariante 6): formato, versão, validação, as regras com que o replay a refaz e a partida refeita.
// Puro (sem DOM nem armazenamento): o `main.ts` lê e grava, e tests/save.ts confere com saves de exemplo de todos os modos
// (tests/saves.json) que o replay de hoje ainda dá o mesmo placar. Se não der, a regra mudou: aumente `SAVE_VERSION`.
import { DEFAULT_RULES, type PlaceResult, type Rules } from '../core/board';
import { Game } from '../core/game';
import { MODES, modeById, modeRules, type Mode, type ModeId } from '../core/modes';
import { replayGame, type MoveRec } from '../core/replay';
import { SPECIAL_KINDS, type SpecialKind } from '../core/specials';
import { THEMES, themeById, type Theme } from '../themes/themes';
import { DEFAULT_VOYAGE, chartId, freightId, type Voyage } from './voyage';

/**
 * v14: guarda carta e contrato do Entrepostos.
 * v15: regras novas (docs/propostas/regras/PLANO.md): missões, produção das construções, bônus dos temas e cartas da era.
 * O replay de todos os modos mudou, então os saves anteriores são descartados com o aviso de versão anterior.
 * v16: teto de peças que os cercos devolvem por partida (`Rules.closedCap`).
 * v17: cada nível da vila que não abre era dá uma peça (`Rules.levelTiles`, docs/propostas/niveis/PROPOSTA.md).
 */
export const SAVE_VERSION = 17;

/** Identifica uma partida mesmo quando ela tem a mesma semente de outra. */
export const newSessionId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const isSessionId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);

export interface Save {
  v: typeof SAVE_VERSION;
  /** Presente nos saves novos. Os anteriores ainda podem ser retomados pelo mesmo replay. */
  sessionId?: string;
  seed: number;
  rulesId: string;
  mode: ModeId;
  moves: MoveRec[];
  /** Quantas vezes já desfez nesta partida (o limite vem do modo). */
  undone: number;
  score: number;
  /** Peças especiais que entraram nesta partida (mudam a sequência da pilha). */
  specials: SpecialKind[];
  /** Só Entrepostos: carta e contrato são fixados antes da primeira jogada. */
  voyage?: Voyage;
}

/**
 * Regras: padrão ← tema ← modo. O desafio do dia ignora as regras do tema (é igual para todos) e soma a regra do dia,
 * que sai da semente (AAAAMMDD local): o save já a guarda, então o replay refaz a mesma regra.
 */
export const gameRules = (t: Pick<Theme, 'rules'>, seed: number, m: Mode, voyage: Voyage): Rules => ({
  ...DEFAULT_RULES,
  ...(m.daily ? {} : t.rules),
  ...modeRules(m, seed),
  ...(m.id === 'entrepostos' ? voyage : {}),
});

const okMove = (m: unknown) => Array.isArray(m) && m.length >= 3 && m.length <= 6 && m.every(Number.isInteger) && m[2] >= 0 && m[2] < 6 && m.slice(3).every((p) => p === 0 || p === 1);

/**
 * Aceita só saves completos da versão atual.
 * Sem `anyTheme`, um save de tema que saiu ou foi fundido (sakura, viking, vale...) é recusado: a regra dele
 * mudou ou sumiu, e o replay não bateria. Com `anyTheme`, só o formato do id conta (a importação do backup).
 */
export function validSave(raw: unknown, anyTheme = false): Save | null {
  const s = raw as (Omit<Partial<Save>, 'v'> & { v?: number }) | null;
  if (!s || typeof s !== 'object') return null;
  const voyage = s.mode === 'entrepostos';
  if (s.v !== SAVE_VERSION || (s.sessionId !== undefined && !isSessionId(s.sessionId))
    || (voyage ? !chartId(s.voyage?.layout) || !freightId(s.voyage?.freight) : s.voyage !== undefined)) return null;
  if (!Number.isInteger(s.seed) || s.seed! <= 0 || typeof s.rulesId !== 'string' || !(anyTheme ? /^[a-z][a-z0-9_-]{0,31}$/.test(s.rulesId) : THEMES.some((t) => t.id === s.rulesId))
    || !MODES.some((m) => m.id === s.mode) || !Number.isInteger(s.undone) || s.undone! < 0 || !Array.isArray(s.moves)
    || !s.moves.every(okMove) || !Number.isFinite(s.score) || !Array.isArray(s.specials) || !s.specials.every((k) => SPECIAL_KINDS.includes(k))) return null;
  return s as Save;
}

/**
 * Lê o texto guardado: o save, se vale, e se o que havia era de uma versão anterior ou de um tema que saiu (para o aviso de
 * "versão anterior"). Texto ilegível ou de outra coisa não é save antigo: some sem aviso.
 */
export function parseSave(text: string | null): { save: Save | null; old: boolean } {
  try {
    const raw = JSON.parse(text ?? 'null') as { v?: unknown } | null;
    const save = validSave(raw);
    return { save, old: !save && ((typeof raw?.v === 'number' && raw.v < SAVE_VERSION) || validSave(raw, true) !== null) };
  } catch {
    return { save: null, old: false };
  }
}

/**
 * A partida do save refeita pelo replay, com as regras que o `main.ts` usa ao retomá-la (tema, modo, carta e frete do save);
 * null se alguma jogada não entra ou o placar não bate (save de uma regra que mudou). `each` vê cada jogada, como em `replayGame`.
 */
export function restoreGame(s: Save, each?: (res: PlaceResult, game: Game) => void): Game | null {
  const game = new Game(s.seed, gameRules(themeById(s.rulesId), s.seed, modeById(s.mode), s.voyage ?? DEFAULT_VOYAGE), s.specials);
  return replayGame(game, s.moves, each) === s.moves.length && game.board.score === s.score ? game : null;
}

/** O que o backup aceita na chave da partida: o save que vale e o de versão anterior, que o carregamento descarta com o aviso (recusá-lo barrava também os recordes e o progresso do arquivo). */
export function importableSave(text: string) {
  const { save, old } = parseSave(text);
  return save !== null || old;
}
