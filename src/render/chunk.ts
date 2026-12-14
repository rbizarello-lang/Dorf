// Bloco do chão e da água de 8×8 peças (`Chunk`): só cresce, salvo a troca de trecho das Encostas (invariante 10). Saiu do
// world.ts no ponto 7 da auditoria (dezembro de 2026).
import * as THREE from 'three/webgpu';
import { tightBounds } from './boardClarity';
import { retire } from './retire';
import type { Lib } from './lib';
import { GROUND_COLOR_RANGE, groundAttr16, packGround, tulipAlpha, weldGround, type Weld } from './groundMesh';
import type { TileBuild } from './tileBuilder';

/** Lado do bloco, em casas: o chão e a água de 8×8 peças dividem uma malha. */
export const CHUNK = 8;

export interface WaterRange {
  start: number;
  count: number;
  capacity: number;
}

/** Lugar do chão de uma peça no bloco: faixa de índices (`gStart`, `gCount`) e de vértices únicos (`vStart`, `vCount`); as contagens são a capacidade. */
export interface GroundSlot {
  gStart: number;
  gCount: number;
  vStart: number;
  vCount: number;
}

// A onda desloca o chão e a água em y: 0,042 × a força máxima de 2,2 (materiais e World.ripple).
const RIPPLE_PAD = 0.1;
const vertex = new THREE.Vector3();
const worldBounds = new THREE.Sphere();

class ChunkMesh extends THREE.Mesh {
  readonly bounds: THREE.Box3 | undefined;
  private cullSphere = new THREE.Sphere();

  constructor(material: THREE.Material, tight: boolean) {
    super(new THREE.BufferGeometry(), material);
    this.receiveShadow = true;
    if (tight) this.bounds = new THREE.Box3();
  }

  updateCullSphere() {
    if (!this.bounds || this.bounds.isEmpty()) return;
    this.bounds.getBoundingSphere(this.cullSphere);
    this.cullSphere.radius += RIPPLE_PAD;
  }

  override intersectsFrustum(frustum: THREE.Frustum | THREE.FrustumArray) {
    if (!this.bounds || this.bounds.isEmpty()) return super.intersectsFrustum(frustum);
    // geometry.boundingSphere continua fornecendo o centro de ordenação de antes ao renderizador.
    return frustum.intersectsSphere(worldBounds.copy(this.cullSphere).applyMatrix4(this.matrixWorld));
  }
}

/** Buffer de vértices "somente acrescenta" para o chão e a água de um bloco de 8×8 peças. */
export class Chunk {
  readonly ground: ChunkMesh;
  readonly water: ChunkMesh;
  // Chão (O1): vértices soldados com índice, cor e pesos em 16 bits normalizados (`groundMesh.ts`). Com triângulos soltos em float32
  // o chão de 300 peças ocupava 77 MB, mais a cópia da GPU.
  private gPos = new Float32Array(0);
  private gCol = new Uint16Array(0);
  private gSpl = new Uint16Array(0);
  private gIdx = new Uint32Array(0);
  private wPos = new Float32Array(0);
  private wFlow = new Float32Array(0);
  private wBed = new Float32Array(0);
  /** Vértices e índices do chão em uso (o que passa disso é folga dos vetores). */
  private gN = 0;
  private iN = 0;
  private wN = 0;
  private centerSum = new THREE.Vector3();
  private tiles = 0;
  private freeGround: GroundSlot[] = [];
  private freeWater: WaterRange[] = [];

  constructor(lib: Pick<Lib, 'ground' | 'water'>, parent: THREE.Object3D, tight = tightBounds) {
    this.ground = new ChunkMesh(lib.ground, tight);
    this.water = new ChunkMesh(lib.water, tight);
    this.water.visible = false;
    parent.add(this.ground, this.water);
  }

  append(b: TileBuild, m: THREE.Matrix4): WaterRange & GroundSlot {
    const e = m.elements;
    const ground = this.appendGround(b, m);
    const water = this.appendWater(b, m);
    // Esfera de ordenação, também usada para recorte quando o ensaio está desligado.
    this.centerSum.x += e[12];
    this.centerSum.z += e[14];
    this.tiles++;
    const c = this.centerSum.clone().multiplyScalar(1 / this.tiles);
    const radius = CHUNK * 1.9 + 1.5;
    for (const g of [this.ground.geometry, this.water.geometry]) g.boundingSphere = new THREE.Sphere(c, radius);
    return { ...water, ...ground };
  }

  /** Esvazia as faixas da peça desfeita e deixa o espaço para as próximas peças do bloco. */
  remove(ground: GroundSlot, water: WaterRange | undefined, x: number, z: number) {
    this.releaseGround(ground);
    if (water) {
      this.collapseWater(water.start, water.count);
      this.freeWater.push(water);
      this.water.visible = this.freeWater.reduce((free, slot) => free + slot.capacity, 0) < this.wN;
    }
    this.centerSum.x -= x;
    this.centerSum.z -= z;
    return --this.tiles;
  }

  /**
   * Garante lugar para mais `v` vértices e `i` índices no fim do chão. O vetor cresce 1,5× (com 2× a folga média era 29% da memória
   * do chão). Quem cresce troca de atributo, e a geometria inteira vai de novo à GPU; devolve true nesse caso.
   */
  private reserveGround(v: number, i: number) {
    const needV = this.gN + v, needI = this.iN + i;
    const growV = needV > this.gPos.length / 3, growI = needI > this.gIdx.length;
    if (!growV && !growI) return false;
    const geo = this.ground.geometry;
    geo.dispose();
    if (growV) {
      const cap = Math.max(2048, Math.ceil(needV * 1.5));
      const p = new Float32Array(cap * 3);
      p.set(this.gPos.subarray(0, this.gN * 3));
      const c = new Uint16Array(cap * 4);
      c.set(this.gCol.subarray(0, this.gN * 4));
      const sp = new Uint16Array(cap * 4);
      sp.set(this.gSpl.subarray(0, this.gN * 4));
      this.gPos = p;
      this.gCol = c;
      this.gSpl = sp;
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      geo.setAttribute('color', groundAttr16(c));
      geo.setAttribute('splat', groundAttr16(sp));
    }
    if (growI) {
      const ix = new Uint32Array(Math.max(4096, Math.ceil(needI * 1.5)));
      ix.set(this.gIdx.subarray(0, this.iN));
      this.gIdx = ix;
      geo.setIndex(new THREE.BufferAttribute(ix, 1));
    }
    return true;
  }

  /** Troca só a floração das tulipas (o alfa da cor) do chão de uma peça: o estágio da Paisagem viva mudou e a forma não. */
  setTulipStage(slot: GroundSlot, stage: number) {
    const a = tulipAlpha(stage);
    for (let k = slot.vStart; k < slot.vStart + slot.vCount; k++) this.gCol[k * 4 + 3] = a;
    const attr = this.ground.geometry.getAttribute('color') as THREE.BufferAttribute;
    attr.addUpdateRange(slot.vStart * 4, slot.vCount * 4);
    attr.needsUpdate = true;
  }

  /** Solda o chão da peça e o põe no fim do bloco. */
  private appendGround(b: TileBuild, m: THREE.Matrix4, w = weldGround(b)): GroundSlot {
    const reuse = this.freeGround.findIndex((slot) => w.n <= slot.gCount && w.unique <= slot.vCount);
    if (reuse >= 0) {
      const [slot] = this.freeGround.splice(reuse, 1);
      this.writeGround(slot, b, m, w);
      return slot;
    }
    const full = this.reserveGround(w.unique, w.n);
    const slot = { gStart: this.iN, gCount: w.n, vStart: this.gN, vCount: w.unique };
    this.gN += w.unique;
    this.iN += w.n;
    this.writeGround(slot, b, m, w, full);
    this.ground.geometry.setDrawRange(0, this.iN);
    return slot;
  }

  appendWater(b: TileBuild, m: THREE.Matrix4): WaterRange {
    const start = this.wN, count = b.water.length / 3;
    if (!count) return { start, count, capacity: count };
    const reuse = this.freeWater.findIndex((slot) => count <= slot.capacity);
    if (reuse >= 0) {
      const [slot] = this.freeWater.splice(reuse, 1);
      this.writeWater(slot.start, b, m);
      this.water.visible = true;
      return { ...slot, count };
    }
    const end = start + count;
    const growW = end > this.wPos.length / 3;
    if (growW) {
      const cap = Math.max(1024, (end) * 2);
      const p = new Float32Array(cap * 3);
      p.set(this.wPos.subarray(0, this.wN * 3));
      const f = new Float32Array(cap * 2);
      f.set(this.wFlow.subarray(0, this.wN * 2));
      const bd = new Float32Array(cap * 4);
      bd.set(this.wBed.subarray(0, this.wN * 4));
      this.wPos = p;
      this.wFlow = f;
      this.wBed = bd;
      this.water.geometry.dispose();
      this.water.geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.water.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cap * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      this.water.geometry.setAttribute('wflow', new THREE.BufferAttribute(f, 2));
      this.water.geometry.setAttribute('wbed', new THREE.BufferAttribute(bd, 4));
    }
    this.writeWater(start, b, m);
    this.wN = end;
    this.water.geometry.setDrawRange(0, this.wN);
    this.water.visible = true;
    return { start, count, capacity: count };
  }

  /** A água alargada pode cortar outros triângulos do leito: troca posição, profundidade e fluxo juntos. */
  replaceWater(slot: WaterRange, b: TileBuild, m: THREE.Matrix4) {
    const count = b.water.length / 3;
    if (count > slot.capacity) {
      this.collapseWater(slot.start, slot.count);
      this.freeWater.push({ ...slot });
      Object.assign(slot, this.appendWater(b, m));
    } else {
      if (count) this.writeWater(slot.start, b, m);
      if (count < slot.count) this.collapseWater(slot.start + count, slot.count - count);
      slot.count = count;
    }
  }

  private writeWater(start: number, b: TileBuild, m: THREE.Matrix4) {
    const e = m.elements;
    const count = b.water.length / 3;
    const bounds = this.water.bounds;
    for (let i = 0; i < count; i++) {
      const x = b.water[i * 3], y = b.water[i * 3 + 1], z = b.water[i * 3 + 2];
      const fx = b.wflow[i * 2], fz = b.wflow[i * 2 + 1];
      const v = start + i;
      this.wPos[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
      this.wPos[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      this.wPos[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (bounds) bounds.expandByPoint(vertex.fromArray(this.wPos, v * 3));
      this.wFlow[v * 2] = e[0] * fx + e[8] * fz;
      this.wFlow[v * 2 + 1] = e[2] * fx + e[10] * fz;
    }
    this.water.updateCullSphere();
    this.wBed.set(b.wbed, start * 4);
    for (const [name, size] of [['position', 3], ['wflow', 2], ['wbed', 4]] as const) {
      const a = this.water.geometry.getAttribute(name) as THREE.BufferAttribute;
      a.addUpdateRange(start * size, count * size);
      a.needsUpdate = true;
    }
  }

  private collapseWater(start: number, count: number) {
    if (!count) return;
    const position = this.water.geometry.getAttribute('position') as THREE.BufferAttribute;
    // Todos os vértices da faixa antiga coincidem, sem deixar um segundo canal visível.
    this.wPos.fill(0, start * 3, (start + count) * 3);
    position.addUpdateRange(start * 3, count * 3);
    position.needsUpdate = true;
  }

  private releaseGround(slot: GroundSlot) {
    this.gIdx.fill(slot.vStart, slot.gStart, slot.gStart + slot.gCount);
    this.touchIndex(slot.gStart, slot.gCount);
    this.freeGround.push({ gStart: slot.gStart, gCount: slot.gCount, vStart: slot.vStart, vCount: slot.vCount });
  }

  waterDigest(start: number, count: number) {
    const pos = this.water.geometry.getAttribute('position');
    const bed = this.water.geometry.getAttribute('wbed');
    const quant = (v: number) => String(Math.round(v * 10000));
    const triangles: string[] = [];
    for (let i = start; i < start + count; i += 3) {
      const corners = [i, i + 1, i + 2].map((v) => [pos.getX(v), pos.getY(v), pos.getZ(v), bed.getW(v)].map(quant).join(','));
      corners.sort();
      if (corners[0] !== corners[2]) triangles.push(corners.join('/'));
    }
    let hash = 2166136261;
    for (const tri of triangles.sort()) {
      for (let i = 0; i < tri.length; i++) hash = Math.imul(hash ^ tri.charCodeAt(i), 16777619);
      hash = Math.imul(hash ^ 124, 16777619);
    }
    return `${triangles.length}:${(hash >>> 0).toString(16)}`;
  }

  freightWater(start: number, count: number, snapshot = false) {
    // A fila das Encostas (e, com a Viva ligada, o canal vivo) pode reescrever ou realocar a faixa enquanto a barca calcula o caminho, em vários quadros.
    if (snapshot) return { pos: this.wPos.slice(start * 3, (start + count) * 3), bed: this.wBed.slice(start * 4, (start + count) * 4), start: 0, count };
    return { pos: this.wPos, bed: this.wBed, start, count };
  }

  /** Impressão digital do chão de uma peça (triângulos com área, somas arredondadas de posição e cor): conferência de cena, sem ordem. */
  groundDigest(start: number, count: number) {
    let tris = 0;
    const sum = [0, 0, 0, 0, 0, 0];
    const P = this.gPos, C = this.gCol, I = this.gIdx;
    for (let t = start; t < start + count; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      if (P[a] === P[b] && P[a + 1] === P[b + 1] && P[a + 2] === P[b + 2] && P[a] === P[c] && P[a + 1] === P[c + 1] && P[a + 2] === P[c + 2]) continue;
      tris++;
      for (let k = 0; k < 3; k++) {
        const v = I[t + k];
        for (let j = 0; j < 3; j++) {
          sum[j] += P[v * 3 + j];
          sum[3 + j] += (C[v * 4 + j] * GROUND_COLOR_RANGE) / 65535;
        }
      }
    }
    return `${tris}:${sum.map((x) => (Math.round(x * 100) / 100 || 0).toFixed(2)).join(',')}`;
  }

  /**
   * Escreve o chão da peça `b` (matriz `m`, já soldado em `w`) no lugar `slot`: os vértices únicos a partir de `vStart` e os índices
   * a partir de `gStart`. Os índices que sobram da faixa apontam todos para o mesmo vértice (triângulos sem área, que nada desenha).
   * Avisa a GPU só dessas faixas, ou do vetor inteiro com `full` (a geometria acabou de crescer).
   */
  private writeGround(slot: GroundSlot, b: TileBuild, m: THREE.Matrix4, w: Weld, full = false) {
    const e = m.elements, src = b.pos, P = this.gPos, I = this.gIdx, bounds = this.ground.bounds;
    for (let k = 0; k < w.unique; k++) {
      const i = w.first[k] * 3, o = (slot.vStart + k) * 3;
      const x = src[i], y = src[i + 1], z = src[i + 2];
      P[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (bounds) bounds.expandByPoint(vertex.fromArray(P, o));
    }
    this.ground.updateCullSphere();
    packGround(b, w, this.gCol, this.gSpl, slot.vStart);
    // A retirada de um talude encurta a malha. Preserve o estágio em toda a faixa reservada, como em setTulipStage.
    if (b.tulipStage !== undefined && w.unique < slot.vCount) {
      const alpha = tulipAlpha(b.tulipStage);
      for (let k = w.unique; k < slot.vCount; k++) this.gCol[(slot.vStart + k) * 4 + 3] = alpha;
    }
    for (let i = 0; i < w.n; i++) I[slot.gStart + i] = slot.vStart + w.remap[i];
    I.fill(slot.vStart, slot.gStart + w.n, slot.gStart + slot.gCount);
    const geo = this.ground.geometry;
    for (const [name, size] of [['position', 3], ['color', 4], ['splat', 4]] as const) {
      const a = geo.getAttribute(name) as THREE.BufferAttribute;
      if (full) a.clearUpdateRanges();
      else a.addUpdateRange(slot.vStart * size, (name === 'color' && b.tulipStage !== undefined ? slot.vCount : w.unique) * size);
      a.needsUpdate = true;
    }
    this.touchIndex(slot.gStart, slot.gCount, full);
  }

  private touchIndex(at: number, n: number, full = false) {
    const ix = this.ground.geometry.index!;
    if (full) ix.clearUpdateRanges();
    else ix.addUpdateRange(at, n);
    ix.needsUpdate = true;
  }

  /**
   * Refaz o chão de uma peça já assentada (a encosta mudou porque uma vizinha encaixou). A água não muda. Se a malha nova cabe no
   * lugar da antiga (em vértices únicos e em índices), escreve ali e deixa o resto sem área; se não cabe, vai para o fim do bloco e a
   * antiga fica sem área (o buffer só cresce, como antes; cada peça é refeita no máximo uma vez por encaixe vizinho). `gCount` e
   * `vCount` são a capacidade da faixa, não o que está em uso.
   */
  replaceGround(slot: GroundSlot, b: TileBuild, m: THREE.Matrix4) {
    const w = weldGround(b);
    if (w.n <= slot.gCount && w.unique <= slot.vCount) {
      this.writeGround(slot, b, m, w);
      return;
    }
    this.releaseGround(slot);
    Object.assign(slot, this.appendGround(b, m, w));
  }

  /** Reescreve a correnteza de uma peça já assentada (mesma malha de água, outro sentido): a água parada passa a correr, ou o contrário. */
  setFlow(slot: { start: number; count: number }, b: TileBuild, m: THREE.Matrix4) {
    if (b.wflow.length / 2 !== slot.count) return false;
    const e = m.elements;
    for (let i = 0; i < slot.count; i++) {
      const fx = b.wflow[i * 2], fz = b.wflow[i * 2 + 1];
      this.wFlow[(slot.start + i) * 2] = e[0] * fx + e[8] * fz;
      this.wFlow[(slot.start + i) * 2 + 1] = e[2] * fx + e[10] * fz;
    }
    const a = this.water.geometry.getAttribute('wflow') as THREE.BufferAttribute;
    a.addUpdateRange(slot.start * 2, slot.count * 2);
    a.needsUpdate = true;
    return true;
  }

  triangles() {
    return (this.iN + this.wN) / 3;
  }

  /** Bytes dos vetores do chão em uso e reservados, e quantos vértices a soldagem deixou: medida da memória (`World.groundMemory`). */
  groundBytes() {
    return { used: this.gN * 28 + this.iN * 4, reserved: this.gPos.byteLength + this.gCol.byteLength + this.gSpl.byteLength + this.gIdx.byteLength, vertices: this.gN, indices: this.iN };
  }

  /**
   * Solta o bloco. Descartar só a geometria não basta: no three r186 o objeto de desenho de cada malha fica preso por um ouvinte no
   * material, e o material do chão e o da água duram a sessão. Sem o `dispose` da malha, cada reconstrução do mapa (partida nova,
   * desfazer, troca de tema) deixava para trás os blocos antigos com os vetores deles (uns 5 MB por vez com 60 peças). O `dispose`
   * é adiado (`retire`) para os blocos novos não terem de compilar os mesmos shaders de novo.
   */
  dispose(parent: THREE.Object3D) {
    parent.remove(this.ground, this.water);
    this.ground.geometry.dispose();
    this.water.geometry.dispose();
    retire(this.ground);
    retire(this.water);
  }
}
