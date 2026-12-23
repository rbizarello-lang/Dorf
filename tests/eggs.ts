// Easter eggs genéricos (src/core/eggs.ts): gatilhos de peça (peças, grupo, bordas, sorte) reavaliados na
// ordem das peças, gatilhos de relógio (hora, data), determinismo do replay e um oráculo de grupos
// independente (BFS sobre o tabuleiro de verdade, sem a união incremental do rastreador).
import { DEFAULT_RULES, type Board, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, hexToWorld, opposite } from '../src/core/hex';
import { mulberry32 } from '../src/core/rng';
import { isStrict, T } from '../src/core/tiles';
import { levelAt } from '../src/core/relief';
import { THEMES } from '../src/themes/themes';
import { guanabara } from '../src/themes/guanabara';
import { buildTile } from '../src/render/tileBuilder';
import { clockEggs, EggTracker, eggRoll, hourOf, inHours, inHoliday, isClockEgg, isTileEgg, phaseOfTod, type EggSpec, type EggTile } from '../src/core/eggs';

let fails = 0;
const ok = (c: boolean, msg: string) => {
  if (!c) {
    fails++;
    console.error('FALHOU:', msg);
  }
};

const tile = (index: number, q: number, r: number, edges: T[], seed = 1): EggTile => ({ index, q, r, edges, seed });
const FFFFFF = [T.Forest, T.Forest, T.Forest, T.Forest, T.Forest, T.Forest];
const spec = (id: string, when: EggSpec['when'], extra: Partial<EggSpec> = {}): EggSpec => ({ id, name: id, when, effect: [{ kind: 'som', sound: 'brilho' }], ...extra });

// --- horas e datas (sempre com Date local, como o jogo usa)
ok(inHours(23, 22, 2) && inHours(1.5, 22, 2) && !inHours(2, 22, 2) && !inHours(12, 22, 2), 'horas atravessam a meia-noite');
ok(inHours(12, 12, 13) && !inHours(13, 12, 13) && !inHours(11.99, 12, 13), 'hora: [from, to)');
ok(hourOf(new Date(2026, 5, 12, 20, 30)) === 20.5, 'hourOf soma os minutos');
const jun = { month: 6, day: 12, until: { month: 6, day: 30 } };
ok(inHoliday(new Date(2026, 5, 12), jun) && inHoliday(new Date(2026, 5, 24), jun) && inHoliday(new Date(2026, 5, 30), jun), 'São João: 12 a 30 de junho valem (pontas incluídas)');
ok(!inHoliday(new Date(2026, 5, 11), jun) && !inHoliday(new Date(2026, 6, 1), jun), 'São João: 11/6 e 1/7 não valem');
const natal = { month: 12, day: 20, until: { month: 1, day: 6 } };
ok(inHoliday(new Date(2026, 11, 25), natal) && inHoliday(new Date(2027, 0, 3), natal) && !inHoliday(new Date(2026, 5, 3), natal) && !inHoliday(new Date(2026, 11, 19), natal), 'período que vira o ano');
ok(inHoliday(new Date(2026, 3, 27), { month: 4, day: 27 }) && !inHoliday(new Date(2026, 3, 28), { month: 4, day: 27 }), 'dia único (sem until)');
ok(phaseOfTod('dawn') === 'dia' && phaseOfTod('aurora') === 'dia' && phaseOfTod('day') === 'dia' && phaseOfTod('golden') === 'tarde' && phaseOfTod('dusk') === 'tarde' && phaseOfTod('night') === 'noite', 'fase do dia pela hora do jogo');

// --- sorte: determinística, uniforme e independente por ovo
{
  const a = eggRoll(12345, 'x'), b = eggRoll(12345, 'x'), c = eggRoll(12345, 'y');
  ok(a === b, 'o mesmo ovo e a mesma semente dão o mesmo número');
  ok(a !== c, 'ovos diferentes sorteiam diferente na mesma peça');
  const r = mulberry32(7);
  let hit = 0;
  const n = 20000;
  for (let i = 0; i < n; i++) if (eggRoll(Math.floor(r() * 4294967296), 'sorte') < 0.05) hit++;
  ok(hit / n > 0.04 && hit / n < 0.06, `chance 5% sai perto de 5% (${((100 * hit) / n).toFixed(2)}%)`);
  ok([...Array(50)].every((_, i) => { const v = eggRoll(i * 977, 'z'); return v >= 0 && v < 1; }), 'o sorteio fica em [0, 1)');
}

// --- peças: a n-ésima, com e sem `min`
{
  const t = new EggTracker([spec('exata', [{ kind: 'pecas', n: 3 }]), spec('daqui', [{ kind: 'pecas', n: 3, min: true }], { once: true }), spec('daqui2', [{ kind: 'pecas', n: 3, min: true }])]);
  const got: string[][] = [];
  for (let i = 0; i < 5; i++) got.push(t.add(tile(i, i, 0, FFFFFF)).map((h) => h.egg.id));
  ok(got.map((g) => g.join()).join('|') === '||exata,daqui,daqui2|daqui2|daqui2', `pecas: exata só na 3ª; min a partir dela; once só uma vez (${got.map((g) => g.join('+')).join('|')})`);
  let threw = false;
  try {
    t.add(tile(9, 9, 0, FFFFFF));
  } catch {
    threw = true;
  }
  ok(threw, 'peça fora de ordem é recusada');
  t.reset();
  ok(t.add(tile(0, 0, 0, FFFFFF)).length === 0 && t.count === 1, 'reset recomeça a contagem');
}

// --- bordas: contagem mínima e máxima, e combinação (E)
{
  const e = [spec('seis-prados', [{ kind: 'bordas', terrain: T.Grass, min: 6 }]), spec('rio-e-vila', [{ kind: 'bordas', terrain: T.Water, min: 2, max: 2 }, { kind: 'bordas', terrain: T.Village, min: 1 }])];
  const t = new EggTracker(e);
  const ids = (edges: T[], i: number) => t.add(tile(i, i, 0, edges)).map((h) => h.egg.id).join();
  ok(ids([T.Grass, T.Grass, T.Grass, T.Grass, T.Grass, T.Grass], 0) === 'seis-prados', 'hexágono perfeito de prado');
  ok(ids([T.Grass, T.Grass, T.Grass, T.Grass, T.Grass, T.Forest], 1) === '', '5 de 6 não basta');
  ok(ids([T.Water, T.Village, T.Water, T.Grass, T.Grass, T.Forest], 2) === 'rio-e-vila', 'combinação: 2 bordas de rio e uma de vila');
  ok(ids([T.Water, T.Water, T.Water, T.Village, T.Grass, T.Forest], 3) === '', 'combinação: 3 de rio passa do máximo');
  ok(ids([T.Water, T.Water, T.Forest, T.Grass, T.Grass, T.Forest], 4) === '', 'combinação: falta a vila');
}

// --- sorte por peça: mesma semente = mesmo resultado, em qualquer ordem de avaliação
{
  const e = [spec('raro', [{ kind: 'sorte', chance: 0.1 }])];
  const run = () => {
    const t = new EggTracker(e);
    const r = mulberry32(99);
    const out: number[] = [];
    for (let i = 0; i < 400; i++) if (t.add(tile(i, i, 0, FFFFFF, Math.floor(r() * 4294967296))).length) out.push(i);
    return out;
  };
  const a = run(), b = run();
  ok(a.length > 20 && a.length < 60, `sorte 10% em 400 peças (${a.length})`);
  ok(a.join() === b.join(), 'sorte: o replay dá as mesmas peças');
}

// --- grupo: dispara na peça que completa o grupo, uma vez, e não de novo quando ele cresce ou se funde
{
  const e = [spec('mata', [{ kind: 'grupo', terrain: T.Forest, min: 3 }])];
  const t = new EggTracker(e);
  const F = [T.Forest, T.Forest, T.Forest, T.Forest, T.Forest, T.Forest];
  const G = [T.Grass, T.Grass, T.Grass, T.Grass, T.Grass, T.Grass];
  // Linha de 3 peças de mata em (0,0), (1,0), (2,0): o grupo chega a 3 na terceira.
  ok(t.add(tile(0, 0, 0, F)).length === 0, 'grupo: 1 peça não basta');
  ok(t.add(tile(1, 1, 0, F)).length === 0, 'grupo: 2 peças não bastam');
  ok(t.add(tile(2, 2, 0, F)).length === 1, 'grupo: a 3ª peça completa');
  ok(t.add(tile(3, 3, 0, F)).length === 0, 'grupo: crescer não repete');
  // Outro grupo, separado por prado: dispara de novo quando chega a 3.
  ok(t.add(tile(4, 0, 5, G)).length === 0, 'grupo: peça de outro terreno não conta');
  ok(t.add(tile(5, 0, 8, F)).length === 0 && t.add(tile(6, 1, 7, F)).length === 0 && t.add(tile(7, 2, 6, F)).length === 1, 'grupo: um segundo grupo separado dispara a sua vez');
  // Fundir os dois grupos disparados com uma peça de ponte não repete o ovo.
  const bridge = [T.Forest, T.Forest, T.Forest, T.Forest, T.Forest, T.Forest];
  const merged = t.add(tile(8, 3, 5, bridge)).length + t.add(tile(9, 3, 6, bridge)).length;
  ok(merged === 0, `grupo: fundir grupos já disparados não repete (${merged})`);
}

// --- grupo: uma peça com mata em dois pedaços separados (rio no meio) não junta os pedaços
{
  const e = [spec('mata2', [{ kind: 'grupo', terrain: T.Forest, min: 2 }])];
  const t = new EggTracker(e);
  const split = [T.Forest, T.Water, T.Forest, T.Water, T.Grass, T.Grass];
  ok(t.add(tile(0, 0, 0, split)).length === 0, 'peça com mata em dois pedaços não forma grupo sozinha');
}

// --- degrau: borda do terreno encaixada numa vizinha igual em outro nível, em qualquer ordem; sem `levelOf`, nunca
{
  const P = [T.Field, T.Field, T.Field, T.Field, T.Field, T.Field];
  const G = [T.Grass, T.Grass, T.Grass, T.Grass, T.Grass, T.Grass];
  // Nível pela coluna: q ≥ 1 é o platô de cima.
  const lv = (q: number) => (q >= 1 ? 1 : 0);
  const e = () => [spec('comporta', [{ kind: 'degrau', terrain: T.Field }])];
  const none = new EggTracker(e());
  ok(none.add(tile(0, 0, 0, P)).length === 0 && none.add(tile(1, 1, 0, P)).length === 0, 'degrau: sem levelOf não dispara');
  const up = new EggTracker(e(), (q) => lv(q));
  ok(up.add(tile(0, 0, 0, P)).length === 0, 'degrau: peça sozinha não dispara');
  ok(up.add(tile(1, 1, 0, P)).length === 1, 'degrau: a peça de cima encaixada na de baixo dispara');
  const down = new EggTracker(e(), (q) => lv(q));
  ok(down.add(tile(0, 1, 0, P)).length === 0 && down.add(tile(1, 0, 0, P)).length === 1, 'degrau: a de baixo depois da de cima também dispara');
  const flat = new EggTracker(e(), (q) => lv(q));
  ok(flat.add(tile(0, 1, 0, P)).length === 0 && flat.add(tile(1, 2, 0, P)).length === 0, 'degrau: mesmo nível não dispara');
  const other = new EggTracker(e(), (q) => lv(q));
  ok(other.add(tile(0, 0, 0, G)).length === 0 && other.add(tile(1, 1, 0, P)).length === 0, 'degrau: terreno diferente do outro lado não dispara');
  // Partida de verdade: o rastreador bate com a conta direta (vizinhas assentadas, borda igual, nível diferente).
  const seed = 4242;
  const g = new Game(seed, { ...DEFAULT_RULES });
  const level = (q: number, r: number) => levelAt(seed, q, r, 2);
  const tr = new EggTracker([spec('d', [{ kind: 'degrau', terrain: T.Field }])], level);
  let fired = 0, direct = 0;
  for (let k = 0; k < 60 && !g.over; k++) {
    const m = g.bestMove(mulberry32(k + 1));
    if (!m) break;
    g.rot = m.rot;
    if (!g.place(m.q, m.r)) break;
    const p = g.board.get(m.q, m.r)!;
    let hit = false;
    for (let s = 0; s < 6; s++) {
      const n = g.board.get(m.q + DIRS[s][0], m.r + DIRS[s][1]);
      if (p.edges[s] === T.Field && n?.edges[(s + 3) % 6] === T.Field && level(n.q, n.r) !== level(m.q, m.r)) hit = true;
    }
    if (hit) direct++;
  }
  for (const p of g.board.list) fired += tr.add({ q: p.q, r: p.r, index: p.index, edges: p.edges, seed: p.def.seed }).length;
  ok(direct > 0 && fired === direct, `degrau: o rastreador bate com a conta direta (${fired} × ${direct})`);
}

// --- relógio: hora, data e peças `min` (E)
{
  const noite = spec('ronda', [{ kind: 'hora', from: 22, to: 2 }, { kind: 'pecas', n: 30, min: true }]);
  const dia27 = spec('rei', [{ kind: 'data' }], { holidays: [{ month: 4, day: 27 }] });
  const misto = spec('misto', [{ kind: 'hora', from: 0, to: 24 }, { kind: 'sorte', chance: 1 }]);
  ok(isClockEgg(noite) && isClockEgg(dia27) && !isTileEgg(noite) && !isTileEgg(misto), 'classifica ovos de relógio e de peça');
  const all = [noite, dia27, misto];
  const ids = (d: Date, tiles: number) => clockEggs(all, d, tiles).map((s) => s.id).join();
  ok(ids(new Date(2026, 3, 27, 23, 0), 40) === 'ronda,rei', 'noite de 27/4 com 40 peças: os dois');
  ok(ids(new Date(2026, 3, 27, 23, 0), 10) === 'rei', 'poucas peças: sem a ronda');
  ok(ids(new Date(2026, 3, 28, 1, 0), 40) === 'ronda', 'madrugada fora da data: só a ronda');
  ok(ids(new Date(2026, 3, 28, 12, 0), 40) === '', 'meio-dia fora da data: nada');
  ok(!ids(new Date(2026, 3, 28, 1, 0), 40).includes('misto'), 'gatilho de peça misturado com relógio nunca dispara');
  // O rastreador ignora os ovos de relógio.
  const t = new EggTracker(all);
  ok(t.add(tile(0, 0, 0, FFFFFF)).length === 0, 'o rastreador ignora ovos de relógio e mistos');
}

// --- partida de verdade: o rastreador acompanha os grupos do tabuleiro (oráculo por BFS) e reproduz igual
{
  const orig = Math.random;
  const MIN = 7;
  const terrains = [T.Forest, T.Grass, T.Field, T.Village];
  const eggs = terrains.map((terr) => spec(`g${terr}`, [{ kind: 'grupo', terrain: terr, min: MIN }]));
  const play = (seed: number) => {
    Math.random = mulberry32(5); // o desempate da IA gulosa usa Math.random: o mesmo em cada partida
    const game = new Game(seed, { ...DEFAULT_RULES, startTiles: 160 }, []);
    const tracker = new EggTracker(eggs);
    const fired: string[] = [];
    const firstAt = new Map<string, number>();
    for (let i = 0; game.board.list.length < 160 && i < 400; i++) {
      const m = game.bestMove();
      if (!m) break;
      game.rot = m.rot;
      const res = game.place(m.q, m.r);
      if (!res) break;
      const p = res.placed;
      // Alimenta o rastreador com as peças novas, na ordem (a inicial entra antes da primeira jogada).
      while (tracker.count < game.board.list.length) {
        const t = game.board.list[tracker.count];
        for (const h of tracker.add({ q: t.q, r: t.r, index: t.index, edges: t.edges, seed: t.def.seed })) {
          const terr = Number(h.egg.id.slice(1)) as T;
          if (bfsLargest(game.board, terr) < MIN) fail(`disparou ${h.egg.id} na peça ${t.index}, mas o maior grupo do terreno tem menos de ${MIN}`);
          fired.push(`${h.egg.id}@${t.index}`);
          if (!firstAt.has(h.egg.id)) firstAt.set(h.egg.id, t.index);
        }
      }
      // Oráculo: o maior grupo de cada terreno (BFS no tabuleiro) quando a peça `p` foi posta.
      for (const terr of terrains) {
        if (firstAt.has(`g${terr}`)) continue;
        if (bfsLargest(game.board, terr) >= MIN) {
          fail(`terreno ${terr} chegou a ${MIN} na peça ${p.index} e o rastreador não disparou`);
          firstAt.set(`g${terr}`, -1);
        }
      }
    }
    return { fired, firstAt, board: game.board };
  };
  const fail = (m: string) => ok(false, m);
  const a = play(11);
  ok(a.fired.length > 0, `a partida de 160 peças dispara algum grupo de ${MIN} (${a.fired.length})`);
  // Cada disparo é a peça que levou o grupo a MIN: logo, antes dela o maior grupo do terreno era menor.
  const b = play(11);
  ok(a.fired.join() === b.fired.join(), 'o replay da mesma semente dispara os mesmos ovos nas mesmas peças');
  // Reavaliar do zero sobre a lista final dá o mesmo resultado (carregar o save / desfazer).
  const t2 = new EggTracker(eggs);
  const again: string[] = [];
  for (const t of a.board.list) for (const h of t2.add({ q: t.q, r: t.r, index: t.index, edges: t.edges, seed: t.def.seed })) again.push(`${h.egg.id}@${t.index}`);
  ok(again.join() === a.fired.join(), 'reavaliar a lista final dá os mesmos ovos que jogar peça a peça');
  Math.random = orig;
}

/** Maior grupo de peças do terreno, por BFS sobre as arestas (independente da união do rastreador). */
function bfsLargest(board: Board, terr: T): number {
  // Nó = (peça, setor). Setores vizinhos do mesmo terreno se ligam dentro da peça (rio e trilho se ligam todos
  // pelo centro) e atravessam a aresta quando a peça vizinha tem o mesmo terreno do outro lado.
  const seen = new Set<string>();
  let best = 0;
  const key = (p: Placed, s: number) => `${p.index}:${s}`;
  for (const p of board.list) {
    for (let s0 = 0; s0 < 6; s0++) {
      if (p.edges[s0] !== terr || seen.has(key(p, s0))) continue;
      const tiles = new Set<number>();
      const stack: [Placed, number][] = [[p, s0]];
      seen.add(key(p, s0));
      while (stack.length) {
        const [t, s] = stack.pop()!;
        tiles.add(t.index);
        const next: [Placed, number][] = [];
        for (let s2 = 0; s2 < 6; s2++) {
          if (s2 === s || t.edges[s2] !== terr) continue;
          if (isStrict(terr) || s2 === (s + 1) % 6 || s2 === (s + 5) % 6) next.push([t, s2]);
        }
        const nb = board.get(t.q + DIRS[s][0], t.r + DIRS[s][1]);
        if (nb && nb.edges[opposite(s)] === terr) next.push([nb, opposite(s)]);
        for (const [n, ns] of next) if (!seen.has(key(n, ns))) (seen.add(key(n, ns)), stack.push([n, ns]));
      }
      best = Math.max(best, tiles.size);
    }
  }
  return best;
}

// --- cena (a cordada de Chamonix): quem dispara é o desenho; o rastreador e o relógio nunca a avaliam
{
  const cena = spec('cordada', [{ kind: 'cena', scene: 'cordada' }]);
  ok(!isTileEgg(cena) && !isClockEgg(cena), 'cena: nem de peça nem de relógio');
  const tr = new EggTracker([cena], () => 0);
  let n = 0;
  for (let i = 0; i < 40; i++) n += tr.add(tile(i, i, -i, [T.Village, T.Grass, T.Forest, T.Village, T.Grass, T.Field], i + 1)).length;
  ok(n === 0, 'cena: o rastreador nunca a dispara');
  ok(clockEggs([cena], new Date(2026, 11, 25, 23), 1000).length === 0, 'cena: o relógio nunca a dispara');
}

// --- os ovos que os temas trazem: gatilhos válidos e ids únicos
for (const th of THEMES) {
  const eggs = th.eggs ?? [];
  ok(new Set(eggs.map((e) => e.id)).size === eggs.length, `${th.id}: ids de ovos únicos`);
  for (const e of eggs) {
    ok(e.when.length > 0 && e.effect.length > 0, `${th.id}/${e.id}: tem gatilho e efeito`);
    ok(!(isClockEgg(e) && e.effect.some((x) => x.kind === 'kit' || x.kind === 'bichos' || x.kind === 'rastro')), `${th.id}/${e.id}: kit, bichos e rastro na peça não valem com gatilho de relógio`);
    // O rastro chega ao kit do mesmo ovo: precisa de um efeito 'kit' antes dele, e de poucos passos.
    e.effect.forEach((x, i) => { if (x.kind === 'rastro') ok(x.n >= 3 && x.n <= 12 && e.effect.slice(0, i).some((y) => y.kind === 'kit'), `${th.id}/${e.id}: rastro de 3 a 12 passos, depois do kit`); });
    for (const x of e.effect) if (x.kind === 'bichos') ok((x.n ?? 2) >= 1 && (x.n ?? 2) <= 4 && x.colors.length > 0 && x.colors.every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${th.id}/${e.id}: de 1 a 4 bichos, com cores`);
    ok(!e.when.some((w) => w.kind === 'data') || (e.holidays?.length ?? 0) > 0, `${th.id}/${e.id}: gatilho de data pede holidays`);
    for (const w of e.when) if (w.kind === 'sorte') ok(w.chance > 0 && w.chance <= 1, `${th.id}/${e.id}: chance entre 0 e 1`);
    // A cena só acontece num tema que monta o desenho dela, e não divide o ovo com outros gatilhos (o desenho não os confere).
    if (e.when.some((w) => w.kind === 'cena')) ok(e.when.length === 1 && !!th.ascent && !e.effect.some((x) => x.kind === 'kit'), `${th.id}/${e.id}: cena só com o desenho do tema`);
  }
}

// --- bichos do ovo na peça (efeito 'bichos', J5.2): andam em volta do kit do mesmo ovo, saem só da semente e não mexem no resto
{
  const th = THEMES.find((t) => t.id === 'egito')!;
  const base = { detail: 0.4, houses: [] };
  const edges = [T.Village, T.Village, T.Grass, T.Grass, T.Grass, T.Grass];
  const life = { animal: 'ibis' as const, n: 2, colors: ['#f4f0e6'] };
  const flat = (b: ReturnType<typeof buildTile>) => b.decos.map((d) => `${d.key}@${d.x.toFixed(5)},${d.z.toFixed(5)},${d.ry.toFixed(4)}`);
  let placed = 0;
  for (const seed of [11, 123, 4242, 99999, 31337]) {
    const kitOnly = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'e', kit: 'esfinge' }] });
    const both = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'e', kit: 'esfinge' }, { id: 'e', life }] });
    const again = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'e', kit: 'esfinge' }, { id: 'e', life }] });
    const kit = both.decos.find((d) => d.key === 'egg:esfinge')!;
    const birds = both.decos.filter((d) => d.key === 'fauna:ibis');
    placed += birds.length;
    ok(!!kit && birds.length <= 2 && birds.every((d) => d.anim === 'wander'), `bichos do ovo: no máximo os pedidos, e andam (${seed})`);
    ok(birds.every((d) => { const r = Math.hypot(d.x - kit.x, d.z - kit.z); return r > 0.1 && r < 0.25; }), `bichos do ovo: em volta do kit (${seed})`);
    ok(flat(both).join('|') === flat(again).join('|'), `bichos do ovo: a mesma semente dá a mesma peça (${seed})`);
    ok(flat(both).filter((x) => !x.startsWith('fauna:ibis')).join('|') === flat(kitOnly).join('|'), `bichos do ovo: o kit e o resto da peça ficam onde estavam (${seed})`);
    const alone = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'x', life: { ...life, time: 'dia' } }] });
    const solo = alone.decos.filter((d) => d.key === 'fauna:ibis');
    ok(solo.every((d) => d.when === 'dia' && Math.hypot(d.x, d.z) < 0.8) && !alone.decos.some((d) => d.key.startsWith('egg:')), `bichos sem kit: num ponto livre da peça, na hora pedida (${seed})`);
  }
  ok(placed >= 8, `os bichos acham lugar em volta do kit quase sempre (${placed} de 10)`);
}

// --- lugar preferido do kit (`where`) e rastro até ele (efeito 'rastro')
{
  const th = THEMES.find((t) => t.id === 'inverno')!;
  const base = { detail: 1, houses: [] };
  const dirs = DIRS.map(([q, r]) => { const p = hexToWorld(q, r), l = Math.hypot(p.x, p.z); return [p.x / l, p.z / l]; });
  const sectorOf = (x: number, z: number) => dirs.reduce((best, d, i) => (d[0] * x + d[1] * z > dirs[best][0] * x + dirs[best][1] * z ? i : best), 0);
  const edges = [T.Grass, T.Grass, T.Forest, T.Forest, T.Field, T.Forest];
  const fox = { animal: 'fox' as const, n: 2, colors: ['#f6f9fb'] };
  const flat = (b: ReturnType<typeof buildTile>) => b.decos.map((d) => `${d.key}@${d.x.toFixed(5)},${d.z.toFixed(5)},${d.ry.toFixed(4)}`);
  let steps = 0, moved = 0, snow = 0;
  for (const seed of [3, 77, 512, 9001, 44444, 31337]) {
    const eggs = [{ id: 'r', kit: 'toca' as const, where: 'prado' as const }, { id: 'r', kit: 'pegada' as const, trail: 9 }, { id: 'r', life: fox }];
    const b = buildTile(edges, seed, th, { ...base, eggs });
    const den = b.decos.find((d) => d.key === 'egg:toca')!;
    // Num setor de neve, ou, se a neve da peça não tem lugar (a serra a ocupa), no ponto mais aberto, como o kit sem `where`.
    const open = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'r', kit: 'toca' }] }).decos.find((d) => d.key === 'egg:toca')!;
    const onSnow = edges[sectorOf(den.x, den.z)] === T.Grass;
    ok(!!den && (onSnow || (den.x === open.x && den.z === open.z)), `where: a toca fica num setor de neve, ou no ponto mais aberto (${seed})`);
    if (onSnow) snow++;
    const trail = b.decos.filter((d) => d.key === 'egg:pegada');
    steps += trail.length;
    const dist = trail.map((d) => Math.hypot(d.x - den.x, d.z - den.z));
    ok(trail.length <= 9 && dist.every((r, i) => r > 0.05 && r < 0.07 + 9 * 0.045 + 0.01 && (i === 0 || r > dist[i - 1])), `rastro: no máximo os passos pedidos, cada um mais longe da toca (${seed})`);
    ok(trail.every((d) => Math.hypot(d.x, d.z) < 0.87), `rastro: dentro da peça (${seed})`);
    // O passo olha para a toca: a frente do kit (+x) girada por `ry` aponta para perto dela.
    ok(trail.every((d) => { const l = Math.hypot(den.x - d.x, den.z - d.z); return (Math.cos(d.ry) * (den.x - d.x) - Math.sin(d.ry) * (den.z - d.z)) / l > 0.6; }), `rastro: os passos olham para a toca (${seed})`);
    // A boca da toca olha para o primeiro passo.
    if (trail.length) ok((Math.cos(den.ry) * (trail[0].x - den.x) - Math.sin(den.ry) * (trail[0].z - den.z)) / dist[0] > 0.9, `rastro: chega pela frente da toca (${seed})`);
    ok(flat(b).join('|') === flat(buildTile(edges, seed, th, { ...base, eggs })).join('|'), `rastro: a mesma semente dá a mesma peça (${seed})`);
    const alone = buildTile(edges, seed, th, { ...base, eggs: [eggs[0]] }).decos.find((d) => d.key === 'egg:toca')!;
    ok(alone.x === den.x && alone.z === den.z, `rastro: a toca fica no mesmo lugar com ou sem ele (${seed})`);
    // Sem o lugar pedido na peça (não há água), o kit cai no ponto mais aberto, como o kit sem `where`.
    const free = open;
    const bank = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'r', kit: 'toca', where: 'margem' }] }).decos.find((d) => d.key === 'egg:toca')!;
    ok(bank.x === free.x && bank.z === free.z, `where: sem água na peça, a beira vira o ponto mais aberto (${seed})`);
    if (free.x !== den.x || free.z !== den.z) moved++;
  }
  ok(steps >= 30, `rastro: quase todos os passos acham chão (${steps} de 54)`);
  ok(moved >= 3, `where: o lugar preferido muda o lugar do kit (${moved} de 6)`);
  ok(snow >= 4, `where: quase sempre há lugar na neve (${snow} de 6)`);
  // Na beira d'água: a peça de canal e mata da Guanabara põe o mangue fora do ponto mais aberto, sempre no mesmo lugar.
  const gua = guanabara; // fora do catálogo desde 03/12/2026, mas o kit do mangue segue no motor
  const wet = [T.Water, T.Forest, T.Forest, T.Water, T.Grass, T.Grass];
  let onBank = 0;
  for (const seed of [5, 81, 640, 7777, 52001, 31337]) {
    const at = (where?: 'margem') => buildTile(wet, seed, gua, { ...base, eggs: [{ id: 'm', kit: 'mangue', where }] }).decos.find((d) => d.key === 'egg:mangue')!;
    const a = at('margem'), again = at('margem'), open = at();
    ok(!!a && a.x === again.x && a.z === again.z, `where: o mangue sai da semente (${seed})`);
    if (a.x !== open.x || a.z !== open.z) onBank++;
  }
  ok(onBank >= 5, `where: o mangue vai para a beira do canal (${onBank} de 6)`);
  // Na margem o kit vira a frente (+x) para a água: do nilômetro do Egito, a escada desce para o Nilo. A água mais
  // próxima do kit (um vértice molhado da malha da água) fica do lado da frente dele.
  const egi = THEMES.find((t) => t.id === 'egito')!;
  const nile = [T.Water, T.Field, T.Field, T.Water, T.Grass, T.Grass];
  let faced = 0, banked = 0, boats = 0;
  // Os números do ovo do tema: o nilômetro é um monumento da margem (`size`), e o barco ancora ao lado da escada.
  const nil = egi.eggs!.find((e) => e.id === 'nilometro')!.effect.find((f) => f.kind === 'kit')!;
  ok(nil.kind === 'kit' && !!nil.size && nil.where === 'margem', 'margem: o nilômetro do tema é um monumento da margem');
  for (const seed of [5, 81, 640, 7777, 52001, 31337]) {
    const eggs = [{ id: 'n', kit: 'nilometro' as const, where: 'margem' as const, scale: nil.kind === 'kit' ? nil.scale : 1, size: nil.kind === 'kit' ? nil.size : 0 }, { id: 'n', life: { animal: 'scribe' as const, n: 2, colors: ['#fff', '#eee'] } }, { id: 'n', boat: true }];
    const b = buildTile(nile, seed, egi, { ...base, eggs }), again = buildTile(nile, seed, egi, { ...base, eggs });
    const k = b.decos.find((d) => d.key === 'egg:nilometro')!, k2 = again.decos.find((d) => d.key === 'egg:nilometro')!;
    ok(!!k && k.x === k2.x && k.z === k2.z && k.ry === k2.ry, `margem: o nilômetro sai da semente (${seed})`);
    const open = buildTile(nile, seed, egi, { ...base, eggs: [{ id: 'n', kit: 'nilometro' }] }).decos.find((d) => d.key === 'egg:nilometro')!;
    if (k.x === open.x && k.z === open.z) continue;
    banked++;
    let near = Infinity, wx = 0, wz = 0;
    // A malha da água passa por baixo do barranco: só conta o vértice com coluna d'água de verdade (`wbed`, 4º número).
    for (let i = 0, v = 0; i < b.water.length; i += 3, v++) {
      if (b.wbed[v * 4 + 3] < 0.01) continue;
      const d = Math.hypot(b.water[i] - k.x, b.water[i + 2] - k.z);
      if (d < near) { near = d; wx = b.water[i]; wz = b.water[i + 2]; }
    }
    if ((Math.cos(k.ry) * (wx - k.x) - Math.sin(k.ry) * (wz - k.z)) / near > 0.5) faced++;
    // O monumento fica com o meio em terra: a água funda mais próxima está à frente dele, não embaixo.
    ok(near > 0.08, `margem: o meio do nilômetro fica em terra (${near.toFixed(3)}, ${seed})`);
    const folk = b.decos.filter((d) => d.key === 'fauna:scribe');
    ok(folk.length === 2 && folk.every((d) => Math.hypot(d.x - k.x, d.z - k.z) < 0.5), `margem: os dois escribas ficam em volta do nilômetro (${seed})`);
    // O barco do ovo: na água funda, perto da frente do kit, com o casco paralelo à margem (o giro do kit menos 90°).
    const boat = b.decos.filter((d) => d.key === 'moored' && d.anim === 'bob').find((d) => Math.abs(Math.cos(d.ry - (k.ry - Math.PI / 2)) - 1) < 1e-6);
    const again2 = again.decos.find((d) => d.key === 'moored' && boat && d.x === boat.x && d.z === boat.z);
    if (boat) {
      boats++;
      ok(!!again2, `barco: sai da semente (${seed})`);
      let wet = Infinity;
      for (let i = 0, v = 0; i < b.water.length; i += 3, v++) if (b.wbed[v * 4 + 3] > 0.01) wet = Math.min(wet, Math.hypot(b.water[i] - boat.x, b.water[i + 2] - boat.z));
      ok(wet < 0.06, `barco: fica sobre a água (${wet.toFixed(3)}, ${seed})`);
      const d = Math.hypot(boat.x - k.x, boat.z - k.z), ahead = (Math.cos(k.ry) * (boat.x - k.x) - Math.sin(k.ry) * (boat.z - k.z)) / d;
      ok(d < 0.6 && ahead > 0.3, `barco: ao lado da frente do nilômetro (${d.toFixed(2)}, ${ahead.toFixed(2)}, ${seed})`);
    }
  }
  ok(banked >= 5, `margem: o nilômetro vai para a beira do Nilo (${banked} de 6)`);
  ok(faced === banked, `margem: a frente do kit olha para a água (${faced} de ${banked})`);
  ok(boats >= 4, `barco: quase sempre há água funda ao lado da escada (${boats} de 6)`);
  // Sem kit do mesmo ovo, o barco não nasce.
  const bobs = (b: ReturnType<typeof buildTile>) => b.decos.filter((d) => d.key === 'moored').length;
  ok(bobs(buildTile(nile, 5, egi, { ...base, eggs: [{ id: 'n', boat: true }] })) === bobs(buildTile(nile, 5, egi, base)), 'barco: sem o kit, nada');
}

// --- clareira do segredo: nenhuma árvore em cima do kit, e sem ele a mata da peça fica como era
{
  const th = THEMES.find((t) => t.id === 'egito')!;
  const base = { detail: 1, houses: [] };
  const edges = [T.Forest, T.Forest, T.Forest, T.Field, T.Forest, T.Forest];
  const trees = (b: ReturnType<typeof buildTile>) => b.decos.filter((d) => d.key.startsWith('tree:'));
  for (const seed of [7, 58, 901, 4455, 70001, 31337]) {
    const plain = buildTile(edges, seed, th, base);
    const egg = buildTile(edges, seed, th, { ...base, eggs: [{ id: 'p', kit: 'piramide' }] });
    const kit = egg.decos.find((d) => d.key === 'egg:piramide')!;
    ok(!!kit, `clareira: o kit nasce na peça de mata (${seed})`);
    ok(trees(egg).every((d) => Math.hypot(d.x - kit.x, d.z - kit.z) >= 0.17), `clareira: nenhuma árvore a menos de 0,17 do kit (${seed})`);
    ok(trees(egg).length <= trees(plain).length && trees(egg).length >= trees(plain).length - 8, `clareira: só as árvores de cima do kit saem (${trees(plain).length} -> ${trees(egg).length}, ${seed})`);
    ok(trees(plain).length > 6, `clareira: a peça de teste tem mata (${seed})`);
  }
}

// --- monumento (`size`): acha o lugar de mais chão livre, encolhe para caber, limpa o chão que ocupa e põe os bichos em volta
{
  const egi = THEMES.find((t) => t.id === 'egito')!, bra = THEMES.find((t) => t.id === 'brasil')!;
  const base = { detail: 1, houses: [] };
  const INR = Math.sqrt(3) / 2;
  const dirs = DIRS.map(([q, r]) => { const p = hexToWorld(q, r), l = Math.hypot(p.x, p.z); return [p.x / l, p.z / l]; });
  const sectorOf = (x: number, z: number) => dirs.reduce((best, d, i) => (d[0] * x + d[1] * z > dirs[best][0] * x + dirs[best][1] * z ? i : best), 0);
  // Distância do ponto à borda do hexágono, escrita aqui: o apótema menos a maior projeção nas seis normais.
  const toEdge = (x: number, z: number) => INR - Math.max(...dirs.map((d) => d[0] * x + d[1] * z));
  const SIZE = 0.33, SCALE = 1.22, MIN = 0.55;
  const ox = { animal: 'ox' as const, n: 2, colors: ['#f0e8d8'] };
  const flat = (b: ReturnType<typeof buildTile>) => b.decos.map((d) => `${d.key}@${d.x.toFixed(5)},${d.z.toFixed(5)},${d.ry.toFixed(4)},${d.sx.toFixed(4)}`);
  let full = 0, shrunk = 0, around = 0;
  const cases: T[][] = [
    [T.Field, T.Field, T.Field, T.Field, T.Field, T.Field],
    [T.Field, T.Field, T.Forest, T.Forest, T.Field, T.Grass],
    [T.Village, T.Village, T.Field, T.Field, T.Water, T.Water],
  ];
  for (const edges of cases) for (const seed of [5, 91, 2024, 70707]) {
    const eggs = [{ id: 'p', kit: 'piramide' as const, size: SIZE, scale: SCALE }, { id: 'p', life: ox }];
    const b = buildTile(edges, seed, egi, { ...base, eggs });
    const kit = b.decos.find((d) => d.key === 'egg:piramide')!;
    const tag = `${edges.join('')}/${seed}`;
    ok(!!kit && flat(b).join('|') === flat(buildTile(edges, seed, egi, { ...base, eggs })).join('|'), `monumento: a mesma semente dá a mesma peça (${tag})`);
    ok(kit.sx <= SCALE + 1e-9 && kit.sx >= SCALE * MIN - 1e-9 && kit.sx === kit.sy && kit.sx === kit.sz, `monumento: a escala fica entre ${MIN} e 1 do pedido (${kit.sx.toFixed(3)}, ${tag})`);
    const foot = SIZE * kit.sx;
    if (kit.sx > SCALE - 1e-9) {
      full++;
      // De tamanho inteiro, cabe: o pé não passa da borda da peça (a grade tem passo de 0,06 e 0,02 de folga).
      ok(toEdge(kit.x, kit.z) >= foot - 0.03, `monumento: inteiro, o pé cabe na peça (${toEdge(kit.x, kit.z).toFixed(3)} >= ${foot.toFixed(3)}, ${tag})`);
    } else shrunk++;
    ok(b.decos.every((d) => !d.key.startsWith('tree:') || Math.hypot(d.x - kit.x, d.z - kit.z) >= foot + 0.05 - 1e-9), `monumento: nenhuma árvore no pé (${tag})`);
    ok(b.decos.every((d) => !/^(crop:|grass|reed|flower|rock|bush|fence|ground:)/.test(d.key.replace('~', '')) || Math.hypot(d.x - kit.x, d.z - kit.z) >= foot - 1e-9), `monumento: nem planta nem pedra solta no chão que ele ocupa (${tag})`);
    // Os bois do ovo são os que a peça só tem com o efeito (o tema também põe bois de fauna, noutro lugar).
    const before = new Set(flat(buildTile(edges, seed, egi, { ...base, eggs: [eggs[0]] })));
    const herd = b.decos.filter((d, i) => d.key === 'fauna:ox' && !before.has(flat(b)[i]));
    ok(flat(b).filter((x, i) => !herd.includes(b.decos[i])).join('|') === [...before].join('|'), `monumento: os bichos não mexem no resto da peça (${tag})`);
    ok(herd.every((d) => { const r = Math.hypot(d.x - kit.x, d.z - kit.z); return r >= foot + 0.03 && r <= foot + 0.11; }), `monumento: os bichos andam em volta do pé, não dentro dele (${tag})`);
    if (herd.length) around++;
    // O kit sem `size` não muda de lugar por causa do mecanismo novo.
    const plain = { id: 'p', kit: 'piramide' as const };
    ok(flat(buildTile(edges, seed, egi, { ...base, eggs: [plain] })).join('|') === flat(buildTile(edges, seed, egi, { ...base, eggs: [plain] })).join('|'), `monumento: o kit comum segue saindo da semente (${tag})`);
  }
  ok(full >= 3, `monumento: em peça aberta sai de tamanho inteiro (${full} de 12)`);
  ok(shrunk >= 2, `monumento: em peça apertada encolhe para caber (${shrunk} de 12)`);
  ok(around >= 8, `monumento: os bichos acham lugar em volta quase sempre (${around} de 12)`);
  // Com `where` de terreno, o monumento procura o lugar só nos setores dele.
  let onGrass = 0;
  const mixed = [T.Grass, T.Grass, T.Grass, T.Forest, T.Field, T.Forest];
  for (const seed of [8, 314, 2718, 55555, 99]) {
    const b = buildTile(mixed, seed, bra, { ...base, eggs: [{ id: 't', kit: 'pouso', size: 0.125, scale: 1.7, where: 'prado' }] });
    const kit = b.decos.find((d) => d.key === 'egg:pouso')!;
    ok(!!kit && kit.sx <= 1.7 + 1e-9 && kit.sx >= 1.7 * MIN - 1e-9, `monumento com where: nasce e respeita a escala (${seed})`);
    if (mixed[sectorOf(kit.x, kit.z)] === T.Grass) onGrass++;
  }
  ok(onGrass === 5, `monumento com where: fica no terreno pedido (${onGrass} de 5)`);

  // Beira da mata (`where: 'beira'`): a cerejeira milenar fica na mata, junto do prado, de frente para ele e sem árvore na vista.
  const ori0 = THEMES.find((t) => t.id === 'oriental')!, sak = ori0.eggs!.find((e) => e.id === 'cerejeira-milenar')!;
  const sakKit = sak.effect.find((x) => x.kind === 'kit')!;
  ok(sakKit.kind === 'kit' && sakKit.where === 'beira' && !!sakKit.size, 'beira: a cerejeira milenar é um monumento da beira da mata');
  ok(sak.when.some((w) => w.kind === 'bordas' && w.terrain === T.Grass && w.min >= 1), 'beira: a peça da cerejeira milenar tem prado');
  const grove = [T.Forest, T.Forest, T.Forest, T.Grass, T.Grass, T.Forest];
  let near = 0;
  for (const seed of [5, 81, 640, 7777, 52001, 31337]) {
    const eggs = [{ id: 's', kit: 'cerejeira-milenar' as const, where: 'beira' as const, scale: 1.7, size: 0.1 }];
    const b = buildTile(grove, seed, ori0, { ...base, eggs }), kit = b.decos.find((d) => d.key === 'egg:cerejeira-milenar')!;
    ok(!!kit && grove[sectorOf(kit.x, kit.z)] === T.Forest, `beira: o kit nasce na mata (${seed})`);
    // Distância ao prado, por varredura, e o rumo dele.
    let d = Infinity, gx = 0, gz = 0;
    for (let x = -0.85; x < 0.86; x += 0.02) for (let z = -0.85; z < 0.86; z += 0.02) {
      if (Math.hypot(x, z) > 0.85 || grove[sectorOf(x, z)] !== T.Grass) continue;
      const l = Math.hypot(x - kit.x, z - kit.z);
      if (l < d) (d = l), (gx = x - kit.x), (gz = z - kit.z);
    }
    if (d < 0.35) near++;
    const fx = Math.cos(kit.ry), fz = -Math.sin(kit.ry);
    ok((fx * gx + fz * gz) / d > 0.3, `beira: a frente do kit olha para o prado (${seed})`);
    ok(!b.decos.some((o) => { const ax = o.x - kit.x, az = o.z - kit.z, f = ax * fx + az * fz; return o.key.startsWith('tree:') && f > 0 && f < 0.45 && Math.abs(az * fx - ax * fz) < 0.15; }), `beira: nenhuma árvore na frente do kit (${seed})`);
    ok(flat(b).join('|') === flat(buildTile(grove, seed, ori0, { ...base, eggs })).join('|'), `beira: a mesma semente dá a mesma peça (${seed})`);
  }
  ok(near >= 5, `beira: o kit fica junto do prado (${near} de 6)`);
  // Com a via na peça, a alameda de cedros é plantada depois e também respeita a vista.
  let rows = 0;
  for (let seed = 1; seed <= 60; seed++) for (const road of [[T.Forest, T.Rail, T.Grass, T.Grass, T.Rail, T.Forest], [T.Forest, T.Grass, T.Rail, T.Forest, T.Forest, T.Rail]]) {
    const b = buildTile(road, seed * 7919, ori0, { ...base, eggs: [{ id: 's', kit: 'cerejeira-milenar', where: 'beira', scale: 1.7, size: 0.1 }] });
    const kit = b.decos.find((d) => d.key === 'egg:cerejeira-milenar')!, fx = Math.cos(kit.ry), fz = -Math.sin(kit.ry);
    if (b.decos.some((o) => o.key === 'tree:sugi' && road[sectorOf(o.x, o.z)] !== T.Forest)) rows++;
    ok(!b.decos.some((o) => { const ax = o.x - kit.x, az = o.z - kit.z, f = ax * fx + az * fz; return o.key.startsWith('tree:') && f > 0 && f < 0.45 && Math.abs(az * fx - ax * fz) < 0.1; }), `beira: a fileira da via não tapa o kit (${seed})`);
  }
  ok(rows > 10, `beira: há alameda para conferir (${rows} peças)`);
  // O prado primeiro: com lavoura encostada na mata e o prado do outro lado, a cerejeira ainda olha para o prado.
  const mixed0 = [T.Field, T.Forest, T.Forest, T.Forest, T.Grass, T.Grass];
  for (const seed of [5, 81, 640, 7777, 52001, 31337]) {
    const kit = buildTile(mixed0, seed, ori0, { ...base, eggs: [{ id: 's', kit: 'cerejeira-milenar', where: 'beira', scale: 1.7, size: 0.1 }] }).decos.find((d) => d.key === 'egg:cerejeira-milenar')!;
    const fx = Math.cos(kit.ry), fz = -Math.sin(kit.ry);
    let first = -1;
    for (let t = 0; t < 1.6 && first < 0; t += 0.02) { const s = mixed0[sectorOf(kit.x + fx * t, kit.z + fz * t)]; if (s !== T.Forest) first = s; }
    ok(first === T.Grass, `beira: com prado na peça, o kit olha para ele e não para a lavoura (${seed})`);
  }
  // Espécie de beira (`forest[].rim`): a cerejeira do Oriente some do miolo da mata e aparece na franja.
  const share = (edges: number[]) => {
    let n = 0, all = 0;
    for (let seed = 1; seed <= 40; seed++) for (const o of buildTile(edges, seed * 7919, ori0, base).decos) if (o.key.startsWith('tree:') && edges[sectorOf(o.x, o.z)] === T.Forest) { all++; if (o.key === 'tree:blossom') n++; }
    return n / all;
  };
  const inner = share([T.Forest, T.Forest, T.Forest, T.Forest, T.Forest, T.Forest]), edge = share([T.Forest, T.Grass, T.Forest, T.Grass, T.Forest, T.Grass]);
  ok(inner < 0.06 && edge > inner * 3, `beira: a cerejeira fica na franja da mata (${(edge * 100).toFixed(0)}% das árvores, contra ${(inner * 100).toFixed(0)}% no miolo)`);

  // O morro decorativo e o segredo: a peça com monumento fica sem serra nem morro (o lago ficava debaixo dele), e o kit
  // comum foge da encosta ou, sem outro lugar, sobe nela. O raio do morro (0,45 no molde) está escrito aqui.
  const ori = THEMES.find((t) => t.id === 'oriental')!;
  const meadow = [T.Grass, T.Grass, T.Grass, T.Grass, T.Forest, T.Grass];
  let hills = 0, cleared = 0, buried = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const plain = buildTile(meadow, seed * 7919, ori, base);
    const mound = plain.relief;
    if (!mound) continue;
    hills++;
    const big = buildTile(meadow, seed * 7919, ori, { ...base, eggs: [{ id: 'l', kit: 'lago-carpa', size: 0.125, scale: 2 }] });
    if (big.decos.some((d) => d.key === 'egg:lago-carpa') && !big.relief && !big.decos.some((d) => d.key === 'hill' || d.key === 'peak')) cleared++;
    if (mound.kind !== 'hill') continue;
    const small = buildTile(meadow, seed * 7919, ori, { ...base, eggs: [{ id: 'g', kit: 'gato-da-sorte', scale: 1 }] });
    const kit = small.decos.find((d) => d.key === 'egg:gato-da-sorte')!, hill = small.relief!;
    const dx = kit.x - hill.x, dz = kit.z - hill.z, c = Math.cos(hill.ry), sn = Math.sin(hill.ry);
    const d = Math.hypot((dx * c - dz * sn) / (0.45 * hill.sx), (dx * sn + dz * c) / (0.45 * hill.sz));
    // Na barra do morro (o último quinto do raio) a encosta tem milímetros: ali o kit pode ficar no chão. O morro é a malha posta por
    // último na peça: no miolo dele o kit sobe junto.
    if (d < 0.8 && kit.y <= 0) buried++;
  }
  ok(hills >= 10, `morro: a amostra tem peças com relevo (${hills} de 60)`);
  ok(cleared === hills, `morro: a peça com monumento fica sem serra nem morro (${cleared} de ${hills})`);
  ok(buried === 0, `morro: o kit comum não fica enterrado na encosta (${buried})`);
}

if (fails) {
  console.error(`${fails} falha(s) nos easter eggs.`);
  process.exit(1);
}
console.log('Easter eggs OK.');
