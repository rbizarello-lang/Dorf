// Laboratório de regras: joga partidas inteiras com jogadores de força diferente e mede o que o painel de
// equilíbrio (tests/balance.ts) não mede: profundidade (quanto planejar rende), economia de peças (de onde
// vêm e se a partida acaba), missões por tipo (nascem, cumprem, falham, quanto demoram) e a troca entre
// interação e encaixe perfeito. Não entra no `npm run check`. Só usa src/core.
//
//   npm run regras -- [opções]
//     --modo=classico            id do modo (padrão classico)
//     --tema=holanda             id do tema (padrão o primeiro)
//     --jogador=pontos           aleatorio | guloso | pontos | economia | planejador (padrão pontos)
//     --de=1 --ate=40            sementes (padrão 1 a 40)
//     --regras='{"closedTiles":0}'   campos de `Rules` por cima do modo e do tema (variações de regra, sem mexer no código)
//     --nome=base                rótulo da variação (vai no registro)
//     --cartas='{"produce":2}'   números das cartas da era (`BLESSING`) por cima dos do código
//     --carta-rio=confluencia    carta do Entrepostos (`Rules.layout`: confluencia | forquilha | enseada); padrão a do jogo (confluencia)
//     --frete=direto             frete do Entrepostos (`Rules.freight`: direto | madeira); padrão o do jogo (direto)
//     --carta=primeira           carta da era: primeira (padrão, como o painel) | interacao (prefere as 4 de interação) | outras (prefere as outras 4)
//     --teto=400                 jogadas por partida antes de parar (a partida que bate no teto conta como "não acaba")
//     --saida=.cache/regras.jsonl   acrescenta uma linha JSON por partida (padrão: só o resumo na tela)
//   npm run regras -- --resumo=.cache/regras.jsonl   refaz a tabela a partir do arquivo
//
// Jogadores:
//   aleatorio   uma jogada válida qualquer (o piso)
//   guloso      a IA do jogo (`Game.bestMove`): só conta bordas
//   pontos      a jogada de mais pontos agora (o que o "Onde encaixa" mostra a quem aperta `O` toda vez)
//   pecas       pontos + 40 por peça que a jogada devolve (o "Onde encaixa" se ele contasse as peças)
//   economia    pontos + o valor das peças que a jogada devolve + o avanço das missões ativas
//   planejador  o `economia` olhando a peça seguinte, que o jogo mostra
//   explorador  o `economia` puxado para o sítio escondido mais perto, e que acha o último assim que pode (o jeito "certo" de jogar os Exploradores)
//   mercador    (Entrepostos) o `economia` puxado para levar o rio da vila ao cais pendente mais perto (bônus por casa que a água ligada ganha em direção a ele) e que entrega
//               quando pode; na última entrega faz a conta fria: só a fecha se a pilha que sobra, a `leftoverPoints` por peça, vale mais do que continuar jogando
//   mercador-apressado  o `mercador` que fecha a última entrega assim que pode, sem conta
// No modo que acaba ao achar o último sítio, o `economia` faz a conta fria: só o acha se a pilha que sobra, a `leftoverPoints` por peça,
// vale mais do que continuar jogando com ela (cada peça na pilha rende uns 60 pontos, contando as que ela ainda traz).
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DEFAULT_RULES, type Board, type PlaceResult, type Quest, type Rules } from '../src/core/board';
import { BLESSING } from '../src/core/blessings';
import { Game } from '../src/core/game';
import { DIRS, hexDistance, hkey, opposite, unkey } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { SITE_REWARD } from '../src/core/sites';
import { T, type TileDef } from '../src/core/tiles';
import { THEMES } from '../src/themes/themes';

type PlayerId = 'aleatorio' | 'guloso' | 'pontos' | 'economia' | 'planejador' | 'explorador' | 'pecas' | 'mercador' | 'mercador-apressado';
type QKind = 'grupo' | 'exata' | 'fechar' | 'perfeitos' | 'interacao';
const QKINDS: QKind[] = ['grupo', 'exata', 'fechar', 'perfeitos', 'interacao'];
const qkind = (q: Quest): QKind => (q.kind === 'group' ? (q.exact ? 'exata' : 'grupo') : q.kind === 'close' ? 'fechar' : q.kind === 'perfect' ? 'perfeitos' : 'interacao');

const SYN_CARDS: readonly string[] = ['lumber', 'mill', 'pasture', 'apiary'];

/** Quanto vale uma peça a mais na pilha, em pontos (a média do Clássico fica perto de 45 por peça). */
const TILE_V = 40;

interface Rec {
  nome: string;
  modo: string;
  tema: string;
  jogador: PlayerId;
  seed: number;
  score: number;
  tiles: number;
  capped: boolean;
  discards: number;
  era: number;
  /** Jogada em que cada era abriu (índice 1 = segunda era). */
  eraAt: number[];
  /** Placar depois de cada jogada (índice 0 = primeira): serve para medir em que jogada uma pontuação qualquer é alcançada (`--resumo` não o usa). */
  placar: number[];
  wonderAt: number;
  perfects: number;
  syn: number;
  closed: number;
  /** Jogadas em que a de mais pontos tinha interação, e em que tinha interação E deixava de ser perfeita por causa dela. */
  quests: Record<QKind, { born: number; done: number; failed: number; open: number; turns: number; tiles: number; points: number }>;
  tilesFrom: Record<string, number>;
  pts: Record<string, number>;
  /** Só nos jogadores que avaliam todas as jogadas: soma das jogadas válidas, da diferença entre a melhor e a mediana, e entre a melhor e a 2ª casa. */
  dec: { n: number; valid: number; gapMed: number; gap2: number; best: number };
  /** Pilha a cada 10 jogadas (a curva da partida). */
  stack: number[];
  /** Jogadas e encaixes perfeitos por número de vizinhas (índice 1 a 6). */
  placeN: number[];
  perfN: number[];
  /** Jogadas com 0, 1, 2… missões ativas (para ver se o limite de missões trava as novas). */
  active: number[];
  /** Sítios achados e se a partida acabou pelo objetivo do modo (último sítio ou último frete). */
  sites: number;
  /** Entrepostos: cais que receberam o frete. */
  cais?: number;
  goal: boolean;
  /** Bandeiras (`Rules.flags`): fincadas, fechadas, juntadas, soma das jogadas até fechar e das peças do grupo ao fechar. */
  flags?: { born: number; done: number; merged: number; turns: number; size: number; bornN: number[] };
  /** Por classe de peça (terra só, com rio, com trilho): jogadas, pontos e jogadas de 1 vizinha só (peça "solta"). */
  cls: Record<'terra' | 'rio' | 'trilho', { n: number; pts: number; solo: number }>;
  /** Cada missão: tipo, terreno, quanto pedia a mais ao nascer, jogada em que nasceu e em que acabou (-1 = aberta no fim), se falhou, peças. */
  ql: { k: QKind; t: number; d: number; a: number; z: number; f: boolean; p: number }[];
}

interface Cand {
  q: number;
  r: number;
  rot: number;
  res: PlaceResult;
  board: Board;
  v: number;
}

/** Todas as jogadas válidas da peça `def`, cada uma já jogada numa cópia do tabuleiro. */
function candidates(board: Board, def: TileDef): Cand[] {
  const out: Cand[] = [];
  for (const k of board.frontier) {
    const [q, r] = unkey(k);
    for (let rot = 0; rot < 6; rot++) {
      if (rot > 0 && sameRot(def, rot)) continue;
      if (!board.checkDef(q, r, def, rot).valid) continue;
      const b = board.clone();
      const res = b.place(q, r, def, rot);
      out.push({ q, r, rot, res, board: b, v: res.points });
    }
  }
  return out;
}

/** Giro que repete um giro menor (peça simétrica), para não avaliar a mesma jogada duas vezes. Só vale sem relevo por peça. */
function sameRot(def: TileDef, rot: number) {
  if (relief) return false;
  for (let p = 0; p < rot; p++) {
    let same = true;
    for (let i = 0; i < 6 && same; i++) if (def.edges[(i - rot + 12) % 6] !== def.edges[(i - p + 12) % 6]) same = false;
    if (same) return true;
  }
  return false;
}
let relief = false;

/** Casas ligadas à vila pela água (as duas bordas encostadas são de água), a mesma conta de `voyage` em `core/ports.ts`. */
function riverCells(b: Board): [number, number][] {
  const seen = new Set([hkey(0, 0)]);
  const out: [number, number][] = [[0, 0]];
  for (let i = 0; i < out.length; i++) {
    const [q, r] = out[i];
    const e = b.get(q, r)?.edges;
    if (!e) continue;
    for (let d = 0; d < 6; d++) {
      if (e[d] !== T.Water) continue;
      const x = q + DIRS[d][0], y = r + DIRS[d][1];
      if (seen.has(hkey(x, y)) || b.get(x, y)?.edges[opposite(d)] !== T.Water) continue;
      seen.add(hkey(x, y));
      out.push([x, y]);
    }
  }
  return out;
}

/** Distância (em casas) da água ligada à vila até o cais pendente mais perto; 0 sem cais pendente. */
function portGap(b: Board) {
  const pend = b.ports.filter((p) => !p.delivered);
  if (!pend.length) return 0;
  let d = 99;
  for (const [q, r] of riverCells(b)) for (const p of pend) d = Math.min(d, hexDistance(q, r, p.q, p.r));
  return d;
}

/** Nota do `mercador`: o `economia` mais 30 por casa que o rio ganha em direção ao cais pendente; na última entrega, a conta fria da pilha (ou, no apressado, um prêmio que vence tudo). */
function tradeValue(before: Board, c: Cand, rules: Rules, stack: number, hasty: boolean) {
  let v = econValue(before, c, rules, stack);
  v += 30 * (portGap(before) - portGap(c.board));
  // Terra posta ao lado de um cais pendente fecha a casa por onde o rio entraria (a água só encosta em água): não a ponha lá.
  if (!c.board.get(c.q, c.r)!.edges.includes(T.Water)) for (const p of before.ports) if (!p.delivered && hexDistance(c.q, c.r, p.q, p.r) <= 1) v -= 150;
  if (c.board.ports.length && c.board.ports.every((p) => p.delivered)) {
    const left = Math.max(0, stack + (rules.fixedStack ? 0 : c.res.tilesGained) - 1);
    v += hasty ? 100000 : left * rules.leftoverPoints - left * 60;
  }
  return v;
}

/** Nota do `economia`: pontos, peças devolvidas e avanço das missões que já estavam ativas. */
function econValue(before: Board, c: Cand, rules: Rules, stack = 0, hunter = false) {
  let v = c.res.points + (rules.fixedStack || rules.infinite ? 0 : TILE_V * c.res.tilesGained);
  if (rules.endOnSites && before.sites.length) {
    if (c.board.sitesLeft() === 0) {
      const left = Math.max(0, stack + c.res.tilesGained - 1);
      v += left * rules.leftoverPoints - (hunter ? 0 : left * 60);
    } else if (hunter) {
      let d = 99;
      for (const st of c.board.sites) if (!st.found) d = Math.min(d, hexDistance(c.q, c.r, st.q, st.r));
      v += Math.max(0, 6 - d) * 10;
    }
  }
  const old = before.quests;
  for (let i = 0; i < old.length; i++) {
    const a = old[i];
    if (a.state !== 'active') continue;
    const b = c.board.quests[i];
    if (b.state === 'done') continue; // já entrou nos pontos e nas peças
    if (b.state === 'failed') {
      v -= 0.5 * (a.reward * TILE_V + a.target * 10);
      continue;
    }
    if (a.kind === 'group') {
      const need = Math.max(1, a.target - a.progress);
      const worth = a.reward * TILE_V + a.target * 10;
      v += ((b.progress - a.progress) / need) * worth * 0.5;
    } else if (a.kind === 'close') {
      const worth = a.reward * TILE_V + 30;
      v += (((a.open ?? 0) - (b.open ?? 0)) / Math.max(1, a.open ?? 1)) * worth * 0.5;
    } else {
      const need = Math.max(1, a.target - a.progress);
      const worth = a.reward * TILE_V + a.target * 15;
      v += ((b.progress - a.progress) / need) * worth * 0.5;
    }
  }
  // Bandeira: o avanço vale como o da missão de fechar, menos com muita borda aberta (o prêmio está longe).
  for (let i = 0; i < before.flags.length; i++) {
    const a = before.flags[i];
    const b = c.board.flags[i];
    if (a.state !== 'active' || b.state !== 'active') continue; // fechada já entrou nos pontos e nas peças
    const worth = (rules.fixedStack || rules.infinite ? 0 : rules.flagTiles * TILE_V) + c.board.groupSize(b.anchor, b.sector) * rules.flagPoints;
    v += ((a.open - b.open) / Math.max(1, a.open)) * worth * 0.5;
  }
  return v;
}

function pickBest(cands: Cand[], rand: () => number): Cand | null {
  let best: Cand | null = null;
  let bk = 0;
  for (const c of cands) {
    const k = rand();
    if (!best || c.v > best.v || (c.v === best.v && k < bk)) {
      best = c;
      bk = k;
    }
  }
  return best;
}

function play(seed: number, nome: string, modo: string, tema: string, jogador: PlayerId, over: Partial<Rules>, teto: number, carta = 'primeira'): Rec {
  const mode = modeById(modo);
  const theme = THEMES.find((t) => t.id === tema) ?? THEMES[0];
  const rules: Rules = { ...DEFAULT_RULES, ...(mode.daily ? {} : theme.rules), ...modeRules(mode, seed), ...over };
  relief = rules.relief;
  const game = new Game(seed, rules, []);
  const rand = mulberry32((seed ^ 0x1ab5eed) >>> 0);
  const quests = Object.fromEntries(QKINDS.map((k) => [k, { born: 0, done: 0, failed: 0, open: 0, turns: 0, tiles: 0, points: 0 }])) as Rec['quests'];
  const born = new Map<number, number>();
  const tilesFrom: Record<string, number> = { missoes: 0, cercos: 0, eras: 0, sitios: 0, maravilha: 0, especiais: 0, mar: 0, manchas: 0, rotas: 0, producao: 0, bandeiras: 0, outros: 0 };
  const pts: Record<string, number> = { bordas: 0, perfeitos: 0, interacoes: 0, influencia: 0, missoes: 0, cercados: 0, sitios: 0, maravilha: 0, agua: 0, degraus: 0, terra: 0, rotas: 0, sobras: 0, bandeiras: 0, demais: 0 };
  const dec = { n: 0, valid: 0, gapMed: 0, gap2: 0, best: 0 };
  const eraAt: number[] = [];
  const placar: number[] = [];
  const stack: number[] = [];
  const placeN = [0, 0, 0, 0, 0, 0, 0];
  const perfN = [0, 0, 0, 0, 0, 0, 0];
  const active: number[] = [];
  const ql: Rec['ql'] = [];
  const cls: Rec['cls'] = { terra: { n: 0, pts: 0, solo: 0 }, rio: { n: 0, pts: 0, solo: 0 }, trilho: { n: 0, pts: 0, solo: 0 } };
  const qi = new Map<number, number>();
  const flags = { born: 0, done: 0, merged: 0, turns: 0, size: 0, bornN: [] as number[] };
  let wonderAt = -1;
  let syn = 0;
  let closed = 0;
  let guard = 0;
  let capped = false;
  while (game.current) {
    if (guard++ >= teto) {
      capped = true;
      break;
    }
    if (game.placedCount % 10 === 0) stack[game.placedCount / 10] = game.stack;
    const def = game.current;
    let move: { q: number; r: number; rot: number } | null = null;
    if (jogador === 'guloso') move = game.bestMove(rand);
    else {
      const cands = candidates(game.board, def);
      if (cands.length) {
        if (jogador === 'aleatorio') move = cands[Math.floor(rand() * cands.length)];
        else {
          if (jogador === 'pecas') for (const c of cands) c.v = c.res.points + (rules.fixedStack || rules.infinite ? 0 : TILE_V * c.res.tilesGained);
          else if (jogador === 'mercador' || jogador === 'mercador-apressado') for (const c of cands) c.v = tradeValue(game.board, c, rules, game.stack, jogador === 'mercador-apressado');
          else if (jogador !== 'pontos') for (const c of cands) c.v = econValue(game.board, c, rules, game.stack, jogador === 'explorador');
          if (jogador === 'mercador' || jogador === 'mercador-apressado') {
            // Olha a peça seguinte nas 8 melhores (só um rio reto ou torto na hora certa chega ao cais, e o guloso de um passo se perde).
            const top = cands.slice().sort((a, b) => b.v - a.v).slice(0, 8);
            for (const c of top) {
              let nb = 0;
              for (const x of candidates(c.board, game.next)) nb = Math.max(nb, tradeValue(c.board, x, rules, game.stack + c.res.tilesGained - 1, jogador === 'mercador-apressado'));
              c.v += nb;
            }
            move = pickBest(top, rand);
          } else if (jogador === 'planejador') {
            // Olha a peça seguinte nas 6 melhores: soma a melhor resposta dela (pela mesma nota).
            const top = cands.slice().sort((a, b) => b.v - a.v).slice(0, 6);
            for (const c of top) {
              let nb = 0;
              for (const x of candidates(c.board, game.next)) {
                const v = econValue(c.board, x, rules);
                if (v > nb) nb = v;
              }
              c.v += nb;
            }
            move = pickBest(top, rand);
          } else move = pickBest(cands, rand);
          // Riqueza de decisão: medida sempre nos pontos da jogada, por casa (o melhor giro de cada casa).
          const byCell = new Map<string, number>();
          for (const c of cands) {
            const k = `${c.q},${c.r}`;
            if (c.res.points > (byCell.get(k) ?? -1)) byCell.set(k, c.res.points);
          }
          const cells = [...byCell.values()].sort((a, b) => b - a);
          dec.n++;
          dec.valid += cells.length;
          dec.best += cells[0];
          dec.gapMed += cells[0] - cells[Math.floor(cells.length / 2)];
          dec.gap2 += cells[0] - (cells[1] ?? cells[0]);
        }
      }
    }
    if (!move) {
      if (!game.discardIfStuck()) break;
      continue;
    }
    game.rot = move.rot;
    const res = game.place(move.q, move.r);
    if (!res) break;
    const turn = game.placedCount;
    placar.push(game.board.score);
    placeN[res.neighbors]++;
    const cl = cls[def.edges.includes(T.Water) ? 'rio' : def.edges.includes(T.Rail) ? 'trilho' : 'terra'];
    cl.n++;
    cl.pts += res.points;
    if (res.neighbors === 1) cl.solo++;
    if (res.perfect) perfN[res.neighbors]++;
    const na = game.board.activeQuests().length;
    active[na] = (active[na] ?? 0) + 1;
    // Pontos por origem.
    const R = rules;
    const qp = res.questsDone.reduce((a, q) => a + (q.points ?? 0), 0);
    const bordas = res.terra ? res.terra.seams : res.matches * R.matchPoints;
    const perf = res.perfect ? R.perfectBonus : 0;
    const inter = res.synergies.length * R.synergyPoints;
    const sit = res.site ? SITE_REWARD[res.site.kind].points : 0;
    const mar = res.wonder?.done ? R.wonderPoints : 0;
    const agua = res.water?.points ?? 0;
    const deg = (res.steps ?? 0) * R.stepPoints + (res.falls ?? 0) * R.fallPoints;
    const terra = res.terra ? res.terra.growth + res.terra.closePoints + res.terra.moisture : 0;
    const rot = res.routes.reduce((a, h) => a + h.points, 0);
    const sob = res.leftoverBonus ?? 0;
    const cer = res.closed.length * R.closedBonus;
    const known = res.flagPoints + qp + bordas + perf + inter + res.influence.points + sit + (res.special?.points ?? 0) + mar + agua + deg + terra + rot + sob + cer;
    pts.bandeiras += res.flagPoints;
    pts.missoes += qp;
    pts.bordas += bordas;
    pts.perfeitos += perf;
    pts.interacoes += inter;
    pts.influencia += res.influence.points;
    pts.sitios += sit;
    pts.maravilha += mar;
    pts.agua += agua;
    pts.degraus += deg;
    pts.terra += terra;
    pts.rotas += rot;
    pts.sobras += sob;
    pts.cercados += cer;
    pts.demais += res.points - known;
    // Peças por origem (a pilha fixa zera `tilesGained`: aí nada entra).
    if (res.tilesGained > 0) {
      const b = game.board;
      const tq = res.questsDone.reduce((a, q) => a + q.reward + (b.blessed('pilgrims') ? BLESSING.quest : 0), 0);
      const tc = res.closedBack.reduce((a, n) => a + n, 0);
      const te = R.eraTiles * res.erasUp + res.levelTiles;
      const ts = res.site ? SITE_REWARD[res.site.kind].tiles + (b.blessed('cartographers') ? BLESSING.site : 0) : 0;
      const tw = res.wonder?.done ? R.wonderTiles : 0;
      const tsp = res.special?.tiles ?? 0;
      const tm = (res.water?.seas ?? 0) * R.seaTiles;
      const tt = res.terra?.backTiles ?? 0;
      const tr = res.routes.reduce((a, h) => a + h.tiles, 0);
      tilesFrom.missoes += tq;
      tilesFrom.cercos += tc;
      tilesFrom.eras += te;
      tilesFrom.sitios += ts;
      tilesFrom.maravilha += tw;
      tilesFrom.especiais += tsp;
      tilesFrom.mar += tm;
      tilesFrom.manchas += tt;
      tilesFrom.rotas += tr;
      tilesFrom.producao += res.produced;
      tilesFrom.bandeiras += res.flagTiles;
      tilesFrom.outros += res.tilesGained - (tq + tc + te + ts + tw + tsp + tm + tt + tr + res.produced + res.flagTiles);
    }
    syn += res.synergies.length;
    closed += res.closed.length;
    if (res.eraUp !== null) for (let e = eraAt.length + 1; e <= res.eraUp; e++) eraAt[e - 1] = turn;
    if (res.wonder?.done) wonderAt = turn;
    for (const f of res.flagsBorn) {
      flags.born++;
      flags.bornN[f.id] = turn;
    }
    for (const f of res.flagsDone) {
      flags.done++;
      flags.turns += turn - flags.bornN[f.id];
      flags.size += game.board.groupSize(f.anchor, f.sector);
    }
    if (res.newQuest) {
      quests[qkind(res.newQuest)].born++;
      born.set(res.newQuest.id, turn);
      const nq = res.newQuest;
      qi.set(nq.id, ql.length);
      ql.push({ k: qkind(nq), t: nq.terrain, d: nq.kind === 'group' ? nq.target - nq.progress : nq.target, a: turn, z: -1, f: false, p: nq.reward });
    }
    for (const q of res.questsDone) {
      const s = quests[qkind(q)];
      s.done++;
      s.turns += turn - (born.get(q.id) ?? turn);
      s.tiles += q.reward;
      s.points += q.points ?? 0;
      ql[qi.get(q.id)!].z = turn;
    }
    for (const q of res.questsFailed) {
      quests[qkind(q)].failed++;
      const e = ql[qi.get(q.id)!];
      e.z = turn;
      e.f = true;
    }
    while (game.offers.length) {
      const syn = game.offers[0].map((id) => SYN_CARDS.includes(id));
      game.choose(carta === 'interacao' ? (syn[0] || !syn[1] ? 0 : 1) : carta === 'outras' ? (!syn[0] || syn[1] ? 0 : 1) : 0);
    }
    while (game.discardIfStuck());
  }
  for (const q of game.board.quests) if (q.state === 'active') quests[qkind(q)].open++;
  flags.merged = game.board.flags.filter((f) => f.state === 'merged').length;
  return { nome, modo: mode.id, tema: theme.id, jogador, seed, score: game.board.score, tiles: game.placedCount, capped, discards: game.discarded, era: game.board.era, eraAt, placar, wonderAt, perfects: game.board.perfects, syn, closed, quests, flags, tilesFrom, pts, dec, stack, placeN, perfN, active, ql, cls, sites: game.board.sites.filter((x) => x.found).length, cais: game.board.ports.filter((x) => x.delivered).length, goal: game.finalSupplyBonus > 0 || (rules.endOnSites && game.board.sites.length > 0 && game.board.sitesLeft() === 0) || (rules.riverTrade && game.board.ports.length > 0 && game.board.ports.every((x) => x.delivered)) };
}

// ------------------------------------------------------------------ resumo

const num = (x: number, d = 0) => (Number.isFinite(x) ? x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) : 'n/d');
function pct(sorted: number[], p: number) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : NaN);

function summary(recs: Rec[]) {
  const groups = new Map<string, Rec[]>();
  for (const r of recs) {
    const k = `${r.nome} | ${r.modo} | ${r.tema} | ${r.jogador}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  const out: string[] = [];
  out.push('| Variação | Modo | Tema | Jogador | n | Média | p10 | p50 | p90 | Peças p50 | Peças p90 | Não acaba | Pts/peça | Era final | Perfeitos | Interações | Cercos | Sítios | Objetivo |');
  out.push('|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const [k, g] of groups) {
    const s = g.map((r) => r.score).sort((a, b) => a - b);
    const t = g.map((r) => r.tiles).sort((a, b) => a - b);
    out.push(`| ${k} | ${g.length} | ${num(mean(s))} | ${num(pct(s, 0.1))} | ${num(pct(s, 0.5))} | ${num(pct(s, 0.9))} | ${num(pct(t, 0.5))} | ${num(pct(t, 0.9))} | ${num((100 * g.filter((r) => r.capped).length) / g.length)}% | ${num(mean(g.map((r) => r.score / Math.max(1, r.tiles))), 1)} | ${num(mean(g.map((r) => r.era)), 2)} | ${num(mean(g.map((r) => r.perfects)), 1)} | ${num(mean(g.map((r) => r.syn)), 1)} | ${num(mean(g.map((r) => r.closed)), 1)} | ${num(mean(g.map((r) => r.sites ?? 0)), 1)} | ${num((100 * g.filter((r) => r.goal).length) / g.length)}% |`);
  }
  out.push('');
  out.push('Peças ganhas por origem (média por partida) e a cada 100 jogadas:');
  out.push('');
  const tk = ['missoes', 'cercos', 'eras', 'sitios', 'maravilha', 'especiais', 'mar', 'manchas', 'rotas', 'producao', 'bandeiras', 'outros'];
  out.push(`| Variação | Modo | Tema | Jogador | ${tk.join(' | ')} | total | por 100 jogadas |`);
  out.push(`|---|---|---|---|${tk.map(() => '---:').join('|')}|---:|---:|`);
  for (const [k, g] of groups) {
    const tot = mean(g.map((r) => tk.reduce((a, x) => a + (r.tilesFrom[x] ?? 0), 0)));
    const per = (100 * g.reduce((a, r) => a + tk.reduce((b, x) => b + (r.tilesFrom[x] ?? 0), 0), 0)) / Math.max(1, g.reduce((a, r) => a + r.tiles, 0));
    out.push(`| ${k} | ${tk.map((x) => num(mean(g.map((r) => r.tilesFrom[x] ?? 0)), 1)).join(' | ')} | ${num(tot, 1)} | ${num(per, 1)} |`);
  }
  out.push('');
  out.push('Pontos por origem (% do placar):');
  out.push('');
  const pk = ['bordas', 'perfeitos', 'interacoes', 'influencia', 'missoes', 'cercados', 'sitios', 'maravilha', 'agua', 'degraus', 'terra', 'rotas', 'sobras', 'bandeiras', 'demais'];
  out.push(`| Variação | Modo | Tema | Jogador | ${pk.join(' | ')} |`);
  out.push(`|---|---|---|---|${pk.map(() => '---:').join('|')}|`);
  for (const [k, g] of groups) {
    const total = g.reduce((a, r) => a + r.score, 0);
    out.push(`| ${k} | ${pk.map((x) => num((100 * g.reduce((a, r) => a + (r.pts[x] ?? 0), 0)) / Math.max(1, total), 1)).join(' | ')} |`);
  }
  out.push('');
  out.push('Missões por tipo: nascem por partida, % cumpridas, % falhadas, % abertas no fim, jogadas até cumprir, peças por missão cumprida:');
  out.push('');
  out.push(`| Variação | Modo | Tema | Jogador | ${QKINDS.map((q) => q).join(' | ')} |`);
  out.push(`|---|---|---|---|${QKINDS.map(() => '---').join('|')}|`);
  for (const [k, g] of groups) {
    const cells = QKINDS.map((q) => {
      const b = g.reduce((a, r) => a + r.quests[q].born, 0);
      const d = g.reduce((a, r) => a + r.quests[q].done, 0);
      const f = g.reduce((a, r) => a + r.quests[q].failed, 0);
      const o = g.reduce((a, r) => a + r.quests[q].open, 0);
      const tu = g.reduce((a, r) => a + r.quests[q].turns, 0);
      const ti = g.reduce((a, r) => a + r.quests[q].tiles, 0);
      if (!b) return '0';
      return `${num(b / g.length, 1)} · ${num((100 * d) / b)}% · ${num((100 * f) / b)}% · ${num((100 * o) / b)}% · ${num(tu / Math.max(1, d), 1)} j · ${num(ti / Math.max(1, d), 1)} p`;
    });
    out.push(`| ${k} | ${cells.join(' | ')} |`);
  }
  out.push('');
  out.push('Decisão (jogadores que avaliam tudo): casas válidas por jogada, pontos da melhor, distância da melhor à 2ª casa e à casa mediana; jogada em que cada era abre (p50) e a maravilha:');
  out.push('');
  out.push('| Variação | Modo | Tema | Jogador | Casas | Melhor | Melhor − 2ª | Melhor − mediana | Era 2 | Era 3 | Era 4 | Maravilha pronta | % partidas com maravilha |');
  out.push('|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const [k, g] of groups) {
    const n = g.reduce((a, r) => a + r.dec.n, 0);
    const era = (i: number) => num(pct(g.filter((r) => r.eraAt[i] !== undefined).map((r) => r.eraAt[i]).sort((a, b) => a - b), 0.5));
    const w = g.filter((r) => r.wonderAt >= 0);
    out.push(`| ${k} | ${n ? num(g.reduce((a, r) => a + r.dec.valid, 0) / n, 1) : 'n/d'} | ${n ? num(g.reduce((a, r) => a + r.dec.best, 0) / n, 1) : 'n/d'} | ${n ? num(g.reduce((a, r) => a + r.dec.gap2, 0) / n, 1) : 'n/d'} | ${n ? num(g.reduce((a, r) => a + r.dec.gapMed, 0) / n, 1) : 'n/d'} | ${era(0)} | ${era(1)} | ${era(2)} | ${num(pct(w.map((r) => r.wonderAt).sort((a, b) => a - b), 0.5))} | ${num((100 * w.length) / g.length)}% |`);
  }
  out.push('');
  out.push('Encaixe perfeito por número de vizinhas: % das jogadas com N vizinhas e, delas, % perfeitas. Missões ativas: % das jogadas com 0 a 4:');
  out.push('');
  out.push('| Variação | Modo | Tema | Jogador | 1 viz. | 2 viz. | 3 viz. | 4 viz. | 5 viz. | 6 viz. | % jogadas perfeitas | 0 | 1 | 2 | 3 | 4+ |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|');
  for (const [k, g] of groups) {
    if (!g[0].placeN) continue;
    const pn = [0, 0, 0, 0, 0, 0, 0];
    const fn = [0, 0, 0, 0, 0, 0, 0];
    const ac = [0, 0, 0, 0, 0];
    for (const r of g) {
      for (let i = 1; i <= 6; i++) {
        pn[i] += r.placeN[i];
        fn[i] += r.perfN[i];
      }
      r.active.forEach((x, i) => (ac[Math.min(4, i)] += x ?? 0));
    }
    const tot = pn.reduce((a, x) => a + x, 0);
    const cells = [1, 2, 3, 4, 5, 6].map((i) => `${num((100 * pn[i]) / tot)}% · ${pn[i] ? num((100 * fn[i]) / pn[i]) : 0}%`);
    out.push(`| ${k} | ${cells.join(' | ')} | ${num((100 * fn.reduce((a, x) => a + x, 0)) / tot)}% | ${ac.map((x) => num((100 * x) / tot) + '%').join(' | ')} |`);
  }
  out.push('');
  out.push('Missões de grupo pelo que pedem a mais (n · % cumpridas · jogadas até cumprir · peças do prêmio):');
  out.push('');
  out.push('| Variação | Modo | Tema | Jogador | +3 a +4 | +5 a +6 | +7 a +8 | +9 a +11 | fechar | perfeitos | interação |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [k, g] of groups) {
    if (!g[0].ql) continue;
    const all = g.flatMap((r) => r.ql.map((q) => ({ ...q, end: r.tiles })));
    const cell = (f: (q: (typeof all)[number]) => boolean) => {
      // Só as missões que tiveram ao menos 25 jogadas pela frente (as do fim da partida não tiveram tempo).
      const xs = all.filter((q) => f(q) && q.end - q.a >= 25);
      const d = xs.filter((q) => q.z >= 0 && !q.f);
      return xs.length ? `${xs.length} · ${num((100 * d.length) / xs.length)}% · ${num(mean(d.map((q) => q.z - q.a)), 1)} j · ${num(mean(xs.map((q) => q.p)), 1)} p` : '0';
    };
    const grp = (lo: number, hi: number) => cell((q) => (q.k === 'grupo' || q.k === 'exata') && q.d >= lo && q.d <= hi);
    out.push(`| ${k} | ${grp(3, 4)} | ${grp(5, 6)} | ${grp(7, 8)} | ${grp(9, 11)} | ${cell((q) => q.k === 'fechar')} | ${cell((q) => q.k === 'perfeitos')} | ${cell((q) => q.k === 'interacao')} |`);
  }
  out.push('');
  out.push('Por classe de peça (% das jogadas · pontos por jogada · % colocadas com 1 vizinha só) e missões de grupo por terreno (n · % cumpridas, com 25+ jogadas pela frente):');
  out.push('');
  out.push('| Variação | Modo | Tema | Jogador | só terra | com rio | com trilho | floresta | plantação | vila | rio | trilho |');
  out.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [k, g] of groups) {
    if (!g[0].cls) continue;
    const tot = g.reduce((a, r) => a + r.cls.terra.n + r.cls.rio.n + r.cls.trilho.n, 0);
    const c = (['terra', 'rio', 'trilho'] as const).map((x) => {
      const n = g.reduce((a, r) => a + r.cls[x].n, 0);
      return `${num((100 * n) / tot)}% · ${num(g.reduce((a, r) => a + r.cls[x].pts, 0) / Math.max(1, n), 1)} · ${num((100 * g.reduce((a, r) => a + r.cls[x].solo, 0)) / Math.max(1, n))}%`;
    });
    const all = g.flatMap((r) => r.ql.map((q) => ({ ...q, end: r.tiles })));
    const qt = [1, 2, 3, 4, 5].map((t) => {
      const xs = all.filter((q) => (q.k === 'grupo' || q.k === 'exata') && q.t === t && q.end - q.a >= 25);
      return xs.length ? `${xs.length} · ${num((100 * xs.filter((q) => q.z >= 0 && !q.f).length) / xs.length)}%` : '0';
    });
    out.push(`| ${k} | ${c.join(' | ')} | ${qt.join(' | ')} |`);
  }
  return out.join('\n');
}

// ------------------------------------------------------------------ linha de comando

const args = new Map<string, string>();
for (const a of process.argv.slice(2)) {
  const m = /^--([a-z-]+)(?:=(.*))?$/.exec(a);
  if (m) args.set(m[1], m[2] ?? '1');
}
if (args.has('resumo')) {
  const recs = readFileSync(args.get('resumo')!, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Rec);
  process.stdout.write(summary(recs) + '\n');
} else {
  const modo = args.get('modo') ?? 'classico';
  const tema = args.get('tema') ?? THEMES[0].id;
  const jogador = (args.get('jogador') ?? 'pontos') as PlayerId;
  const de = Number(args.get('de') ?? 1);
  const ate = Number(args.get('ate') ?? 40);
  const over = args.has('regras') ? (JSON.parse(args.get('regras')!) as Partial<Rules>) : {};
  if (args.has('cartas')) Object.assign(BLESSING, JSON.parse(args.get('cartas')!) as Partial<typeof BLESSING>);
  if (args.has('carta-rio')) over.layout = args.get('carta-rio') as Rules['layout'];
  if (args.has('frete')) over.freight = args.get('frete') as Rules['freight'];
  const nome = args.get('nome') ?? 'base';
  const teto = Number(args.get('teto') ?? 400);
  const saida = args.get('saida');
  if (saida) mkdirSync(dirname(saida), { recursive: true });
  const recs: Rec[] = [];
  for (let seed = de; seed <= ate; seed++) {
    const rec = play(seed, nome, modo, tema, jogador, over, teto, args.get('carta') ?? 'primeira');
    recs.push(rec);
    if (saida) appendFileSync(saida, JSON.stringify(rec) + '\n');
  }
  if (!saida) process.stdout.write(summary(recs) + '\n');
}
