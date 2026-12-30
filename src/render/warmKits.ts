import * as THREE from 'three/webgpu';
import { foamGeometry, sheetGeometry } from './falls';
import { groundGeometry } from './groundMesh';
import { KitMesh } from './kitMesh';
import { instGeometry, type Lib } from './lib';
import { waterGeometry } from './liveTile';
import { retire } from './retire';

/**
 * O que decide a montagem de um lote: o material e o formato da geometria (nome, tamanho, tipo e ordem dos atributos). A ordem conta porque é
 * ela que dá o lugar de cada um no buffer intercalado, e o three o põe na chave. O índice não: todo lote tem um (`instGeometry`).
 */
function kitShape(material: THREE.Material, geometry: THREE.BufferGeometry): string {
  const attrs = Object.entries(geometry.attributes).map(([name, a]) => `${name}${a.itemSize}${a.normalized ? 'n' : ''}`);
  return `${material.uuid}|${attrs.join()}`;
}

/**
 * Um kit de cada formato que o tema pode mostrar, na ordem da biblioteca. São mais de cem kits por tema e só de 8 a 10 formatos: preparar um
 * de cada basta para nenhuma construção compilar programa quando estreia. O formato que já está na tela não custa nada: o three acha
 * a montagem e o programa prontos.
 */
export function warmPlan(lib: Pick<Lib, 'geos' | 'geo' | 'material'>): string[] {
  const seen = new Set<string>(), plan: string[] = [];
  for (const key of lib.geos.keys()) {
    const geo = lib.geo(key);
    if (!geo) continue;
    const shape = kitShape(lib.material(key), geo);
    if (seen.has(shape)) continue;
    seen.add(shape);
    plan.push(key);
  }
  return plan;
}

/**
 * Malhas sem tamanho nenhum que fazem o three compilar tudo o que uma peça pode mostrar: um kit de cada formato, o chão (a sombra dele só
 * existe com a peça no ar), a água e a cachoeira. Quem chama as compila, desenha uma vez e as guarda escondidas: enquanto existem, o programa e a
 * montagem do material ficam prontos. `extra` são as malhas sem tamanho dos efeitos da jogada, que só o mapa tem.
 */
export function warmMeshes(lib: Lib, shadows: boolean, extra: THREE.Mesh[] = []): THREE.Mesh[] {
  const none = (n: number) => new Float32Array(n);
  const ground = new THREE.Mesh(groundGeometry({ pos: none(9), col: none(9), splat: none(12) }), lib.ground);
  ground.castShadow = shadows;
  const water = new THREE.Mesh(waterGeometry({ water: none(9), wflow: none(6), wbed: none(12) }), lib.water);
  const sheet = new THREE.Mesh(sheetGeometry(none(9), none(9), none(12)), lib.fall);
  const foam = new THREE.Mesh(foamGeometry(none(9), none(12)), lib.foam);
  const kits = warmPlan(lib).map((key) => {
    const mesh = new KitMesh(instGeometry(lib.geo(key)!, 1), lib.material(key), 1);
    mesh.setMatrixAt(0, new THREE.Matrix4().makeScale(0, 0, 0));
    mesh.castShadow = shadows && lib.castsShadow(key);
    return mesh;
  });
  for (const mesh of [ground, water, sheet, ...kits]) mesh.receiveShadow = true;
  const all = [ground, water, sheet, foam, ...kits, ...extra];
  for (const mesh of all) {
    mesh.frustumCulled = false;
    mesh.visible = false;
  }
  return all;
}

/** Tira da cena as malhas de `warmMeshes`. */
export function dropWarm(meshes: THREE.Mesh[]) {
  for (const mesh of meshes) {
    mesh.parent?.remove(mesh);
    mesh.geometry.dispose();
    retire(mesh);
  }
}
