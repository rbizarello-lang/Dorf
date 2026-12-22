// O segundo nível do lote acompanha as peças sem reenviar dados a cada passeio da câmera.
import * as THREE from 'three/webgpu';
import { Pool } from '../src/render/pool';
import { bushStudy } from '../src/render/kits/flora';
import { instGeometry, type Lib } from '../src/render/lib';
import { Life } from '../src/render/life';
import { THEMES } from '../src/themes/themes';
import { herdGeometry, selectHerdDetail, spaceHerd, penHerd } from '../src/render/kits/dairyCow';
import { groundHooves, pastureAt } from '../src/render/hoofSupport';
import { readBoardClarity } from '../src/render/boardClarity';
import { meadowRegion, plantLot, tulipRegion } from '../src/render/tulipRegion';

const parent = new THREE.Group();
const a = new THREE.BoxGeometry(), b = new THREE.BoxGeometry();
const pool = new Pool(a, new THREE.MeshBasicMaterial(), parent, false, 2);
const matrix = (x: number) => new THREE.Matrix4().makeTranslation(x, 0, 0);
function check(ok: boolean, message: string) {
  if (!ok) throw Error(message);
}
const flags = (q: string) => readBoardClarity(new URLSearchParams(q));
for (const key of ['round', 'cushion', 'tufts', 'bloom', 'thorn', 'sumac', 'rosette'] as const) {
  for (const far of [false, true]) {
    const parts = bushStudy(key, far, '#d8527a')!;
    const bounds = new THREE.Box3();
    let faces = 0;
    for (const { geo } of parts) {
      geo.computeBoundingBox();
      bounds.union(geo.boundingBox!);
      faces += (geo.index?.count ?? geo.attributes.position.count) / 3;
      geo.dispose();
    }
    check(bounds.min.y < -0.012 && bounds.max.y > 0.025, `Moita sem apoio ou enterrada em ${key}`);
    check(faces <= (far ? 36 : 280), `Orçamento de ${key} excedido`);
  }
}
check(!Object.values(readBoardClarity(null)).some(Boolean), 'Sem computador, ensaios desligados');
// No computador, a água indexada e o recorte justo já vêm ligados; o resto só com a chave, e chave inválida não muda nada.
const on = (q: string) => Object.entries(flags(q)).filter(([, v]) => v).map(([k]) => k).sort().join();
check(on('') === 'efficientWater,tightBounds', 'Padrão do computador: ' + on(''));
check(on('mesa=1&agua=on&blocos=sim&preparo=1&lotes=1&jardins=sim&rebanho=sim') === on(''), 'Aceitou chave inválida');
check(on('agua=indexada&blocos=justos') === on(''), 'Link antigo dos ensaios mudou o padrão');
check(on('agua=base') === 'tightBounds' && on('blocos=base') === 'efficientWater' && on('agua=base&blocos=base') === '', 'Chave de volta ao de antes ignorada');
check(Object.values(flags('mesa=clara&blocos=faixas&preparo=zoom&lotes=verdes&jardins=vivos&rebanho=base&figuras=novo&ambiente=novo&folhagem=nova')).every(Boolean), 'Chave válida ignorada');
check(!flags('figuras=sim').newFigures, 'Estudo ativado com chave inválida');
const limited = flags('lotes=talhoes');
const cow = herdGeometry('cow'), herd = instGeometry(cow, 8);
// Sem pausas aleatórias, a vaca precisa voltar sozinha antes de esbarrar
// no limite do lote. Mede a posição desenhada, inclusive o balanço vertical.
{
  const root = new THREE.Group();
  const life = new Life({ geo: () => cow, material: () => new THREE.MeshBasicMaterial() } as unknown as Lib, root);
  life.reset(THEMES.find(t => t.id === 'holanda')!);
  const random = Math.random;
  try {
    Math.random = () => 0.5;
    life.addAnimal('animal', matrix(0), new THREE.Color());
    const mesh = root.children[0].children.find(m => m instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    const pose = new THREE.Matrix4();
    let far = false, back = false, x = 0, z = 0;
    for (let i = 0; i < 600; i++) {
      life.update(1 / 60, 3);
      mesh.getMatrixAt(0, pose);
      const [px, y, pz] = pose.elements.slice(12);
      const radius = Math.hypot(px, pz);
      check(radius <= 0.009001, 'A vaca saiu do lote');
      if (radius > 0.004) far = true;
      if (far && radius < 0.003) back = true;
      if (Math.hypot(px - x, pz - z) < 1e-7) check(Math.abs(y) < 1e-7, 'A vaca anda sem sair do lugar');
      x = px;
      z = pz;
    }
    check(back, 'A vaca não voltou para o interior do lote');
  } finally {
    Math.random = random;
  }
}
const spots = Array.from({ length: 3 }, () => ({ x: 0, z: 0, y: 0, ry: 0 }));
spaceHerd(spots, x => x >= 0, (x, z) => x + z);
for (const [i, a] of spots.entries()) {
  check(a.x >= 0 && a.y === a.x + a.z, 'Afastou o rebanho para fora do pasto ou do chão');
  for (const b of spots.slice(0, i)) check(Math.hypot(a.x - b.x, a.z - b.z) >= 0.17, 'Animais encavalados');
}
const vertices = herd.getAttribute('position'), normals = herd.getAttribute('normal');
// Dois triângulos da peça e uma decoração por cima. Só os primeiros podem apoiar os cascos.
const slope = new Float32Array([-1, -0.3, -1, 1, 0.1, -1, 1, 0.3, 1,
  -1, -0.3, -1, 1, 0.3, 1, -1, -0.1, 1, -1, 3, -1, 1, 3, -1, 0, 3, 1]);
for (let rot = 0; rot < 6; rot++) {
  const tile = new THREE.Matrix4().makeRotationY(rot * Math.PI / 3).setPosition(5, 0.7, 2);
  const at = pastureAt(slope, 18, tile, 5, 2);
  const inverse = tile.clone().invert();
  for (const kind of ['cow', 'sheep', 'goat'] as const) {
    const animal = herdGeometry(kind), p = animal.getAttribute('position');
    for (const yaw of [0, 0.2, 2.1, -1.36]) {
      const model = new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(1.1, 1.1, 1.1)).setPosition(5.007, 0.8, 2.002);
      const feet = new THREE.Vector4();
      groundHooves(model, at, kind, feet);
      check(feet.length() < 1e-6, 'As patas mudaram de comprimento em um plano');
      for (let j = 0; j < p.count; j++) if (p.getY(j) === 0) {
        const v = new THREE.Vector3().fromBufferAttribute(p, j).applyMatrix4(model).applyMatrix4(inverse);
        check(Math.abs(v.y - 0.2 * v.x - 0.1 * v.z + 0.00065) < 1e-6, 'Casco fora da encosta em ' + kind);
      }
    }
    animal.dispose();
  }
}
const solo = [{ x: 0, z: 0, ry: 0, y: 0 }];
const crease = new THREE.Matrix4(), offsets = new THREE.Vector4();
groundHooves(crease, (x, z) => x > 0 && z > 0 ? 0.006 : 0, 'cow', offsets);
for (const [i, x, z] of [[0, -0.024, -0.008], [1, -0.02, 0.008], [2, 0.02, -0.008], [3, 0.024, 0.008]]) {
  const p = new THREE.Vector3(x, 0, z).applyMatrix4(crease);
  check(Math.abs(p.y + offsets.getComponent(i) + 0.00065 - (i === 3 ? 0.006 : 0)) < 1e-6, 'Pata sem apoio na dobra do pasto');
}
spaceHerd(solo, () => true, () => 1, x => x > 0.09);
check(solo[0].x > 0.09 && solo[0].y === 1, 'O primeiro animal continuou sobre a fundação');
penHerd(spots, { x: 0, y: 0, z: 0, ry: 0.4 }, (x, z) => x + z);
for (const [i, a] of spots.entries()) {
  check(Math.hypot(a.x, a.z) < 0.095 && a.y === a.x + a.z, 'Fora do cercado');
  for (const b of spots.slice(0, i)) check(Math.hypot(a.x - b.x, a.z - b.z) >= 0.16, 'Sem espaço no cercado');
}
penHerd(spots, { x: 0, y: 0, z: 0, ry: 0 }, () => 0, x => 0.075 - x);
for (const [i, a] of spots.entries()) {
  check(a.x < 0.075 && a.y === 0, 'A fundação ao lado do cercado engoliu um animal');
  for (const b of spots.slice(0, i)) check(Math.hypot(a.x - b.x, a.z - b.z) >= 0.138, 'Trio apertado junto à casa');
}
check(herd.getAttribute('iGraze').count === 8, 'Falta a pose de uma instância');
const levels = [[8, 120, 180], [16, 1, 84], [14, 1, 84], [10, 120, 180], [2, 260, 320], [4.8, 260, 320], [6, 120, 180]];
for (const [distance, min, max] of levels) {
  selectHerdDetail(herd, distance);
  const { start, count } = herd.drawRange;
  check(count >= min * 3 && count <= max * 3 && start + count <= vertices.count, 'Faixa errada do rebanho');
  check(vertices === herd.getAttribute('position'), 'O zoom refez os vértices');
  const box = new THREE.Box3();
  for (let i = start; i < start + count; i++) {
    box.expandByPoint(new THREE.Vector3().fromBufferAttribute(vertices, i));
    if (vertices.getY(i) === 0) check(!herd.getAttribute('neck').getX(i), 'O pescoço move os cascos');
    check(new THREE.Vector3().fromBufferAttribute(normals, i).length() > 0.99, 'Face degenerada no rebanho');
  }
  check(box.min.y === 0 && box.max.y > 0.05 && box.max.y < 0.07 && box.max.x > 0.06, 'Apoio ou escala do bovino');
}
check(cow.drawRange.count === herd.drawRange.count, 'A câmera mudou o kit compartilhado');
herd.dispose();
cow.dispose();
for (const kind of ['sheep', 'goat'] as const) {
  const geo = herdGeometry(kind);
  const pos = geo.getAttribute('position'), mask = geo.getAttribute('neck');
  for (const [zoom, limit] of [[18, 100], [8, 190], [3, 320]]) {
    selectHerdDetail(geo, zoom);
    const { start, count } = geo.drawRange;
    let feet = 0, head = 0;
    check(count > 0 && count <= limit * 3, kind + ' excedeu o orçamento');
    for (let i = start; i < start + count; i++) {
      if (pos.getY(i) === 0 && !mask.getX(i)) feet++;
      if (mask.getX(i)) head++;
      check(new THREE.Vector3().fromBufferAttribute(geo.getAttribute('normal'), i).length() > 0.99, kind + ' degenerado');
    }
    check(feet >= 12 && head > 0, kind + ' sem cascos ou articulação');
  }
  geo.dispose();
}
check(limited.tightBounds && !limited.tileBounds && limited.fieldLots && !limited.greenLots, 'Variante parcial ativou o recorte completo');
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

// Dois talhões na mesma fileira. Na troca de detalhe, o vizinho fora da vista
// deve continuar recortado e voltar inteiro quando a câmera cruza a divisa.
for (let q = -42; q < 42; q++) {
  check(tulipRegion(-q-1) === -tulipRegion(q), 'Assimetria nos limites negativos dos talhões');
  check(Math.abs(tulipRegion(q+1)-tulipRegion(q)) <= 1, 'Talhão pulado');
}
check(tulipRegion(-7) === 0 && tulipRegion(6) === 0 && tulipRegion(7) === 1, 'Limites do talhão central');
for (let q = 0; q < 200; q++) {
  check(meadowRegion(-q-1) === -meadowRegion(q), 'Faixas assimétricas');
  check(meadowRegion(q) === Math.floor((q + 13) / 22), 'Limites da faixa');
}
for (const key of ['grass','reed','flower','crop:tulip','crop:wheat']) {
  check(plantLot(key, 1) === (key.startsWith('crop:') ? 'field' : 'strip'), 'Divisão incorreta da vegetação');
  check(plantLot(key+'~', 1) === 'bounds', 'Metade fina perdeu o índice');
}
check(plantLot('crop:wheat', 5) === 'strip' && plantLot('crop:tulip', 5) === 'field', 'Custo dos cultivos mistos');
check(plantLot('bush', 1) === 'bounds' && !plantLot('crop:icefield', 1) && !plantLot('tree:oak', 1) && !plantLot('wall:0', 1), 'Kit indevido nos talhões');
const lots = new Map<number, Pool>();
for (let q = 0; q < 17; q++) {
  const id = tulipRegion(q);
  if (!lots.has(id)) lots.set(id, new Pool(a, new THREE.MeshBasicMaterial(), parent, false, 2, true));
  lots.get(id)!.add(matrix(2*q), red);
}
const view = (x: number) => {
  const cam = new THREE.OrthographicCamera(-2,2,2,-2,0.1,10);
  cam.position.set(x,0,5);
  cam.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse));
};
lots.get(1)!.remove(3);
for (const lot of lots.values()) lot.flush();
for (const geo of [b, a]) {
  for (const [id,lot] of lots) {
    lot.retarget(geo,true);
    check(lot.mesh.intersectsFrustum(view(13)), 'A divisa perdeu parte da fileira');
    check(lot.mesh.intersectsFrustum(view(0)) === (id===0), 'Recorte incorreto ao aproximar a câmera');
  }
}
for (const lot of lots.values()) lot.dispose();
check(lots.size===2 && !parent.children.length, 'Talhões remanescentes');
console.log('Talhões, recorte nas divisas e troca da reserva OK');
