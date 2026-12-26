// Clareza das jogadas (pedidos do Roger de 26/12/2026): as ajudas contadas do "Onde encaixa" (`hintStock.ts`), os cartões de marco
// (`milestones.ts`) e as culturas diferentes que valem o mesmo (`cropNames.ts`, com o núcleo conferido por jogadas de verdade).
import assert from 'node:assert/strict';
import { Board, DEFAULT_RULES } from '../src/core/board';
import { MODES } from '../src/core/modes';
import { T, type TileDef } from '../src/core/tiles';
import { tileCrop } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';
import { cropName } from '../src/ui/cropNames';
import { HintStock, cleanHintLog, hintLabel, hintSource, hintsEarned } from '../src/ui/hintStock';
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
  assert.equal(hintSource(classic, 0), 'Cada missão cumprida e cada nível da vila trazem mais uma.');
  assert.equal(hintSource(classic, classic.eraScores.length - 1), 'Cada missão cumprida traz mais uma.', 'no último nível só a missão traz');
  assert.equal(hintSource(quick, 0), 'Cada nível da vila traz mais uma.', 'a Partida rápida não tem missões');
  assert.equal(hintSource(voyage, 0), '');
  assert.equal(hintLabel(1, 'x'), 'Onde encaixa: 1 ajuda (O)');
  assert.equal(hintLabel(0, hintSource(quick, 0)), 'Onde encaixa: sem ajudas agora. Cada nível da vila traz mais uma.');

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
  const base: MilestoneState = { rules: classic, theme: THEMES[0], placed: 0, score: 0, era: 0, eraName: (i) => THEMES[0].eras![i], groups: [1, 1, 1, 1, 0, 0], production: 0 };
  const m = new Milestones();
  m.open(base);
  assert.deepEqual(m.next(base), []);
  const at25 = m.next({ ...base, placed: 25, score: 620, era: 1 });
  assert.deepEqual(at25.map((x) => x.key), ['nivel:1', 'pecas:25']);
  assert(at25[0].html.includes('Você encaixou 25 peças e passou de 500 pontos') && at25[0].html.includes('nível 2 de 4'), at25[0].html);
  assert(at25[1].html.includes('880 pontos') && at25[1].html.includes(THEMES[0].eras![2]), 'faltam 1.500 − 620 = 880 para o nível 3');
  assert.deepEqual(m.next({ ...base, placed: 26, score: 640, era: 1 }), [], 'o mesmo marco não sai duas vezes');
  m.open({ ...base, placed: 24, score: 400 }, true);
  assert.deepEqual(m.next({ ...base, placed: 25, score: 620, era: 1 }), [], 'desfazer e pôr de novo não repete o cartão');
  const big = m.next({ ...base, placed: 30, era: 1, score: 700, groups: [2, 27, 4, 5, 30, 30], production: classic.synergyTilesEvery });
  assert.deepEqual(big.map((x) => x.key), ['producao', 'mancha:25'], 'de cada escada sai só o maior, e rio e estrada não contam');
  assert(big[1].title.startsWith(THEMES[0].terrainNames[T.Forest]));
  assert.deepEqual(m.next({ ...base, placed: 31, era: 1, score: 700, groups: [2, 27, 4, 5, 0, 0], production: 10 }), []);
  const resumed = new Milestones();
  resumed.open({ ...base, placed: 230, era: 3, score: 9000 });
  assert.deepEqual(resumed.next({ ...base, placed: 299, era: 3, score: 9000 }), [], 'partida retomada não anuncia o que já passou');
  const top = resumed.next({ ...base, placed: 300, era: 3, score: 9000 });
  assert.deepEqual(top.map((x) => x.key), ['pecas:300']);
  assert(top[0].html.includes('último nível'));
  const v = new Milestones();
  assert.deepEqual(v.next({ ...base, rules: voyage, placed: 100, era: 2 }), [], 'a viagem tem o painel dela');
  // Onde a pilha não cresce, nenhum texto promete peça para a pilha.
  for (const rules of [zen, quick]) {
    assert(!/na pilha/.test(levelText({ rules, placed: 20 }, 1)));
    const z = new Milestones().next({ ...base, rules, placed: 25, score: 620, era: 1, production: 40 });
    assert(!z.some((x) => x.key === 'producao' || /traz \+/.test(x.html)), 'pilha que não cresce: peça prometida');
  }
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
