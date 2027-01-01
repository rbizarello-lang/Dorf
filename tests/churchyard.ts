// O adro da matriz (`Theme.churchyard`, Brasil Dourado) em partidas de verdade: nenhuma casa se perde nem muda de arquitetura, o marco não sai do
// lugar, a chegada fica livre de beirais, plantas, bancas e luz, a feira é ocasional e vem inteira, e toda peça fora do miolo sai idêntica.
import assert from 'node:assert/strict';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { edgeMid, INR } from '../src/core/hex';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { houseGrowth } from '../src/render/livingBuild';
import { CHIM } from '../src/render/chimneys';
import { BODY, Lib } from '../src/render/lib';
import { TileContext } from '../src/render/tileContext';
import { buildTile, FOOT_HALF, type BuildOpts, type TileBuild } from '../src/render/tileBuilder';
import { roofLot, separateLots } from '../src/render/villageAccess';
import { brasil as theme } from '../src/themes/brasil';

const lib = new Lib();
lib.applyTheme(theme);
const before = { ...theme, churchyard: undefined };
const walls = (t: TileBuild) => t.decos.filter((d) => d.key.startsWith('wall:'));
let cores = 0, yards = 0, fairs = 0, moved = 0, others = 0, placed = 0, joined = 0;
for (const seed of [1, 4, 5, 6, 11, 19, 22, 26, 39]) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) }, []), rand = mulberry32(seed ^ 0x5eed);
  for (let i = 0; i < 56 + (seed % 2) * 14 && game.current; i++) {
    const move = game.bestMove(rand);
    if (!move) break;
    game.rot = move.rot;
    if (!game.place(move.q, move.r)) break;
    while (game.discardIfStuck());
  }
  const context = new TileContext({ theme, board: game.board, quality: 'high', lib, reliefSeed: seed, levelsEnabled: true, reliefMax: theme.relief?.levels ?? 0, pieceRelief: false, hillsOn: true,
    shoreBanks: true, reliefSoft: true, vivaOn: true, tierForce: null, bays: new Map(), baked: new Map(), surfaces: new Map(), flows: new Map(), widths: new Map(), nbWant: new Map(), shownLevel: 4, shownStage: 1,
    spanSig: () => '' } as unknown as ConstructorParameters<typeof TileContext>[0]);
  for (const p of game.board.list) {
    const opts = { detail: 1, tier: context.tierOf(p.q, p.r), houses: lib.houseMeta, villageCore: context.coreAt(p.def, p), coreMark: lib.coreMark, special: p.def.special, center: p.index === 0,
      eraMark: p.eraMark, site: p.site, wonder: p.wonder, ...context.hillFor(p.def, p) } as BuildOpts;
    if (!opts.villageCore && p.index % 4) continue;
    const a = buildTile(p.def.edges, p.def.seed, before, opts), b = buildTile(p.def.edges, p.def.seed, theme, opts), at = `semente ${seed} em (${p.q}, ${p.r})`;
    if (!opts.villageCore) {
      assert.deepEqual([b.decos, b.pos, b.col], [a.decos, a.pos, a.col], `${at}: peça fora do miolo mudou`);
      others++;
      continue;
    }
    cores++;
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
console.log({ cores, yards, fairs, moved, others, placed, joined });
assert.ok(joined >= placed * 0.9, `${joined} de ${placed} casas recuadas ligadas à rua`);
assert.ok(yards >= cores * 0.3, 'o adro é o padrão onde cabe');
assert.ok(fairs >= 1 && fairs < yards, 'feira ocasional');
console.log('Adro da matriz: casas, marco, chegada livre, feira e peças de fora OK');
