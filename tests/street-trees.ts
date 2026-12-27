// As árvores a um palmo de quem anda na rua (`src/render/closeTrees.ts`, anel 2), em Node, sem GPU: a forma com casca vale só para as mais
// próximas, na ordem em que elas ficam prontas; cada árvore e cada moita aparece uma vez só, em qualquer passo; e na volta ao mapa os lotes são
// os de antes e nada do passeio fica guardado.
import assert from 'node:assert/strict';
import * as THREE from 'three/webgpu';
import { CloseTrees, type CloseTreesHost } from '../src/render/closeTrees';
import { VERDE_KEY } from '../src/render/kits/jardins';
import { Lib } from '../src/render/lib';
import { Pool } from '../src/render/pool';
import { finish } from '../src/render/slices';
import { mulberry32 } from '../src/core/rng';
import { themeById } from '../src/themes/themes';

const theme = themeById('holanda'), lib = new Lib(), root = new THREE.Group(), rng = mulberry32(7);
lib.applyTheme(theme);
const camera = new THREE.PerspectiveCamera(70, 1.6, 0.01, 60), target = new THREE.Vector3(), pools = new Map<string, Pool>();
const trees = new CloseTrees({ pools, lib, staticRoot: root, camera, rig: { target } as unknown as CloseTreesHost['rig'], quality: 'high' });
const KEYS = ['tree:oak', 'tree:birch', 'tree:pollard', 'bush', VERDE_KEY], color = new THREE.Color('#4f8a3e');
for (const key of KEYS) {
  const p = new Pool(lib.farGeo(key) ?? lib.geo(key)!, lib.material(key), root, true, 64);
  p.tag = key;
  pools.set(`${key}@0,0`, p);
  trees.adopt(p);
  for (let i = 0; i < 60; i++) p.add(new THREE.Matrix4().makeRotationY(i).setPosition(rng() * 5 - 2.5, 0.1, rng() * 5 - 2.5), color);
}
const at = (m: ArrayLike<number>, o: number) => `${m[o + 12].toFixed(4)} ${m[o + 14].toFixed(4)}`;
const all = new Map([...pools].map(([id, p]) => [id, [...p.mesh.instanceMatrix.array]])), base = root.children.length;
const everyone = [...pools.values()].flatMap((p) => Array.from({ length: p.count }, (_, i) => `${p.tag} ${at(p.mesh.instanceMatrix.array, i * 16)}`)).sort();
/** Tudo o que se vê agora, em todos os lotes da cena. */
const shown = () => (root.children as THREE.InstancedMesh[]).flatMap((o) => {
  const m = o.instanceMatrix.array, out: string[] = [];
  for (let i = 0; i < o.count; i++) if (m[i * 16 + 5]) out.push(at(m, i * 16));
  return out;
}).sort();
const once = (where: string) => assert.deepEqual(shown(), everyone.map((s) => s.slice(s.indexOf(' ') + 1)).sort(), `${where}: cada árvore aparece uma vez só`);
const go = (x: number, z: number) => {
  camera.position.set(x, 0.2, z);
  target.set(x, 0.15, z - 0.4);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  trees.syncTrees(true, true, 20, 2600);
  trees.flushClose();
};
/** As que estão no lote de rua: o das formas de `streetGeos`. */
const barked = () => (root.children as THREE.InstancedMesh[]).filter((o) => [...lib.streetGeos.values()].some((g) => g.getAttribute('position').count === o.geometry.getAttribute('position').count))
  .flatMap((o) => Array.from({ length: o.count }, (_, i) => o.instanceMatrix.array.subarray(i * 16, i * 16 + 16)).filter((m) => m[5]));

go(0, 0);
once('no mapa');
assert.equal(trees.closeStats().bark, 0, 'no mapa nenhuma árvore tem a forma da rua');
assert.equal(trees.wants, null);

// No passeio: pede as espécies pela distância, e cada uma troca quando a dela fica pronta.
trees.bark = true;
go(0, 0);
once('sem forma pronta');
const asked: string[] = [];
for (let n = 0; n < 9 && trees.wants; n++) {
  const { key, d } = trees.wants;
  assert(key.startsWith('tree:'), `as plantas do jardim não têm casca, e a oficina da rua não conhece ${key}`);
  asked.push(key);
  const p = pools.get(`${key}@0,0`)!, m = new Float32Array(16);
  let near = Infinity;
  for (const [i, rec] of trees.lent.get(p) ?? []) near = Math.min(near, Math.hypot(rec.m[12], rec.m[14])), assert(i >= 0);
  for (let i = 0; i < p.count; i++) if (p.matrixAt(i, m)[5]) near = Math.min(near, Math.hypot(m[12], m[14]));
  assert(Math.abs(near - d) < 1e-3, `${key}: a pedida está a ${near}, e o pedido diz ${d}`);
  finish(lib.treeJob(theme, key));
  trees.closeDirty = true;
  go(0, 0);
  once(`${key} pronta`);
}
assert.deepEqual([...asked].sort(), KEYS.filter((k) => k.startsWith('tree:')).sort(), 'cada espécie é pedida uma vez');
const inside = everyone.filter((s) => s.startsWith('tree:') && Math.hypot(...(s.split(' ').slice(1).map(Number) as [number, number])) < 1.7).length;
assert.equal(trees.closeStats().bark, Math.min(24, inside), 'as da rua são as que rodeiam o olho, até o teto');
assert(inside > 24, 'o teste não chega ao teto');
// Quem já está emprestado tem folga: a conta das mais próximas começa do zero.
trees.bark = false;
trees.bark = true;
go(0, 0);
once('de novo');
const far = Math.max(...barked().map((m) => Math.hypot(m[12], m[14])));
const ranked = everyone.filter((s) => s.startsWith('tree:')).map((s) => Math.hypot(...(s.split(' ').slice(1).map(Number) as [number, number]))).sort((a, b) => a - b);
assert(Math.abs(far - ranked[23]) < 1e-3, `a mais longe na forma da rua está a ${far}, e a 24ª a ${ranked[23]}`);

// Andando, com a moita de folha miúda também.
finish(lib.bushJob(theme));
trees.bushes = true;
for (let i = 0; i < 40; i++) go(Math.sin(i * 0.3) * 2, i * 0.05 - 1), once(`passo ${i}`), assert(trees.closeStats().bark <= 24);

// A peça refeita no meio do passeio: a árvore emprestada volta ao lote antes de ser reescrita.
go(0, 0);
const [p, of] = [...trees.lent].find(([q, of]) => q.tag !== 'bush' && [...of.values()].some((r) => r.tier === 2))!, [i, rec] = [...of].find(([, r]) => r.tier === 2)!;
p.set(i, new THREE.Matrix4().fromArray(rec.m), color);
assert(!trees.lent.get(p)?.has(i), 'a árvore reescrita continua emprestada');
go(0, 0);
once('peça refeita');

// De volta ao mapa.
trees.bark = trees.bushes = false;
once('na volta, antes do quadro seguinte');
assert.deepEqual([trees.closeStats().bark, trees.wants], [0, null]);
lib.dropTrees();
lib.dropBush();
go(0, 0);
once('de volta');
assert.equal(barked().length, 0);
trees.syncTrees(false, false, 20, 2600);
for (const [id, q] of pools) assert.deepEqual([...q.mesh.instanceMatrix.array], all.get(id), `${id}: o lote do mapa não é o de antes`);
assert(root.children.length <= base + KEYS.length * 2, 'lote da rua ficou na cena');
console.log(`árvores de perto na rua: ${asked.length} espécies, ${inside} em volta do olho, 24 com casca; cada uma aparece uma vez só, e a volta deixa o mapa como era`);
