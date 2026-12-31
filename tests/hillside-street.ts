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
let villages = 0, cores = 0, moved = 0, curved = 0, stone = 0, others = 0, lavender = 0;
for (const seed of [1, 5, 10, 13, 15, 27, 38, 44, 48]) {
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
    assert.deepEqual(now.map((d) => [d.key, d.sx, d.sy, d.sz, d.ry]), was.map((d) => [d.key, d.sx, d.sy, d.sz, d.ry]), `${at}: casa perdida ou trocada`);
    const roofs = b.decos.filter((d) => d.key.startsWith('roof:'));
    const lot = (d: (typeof now)[number]) => {
      const [w, h] = lib.houseMeta[Number(d.key.slice(5))].eaves!;
      return roofLot(d.x, d.z, d.ry, w * d.sx, h * d.sz);
    };
    const shifts = now.map((d, i) => [d.x - was[i].x, d.z - was[i].z] as const);
    for (const [i, d] of now.entries()) {
      assert.ok(roofs[i].x === d.x && roofs[i].z === d.z, `${at}: telhado longe da parede`);
      if (!shifts[i][0] && !shifts[i][1]) continue;
      moved++;
      assert.ok(now.every((o, k) => k === i || separateLots(lot(d), lot(o)) || (shifts[k][0] === shifts[i][0] && shifts[k][1] === shifts[i][1])), `${at}: casa recuada por cima de outra`);
    }
    // A fumaça acompanha a casa: cada chaminé anda exatamente o que alguma casa andou.
    assert.equal(b.chimneys.length, a.chimneys.length);
    for (let k = 0; k < b.chimneys.length; k += CHIM) {
      const dx = b.chimneys[k] - a.chimneys[k], dz = b.chimneys[k + 2] - a.chimneys[k + 2];
      assert.ok(shifts.some(([x, z]) => Math.hypot(x - dx, z - dz) < 1e-6), `${at}: fumaça fora da casa`);
    }
    const streets = (b.streets ?? []).filter(Boolean), streets0 = (a.streets ?? []).filter(Boolean);
    assert.equal(streets.length, streets0.length);
    if (JSON.stringify(streets) !== JSON.stringify(streets0)) curved++;
    for (const [i, s] of streets.entries()) {
      assert.ok(Math.hypot(s[0][0] - streets0[i][0][0], s[0][1] - streets0[i][0][1]) < 1e-9, `${at}: a rua saiu do meio da borda`);
    }
    const kerb = b.decos.filter((d) => d.key === 'mureta' && !a.decos.some((o) => o.key === d.key && o.x === d.x && o.z === d.z));
    if (kerb.length) stone++;
    for (const w of kerb) assert.ok(streets.every((s) => s.every(([x, z]) => Math.hypot(x - w.x, z - w.z) > 0.05)), `${at}: muro na rua`);
    assert.deepEqual(buildTile(p.def.edges, p.def.seed, theme, opts).decos, b.decos, `${at}: remontar muda a peça`);
  }
}
console.log({ villages, cores, moved, curved, stone, others, lavender });
assert.ok(cores >= 7 && curved >= cores * 0.6 && moved >= 3, 'a rua curva na maior parte dos miolos de aldeia inteira');
assert.ok(stone >= 1 && stone < cores, 'contenção ocasional');
assert.ok(lavender > 40, 'lavouras comparadas');
console.log('Rua de meia encosta: casas, fumaça, rua livre, contenção e lavanda OK');
