import * as THREE from 'three/webgpu';
import type { TileDef } from '../core/tiles';
import { foamGeometry, sheetGeometry } from './falls';
import { groundGeometry } from './groundMesh';
import { KitMesh } from './kitMesh';
import { instGeometry, setInstColor, type Lib } from './lib';
import { Laying, type Skin, type Way } from './laying';
import { retire } from './retire';
import { decoMatrix, type Deco, type TileBuild } from './tileBuilder';

const tmpM = new THREE.Matrix4();
const tmpM2 = new THREE.Matrix4();

/**
 * A água da peça no formato da água dos blocos do mapa: os mesmos atributos e com índice (e a malha recebendo sombra). Com qualquer
 * diferença o three monta outro shader para a peça que cai, e ele era compilado, e jogado fora, a cada jogada.
 */
export function waterGeometry(b: Pick<TileBuild, 'water' | 'wflow' | 'wbed'>): THREE.BufferGeometry {
  const n = b.water.length / 3, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(b.water.slice(), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('wflow', new THREE.BufferAttribute(b.wflow, 2));
  g.setAttribute('wbed', new THREE.BufferAttribute(b.wbed.slice(), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(n).map((_, i) => i), 1));
  return g;
}

/** Peça "viva": fantasma sob o cursor, peça caindo e a peça da pilha. */
let nextId = 0;
export class LiveTile {
  /** Identidade da peça viva (a pré-visualização no mapa do chão confere se a mesma peça segue estampada). */
  readonly id = nextId++;
  readonly group = new THREE.Group();
  readonly inner = new THREE.Group();
  private readonly groundGeo: THREE.BufferGeometry;
  private readonly waterGeo: THREE.BufferGeometry;
  private readonly fallGeos: THREE.BufferGeometry[] = [];
  private readonly falls: THREE.Mesh[] = [];
  private readonly meshes: { mesh: THREE.InstancedMesh; items: Deco[] }[] = [];

  constructor(
    readonly def: TileDef,
    readonly build: TileBuild,
    readonly sig: string,
    lib: Lib,
    shadows = true,
  ) {
    this.group.add(this.inner);
    // O mesmo formato dos blocos do mapa (soldado, cor e pesos em 16 bits): um programa só para o material do chão.
    this.groundGeo = groundGeometry(build);
    const ground = new THREE.Mesh(this.groundGeo, lib.ground);
    ground.castShadow = shadows;
    ground.receiveShadow = true;
    this.waterGeo = waterGeometry(build);
    const water = new THREE.Mesh(this.waterGeo, lib.water);
    water.receiveShadow = true;
    // Peça sem água não manda desenho vazio à placa (o WebGPU avisa a cada quadro).
    water.visible = build.water.length > 0;
    this.inner.add(ground, water);
    // Cachoeira (R3): a lâmina da queda e a espuma da bacia andam com a peça.
    if (build.fall.pos.length) {
      const g = sheetGeometry(build.fall.pos, build.fall.nrm, build.fall.dat);
      const sheet = new THREE.Mesh(g, lib.fall);
      sheet.receiveShadow = true;
      this.fallGeos.push(g);
      this.falls.push(sheet);
      this.inner.add(sheet);
    }
    if (build.foam.pos.length) {
      const g = foamGeometry(build.foam.pos, build.foam.dat);
      const foam = new THREE.Mesh(g, lib.foam);
      foam.renderOrder = 1;
      this.fallGeos.push(g);
      this.falls.push(foam);
      this.inner.add(foam);
    }
    const byKey = new Map<string, Deco[]>();
    for (const d of build.decos) {
      let arr = byKey.get(d.key);
      if (!arr) byKey.set(d.key, (arr = []));
      arr.push(d);
    }
    for (const [key, items] of byKey) {
      const geo = lib.geo(key);
      if (!geo) continue;
      const mesh = new KitMesh(instGeometry(geo, items.length), lib.material(key), items.length);
      mesh.castShadow = shadows && lib.castsShadow(key);
      mesh.receiveShadow = true;
      items.forEach((d, i) => {
        // O andaime só aparece na queda (a animação dá a escala); no fantasma, a obra já pronta.
        mesh.setMatrixAt(i, d.transient ? tmpM.makeScale(0, 0, 0) : decoMatrix(d));
        setInstColor(mesh, i, d.color);
      });
      mesh.computeBoundingSphere();
      // Instâncias com escala 0 dariam uma esfera vazia, e o andaime seria recortado ao crescer.
      if (items.some((d) => d.transient)) mesh.frustumCulled = false;
      this.inner.add(mesh);
      this.meshes.push({ mesh, items });
    }
  }

  /** Escala da decoração com atraso escalonado: árvores "brotam", construções sobem. */
  setDecoScale(fn: (i: number, n: number, key: string) => number | [number, number, number]) {
    for (const { mesh, items } of this.meshes) {
      items.forEach((d, i) => {
        const s = fn(i, items.length, d.key);
        decoMatrix(d, tmpM);
        if (typeof s === 'number') tmpM2.makeScale(s, s, s);
        else tmpM2.makeScale(s[0], s[1], s[2]);
        tmpM.multiply(tmpM2);
        mesh.setMatrixAt(i, tmpM);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Obras (`works.ts`): o que a prévia mostrava pronto se recolhe durante a queda e a peça pousa como lote por construir. `left` = quanto
   * ainda resta da prévia (1 a 0).
   */
  unbuild(waits: (key: string) => boolean, left: number) {
    for (const { mesh, items } of this.meshes) {
      if (!waits(items[0].key)) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const top = mesh.geometry.boundingBox!.max.y;
      items.forEach((d, i) => {
        decoMatrix(d, tmpM);
        // A parede deixa o alicerce à mostra, a árvore desce muda; o resto some.
        if (/^(tree:|bush)/.test(d.key)) tmpM.multiply(tmpM2.makeScale(0.28 + 0.72 * left, 0.28 + 0.72 * left, 0.28 + 0.72 * left));
        else if (d.key.startsWith('wall:')) tmpM.elements[11] = Math.max(0.006, left * top);
        else tmpM.multiply(tmpM2.makeScale(left, left, left));
        mesh.setMatrixAt(i, tmpM);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private laying: Laying | null = null;
  /** A estrada e a água da peça que cai voltam a trilha e a leito seco, e a obra delas começa no contato (`laying.ts`). */
  lay(way: Way, t: number, left: number) {
    if (!this.laying) {
      const skin = (geo: THREE.BufferGeometry): Skin => {
        const at = (k: string) => geo.getAttribute(k) as THREE.BufferAttribute | undefined;
        return {
          arrays: () => ({ pos: at('position')!.array as Float32Array, col: at('color')?.array as Uint16Array, spl: at('splat')?.array as Uint16Array, bed: at('wbed')?.array as Float32Array }),
          at: (corner) => geo.index!.array[corner],
          touch: () => { for (const k of ['position', 'color', 'splat', 'wbed']) if (at(k)) at(k)!.needsUpdate = true; },
        };
      };
      const hill = this.build.hill;
      this.laying = new Laying(this.build, way, skin(this.groundGeo), skin(this.waterGeo), null, (x, z) => (hill && !hill.flat ? hill.at(x, z) : 0));
      if (this.laying.waterEnd) for (const mesh of this.falls) mesh.visible = false;
    }
    this.laying.apply(t, left);
  }

  /** Posição no mundo (x, z) das decorações de uma chave. */
  worldOf(key: string) {
    this.group.updateMatrixWorld();
    const v = new THREE.Vector3();
    return this.build.decos.filter((d) => d.key === key).map((d) => v.set(d.x, d.y, d.z).applyMatrix4(this.inner.matrixWorld).clone());
  }

  /** Tem alguma das chaves? (construções de interação, para a animação de obra). */
  has(keys: ReadonlySet<string>) {
    return this.build.decos.some((d) => keys.has(d.key));
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.groundGeo.dispose();
    this.waterGeo.dispose();
    for (const g of this.fallGeos) g.dispose();
    for (const { mesh } of this.meshes) mesh.geometry.dispose();
    // Todas as malhas da peça, não só os lotes: o chão, a água, a lâmina e a espuma usam materiais que duram a sessão, e o
    // objeto de desenho de cada uma ficaria preso neles (ver `Chunk.dispose` em chunk.ts).
    for (const child of this.inner.children) retire(child);
  }
}

