import assert from 'node:assert/strict';
import { Mesh, Raycaster, Vector3 } from 'three/webgpu';
import { tuffArchGeometry } from '../src/render/tuffArch';
import { Lib } from '../src/render/lib';
import { WalkGrid, groundOf } from '../src/render/walkGrid';
import { themeById } from '../src/themes/themes';
import { T } from '../src/core/tiles';

const lib = new Lib();
lib.applyTheme(themeById('capadocia'));

// Posição da soleira e profundidade da folha na composição aprovada, em milésimos de raio.
const doors = [[-303, 33, 41], [148, 55, 39], [-156, 121, 5], [205, 154, 10]];
for (const size of [2, 3, 4] as const) {
  const geometry = tuffArchGeometry(size);
  const mesh = new Mesh(geometry);
  const p = geometry.getAttribute('position');
  // Mesmo retângulo que a implantação reserva contra os lotes das casas vizinhas.
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  assert.ok(min.x >= -0.358001 && max.x <= 0.265001 && min.z >= -0.080001 && max.z <= 0.180001);
  assert.ok(p.count > 0 && p.count % 3 === 0 && p.count / 3 <= 1800);
  for (const name of ['normal', 'color', 'glow', 'tint']) {
    const attr = geometry.getAttribute(name);
    assert.equal(attr.count, p.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq() > 1e-18, `Triângulo degenerado em ${size} moradias, vértice ${i}`);
  }
  const ray = new Raycaster();
  function hit(x: number, y: number) {
    ray.set(new Vector3(x / 1000, y / 1000, 1), new Vector3(0, 0, -1));
    return ray.intersectObject(mesh, false)[0];
  }
  // Um raio pelo centro não acusaria um canto da fachada cobrindo a porta.
  for (const [x, y, z] of doors.slice(0, size)) {
    for (const dx of [-11, 0, 11]) for (const dy of [10, 25, 42]) {
      const leaf = hit(x + dx, y + dy);
      assert.ok(leaf && Math.abs(leaf.point.z * 1000 - z) < 0.01, `Porta obstruída em ${size} moradias, x=${x}`);
    }
  }
  for (const x of [-90, -45, 0, 45, 90]) for (const y of [5, 40, 80]) {
    assert.equal(hit(x, y), undefined, `Passagem obstruída em ${size} moradias`);
  }
  // A malha pode ter um vão enquanto a caixa de colisão fecha a rua inteira.
  for (const ry of [0, Math.PI / 3]) {
    const ground = groundOf({ decos: [], streets: [] }, { edges: Array(6).fill(T.Village), seed: 7 }, 0,
      (key, side, sy) => lib.foot(key, side, sy), false, () => null);
    ground.things.push({ key: 'tuffArch:' + size, ry, x: 0, z: 0, sx: 1, sy: 1, sz: 1 });
    const grid = new WalkGrid(ground);
    const point = (x: number, z: number): [number, number] => [x * Math.cos(ry) + z * Math.sin(ry), z * Math.cos(ry) - x * Math.sin(ry)];
    for (const x of [-0.16, 0, 0.16]) {
      assert.equal(grid.open(...point(x, 0)), x === 0, 'Passagem dos moradores');
      assert.equal(grid.clear(...point(x, 0)), x === 0, 'Passagem da câmera');
    }
    assert.equal(grid.hits([point(0, -0.24), point(0, 0.24)], 0.025), null);
    assert.ok(grid.path(point(0, -0.24), point(0, 0.24)));
  }
  mesh.material.dispose();
  geometry.dispose();
}
console.log('Tufo: malhas, portas e passagem livres nas três variantes.');
