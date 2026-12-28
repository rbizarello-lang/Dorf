import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { T } from '../src/core/tiles';
import { mulberry32 } from '../src/core/rng';
import { Lib } from '../src/render/lib';
import { developBuild } from '../src/render/livingBuild';
import { buildTile } from '../src/render/tileBuilder';
import { THEMES } from '../src/themes/themes';

// O tamanho das construções diante de uma pessoa (pedido do Roger, 28/12/2026: "casinha na plantação ainda bastante pequena"). Uma em
// cada cinco casas era o anexo do quintal, uma casa inteira em escala 0,75 a 0,9, com porta de meia pessoa. O teste mede no mundo, pela
// geometria do kit e pela escala da instância, sem ler as constantes do jogo.

/** Altura de uma pessoa do mapa e o vão que a porta pede. */
const PERSON = 0.07;
const lib = new Lib(), ray = new THREE.Raycaster(), skin = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

/** Onde há parede de pé na frente (+z) do kit, nesta altura: o corpo do anexo passa da cabeça de quem entra. */
const front = (geo: THREE.BufferGeometry, y: number) => {
  let hits = 0;
  for (let x = -0.03; x <= 0.031; x += 0.01) {
    ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1));
    const hit = ray.intersectObject(new THREE.Mesh(geo, skin))[0];
    if (hit && Math.abs(hit.face!.normal.y) < 0.2) hits++;
  }
  return hits;
};

for (const theme of THEMES) {
  lib.applyTheme(theme);
  lib.setEra(2);
  const shed = lib.geo('shed')!;
  shed.computeBoundingBox();
  const { min, max } = shed.boundingBox!;
  assert(Math.abs(min.y) < 0.008 && max.y > PERSON * 1.2 && max.y < PERSON * 2.4, `${theme.id}: o anexo tem ${max.y.toFixed(3)} de altura`);
  // De longe a mesma silhueta, com menos da metade das faces.
  for (const key of ['shed', 'barn']) {
    const full = lib.geo(key)!, far = lib.farGeo(key);
    if (!far) continue;
    full.computeBoundingBox(), far.computeBoundingBox();
    const faces = (g: THREE.BufferGeometry) => (g.index?.count ?? g.attributes.position.count) / 3;
    assert(faces(far) < faces(full) * 0.6, `${theme.id}: a forma leve de ${key} tem ${faces(far)} faces de ${faces(full)}`);
    assert(Math.abs(far.boundingBox!.max.y - full.boundingBox!.max.y) < 0.012 && Math.abs(far.boundingBox!.max.x - full.boundingBox!.max.x) < 0.02, `${theme.id}: ${key} muda de tamanho de longe`);
    assert.deepEqual(Object.keys(far.attributes).sort(), Object.keys(full.attributes).sort(), `${theme.id}: ${key} de longe pede outro programa`);
  }
  // O celeiro da lavoura, como a Paisagem viva o põe: do porte de uma casa, com mais de três pessoas de altura e de comprimento em três de
  // cada quatro peças; nas outras só cabe o de reserva (antes, três temas não chegavam a duas pessoas).
  const barn = lib.geo('barn')!, size = { high: 0, all: 0 };
  barn.computeBoundingBox();
  const { min: b0, max: b1 } = barn.boundingBox!;
  for (let seed = 1; seed <= 120; seed++) {
    const r = mulberry32(seed * 77 + 1), edges = Array.from({ length: 6 }, () => [T.Field, T.Field, T.Grass, T.Village, T.Water, T.Road][Math.floor(r() * 6)]);
    const tile = buildTile(edges, seed * 7919, theme, { detail: 1, houses: lib.houseMeta });
    developBuild(tile, edges, [2, 2, 2, 2, 2, 2], theme.barn.style);
    for (const d of tile.decos) if (d.key === 'barn') size.all++, (size.high += +(b1.y * d.sy > PERSON * 3 && Math.max(b1.x - b0.x, b1.z - b0.z) * d.sx > PERSON * 3));
  }
  assert(size.all > 10 && size.high >= size.all * 0.75, `${theme.id}: ${size.high} de ${size.all} celeiros do porte de uma casa`);
  assert(!theme.farmstead || lib.geo('farm:silo'), `${theme.id}: sítio de lavoura sem o paiol (\`Theme.store\`)`);
  assert(max.x - min.x < 0.17 && max.z - min.z < 0.17, `${theme.id}: o anexo passa do lote dele`);
  let houses = 0, sheds = 0, low = Infinity, back = 0;
  for (let seed = 1; seed <= 160; seed++) {
    const r = mulberry32(seed * 977 + 13), n = 1 + Math.floor(r() * 5), rest = [T.Grass, T.Forest, T.Field, T.Water][Math.floor(r() * 4)];
    const edges = Array.from({ length: 6 }, (_, i) => (i < n ? T.Village : rest));
    const { decos } = buildTile(edges, seed * 7919, theme, { detail: 1, houses: lib.houseMeta });
    const walls = decos.filter((d) => d.key.startsWith('wall:')), near = decos.filter((d) => d.key === 'shed');
    assert.equal(walls.length, decos.filter((d) => d.key.startsWith('roof:')).length, `${theme.id}, semente ${seed}: parede sem telhado, ou telhado do anexo que sobrou`);
    for (const d of walls) low = Math.min(low, d.sy);
    for (const d of near) {
      assert(front(shed, PERSON / d.sy) >= 6, `${theme.id}: a frente do anexo não chega à altura de uma pessoa`);
      assert(d.sx > 0.9 && d.sx < 1.15 && d.sz === d.sx, `${theme.id}, semente ${seed}: anexo em escala ${d.sx.toFixed(2)}`);
      // A porta abre para o lado de fora da casa mais próxima.
      const from = (s: number) => Math.min(...decos.filter((o) => /^(wall:|landmark|mill|jardim)/.test(o.key)).map((w) => Math.hypot(w.x - d.x - Math.sin(d.ry) * s, w.z - d.z - Math.cos(d.ry) * s)));
      if (from(0.12) + 0.05 < from(-0.12)) back++;
    }
    houses += walls.length;
    sheds += near.length;
  }
  assert(houses > 300 && sheds > 30, `${theme.id}: ${houses} casas e ${sheds} anexos, o teste não mede nada`);
  // A porta do kit das casas tem 0,05.
  assert(low * 0.05 >= PERSON, `${theme.id}: casa com escala de altura ${low.toFixed(2)}, a porta fica menor que uma pessoa`);
  assert(back < sheds * 0.1, `${theme.id}: ${back} de ${sheds} anexos com a porta contra uma casa`);
}
// O sítio de lavoura, na escala em que a peça o põe.
for (const theme of THEMES.filter((t) => t.farmstead)) {
  lib.applyTheme(theme);
  const tall = new Map<string, number[]>();
  for (let seed = 1; seed <= 200; seed++) {
    const r = mulberry32(seed * 77 + 1), edges = Array.from({ length: 6 }, () => [T.Field, T.Field, T.Field, T.Village, T.Water, T.Road][Math.floor(r() * 6)]);
    for (const d of buildTile(edges, seed * 7919, theme, { detail: 1, houses: lib.houseMeta }).decos) {
      if (!/^farm:(house|silo|tank)$/.test(d.key)) continue;
      const geo = lib.geo(d.key)!;
      geo.computeBoundingBox();
      tall.set(d.key, [...(tall.get(d.key) ?? []), (geo.boundingBox!.max.y * d.sy) / PERSON]);
    }
  }
  assert.equal(tall.size, 3, `${theme.id}: faltou uma construção do sítio, o teste não mede nada`);
  for (const [key, list] of tall) {
    const h = list.sort((a, b) => a - b)[list.length >> 1];
    assert(h > 2.9, `${theme.id}: ${key} tem ${h.toFixed(1)} pessoas de altura na mediana`);
    assert(list[0] > 2, `${theme.id}: uma ${key} tem ${list[0].toFixed(1)} pessoas de altura`);
  }
}
console.log('escala das casas: nenhuma casa com porta menor que uma pessoa, anexos no tamanho deles nos nove temas');
