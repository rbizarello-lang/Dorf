// O segundo nível do lote acompanha as peças sem reenviar dados a cada passeio da câmera.
import * as THREE from 'three/webgpu';
import { Pool } from '../src/render/pool';

const parent = new THREE.Group();
const a = new THREE.BoxGeometry(), b = new THREE.BoxGeometry();
const pool = new Pool(a, new THREE.MeshBasicMaterial(), parent, false, 2);
const matrix = (x: number) => new THREE.Matrix4().makeTranslation(x, 0, 0);
function check(ok: boolean, message: string) {
  if (!ok) throw Error(message);
}
function swap(geo: THREE.BufferGeometry) {
  const data = Array.from({length:pool.count}, (_,i)=>pool.fingerprint(i));
  pool.retarget(geo, true);
  check(data.every((d,i)=>d===pool.fingerprint(i)), 'A troca perdeu posições ou cores');
  check(parent.children.filter(o=>o.visible).length===1, 'Malhas sobrepostas');
}
const red = new THREE.Color('red'), blue = new THREE.Color('blue');
pool.add(matrix(1),red);
pool.flush();
const reserve=pool.standby(b);
check(!reserve.visible,'Reserva visível');
const version=reserve.instanceMatrix.version, color=reserve.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
const tint=color.version;
swap(b);swap(a);swap(b);
check(version===reserve.instanceMatrix.version && tint===color.version, 'Câmera reenviou dados inalterados');
pool.set(0,matrix(2),blue);
swap(a);
pool.remove(0);
swap(b);
check(pool.add(matrix(3),red)===0,'Não reutilizou a vaga');
pool.add(matrix(4),blue);
swap(a);
pool.add(matrix(5),red); // força troca de capacidade
swap(b);
pool.hide(2);
swap(a);
pool.show(2,new Float32Array(matrix(5).elements));
pool.flush();
swap(b);
check(pool.mesh.instanceMatrix.array[44]===5,'Matriz restaurada incorretamente');
pool.dispose();
check(!parent.children.length,'Reserva não liberada');
console.log('Reserva de zoom, edições, empréstimo e crescimento do lote OK');
