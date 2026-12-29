// Clareza das jogadas (pedidos do Roger de 26/12/2026): as ajudas contadas do "Onde encaixa" (`hintStock.ts`), os cartões de marco
// (`milestones.ts`) e as culturas diferentes que valem o mesmo (`cropNames.ts`, com o núcleo conferido por jogadas de verdade).
import assert from 'node:assert/strict';
import { Board, DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { MODES } from '../src/core/modes';
import { T, type TileDef } from '../src/core/tiles';
import { tileCrop } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import { cropName } from '../src/ui/cropNames';
import { HintStock, cleanHintLog, hintLabel, hintSource, hintsEarned } from '../src/ui/hintStock';
import { hintJobs, type HintJobsHost } from '../src/ui/hintJobs';
import { Milestones, levelText, type MilestoneState } from '../src/ui/milestones';
import { gameRules } from '../src/ui/save';
import { DEFAULT_VOYAGE } from '../src/ui/voyage';

const rulesOf = (id: string) => gameRules(THEMES[0], 7, MODES.find((m) => m.id === id)!, DEFAULT_VOYAGE);
const classic = rulesOf('classico'), quick = rulesOf('rapida'), voyage = rulesOf('entrepostos'), zen = rulesOf('zen');

// --- ajudas: três no começo, uma por missão e uma por nível; uma por peça
{
  const mem = new Map<string, string>();
  const store = { get: (k: string) => mem.get(k) ?? null, set: (k: string, v: string | null) => void (v === null ? mem.delete(k) : mem.set(k, v)) };
  assert.equal(hintsEarned(classic, { questsCompleted: 0, era: 0 }), 3);
  assert.equal(hintsEarned(classic, { questsCompleted: 2, era: 1 }), 6);
  assert.equal(hintsEarned(voyage, { questsCompleted: 0, era: 2 }), 3, 'o Entrepostos não mostra níveis: eles não dão ajuda escondida');
  assert.equal(hintSource(classic, 0), 'Cada missão cumprida e cada era nova da vila trazem mais uma.');
  assert.equal(hintSource(classic, classic.eraScores.length - 1), 'Cada missão cumprida traz mais uma.', 'no último nível só a missão traz');
  assert.equal(hintSource(quick, 0), 'Cada era nova da vila traz mais uma.', 'a Partida rápida não tem missões');
  assert.equal(hintSource(voyage, 0), '');
  assert.equal(hintLabel(1, 'x'), 'Onde encaixa: 1 ajuda (O)');
  assert.equal(hintLabel(0, hintSource(quick, 0)), 'Onde encaixa: sem ajudas agora. Cada era nova da vila traz mais uma.');

  const s = new HintStock(store);
  s.open('a');
  s.pay(4);
  s.pay(4);
  assert.equal(s.left(3), 2, 'a mesma peça não gasta duas');
  assert(s.paid(4) && !s.paid(5));
  s.pay(5);
  s.pay(9);
  assert.equal(s.left(3), 0);
  assert.equal(s.left(2), 0, 'o desfazer que tira uma missão não deixa saldo negativo');
  const again = new HintStock(store);
  again.open('a');
  assert.equal(again.left(3), 0, 'recarregar não devolve ajuda');
  again.open('b');
  assert.equal(again.left(3), 3, 'partida nova começa cheia');
  for (const id of ['b', 'c', 'd']) {
    again.open(id);
    again.pay(0);
  }
  assert.deepEqual(Object.keys(cleanHintLog(mem.get('ajudas')!)), ['b', 'c', 'd'], 'guarda só as três últimas partidas');
  for (const bad of [null, '', '{x', '[1]', '7', '{"a":"b"}', '{"a":[-1]}', '{"a":[1.5]}']) assert.deepEqual(cleanHintLog(bad), {}, `gasto malformado aceito: ${bad}`);
}

// --- marcos: o que a partida alcança, uma vez, com os números dela
{
  const base: MilestoneState = { rules: classic, theme: THEMES[0], placed: 0, score: 0, level: 0, levelName: (i) => THEMES[0].levels![i], groups: [1, 1, 1, 1, 0, 0], production: 0 };
  const m = new Milestones();
  m.open(base);
  assert.deepEqual(m.next(base), []);
  const at25 = m.next({ ...base, placed: 25, score: 620, level: 2 });
  assert.deepEqual(at25.map((x) => x.key), ['nivel:2', 'pecas:25']);
  assert(at25[0].html.includes('Você encaixou 25 peças e passou de 500 pontos') && at25[0].html.includes('nível 3 de 10'), at25[0].html);
  assert(at25[1].html.includes('280 pontos') && at25[1].html.includes(THEMES[0].levels![3]), 'faltam 900 − 620 = 280 para o nível 4');
  assert.deepEqual(m.next({ ...base, placed: 26, score: 640, level: 2 }), [], 'o mesmo marco não sai duas vezes');
  m.open({ ...base, placed: 24, score: 400 }, true);
  assert.deepEqual(m.next({ ...base, placed: 25, score: 620, level: 2 }), [], 'desfazer e pôr de novo não repete o cartão');
  const big = m.next({ ...base, placed: 30, level: 2, score: 700, groups: [2, 27, 4, 5, 30, 30], production: classic.synergyTilesEvery });
  assert.deepEqual(big.map((x) => x.key), ['producao', 'mancha:25'], 'de cada escada sai só o maior, e rio e estrada não contam');
  assert(big[1].title.startsWith(THEMES[0].terrainNames[T.Forest]));
  assert.deepEqual(m.next({ ...base, placed: 31, level: 2, score: 700, groups: [2, 27, 4, 5, 0, 0], production: 10 }), []);
  const resumed = new Milestones();
  resumed.open({ ...base, placed: 230, level: 9, score: 9000 });
  assert.deepEqual(resumed.next({ ...base, placed: 299, level: 9, score: 9000 }), [], 'partida retomada não anuncia o que já passou');
  // O cartão que espera na fila é escrito na hora: números de agora, ou nada se a jogada foi desfeita.
  assert(m.card('pecas:25', { ...base, placed: 27, score: 700, level: 2 })!.html.includes('200 pontos'));
  assert.equal(m.card('nivel:2', { ...base, placed: 24, score: 400 }), null);
  m.forget('nivel:2');
  assert.deepEqual(m.next({ ...base, placed: 25, score: 620, level: 2 }).map((x) => x.key), ['nivel:2'], 'o que não chegou a aparecer é anunciado de novo');
  const top = resumed.next({ ...base, placed: 300, level: 9, score: 9000 });
  assert.deepEqual(top.map((x) => x.key), ['pecas:300']);
  assert(top[0].html.includes('último nível'));
  // O nível entre duas eras diz a peça que trouxe e o que a praça ganhou, e não promete ajuda; o último diz que é o último.
  const mid = new Milestones().next({ ...base, placed: 28, level: 3, score: 950 })[0], end = new Milestones().next({ ...base, placed: 150, level: 9, score: 7200 })[0];
  assert(mid.key === 'nivel:3' && mid.title.endsWith(THEMES[0].levels![3]) && /feira na praça/.test(mid.html) && /obra do próximo Centro/.test(mid.html) && /ganhou \+1 peça na pilha/.test(mid.html) && !/ajuda/.test(mid.html), mid.html);
  assert(end.key === 'nivel:9' && /bandeiras/.test(end.html) && /É o último nível/.test(end.html), end.html);
  const v = new Milestones();
  assert.deepEqual(v.next({ ...base, rules: voyage, placed: 100, level: 4 }), [], 'a viagem tem o painel dela');
  // Onde a pilha não cresce, nenhum texto promete peça para a pilha.
  for (const rules of [zen, quick]) {
    for (const level of [1, 2, 3, 9]) assert(!/na pilha/.test(levelText({ rules, theme: THEMES[0], placed: 20 }, level)));
    const z = new Milestones().next({ ...base, rules, placed: 25, score: 620, level: 2, production: 40 });
    assert(!z.some((x) => x.key === 'producao' || /traz \+/.test(x.html)), 'pilha que não cresce: peça prometida');
  }
}

// --- o botão: gasta quando as sugestões aparecem, uma vez por peça, e sem ajudas avisa em vez de calcular
{
  let pressed = '';
  (globalThis as unknown as { document: unknown }).document = { getElementById: () => ({ setAttribute: (_: string, v: string) => void (pressed = v) }) };
  const game = new Game(5, classic);
  const stock = new HintStock({ get: () => null, set: () => {} });
  stock.open('a');
  const moves: number[][] = [], toasts: string[] = [];
  let spent = 0;
  const jobs = hintJobs({
    hud: { modalOpen: false, toast: (t: string) => void toasts.push(t) }, store: { set() {} }, special: false, capture: { stage: 'play' },
    game, moves, mode: MODES.find((x) => x.id === 'classico')!, hinted: false, markHinted() {}, stock,
    onSpent: () => void spent++, isOver: () => false, revealCells() {},
  } as unknown as HintJobsHost);
  const ask = () => {
    jobs.toggleHints();
    for (let i = 0; i < 500 && pressed === 'true' && !jobs.shownHints(); i++) jobs.stepHints();
  };
  const place = () => {
    const b = game.bestMove()!;
    game.rot = b.rot;
    assert(game.place(b.q, b.r));
    moves.push([b.q, b.r, b.rot]);
    jobs.clearStaleHints();
  };
  ask();
  assert(jobs.shownHints()!.length > 0 && spent === 1);
  game.rot = (game.rot + 1) % 6;
  jobs.clearStaleHints();
  assert(jobs.shownHints(), 'girar não apaga as sugestões');
  ask();
  assert(!jobs.shownHints(), 'o segundo clique guarda');
  ask();
  assert(jobs.shownHints() && spent === 1, 'a mesma peça não paga de novo');
  for (let i = 0; i < 2; i++) {
    place();
    assert(!jobs.shownHints(), 'a jogada apaga as sugestões');
    ask();
  }
  assert.equal(spent, 3);
  place();
  const left = stock.left(hintsEarned(game.rules, game.board));
  if (left === 0) {
    ask();
    assert(!jobs.shownHints() && spent === 3 && toasts.length === 1 && toasts[0].startsWith('Sem ajudas agora.'), 'sem ajudas o botão só avisa');
  } else assert.fail('a semente 5 ganhou ajuda nas três primeiras jogadas: troque a semente');
}

// --- culturas: toda uma tem nome, e a espécie não muda ponto, grupo nem encaixe
{
  for (const t of THEMES) for (const c of t.crops) assert(cropName(c), `${t.id}: cultura sem nome (${c.style})`);
  let mixed = 0;
  for (const t of THEMES) {
    const bySort = new Map<string, number>();
    for (let seed = 1; seed < 400; seed++) {
      const n = cropName(tileCrop(t, seed));
      if (!bySort.has(n)) bySort.set(n, seed);
    }
    assert.equal(bySort.size, new Set(t.crops.map(cropName)).size, `${t.id}: nem toda cultura aparece`);
    const field = (seed: number): TileDef => ({ edges: [T.Field, T.Field, T.Field, T.Field, T.Field, T.Field], seed, quest: null });
    const seeds = [...bySort.values()];
    const play = (a: number, b: number) => {
      const board = new Board({ ...DEFAULT_RULES, sites: 0 });
      board.placeRaw(0, 0, field(a), 0);
      const res = board.place(1, 0, field(b), 0)!;
      return [res.points, res.matches, board.largestGroups()[T.Field]];
    };
    const same = play(seeds[0], seeds[0]);
    assert(same[0] >= DEFAULT_RULES.matchPoints && same[1] === 1 && same[2] === 2);
    for (const b of seeds.slice(1)) {
      assert.deepEqual(play(seeds[0], b), same, `${t.id}: culturas diferentes pontuam diferente`);
      mixed++;
    }
  }
  assert(mixed >= 8, 'poucos pares de culturas conferidos');
}
console.log('clareza: ajudas, marcos e culturas conferidos');
