// Jogada automática: as N peças de uma vez (`?auto`, `?stress`, bancada e ganchos) e a partida que se joga sozinha (`?demo`), tiradas
// do main.ts (ponto 7 da auditoria). O que elas usam da partida chega por `AutoplayHost`; `game` e `moves` mudam a cada partida e
// são lidos na hora, por getter.
import type { PlaceResult } from './core/board';
import type { Game } from './core/game';
import type { MoveRec } from './core/replay';
import { mulberry32 } from './core/rng';
import type { World } from './render/world';
import type { Theme } from './themes/themes';
import type { Hud } from './ui/hud';
import type { Minimap } from './ui/minimap';

/** O que a jogada automática usa do main.ts. */
export interface AutoplayHost {
  readonly hud: Hud;
  readonly world: World;
  readonly minimap: Minimap;
  readonly game: Game;
  readonly moves: MoveRec[];
  /** Jogadas até a faixa de controles sumir. */
  hintMoves(): number;
  noteTurn(res: PlaceResult): void;
  shownTheme(): Theme;
  refreshTradeMarks(): void;
  frameCamera(instant: boolean): void;
  refreshHud(instant: boolean): void;
  scheduleGameOver(): void;
  setHover(h: { q: number; r: number }): void;
  rotate(dir: 1 | -1): void;
  updateGhost(): void;
  place(q: number, r: number): void;
}

/** Monta a jogada automática sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function autoplay(h: AutoplayHost) {
  const { hud, world, minimap, hintMoves, noteTurn, shownTheme, refreshTradeMarks, frameCamera, refreshHud, scheduleGameOver, setHover, rotate, updateGhost, place } = h;

  /** Joga N peças instantaneamente com a IA gulosa (captura de tela e teste de carga). */
  function autoPlace(n: number, infinite: boolean) {
    if (infinite) h.game.stack = n + 10;
    const t0 = performance.now();
    const placed = [];
    // Gerador próprio: com ?seed, o tabuleiro de exemplo sai igual a cada carga (capturas comparáveis).
    const rand = mulberry32(h.game.seed ^ 0x5eed);
    for (let i = 0; i < n && h.game.current; i++) {
      const m = h.game.bestMove(rand);
      if (!m) break;
      h.game.rot = m.rot;
      const res = h.game.place(m.q, m.r);
      if (!res) break;
      placed.push(res.placed);
      // As jogadas entram na lista: o filme e a gravação refazem o mapa por elas.
      h.moves.push([m.q, m.r, m.rot]);
      noteTurn(res);
      while (h.game.discardIfStuck());
    }
    if (h.moves.length >= hintMoves()) hud.hint.style.opacity = '0';
    const logic = performance.now() - t0;
    const t1 = performance.now();
    world.placeInstant(placed, h.game.board);
    const bake = performance.now() - t1;
    hud.renderQuests(h.game.board.quests, shownTheme());
    refreshTradeMarks();
    minimap.rebuild(h.game.board.list, shownTheme().terrainColors, h.game.board.ports);
    frameCamera(true);
    refreshHud(true);
    scheduleGameOver();
    return { logic, bake, tiles: h.game.board.list.length };
  }

  let demoClock = 0;
  function demoStep(dt: number) {
    demoClock += dt;
    if (demoClock < 0.9 || !h.game.current) return;
    demoClock = 0;
    const m = h.game.bestMove();
    if (!m) return;
    setHover({ q: m.q, r: m.r });
    while (h.game.rot !== m.rot) rotate(1);
    updateGhost();
    setTimeout(() => place(m.q, m.r), 380);
  }

  return { autoPlace, demoStep };
}
