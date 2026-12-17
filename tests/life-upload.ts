// Envio dos lotes da vida à GPU (`AnimPool` em src/render/life.ts), em Node, sem GPU. Desde o ponto 5 da auditoria (dezembro
// de 2026) o lote só manda a faixa das instâncias que mudaram (`addUpdateRange`). O three manda as faixas quando DESENHA a malha
// e só então as limpa; malha escondida não é desenhada. A revisão do PR #228 achou o defeito: cada `commit` trocava a faixa
// pendente pela nova, e o lote que voltava à vista mandava só a última (peixes e galinhas são atualizados escondidos).
// Aqui uma "GPU" de mentira faz o que o three faz (primeiro envio inteiro; depois, com a versão mudada, só as faixas, ou tudo
// se não houver faixa; limpa as faixas) e, depois de cada quadro desenhado, a cópia dela tem de ser igual à da CPU.
import * as THREE from 'three/webgpu';
import { AnimPool } from '../src/render/life';
import { Pool } from '../src/render/pool';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

type Attr = THREE.BufferAttribute;
const gpu = new Map<Attr, { version: number; data: Float32Array }>();
type Batch = AnimPool | Pool;
const attrsOf = (p: Batch): Attr[] => [p.mesh.instanceMatrix, p.mesh.geometry.getAttribute('iColor') as Attr];

/** Um quadro desenhado: o que o renderizador faz com os buffers de instância de uma malha à vista. */
function draw(p: Batch) {
  if (!p.mesh.visible) return;
  for (const a of attrsOf(p)) {
    const arr = a.array as Float32Array;
    const g = gpu.get(a);
    if (!g) gpu.set(a, { version: a.version, data: arr.slice() });
    else if (g.version !== a.version) {
      if (!a.updateRanges.length) g.data.set(arr);
      else for (const r of a.updateRanges) g.data.set(arr.subarray(r.start, r.start + r.count), r.start);
      g.version = a.version;
    }
    a.clearUpdateRanges();
  }
}

/** A GPU tem o que a CPU tem, nas instâncias desenhadas. */
function same(p: Batch, what: string) {
  const [m, c] = attrsOf(p);
  for (const [a, size] of [[m, 16], [c, 3]] as const) {
    const g = gpu.get(a);
    if (!g) {
      check(false, `${what}: o buffer nunca foi enviado`);
      continue;
    }
    const cpu = a.array as Float32Array;
    let bad = -1;
    for (let k = 0; k < p.count * size && bad < 0; k++) if (g.data[k] !== cpu[k]) bad = Math.floor(k / size);
    check(bad < 0, `${what}: instância ${bad} da ${size === 16 ? 'matriz' : 'cor'} ficou velha na GPU`);
  }
}

let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pose = () => new THREE.Matrix4().compose(new THREE.Vector3(rnd() * 9, rnd(), rnd() * 9), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(1, 1, 1));
const tint = () => new THREE.Color(rnd(), rnd(), rnd());

const parent = new THREE.Object3D();
const pool = new AnimPool(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicNodeMaterial(), parent, 32);
const poses: THREE.Matrix4[] = [];
const colors: THREE.Color[] = [];

// 1. Lote à vista: tudo enviado.
for (let i = 0; i < 12; i++) {
  poses[i] = pose();
  colors[i] = tint();
  pool.set(i, poses[i], colors[i]);
}
pool.commit();
draw(pool);
same(pool, 'lote novo');

// 2. Nada mudou: nem a versão dos buffers muda (nada vai à GPU).
const before = attrsOf(pool).map((a) => a.version);
for (let i = 0; i < 12; i++) pool.set(i, poses[i], colors[i]);
pool.commit();
check(attrsOf(pool).every((a, k) => a.version === before[k]), 'instâncias iguais às do quadro anterior marcaram o buffer para envio');
draw(pool);
same(pool, 'quadro parado');

// 3. Só uma instância anda: a faixa é só ela.
poses[5] = pose();
pool.set(5, poses[5], colors[5]);
pool.commit();
const r = pool.mesh.instanceMatrix.updateRanges;
check(r.length === 1 && r[0].start === 5 * 16 && r[0].count === 16, `uma instância mudou e a faixa da matriz é ${JSON.stringify(r)}`);
check(!(pool.mesh.geometry.getAttribute('iColor') as Attr).updateRanges.length, 'a cor não mudou e foi marcada para envio');
draw(pool);
same(pool, 'uma instância andou');

// 4. Lote escondido por vários quadros, mudando instâncias diferentes em cada um (o defeito da revisão), e de volta à vista.
pool.mesh.visible = false;
const frames: [number, boolean][] = [[2, false], [9, true], [0, false], [11, true]];
for (const [i, recolor] of frames) {
  poses[i] = pose();
  if (recolor) colors[i] = tint();
  pool.set(i, poses[i], colors[i]);
  pool.commit();
  draw(pool);
  for (const a of attrsOf(pool)) check(a.updateRanges.length <= 1, `lote escondido juntou ${a.updateRanges.length} faixas (deveria ser uma só)`);
}
pool.commit();
draw(pool);
pool.mesh.visible = true;
draw(pool);
same(pool, 'lote que voltou à vista');

// 5. A contagem cai e volta a subir: a instância que ficou de fora e não mudou continua certa na GPU.
pool.commit(4);
draw(pool);
pool.set(7, poses[7], colors[7]);
poses[8] = pose();
pool.set(8, poses[8], colors[8]);
pool.commit(12);
draw(pool);
same(pool, 'contagem que caiu e voltou');

// 6. O lote cresce além da capacidade (`ensure` troca a malha): o buffer novo vai inteiro, escondido ou não.
const old = pool.mesh;
pool.mesh.visible = false;
for (let i = 12; i < 40; i++) {
  poses[i] = pose();
  colors[i] = tint();
  pool.set(i, poses[i], colors[i]);
}
pool.commit();
check(pool.mesh !== old && pool.count === 40, 'o lote não cresceu');
pool.mesh.visible = true;
draw(pool);
same(pool, 'lote que cresceu');
for (let i = 0; i < 40; i++) {
  const e = pool.mesh.instanceMatrix.array as Float32Array;
  const want = poses[i].elements;
  let ok = true;
  for (let k = 0; k < 16; k++) ok &&= e[i * 16 + k] === Math.fround(want[k]);
  check(ok, `a CPU perdeu a matriz da instância ${i} no crescimento`);
}

// A queda põe a lavoura no fim do lote. A encosta refaz as vizinhas antes
// de o renderizador desenhar a primeira faixa de matrizes e cores.
const field = new Pool(new THREE.BoxGeometry(), new THREE.MeshBasicNodeMaterial(), parent, true, 16);
for (let i = 0; i < 8; i++) field.add(pose(), tint());
field.flush();
draw(field);
field.add(pose(), tint());
field.flush();
field.set(2, pose(), tint());
field.flush();
draw(field);
same(field, 'lavoura e vizinha no mesmo quadro');
field.mesh.visible = false;
for (const i of [4, 7, 1]) {
  field.set(i, pose(), tint());
  field.flush();
  draw(field);
}
for (const a of attrsOf(field)) check(a.updateRanges.length === 1, 'lavoura escondida acumulou várias faixas');
field.mesh.visible = true;
draw(field);
same(field, 'lavoura que voltou à vista');
field.set(3, pose(), tint());
field.flush();
check(field.mesh.instanceMatrix.updateRanges[0].count === 16, 'lavoura reenviou a faixa anterior já desenhada');
draw(field);
same(field, 'lavoura com uma planta alterada');
field.dispose();

if (failed) {
  console.error(`life-upload: ${failed} falhas`);
  process.exit(1);
}
console.log('life-upload: ok (lote novo, parado, uma instância, escondido por 4 quadros, contagem que cai e volta, crescimento)');
