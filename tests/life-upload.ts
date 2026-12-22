// Envio dos lotes da vida à GPU (`AnimPool` em src/render/life.ts), em Node, sem GPU. Desde o ponto 5 da auditoria (dezembro
// de 2026) o lote só manda a faixa das instâncias que mudaram (`addUpdateRange`). O three manda as faixas quando DESENHA a malha
// e só então as limpa; malha escondida não é desenhada. A revisão do PR #228 achou o defeito: cada `commit` trocava a faixa
// pendente pela nova, e o lote que voltava à vista mandava só a última (peixes e galinhas são atualizados escondidos).
// Aqui uma "GPU" de mentira faz o que o three faz (primeiro envio inteiro; depois, com a versão mudada, só as faixas, ou tudo
// se não houver faixa; limpa as faixas) e, depois de cada quadro desenhado, a cópia dela tem de ser igual à da CPU.
// Desde 22/12/2026 as matrizes são atributos da geometria (`im0` a `im3`, src/render/kitMesh.ts), e a do quadro anterior (`ip0` a
// `ip3`, o vetor de movimento do TRAA) só recebe a faixa que mudou: a conta daqui guarda o que foi desenhado no quadro passado e
// exige que a GPU leia exatamente isso como posição anterior.
import * as THREE from 'three/webgpu';
import { AnimPool } from '../src/render/life';
import { KitMesh } from '../src/render/kitMesh';
import { Pool } from '../src/render/pool';

let failed = 0;
const check = (ok: boolean, msg: string) => {
  if (!ok) {
    failed++;
    if (failed <= 12) console.error('FALHOU:', msg);
  }
};

type Attr = THREE.BufferAttribute | THREE.InterleavedBuffer;
const gpu = new Map<Attr, { version: number; data: Float32Array }>();
type Batch = AnimPool | Pool;
/** O buffer que o shader lê sob esse nome, com as quatro colunas da matriz no mesmo buffer. */
const matrixOf = (p: Batch, name: 'im' | 'ip') => {
  const cols = [0, 1, 2, 3].map((k) => p.mesh.geometry.getAttribute(`${name}${k}`) as THREE.InterleavedBufferAttribute);
  check(cols.every((c, k) => c.data === cols[0].data && c.offset === k * 4 && c.itemSize === 4), `as colunas de ${name} não são as da mesma matriz`);
  return cols[0].data;
};
const attrsOf = (p: Batch): Attr[] => [matrixOf(p, 'im'), p.mesh.geometry.getAttribute('iColor') as THREE.BufferAttribute];
/** As matrizes de cada malha no último quadro desenhado. */
const lastDrawn = new Map<THREE.Object3D, Float32Array>();

/** Um quadro desenhado: o que o renderizador faz com os buffers de instância de uma malha à vista. */
function draw(p: Batch) {
  if (!p.mesh.visible) return;
  const prev = matrixOf(p, 'ip');
  for (const a of [...attrsOf(p), prev]) {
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
  const was = lastDrawn.get(p.mesh), read = gpu.get(prev)!.data;
  if (was) for (let k = 0; k < p.count * 16; k++) if (read[k] !== was[k]) {
    check(false, `a posição anterior da instância ${k >> 4} não é a do quadro passado`);
    break;
  }
  lastDrawn.set(p.mesh, (p.mesh.instanceMatrix.array as Float32Array).slice());
  // O que o nó do material faz depois de desenhar a malha (`OnAfterObjectUpdate`).
  p.mesh.settle();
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
check(!(pool.mesh.geometry.getAttribute('iColor') as THREE.BufferAttribute).updateRanges.length, 'a cor não mudou e foi marcada para envio');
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
// O zoom troca a forma do lote e, antes de qualquer desenho, a queda mexe em outra planta: o reenvio inteiro da malha que volta não
// pode virar só a faixa dessa planta.
const near = new THREE.BoxGeometry(), far = new THREE.BoxGeometry();
field.retarget(far, true);
draw(field);
field.set(6, pose(), tint());
field.flush();
draw(field);
field.retarget(near, true);
draw(field);
for (const i of [0, 5]) field.set(i, pose(), tint());
field.flush();
draw(field);
field.retarget(far, true);
field.retarget(near, true);
field.set(1, pose(), tint());
field.flush();
field.retarget(far, true);
field.set(7, pose(), tint());
field.flush();
draw(field);
same(field, 'lote que trocou de forma e mudou no mesmo quadro');
field.dispose();

// Quem marca duas faixas separadas no mesmo quadro (sem o `widen`) também tem as duas na posição anterior do quadro seguinte.
{
  const lot = new KitMesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial(), 8), im = lot.instanceMatrix;
  const prev = (lot.geometry.getAttribute('ip0') as THREE.InterleavedBufferAttribute).data;
  for (const i of [1, 5]) {
    lot.setMatrixAt(i, pose());
    im.addUpdateRange(i * 16, 16);
  }
  im.needsUpdate = true;
  lot.settle();
  check((im.array as Float32Array).every((v, k) => prev.array[k] === v), 'a posição anterior perdeu uma das duas faixas do quadro');
  const r = prev.updateRanges;
  check(r.length === 1 && r[0].start <= 16 && r[0].start + r[0].count >= 6 * 16, `a faixa enviada da posição anterior não cobre as duas: ${JSON.stringify(r)}`);
  const v = prev.version;
  lot.settle();
  check(prev.version === v, 'a posição anterior foi reenviada sem nada ter mudado');
}

// Lotes diferentes dividem a montagem do material: nada na chave do three nem nos nomes dos atributos pode depender da malha.
const one = new KitMesh(new THREE.BufferGeometry(), new THREE.MeshBasicNodeMaterial(), 4), two = new KitMesh(new THREE.BufferGeometry(), one.material as THREE.Material, 900);
check(one.uuid === two.uuid && one.id !== two.id, 'o uuid do lote voltou a separar as montagens');
check(Object.keys(one.geometry.attributes).join() === Object.keys(two.geometry.attributes).join(), 'os atributos mudam com o lote');
check(!(one.instanceMatrix as { isInstancedBufferAttribute: boolean }).isInstancedBufferAttribute, 'o nó de instância do three voltou a valer para o lote');
// A matriz anterior só existe depois de lida, e o descarte da geometria mostra ao three tudo o que ele precisa soltar.
const names = (m: KitMesh) => Object.keys(m.geometry.attributes).filter((k) => k.startsWith('ip')).length;
check(names(one) === 0, 'a matriz anterior apareceu na enumeração antes do descarte');
one.geometry.getAttribute('ip0');
one.geometry.dispose();
two.geometry.dispose();
check(names(one) === 1 && names(two) === 0, 'o descarte não mostrou a matriz anterior lida (ou criou uma que ninguém leu)');

if (failed) {
  console.error(`life-upload: ${failed} falhas`);
  process.exit(1);
}
console.log('life-upload: ok (lote novo, parado, uma instância, escondido por 4 quadros, contagem que cai e volta, crescimento, posição anterior, troca de forma)');
