// Plantas rasteiras (`viewLots.ts`): nenhuma planta do quadro pode faltar, nem com a câmera a um passo da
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
// No limite: a lista feita numa pose e o quadro de outra, a um triz do gatilho ou logo depois dele (giro e passo juntos), com plantas postas na beira desse
// quadro, perto e longe. É aqui que a margem que cresce com a distância trabalha: sem ela, as de longe faltam.
const edge = new Pool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), root, false, 128);
// Lote pequeno não ganha malha do quadro: estas ficam longe e só fazem número.
for (let i = 0; i < 400; i++) edge.add(at(500 + i, 500), dye);
let rim = 0;
for (let n = 0; n < 24; n++) {
  const yaw = rng() * 6.28, turn = (n % 2 ? 1 : -1) * 0.0399, axis = n % 4 < 2 ? 'y' : 'x', way = rng() * 6.28;
  // Um passo a um triz do gatilho e, em uma volta de cada três, um que já tem de refazer a lista.
  const step = n % 3 === 2 ? 1.7 : 0.599;
  const pose = (moved: boolean) => {
    camera.position.set(moved ? Math.cos(way) * step : 0, 2, moved ? Math.sin(way) * step : 0);
    camera.rotation.set(-0.5 + (moved && axis === 'x' ? turn : 0), yaw + (moved && axis === 'y' ? turn : 0), 0, 'YXZ');
    camera.updateMatrixWorld();
  };
  pose(true);
  const spots: THREE.Vector3[] = [];
  for (const depth of [1, 8, 40]) for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) {
    const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * depth * 0.999;
    spots.push(new THREE.Vector3(u * h * camera.aspect, v * h, -depth).applyMatrix4(camera.matrixWorld));
  }
  const ids = spots.map((p) => edge.add(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z), dye.setRGB(rng(), rng(), rng())));
  // Lista nova a cada volta, feita na primeira pose.
  views.clear();
  pose(false);
  edge.mesh.visible = true;
  views.sync([edge], true, camera);
  pose(true);
  edge.mesh.visible = true;
  views.sync([edge], true, camera);
  const v = root.children.find((m) => m !== pool.mesh && m !== edge.mesh && m.visible) as THREE.InstancedMesh | undefined;
  const have = new Set(v ? Array.from({ length: v.count }, (_, i) => keyOf(v, i)) : []);
  const lost = ids.filter((i) => !have.has(keyOf(edge.mesh, i))).length;
  check(lost === 0, `beira ${n}: ${lost} de ${ids.length} plantas do quadro não são desenhadas`);
  rim += ids.length;
  for (const i of ids) edge.remove(i);
}
check(rim === 24 * 24, `a beira ficou sem plantas (${rim})`);
root.remove(edge.mesh);
views.clear();
check(walked > 5000, `o passeio quase não tem planta (${walked})`);
check(seen > 2000, `as vistas quase não têm planta (${seen})`);
check(most < N * 0.6, `a lista leva ${most} de ${N} plantas: não poupa nada`);

// Da vista de jogo e de longe, até `PLANTS_NEAR` (world.ts): a mesma regra. Quando o quadro leva quase o lote todo, o lote fica e a malha some.
const big = new Pool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), root, false, 128);
for (let i = 0; i < 9000; i++) big.add(at((rng() - 0.5) * 90, (rng() - 0.5) * 90), dye.setRGB(rng(), rng(), rng()));
big.flush();
let cut = 0;
const f = new THREE.Frustum(), spot = new THREE.Vector3();
for (let n = 0; n < 40; n++) {
  const x = (rng() - 0.5) * 50, z = (rng() - 0.5) * 50, yaw = rng() * 6.28, dist = 11 + rng() * 19, pitch = 0.5 + rng() * 0.6;
  for (let s = 0; s < 4; s++) {
    look(x + (s ? (rng() - 0.5) * 0.7 : 0), z + (s ? (rng() - 0.5) * 0.7 : 0), yaw + (s ? (rng() - 0.5) * 0.06 : 0), dist, pitch);
    big.mesh.visible = true;
    views.sync([big], true, camera);
    f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const v = root.children.find((m) => m !== pool.mesh && m !== big.mesh && m.visible) as THREE.InstancedMesh | undefined;
    check(!!v !== big.mesh.visible, `longe ${n}: o lote e a malha do quadro aparecem juntos, ou nenhum dos dois`);
    if (!v) continue;
    cut++;
    const have = new Set(Array.from({ length: v.count }, (_, i) => keyOf(v, i))), a = big.mesh.instanceMatrix.array;
    let lost = 0;
    for (let i = 0; i < big.count; i++) if (f.containsPoint(spot.set(a[i * 16 + 12], a[i * 16 + 13], a[i * 16 + 14])) && !have.has(keyOf(big.mesh, i))) lost++;
    check(lost === 0, `longe ${n}, passo ${s}: ${lost} plantas do quadro não são desenhadas`);
  }
}
check(cut > 120, `de longe quase nenhuma vista foi recortada (${cut} de 160)`);
// O mapa inteiro no quadro: nada a poupar, sem malha nova. De volta para perto, a malha do quadro reaparece.
look(0, 0, 0.3, 400);
big.mesh.visible = true;
views.sync([big], true, camera);
check(big.mesh.visible && !root.children.some((m) => m !== pool.mesh && m !== big.mesh && m.visible), 'com o lote todo no quadro, ele não voltou a ser desenhado inteiro');
look(0, 0, 0.3, 12);
big.mesh.visible = true;
views.sync([big], true, camera);
check(!big.mesh.visible && root.children.some((m) => m !== pool.mesh && m !== big.mesh && m.visible), 'de volta para perto, a malha do quadro não reapareceu');
root.remove(big.mesh);
views.clear();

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

// Material que sorteia pela vaga (a sebe do chá): cada planta leva, na matriz, a que tem no lote.
(pool.mesh.material as THREE.Material).userData.melts = true;
views.clear();
sync();
const slots = new Map(Array.from({ length: pool.count }, (_, i) => [keyOf(pool.mesh, i), i])), own = shown()!;
check(own.count > 100 && Array.from({ length: own.count }, (_, i) => own.instanceMatrix.array[i * 16 + 7] === (slots.get(keyOf(own, i))! + 1) / 65536).every(Boolean), 'a planta do recorte perdeu a vaga dela: a pincelada trocaria com a câmera andando');

// A forma do meio (`shape`): a malha do quadro a usa e volta à do lote, com as mesmas plantas nas mesmas vagas; o lote fica como estava.
const faces = () => shown()!.geometry.index!.count, whole = pool.shape.index!.count, light = new THREE.TetrahedronGeometry();
light.setIndex(Array.from({ length: light.attributes.position.count }, (_, i) => i));
const list = () => Array.from({ length: shown()!.count }, (_, i) => `${keyOf(shown()!, i)}:${shown()!.instanceMatrix.array[i * 16 + 7]}`).join('|');
const drawn = list(), pick = (g: THREE.BufferGeometry | null) => ((pool.mesh.visible = true), views.sync([pool], true, camera, () => g));
pick(light);
missing('forma do meio');
check(faces() === light.index!.count && list() === drawn, 'a forma do meio não entrou, ou trocou as plantas de vaga');
pick(null);
missing('sem forma do meio');
check(faces() === whole && list() === drawn && pool.shape.index!.count === whole, 'a forma do lote não voltou');
check(root.children.length === 2, 'a malha da forma anterior ficou na cena');
// O campo inteiro à vista: com a forma do meio, nem assim o lote vai com a planta cheia (ele só tem a dele).
const seat = camera.position.clone();
camera.position.multiplyScalar(6);
camera.updateMatrixWorld();
pick(null);
const all = pool.mesh.visible;
pick(light);
check(all && !pool.mesh.visible && shown()?.geometry.index!.count === light.index!.count, 'o campo inteiro à vista ficou com a planta cheia');
camera.position.copy(seat);
camera.updateMatrixWorld();

// De longe e no mapa refeito, o lote inteiro volta.
sync(false);
check(pool.mesh.visible && !shown(), 'de longe, o lote inteiro não voltou');
sync();
views.clear();
check(root.children.length === 1, 'a malha do quadro ficou na cena depois de o mapa ser refeito');

console.log(bad ? `${bad} falha(s)` : `plantas do quadro: 60 vistas, 240 passos e 12 passeios de 40 quadros, nenhuma falta; no máximo ${most} de ${N} plantas desenhadas`);
if (bad) process.exit(1);
