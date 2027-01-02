// O adro da matriz (`Theme.churchyard`, Brasil Dourado) em partidas de verdade: nenhuma casa se perde nem muda de arquitetura, o marco não sai do
// lugar, a chegada fica livre de beirais, plantas, bancas e luz, a feira é ocasional e vem inteira, e fora do miolo só mudam as bancas e o que
// existe por causa delas. Fora do miolo nenhuma banca nem vendedor some: quem não cabe perto do lugar sorteado vai para outro, válido. A matriz não olha para a igreja da vizinha quando há outra entrada livre, nenhuma banca de peça alguma pisa rua, adro, casa
// ou marco (nem a estrada desenhada ou a água), a resposta sobre a igreja vizinha bate com a vizinha montada de verdade, e no miolo com adro a rua desenhada fica colada no chão, sem lascas.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { DIRS, edgeMid, hexToWorld, INR } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { yardWork } from '../src/render/churchyard';
import { houseGrowth } from '../src/render/livingBuild';
import { CHIM } from '../src/render/chimneys';
import { BODY, Lib } from '../src/render/lib';
import { flowBase, synBase } from '../src/render/pieceSig';
import { TileContext } from '../src/render/tileContext';
import { buildTile, FOOT_HALF, type BuildOpts, type TileBuild } from '../src/render/tileBuilder';
import { roofLot, separateLots } from '../src/render/villageAccess';
import { brasil as theme } from '../src/themes/brasil';

const lib = new Lib();
lib.applyTheme(theme);
const before = { ...theme, churchyard: undefined };
type Poly = [number, number][];
/** Eixos separadores entre dois polígonos convexos: o oráculo das pegadas, sem a conta do render. */
const touches = (a: Poly, b: Poly) => [a, b].every((p) => p.every(([x, z], i) => {
  const [bx, bz] = p[(i + 1) % p.length], u = bz - z, v = x - bx;
  if (Math.hypot(u, v) < 1e-9) return true;
  const span = (q: Poly) => q.map(([px, pz]) => px * u + pz * v);
  return Math.max(...span(a)) > Math.min(...span(b)) && Math.max(...span(b)) > Math.min(...span(a));
}));
/** Retângulo virado: de `x0` a `x1` e de `z0` a `z1` no referencial do objeto em (x, z) com giro `ry`. */
const box = (x: number, z: number, ry: number, x0: number, x1: number, z0: number, z1: number): Poly =>
  [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([u, v]) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)]);
/** A pegada do kit de um enfeite, medida na geometria. */
const footprint = (d: TileBuild['decos'][number]) => {
  const geo = lib.geo(d.key);
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  return box(d.x, d.z, d.ry, min.x * d.sx, max.x * d.sx, min.z * d.sz, max.z * d.sz);
};
/** A parede com o beiral, crescida até o fim. */
const eaves = (d: TileBuild['decos'][number]) => {
  const [w, h] = lib.houseMeta[Number(d.key.slice(5))].eaves!, [, gx, gz] = houseGrowth(d.x, d.z, 3);
  return box(d.x, d.z, d.ry, -w * d.sx * gx, w * d.sx * gx, -h * d.sz * gz, h * d.sz * gz);
};
const lanesOf = (t: TileBuild) => {
  const out: Poly[] = [];
  for (let v = t.groundEnd / 3; v < t.pos.length / 3; v += 3)
    if (Math.abs(t.splat[v * 4 + 3] - 0.99) < 1e-6) out.push([0, 1, 2].map((k) => [t.pos[(v + k) * 3], t.pos[(v + k) * 3 + 2]]));
  return out;
};
/** A estrada desenhada: os trechos da via, já no lugar para onde o relevo os levou, sem os triângulos sem área. */
const roadsOf = (t: TileBuild) => {
  const out: Poly[] = [], moved = t.via?.moved;
  const now = (i: number) => (moved ? moved.to[(i - moved.start) / 9] : i);
  for (const [, from, to] of t.via?.spans ?? []) for (let i = now(from); i < now(to); i += 9) {
    const [a, b, c] = [0, 3, 6].map((k): [number, number] => [t.pos[i + k], t.pos[i + k + 2]]);
    if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 1e-7) out.push([a, b, c]);
  }
  return out;
};
/** A água que se vê: o pedaço de cada triângulo dela onde o fundo fica abaixo (profundidade positiva no quarto valor de `wbed`). */
const waterOf = (t: TileBuild) => {
  const out: Poly[] = [];
  for (let i = 0; i < t.water.length; i += 9) {
    const v = [0, 1, 2].map((k) => [t.water[i + 3 * k], t.water[i + 3 * k + 2], t.wbed[(i / 3 + k) * 4 + 3]]), wet: Poly = [];
    v.forEach((a, k) => {
      const b = v[(k + 1) % 3];
      if (a[2] > 0) wet.push([a[0], a[1]]);
      if (a[2] > 0 !== b[2] > 0) {
        const f = a[2] / (a[2] - b[2]);
        wet.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
    });
    if (wet.length > 2) out.push(wet);
  }
  return out;
};
/**
 * Em amostras dentro dos triângulos da rua, o chão que passa acima dela (`under`) e a rua que fica solta a mais de 6 milésimos dele
 * (`loose`). Fora das fundações: a casa cobre o que há debaixo dela.
 */
const gap = { samples: 0, under: 0, loose: 0, deep: 0, high: 0 };
const measureStreet = (t: TileBuild) => {
  const cells = () => new Map<string, number[][][]>();
  const ground = cells(), lanes = cells(), drawn: number[][][] = [];
  const spread = (map: ReturnType<typeof cells>, tri: number[][]) => {
    const span = (k: number) => [Math.floor(Math.min(...tri.map((p) => p[k])) * 10), Math.floor(Math.max(...tri.map((p) => p[k])) * 10)];
    const [x0, x1] = span(0), [z0, z1] = span(2);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const key = `${i},${j}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(tri);
    }
  };
  for (let v = 0; v < t.pos.length / 3; v += 3) {
    const tri = [0, 1, 2].map((k) => [t.pos[(v + k) * 3], t.pos[(v + k) * 3 + 1], t.pos[(v + k) * 3 + 2]]);
    if (v * 3 < t.groundEnd) spread(ground, tri);
    else if (Math.abs(t.splat[v * 4 + 3] - 0.99) < 1e-6) {
      spread(lanes, tri);
      drawn.push(tri);
    }
  }
  const top = (map: ReturnType<typeof cells>, x: number, z: number) => {
    let y = -Infinity;
    for (const [a, b, c] of map.get(`${Math.floor(x * 10)},${Math.floor(z * 10)}`) ?? []) {
      const den = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]);
      if (Math.abs(den) < 1e-9) continue;
      const u = ((x - a[0]) * (c[2] - a[2]) - (z - a[2]) * (c[0] - a[0])) / den, v = ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])) / den;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
    }
    return y;
  };
  const homes = walls(t).map((d) => {
    const [w, h] = lib.houseMeta[Number(d.key.slice(5))].eaves!;
    return { x: d.x, z: d.z, c: Math.cos(d.ry), s: Math.sin(d.ry), hw: w * d.sx + 0.02, hd: h * d.sz + 0.02 };
  });
  for (const [a, b, c] of drawn) for (let i = 1; i < 5; i++) for (let j = 1; i + j < 5; j++) {
    const u = i / 5, v = j / 5, w = 1 - u - v, x = u * a[0] + v * b[0] + w * c[0], z = u * a[2] + v * b[2] + w * c[2];
    if (homes.some((h) => Math.abs((x - h.x) * h.c - (z - h.z) * h.s) <= h.hw && Math.abs((x - h.x) * h.s + (z - h.z) * h.c) <= h.hd)) continue;
    const floor = top(ground, x, z), lane = top(lanes, x, z);
    if (floor === -Infinity || lane === -Infinity) continue;
    gap.samples++;
    // Até 2 milésimos: junto da fundação o vértice que cai dentro dela é rebaixado para baixo do piso, e a beira do triângulo vai junto.
    if (floor - lane > 0.002) {
      gap.under++;
      gap.deep = Math.max(gap.deep, floor - lane);
    }
    if (lane - floor > 0.006) {
      gap.loose++;
      gap.high = Math.max(gap.high, lane - floor);
    }
  }
};
/** A borda de vila para onde a matriz olha. */
const entryOf = (edges: readonly T[], ry: number) => [0, 1, 2, 3, 4, 5].filter((i) => edges[i] === T.Village)
  .sort((a, b) => Math.cos(Math.atan2(...edgeMid(b)) - ry) - Math.cos(Math.atan2(...edgeMid(a)) - ry))[0];
const walls = (t: TileBuild) => t.decos.filter((d) => d.key.startsWith('wall:'));
const stallsOf = (t: TileBuild) => t.decos.filter((d) => d.key === 'prop:banca');
/** Quem vende na banca da praça: o único parado olhando. */
const sellersOf = (t: TileBuild) => t.decos.filter((d) => d.key === 'folk:plain' && d.anim === 'watch');
let sellers = 0;
let asked = 0, roadStalls = 0, stalled = 0, strict = 0, opposite = 0, cores = 0, yards = 0, fairs = 0, moved = 0, others = 0, placed = 0, joined = 0;
/** Lugares de casa conferidos ao montar cada miolo: o custo da busca do adro sem relógio, que na CI oscila. */
const work: number[] = [];
// Fora do miolo: as bancas de antes e quantas mudaram de lugar.
const market = { were: 0, moved: 0, shifted: 0, unsold: 0 };
// A semente 19 vai na frente: é o caso relatado. Na 157 uma banca caía na estrada; na 65 a matriz olhava para a igreja com entrada livre.
// Depois, partidas de 70 peças em que se monta só um miolo (e as vizinhas que ele consulta): na 298 o canto de uma banca entrava 1 cm
// na faixa do adro, na 30 a banca ia para o meio dela sem a trava, e na 202 a igreja vizinha só sai certa com a largura da água.
const games: [number, string?][] = [...[19, 1, 4, 5, 6, 11, 22, 26, 39, 53, 65, 157].map((seed): [number] => [seed]), [298, '-5,9'], [30, '5,-3'], [202, '-1,2']];
/** A partida da semente, jogada pelo `bestMove`, e as opções com que o jogo monta cada peça dela. */
const play = (seed: number, moves: number) => {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) }, []), rand = mulberry32(seed ^ 0x5eed);
  for (let i = 0; i < moves && game.current; i++) {
    const move = game.bestMove(rand);
    if (!move) break;
    game.rot = move.rot;
    if (!game.place(move.q, move.r)) break;
    while (game.discardIfStuck());
  }
  const context = new TileContext({ theme, board: game.board, quality: 'high', lib, reliefSeed: seed, levelsEnabled: true, reliefMax: theme.relief?.levels ?? 0, pieceRelief: false, hillsOn: true,
    shoreBanks: true, reliefSoft: true, vivaOn: true, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(), flows: new Map(), widths: new Map(), nbWant: new Map(), shownLevel: 4, shownStage: 1,
    spanSig: () => '' } as unknown as ConstructorParameters<typeof TileContext>[0]);
  const optsOf = (p: (typeof game.board.list)[number]) => {
    const core = context.coreAt(p.def, p);
    return { detail: 1, tier: context.tierOf(p.q, p.r), synergies: synBase(p.synergies, p.rot), widths: flowBase(context.widthsNow(p), p.rot), houses: lib.houseMeta, villageCore: core, churchAt: context.churchAt?.(p.def, p, core), coreMark: lib.coreMark, kitBox: lib.kitBox, special: p.def.special, center: p.index === 0,
      eraMark: p.eraMark, site: p.site, wonder: p.wonder, spring: p.spring, plaza: p.index === 0 ? context.plazaSpec() : undefined, ...context.hillFor(p.def, p) } as BuildOpts;
  };
  return { game, optsOf };
};
// Banca e vendedor ficam no mesmo lugar em toda qualidade: a lavoura, que rareia com ela, empurrava o vendedor reachado desta peça.
{
  const { game, optsOf } = play(7010, 70), p = game.board.get(5, -7)!;
  const [full, ...less] = [1, 0.7, 0.4].map((detail) => buildTile(p.def.edges, p.def.seed, theme, { ...optsOf(p), detail })).map((t) => [...stallsOf(t), ...sellersOf(t)].map((d) => [d.key, d.x, d.z]));
  assert.ok(full.some(([key]) => key === 'folk:plain'), 'semente 7010 em (5, -7): o vendedor saiu');
  for (const l of less) assert.deepEqual(l, full, 'semente 7010 em (5, -7): banca ou vendedor muda com a qualidade');
}
for (const [seed, only] of games) {
  const { game, optsOf } = play(seed, only ? 70 : 56 + (seed % 2) * 14);
  // A vizinha como o jogo a monta, com tudo.
  const built = new Map<string, TileBuild>();
  const neighbour = (p: { q: number; r: number; rot: number }, edge: number) => {
    const w = (edge + p.rot) % 6, nb = game.board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
    if (!nb) return null;
    if (!built.has(nb.key)) built.set(nb.key, buildTile(nb.def.edges, nb.def.seed, theme, optsOf(nb)));
    const tile = built.get(nb.key)!;
    return { nb, tile, church: tile.decos.some((d) => d.key.startsWith('landmark')) };
  };
  const pieces = game.board.list.filter((p) => !only || `${p.q},${p.r}` === only);
  assert.ok(pieces.length, `semente ${seed}: a peça ${only} não saiu`);
  for (const p of pieces) {
    const opts = optsOf(p);
    assert.ok(!only || opts.villageCore, `semente ${seed}: (${only}) deixou de ser miolo`);
    yardWork.tried = 0;
    const b = buildTile(p.def.edges, p.def.seed, theme, opts), at = `semente ${seed} em (${p.q}, ${p.r})`;
    if (opts.villageCore) work.push(yardWork.tried);
    // A base sai com a matriz na mesma entrada (com igreja na vizinhança, o adro também pesa na escolha): compara-se só o recuo das casas.
    const yaw = b.decos.find((d) => d.core)?.ry;
    const same = opts.churchAt && yaw !== undefined ? { ...opts, churchAt: p.def.edges.map((_, i) => i !== entryOf(p.def.edges, yaw)) } : opts;
    const a = buildTile(p.def.edges, p.def.seed, before, same);
    const mark = b.decos.find((d) => d.core);
    // Nenhuma banca, de peça alguma, com feira ou sem ela, em nenhum degrau, pisa rua, adro, casa ou marco.
    for (const tier of new Set([opts.tier ?? 0, 0, 3])) {
      const t = tier === (opts.tier ?? 0) ? b : buildTile(p.def.edges, p.def.seed, theme, { ...opts, tier });
      const stalls = stallsOf(t), sellersHere = sellersOf(t);
      if (!stalls.length && !sellersHere.length) continue;
      const roads = roadsOf(t), water = waterOf(t);
      if (roads.length) roadStalls += stalls.length;
      // O disco de terra batida sob o Centro (o leque que parte do meio dele) é praça, não rua: banca ali está certa.
      const lanes = lanesOf(t).filter((l) => p.index !== 0 || !l.some(([x, z]) => !x && !z));
      // Quem vende pisa fora de casa, do marco, da rua, da estrada e da água.
      for (const d of sellersHere) {
        const feet = box(d.x, d.z, d.ry, -0.01, 0.01, -0.01, 0.01);
        sellers++;
        assert.ok(![...lanes, ...roads, ...water].some((l) => touches(feet, l)), `${at}: vendedor na rua ou na água (degrau ${tier})`);
        assert.ok(!t.decos.some((o) => (o.key.startsWith('wall:') && touches(feet, eaves(o))) || (o.key.startsWith('landmark') && touches(feet, footprint(o)))), `${at}: vendedor em casa ou no marco (degrau ${tier})`);
      }
      for (const d of stalls) {
        const stall = footprint(d);
        stalled++;
        assert.ok(!lanes.some((l) => touches(stall, l)), `${at}: banca na rua (degrau ${tier})`);
        assert.ok(!roads.some((l) => touches(stall, l)), `${at}: banca na estrada (degrau ${tier})`);
        assert.ok(!water.some((l) => touches(stall, l)), `${at}: banca na água (degrau ${tier})`);
        assert.ok(!t.decos.some((o) => (o.key.startsWith('wall:') && touches(stall, eaves(o))) || (o.key.startsWith('landmark') && touches(stall, footprint(o)))), `${at}: banca em casa ou no marco`);
        if (t.churchyard === undefined || !mark) continue;
        assert.ok(t.churchyard >= 0.11, `${at}: adro estreito demais`);
        const edge = entryOf(p.def.edges, mark.ry), [mx, mz] = edgeMid(edge), from = 0.15;
        // A faixa inteira, da frente do marco até a divisa.
        assert.ok(!touches(stall, box(0, 0, Math.atan2(mx, mz), -t.churchyard, t.churchyard, from, INR)), `${at}: banca no adro`);
      }
    }
    if (!opts.villageCore) {
      const [was, now] = [a, b].map(stallsOf);
      const left = was.filter((s) => !now.some((n) => n.x === s.x && n.z === s.z));
      // Sem banca que mude, a peça é a de antes. Com uma que muda ou sai, o chão e tudo o que não é enfeite são os de antes; entre os enfeites
      // pode mudar quem vendia nela e o que desvia do lugar novo.
      assert.deepEqual([b.pos, b.col], [a.pos, a.col], `${at}: o chão fora do miolo mudou`);
      const moved0 = left.length || now.some((n) => !was.some((s) => n.x === s.x && n.z === s.z));
      const kept = (d: (typeof was)[number]) => !moved0 || !/^(prop:|folk|yard:|rock|fire|flower|bush|tree:)/.test(d.key);
      assert.deepEqual(b.decos.filter(kept), a.decos.filter(kept), `${at}: peça fora do miolo mudou`);
      const others0 = (t: TileBuild) => t.decos.filter((d) => d.key !== 'prop:banca' && d.key !== 'folk:plain').map((d) => [d.key, d.x, d.z].join()).join(';');
      if (others0(a) !== others0(b)) market.shifted++;
      assert.equal(now.length, was.length, `${at}: banca perdida ou a mais`);
      assert.ok(sellersOf(b).length <= sellersOf(a).length, `${at}: vendedor a mais`);
      // O vendedor reachado sai quando só cabia dentro de alguma coisa (moinho, copa baixa, chafariz).
      market.unsold += sellersOf(a).length - sellersOf(b).length;
      market.were += was.length;
      market.moved += left.length;
      others++;
      continue;
    }
    cores++;
    // O que o jogo responde sobre a igreja de cada vizinha é o que ela monta de verdade.
    for (const [i, e] of p.def.edges.entries()) {
      const front = e === T.Village ? neighbour(p, i) : null;
      if (!front) continue;
      asked++;
      assert.equal(!!opts.churchAt?.[i], front.church, `${at}: igreja de (${front.nb.q}, ${front.nb.r}) na borda ${i}`);
    }
    if (b.churchyard !== undefined) measureStreet(b);
    // A matriz só olha para a igreja da vizinha se não houver entrada sem ela. Sem água nem trilho, toda borda de vila está desimpedida.
    if (mark) {
      const entry = entryOf(p.def.edges, mark.ry), front = neighbour(p, entry);
      if (seed === 19 && p.q === -2 && p.r === 2) {
        assert.ok(!front?.church, `${at}: a entrada da matriz (borda ${entry}) dá para a igreja de (${front?.nb.q}, ${front?.nb.r})`);
        const [mx, mz] = edgeMid(entry), street = b.streets[entry], [x1, z1] = street[street.length - 1];
        const ux = mx / INR, uz = mz / INR, door = x1 * ux + z1 * uz, yaw = Math.atan2(ux, uz);
        const way = box(0, 0, yaw, -0.1, 0.1, door, INR);
        // A fogueira do marco fica à porta dele; bicho, gente, capim e flor não tapam a chegada.
        const inWay = b.decos.filter((d) => !/^(landmark|grass|flower|ground:|fire|folk|animal|hen|dog|cat|bird)/.test(d.key) &&
          touches(way, d.key.startsWith('wall:') || d.key.startsWith('roof:') ? eaves(d.key.startsWith('wall:') ? d : { ...d, key: 'wall:' + d.key.slice(5) }) : footprint(d)));
        assert.deepEqual(inWay.map((d) => d.key), [], `${at}: algo entre a porta e a borda`);
        // A linha segue reta até o meio da vizinha.
        assert.ok(front, `${at}: sem vizinha na frente`);
        const turn = (front.nb.rot - p.rot) * Math.PI / 3, here = hexToWorld(p.q, p.r), there = hexToWorld(front.nb.q, front.nb.r);
        const world = yaw - p.rot * Math.PI / 3, local = world + front.nb.rot * Math.PI / 3;
        assert.ok(Math.abs(Math.hypot(there.x - here.x, there.z - here.z) - 2 * INR) < 1e-6 && Number.isFinite(turn));
        const beyond = box(0, 0, local + Math.PI, -0.1, 0.1, 0, INR);
        const rest = front.tile.decos.filter((d) => !/^(wall|roof):/.test(d.key) && !/^(grass|flower|ground:)/.test(d.key) && touches(beyond, footprint(d)));
        const homes = front.tile.decos.filter((d) => d.key.startsWith('wall:') && touches(beyond, eaves(d))).length;
        assert.ok(!front.tile.decos.some((d) => d.key.startsWith('landmark')), `${at}: igreja na continuação da chegada`);
        console.log(`semente 19: a matriz sai pela borda ${entry}; até o meio de (${front.nb.q}, ${front.nb.r}) há ${homes} casa(s) e ${rest.map((d) => d.key).join(', ') || 'mais nada'}`);
        opposite++;
      }
      if (!p.def.edges.some((e) => e === T.Water || e === T.Rail)) {
        const around = p.def.edges.flatMap((e, i) => (e === T.Village ? [{ i, church: !!neighbour(p, i)?.church }] : []));
        if (around.some((o) => o.church) && around.some((o) => !o.church)) {
          strict++;
          assert.ok(!front?.church, `${at}: a matriz olha para a igreja de (${front?.nb.q}, ${front?.nb.r}) com entrada livre sem ela`);
        }
      }
    }
    const [was, now] = [walls(a), walls(b)];
    assert.deepEqual(now.map((d) => [d.key, d.sx, d.sy, d.sz, d.color]), was.map((d) => [d.key, d.sx, d.sy, d.sz, d.color]), `${at}: casa perdida ou trocada`);
    assert.deepEqual(b.decos.filter((d) => d.key.startsWith('landmark')), a.decos.filter((d) => d.key.startsWith('landmark')), `${at}: a matriz mudou`);
    if (now.every((d, i) => d.x === was[i].x && d.z === was[i].z && d.ry === was[i].ry)) continue;
    yards++;
    const roofs = b.decos.filter((d) => d.key.startsWith('roof:'));
    const lot = (d: (typeof now)[number]) => {
      const [w, h] = lib.houseMeta[Number(d.key.slice(5))].eaves!;
      const [, gx, gz] = houseGrowth(d.x, d.z, 3); // com o crescimento inteiro da Paisagem viva
      return roofLot(d.x, d.z, d.ry, w * d.sx * gx, h * d.sz * gz);
    };
    for (const [i, d] of now.entries()) {
      assert.ok(roofs[i].x === d.x && roofs[i].z === d.z && roofs[i].ry === d.ry, `${at}: telhado longe da parede`);
      if (d.x === was[i].x && d.z === was[i].z && d.ry === was[i].ry) continue;
      moved++;
      assert.ok(now.every((o, k) => k === i || separateLots(lot(d), lot(o))), `${at}: casa recuada por cima de outra`);
      const under = b.decos.find((o) => /^(tree:|boulder|bridge|gate|well|woodpile|rock|site|station|fence|prop:)/.test(o.key) && !separateLots(lot(d), roofLot(o.x, o.z, 0, 0.005, 0.005)));
      assert.ok(!under, `${at}: ${under?.key} debaixo de casa recuada`);
    }
    // Quem recuou continua ligado a uma rua: o ramal sai da soleira, na frente da parede.
    for (const [i, d] of now.entries()) if (d.x !== was[i].x || d.z !== was[i].z) {
      const out = BODY[theme.houses[Number(d.key.slice(5))].body].d * d.sz * FOOT_HALF, x = d.x + Math.sin(d.ry) * out, z = d.z + Math.cos(d.ry) * out;
      for (let p = b.groundEnd; p < b.pos.length; p += 3) if (Math.abs(b.splat[(p / 3) * 4 + 3] - 0.99) < 1e-6 && Math.hypot(b.pos[p] - x, b.pos[p + 2] - z) < 1e-5) {
        joined++;
        break;
      }
      placed++;
    }
    const street = b.streets.filter(Boolean).reduce((m, s) => (s.length > m.length ? s : m)), [x0, z0] = street[0], [x1, z1] = street[street.length - 1];
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
    // Nenhuma rua, nem a das outras bordas, passa por dentro de uma casa que recuou.
    for (const [i, d] of now.entries()) if (d.x !== was[i].x || d.z !== was[i].z) {
      const { hw, hd, c, s } = lot(d);
      // Dentro da peça e fora da lavoura e da água; a porta (na frente, `+z` da casa) sem outra casa em cima.
      for (const a of [-1, 1]) for (const e of [-1, 1]) {
        const x = d.x + a * hw * c + e * hd * s, z = d.z - a * hw * s + e * hd * c;
        const reach = p.def.edges.map((_, n) => (x * edgeMid(n)[0] + z * edgeMid(n)[1]) / INR), far = Math.max(...reach);
        assert.ok(far < INR, `${at}: casa recuada fora da peça`);
        assert.ok(![T.Field, T.Water].includes(p.def.edges[reach.indexOf(far)]), `${at}: casa recuada na lavoura ou na água`);
      }
      assert.ok((s * uz - c * ux) * Math.sign(d.x * uz - d.z * ux) < 0.25, `${at}: casa recuada de costas para o largo`);
      const front = roofLot(d.x + (hd + 0.012) * s, d.z + (hd + 0.012) * c, d.ry, 0.02, 0.005);
      assert.ok(now.every((o, k) => k === i || separateLots(lot(o), front)), `${at}: porta de casa recuada tapada`);
      for (const [n, way] of b.streets.entries()) for (const [x, z] of way ?? []) {
        const u = Math.abs((x - d.x) * c - (z - d.z) * s), v = Math.abs((x - d.x) * s + (z - d.z) * c);
        assert.ok(u > hw - 0.03 || v > hd - 0.03, `${at}: a rua da borda ${n} atravessa casa recuada`);
      }
    }
    // A fumaça acompanha: no referencial da casa, a chaminé fica onde estava.
    const inHouse = (d: (typeof now)[number], x: number, z: number) => [(x - d.x) * Math.cos(d.ry) - (z - d.z) * Math.sin(d.ry), (x - d.x) * Math.sin(d.ry) + (z - d.z) * Math.cos(d.ry)];
    assert.equal(b.chimneys.length, a.chimneys.length);
    for (let k = 0; k < b.chimneys.length; k += CHIM) assert.ok(now.some((d, i) => {
      const [u, v] = inHouse(d, b.chimneys[k], b.chimneys[k + 2]), [u0, v0] = inHouse(was[i], a.chimneys[k], a.chimneys[k + 2]);
      return Math.hypot(u, v) < 0.2 && Math.hypot(u - u0, v - v0) < 1e-6;
    }), `${at}: fumaça fora da casa`);
    // A chegada: 0,1 para cada lado do eixo da borda de entrada, da divisa ao pé do marco, sem beiral, planta, enfeite nem luz.
    for (const s of street) assert.ok(Math.abs((s[0] - x0) * uz - (s[1] - z0) * ux) < 0.045, `${at}: a rua sai do eixo do adro`);
    const lane = roofLot((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(ux, uz), 0.1, len / 2 - 0.03);
    for (const d of now) assert.ok(separateLots(lot(d), lane), `${at}: beiral na chegada`);
    for (const d of b.decos) {
      if (/^(wall:|roof:|landmark|grass|flower|ground:|folk|animal|hen|dog|cat|bird)/.test(d.key)) continue;
      const along = (d.x - x0) * ux + (d.z - z0) * uz, side = Math.abs((d.x - x0) * uz - (d.z - z0) * ux);
      if (d.key === 'fire' && a.decos.some((o) => o.key === 'fire' && o.x === d.x && o.z === d.z)) continue; // a fogueira do marco já ficava à porta dele
      assert.ok(along < 0 || along > len - 0.02 || side > (d.key === 'prop:banca' ? 0.15 : 0.1), `${at}: ${d.key} na chegada ${along.toFixed(2)} ${side.toFixed(2)} de ${len.toFixed(2)}`);
    }
    // A feira chega com o degrau da vila, que troca só os enfeites: o chão tem de ser o mesmo com e sem ela.
    const [early, late] = [0, 3].map((tier) => buildTile(p.def.edges, p.def.seed, theme, { ...opts, tier }));
    assert.deepEqual([early.pos, early.col], [late.pos, late.col], `${at}: o chão mudou com o degrau da vila`);
    const stalls = b.decos.filter((d) => d.key === 'prop:banca').length, stalls0 = a.decos.filter((d) => d.key === 'prop:banca').length;
    assert.ok(stalls <= Math.max(2, stalls0), `${at}: bancas demais`);
    if (stalls === 2 && stalls0 < 2) fairs++;
    assert.deepEqual(buildTile(p.def.edges, p.def.seed, theme, opts).decos.map((d) => [d.key, d.x, d.z, d.ry]), b.decos.map((d) => [d.key, d.x, d.z, d.ry]), `${at}: remontar muda a peça`);
  }
}
// A banca reachada (a que a montagem de referência não tem) não nasce dentro de construção, pilha, cerca nem mirante: nenhum triângulo da
// malha deles na pegada dela. Nas peças citadas ela caía no moinho (921), no varal (923), no mirante (1012) e nas toras (1052).
const solids = /^(mill|logs|woodpile|barn|silo|shed|site:|special:|station|terminus|depot|mine|scaffold|farm:|fence|mureta|bush|well|apiary|bridge|gate:|prop:)/;
const meshOf = (d: TileBuild['decos'][number]) => {
  const geo = lib.geo(d.key), pos = geo.getAttribute('position'), index = geo.index, out: Poly[] = [];
  for (let i = 0; i < (index ? index.count : pos.count); i += 3) {
    const tri: Poly = [0, 1, 2].map((k) => {
      const v = index ? index.getX(i + k) : i + k, x = pos.getX(v) * d.sx, z = pos.getZ(v) * d.sz;
      return [d.x + x * Math.cos(d.ry) + z * Math.sin(d.ry), d.z - x * Math.sin(d.ry) + z * Math.cos(d.ry)];
    });
    // Face em pé não tem área vista de cima, mas as de cima e de baixo dão a planta dela.
    if (Math.abs((tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0])) > 1e-7) out.push(tri);
  }
  return out;
};
// A montagem de referência roda no meio da de fora, com o chão desta ainda no buffer compartilhado: ela precisa de um buffer só dela. Hoje o
// chão das duas sai igual e a troca não apareceria na peça pronta, então quem segura é a leitura do fonte.
assert.match(readFileSync(new URL('../src/render/tileBuilder.ts', import.meta.url), 'utf8'), /const g = reference \? new Buf\(true\) : SCRATCH\.reset\(\);/,
  'a montagem de referência voltou a usar o buffer compartilhado');
let recovered = 0;
for (const [seed, cited] of [[921, '-5,6'], [923, '5,-3'], [1012, '-4,-1'], [1052, '-6,5']] as const) {
  const { game, optsOf } = play(seed, 70);
  for (const p of game.board.list) {
    const opts = optsOf(p), here = `${p.q},${p.r}` === cited;
    if (opts.villageCore) continue;
    let seen = 0;
    for (const tier of new Set([opts.tier ?? 0, 0, 3])) {
      const t = buildTile(p.def.edges, p.def.seed, theme, { ...opts, tier });
      if (!stallsOf(t).length) continue;
      const plain = buildTile(p.def.edges, p.def.seed, theme, { ...opts, tier }, true);
      for (const s of stallsOf(t)) {
        if (stallsOf(plain).some((o) => o.x === s.x && o.z === s.z)) continue;
        seen++;
        recovered++;
        const stall = footprint(s);
        const inside = t.decos.filter((d) => d !== s && solids.test(d.key) && meshOf(d).some((tri) => touches(stall, tri))).map((d) => d.key);
        assert.deepEqual(inside, [], `semente ${seed} em (${p.q}, ${p.r}): banca reachada dentro de ${inside.join(', ')} (degrau ${tier})`);
      }
    }
    assert.ok(!here || seen, `semente ${seed}: a banca de (${cited}) deixou de ser reachada`);
  }
}
assert.ok(recovered >= 12, 'poucas bancas reachadas para julgar');
assert.ok(sellers >= 20, 'poucos vendedores para julgar');
assert.ok(strict >= 5 && stalled >= 8 && roadStalls >= 1 && asked >= 20, 'poucos casos para julgar igreja e bancas');
console.log({ cores, yards, fairs, asked, stalled, sellers, roadStalls, strict, moved, others, placed, joined }, 'bancas fora do miolo', market, 'rua no miolo com adro', gap);
assert.ok(gap.samples > 1000, 'poucas amostras de rua');
assert.deepEqual([gap.under, gap.loose], [0, 0], `rua rasgada: o chão passa acima em ${gap.under} amostras e ela fica solta em ${gap.loose}`);
assert.equal(opposite, 1, 'o caso da semente 19 não foi conferido');
assert.ok(joined >= placed * 0.9, `${joined} de ${placed} casas recuadas ligadas à rua`);
assert.ok(yards >= cores * 0.3, 'o adro é o padrão onde cabe');
assert.ok(market.shifted <= market.moved / 2, 'enfeite demais desviando das bancas');
assert.ok(market.unsold <= 4, `vendedor demais perdido: ${market.unsold}`);
assert.ok(fairs >= 1 && fairs < yards, 'feira ocasional');
const checked = { soma: work.reduce((a, b) => a + b, 0), pior: Math.max(...work) };
console.log('lugares de casa conferidos por miolo', checked);
assert.ok(checked.soma <= 190000 && checked.pior <= 34000, 'a busca do adro voltou a conferir lugares que não mudam o resultado');
console.log('Adro da matriz: casas, marco, chegada livre, rua inteira, feira, bancas e peças de fora OK');
