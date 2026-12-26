// A lavoura que se iguala (`core/cropKin.ts`, pedido do Roger de 26/12/2026): a peça toma a cultura do campo a que se une, a assentada
// nunca muda, e trocar a cultura não mexe no resto da peça. A regra é conferida por um oráculo escrito à parte, em partidas de verdade.
import assert from 'node:assert/strict';
import { Board, DEFAULT_RULES } from '../src/core/board';
import { growCrops, joinedCrop, type CropSeeds } from '../src/core/cropKin';
import { Game } from '../src/core/game';
import { DIRS } from '../src/core/hex';
import { mulberry32 } from '../src/core/rng';
import { T } from '../src/core/tiles';
import { buildTile, tileCrop } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

const seedsOf = (b: Board, n = b.list.length) => growCrops(b.list.slice(0, n), new Map(), 0, (k) => b.tiles.get(k));

/** Oráculo: olha as vizinhas anteriores uma a uma, sem a contagem do código. */
function oracle(b: Board): CropSeeds {
  const out: CropSeeds = new Map();
  for (const p of b.list) {
    if (!p.edges.includes(T.Field)) continue;
    const touching = DIRS.map(([dq, dr], i) => ({ i, nb: b.get(p.q + dq, p.r + dr) }))
      .filter(({ i, nb }) => nb && nb.index < p.index && p.edges[i] === T.Field && nb.edges[(i + 3) % 6] === T.Field)
      .map(({ nb }) => ({ seed: out.get(nb!.key)!, index: nb!.index }));
    const size = (s: number) => touching.filter((t) => t.seed === s).length;
    touching.sort((a, c) => size(c.seed) - size(a.seed) || a.index - c.index);
    out.set(p.key, touching[0]?.seed ?? p.def.seed);
  }
  return out;
}

let joined = 0, borders = 0, same = 0;
for (let seed = 1; seed <= 6; seed++) {
  const g = new Game(seed, { ...DEFAULT_RULES, startTiles: 90 }), rnd = mulberry32(seed);
  while (!g.over && g.board.list.length < 90) {
    const m = g.bestMove(rnd);
    if (!m) break;
    g.rot = m.rot;
    g.place(m.q, m.r);
    while (g.offers.length) g.choose(0);
  }
  const b = g.board, all = seedsOf(b);
  assert.deepEqual([...all], [...oracle(b)], `semente ${seed}: a regra difere do oráculo`);
  // A peça assentada não muda com as que vêm depois: desfazer e carregar o save dão a mesma paisagem.
  for (const n of [5, 20, 50]) for (const [k, v] of seedsOf(b, n)) assert.equal(v, all.get(k), 'uma jogada mudou a cultura de quem já estava lá');
  // O fantasma mostra o que a peça vai ser.
  const last = [...b.list].reverse().find((p) => p.edges.includes(T.Field))!;
  assert.equal(joinedCrop(last.q, last.r, last.edges, last.def.seed, seedsOf(b, last.index), (k) => b.tiles.get(k)), all.get(last.key));
  for (const p of b.list) {
    if (!all.has(p.key)) continue;
    if (all.get(p.key) !== p.def.seed) joined++;
    DIRS.forEach(([dq, dr], i) => {
      const nb = b.get(p.q + dq, p.r + dr);
      if (p.edges[i] !== T.Field || nb?.edges[(i + 3) % 6] !== T.Field) return;
      borders++;
      if (all.get(nb.key) === all.get(p.key)) same++;
    });
  }
}
assert(joined > 40 && same / borders > 0.75, `poucas lavouras iguais: ${joined} peças, ${same} de ${borders} divisas`);

// Trocar a cultura planta a outra e deixa casas, árvores e flores no lugar (o que é da própria lavoura pode mudar).
let checked = 0;
for (const theme of THEMES) {
  if (theme.crops.length < 2) continue;
  for (let seed = 1; seed < 40; seed++) {
    const r = mulberry32(seed * 31), edges = [0, 1, 2, 3, 4, 5].map((i) => (i === 0 || r() < 0.35 ? T.Field : [T.Grass, T.Forest, T.Village][Math.floor(r() * 3)]));
    const own = tileCrop(theme, seed);
    let other = 5000;
    while (tileCrop(theme, other) === own) other++;
    const build = (cropSeed?: number) => buildTile(edges, seed, theme, { detail: 1, houses: [], cropSeed }).decos;
    const a = build(), b = build(other), plants = (d: typeof a) => new Set(d.filter((x) => /^(crop|row):/.test(x.key)).map((x) => x.key.replace(/^\w+:|-shoot$/g, '')));
    assert.deepEqual(build(seed), a, 'a semente da própria peça não muda nada');
    for (const k of plants(b)) assert.equal(k, tileCrop(theme, other).style, `${theme.id}: a peça não tomou a cultura`);
    // Do que não é da lavoura nada sai do lugar. No Oriente e no Inverno o arrozal e o lago reservam chão (garça, pesqueiro): ali um pé de capim cabe ou não.
    const rest = (d: typeof a) => d.filter((x) => !/^(crop|row|scarecrow|folk:hoe|hazakake)/.test(x.key)).map((x) => [x.key, x.x, x.z, x.ry]);
    if (!theme.paddyFields && !theme.iceFields) assert.deepEqual(rest(b), rest(a), `${theme.id}, semente ${seed}: a cultura mexeu no resto da peça`);
    checked++;
  }
}
assert(checked > 200);
console.log(`lavoura que se iguala: ${joined} peças tomaram a cultura do campo, ${Math.round((100 * same) / borders)}% das divisas entre lavouras iguais`);
