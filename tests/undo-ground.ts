import assert from 'node:assert/strict';
import { Color, DataUtils, Group, Matrix4 } from 'three/webgpu';
import { Chunk } from '../src/render/chunk';
import { GroundMap, GROUND_SIZE } from '../src/render/groundMap';
import { Lib } from '../src/render/lib';
import type { TileBuild } from '../src/render/tileBuilder';

const triangle = (x = 0) => new Float32Array([x - 0.2, 0, -0.2, x - 0.2, 0, 0.4, x + 0.4, 0, -0.2]);
const empty = new Float32Array();
const tile = (pos: Float32Array, water = empty, rgb = [1, 0, 0], splat = [1, 0, 0, 0], ground = true): TileBuild => ({
  pos, water, groundEnd: ground ? pos.length : 0,
  col: new Float32Array(Array.from({ length: pos.length / 3 }, () => rgb).flat()),
  splat: new Float32Array(Array.from({ length: pos.length / 3 }, () => splat).flat()),
  wflow: new Float32Array(water.length / 3 * 2).fill(0.25),
  wbed: new Float32Array(water.length / 3 * 4).fill(0.5),
  decos: [], streets: [], chimneys: [], falls: [],
  fall: { pos: empty, nrm: empty, dat: empty }, foam: { pos: empty, dat: empty },
});

{
  // A malha descartada tem o dobro de vértices da substituta. A faixa que sobra tem de continuar degenerada.
  const double = new Float32Array([...triangle(), ...triangle(1)]);
  const single = triangle();
  const parent = new Group();
  const chunk = new Chunk(new Lib(), parent);
  const identity = new Matrix4();
  const a = chunk.append(tile(double, double), identity);
  const b = chunk.append(tile(single, single), new Matrix4().makeTranslation(4, 0, 0));
  const ground = chunk.ground.geometry, water = chunk.water.geometry;
  const indices = (start: number, count: number) => Array.from(ground.index!.array.slice(start, start + count));
  const positions = (start: number, count: number) => Array.from(water.getAttribute('position').array.slice(start * 3, (start + count) * 3));
  const savedIndices = indices(b.gStart, b.gCount), savedWater = positions(b.start, b.count);
  const totals = [ground.drawRange.count, water.drawRange.count];

  assert.equal(chunk.remove(a, a, 0, 0), 1);
  assert.deepEqual(indices(a.gStart, a.gCount), Array(6).fill(a.vStart));
  assert.deepEqual(positions(a.start, a.count), Array(18).fill(0));
  assert.equal(chunk.water.visible, true);

  const c = chunk.append(tile(single, single), new Matrix4().makeTranslation(0, 1, 0));
  assert.deepEqual([c.gStart, c.vStart, c.start], [a.gStart, a.vStart, a.start]);
  assert.deepEqual([ground.drawRange.count, water.drawRange.count], totals);
  assert.deepEqual(indices(a.gStart, a.gCount), [a.vStart, a.vStart + 1, a.vStart + 2, a.vStart, a.vStart, a.vStart]);
  assert.deepEqual(positions(a.start, a.capacity), [...single].map((v, i) => i % 3 === 1 ? 1 : v).concat(Array(9).fill(0)));
  assert.deepEqual(indices(b.gStart, b.gCount), savedIndices);
  assert.deepEqual(positions(b.start, b.count), savedWater);
  assert.equal(chunk.remove(b, b, 4, 0), 1);
  assert.equal(chunk.remove(c, c, 0, 0), 0);
  assert.equal(chunk.water.visible, false);
  chunk.dispose(parent);
  assert.equal(parent.children.length, 0);
}

{
  const ground = new GroundMap();
  const water = new Color();
  const matrix = new Matrix4().makeTranslation(0, 0.25, 0);
  const center = (GROUND_SIZE / 2) * (GROUND_SIZE + 1);
  const removed = center + 10; // O texel (1,05; 0,05) pertence somente à peça desfeita.
  const read = (p: number) => ({
    rgba: Array.from(ground.data.slice(p * 4, p * 4 + 4)),
    cover: ground.cover[p * 2], crop: ground.cover[p * 2 + 1], height: ground.height[p], shade: ground.shade[p],
    land: Array.from(ground.land.slice(p * 4, p * 4 + 4)), relief: ground.relief[p],
  });
  const paint = ground.add(tile(triangle(), empty, [1, 0, 0], [0.4, 0, 0.6, 0]), matrix, water, true)!;
  // O decalque sobre o mesmo chão troca a cor e a altura nominal. O tipo de terreno e o relevo continuam do piso.
  const decal = ground.add(tile(triangle(), empty, [0, 1, 0], [0, 0, 0, 0], false), new Matrix4().makeTranslation(0, 0.5, 0), water, true)!;
  ground.add(tile(triangle(1)), matrix, water, true);
  assert.equal(ground.cover[removed * 2], 255);
  ground.lantern(0.05, 0.05, 0.5);
  ground.contact(0.05, 0.05, 0.5, 0.15);
  assert.equal(ground.shade[center], 128);

  const blank = { rgba: [0, 0, 0, 0], cover: 0, crop: 0, height: 0, shade: 0, land: [0, 0, 0, 0], relief: DataUtils.toHalfFloat(-0.28) };
  ground.clear();
  assert.deepEqual(read(center), blank);
  ground.stamp(paint);
  ground.stamp(decal);
  ground.lantern(0.05, 0.05, 0.25);
  // Valores esperados do centro de um texel dentro dos dois triângulos de cor constante, sem ler o rasterizador como oráculo.
  assert.deepEqual(read(center), {
    rgba: [0, 255, 0, 64], cover: 255, crop: 153, height: 128, shade: 0,
    land: [102, 0, 153, 0], relief: DataUtils.toHalfFloat(0.25),
  });
  assert.deepEqual(read(removed), blank);
  // Sem a peça de baixo, o decalque não traz de volta o peso da plantação dela.
  ground.clear();
  ground.stamp(decal);
  assert.equal(ground.cover[center * 2 + 1], 0);
}

console.log('Desfazer: faixas reaproveitadas, texturas limpas e carimbos reaplicados em ordem.');
