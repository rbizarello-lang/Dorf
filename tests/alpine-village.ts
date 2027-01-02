// Implantação dos chalés pelo relevo (Alpes, `Theme.alpineVillage`): 30 partidas de 70 jogadas, cada vila montada como o `World` a monta e de
// novo com a vila de sempre (`alpine: null`). Nenhuma casa se perde nem encolhe, nada se encosta que já não se encostasse, as saídas ficam
// abertas, a torre fica à vista, a escada sobe de verdade e o feno sai igual. As contas de geometria são daqui, não as do gerador.
import assert from 'node:assert/strict';
import { DEFAULT_RULES, type Placed } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, edgeMid, hexToWorld, INR, opposite } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { BODY, Lib } from '../src/render/lib';
import { buildTile, type BuildOpts, type Deco, type TileBuild } from '../src/render/tileBuilder';
import { TileContext } from '../src/render/tileContext';
import { chamonix as theme } from '../src/themes/chamonix';

const sectorAt = (x: number, z: number) => Math.floor((Math.atan2(z, x) * 3) / Math.PI + 6) % 6;
/** Trinta partidas seguidas e mais quatro em que a vila implantada fica no meio de um campo de feno de várias peças. */
const SEEDS = [...Array.from({ length: 30 }, (_, i) => i + 1), 32, 36, 43, 48], MOVES = 70;
/** Casos naturais do relatório: semente, casa e o que o relevo pede ali. */
const NATURAL = [[2, 4, 0, undefined], [1, 9, -2, 'A'], [16, 2, 0, 'B'], [28, 3, 1, 'C']] as const;
const lib = new Lib();
lib.applyTheme(theme);

type Box = { x: number; z: number; c: number; s: number; w: number; d: number };
const axes = (b: Box) => [[b.c, -b.s], [b.s, b.c]];
/** Quanto duas caixas giradas se atravessam (negativo: a folga entre elas). */
function depth(a: Box, b: Box) {
  const half = (o: Box, u: number, v: number) => o.w * Math.abs(u * o.c - v * o.s) + o.d * Math.abs(u * o.s + v * o.c);
  return Math.min(...[...axes(a), ...axes(b)].map(([u, v]) => half(a, u, v) + half(b, u, v) - Math.abs((a.x - b.x) * u + (a.z - b.z) * v)));
}
const kindOf = (d: Deco) => Number(d.key.slice(5));
const isHouse = (d: Deco) => d.key.startsWith('wall:');
const box = (d: Deco, w: number, h: number, ry = d.ry): Box => ({ x: d.x, z: d.z, c: Math.cos(ry), s: Math.sin(ry), w, d: h });
const eaves = (d: Deco) => box(d, lib.houseMeta[kindOf(d)].eaves![0] * d.sx, lib.houseMeta[kindOf(d)].eaves![1] * d.sz);
/** A parede, com o crescimento inteiro da Paisagem viva. */
const wall = (d: Deco) => box(d, BODY[theme.houses[kindOf(d)].body].w * d.sx * 0.525, BODY[theme.houses[kindOf(d)].body].d * d.sz * 0.525);
const turn = (b: Box, p: Placed): Box => {
  const o = hexToWorld(p.q, p.r), a = (p.rot * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
  return { ...b, x: o.x + b.x * c - b.z * s, z: o.z + b.x * s + b.z * c, c: b.c * c + b.s * s, s: b.s * c - b.c * s };
};
const stock = (t: TileBuild) => t.decos.filter((d) => /^(wall:|roof:|shed|landmark|well|woodpile)/.test(d.key)).map((d) => `${d.key} ${[d.sx, d.sy, d.sz].map((v) => v.toFixed(5))} ${d.color.getHexString()}`).sort();

const fails: string[] = [];
/** Junta as falhas e só acusa no fim: uma regra nova costuma quebrar várias vilas de uma vez. */
const check = (ok: unknown, message: string) => void (ok || fails.push(message));

function play(seed: number, moves = MOVES) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) }, []), rand = mulberry32(seed ^ 0x5eed);
  for (let i = 0; i < moves && game.current; i++) {
    const m = game.bestMove(rand);
    if (!m) break;
    game.rot = m.rot;
    if (!game.place(m.q, m.r)) break;
    while (game.discardIfStuck());
  }
  const contextOf = (quality: 'high' | 'low') => new TileContext({
    theme, board: game.board, quality, lib, reliefSeed: seed, levelsEnabled: true, reliefMax: theme.relief?.levels ?? 0, pieceRelief: false, hillsOn: true,
    shoreBanks: true, reliefSoft: true, vivaOn: true, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(), flows: new Map(), widths: new Map(),
    nbWant: new Map(), shownLevel: 4, shownStage: 1, spanSig: () => '',
  } as unknown as ConstructorParameters<typeof TileContext>[0]);
  const high = contextOf('high'), low = contextOf('low');
  const optsOf = (p: Placed, quality: 'high' | 'low' = 'high'): BuildOpts => {
    const context = quality === 'high' ? high : low;
    return {
      detail: quality === 'high' ? 1 : 0.4, tier: context.tierOf(p.q, p.r), houses: lib.houseMeta, villageCore: context.coreAt(p.def, p), coreMark: lib.coreMark,
      special: p.def.special, center: p.index === 0, eraMark: p.eraMark, site: p.site, wonder: p.wonder, continuous: true, ...context.hillFor(p.def, p),
    } as BuildOpts;
  };
  return { game, optsOf };
}
const build = (p: Placed, opts: BuildOpts) => buildTile(p.def.edges, p.def.seed, theme, opts);
/** Quanto a rua sobe e desce além de uma rampa, somado de 2 em 2 cm: a altura dos degraus sem escada no caminho dela. */
const steps = (t: TileBuild, side: number) => (t.streets[side] ?? []).slice(1).reduce((sum, [x, z], k) => {
  const [u, v] = t.streets[side][k], run = Math.hypot(x - u, z - v), n = Math.max(1, Math.round(run / 0.02));
  const y = Array.from({ length: n + 1 }, (_, j) => t.hill!.at(u + ((x - u) * j) / n, v + ((z - v) * j) / n));
  return y.slice(1).reduce((a, h, j) => a + Math.max(0, Math.abs(h - y[j]) - (0.6 * run) / n), sum);
}, 0);
/** Trechos de rua dentro de parede: a saída que a casa fecha. */
const walled = (t: TileBuild, side: number) => {
  const walls = t.decos.filter(isHouse).map(wall);
  return (t.streets[side] ?? []).filter(([x, z]) => walls.some((w) => depth(w, { x, z, c: 1, s: 0, w: 0.02, d: 0.02 }) > 0)).length;
};

function checkPlan(id: string, p: Placed, t: TileBuild, base: TileBuild) {
  const plan = t.alpine!, houses = t.decos.filter(isHouse), before = base.decos.filter(isHouse), roofs = t.decos.filter((d) => d.key.startsWith('roof:'));
  assert.deepEqual(stock(t), stock(base), `${id}: as mesmas casas, anexos e torre, do mesmo tamanho e cor`);
  assert.equal(t.chimneys.length, base.chimneys.length, `${id}: as mesmas chaminés`);
  for (const h of houses) check(roofs.some((r) => r.x === h.x && r.z === h.z && r.ry === h.ry), `${id}: o telhado anda e gira com a parede`);
  for (let k = 0; k < t.chimneys.length; k += 5) check(houses.some((h) => depth(eaves(h), { x: t.chimneys[k], z: t.chimneys[k + 2], c: 1, s: 0, w: 0, d: 0 }) > 0), `${id}: a fumaça sai de um telhado`);
  for (const lot of plan.lots) check(t.decos.some((d) => d.x === lot.x && d.z === lot.z && d.ry === lot.ry), `${id}: cada casa no lugar e no giro do plano`);
  const mark = t.decos.find((d) => d.key.startsWith('landmark'))!, [ex, ez] = edgeMid(plan.entry), u = ex / INR, v = ez / INR;
  check(Math.sin(mark.ry) * u + Math.cos(mark.ry) * v > 0.999, `${id}: a torre olha para a chegada`);
  check(t.hill!.at(u * 0.5, v * 0.5) > t.hill!.at(ex, ez) - 0.02, `${id}: a chegada é por baixo`);
  const view: Box = { x: u * 0.65, z: v * 0.65, c: v, s: u, w: 0.01, d: 0.2 };
  for (const h of houses) check(depth(eaves(h), view) <= 0, `${id}: nenhum beiral tapa a torre`);
  for (let i = 0; i < 6; i++) if (p.def.edges[i] === T.Village) {
    const street = t.streets[i], [mx, mz] = edgeMid(i);
    check(street && Math.hypot(street[0][0] - mx, street[0][1] - mz) < 1e-6, `${id}: a rua da borda ${i} sai do meio dela`);
    if (plan.streets[i]) {
      check(!walled(t, i), `${id}: parede na rua da borda ${i}`);
      const [x, z] = street[street.length - 1];
      check(Math.hypot(x - u * 0.45, z - v * 0.45) < 0.12, `${id}: a rua da borda ${i} chega ao largo da torre`);
      for (let k = 1; k < street.length; k++) {
        const [a, b] = [street[k - 1], street[k]], run = Math.hypot(b[0] - a[0], b[1] - a[1]), rise = Math.abs(t.hill!.at(...b) - t.hill!.at(...a));
        check(i === plan.entry && plan.climb ? true : rise < 0.45 * run + 0.004, `${id}: degrau sem escada na rua da borda ${i} (${rise.toFixed(3)} em ${run.toFixed(3)})`);
      }
    } else {
      check(walled(t, i) <= walled(base, i), `${id}: a saída ${i} não fecha mais do que já fechava`);
      check(steps(t, i) <= steps(base, i) + 0.005, `${id}: a rua da borda ${i} desce mais arrimo que antes (${steps(base, i).toFixed(3)} para ${steps(t, i).toFixed(3)})`);
    }
  }
  // Por cima do chão depois da rua, só a escada tem espelho vertical do tom da pedra: os degraus existem e vencem um desnível.
  if (plan.climb) {
    const [low, high] = plan.climb;
    check(t.hill!.at(...high) - t.hill!.at(...low) > 0.035, `${id}: a escada vence um desnível de verdade`);
    check(t.stairs, `${id}: a escada coube no chão final`);
  } else check(!t.stairs, `${id}: a encosta suave não tem escada`);
  // Nada que se mudou encosta em outra casa.
  const same = (h: Deco) => before.some((o) => o.x === h.x && o.z === h.z && o.ry === h.ry);
  for (const [i, a] of houses.entries()) for (const b of houses.slice(i + 1)) if (!same(a) || !same(b)) check(depth(eaves(a), eaves(b)) <= 0, `${id}: dois beirais se encostam`);
}

const count: Record<string, number> = { A: 0, B: 0, C: 0, igual: 0 };
let crossings = 0, hayTiles = 0, hayRuns = 0;
for (const seed of SEEDS) {
  const { game, optsOf } = play(seed), board = game.board.list;
  const tiles = new Map<string, { p: Placed; base: TileBuild; now: TileBuild }>();
  for (const p of board) {
    if (p.def.edges.filter((e) => e === T.Village).length < 2 && !p.def.edges.includes(T.Village)) continue;
    const opts = optsOf(p), id = `semente ${seed}, peça ${p.q},${p.r}`, base = build(p, { ...opts, alpine: null }), now = build(p, opts);
    tiles.set(`${p.q},${p.r}`, { p, base, now });
    count[now.alpine?.kind ?? 'igual']++;
    if (now.alpine) checkPlan(id, p, now, base);
    else {
      assert.deepEqual(now.decos, base.decos, `${id}: vila sem implantação fica idêntica`);
      assert.deepEqual(now.pos, base.pos, `${id}: e o chão dela também`);
    }
    // Feno: plantas e chão dos setores de lavoura idênticos ao controle, na Alta e na Baixa.
    if (now.alpine && p.def.edges.includes(T.Field)) {
      hayTiles++;
      for (const quality of ['high', 'low'] as const) {
        const o = optsOf(p, quality), [a, b] = [build(p, { ...o, alpine: null }), build(p, o)];
        assert.equal(b.alpine?.kind, now.alpine.kind, `${id}: a mesma implantação em toda qualidade`);
        const crop = (t: TileBuild) => t.decos.filter((d) => d.key.startsWith('crop:')).map((d) => [d.key, d.x, d.y, d.z, d.ry, d.sx, d.sy, d.sz, d.color.getHex()]);
        assert.ok(crop(a).length, `${id}: há feno`);
        assert.deepEqual(crop(b), crop(a), `${id}: o feno não muda (${quality})`);
        const soil = (t: TileBuild) => {
          const out: number[][] = [];
          for (let k = 0; k < t.groundEnd; k += 9) {
            const x = (t.pos[k] + t.pos[k + 3] + t.pos[k + 6]) / 3, z = (t.pos[k + 2] + t.pos[k + 5] + t.pos[k + 8]) / 3;
            if (p.def.edges[sectorAt(x, z)] === T.Field) out.push([...t.pos.slice(k, k + 9), ...t.col.slice(k, k + 9), ...t.splat.slice((k / 3) * 4, (k / 3) * 4 + 12)]);
          }
          return out;
        };
        assert.deepEqual(soil(b), soil(a), `${id}: o chão do feno não muda (${quality})`);
      }
      // Divisas de feno seguidas que passam por esta peça.
      const seams = (o: Placed) => DIRS.flatMap(([dq, dr], side) => {
        const n = board.find((t) => t.q === o.q + dq && t.r === o.r + dr);
        return n && o.edges[side] === T.Field && n.edges[opposite(side)] === T.Field ? [n] : [];
      });
      if (seams(p).length >= 2 || seams(p).some((n) => seams(n).some((m) => m !== p))) hayRuns++;
    }
  }
  // Entre peças: nenhum par de beirais passa a se atravessar.
  for (const { p, base, now } of tiles.values()) for (const [dq, dr] of DIRS.slice(0, 3)) {
    const other = tiles.get(`${p.q + dq},${p.r + dr}`);
    if (!other || (!now.alpine && !other.now.alpine)) continue;
    const pairs = (a: TileBuild, b: TileBuild) => {
      const [A, B] = [[a, p], [b, other.p]].map(([t, at]) => (t as TileBuild).decos.filter(isHouse).map((d) => turn(eaves(d), at as Placed)));
      return A.flatMap((x) => B.map((y) => depth(x, y))).filter((d) => d > 0.005).length;
    };
    const [was, is] = [pairs(base, other.base), pairs(now, other.now)];
    if (is > was) {
      crossings++;
      check(false, `semente ${seed}, peças ${p.q},${p.r} e ${other.p.q},${other.p.r}: ${is - was} beirais a mais na divisa`);
    }
  }
}
console.log('implantações', count, 'peças mistas de feno', hayTiles, 'com duas divisas seguidas', hayRuns, 'encontros novos entre peças', crossings);
check(count.A >= 15 && count.B >= 2 && count.C >= 4, 'as três variantes saem em partidas comuns');
check(hayRuns >= 3, 'há vila implantada no meio de um campo de feno contínuo');

// Casos naturais: os seis giros, a troca de qualidade e de detalhe vivo e a peça refeita depois de outras.
for (const [seed, q, r, kind] of NATURAL) {
  const { game, optsOf } = play(seed), p = game.board.list.find((o) => o.q === q && o.r === r)!, id = `caso ${kind ?? 'plano'}`;
  const first = build(p, optsOf(p));
  check(first.alpine?.kind === kind, `${id}: escolhido pelo relevo`);
  // Os giros leem um tabuleiro à parte: o contexto guarda o relevo por casa.
  for (let rot = 0; rot < 6; rot++) {
    const { optsOf } = play(seed);
    const turned = { ...p, rot, edges: p.def.edges.map((_, i) => p.def.edges[(i + 6 - rot) % 6]) } as Placed, opts = optsOf(turned);
    const now = build(turned, opts);
    if (now.alpine) checkPlan(`${id}, giro ${rot}`, turned, now, build(turned, { ...opts, alpine: null }));
  }
  const shape = ({ pos, col, splat, decos, streets, chimneys, alpine }: TileBuild) => ({ pos, col, splat, decos, streets, chimneys, kind: alpine?.kind, lots: alpine?.lots });
  const place = (t: TileBuild) => t.decos.filter((d) => /^(wall:|roof:|landmark|shed|well|woodpile)/.test(d.key)).map((d) => [d.key, d.x, d.y, d.z, d.ry]);
  for (const tier of [0, 3]) for (const detail of [0.4, 1]) {
    const again = build(p, { ...optsOf(p), tier, detail });
    assert.deepEqual(place(again), place(first), `${id}: a vila não depende da qualidade`);
    if (detail === 1) assert.deepEqual([again.pos, again.col], [first.pos, first.col], `${id}: nem o chão do detalhe vivo`);
  }
  assert.deepEqual(shape(build(p, optsOf(p))), shape(first), `${id}: refeita, sai igual`);
  // Desfazer refaz a partida do começo até a jogada anterior: o vale de volta à mesma jogada devolve a mesma vila.
  const back = play(seed, MOVES - 5), next = play(seed), at = (g: typeof back) => g.game.board.list.find((o) => o.q === q && o.r === r)!;
  const short = build(at(back), back.optsOf(at(back)));
  if (short.alpine) checkPlan(`${id}, cinco jogadas antes`, at(back), short, build(at(back), { ...back.optsOf(at(back)), alpine: null }));
  assert.deepEqual(shape(build(at(next), next.optsOf(at(next)))), shape(first), `${id}: a reconstrução é idêntica`);
}
assert.equal(fails.length, 0, `${fails.length} falhas:\n${fails.slice(0, 40).join('\n')}`);
console.log('alpine-village: ok');
