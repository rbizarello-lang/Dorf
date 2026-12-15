// Ensaio em Node do ciclo completo das duas malhas. Empacotar com rolldown para resolver as importações TS.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { Pool } from '../../../src/render/pool';

const root = new THREE.Group();
const far = new THREE.BoxGeometry();
const near = new THREE.SphereGeometry();
const m = new THREE.Matrix4();
const c = new THREE.Color();
const p = new Pool(far, new THREE.MeshBasicMaterial(), root, true, 2);
p.add(m.makeTranslation(2, 1, 4), c.set(0xff3344));
p.add(m.makeTranslation(6, 5, 3), c.set(0x441177));
p.flush();
const a = p.mesh;
const b = p.standby(near);
assert.equal(p.standby(near), b);
assert.equal(b.visible, false);
assert.notEqual(a.instanceMatrix, b.instanceMatrix);
for (let i = 0; i < 50; i++) {
  const j = i % 2;
  p.remove(j);
  assert.equal(p.add(m.makeTranslation(i, j, 9), c.setRGB(i / 50, j, 0)), j);
  p.flush();
  const fp = [p.fingerprint(0), p.fingerprint(1)];
  p.retarget(j ? far : near, true);
  assert.equal(p.mesh, j ? a : b);
  assert.deepEqual([p.fingerprint(0), p.fingerprint(1)], fp);
  assert.equal(p.mesh.count, 2);
  assert.equal(root.children.length, 2);
  assert.deepEqual(root.children.filter(x => x.visible), [p.mesh]);
}
p.add(m.makeTranslation(4, 3, 2), c.setRGB(1, 0, 0));
p.flush();
assert.equal(root.children.length, 1);
const last = p.fingerprint(2);
p.retarget(near, true);
assert.equal(p.fingerprint(2), last);
assert.equal(p.mesh.count, 3);
assert.notEqual(p.mesh, b);
p.retarget(far);
assert.equal(p.fingerprint(2), last);
assert.equal(root.children.length, 1);
p.standby(near);
p.dispose();
assert.equal(root.children.length, 0);
console.log('OK · 50 trocas, reuso, crescimento, troca de kit e descarte.');
