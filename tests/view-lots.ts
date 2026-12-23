// Plantas rasteiras com a câmera de perto (`viewLots.ts`): nenhuma planta do quadro pode faltar, nem com a câmera a um passo da
// última lista. O oráculo é o recorte do three (`Frustum.containsPoint`), que o código testado não usa.
import * as THREE from 'three/webgpu';
import { Pool } from '../src/render/pool';
import { ViewLots } from '../src/render/viewLots';
import { mulberry32 } from '../src/core/rng';

let bad = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) (bad++, console.log('FALHOU:', msg));
};
const rng = mulberry32(7);
const root = new THREE.Group();
const pool = new Pool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), root, false, 128);
const views = new ViewLots(root);
const at = (x: number, z: number) => new THREE.Matrix4().makeTranslation(x, rng() * 0.5, z);
const dye = new THREE.Color();
const N = 6000, SIDE = 40;
for (let i = 0; i < N; i++) pool.add(at((rng() - 0.5) * SIDE, (rng() - 0.5) * SIDE), dye.setRGB(rng(), rng(), rng()));
pool.flush();

const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 400), target = new THREE.Vector3();
const look = (x: number, z: number, yaw: number, dist: number, pitch = 0.8) => {
  target.set(x, 0, z);
  camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist);
  camera.lookAt(target);
  camera.updateMatrixWorld();
};
const sync = (on = true) => {
  pool.mesh.visible = pool.live > 0;
  views.sync([pool], on, camera);
};
const shown = () => root.children.find((m) => m !== pool.mesh && m.visible) as THREE.InstancedMesh | undefined;
const keyOf = (m: THREE.InstancedMesh, i: number) => {
  const a = m.instanceMatrix.array, c = m.geometry.getAttribute('iColor').array;
  return [a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14], c[i * 3], c[i * 3 + 1], c[i * 3 + 2]].join();
};
/** Quantas plantas do lote estão no quadro, segundo o three, e quantas delas faltam na malha desenhada. */
function missing(where: string) {
  const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const v = shown();
  check(!!v && !pool.mesh.visible, `${where}: a malha do quadro não tomou o lugar do lote`);
  if (!v) return 0;
  const have = new Set(Array.from({ length: v.count }, (_, i) => keyOf(v, i)));
  check(have.size === v.count, `${where}: planta repetida`);
  const p = new THREE.Vector3(), a = pool.mesh.instanceMatrix.array;
  let inside = 0, lost = 0;
  for (let i = 0; i < pool.count; i++) {
    if (a[i * 16] === 0) continue;
    if (!f.containsPoint(p.set(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14]))) continue;
    inside++;
    if (!have.has(keyOf(pool.mesh, i))) lost++;
  }
  check(lost === 0, `${where}: ${lost} de ${inside} plantas do quadro não são desenhadas`);
  return inside;
}

let most = 0, seen = 0;
for (let n = 0; n < 60; n++) {
  const x = (rng() - 0.5) * 30, z = (rng() - 0.5) * 30, yaw = rng() * 6.28, dist = 3.2 + rng() * 8, pitch = 0.45 + rng() * 0.8;
  look(x, z, yaw, dist, pitch);
  sync();
  seen += missing(`vista ${n}`);
  most = Math.max(most, shown()!.count);
  // Passos curtos em volta da mesma lista: o jogo não a refaz, e mesmo assim nada pode faltar.
  for (let s = 0; s < 4; s++) {
    look(x + (rng() - 0.5) * 0.7, z + (rng() - 0.5) * 0.7, yaw + (rng() - 0.5) * 0.06, dist + (rng() - 0.5) * 0.4, pitch);
    sync();
    missing(`vista ${n}, passo ${s}`);
  }
}
// Passeio contínuo, com a câmera baixa e perto (a inclinação mínima do jogo, 18°): ela anda e gira aos poucos, sem recomeçar, então
// passa por todo o intervalo entre uma lista e a seguinte. O giro em torno de um ponto à frente do alvo (a pinça) quase não anda a câmera;
// um passeio em cada quatro só gira e um em cada quatro só anda.
let walked = 0;
for (let n = 0; n < 12; n++) {
  let x = (rng() - 0.5) * 16, z = (rng() - 0.5) * 16, yaw = rng() * 6.28;
  const pitch = n % 3 === 0 ? 0.62 : 0.314, turn = n % 4 === 2 ? 0 : (n % 2 ? 1 : -1) * 0.013, still = n % 4 === 1;
  for (let s = 0; s < 40; s++) {
    look(x, z, yaw, 3.2, pitch);
    // Giro parado no lugar da câmera: só o ângulo muda, o alvo é que corre.
    if (still) {
      camera.position.set(2, Math.sin(pitch) * 3.2, 3);
      camera.rotation.set(-pitch, yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
    }
    sync();
    walked += missing(`passeio ${n}, passo ${s}`);
    yaw += turn;
    x += still ? 0 : 0.09;
    z += still ? 0 : (n % 5) * 0.03;
  }
}
check(walked > 5000, `o passeio quase não tem planta (${walked})`);
check(seen > 2000, `as vistas quase não têm planta (${seen})`);
check(most < N * 0.6, `a lista leva ${most} de ${N} plantas: não poupa nada`);

// A peça muda com a câmera parada: planta nova, planta que muda de altura, planta que sai e lote que cresce.
look(0, 0, 0.4, 6);
sync();
const added = pool.add(at(0.1, 0.1), dye.setRGB(1, 0, 0));
sync();
missing('planta nova');
pool.set(added, at(0.2, 0.2), dye.setRGB(0, 1, 0));
sync();
missing('planta refeita');
const before = shown()!.count;
pool.remove(added);
sync();
missing('planta que saiu');
check(shown()!.count === before - 1, 'a planta que saiu continua desenhada');
const mesh = pool.mesh;
while (pool.mesh === mesh) pool.add(at(rng() - 0.5, rng() - 0.5), dye);
sync();
missing('lote que cresceu');
pool.retarget(new THREE.SphereGeometry());
sync();
missing('forma trocada');
check(shown()!.geometry.index!.count === pool.shape.index!.count, 'a malha do quadro ficou com a forma velha');

// De longe e no mapa refeito, o lote inteiro volta.
sync(false);
check(pool.mesh.visible && !shown(), 'de longe, o lote inteiro não voltou');
sync();
views.clear();
check(root.children.length === 1, 'a malha do quadro ficou na cena depois de o mapa ser refeito');

console.log(bad ? `${bad} falha(s)` : `plantas do quadro: 60 vistas, 240 passos e 12 passeios de 40 quadros, nenhuma falta; no máximo ${most} de ${N} plantas desenhadas`);
if (bad) process.exit(1);
