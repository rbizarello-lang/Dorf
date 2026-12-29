// Saves e replay (src/ui/save.ts, src/core/replay.ts), ponto 6 da auditoria de 07/12/2026: antes, a validação e o replay
// viviam no main.ts e nenhum teste os via.
//  1. Saves de exemplo (tests/saves.json): uma partida por modo, jogada pelo "Onde encaixa" (`rankMoves`, determinístico), com
//     as cartas da era, peças especiais e partidas que chegam ao fim. O replay de hoje tem de dar, jogada a jogada,
//     os mesmos pontos, pilha, era e descartes. Se não der, a regra mudou e os saves dos jogadores deixam de abrir: aumente
//     `SAVE_VERSION` (src/ui/save.ts) e regrave os exemplos (`npm run saves -- grava`). Regravar sem aumentar a versão não passa:
//     o arquivo guarda a versão com que foi gravado.
//  2. Saves estragados ou de outra versão: `validSave` recusa, `parseSave` separa o save antigo (aviso) do lixo (sem aviso).
//  3. Replay que não fecha: jogada recusada, placar diferente, giro que volta a 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { Game } from '../src/core/game';
import { BLOOM } from '../src/ui/guide';
import { livingStages } from '../src/core/living';
import { T } from '../src/core/tiles';
import { MODES, modeById, type ModeId } from '../src/core/modes';
import { replayGame, type MoveRec } from '../src/core/replay';
import { SPECIAL_KINDS, type SpecialKind } from '../src/core/specials';
import { themeById } from '../src/themes/themes';
import { cleanProgress, Progress } from '../src/ui/progress';
import { SAVE_VERSION, gameRules, importableSave, newSessionId, parseSave, restoreGame, validSave, type Save } from '../src/ui/save';
import { DEFAULT_VOYAGE, type Voyage } from '../src/ui/voyage';

const FILE = 'tests/saves.json';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

// A prática só usa peças reais da semente. O primeiro encaixe sugerido precisa desenvolver as duas lavouras já postas.
{
  const game = new Game(BLOOM.seed, gameRules(themeById('holanda'), BLOOM.seed, modeById('terra'), DEFAULT_VOYAGE), []);
  ok(replayGame(game, BLOOM.start) === BLOOM.start.length, 'abertura da Floração');
  const stages = () => [...livingStages(game.board).values()].map((s) => s[T.Field]).join();
  ok(stages() === '0,1,1', 'duas lavouras no primeiro estágio');
  ok(!!game.place(BLOOM.q, BLOOM.r) && stages() === '0,2,2,2', 'a peça do anel desenvolve as duas lavouras');
}

/** O estado depois de cada jogada, para dizer ONDE o replay mudou. */
interface Step {
  score: number;
  stack: number;
  era: number;
  discarded: number;
}
interface Example {
  name: string;
  save: Save;
  steps: Step[];
  over: boolean;
}
interface File {
  v: number;
  examples: Example[];
}

const stepOf = (g: Game): Step => ({ score: g.board.score, stack: g.stack, era: g.board.era, discarded: g.discarded });

// ------------------------------------------------------------------ gravar os exemplos

interface Plan {
  name: string;
  mode: ModeId;
  theme: string;
  seed: number;
  max: number;
  specials?: SpecialKind[];
  voyage?: Voyage;
  undone?: number;
}
// Um por modo, cada um num tema (as `rules` próprias dos temas entram no replay), e o Clássico do Egito até o fim (pilha de 48).
const PLANS: Plan[] = [
  { name: 'classico-holanda', mode: 'classico', theme: 'holanda', seed: 101, max: 60, specials: [...SPECIAL_KINDS] },
  { name: 'classico-egito-ate-o-fim', mode: 'classico', theme: 'egito', seed: 909, max: 400 },
  { name: 'zen-oriental', mode: 'zen', theme: 'oriental', seed: 202, max: 60, specials: ['watermill'], undone: 2 },
  { name: 'diario', mode: 'diario', theme: 'inverno', seed: 20261211, max: 50 },
  { name: 'exploradores-brasil', mode: 'exploradores', theme: 'brasil', seed: 303, max: 60, specials: ['lighthouse'] },
  { name: 'entrepostos-forquilha-madeira', mode: 'entrepostos', theme: 'inverno', seed: 404, max: 400, voyage: { layout: 'forquilha', freight: 'madeira' } },
  { name: 'rotas-alpes', mode: 'rotas', theme: 'chamonix', seed: 505, max: 60, specials: ['station'] },
  { name: 'rapida-provenca', mode: 'rapida', theme: 'provenca', seed: 606, max: 400 },
  { name: 'relevo-nova-inglaterra', mode: 'relevo', theme: 'novainglaterra', seed: 707, max: 50 },
  { name: 'terra-capadocia', mode: 'terra', theme: 'capadocia', seed: 808, max: 40 },
];

function record(p: Plan): Example {
  const mode = modeById(p.mode);
  const voyage = p.voyage ?? DEFAULT_VOYAGE;
  const specials = p.specials ?? [];
  const g = new Game(p.seed, gameRules(themeById(p.theme), p.seed, mode, voyage), specials);
  const moves: MoveRec[] = [];
  const steps: Step[] = [];
  // A ordem do jogo ao vivo (main.ts, `place` e `chooseBlessing`): a peça, o descarte das que não cabem e só depois a carta
  // da era. O replay escolhe a carta antes do descarte; o teste abaixo confere que dá no mesmo nas cartas (os exemplos não
  // têm descarte: ver a nota da cobertura).
  while (!g.over && moves.length < p.max) {
    const best = g.rankMoves(1)[0];
    if (!best) break;
    const before = g.offers.length;
    g.rot = best.rot;
    if (!g.place(best.q, best.r)) throw new Error(`${p.name}: a jogada ${moves.length + 1} do ranking não entrou`);
    while (g.discardIfStuck());
    // As cartas da era: a escolha sai da semente e do número da jogada, para haver das duas.
    const picks = g.offers.slice(before).map((_, i) => (p.seed + moves.length + i) % 2);
    for (const pick of picks) g.choose(pick);
    moves.push([best.q, best.r, best.rot, ...picks]);
    steps.push(stepOf(g));
  }
  const save: Save = { v: SAVE_VERSION, seed: p.seed, rulesId: p.theme, mode: p.mode, moves, undone: p.undone ?? 0, score: g.board.score, specials, ...(p.mode === 'entrepostos' ? { voyage } : {}) };
  return { name: p.name, save, steps, over: g.over };
}

if (process.argv.includes('grava')) {
  const out: File = { v: SAVE_VERSION, examples: PLANS.map(record) };
  // Uma jogada por linha: o diff de uma regravação fica legível.
  const text = JSON.stringify(out, null, 1).replace(/\[\s+(-?\d+),\s+(-?\d+),\s+(-?\d+)((?:,\s+-?\d+)*)\s+\]/g, (_, a, b, c, rest: string) => `[${a},${b},${c}${rest.replace(/\s+/g, '')}]`);
  writeFileSync(FILE, text + '\n');
  for (const e of out.examples) console.log(`${e.name}: ${e.save.moves.length} jogadas, ${e.save.score} pontos${e.over ? ', até o fim' : ''}`);
  console.log(`gravado ${FILE} (v${SAVE_VERSION})`);
  process.exit(0);
}

// ------------------------------------------------------------------ 1. os exemplos ainda abrem

const file = JSON.parse(readFileSync(FILE, 'utf8')) as File;
if (file.v !== SAVE_VERSION) {
  console.error(`FALHOU: ${FILE} é da v${file.v} e o SAVE_VERSION é ${SAVE_VERSION}. Se a versão subiu de propósito, regrave os exemplos: npm run saves -- grava`);
  process.exit(1);
}
ok(file.examples.length >= MODES.length, `um exemplo por modo (${file.examples.length} para ${MODES.length} modos)`);
for (const m of MODES) ok(file.examples.some((e) => e.save.mode === m.id), `há save de exemplo do modo ${m.id}`);

let picks = [0, 0], overs = 0, specialsPlaced = 0;
for (const e of file.examples) {
  const s = validSave(e.save);
  ok(s !== null, `${e.name}: o save de exemplo passa por validSave`);
  if (!s) continue;
  const got: Step[] = [];
  let placedSpecials = 0;
  const g = restoreGame(s, (res, at) => {
    got.push(stepOf(at));
    if (res.placed.def.special) placedSpecials++;
  });
  // Onde o replay mudou: a primeira jogada que não dá o mesmo estado.
  const n = Math.min(got.length, e.steps.length);
  let at = -1;
  for (let i = 0; i < n && at < 0; i++) if (JSON.stringify(got[i]) !== JSON.stringify(e.steps[i])) at = i;
  if (at < 0 && got.length !== e.steps.length) at = n;
  ok(at < 0 && g !== null, `${e.name} (${s.mode}, ${s.rulesId}, semente ${s.seed}): o replay mudou${at >= 0 ? ` na jogada ${at + 1} de ${e.steps.length} (era ${JSON.stringify(e.steps[at] ?? null)}, deu ${JSON.stringify(got[at] ?? null)})` : ''}. Os saves dos jogadores não abririam: aumente SAVE_VERSION (src/ui/save.ts) e regrave com npm run saves -- grava`);
  if (g) ok(g.over === e.over, `${e.name}: a partida ${e.over ? 'acabava' : 'seguia'} no fim do replay`);
  for (const m of s.moves) for (const p of m.slice(3)) picks[p]++;
  if (e.over) overs++;
  specialsPlaced += placedSpecials;
}
// Os exemplos só protegem o que exercitam: depois de regravar, eles ainda precisam ter tudo isto. O descarte (peça sem lugar)
// não aparece em partida jogada pelo ranking (300 sementes do Partida rápida, 300 do Entrepostos, nenhuma): o cenário travado
// de tests/synthetic.ts o cobre, e o estado de cada jogada aqui guarda o número de descartes.
ok(picks[0] > 0 && picks[1] > 0, `os exemplos escolhem as duas cartas da era (0: ${picks[0]}, 1: ${picks[1]})`);
ok(overs >= 2, `ao menos dois exemplos chegam ao fim da partida (${overs})`);
ok(specialsPlaced > 0, `algum exemplo põe peça especial (${specialsPlaced})`);

// ------------------------------------------------------------------ 2. saves estragados e de outra versão

const base = file.examples.find((e) => e.save.mode === 'classico')!.save;
const port = file.examples.find((e) => e.save.mode === 'entrepostos')!.save;
const bad: [string, unknown][] = [
  ['nulo', null],
  ['número', 5],
  ['texto', 'abc'],
  ['lista', []],
  ['versão anterior', { ...base, v: SAVE_VERSION - 1 }],
  ['versão futura', { ...base, v: SAVE_VERSION + 1 }],
  ['sem versão', { ...base, v: undefined }],
  ['identificador de sessão fora do formato', { ...base, sessionId: 'holanda-7' }],
  ['semente zero', { ...base, seed: 0 }],
  ['semente negativa', { ...base, seed: -3 }],
  ['semente quebrada', { ...base, seed: 1.5 }],
  ['tema que saiu', { ...base, rulesId: 'sakura' }],
  ['tema fora do formato', { ...base, rulesId: 'Holanda!' }],
  ['modo desconhecido', { ...base, mode: 'xadrez' }],
  ['desfazer negativo', { ...base, undone: -1 }],
  ['desfazer quebrado', { ...base, undone: 0.5 }],
  ['jogadas que não são lista', { ...base, moves: 'q1r2' }],
  ['jogada curta', { ...base, moves: [[1, 2]] }],
  ['giro 6', { ...base, moves: [[1, 2, 6]] }],
  ['giro negativo', { ...base, moves: [[1, 2, -1]] }],
  ['carta 2', { ...base, moves: [[1, 2, 3, 2]] }],
  ['jogada longa demais', { ...base, moves: [[1, 2, 3, 0, 0, 0, 0]] }],
  ['casa quebrada', { ...base, moves: [[1, 2.5, 0]] }],
  ['placar em texto', { ...base, score: '10' }],
  ['placar infinito', { ...base, score: Infinity }],
  ['peça especial desconhecida', { ...base, specials: ['castelo'] }],
  ['peças especiais que não são lista', { ...base, specials: 'station' }],
  ['viagem fora do Entrepostos', { ...base, voyage: DEFAULT_VOYAGE }],
  ['Entrepostos sem viagem', { ...port, voyage: undefined }],
  ['Entrepostos com carta desconhecida', { ...port, voyage: { ...port.voyage, layout: 'atlantida' } }],
  ['Entrepostos com frete desconhecido', { ...port, voyage: { ...port.voyage, freight: 'ouro' } }],
];
for (const [what, raw] of bad) ok(validSave(raw) === null, `validSave recusa: ${what}`);
// A importação do backup aceita o tema que saiu (o descarte, com aviso, fica para quando a partida abre), não o id fora do formato.
ok(validSave({ ...base, rulesId: 'sakura' }, true) !== null, 'validSave(…, anyTheme) aceita o id de um tema que saiu');
ok(validSave({ ...base, rulesId: 'Holanda!' }, true) === null, 'validSave(…, anyTheme) recusa o id fora do formato');
ok(validSave(base) !== null && validSave(port) !== null, 'validSave aceita os saves de exemplo');

const parsed = (v: unknown) => parseSave(typeof v === 'string' ? v : JSON.stringify(v));
const cases: [string, string | null, boolean, boolean][] = [
  // [o que é, texto, há save, avisa "versão anterior"]
  ['nada guardado', null, false, false],
  ['texto vazio', '', false, false],
  ['JSON quebrado', '{"v":16,', false, false],
  ['lixo', JSON.stringify({ oi: 1 }), false, false],
  ['save válido', JSON.stringify(base), true, false],
  ['save da versão anterior', JSON.stringify({ ...base, v: SAVE_VERSION - 1 }), false, true],
  ['save de tema que saiu', JSON.stringify({ ...base, rulesId: 'sakura' }), false, true],
  ['save de versão futura', JSON.stringify({ ...base, v: SAVE_VERSION + 1 }), false, false],
];
for (const [what, text, has, old] of cases) {
  const r = parseSave(text);
  ok((r.save !== null) === has && r.old === old, `parseSave, ${what}: save ${r.save ? 'sim' : 'não'} (esperado ${has ? 'sim' : 'não'}), aviso ${r.old} (esperado ${old})`);
}
// O backup leva o que o carregamento sabe tratar: a partida de hoje e a de antes (que cai com o aviso, sem barrar recordes e progresso).
for (const [what, text, has, old] of cases) if (text !== null) ok(importableSave(text) === (has || old), `importableSave, ${what}`);
ok(parsed(base).save?.moves.length === base.moves.length, 'parseSave devolve as jogadas do save');

// ------------------------------------------------------------------ 3. replay que não fecha

{
  const s = structuredClone(base);
  // A segunda jogada na casa da primeira: a casa já está ocupada.
  s.moves[1] = [s.moves[0][0], s.moves[0][1], 0];
  ok(restoreGame(s) === null, 'restoreGame recusa a jogada numa casa ocupada');
  const g = new Game(s.seed, gameRules(themeById(s.rulesId), s.seed, modeById(s.mode), DEFAULT_VOYAGE), s.specials);
  ok(replayGame(g, s.moves) === 1, 'replayGame para na primeira jogada recusada e diz quantas entraram');
  ok(g.rot === 0, 'o giro volta a 0 depois do replay, mesmo parado no meio');
}
{
  const s = { ...base, score: base.score + 1 };
  ok(restoreGame(s) === null, 'restoreGame recusa o save cujo placar não bate com o replay');
}
{
  // O desfazer refaz a partida sem a última jogada: o prefixo dá o estado guardado da jogada anterior.
  const e = file.examples.find((x) => x.save === base)!;
  const k = Math.min(20, base.moves.length - 1);
  const g = restoreGame({ ...base, moves: base.moves.slice(0, k), score: e.steps[k - 1].score });
  ok(g !== null && JSON.stringify(stepOf(g)) === JSON.stringify(e.steps[k - 1]), `o prefixo de ${k} jogadas (o desfazer) dá o estado da jogada ${k}`);
}

// ------------------------------------------------------------------ 4. a mesma sessão no progresso depois do desfazer e do recarregamento

{
  const { save, steps } = record({ name: 'zen-holanda', mode: 'zen', theme: 'holanda', seed: 7, max: 6 });
  const sessionId = newSessionId();
  const prefix = (turns: number, undone: number): Save => ({
    ...save, sessionId, moves: save.moves.slice(0, turns), score: steps[turns - 1].score, undone,
  });
  const mem = new Map<string, string>();
  const store = {
    get: (k: string) => mem.get(k) ?? null,
    set: (k: string, v: string | null) => { if (v === null) mem.delete(k); else mem.set(k, v); },
  };
  let progress = new Progress(store, ['holanda']);
  const finish = (s: Save) => {
    const game = restoreGame(s);
    if (!game) throw new Error('O replay da sessão Zen não fechou');
    progress.commit(game.board, s.rulesId, false, s.sessionId);
  };

  finish(prefix(3, 0));
  ok(progress.data.totals.games === 1 && progress.data.totals.tiles === 3, 'Zen: primeiro encerramento com 3 peças');
  // Desfez 1 e colocou 3. O encerramento substitui as 3 peças pelas 5 do tabuleiro.
  finish(prefix(5, 1));
  ok(progress.data.totals.games === 1 && progress.data.totals.tiles === 5, 'Zen: segundo encerramento com 5 peças da mesma sessão');
  // Desfez outra, colocou 2 e recarregou. Save e progresso passam também pela limpeza do backup.
  const reloaded = parseSave(JSON.stringify(prefix(6, 2))).save;
  if (!reloaded) throw new Error('O save da sessão Zen não abriu');
  ok(reloaded.sessionId === sessionId, 'Zen: a sessão permanece no save após o reload');
  store.set('progress', cleanProgress(store.get('progress')!, ['holanda']));
  progress = new Progress(store, ['holanda']);
  finish(reloaded);
  finish(reloaded);
  ok(progress.data.totals.games === 1 && progress.data.totals.tiles === 6 && progress.data.themes.holanda.games === 1,
    'Zen: 6 peças em uma partida mesmo registrando o fim de novo');

  const other = { ...prefix(3, 0), sessionId: newSessionId() };
  finish(other);
  ok(other.sessionId !== sessionId && progress.data.totals.games === 2 && progress.data.totals.tiles === 9,
    'Zen: uma partida intencional da mesma semente conta separada');
}
// Inserção e leitura do backup mantêm só o histórico recente. Os ids em ordem decrescente distinguem inserção de ordenação.
{
  const board = new Game(17, gameRules(themeById('holanda'), 17, modeById('classico'), DEFAULT_VOYAGE)).board;
  let raw: string | null = null;
  const store = { get: () => raw, set: (_: string, v: string | null) => { raw = v; } };
  const progress = new Progress(store, ['holanda']);
  const ids = Array.from({ length: 53 }, (_, i) => (100 - i).toString(16).padStart(32, '0'));
  let legacySessions = {};
  for (const id of ids) {
    progress.commit(board, 'holanda', false, id);
    legacySessions = { ...legacySessions, [id]: progress.data.sessions[id] };
  }
  const recent = ids.slice(3).join();
  ok(Object.keys(progress.data.sessions).join() === recent, 'progresso gravado guarda as 50 últimas sessões em ordem de inserção');
  const legacy = JSON.stringify({ ...progress.data, sessions: legacySessions });
  const cleaned = cleanProgress(legacy, ['holanda']);
  if (!cleaned) throw new Error('O backup de progresso com sessões antigas não abriu');
  store.set('progress', cleaned);
  const restored = new Progress(store, ['holanda']);
  ok(Object.keys(restored.data.sessions).join() === recent, 'limpeza de backup conserva as 50 sessões mais recentes');
  restored.commit(board, 'holanda', false, ids[3]);
  ok(restored.data.totals.games === 53 && restored.data.themes.holanda.games === 53
    && Object.keys(restored.data.sessions).join() === recent, 'reencerrar uma sessão recente mantém os totais e a ordem');
}
console.log(fails ? `${fails} falha(s)` : `saves: ${file.examples.length} exemplos (${file.examples.reduce((n, e) => n + e.save.moves.length, 0)} jogadas) refeitos jogada a jogada, ${bad.length} saves estragados recusados, ${cases.length} leituras e o replay que não fecha`);
process.exit(fails ? 1 : 0);
