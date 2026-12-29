// Lote instanciado estático do mapa (`Pool`): um por chave de kit, só cresce (invariante 10). Saiu do world.ts no ponto 7 da
// auditoria (dezembro de 2026).
import * as THREE from 'three/webgpu';
import { widen } from './updateRange';
import { retire } from './retire';
import { KitMesh } from './kitMesh';
import { instGeometry, setInstColor } from './lib';

/** Instância escondida (escala zero). */
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
const cropWorld = new THREE.Box3();
const cropPoint = new THREE.Vector3();

/** A chave do lote é `kit@cq,cr`. O kit pode ter `:` (`wall:0`), nunca `@`. */
export function poolKey(id: string) {
  const at = id.lastIndexOf('@');
  return at < 0 ? id : id.slice(0, at);
}

/** InstancedMesh estático que cresce sob demanda (dobra a capacidade). */
export class Pool {
  private readonly cropBox?: THREE.Box3;
  mesh: KitMesh;
  count = 0;
  /** Chave do kit sem o "~" (para as conferências de cena). */
  tag = '';
  /** Instâncias em uso (as soltas por `remove` não contam). */
  get live() {
    return this.count - this.free.length;
  }
  /** A forma que o lote desenha agora. */
  get shape() {
    return this.geo;
  }
  /** Matriz e cor da instância `i`, arredondadas (conferência de cena). */
  fingerprint(i: number): string {
    const e = this.mesh.instanceMatrix.array as Float32Array;
    const c = this.mesh.geometry.getAttribute('iColor').array as Float32Array;
    const r = (v: number) => (Math.round(v * 1000) / 1000 || 0).toFixed(3);
    const o = i * 16;
    return [e[o], e[o + 2], e[o + 5], e[o + 10], e[o + 12], e[o + 13], e[o + 14], e[o + 11]].map(r).join(',') + '#' + [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]].map(r).join(',');
  }
  constructor(
    private geo: THREE.BufferGeometry,
    private mat: THREE.Material,
    private parent: THREE.Object3D,
    private shadows: boolean,
    private cap = 128,
    cropLot = false,
  ) {
    if (cropLot) this.cropBox = new THREE.Box3();
    this.mesh = this.make(cap);
  }

  private make(cap: number, colors?: Float32Array, geo = this.geo) {
    const m = new KitMesh(instGeometry(geo, cap, colors), this.mat, cap);
    m.count = this.count;
    m.castShadow = this.shadows;
    m.receiveShadow = true;
    // A esfera é a da região, não a do kit na origem: sem ela o recorte esconderia o lote inteiro.
    m.frustumCulled = true;
    // A esfera de um lote com vagas livres pode incluir a origem do mapa. A caixa só
    // considera plantas de verdade, inclusive ao voltar do nível de detalhe de longe.
    const box = this.cropBox;
    if (box) m.intersectsFrustum = frustum => !box.isEmpty() && frustum.intersectsBox(cropWorld.copy(box).applyMatrix4(m.matrixWorld));
    this.parent.add(m);
    return m;
  }

  /** Instâncias soltas (a peça foi refeita): `add` as reusa antes de abrir vaga nova. */
  private free: number[] = [];
  /** Faixa de instâncias alteradas desde o último `flush` (só ela vai à GPU); `full` = o lote inteiro (lote novo, troca de forma). */
  private lo = Infinity;
  private hi = 0;
  private full = true;
  /** Muda a cada escrita: quem guarda uma cópia do lote (`ViewLots`) sabe que precisa refazê-la. */
  rev = 1;
  private touch(i: number) {
    this.rev++;
    this.alternateReady = false;
    if (i < this.lo) this.lo = i;
    if (i + 1 > this.hi) this.hi = i + 1;
  }

  /** Chamado quando o lote ganha ou reescreve uma instância (árvore nova ao alcance dos anéis de perto). */
  grew: (() => void) | null = null;

  /** Devolve o índice da instância. */
  add(m: THREE.Matrix4, c: THREE.Color): number {
    this.grew?.();
    const reuse = this.free.pop();
    if (reuse !== undefined) {
      this.set(reuse, m, c);
      return reuse;
    }
    if (this.count >= this.cap) {
      this.dropAlternate();
      const old = this.mesh;
      this.cap *= 2;
      this.mesh = this.make(this.cap, old.geometry.getAttribute('iColor').array as Float32Array);
      (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      this.parent.remove(old);
      old.geometry.dispose();
      retire(old);
      this.full = true;
    }
    this.mesh.setMatrixAt(this.count, m);
    setInstColor(this.mesh, this.count, c);
    this.touch(this.count);
    this.count++;
    this.mesh.count = this.count;
    this.boundsDirty = true;
    return this.count - 1;
  }

  /**
   * Chamado antes de `set` e `remove` mexerem na instância `i`: o `World` devolve a árvore que estava emprestada a um lote
   * de perto (a matriz daqui está zerada enquanto dura o empréstimo).
   */
  guard: ((p: Pool, i: number) => void) | null = null;

  /** Copia a matriz da instância `i` para `out` (16 números) e devolve `out`. */
  matrixAt(i: number, out: Float32Array) {
    const e = this.mesh.instanceMatrix.array as Float32Array;
    for (let k = 0; k < 16; k++) out[k] = e[i * 16 + k];
    return out;
  }
  colorAt(i: number, out: THREE.Color) {
    const c = this.mesh.geometry.getAttribute('iColor').array as Float32Array;
    return out.setRGB(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
  }
  /** Esconde a instância sem soltá-la (o empréstimo ao lote de perto) e a traz de volta com a matriz guardada. */
  hide(i: number) {
    this.mesh.setMatrixAt(i, ZERO_M);
    this.touch(i);
  }
  /**
   * Quanto da instância está dissolvido na troca de forma (`streetHouses.ts`): positivo = saindo, negativo = o que já entrou da que
   * chega, 0 = inteira. Mora no `w` da primeira coluna da matriz, que a conta da posição não lê (`kitMesh.ts`), e quem o desenha é `melt`.
   * O `w` da segunda, no lote de perto, é o índice que a casa tem no do mapa.
   */
  melt(i: number, k: number) {
    (this.mesh.instanceMatrix.array as Float32Array)[i * 16 + 3] = k;
    this.touch(i);
  }
  show(i: number, m: Float32Array) {
    (this.mesh.instanceMatrix.array as Float32Array).set(m, i * 16);
    this.touch(i);
  }

  /** Reescreve uma instância (a peça vizinha mudou de encosta: mesma árvore, outra altura). */
  set(i: number, m: THREE.Matrix4, c: THREE.Color) {
    this.guard?.(this, i);
    this.grew?.();
    this.mesh.setMatrixAt(i, m);
    setInstColor(this.mesh, i, c);
    this.touch(i);
    this.boundsDirty = true;
  }

  /**
   * `set` da instância que cresce no lugar (onda e obra), a cada quadro: fica na mesma casa (a encosta pode mudar a altura, e a folga da
   * esfera cobre), então a esfera do lote e quem escolhe as de perto só se refazem quando ela aparece ou some (escala zero).
   */
  regrow(i: number, m: THREE.Matrix4, c: THREE.Color) {
    if (((this.mesh.instanceMatrix.array as Float32Array)[i * 16 + 5] === 0) !== (m.elements[5] === 0)) return this.set(i, m, c);
    this.mesh.setMatrixAt(i, m);
    setInstColor(this.mesh, i, c);
    this.touch(i);
  }

  /** `set` numa instância emprestada que cresce: ficam a troca em curso (`melt`) e o índice do lote do mapa (`StreetHouses.lend`). */
  setMarked(i: number, m: THREE.Matrix4, c: THREE.Color) {
    const e = this.mesh.instanceMatrix.array as Float32Array, k = e[i * 16 + 3], own = e[i * 16 + 7];
    this.set(i, m, c);
    e[i * 16 + 3] = k;
    e[i * 16 + 7] = own;
  }

  /** Esconde a instância (escala zero) e a deixa livre para a próxima. */
  remove(i: number) {
    this.guard?.(this, i);
    this.mesh.setMatrixAt(i, ZERO_M);
    this.touch(i);
    this.free.push(i);
  }

  /** Encolhe o lote até a última instância em uso: vaga vazia no fim, mesmo com escala zero, custa os vértices todos. */
  trim() {
    const empty = new Set(this.free);
    while (empty.delete(this.count - 1)) this.count--;
    // A próxima a entrar ocupa a vaga mais baixa.
    this.free = [...empty].sort((a, b) => b - a);
    this.mesh.count = this.count;
  }

  // Cada nível conserva seus próprios buffers, inclusive a matriz anterior usada pelo TRAA; a montagem do material é uma só
  // para os dois (kitMesh.ts).
  private alternate?: { geo: THREE.BufferGeometry; mesh: KitMesh };
  // Os dois níveis de um kit carregam as mesmas instâncias. Só uma alteração
  // na peça invalida a cópia que ficou de reserva, mudar a câmera não invalida.
  private alternateReady = false;
  private syncAlternate(mesh: KitMesh) {
    if (this.alternateReady) return;
    mesh.instanceMatrix.array.set(this.mesh.instanceMatrix.array);
    const color = mesh.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
    color.array.set(this.mesh.geometry.getAttribute('iColor').array);
    // A faixa é o lote inteiro, dita por extenso: um `flush` parcial antes do próximo desenho soma a dele (`widen`) em vez de tomar o lugar.
    widen(mesh.instanceMatrix, 0, mesh.instanceMatrix.array.length);
    widen(color, 0, color.array.length);
    mesh.instanceMatrix.needsUpdate = color.needsUpdate = true;
    this.alternateReady = true;
  }
  private dropAlternate() {
    if (!this.alternate) return;
    const { mesh } = this.alternate;
    this.parent.remove(mesh);
    mesh.geometry.dispose();
    retire(mesh);
    this.alternate = undefined;
  }
  standby(geo: THREE.BufferGeometry) {
    if (this.alternate?.geo !== geo) {
      this.dropAlternate();
      const mesh = this.make(this.cap, undefined, geo);
      mesh.visible = false;
      this.alternate = { geo, mesh };
      this.alternateReady = false;
    }
    this.syncAlternate(this.alternate.mesh);
    return this.alternate.mesh;
  }

  /** Troca a forma de todas as instâncias (casas na virada de era): mesma posição e mesma cor. */
  retarget(geo: THREE.BufferGeometry, sameKit = false) {
    const old = this.mesh;
    if (sameKit) {
      // Consome escritas pendentes na própria malha antes de trocá-la.
      this.flush();
      const next = this.standby(geo);
      this.alternate = { geo: this.geo, mesh: old };
      this.geo = geo;
      this.mesh = next;
      next.count = this.count;
      next.boundingSphere = old.boundingSphere;
      next.visible = old.visible;
      old.visible = false;
      return;
    }
    this.dropAlternate();
    this.geo = geo;
    this.mesh = this.make(this.cap, old.geometry.getAttribute('iColor').array as Float32Array);
    (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.boundingSphere = old.boundingSphere;
    this.parent.remove(old);
    old.geometry.dispose();
    retire(old);
    this.full = true;
  }

  private boundsDirty = false;

  /** Manda à GPU só a faixa alterada (`addUpdateRange`): refazer uma peça vizinha não reenvia o lote inteiro. */
  flush() {
    if (this.full) {
      const ic = this.mesh.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
      widen(this.mesh.instanceMatrix, 0, this.mesh.instanceMatrix.array.length);
      widen(ic, 0, ic.array.length);
      this.mesh.instanceMatrix.needsUpdate = true;
      ic.needsUpdate = true;
    } else if (this.lo < this.hi) {
      const lo = this.lo, n = this.hi - this.lo;
      const im = this.mesh.instanceMatrix, ic = this.mesh.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
      // A queda e as vizinhas podem passar por vários flush antes do mesmo desenho.
      // Só o renderizador sabe quando a faixa anterior já chegou à GPU.
      widen(im, lo * 16, n * 16);
      im.needsUpdate = true;
      widen(ic, lo * 3, n * 3);
      ic.needsUpdate = true;
    }
    this.full = false;
    this.lo = Infinity;
    this.hi = 0;
    if (!this.boundsDirty || this.count === 0) return;
    if (this.cropBox) {
      const box = this.cropBox.makeEmpty(), data = this.mesh.instanceMatrix.array;
      for (let i = 0; i < this.count * 16; i += 16) {
        if (data[i + 5] !== 0) box.expandByPoint(cropPoint.fromArray(data, i + 12));
      }
      // Margem para a vegetação baixa nos dois níveis, incluindo vento, onda e transição do zoom.
      if (!box.isEmpty()) box.expandByScalar(1.6);
    }
    this.mesh.computeBoundingSphere();
    // Folga para a árvore na divisa e para o balanço do vento, que o shader empurra para fora da esfera.
    if (this.mesh.boundingSphere) this.mesh.boundingSphere.radius += 1.6;
    this.boundsDirty = false;
  }

  dispose() {
    this.dropAlternate();
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    retire(this.mesh);
  }
}
