import assert from 'node:assert/strict';
import { DIRS, hexToWorld } from '../src/core/hex';
import { T } from '../src/core/tiles';
import { Lib } from '../src/render/lib';
import { buildTile, type TileBuild } from '../src/render/tileBuilder';
import { groundOf, WalkGrid } from '../src/render/walkGrid';
import { capadocia } from '../src/themes/capadocia';

const lib = new Lib();
lib.applyTheme(capadocia);
const opts = { detail: 1, tier: 3, houses: lib.houseMeta };
const edges = [T.Village, T.Village, T.Grass, T.Grass, T.Grass, T.Village];
const build = (seed: number) => buildTile(edges, seed, capadocia, opts);
const homes = (tile: TileBuild) => tile.decos.filter(d => d.key.startsWith('wall:'));
const gate = (tile: TileBuild) => tile.decos.find(d => d.key.startsWith('tuffArch:'));

// Duas ruas da vila montadas de fato, com a parede e o telhado das casas escavadas.
const pairs: TileBuild[] = [];
for (const seed of [1826281470, 1729826821, ...Array.from({ length: 128 }, (_, k) => k + 1)]) {
  const tile = build(seed);
  if (!gate(tile)) continue;
  const original = buildTile(edges, seed, { ...capadocia, tuffCourts: undefined }, opts);
  assert.deepEqual(homes(tile).map(d => [d.key, d.sx, d.sy, d.sz]), homes(original).map(d => [d.key, d.sx, d.sy, d.sz]));
  for (const d of homes(tile)) {
    const roof = tile.decos.find(o => o.key === 'roof:' + d.key.slice(5) && o.x === d.x && o.z === d.z);
    assert.ok(roof && roof.ry === d.ry && roof.y === d.y);
    assert.ok(d.x * Math.sin(d.ry) + d.z * Math.cos(d.ry) < 0, 'fachada voltada ao pátio');
  }
  assert.deepEqual(build(seed).pos, tile.pos, 'a remontagem preserva as lajes e as ombreiras');
  assert.equal(gate(buildTile([T.Village, T.Village, T.Field, T.Grass, T.Grass, T.Village], seed, capadocia, opts)), undefined);
  pairs.push(tile);
  if (pairs.length === 2) break;
}
assert.equal(pairs.length, 2, 'dois pátios com maciço');

// O maciço tem de aparecer: quando escolhia o lugar depois das casas, saía em 2 de 600 peças de vila; antes delas, em 40. E ele não invade casa nenhuma: a pegada
// (a caixa do kit, x de -0,358 a 0,265 e z de -0,08 a 0,18) fica fora de todo beiral, e uma moradia encosta atrás, de lado para a passagem.
{
  let gates = 0, rock = 0, openRock = 0;
  const V = T.Village, G = T.Grass;
  for (const shape of [[V, V, G, G, G, G], edges, [V, G, G, V, G, G]]) for (let seed = 1; seed <= 60; seed++) {
    const tile = buildTile(shape, seed, capadocia, opts), a = gate(tile);
    if (!a) continue;
    gates++;
    const c = Math.cos(a.ry), s = Math.sin(a.ry);
    let joined = false;
    // A rocha entre o maciço e a moradia é só chão desenhado: a grade de quem anda tem de saber dela.
    const grid = new WalkGrid(groundOf(tile, { edges: shape, seed }, 0, (k, side, sy) => lib.foot(k, side, sy), false, () => null));
    for (const d of homes(tile)) {
      const [w, h] = lib.houseMeta[Number(d.key.slice(5))].eaves!, cd = Math.cos(d.ry), sd = Math.sin(d.ry);
      for (let u = -0.358; u <= 0.2651; u += 0.0623) for (let v = -0.08; v <= 0.1801; v += 0.052) {
        const dx = a.x + c * u + s * v - d.x, dz = a.z - s * u + c * v - d.z;
        assert.ok(Math.abs(dx * cd - dz * sd) > w * d.sx || Math.abs(dx * sd + dz * cd) > h * d.sz, `semente ${seed}: casa dentro do maciço`);
      }
      const dx = d.x - a.x, dz = d.z - a.z, across = Math.abs(dx * c - dz * s), behind = dx * s + dz * c;
      if (!d.shed && across > 0.18 && across < 0.34 && behind < -0.18 && behind > -0.385) {
        joined = true;
        const x0 = dx * c - dz * s < 0 ? -0.211 : 0.158, x1 = dx * c - dz * s;
        if (a.rock?.includes(Math.sign(x1))) for (const t of [0.2, 0.35, 0.5, 0.65]) {
          const u = x0 + (x1 - x0) * t, v = behind * t;
          rock++;
          if (grid.open(a.x + c * u + s * v, a.z - s * u + c * v)) openRock++;
        }
      }
    }
    assert.ok(joined, `semente ${seed}: maciço solto, sem moradia atrás`);
  }
  assert.ok(rock > 40);
  assert.equal(openRock, 0, 'ninguém anda por dentro da rocha do maciço');
  assert.ok(gates >= 9 && gates <= 45, `maciços em ${gates} de 180 peças de vila`);
}

// O lado 0 da primeira peça encontra o lado 1 da segunda, com giros que tornam os lados opostos.
for (let k = 0; k < 6; k++) {
  const neighbor = hexToWorld(...DIRS[k]);
  const rotate = ([x, z]: number[], a: number) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
  const [x, z] = rotate(pairs[0].streets[0][0], k * Math.PI / 3);
  const [u, v] = rotate(pairs[1].streets[1][0], (k + 2) * Math.PI / 3);
  assert.ok(Math.hypot(x - neighbor.x - u, z - neighbor.z - v) < 1e-9);
}
console.log('Pátios de tufo, lotes preservados e emendas nos seis giros OK');
