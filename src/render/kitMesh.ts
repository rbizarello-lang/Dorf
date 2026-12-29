// Lote instanciado cujas matrizes são atributos da geometria (`im0` a `im3`), e não um nó preso à malha.
//
// O three r186 monta o material (a árvore de nós inteira, até o texto do shader) uma vez por `InstancedMesh`: o nó da matriz aponta
// para o buffer daquela malha e o `uuid` dela entra na chave do cache. O programa da GPU se repete, mas o JS não: com 61 peças na
// Alta eram 177 montagens para 54 shaders diferentes, e cada lote novo no meio da partida (kit que estreia, lote que cresce, peça
// viva) pagava a dele na thread principal. Com a matriz lida pelo nome, como a cor (`iColor`), o nó serve a qualquer lote, e todos
// os lotes com o mesmo material e os mesmos atributos dividem uma montagem só.
import * as THREE from 'three/webgpu';
import { Fn, OnAfterObjectUpdate, attribute, float, mat4, min, normalLocal, positionLocal, positionPrevious, select, transformNormal } from 'three/tsl';
import { sites } from './boardClarity';

const CURRENT = ['im0', 'im1', 'im2', 'im3'];
const PREVIOUS = ['ip0', 'ip1', 'ip2', 'ip3'];
/** O `uuid` de todo lote: ele entra na chave do cache de montagem do three, e aqui nada na montagem depende da malha. */
const SHARED_UUID = 'lote-de-kit';

type Range = { start: number; count: number };

/**
 * A `instanceMatrix` do lote: quem escreve nela usa a API de sempre (`needsUpdate`, `addUpdateRange`, `widen`), e o envio vai para
 * o buffer intercalado que a geometria mostra ao shader.
 */
class KitMatrix extends THREE.InstancedBufferAttribute {
  readonly buffer: THREE.InstancedInterleavedBuffer;
  /** Matriz do quadro anterior (vetor de movimento do TRAA): só nasce quando um material a lê. */
  private before: THREE.InstancedInterleavedBuffer | null = null;
  /** Faixa que mudou desde a última cópia para a matriz anterior. */
  private lo = Infinity;
  private hi = 0;

  constructor(array: Float32Array) {
    super(array, 16);
    this.buffer = new THREE.InstancedInterleavedBuffer(array, 16, 1);
    // As faixas pendentes são as do buffer: é ele que o renderizador envia e limpa.
    this.updateRanges = this.buffer.updateRanges;
    // Desliga o nó de instância do three (`NodeMaterial.setupPosition`), que prende a montagem a esta malha.
    (this as { isInstancedBufferAttribute: boolean }).isInstancedBufferAttribute = false;
  }

  // `needsUpdate` no three é só um `version++`; aqui a versão também precisa chegar ao buffer.
  override set needsUpdate(on: boolean) {
    if (!on) return;
    this.version++;
    this.buffer.version = this.version;
    const ranges = this.updateRanges as Range[];
    if (!ranges.length) {
      this.lo = 0;
      this.hi = this.array.length;
    }
    for (const r of ranges) {
      this.lo = Math.min(this.lo, r.start);
      this.hi = Math.max(this.hi, r.start + r.count);
    }
  }

  previous(): THREE.InstancedInterleavedBuffer {
    if (!this.before) {
      this.before = new THREE.InstancedInterleavedBuffer((this.array as Float32Array).slice(), 16, 1);
      this.lo = Infinity;
      this.hi = 0;
    }
    return this.before;
  }

  /** Depois do desenho: a matriz deste quadro vira a anterior do próximo. Só a faixa que mudou é copiada e enviada. */
  settle() {
    const b = this.before;
    if (!b || this.lo >= this.hi) return;
    b.array.set((this.array as Float32Array).subarray(this.lo, this.hi), this.lo);
    b.addUpdateRange(this.lo, this.hi - this.lo);
    b.needsUpdate = true;
    this.lo = Infinity;
    this.hi = 0;
  }
}

/** `InstancedMesh` de um kit: geometria de `instGeometry` (uma por malha, nunca dividida) e a montagem do material dividida. */
export class KitMesh extends THREE.InstancedMesh {
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
    super(geometry, material, count);
    this.uuid = SHARED_UUID;
    const m = new KitMatrix(this.instanceMatrix.array as Float32Array);
    this.instanceMatrix = m;
    CURRENT.forEach((k, i) => geometry.setAttribute(k, new THREE.InterleavedBufferAttribute(m.buffer, 4, i * 4)));
    // A anterior fica fora da enumeração até alguém a ler: sem TRAA (Baixa) o array nem é criado.
    const prev: (THREE.InterleavedBufferAttribute | undefined)[] = [];
    PREVIOUS.forEach((k, i) =>
      Object.defineProperty(geometry.attributes, k, {
        configurable: true,
        enumerable: false,
        get: () => (prev[i] ??= new THREE.InterleavedBufferAttribute(m.previous(), 4, i * 4)),
      }),
    );
    // O three solta os buffers que acha enumerando os atributos, e o ouvinte dele entra depois deste.
    geometry.addEventListener('dispose', () => {
      PREVIOUS.forEach((k, i) => {
        if (prev[i]) Object.defineProperty(geometry.attributes, k, { configurable: true, enumerable: true, writable: true, value: prev[i] });
      });
    });
  }

  /** Chamado pelo material depois de cada desenho com vetor de movimento. */
  settle() {
    (this.instanceMatrix as KitMatrix).settle();
  }
}

/** A conta do `instance()` do three (posição, posição anterior e normal), lendo as matrizes pelo nome. */
const kitInstance = Fn((builder: THREE.NodeBuilder) => {
  const now = mat4(...(CURRENT.map((k) => attribute(k, 'vec4')) as [never, never, never, never]));
  if (sites) {
    // Obra em curso: o `w` da terceira coluna é a altura já construída, no tamanho do kit (0 = pronta).
    const built = (attribute('im2', 'vec4') as unknown as { w: never }).w as unknown as ReturnType<typeof float>;
    positionLocal.y.assign(select(built.greaterThan(0), min(positionLocal.y, built), positionLocal.y));
  }
  positionLocal.assign(now.mul(positionLocal).xyz);
  if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) {
    OnAfterObjectUpdate(({ object }) => (object as KitMesh).settle());
    const before = mat4(...(PREVIOUS.map((k) => attribute(k, 'vec4')) as [never, never, never, never]));
    if (sites) {
      const was = (attribute('ip2', 'vec4') as unknown as { w: never }).w as unknown as ReturnType<typeof float>;
      positionPrevious.y.assign(select(was.greaterThan(0), min(positionPrevious.y, was), positionPrevious.y));
    }
    positionPrevious.assign(before.mul(positionPrevious).xyz);
  }
  if ((builder as unknown as { hasGeometryAttribute(n: string): boolean }).hasGeometryAttribute('normal')) normalLocal.assign(transformNormal(normalLocal, now));
}, 'void') as unknown as () => void;

// O three chama o nó de instância aqui, antes do `positionNode` do material; o do lote entra no mesmo lugar.
const proto = THREE.NodeMaterial.prototype as unknown as { setupPosition(builder: THREE.NodeBuilder): unknown };
const setupPosition = proto.setupPosition;
proto.setupPosition = function (this: THREE.NodeMaterial, builder: THREE.NodeBuilder) {
  if ((builder as unknown as { object: unknown }).object instanceof KitMesh) kitInstance();
  return setupPosition.call(this, builder);
};
