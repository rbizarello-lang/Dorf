// Ganchos de depuração e de captura (`window.__*`, tabela em `docs/GANCHOS.md`): nada do jogo os chama. Eles saíram do main.ts
// (ponto 7 da auditoria, dezembro de 2026) para o arquivo do jogo ficar com o jogo. O estado que o main.ts troca (a partida,
// a casa sob o mouse, o giro) chega por `DebugCtx`, com leitura e escrita ao vivo.
import * as THREE from 'three/webgpu';
import type { Game } from './core/game';
import { DEFAULT_RULES } from './core/board';
import { levelOfEra } from './core/levels';
import type { MoveRec } from './core/replay';
import type { SpecialKind } from './core/specials';
import { T, rotateEdges } from './core/tiles';
import { DIRS, edgeMid, hexToWorld, hkey, unkey } from './core/hex';
import { ASCENT_FOOT, villageBy } from './render/ascentLayer';
import { ARTE_ON, parseArte } from './render/arte';
import { groundMap } from './render/groundMap';
import { U } from './render/materials';
import { P } from './render/post';
import { WX } from './render/skyPalette';
import { LUZ, type Luz, type LuzSpec, type PassingWeather, type Quality, type TimeOfDay, type World } from './render/world';
import type { Theme } from './themes/themes';
import { VIDEO_QUALITIES, type Capture } from './ui/capture';
import type { LevelMoment } from './ui/levelMoment';
import type { Hud } from './ui/hud';
import { MONUMENT_KINDS } from './ui/progress';
import { setRetalho } from './ui/retalho';

/**
 * Os ganchos `window.__*` num tipo só. Todos opcionais: só existem depois de instalados (`installDebugHooks` ou o trecho de depuração do main.ts).
 * Os nomes são lidos pelos scripts de captura (`scripts/*.mjs`) e listados em `docs/GANCHOS.md`: não os renomeie.
 */
export interface DebugWindow {
  __over?: () => void;
  __ui?: (v: string) => void;
  __resScale?: (s: number) => unknown;
  __sombra?: () => unknown;
  __ghostBest?: (zoom?: number) => void;
  __ghostTerra?: (kind?: string, i?: number, zoom?: number) => { q: number; r: number; rot: number; n: number } | null;
  __pouso?: (age: number) => boolean;
  __warming?: () => { mapa: boolean; pilha: boolean };
  __trace?: () => unknown;
  __placeGhost?: () => boolean;
  __drop?: (t?: number) => number;
  __contacts?: () => { key: number; t: number }[];
  __ticks?: () => number;
  __ghostCost?: (n?: number, pausa?: number) => Promise<{ ghost: number[]; stamp: number[]; frame: number[]; uploads: number }>;
  __ghostSweep?: (n?: number, passo?: number, espera?: number) => Promise<{ pintou: number; depois: number }>;
  __autoUntil?: (kinds?: number, max?: number) => number;
  __ghostWater?: () => number;
  __focus?: (t: number, zoom?: number) => boolean;
  __coast?: (i?: number, zoom?: number) => boolean;
  __water?: (i?: number, zoom?: number, mar?: boolean) => unknown;
  __celebrate?: () => void;
  __egg?: (id: string) => string | null;
  __pos?: (o: Partial<Record<'sharpness' | 'aberration' | 'grain' | 'ink' | 'crisp' | 'blurPx', number>>) => unknown;
  __luz?: (o: Partial<World['luz']>) => void;
  __luzPreset?: (p: Luz, ajuste?: Partial<LuzSpec>) => void;
  __arte?: (q: string) => string[];
  __arteAjuste?: (o: Parameters<World['arteAjuste']>[0]) => unknown;
  __weather?: (kind: PassingWeather | null, age?: number) => void;
  __ripple?: (age: number) => void;
  __poeira?: (kind?: 'pouso' | 'obra' | 'roda', age?: number) => string | null;
  __vento?: (on: number) => void;
  __fusao?: (on: number) => void;
  __estacaoMeio?: (s: number | null) => void;
  __horaMeio?: (tod: TimeOfDay | null, k?: number) => void;
  __brisa?: (on: number) => void;
  __crescer?: (on: number) => void;
  __cresce?: (age: number) => unknown;
  __veleiros?: (zoom?: number) => unknown;
  __tempo?: (s: number) => unknown;
  __plaza?: (zoom?: number) => string[];
  __era?: (era: number, age?: number, zoom?: number) => void;
  __nivel?: (level: number, age?: number, zoom?: number) => void;
  __mark?: (zoom?: number) => boolean;
  __site?: (zoom?: number) => string | null;
  __relief?: (i?: number, zoom?: number, frente?: boolean) => string | null;
  __cordada?: (i?: number, idade?: number, zoom?: number) => unknown;
  __chamine?: (i?: number, zoom?: number, tilt?: number) => number[] | null;
  __cordadaPose?: (i?: number) => unknown;
  __bridge?: (i?: number, zoom?: number) => number | null;
  __step?: (kind?: 'rail' | 'water' | 'field', i?: number, zoom?: number) => unknown;
  __patamar?: (i?: number, zoom?: number, giro?: number) => unknown;
  __sluice?: (i?: number, idade?: number, zoom?: number) => unknown;
  __fall?: (i?: number, zoom?: number) => unknown;
  __mill?: (i?: number, zoom?: number) => unknown;
  __passeio?: () => unknown;
  __casas?: () => unknown;
  __vida?: () => unknown;
  __gente?: () => unknown;
  __banca?: () => unknown;
  __enterStreet?: (x: number, z: number, yaw?: number) => boolean;
  __goto?: (q: number, r: number, zoom?: number, dx?: number, dz?: number, yaw?: number) => void;
  __tiles?: () => { q: number; r: number; level: number; edges: number[] }[];
  __isle?: () => [number, number][][];
  __cells?: () => { q: number; r: number; level: number; x: number; y: number }[];
  __pick?: (x: number, y: number) => [number, number] | null;
  __special?: (i?: number, zoom?: number) => string | null;
  __wonder?: (stage?: number, zoom?: number) => boolean;
  __span?: () => unknown;
  __muralha?: (zoom?: number, giro?: number) => boolean;
  __morador?: (i?: number, zoom?: number) => boolean;
  __barca?: (i?: number, zoom?: number) => { x: number; z: number; hx: number; hz: number; phase: string; tiles: number } | null;
  __carro?: (i?: number, zoom?: number) => { x: number; z: number; wait: number } | null;
  __tropa?: (i?: number, zoom?: number) => { x: number; z: number; n: number; wait: number } | null;
  __trem?: (i?: number, zoom?: number, seconds?: number) => { x: number; z: number; heading: number; vis: number; n: number } | null;
  __cortejo?: (zoom?: number, seconds?: number) => { x: number; z: number; s: number; total: number; phase: string } | null;
  __oficio?: (what?: string, i?: number, zoom?: number) => { x: number; z: number; n: number } | null;
  __rebanho?: (i?: number, zoom?: number) => { x: number; z: number; heading: number; resting: boolean; fete: boolean; formed: boolean } | null;
  __elenco?: (seconds?: number) => { gente: number; rebanhos: number } | null;
  __lanternas?: (seconds?: number, zoom?: number) => { x: number; z: number } | null;
  __rua?: (i?: number, zoom?: number, tilt?: number) => { x: number; z: number; n: number } | null;
  __feira?: (zoom?: number) => { x: number; z: number; gente: number } | null;
  __bando?: (i?: number, zoom?: number, alto?: boolean) => { x: number; y: number; z: number } | null;
  __balao?: (i?: number, zoom?: number) => { x: number; y: number; z: number } | null;
  __migracao?: (zoom?: number, at?: number) => { x: number; y: number; z: number } | null;
  __folk?: (i?: number, zoom?: number, kind?: string) => boolean;
  __fishing?: (i?: number, pier?: boolean, zoom?: number) => boolean;
  __deco?: (prefix: string, i?: number, zoom?: number) => string | null;
  __jardim?: (i?: number, zoom?: number, giro?: number, tilt?: number) => { x: number; z: number } | null;
  __fauna?: (i?: number, zoom?: number) => string | null;
  __pasto?: (i?: number, zoom?: number) => { x: number; z: number; n: number } | null;
  __spur?: () => boolean;
  __river?: (zoom?: number, lake?: number) => boolean;
  __holdTrade?: (zoom?: number) => boolean;
  __trade?: (coin?: boolean, zoom?: number) => boolean;
  __boat?: (zoom?: number, i?: number) => boolean;
  __hills?: () => { rebakes: number; ms: number; total: number };
  __tiers?: () => unknown;
  __miolo?: () => unknown;
  __living?: () => unknown;
  __arvores?: () => unknown;
  __placeBest?: () => boolean;
  __momento?: () => { phase: string; t: number };
  __ghostSynergy?: (commit?: boolean) => number;
  __video?: (o?: { kind?: string; height?: number; quality?: string }) => Promise<unknown>;
  __photo?: (o?: { size?: string }) => Promise<unknown>;
  __toasts?: (text?: string, kind?: string) => unknown;
  __follow?: () => unknown;
  __tips?: () => unknown;
  __bench?: unknown;
  __stats?: object;
  __vbuf?: (n?: number) => unknown;
  __load?: unknown;
  __mini?: (o?: { dead?: number; near?: number; span?: number; radius?: number }) => unknown;
  __pools?: () => unknown;
  __ground?: () => unknown;
  __gpu?: () => unknown;
  __perf?: (seconds?: number) => Promise<Record<string, unknown>>;
  __perfResult?: unknown;
  __gallery?: string[];
  __visualState?: () => unknown;
}

/** A janela vista como `DebugWindow`: o único cast dos ganchos. Quem chama um gancho que o próprio jogo instala usa `dbg.__x!(...)`. */
export const dbg = window as unknown as DebugWindow;

/**
 * O que os ganchos usam do main.ts. `game`, `moves` e `undone` mudam a cada partida: são lidos na hora, por getter. O resto
 * (`world`, `hud`, `capture` e as funções) é lido uma vez, em `installDebugHooks`: no main.ts são `const` ou funções e não podem
 * passar a ser reatribuídos sem virar getter aqui também.
 */
export interface DebugCtx {
  readonly world: World;
  readonly hud: Hud;
  readonly capture: Capture;
  readonly moment: LevelMoment;
  readonly game: Game;
  readonly moves: readonly (readonly number[])[];
  readonly undone: number;
  /** A casa sob o mouse (o fantasma) e os passos de giro da peça: os ganchos os mudam como o mouse e o teclado mudariam. */
  hover: { q: number; r: number } | null;
  rotSteps: number;
  autoPlace(n: number, infinite: boolean): unknown;
  chooseBlessing(pick: number): boolean;
  newGame(seed: number, replay: readonly MoveRec[], expectScore?: number, undos?: number, specials?: readonly SpecialKind[]): boolean;
  place(q: number, r: number): void;
  rotate(dir: 1 | -1): void;
  screenOf(q: number, r: number, y?: number): ReturnType<World['project']>;
  setWeather(kind: PassingWeather | null, age?: number): void;
  showGameOver(again?: boolean): void;
  shownTheme(): Theme;
  undo(): void;
  updateGhost(): void;
}

/** Põe os ganchos em `window`. Roda uma vez, no fim do main.ts, antes de a partida abrir (o `start` usa alguns). */
export function installDebugHooks(ctx: DebugCtx) {
  // Passeio: o objeto vivo, para capturas na altura da rua.
  dbg.__passeio = () => ctx.world.street;
  dbg.__casas = () => ctx.world.streetHouses;
  dbg.__vida = () => ctx.world.life;
  dbg.__gente = () => ctx.world.streetFigures;
  dbg.__banca = () => ctx.world.streetThings;
  dbg.__enterStreet = (x, z, yaw) => ctx.world.enterStreet(x, z, yaw);
  const { world, hud, capture, moment, autoPlace, chooseBlessing, newGame, place, rotate, screenOf, setWeather, showGameOver, shownTheme, undo, updateGhost } = ctx;
  // Ajuda para capturas de tela automatizadas: mostra a peça atual na melhor posição.
  dbg.__over = () => showGameOver();
  // Interface ao vivo, para o antes e depois na mesma carga: `__ui('retalho')` liga, `__ui('')` volta à de sempre.
  dbg.__ui = (v) => setRetalho(v === 'retalho', shownTheme().ui);

  // A virada de nível (`ui/levelMoment.ts`): em que ponto o passeio está e há quantos segundos a jogada saiu.
  dbg.__momento = () => moment.state;

  // O preparo dos materiais que ainda não apareceram (`warmKits.ts`) segue em curso? A pilha só prepara os dela quando está na tela.
  dbg.__warming = () => ({ mapa: world.warming, pilha: world.preview.warming });

  // Sombra do sol em uso (única ou cascatas), para conferir a troca de nível com a partida aberta (smoke `troca-de-qualidade`).
  dbg.__sombra = () => world.shadowInfo();
  // Resolução dinâmica à mão (A9): `__resScale(0.6)` põe o degrau como o Auto poria e devolve o tamanho desenhado e a escala da
  // ampliação nítida. O Auto, se estiver ligado, pode mudar o degrau de novo no quadro seguinte.
  dbg.__resScale = (s) => {
    world.setResolutionScale(Math.min(1, Math.max(0.5, Number(s) || 1)));
    return world.drawInfo();
  };

  // A captura lê este retrato entre quadros. O contador do renderizador do mapa avança com o desenho,
  // mesmo entre as publicações de __stats, e não inclui o canvas da pilha.
  dbg.__visualState = () => {
    const { camera, rig, renderer } = world;
    const { calls, drawCalls } = renderer.info.render;
    return {
      render: calls,
      draws: drawCalls,
      backend: world.backend,
      quality: world.quality,
      tiles: ctx.game.board.list.length,
      buffer: world.drawInfo(),
      pose: {
        // A altura no relevo entra na pose efetiva da câmera, separada do destino horizontal do rig.
        at: [rig.target.x, rig.target.z, rig.dist, rig.yaw, rig.tilt],
        goal: [rig.goal.x, rig.goal.z, rig.goalDist, rig.goalYaw, rig.goalTilt],
        camera: [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, camera.aspect],
      },
      pending: world.pending(),
      trees: world.closeStats(),
      settling: world.settlingWhy(),
      light: {
        hour: world.timeOfDay,
        /** Hora do caminho, na passagem entre dia e noite (`SkyDriver.hour`). */
        passing: world.hour,
        preset: world.luzPreset,
        weather: world.passingWeather,
        values: [...U.sunDir.value.toArray(), ...U.sun.value.toArray(), U.night.value, U.lamps.value],
      },
    };
  };

  dbg.__ghostBest = (zoom) => {
    // Com `zoom` (capturas do estudo R7a) a jogada é a 1ª do ranking, que é determinística; sem ele, a da IA gulosa (desempate sorteado).
    const m = zoom ? ctx.game.rankMoves(1)[0] ?? ctx.game.bestMove() : ctx.game.bestMove();
    if (!m) return;
    ctx.hover = { q: m.q, r: m.r };
    while (ctx.game.rot !== m.rot) rotate(1);
    updateGhost();
    const { x, z } = hexToWorld(m.q, m.r);
    world.rig.goal.set(x, 0, z);
    // Com `zoom`, a câmera vai direto ao fantasma (capturas do estudo R7a).
    if (zoom) {
      world.rig.target.set(x, 0, z);
      world.rig.dist = world.rig.goalDist = zoom;
    }
  };

  // Terra contínua: põe o fantasma na i-ésima jogada de um tipo (a ordem é a do ranking de pontos): `'cresce'` (junta uma mancha antiga), `'fecha'`
  // (fecha uma mancha), `'agua'` (a água dela molha terras antigas) ou `'une'` (junta duas manchas ou mais). Devolve `{ q, r, rot, n }` (n = quantas
  // há) ou null; com `zoom`, a câmera vai ao fantasma. Capturas do fantasma da paisagem.
  dbg.__ghostTerra = (kind = 'cresce', i = 0, zoom) => {
    if (!ctx.game.current || !ctx.game.rules.terra) return null;
    const found: { q: number; r: number; rot: number; points: number; w: number }[] = [];
    for (const k of ctx.game.board.frontier) {
      const [q, r] = unkey(k);
      for (let rot = 0; rot < 6; rot++) {
        ctx.game.rot = rot;
        const v = ctx.game.terraView(q, r);
        if (!v) continue;
        const ok = kind === 'fecha' ? v.patches.some((p) => p.closes) : kind === 'agua' ? v.moist.length > 0 : kind === 'une' ? v.patches.some((p) => p.merged > 1) : v.patches.some((p) => p.merged > 0 && !p.closes && p.area >= 1.5 && p.area <= 12);
        if (ok) found.push({ q, r, rot, points: ctx.game.preview(q, r)?.points ?? 0, w: kind === 'agua' ? v.moist.length : 0 });
      }
    }
    ctx.game.rot = 0;
    found.sort((a, b) => b.w - a.w || b.points - a.points || a.q - b.q || a.r - b.r || a.rot - b.rot);
    const m = found[i];
    if (!m) return null;
    ctx.hover = { q: m.q, r: m.r };
    while (ctx.game.rot !== m.rot) rotate(1);
    updateGhost();
    const { x, z } = hexToWorld(m.q, m.r);
    world.rig.goal.set(x, 0, z);
    if (zoom) {
      world.rig.target.set(x, 0, z);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return { q: m.q, r: m.r, rot: m.rot, n: found.length };
  };

  // Congela o mundo e põe o pouso que fecha uma mancha (laço dourado, chão que respira, peça que sobe) na idade dada, em segundos (0 a 2,5); depois de `__placeGhost` numa jogada que fecha.
  // Chamava-se `__land`, nome que o gancho da conferência de cena (abaixo) também usa e que, posto depois, apagava este.
  dbg.__pouso = (age) => {
    world.timeScale = 0;
    return world.seekLand(age);
  };

  dbg.__trace = () => world.traceInfo();

  // Coloca a peça exatamente onde o fantasma está (a mesma jogada que o __ghostBest mostrou: o bestMove sorteia empates).
  dbg.__placeGhost = () => {
    if (!ctx.hover || !ctx.game.current || !ctx.game.board.frontier.has(hkey(ctx.hover.q, ctx.hover.r))) return false;
    // As cartas de era que o `?auto=` deixou na mesa seguram a jogada: escolhe a primeira de cada uma (depuração).
    while (ctx.game.offers.length) ctx.game.choose(0);
    place(ctx.hover.q, ctx.hover.r);
    return true;
  };

  // Congela o mundo e leva a peça caindo ao instante `t` (s desde o clique). No pouso novo (`landing.ts`) a peça sobe até 0,07, toca o
  // chão aos 0,27 (0,2 com `?pouso=curto`, 0,16 com `?pouso=base`) e vira chão 0,55 s depois do contato (1,2 s com obra).
  // Com `t` nulo, solta o mundo. Capturas antes e depois do pouso sem depender do relógio.
  dbg.__drop = (t) => {
    if (t === undefined) {
      world.timeScale = 1;
      return 0;
    }
    world.timeScale = 0;
    return world.seekDrops(t);
  };
  // Os contatos com o chão que já saíram (chave da peça e instante da queda; -1 = saiu na reconstrução do mapa): cada jogada dá um só.
  dbg.__contacts = () => world.contacts.slice();
  // Obras em curso (`works.ts`): onde, há quanto tempo, quantas construções e plantas, e quando acaba.
  (dbg as Record<string, unknown>).__obra = (seek?: number) => { if (seek !== undefined) for (const s of world.works.sites.values()) s.t0 = world.time - seek; return [...world.works.sites].map(([k, s]) => { const c = world.works.centerOf(k); return { q: unkey(k)[0], r: unkey(k)[1], x: c?.x, z: c?.z, t: world.time - s.t0, end: s.end, jobs: s.jobs.map((j) => ({ key: s.slots[j.k]?.pool.tag, t0: j.t0, dur: j.dur, x: j.x, z: j.z, tall: j.tall })), rows: s.rows.length, sowers: s.sowers.length, hands: world.works.hands.length, via: s.lay?.roadEnd ?? 0, agua: s.lay?.waterEnd ?? 0, over: !!s.lay?.way.over, de: [s.lay?.way.roads.length ?? 0, s.lay?.way.waters.length ?? 0] }; }); };
  // A vila sobe ao nível `n` como na jogada (a reforma casa a casa); `__nivel` mostra o nível de uma vez.
  (dbg as Record<string, unknown>).__sobe = (n: number) => world.levelUp(n);
  // Quantas pessoas de obra a `Life` desenha agora (depois de desfazer ou recarregar tem de ser zero).
  (dbg as Record<string, unknown>).__maos = () => world.life.hands.length;
  // Obras em peça já pronta (`World.upkeep`): reforma, safra e chegada. `seek` leva todas àquele instante.
  (dbg as Record<string, unknown>).__lida = (seek?: number) => { if (seek !== undefined) for (const s of world.upkeep.sites.values()) s.t0 = world.time - seek; return [...world.upkeep.sites].map(([k, s]) => { const c = world.upkeep.centerOf(k); return { q: unkey(k)[0], r: unkey(k)[1], x: c?.x, z: c?.z, mode: s.mode, t: world.time - s.t0, end: s.end, jobs: s.jobs.length, rows: s.rows.length, key: s.keys.find((_, i) => s.slots[i]) }; }); };
  // Quantos quadros o mundo já andou: quem leva a queda a um instante com `__drop` espera um quadro de verdade antes de olhar.
  dbg.__ticks = () => world.ticks;

  // Custo de mover o fantasma: passa por até `n` casas da fronteira (uma por quadro) e devolve, por troca de casa, os ms da montagem
  // da peça (`setGhost`) e da pré-visualização no mapa do chão (o GPU não entra: ele só enfileira o envio das texturas).
  dbg.__ghostCost = async (n = 20, pausa = 0) => {
    const cells = [...ctx.game.board.frontier].slice(0, n).map((k) => unkey(k));
    const out = { ghost: [] as number[], stamp: [] as number[], frame: [] as number[], uploads: 0 };
    // `pausa` (ms) = quanto o fantasma fica parado em cada casa: 0 é uma varredura rápida do mouse; 150 deixa o campo entrar nos mapas.
    const up0 = groundMap.uploads;
    for (const [q, r] of cells) {
      ctx.hover = { q, r };
      updateGhost();
      const t0 = performance.now();
      await new Promise<void>((res) => requestAnimationFrame(() => res()));
      out.frame.push(performance.now() - t0);
      out.ghost.push(world.ghostMs);
      if (pausa) await new Promise<void>((res) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => res())), pausa));
      out.stamp.push(world.stampMs);
    }
    out.uploads = groundMap.uploads - up0;
    return out;
  };

  // Varredura do mouse mais rápida que o desenho: troca de casa a cada `passo` ms, chamando a pintura do mapa a cada troca, e devolve quantas vezes o campo foi pintado.
  dbg.__ghostSweep = async (n = 24, passo = 30, espera = 300) => {
    const cells = [...ctx.game.board.frontier].slice(0, n).map((k) => unkey(k));
    const r0 = world.stampRuns;
    for (const [q, r] of cells) {
      ctx.hover = { q, r };
      updateGhost();
      world.restampNow();
      await new Promise<void>((res) => setTimeout(res, passo));
      world.restampNow();
    }
    const pintou = world.stampRuns - r0;
    // Parado na última casa: depois de ~120 ms o campo entra.
    await new Promise<void>((res) => setTimeout(res, espera));
    world.restampNow();
    return { pintou, depois: world.stampRuns - r0 - pintou };
  };

  // Joga com a IA (sem animação) até a peça da vez ter rio e pelo menos `kinds` terrenos diferentes (capturas do fantasma com paisagem variada).
  // Devolve quantas peças pôs, ou -1 se não achou em `max`.
  dbg.__autoUntil = (kinds = 3, max = 40) => {
    for (let i = 0; i < max && ctx.game.current; i++) {
      const e = ctx.game.current.edges;
      if (e.includes(T.Water) && new Set(e).size >= kinds) return i;
      if (ctx.game.offers.length) return -1;
      autoPlace(1, false);
    }
    return -1;
  };

  // Captura do moinho d'água: joga até a peça da vez ter rio e uma jogada com interação de moinho; coloca-a e devolve quantas jogou e centra a câmera nela (`zoom` opcional) (-1 se não achou, -2 se há cartas da era a escolher).
  (window as unknown as { __moinho: (max?: number, zoom?: number) => number }).__moinho = (max = 200, zoom) => {
    for (let i = 0; i < max && ctx.game.current; i++) {
      if (ctx.game.current.edges.includes(T.Water)) {
        for (const k of ctx.game.board.frontier) {
          const [q, r] = [(k >> 13) - 4096, (k & 8191) - 4096];
          for (let rot = 0; rot < 6; rot++) {
            ctx.game.rot = rot;
            const c = ctx.game.check(q, r)!;
            if (c.valid && c.synergies.some((s) => s.kind === 'mill')) { ctx.hover = { q, r }; while (ctx.game.rot !== rot) rotate(1); place(q, r); const { x, z } = hexToWorld(q, r); world.rig.goal.set(x, 0, z); world.rig.target.set(x, 0, z); if (zoom) world.rig.dist = world.rig.goalDist = zoom; return i; }
          }
        }
        ctx.game.rot = 0;
      }
      if (ctx.game.offers.length) return -2;
      autoPlace(1, false);
    }
    return -1;
  };

  // Águas que descem: põe o fantasma na jogada em que a água da peça rende mais (devolve o ganho, 0 se a peça da vez não tem rio).
  dbg.__ghostWater = () => {
    const def = ctx.game.current;
    if (!def) return 0;
    let best: { q: number; r: number; rot: number; gain: number } | null = null;
    for (const k of ctx.game.board.frontier) {
      const [q, r] = unkey(k);
      for (let rot = 0; rot < 6; rot++) {
        const c = ctx.game.board.checkDef(q, r, def, rot);
        if (c.valid && c.water && (!best || c.water.gain > best.gain)) best = { q, r, rot, gain: c.water.gain };
      }
    }
    if (!best) return 0;
    ctx.hover = { q: best.q, r: best.r };
    while (ctx.game.rot !== best.rot) rotate(1);
    updateGhost();
    const { x, z } = hexToWorld(best.q, best.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    return best.gain;
  };

  // Centraliza a câmera na peça com mais bordas de um terreno (?focus=4 para rios, nas capturas).
  dbg.__focus = (t, zoom) => {
    let best: { q: number; r: number; n: number } | null = null;
    for (const p of ctx.game.board.list) {
      const n = p.edges.filter((e) => e === t).length;
      if (n && (!best || n > best.n)) best = { q: p.q, r: p.r, n };
    }
    if (!best) return false;
    const { x, z } = hexToWorld(best.q, best.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };

  // Centraliza a câmera na i-ésima peça mais longe do centro do mapa (a costa, para conferir a areia e a espuma do mar nas capturas).
  dbg.__coast = (i = 0, zoom) => {
    const far = ctx.game.board.list.map((p) => ({ p, d: Math.hypot(hexToWorld(p.q, p.r).x, hexToWorld(p.q, p.r).z) })).sort((a, b) => b.d - a.d);
    const t = far[Math.min(i, far.length - 1)]?.p;
    if (!t) return false;
    const { x, z } = hexToWorld(t.q, t.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };

  // Águas que descem: centraliza na i-ésima nascente (ou, com `mar`, no ponto onde o curso chegou ao mar) e devolve o estado da água.
  dbg.__water = (i = 0, zoom, mar = false) => {
    const st = ctx.game.board.waterNow();
    const springs = ctx.game.board.list.filter((p) => p.spring);
    const sea = ctx.game.board.list.filter((p) => p.heights && p.edges.filter((e) => e === T.Water).length >= 3 && st.flow.has(p.key));
    const t = (mar ? sea : springs)[i];
    if (t) {
      const { x, z } = hexToWorld(t.q, t.r);
      world.rig.goal.set(x, 0, z);
      world.rig.target.set(x, 0, z);
      if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    }
    return { springs: springs.length, flowing: st.flow.size, reached: st.reached.size, lakes: sea.length, at: t ? [t.q, t.r] : null };
  };
  // Dispara a onda do chão no foco da câmera, já com `age` segundos (capturas com ?timescale=0.01).
  dbg.__celebrate = () => {
    world.halo(world.rig.target.x, world.rig.target.z, 2);
    world.flushBirds(world.rig.target.x, world.rig.target.z);
  };
  // Toca os efeitos de evento, céu e som de um easter egg do tema no foco da câmera (o kit na peça só nasce numa jogada).
  dbg.__egg = (id) => {
    const egg = shownTheme().eggs?.find((e) => e.id === id);
    if (!egg) return null;
    world.playEgg(egg, world.rig.target.x, world.rig.target.z);
    return egg.name;
  };
  // Experimentos do pós (nitidez, lente, grão, traço): mexe nos uniformes de `P` sem recompilar, para comparar na mesma cena.
  dbg.__pos = (o) => {
    for (const k of ['sharpness', 'aberration', 'grain', 'ink', 'crisp', 'blurPx'] as const) if (typeof o?.[k] === 'number' && Number.isFinite(o[k])) P[k].value = o[k]!;
    return { sharpness: P.sharpness.value, aberration: P.aberration.value, grain: P.grain.value, ink: P.ink.value, crisp: P.crisp.value, blurPx: P.blurPx.value, tilt: P.tilt.value, tiltTop: P.tiltTop.value, tiltFoot: P.tiltFoot.value, focalLength: P.focalLength.value, dist: world.rig.dist };
  };
  // Experimentos de luz: `__luz` mexe por cima da hora (giro, elevação, luz direta, céu); `__luzPreset` troca o preset e,
  // com `ajuste`, os números dele (só nesta aba).
  dbg.__luz = (o) => {
    Object.assign(world.luz, o);
    world.refreshSky();
  };
  dbg.__luzPreset = (p, ajuste) => {
    if (!Object.hasOwn(LUZ, p)) return;
    world.luzPreset = p;
    if (ajuste && LUZ[p]) Object.assign(LUZ[p]!, ajuste);
    world.refreshSky();
  };
  // Pacote de arte (A1 e A2, `?arte`): `__arte('1,pintor')` liga exatamente essas partes (lista fixa, `parseArte`) e devolve as ligadas;
  // com `?arte=base` na URL os nós não estão nos shaders e nada liga. `__arteAjuste({ sea, land, lutK, ... })` afina os números do tema nesta aba.
  dbg.__arte = (q) => {
    world.setArte(parseArte(String(q)));
    return [...ARTE_ON];
  };
  dbg.__arteAjuste = (o) => world.arteAjuste(o);
  dbg.__weather = (kind, age = 0) => {
    if (kind !== null && !Object.hasOwn(WX, kind)) return;
    setWeather(kind, age);
  };
  // A poeira no foco da câmera: o anel do pouso, o pé da casa mais perto ou o rastro de uma roda. Com `age` (segundos), congela o mundo nessa idade
  // dela, para a captura por software. Devolve a cor do pó ali.
  dbg.__poeira = (kind = 'obra', age) => world.raiseDust(kind, age);
  dbg.__ripple = (age) => world.ripple(world.rig.target.x, world.rig.target.z, 1, age);
  // Ritmo do mundo (A4): liga e desliga um vento só e a fusão da estação e da hora ao vivo (mesma ilha, antes e depois); congela
  // a estação num ponto da troca (`s` contínua de 0 a 4: 2,5 = meio outono e meio inverno; null solta); congela a troca de hora para
  // `tod` na fração `k` (null solta); e adianta o mundo `s` segundos (o vento depois de minutos de mundo, sem esperar).
  dbg.__vento = (on) => void (U.oneWind.value = on ? 1 : 0);
  dbg.__fusao = (on) => void (world.fade = !!on);
  dbg.__estacaoMeio = (s) => void (world.seasonPin = s === null ? null : THREE.MathUtils.clamp(Number(s) || 0, 0, 3.999));
  dbg.__horaMeio = (tod, k = 0.5) => world.holdSky(tod, k);
  // Brisa (A12): liga e desliga ao vivo; `__veleiros(zoom?)` devolve os veleiros ao largo e, com `zoom`, centraliza no primeiro.
  dbg.__brisa = (on) => void (world.brisa = !!on);
  // Tabuleiro que cresce (A11): liga ou desliga a onda; `__cresce(idade)` congela o mundo e o leva a `idade` s depois do último contato
  // (só para a frente), para captura em quadro fixo; devolve as instâncias crescendo e as peças refeitas (`g` = na onda).
  dbg.__crescer = (on) => void (world.cresce = !!on);
  dbg.__cresce = (age) => {
    world.timeScale = 0;
    return world.seekGrow(age);
  };
  dbg.__veleiros = (zoom) => {
    const list = world.life.sailPos();
    if (zoom && list[0]) {
      world.rig.goal.set(list[0].x, 0, list[0].z);
      world.rig.target.set(list[0].x, 0, list[0].z);
      world.rig.dist = world.rig.goalDist = THREE.MathUtils.clamp(Number(zoom) || 8, 2, 60);
    }
    return list;
  };
  dbg.__tempo = (s) => world.skip(THREE.MathUtils.clamp(Number(s) || 0, 0, 7200));

  // Centraliza a câmera no Centro e o mostra numa era (0 a 3); com `age`, a onda dourada já com essa idade em segundos.
  // Mostra os três monumentos na praça do Centro (só a imagem; não grava o progresso).
  dbg.__plaza = (zoom) => {
    const kinds = [...MONUMENT_KINDS];
    world.setMonuments(kinds);
    world.holdLevel(ctx.game.board.level);
    world.rig.goal.set(0, 0, 0);
    world.rig.target.set(0, 0, 0);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return kinds;
  };

  dbg.__era = (era, age, zoom) => {
    world.holdLevel(levelOfEra(DEFAULT_RULES, era), age ?? -1);
    world.rig.goal.set(0, 0, 0);
    world.rig.target.set(0, 0, 0);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
  };

  // O mesmo, num nível da vila (1 a 10, `core/levels.ts`): a praça, as casas e o Centro daquele nível, só na imagem.
  dbg.__nivel = (level, age, zoom) => {
    world.holdLevel(THREE.MathUtils.clamp(Math.round(Number(level) || 1), 1, DEFAULT_RULES.levelScores.length) - 1, age ?? -1);
    world.rig.goal.set(0, 0, 0);
    world.rig.target.set(0, 0, 0);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
  };

  // Centraliza a câmera no último marco de era erguido (capturas do marco).
  dbg.__mark = (zoom) => {
    const p = ctx.game.board.list.filter((t) => t.eraMark !== undefined).pop();
    if (!p) return false;
    const { x, z } = hexToWorld(p.q, p.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };

  // Centraliza a câmera num barco andando (capturas das esteiras na água).
  dbg.__site = (zoom) => {
    const found = [...ctx.game.board.list].reverse().find((p) => p.site);
    const st = found ?? ctx.game.board.sites.find((x) => !x.found);
    if (!st) return null;
    const { x, z } = hexToWorld(st.q, st.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return found ? `achado:${found.site}` : `escondido:${(st as { kind: string }).kind}`;
  };
  // Relevo decorativo: centraliza na i-ésima serra ou morro assentado e devolve qual (`peak`, `hill` ou `mosteiro`); com
  // `frente`, gira a câmera para olhar a frente do kit (a fachada do mosteiro escavado).
  dbg.__relief = (i = 0, zoom, frente) => {
    const r = world.reliefPos(i);
    if (!r) return null;
    world.rig.goal.set(r.x, 0, r.z);
    world.rig.target.set(r.x, 0, r.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    if (frente) world.rig.yaw = world.rig.goalYaw = Math.atan2(r.fx, r.fz);
    return r.kind;
  };
  // Cordada (Theme.ascent): centraliza na i-ésima trilha assentada (vila ao pé de uma serra) e solta a subida com `idade` s já
  // andados; devolve { q, r, edge, x, z } ou null.
  dbg.__cordada = (i = 0, idade = 0, zoom) => {
    const h = world.ascentAt(i, idade);
    if (!h) return null;
    // Olha à altura do guia (a encosta da vila e a serra ficam bem acima do chão do mundo).
    world.rig.goal.set(h.x, h.y, h.z);
    world.rig.target.set(h.x, h.y, h.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return h;
  };
  dbg.__chamine = (i = 0, zoom = 4, tilt = 0) => {
    const c = world.air?.litChimney(i);
    if (!c) return null;
    world.rig.goal.set(c[0], 0, c[2]);
    world.rig.target.copy(world.rig.goal);
    world.rig.dist = world.rig.goalDist = zoom;
    world.rig.tilt = world.rig.goalTilt = world.rig.clampTilt(tilt);
    return c;
  };
  dbg.__cordadaPose = (i = -1) => world.life.ropePose(i);
  // Ponte: centraliza na i-ésima ponte assentada e devolve o giro dela (capturas da ponte e do mastro baixando).
  dbg.__bridge = (i = 0, zoom) => {
    const b = world.bridgePos(i);
    if (!b) return null;
    world.rig.goal.set(b.x, 0, b.z);
    world.rig.target.set(b.x, 0, b.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return b.yaw;
  };
  // Relevo: centraliza na i-ésima borda de estrada (`rail`) ou de rio (`water`) entre níveis diferentes (a rampa ou a cachoeira),
  // ou de arrozal encaixado em arrozal (`field`: a comporta, `Theme.sluice`), vista da peça alta; devolve { q, r, edge, de, para } ou null.
  dbg.__step = (kind = 'rail', i = 0, zoom) => {
    const terr = kind === 'water' ? T.Water : kind === 'field' ? T.Field : T.Rail;
    const hits: { q: number; r: number; edge: number; de: number; para: number }[] = [];
    for (const p of ctx.game.board.list) {
      const own = world.levelOf(p.q, p.r);
      for (let e = 0; e < 6; e++) {
        if (p.edges[e] !== terr) continue;
        if (kind === 'field' && ctx.game.board.get(p.q + DIRS[e][0], p.r + DIRS[e][1])?.edges[(e + 3) % 6] !== T.Field) continue;
        const n = world.levelOf(p.q + DIRS[e][0], p.r + DIRS[e][1]);
        if (own > n) hits.push({ q: p.q, r: p.r, edge: e, de: own, para: n });
      }
    }
    const h = hits[i];
    if (!h) return null;
    const { x, z } = hexToWorld(h.q, h.r);
    const [mx, mz] = edgeMid(h.edge);
    // A meio caminho entre o centro da peça e a borda: a rampa inteira cabe no quadro.
    world.rig.goal.set(x + mx * 0.6, 0, z + mz * 0.6);
    world.rig.target.set(x + mx * 0.6, 0, z + mz * 0.6);
    // De frente para a parede, vista da casa mais baixa e um pouco de lado: se vê o perfil da rampa.
    world.rig.yaw = world.rig.goalYaw = Math.atan2(mx, mz) + 0.45;
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return h;
  };
  // Arrozal em patamares (`Theme.paddyFields.steps`): centraliza na i-ésima peça de arroz, da mais íngreme para a mais plana, vista de baixo da encosta.
  dbg.__patamar = (i = 0, zoom, giro = 0.3) => {
    const hits = ctx.game.board.list.flatMap((p) => {
      const s = world.stepsAt(p);
      return s ? [{ q: p.q, r: p.r, ...s }] : [];
    }).sort((a, b) => b.fall - a.fall);
    const h = hits[i];
    if (!h) return null;
    const { x, z } = hexToWorld(h.q, h.r);
    const y = world.heightAt(x, z);
    world.rig.goal.set(x, y, z);
    world.rig.target.set(x, y, z);
    world.rig.yaw = world.rig.goalYaw = Math.atan2(h.x, h.z) + giro;
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return { ...h, total: hits.length };
  };
  // Comporta (Theme.sluice): centraliza na i-ésima borda de arrozal entre platôs e toca o efeito com a água chegando há `idade` s.
  dbg.__sluice = (i = 0, idade = 0, zoom) => {
    const h = dbg.__step!('field', i, zoom) as { q: number; r: number } | null;
    return h && world.sluiceAt(h.q, h.r, idade) ? h : null;
  };
  // Cachoeira (R3): centraliza na i-ésima queda assentada, de frente, vista da casa mais baixa; devolve { x, z, drop, w } ou null.
  dbg.__fall = (i = 0, zoom) => {
    const f = world.falls.spots[i];
    if (!f) return null;
    const x = f.x + f.nx * 0.05, z = f.z + f.nz * 0.05;
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    world.rig.yaw = world.rig.goalYaw = Math.atan2(f.nx, f.nz) + 0.4;
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return { x: f.x, z: f.z, drop: f.drop, w: f.w };
  };
  // Centraliza de frente no i-ésimo moinho de vento (as pás) e devolve o ângulo das pás num quarto de volta, a velocidade e se está na
  // festa dos moinhos (segredo da Tulipomania: param em ~78,5°, a posição de alegria).
  dbg.__mill = (i = 0, zoom) => {
    const m = world.life.millPos(Number(i) || 0);
    if (!m) return null;
    if (zoom) {
      world.rig.goal.set(m.x, 0, m.z);
      world.rig.target.set(m.x, 0, m.z);
      world.rig.yaw = world.rig.goalYaw = Math.atan2(m.fx, m.fz) + 0.35;
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return m;
  };
  // Centraliza a câmera na casa (q, r).
  // `dx`, `dz` deslocam o alvo dentro da casa (em unidades do mundo) e `yaw` gira a câmera: capturas de um canto ou de uma borda.
  dbg.__goto = (q, r, zoom, dx = 0, dz = 0, yaw) => {
    const { x, z } = hexToWorld(q, r);
    world.rig.goal.set(x + dx, 0, z + dz);
    world.rig.target.set(x + dx, 0, z + dz);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    if (yaw !== undefined && Number.isFinite(yaw)) world.rig.yaw = world.rig.goalYaw = yaw;
  };
  // Relevo: as peças assentadas com o nível da casa e as bordas (conferir onde há vila em platô, rio entre níveis etc.).
  dbg.__tiles = () =>
    ctx.game.board.list.map((p) => ({ q: p.q, r: p.r, level: world.levelOf(p.q, p.r), edges: [...p.edges] }));
  // Separação ilha × entorno (`scripts/separacao.mjs`): os seis cantos de cada peça na tela (px CSS), no topo dela. A máscara da ilha.
  dbg.__isle = () =>
    ctx.game.board.list.map((p) => {
      const { x, z } = hexToWorld(p.q, p.r), y = world.heightOf(p.q, p.r);
      return [0, 1, 2, 3, 4, 5].map((k) => {
        const s = world.project(x + Math.cos((k * Math.PI) / 3), y, z + Math.sin((k * Math.PI) / 3));
        return [Math.round(s.x * 10) / 10, Math.round(s.y * 10) / 10] as [number, number];
      });
    });
  // Relevo: as casas vazias da fronteira com o nível e o ponto da tela onde cada uma aparece (teste do clique por nível).
  dbg.__cells = () =>
    [...ctx.game.board.frontier].map((k) => {
      const [q, r] = unkey(k);
      const s = screenOf(q, r, 0.02);
      return { q, r, level: world.levelOf(q, r), x: s.x, y: s.y };
    });
  dbg.__pick = (x, y) => world.pickHex(x, y);
  // Peça especial: centraliza na i-ésima colocada (estação, moinho d'água ou farol) e devolve qual.
  dbg.__special = (i = 0, zoom) => {
    const p = ctx.game.board.list.filter((t) => t.def.special)[i];
    if (!p) return null;
    const { x, z } = hexToWorld(p.q, p.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return p.def.special!;
  };
  // Maravilha: centraliza no canteiro; com `stage`, mostra a obra nessa etapa (0 a 6, só a imagem).
  dbg.__wonder = (stage, zoom) => {
    const w = ctx.game.board.wonder;
    if (!w) return false;
    if (stage !== undefined) world.syncWonder({ wonder: { tile: w.tile, stage }, rules: ctx.game.rules } as typeof ctx.game.board, false);
    // Na maravilha de paisagem, o meio do vão.
    const [x, z] = world.wonderFocus() ?? ((o) => [o.x, o.z])(hexToWorld(w.tile.q, w.tile.r));
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  // Maravilha de paisagem (`wonder.span`): o vão, a altura do tabuleiro, os arcos e quanto do corpo está desenhado.
  dbg.__span = () => world.spanInfo();
  // Muralha de paisagem (Oriente): centraliza na passagem fortificada; `giro` (radianos) vira a câmera.
  dbg.__muralha = (zoom, giro) => {
    const at = world.wallFocus();
    if (!at) return false;
    world.rig.goal.set(at[0], 0, at[1]);
    world.rig.target.set(at[0], 0, at[1]);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    if (giro !== undefined) world.rig.yaw = world.rig.goalYaw = giro;
    return true;
  };
  dbg.__morador = (i = 0, zoom) => {
    const f = world.life.villagerPos(i);
    if (!f) return false;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  // (`__morador(-1)`: o primeiro morador que está conversando.)
  // Centraliza a câmera entre a i-ésima barca puxada a cavalo e o cavalo dela.
  dbg.__barca = (i = 0, zoom) => {
    const b = world.life.towPos(i);
    if (b && zoom) {
      world.rig.goal.set((b.x + b.hx) / 2, 0, (b.z + b.hz) / 2);
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return b;
  };
  // Centraliza a câmera na i-ésima carroça, trenó ou trem do tema.
  dbg.__carro = (i = 0, zoom) => {
    const o = world.life.cartPos(i);
    if (o && zoom) {
      world.rig.goal.set(o.x, 0, o.z);
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return o;
  };
  // Centraliza a câmera na i-ésima tropa de mulas ou caravana de camelos.
  dbg.__tropa = (i = 0, zoom) => {
    const o = world.life.drovePos(i);
    if (o && zoom) {
      world.rig.goal.set(o.x, 0, o.z);
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return o && { x: o.x, z: o.z, n: o.at.length, wait: o.wait };
  };
  // Centraliza a câmera no i-ésimo trem da ferrovia que chegou (`Theme.railway`); `seconds` adianta antes a vida.
  dbg.__trem = (i = 0, zoom, seconds = 0) => {
    for (let t = 0; t < seconds; t += 0.05) world.life.update(0.05, world.rig.dist);
    const o = world.life.trainPos(i);
    if (o && zoom) {
      world.rig.goal.set(o.x, 0, o.z);
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return o;
  };
  // Centraliza a câmera no cortejo do tema; `seconds` adianta só ele.
  dbg.__cortejo = (zoom, seconds = 0) => {
    const { parade } = world.life;
    for (let t = 0; t < seconds; t += 0.1) parade?.update(0.1, world.life.focus);
    const p = world.life.paradePos(), o = parade?.now;
    if (!p || !o) return null;
    if (zoom) {
      world.rig.goal.set(p.x, 0, p.z);
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return { x: p.x, z: p.z, s: o.s, total: o.cum[o.cum.length - 1], phase: o.phase };
  };
  // Centraliza a câmera nos ofícios em cadeia: `lenha|colheita|peixe` acha quem leva a carga, `carrinho` o carreto, `monte` (ou `monte-lenha`...) o monte mais alto.
  dbg.__oficio = (what = 'lenha', i = 0, zoom) => {
    const { town } = world.life;
    if (!town) return null;
    const pile = what.startsWith('monte');
    const at = pile
      ? town.stocks.filter((o) => o.n > 0 && (what === 'monte' || what === `monte-${o.good}`)).sort((a, b) => b.n - a.n).map((o) => ({ x: o.x, z: o.z, n: o.n }))
      : town.cast.filter((w) => w.cargo && (what === 'carrinho' ? w.job === 'carreto' : w.job !== 'carreto' && w.cargo.good === what)).map((w) => ({ x: w.x, z: w.z, n: 1 }));
    const o = at[i];
    if (!o) return null;
    if (zoom) {
      world.rig.goal.set(o.x, 0, o.z);
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist = zoom;
    }
    return { ...o, n: pile ? o.n : at.length };
  };
  // Centraliza a câmera no i-ésimo rebanho em marcha (o pastor).
  dbg.__rebanho = (i = 0, zoom) => {
    const f = world.life.herdPos(i);
    if (!f) return null;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return f;
  };
  // A fila de lanternas dos segredos (`procissao`) já com `seconds` de caminho, com a câmera no meio dela.
  dbg.__lanternas = (seconds = 20, zoom) => {
    world.life.lanterns(world.rig.target.x, world.rig.target.z, new THREE.Color('#e8553a'));
    dbg.__elenco!(seconds);
    const f = world.life.lanternPos();
    if (!f) return null;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return f;
  };
  // Põe de uma vez na rua quem mora perto da câmera e adianta a vida `seconds` (capturas por software, em que o relógio quase não anda).
  dbg.__elenco = (seconds = 0) => {
    const { town } = world.life;
    if (!town) return null;
    town.settle();
    for (let t = 0; t < seconds; t += 1 / 15) {
      world.life.update(1 / 15, world.rig.dist);
      // A fumaça e a poeira andam junto: sem isto o vapor do trem fica num arco comprido atrás dele.
      world['sprites'].update(1 / 15);
      world['tracks']?.tick(1 / 15, 1);
    }
    return { gente: town.cast.length, rebanhos: town.herds.length, sopros: world['sprites'].count, rastros: world['tracks']?.alive ?? 0 };
  };
  // A rua mais cheia (a `i`-ésima, longe das outras), vista quase de cima, para os telhados não taparem a gente.
  dbg.__rua = (i = 0, zoom = 2.1, tilt = 0.5) => {
    const c = (world.life.town?.cast ?? []).filter((w) => w.phase !== 'casa' && w.vis > 0.9), { rig } = world, seen: { x: number; z: number; n: number }[] = [];
    for (const at of c.map((o) => ({ x: o.x, z: o.z, n: c.filter((p) => Math.hypot(p.x - o.x, p.z - o.z) < 0.5).length })).sort((a, b) => b.n - a.n)) if (seen.every((o) => Math.hypot(o.x - at.x, o.z - at.z) > 1.2)) seen.push(at);
    const at = seen[i];
    if (!at) return null;
    rig.goal.set(at.x, 0, at.z);
    rig.target.set(at.x, 0, at.z);
    rig.dist = rig.goalDist = zoom;
    rig.tilt = rig.goalTilt = tilt;
    return at;
  };
  // Centraliza a câmera na feira do meio-dia, se há uma agora.
  dbg.__feira = (zoom) => {
    const f = world.life.town?.fair;
    if (!f) return null;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return { x: f.x, z: f.z, gente: world.life.town!.cast.filter((w) => w.job === 'feira' && w.phase === 'la' && w.tile.key === f.p.key).length };
  };
  // Centraliza a câmera embaixo do i-ésimo bando de pássaros do céu (eles voam a ~1,5 a 2,3 acima do chão).
  // Com `alto`, mira a altura do bando (as aves do lugar, de perto); sem ele, o chão embaixo dele.
  dbg.__bando = (i = 0, zoom, alto) => {
    const f = world.life.flockPos(i);
    if (!f) return null;
    world.rig.goal.set(f.x, alto ? f.y : 0, f.z);
    world.rig.target.set(f.x, alto ? f.y : 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return f;
  };
  // Centraliza a câmera no i-ésimo balão de ar quente (`Theme.balloons`), mirando a meia altura dele.
  dbg.__balao = (i = 0, zoom) => {
    const b = world.life.balloonPos(i);
    if (!b) return null;
    world.rig.goal.set(b.x, b.y * 0.5, b.z);
    world.rig.target.set(b.x, b.y * 0.5, b.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return b;
  };
  // Solta agora o bando de arribação do tema (`Theme.migration`), já na fração `at` da travessia (0,5 = sobre o meio do
  // tabuleiro), e centraliza a câmera na ave da frente.
  dbg.__migracao = (zoom, at = 0.5) => {
    if (!world.life.migrate(at)) return null;
    const b = world.life.migrantPos();
    if (!b) return null;
    world.rig.goal.set(b.x, b.y, b.z);
    world.rig.target.set(b.x, b.y, b.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return b;
  };
  // `kind`: 'staff' (pastor), 'wash' (lavadeira), 'plain' (vendedor), 'rod' (pescador) ou 'dog' (cão) centraliza no i-ésimo deles
  // (detalhes vivos, `Theme.details`); sem ele, no aldeão de ofício.
  dbg.__folk = (i = 0, zoom, kind) => {
    const f = kind === 'staff' || kind === 'wash' || kind === 'plain' || kind === 'rod' ? world.life.idlerPos(`folk:${kind}`, i) : kind === 'dog' ? world.life.idlerPos('yard:dog', i) : world.life.workerPos(i);
    if (!f) return false;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  // Centraliza no i-ésimo cardume, ou no i-ésimo cais de pescador com `pier` (capturas da pesca).
  dbg.__fishing = (i = 0, pier = false, zoom) => {
    const f = world.life.fishingPos(i, pier);
    if (!f) return false;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  // Centraliza na i-ésima instância dos kits cuja chave começa com `prefix` (`gate`, `egg:`, `wall:`...) e devolve a chave.
  dbg.__deco = (prefix, i = 0, zoom) => {
    const f = world.decoPos(String(prefix), i);
    if (!f) return null;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return f.key;
  };
  // Centraliza de frente na i-ésima casa com jardim; `giro` (radianos) olha de lado e `tilt` inclina a câmera.
  dbg.__jardim = (i = 0, zoom, giro = 0.5, tilt) => {
    const f = world.decoPos('jardim', i);
    if (!f) return null;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    world.rig.yaw = world.rig.goalYaw = Math.atan2(f.fx ?? 0, f.fz ?? 1) + giro;
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    if (tilt !== undefined) world.rig.tilt = world.rig.goalTilt = tilt;
    return { x: f.x, z: f.z };
  };
  // Centraliza no i-ésimo bicho da fauna do tema à vista e devolve o kit dele (capturas da fauna).
  dbg.__fauna = (i = 0, zoom) => {
    const f = world.life.faunaPos(i);
    if (!f) return null;
    world.rig.goal.set(f.x, 0, f.z);
    world.rig.target.set(f.x, 0, f.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return f.key;
  };
  // Leva a câmera ao i-ésimo pasto cercado, do mais cheio para o mais vazio.
  dbg.__pasto = (i = 0, zoom) => {
    const p = world.life.pastures()[i] ?? null;
    if (!p) return null;
    world.rig.goal.set(p.x, 0, p.z);
    world.rig.target.set(p.x, 0, p.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return p;
  };
  // Linha reta de ferrovia, fora do mapa, para a captura da carga e da moeda.
  dbg.__spur = () => {
    const edges = [T.Rail, T.Village, T.Grass, T.Rail, T.Grass, T.Grass];
    for (let i = 0; i < 4; i++) if (ctx.game.board.tiles.has(hkey(12 + i, 0))) return false;
    const placed = [0, 1, 2, 3].map((i) => ctx.game.board.placeRaw(12 + i, 0, { edges: [...edges], seed: 9000 + i, quest: null }, 0));
    world.placeInstant(placed, ctx.game.board);
    return true;
  };
  // Rio reto de 7 peças e três lagos, fora do mapa, para conferir meandros, emendas, enseadas e ilhotas.
  dbg.__river = (zoom, lake = -1) => {
    const W = T.Water, G = T.Grass;
    const row = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ q: 12 + i, r: 0, edges: [W, G, G, W, G, G] }));
    const lakes = [
      { q: 12, r: 4, edges: [W, W, G, G, G, G] }, { q: 13, r: 4, edges: [G, G, W, W, G, G] }, { q: 12, r: 5, edges: [G, G, G, G, W, W] },
      { q: 17, r: 4, edges: [G, G, G, W, G, G] },
      { q: 21, r: 4, edges: [W, W, W, W, G, G] },
    ];
    for (const t of [...row, ...lakes]) if (ctx.game.board.tiles.has(hkey(t.q, t.r))) return false;
    const placed = [...row, ...lakes].map((t, i) => ctx.game.board.placeRaw(t.q, t.r, { edges: [...t.edges], seed: 9100 + i * 37, quest: null }, 0));
    world.placeInstant(placed, ctx.game.board);
    const c = lake < 0 ? row[3] : lakes[lake];
    const w = hexToWorld(c.q, c.r);
    world.rig.goal.set(w.x, 0, w.z);
    world.rig.target.set(w.x, 0, w.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  // Segura o trem na parada e centraliza (captura da carga e da moeda).
  dbg.__holdTrade = (zoom) => {
    if (!world.life.holdTrade()) return false;
    const p = world.life.tradePos(true);
    if (!p) return false;
    world.rig.goal.set(p.x, 0, p.z);
    world.rig.target.set(p.x, 0, p.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  // Centraliza no veículo da rota. Com `coin`, só quando a moeda está no ar (captura da parada).
  dbg.__trade = (coin = false, zoom) => {
    const p = world.life.tradePos(coin);
    if (!p) return false;
    world.rig.goal.set(p.x, 0, p.z);
    world.rig.target.set(p.x, 0, p.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };
  dbg.__boat = (zoom, i = -1) => {
    const b = world.life.boatPos(i);
    if (!b) return false;
    world.rig.goal.set(b.x, 0, b.z);
    world.rig.target.set(b.x, 0, b.z);
    if (zoom) world.rig.dist = world.rig.goalDist = zoom;
    return true;
  };

  // Coloca a peça atual na melhor posição, com animação (capturas da queda e da onda).
  dbg.__hills = () => ({ rebakes: world.hillRebakes, ms: world.hillMs, total: world.hillTotalMs });
  // Paisagem viva: ligada, peças refeitas por estágio e o pior tempo de uma rodada (ms); `stages` = quantas peças têm algum estágio, por estágio 0 a 3.
  // Detalhes vivos: quantas peças há em cada camada (0 a 3) e quantas a fila refez desde o começo.
  dbg.__tiers = () => ({ tiers: world.tierHistogram(), rebakes: world.livingRebakes, force: world.tierForce, props: world.propStats() });
  dbg.__miolo = () => ({ mark: world.lib.coreMark, villages: world.coreCells() });
  dbg.__living = () => ({ on: world.vivaOn, rebakes: world.livingRebakes, maxMs: world.livingMaxMs, stages: world.livingHistogram() });
  // Conferência de cena (E8, `scripts/scene-sync.mjs`): a assinatura do que cada peça tem agora, para comparar com a de uma reconstrução integral.
  // `__legalMoves` lista as jogadas válidas da peça atual; `__playMove` joga uma (com animação); `__land` faz as peças em queda assentarem no próximo quadro;
  // `__rebuildScene` refaz o mapa do zero com o tabuleiro de agora; `__replayScene` refaz a partida pelo replay (como a recarga do save); `__undoMove` é o desfazer.
  const sceneHooks = window as unknown as Record<string, unknown>;
  sceneHooks.__sceneSig = () => ({
    ...world.sceneSig(),
    era: ctx.game.board.era,
    sitesFound: ctx.game.board.sites.filter((s) => s.found).length,
    ports: ctx.game.board.ports.length,
    rails: world.railCount(),
  });
  // Árvores de perto (nível 0 das árvores de miniatura): quantas estão emprestadas ao lote de perto agora.
  dbg.__arvores = () => world.closeStats();
  sceneHooks.__legalMoves = () => {
    const out: number[][] = [];
    if (!ctx.game.current) return out;
    const keep = ctx.game.rot;
    for (const k of [...ctx.game.board.frontier].sort((a, b) => a - b)) {
      const [q, r] = unkey(k);
      for (let rot = 0; rot < 6; rot++) {
        ctx.game.rot = rot;
        if (ctx.game.check(q, r)?.valid) out.push([q, r, rot]);
      }
    }
    ctx.game.rot = keep;
    return out;
  };
  sceneHooks.__playMove = (q: number, r: number, rot: number) => {
    hud.hideModal();
    if (!ctx.game.current || ctx.game.offers.length) return false;
    while (ctx.game.rot !== rot) rotate(1);
    const n = ctx.moves.length;
    place(q, r);
    return ctx.moves.length > n;
  };
  sceneHooks.__waterTouch = (q: number, r: number, rot: number) => {
    if (!ctx.game.current) return 0;
    const e = rotateEdges(ctx.game.current.edges, rot);
    let n = 0;
    for (let i = 0; i < 6; i++) {
      const nb = ctx.game.board.get(q + DIRS[i][0], r + DIRS[i][1]);
      if (nb && e[i] === T.Water && nb.edges[(i + 3) % 6] === T.Water) n++;
    }
    return n;
  };
  // Cordada: em quantas bordas a jogada deixa a vila de uma das duas peças ao pé (`villageBy`) de um prado, mata ou vila da outra.
  sceneHooks.__villageTouch = (q: number, r: number, rot: number) => {
    if (!ctx.game.current) return 0;
    const e = rotateEdges(ctx.game.current.edges, rot);
    let n = 0;
    for (let i = 0; i < 6; i++) {
      const nb = ctx.game.board.get(q + DIRS[i][0], r + DIRS[i][1]);
      const o = (i + 3) % 6;
      if (nb && ((villageBy({ edges: e }, i) && ASCENT_FOOT.has(nb.edges[o])) || (villageBy(nb, o) && ASCENT_FOOT.has(e[i])))) n++;
    }
    return n;
  };
  // Cordada: trilhas assentadas e subidas soltas ao vivo nesta partida.
  sceneHooks.__ascents = () => world.ascentStats();
  sceneHooks.__nbPreview = () => world.nbInfo;
  sceneHooks.__pending = () => world.pending();
  sceneHooks.__land = () => world.seekDrops(5);
  sceneHooks.__rebuildScene = () => world.rebuild(ctx.game.board);
  // Depuração: a geometria da peça (q, r) como o mundo a monta (chão, decalques e decorações), para comparar com o `buildTile` em Node.
  sceneHooks.__tileGeo = (q: number, r: number) => {
    const p = ctx.game.board.get(q, r);
    if (!p) return null;
    const tb = (world as unknown as { buildPlaced: (p: unknown) => { pos: Float32Array; col: Float32Array; groundEnd: number; water: Float32Array; decos: { key: string; x: number; y: number; z: number }[] } }).buildPlaced(p);
    return { rot: p.rot, edges: [...p.def.edges], seed: p.def.seed, pos: [...tb.pos], col: [...tb.col], groundEnd: tb.groundEnd, water: [...tb.water], decos: tb.decos.map((d) => [d.key, d.x, d.y, d.z]) };
  };
  sceneHooks.__replayScene = () => newGame(ctx.game.seed, ctx.moves.map((m) => [...m]), ctx.game.board.score, ctx.undone, ctx.game.specials);
  sceneHooks.__undoMove = () => {
    const n = world.incrementalUndos, length = ctx.moves.length;
    undo();
    return { undone: ctx.moves.length < length, incremental: world.incrementalUndos > n };
  };
  // A jogada gulosa com desempate fixo (o teste de cena chega à maravilha sempre pelo mesmo caminho); escolhe antes a 1ª carta da era.
  sceneHooks.__bestMove = () => {
    while (ctx.game.offers.length && chooseBlessing(0));
    const m = ctx.game.current && !ctx.game.offers.length ? ctx.game.bestMove(() => 0.5) : null;
    return m && [m.q, m.r, m.rot];
  };
  sceneHooks.__setViva = (on: boolean) => world.setViva(on, ctx.game.board);
  dbg.__placeBest = () => {
    const m = ctx.game.bestMove();
    if (!m) return false;
    const { x, z } = hexToWorld(m.q, m.r);
    world.rig.goal.set(x, 0, z);
    world.rig.target.set(x, 0, z);
    while (ctx.game.rot !== m.rot) rotate(1);
    place(m.q, m.r);
    return true;
  };

  // Idem, escolhendo a jogada com mais interações (para ver as construções).
  // Com `commit`, coloca a peça ali (capturas da obra subindo com andaime).
  dbg.__ghostSynergy = (commit) => {
    if (!ctx.game.current) return 0;
    let best: { q: number; r: number; rot: number; n: number } | null = null;
    for (const k of ctx.game.board.frontier) {
      const [q, r] = [(k >> 13) - 4096, (k & 8191) - 4096];
      for (let rot = 0; rot < 6; rot++) {
        ctx.game.rot = rot;
        const c = ctx.game.check(q, r)!;
        if (c.valid && (!best || c.synergies.length > best.n)) best = { q, r, rot, n: c.synergies.length };
      }
    }
    ctx.game.rot = 0;
    ctx.rotSteps = 0;
    if (!best) return 0;
    ctx.hover = { q: best.q, r: best.r };
    while (ctx.game.rot !== best.rot) rotate(1);
    updateGhost();
    const { x, z } = hexToWorld(best.q, best.r);
    world.rig.goal.set(x, 0, z);
    if (commit) {
      world.rig.target.set(x, 0, z);
      place(best.q, best.r);
    }
    return best.n;
  };

  // Exporta um vídeo sem o diálogo (teste no contêiner): o filme da partida ou a gravação em andamento
  // (tecla V), em `height` linhas, e devolve o MP4 em base64 para conferir com o ffprobe.
  dbg.__video = async (o = {}) => {
    const kind = o.kind === 'take' ? 'take' : 'film';
    if (kind === 'take') {
      if (!capture.take) return null;
      capture.stopTake();
      hud.hideModal();
    }
    const height = Math.round(THREE.MathUtils.clamp(Number(o.height) || 360, 144, 2160) / 2) * 2;
    const q = (VIDEO_QUALITIES as readonly string[]).includes(o.quality ?? '') ? (o.quality as Quality) : 'high';
    const t0 = performance.now();
    const blob = await capture.exportVideo(kind, height, q, 'cinematic', world.timeOfDay);
    if (!blob) return null;
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { bytes: blob.size, ms: performance.now() - t0, b64: btoa(bin) };
  };

  // Tira a foto sem o diálogo (teste no contêiner): entra no modo foto se preciso, usa o tamanho salvo
  // e devolve o nível antes e depois, a resolução desenhada e a final, e o PNG em base64.
  dbg.__photo = async (o = {}) => {
    if (capture.stage === 'play') capture.enterPhoto();
    if (capture.stage !== 'photo') return null;
    const before = world.quality;
    const r = await capture.renderPhoto(o.size);
    world.timeScale = 1;
    const buf = new Uint8Array(await r.blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { before, during: r.quality, after: world.quality, width: r.width, height: r.height, drawn: r.drawn, framed: r.framed, ms: r.ms, bytes: r.blob.size, b64: btoa(bin) };
  };
}
