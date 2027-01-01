// A rua de meia encosta (`Theme.hillsideStreet`, Provença) em partidas de verdade: a aldeia guarda as casas dela, a rua fica livre, o muro de
// arrimo é ocasional e fica fora da rua, e toda peça que não é aldeia inteira (a lavanda, em especial) sai idêntica.
import assert from 'node:assert/strict';
import { DEFAULT_RULES } from '../src/core/board';
import { Game } from '../src/core/game';
import { modeById, modeRules } from '../src/core/modes';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { CHIM } from '../src/render/chimneys';
import { Lib } from '../src/render/lib';
import { TileContext } from '../src/render/tileContext';
import { buildTile, type BuildOpts, type TileBuild } from '../src/render/tileBuilder';
import { roofLot, separateLots } from '../src/render/villageAccess';
import { provenca as theme } from '../src/themes/provenca';

const lib = new Lib();
lib.applyTheme(theme);
const before = { ...theme, hillsideStreet: undefined };
const walls = (t: TileBuild) => t.decos.filter((d) => d.key.startsWith('wall:'));
let villages = 0, cores = 0, moved = 0, curved = 0, stone = 0, others = 0, lavender = 0, facing = 0, crossed = 0, rows = 0;
for (const seed of [1, 5, 10, 13, 15, 27, 38, 44, 48, 123]) {
  const game = new Game(seed, { ...DEFAULT_RULES, ...theme.rules, ...modeRules(modeById('classico'), seed) }, []), rand = mulberry32(seed ^ 0x5eed);
  for (let i = 0; i < 70 && game.current; i++) {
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
    const whole = p.def.edges.every((e) => e === T.Village);
    // Fora da aldeia inteira basta uma parte das peças: todas as de lavoura e uma em cada três das outras.
    if (!whole && !p.def.edges.includes(T.Field) && p.index % 3) continue;
    const a = buildTile(p.def.edges, p.def.seed, before, opts), b = buildTile(p.def.edges, p.def.seed, theme, opts), at = `semente ${seed} em (${p.q}, ${p.r})`;
    if (!whole) {
      assert.deepEqual([b.decos, b.pos, b.col], [a.decos, a.pos, a.col], `${at}: peça que não é aldeia inteira mudou`);
      others++;
      if (p.def.edges.includes(T.Field)) lavender++;
      continue;
    }
    villages++;
    if (opts.villageCore) cores++;
    const [was, now] = [walls(a), walls(b)];
    assert.deepEqual(now.map((d) => [d.key, d.sx, d.sy, d.sz]), was.map((d) => [d.key, d.sx, d.sy, d.sz]), `${at}: casa perdida ou trocada`);
    const roofs = b.decos.filter((d) => d.key.startsWith('roof:'));
    const lot = (d: (typeof now)[number]) => {
      const [w, h] = lib.houseMeta[Number(d.key.slice(5))].eaves!;
      return roofLot(d.x, d.z, d.ry, w * d.sx, h * d.sz);
    };
    const shifts = now.map((d, i) => [d.x - was[i].x, d.z - was[i].z] as const);
    let row = false;
    for (const [i, d] of now.entries()) {
      assert.ok(roofs[i].x === d.x && roofs[i].z === d.z && roofs[i].ry === d.ry, `${at}: telhado longe da parede`);
      if (!shifts[i][0] && !shifts[i][1]) continue;
      moved++;
      // Parede com parede (a fileira): quem se encostava anda junto.
      for (const [k, o] of was.entries()) if (k !== i && !separateLots(lot(was[i]), lot(o))) {
        row = true;
        assert.ok(Math.hypot(shifts[k][0] - shifts[i][0], shifts[k][1] - shifts[i][1]) < 1e-9, `${at}: fileira partida`);
      }
      const { hw, hd, c, s } = lot(d);
      const plant = b.decos.find((o) => /^(flower|bush|grass)/.test(o.key) && Math.abs((o.x - d.x) * c - (o.z - d.z) * s) < hw * 0.8 && Math.abs((o.x - d.x) * s + (o.z - d.z) * c) < hd * 0.8);
      assert.ok(!plant, `${at}: ${plant?.key} debaixo de casa recuada`);
      assert.ok(now.every((o, k) => k === i || separateLots(lot(d), lot(o)) || Math.hypot(shifts[k][0] - shifts[i][0], shifts[k][1] - shifts[i][1]) < 1e-9), `${at}: casa recuada por cima de outra`);
    }
    if (row) rows++;
    // A fumaça acompanha a casa: no referencial dela, cada chaminé fica onde estava.
    const inHouse = (d: (typeof now)[number], x: number, z: number) => [(x - d.x) * Math.cos(d.ry) - (z - d.z) * Math.sin(d.ry), (x - d.x) * Math.sin(d.ry) + (z - d.z) * Math.cos(d.ry)];
    assert.equal(b.chimneys.length, a.chimneys.length);
    for (let k = 0; k < b.chimneys.length; k += CHIM) {
      assert.ok(now.some((d, i) => {
        const [u, v] = inHouse(d, b.chimneys[k], b.chimneys[k + 2]), [u0, v0] = inHouse(was[i], a.chimneys[k], a.chimneys[k + 2]);
        return Math.hypot(u, v) < 0.2 && Math.hypot(u - u0, v - v0) < 1e-6;
      }), `${at}: fumaça fora da casa`);
    }
    const streets = (b.streets ?? []).filter(Boolean), streets0 = (a.streets ?? []).filter(Boolean);
    assert.equal(streets.length, streets0.length);
    if (JSON.stringify(streets) !== JSON.stringify(streets0)) curved++;
    for (const [i, s] of streets.entries()) {
      assert.ok(Math.hypot(s[0][0] - streets0[i][0][0], s[0][1] - streets0[i][0][1]) < 1e-9, `${at}: a rua saiu do meio da borda`);
    }
    // Nenhuma rua passa por dentro de uma casa que recuou, e quem olhava para uma rua continua de frente para ela.
    const ahead = (d: (typeof now)[number], street: [number, number][]) => {
      const [x, z] = street.reduce((m, o) => (Math.hypot(o[0] - d.x, o[1] - d.z) < Math.hypot(m[0] - d.x, m[1] - d.z) ? o : m)), far = Math.hypot(x - d.x, z - d.z);
      return { far, front: ((x - d.x) * Math.sin(d.ry) + (z - d.z) * Math.cos(d.ry)) / far };
    };
    for (const [i, d] of now.entries()) if (shifts[i][0] || shifts[i][1]) {
      const e = lib.houseMeta[Number(d.key.slice(5))].eaves!;
      for (const [x, z] of streets.flat()) {
        const [u, v] = inHouse(d, x, z);
        assert.ok(Math.abs(u) > e[0] * d.sx * 0.85 || Math.abs(v) > e[1] * d.sz * 0.85, `${at}: rua por dentro de uma casa que recuou`);
      }
      const own = streets0.map((s, k) => ({ k, ...ahead(was[i], s) })).filter((o) => o.front > 0.5).sort((m, o) => m.far - o.far)[0];
      if (!own) continue;
      facing++;
      if (Math.abs(Math.cos(d.ry) - Math.cos(was[i].ry)) + Math.abs(Math.sin(d.ry) - Math.sin(was[i].ry)) > 0.1) crossed++;
      assert.ok(ahead(d, streets[own.k]).front > 0, `${at}: casa recuada de costas para a rua dela`);
    }
    const kerb = b.decos.filter((d) => d.key === 'mureta' && !a.decos.some((o) => o.key === d.key && o.x === d.x && o.z === d.z));
    if (kerb.length) stone++;
    for (const w of kerb) assert.ok(streets.every((s) => s.every(([x, z]) => Math.hypot(x - w.x, z - w.z) > 0.05)), `${at}: muro na rua`);
    assert.deepEqual(buildTile(p.def.edges, p.def.seed, theme, opts).decos, b.decos, `${at}: remontar muda a peça`);
  }
}
console.log({ villages, cores, moved, rows, facing, crossed, curved, stone, others, lavender });
assert.ok(cores >= 7 && curved >= cores * 0.6 && moved >= 3, 'a rua curva na maior parte dos miolos de aldeia inteira');
assert.ok(rows >= 1, 'uma fileira que recuou');
assert.ok(stone >= 1 && stone < cores, 'contenção ocasional');
assert.ok(lavender > 40, 'lavouras comparadas');
console.log('Rua de meia encosta: casas, fumaça, rua livre, contenção e lavanda OK');
