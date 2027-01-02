// Lote instanciado cujas matrizes são atributos da geometria (`im0` a `im3`), e não um nó preso à malha.
//
// O three r186 monta o material (a árvore de nós inteira, até o texto do shader) uma vez por `InstancedMesh`: o nó da matriz aponta
// para o buffer daquela malha e o `uuid` dela entra na chave do cache. O programa da GPU se repete, mas o JS não: com 61 peças na
// Alta eram 177 montagens para 54 shaders diferentes, e cada lote novo no meio da partida (kit que estreia, lote que cresce, peça
// viva) pagava a dele na thread principal. Com a matriz lida pelo nome, como a cor (`iColor`), o nó serve a qualquer lote, e todos
// os lotes com o mesmo material e os mesmos atributos dividem uma montagem só.
import * as THREE from 'three/webgpu';
import { Fn, OnAfterObjectUpdate, attribute, float, mat4, min, normalLocal, positionLocal, positionPrevious, select, transformNormal } from 'three/tsl';
import { sites, thinShade } from './boardClarity';
import { widen } from './updateRange';

const CURRENT = ['im0', 'im1', 'im2', 'im3'];
const PREVIOUS = ['ip0', 'ip1', 'ip2', 'ip3'];
/** O `uuid` de todo lote: ele entra na chave do cache de montagem do three, e aqui nada na montagem depende da malha. */
const SHARED_UUID = 'k';

type Range = { start: number; count: number };

/**
 * A `instanceMatrix` do lote: quem escreve nela usa a API de sempre (`needsUpdate`, `addUpdateRange`, `widen`), e o envio vai para
 * o buffer intercalado que a geometria mostra ao shader.
 */
class KitMatrix extends THREE.InstancedBufferAttribute {
  readonly buffer: THREE.InstancedInterleavedBuffer;
  /**
   * Matriz do quadro anterior (vetor de movimento do TRAA), só criada quando um material a lê: outro buffer na placa sobre o mesmo
   * array da CPU. Nasce com a matriz de agora e daí em diante quem o escreve é a cópia na própria placa (`settle`), então uma segunda
   * cópia em JS não teria quem a lesse.
   */
  before?: THREE.InstancedInterleavedBuffer;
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

  /**
   * A faixa que mudou vai para a anterior. Depois do desenho, a matriz deste quadro vira a anterior do próximo e a placa já a tem: a
   * faixa é copiada lá dentro, de um buffer para o outro (`copyPrevious`), e não sobe de novo. Até 02/01/2027 subia, e era quase
   * metade do que os lotes da vida mandavam por quadro (docs/propostas/otimizacao/VIDA-FAIXAS.md). Com `still` (as vagas trocaram de
   * dono e nada andou), a anterior tem de ser igual à atual já no próximo desenho: vai pela CPU, junto com ela.
   */
  settle(still?: 1) {
    const b = this.before, lo = this.lo, n = this.hi - lo;
    if (!(b && n > 0)) return;
    this.lo = Infinity;
    this.hi = 0;
    if (!still) due.push([this.buffer, b, lo * 4, n * 4]);
    else widen(b, lo, n);
  }
}

/** Cópias que esperam o fim do quadro: da atual para a anterior, em bytes. */
const due: [from: THREE.InstancedInterleavedBuffer, to: THREE.InstancedInterleavedBuffer, at: number, bytes: number][] = [];

type Held = { buffer: GPUBuffer; bufferGPU: WebGLBuffer };
type Backend = { gl?: WebGL2RenderingContext; device: GPUDevice; get(of: object): Held };

/**
 * As cópias do quadro. Vai logo depois do desenho do mapa (`World.tick`): ali os comandos do quadro já foram entregues à placa, que lê
 * a anterior antes de ela mudar, e a atual ainda é a desenhada, porque a do quadro seguinte só sobe no próximo desenho.
 */
export function copyPrevious(renderer: object) {
  const backend = (renderer as { backend: Backend }).backend, { gl } = backend, held = gl ? 'bufferGPU' : 'buffer';
  let encoder: GPUCommandEncoder | undefined;
  for (const [a, b, at, n] of due.splice(0)) {
    if (!a.count) continue;
    const from = backend.get(a)[held], to = backend.get(b)[held];
    if (gl) {
      gl.bindBuffer(gl.COPY_READ_BUFFER, from);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, to);
      gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, at, at, n);
    } else (encoder ??= backend.device.createCommandEncoder()).copyBufferToBuffer(from as GPUBuffer, at, to as GPUBuffer, at, n);
  }
  if (encoder) backend.device.queue.submit([encoder.finish()]);
}

/** No passeio na rua a sombra está a um palmo de quem anda, e sai inteira (`World.tick`). */
export const SHADE = { thin: thinShade };

/** O trecho que o lote desenha na sombra e o índice que o põe na frente (`shadeFirst`). */
export type Shade = Range & { index: THREE.BufferAttribute };
/**
 * Põe na frente os triângulos grandes da forma, até `KEEP` da área dela, e guarda o trecho em `userData.shade`: é ele que o lote desenha na
 * sombra. Numa casa da rua o resto são caixilhos, cordões e quinas de telha, metade dos triângulos e menores que um ponto do mapa de
 * sombra. São os triângulos da própria forma: a do mapa, mais simples, passa à frente da parede e a sombrearia por engano. A ordem vai num
 * índice, que só o lote usa (`instGeometry`): os vértices ficam onde estão, porque a luz de cada janela sai do número do vértice.
 * Os tampos deitados para cima também ficam de fora, em qualquer tamanho: de frente para o sol ou a lua acima de ~8°, a placa já os
 * descarta no passe de sombra, que só desenha as costas. A área deles segue na conta, para o corte das outras faces não mudar. Vale só
 * com `flat`, para forma que fica em pé: a pá de moinho e a roda d'água giram, e ali o tampo vira de lado e de costas.
 */
const KEEP = 0.94;
/** Triângulos por fatia. */
const SLICE = 4000;
export function* shadeFirst(g: THREE.BufferGeometry, keep = KEEP, flat = true): Generator<void, void> {
  const p = g.attributes.position, idx = g.index, n = (idx ?? p).count / 3, area = new Float32Array(n), at = (i: number) => (idx ? idx.getX(i) : i);
  let all = 0;
  for (let t = 0; t < n; t++) {
    const i = at(t * 3), j = at(t * 3 + 1), k = at(t * 3 + 2), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ax = p.getX(j) - x, ay = p.getY(j) - y, az = p.getZ(j) - z, bx = p.getX(k) - x, by = p.getY(k) - y, bz = p.getZ(k) - z;
    const ny = az * bx - ax * bz, a = Math.hypot(ay * bz - az * by, ny, ax * by - ay * bx);
    all += a;
    // Negativa = tampo: nunca entra no trecho da sombra.
    area[t] = flat && ny > a * 0.99 ? -a : a;
    if (t % SLICE === SLICE - 1) yield;
  }
  yield;
  const sizes = area.map(Math.abs).sort();
  yield;
  let sum = 0, k = n;
  while (k > 0 && sum < all * keep) sum += sizes[--k];
  const least = sizes[k], order = new (p.count > 65535 ? Uint32Array : Uint16Array)(n * 3);
  let o = 0, count = 0;
  for (const big of [true, false]) {
    for (let t = 0; t < n; t++) {
      if (area[t] >= least === big) for (let c = 0; c < 3; c++) order[o++] = at(t * 3 + c);
      if (t % SLICE === SLICE - 1) yield;
    }
    if (big) count = o;
  }
  g.userData.shade = { start: 0, count, index: new THREE.BufferAttribute(order, 1) } satisfies Shade;
  yield;
}
const whole = {} as Range;

/** `InstancedMesh` de um kit: geometria de `instGeometry` (uma por malha, nunca dividida) e a montagem do material dividida. */
export class KitMesh extends THREE.InstancedMesh {
  /** Depois de cada desenho com vetor de movimento, o material chama o `settle` dela. */
  declare instanceMatrix: KitMatrix;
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
        get: () => (prev[i] ??= new THREE.InterleavedBufferAttribute((m.before ??= new THREE.InstancedInterleavedBuffer(m.array as Float32Array, 16, 1)), 4, i * 4)),
      }),
    );
    // O three solta os buffers que acha enumerando os atributos, e o ouvinte dele entra depois deste.
    geometry.addEventListener('dispose', () => {
      // Marca o lote descartado: a cópia que o desenho deixou na fila não pode sair. No WebGPU o three destrói o buffer e deixa a
      // entrada dele, e copiar dele derrubava o envio inteiro, com as cópias de todos os lotes do quadro.
      m.buffer.count = 0;
      PREVIOUS.forEach((k, i) => {
        if (prev[i]) Object.defineProperty(geometry.attributes, k, { configurable: true, enumerable: true, writable: true, value: prev[i] });
      });
    });
  }

  /** O trecho da sombra: o das casas e construções (`shadeFirst`) e, nas figuras da vista de jogo, o nível de longe (`withLods`). */
  override onBeforeShadow() {
    const { userData, drawRange } = this.geometry, lods = userData.lods as Range[] | undefined;
    const part = (userData.shade as Range | undefined) ?? (lods?.[1]?.start === drawRange.start ? lods[0] : undefined);
    // O trecho de sempre é guardado em toda chamada: o three chama o `onAfterShadow` logo depois do desenho do mesmo lote.
    Object.assign(whole, drawRange);
    if (SHADE.thin && part) this.geometry.setDrawRange(part.start, part.count);
  }
  override onAfterShadow() {
    Object.assign(this.geometry.drawRange, whole);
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
    OnAfterObjectUpdate(({ object }) => (object as KitMesh).instanceMatrix.settle());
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
