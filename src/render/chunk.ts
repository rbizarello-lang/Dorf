// Bloco do chão e da água de 8×8 peças (`Chunk`): recebe novas faixas e reaproveita as que as Encostas e o desfazer liberam. Saiu do
// world.ts no ponto 7 da auditoria (dezembro de 2026).
import * as THREE from 'three/webgpu';
import { efficientWater, tightBounds, tileBounds } from './boardClarity';
import { retire } from './retire';
import type { Skin } from './laying';
import { widen } from './updateRange';
import type { Lib } from './lib';
import { GROUND_COLOR_RANGE, groundAttr16, packGround, tulipAlpha, weldGround, weldTriangles, type Weld } from './groundMesh';
import type { TileBuild } from './tileBuilder';

/** Lado do bloco, em casas: o chão e a água de 8×8 peças dividem uma malha. */
export const CHUNK = 8;

export interface WaterRange {
  start: number;
  count: number;
  capacity: number;
}

type WaterSoup = Pick<TileBuild, 'water' | 'wflow' | 'wbed'>;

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
const worldBox = new THREE.Box3();

class ChunkMesh extends THREE.Mesh {
  readonly bounds: THREE.Box3 | undefined;
  private cullSphere = new THREE.Sphere();
  private readonly ranges?: Map<number, THREE.Box3>;

  constructor(material: THREE.Material, tight: boolean, byTile: boolean) {
    super(new THREE.BufferGeometry(), material);
    this.receiveShadow = true;
    if (tight) this.bounds = new THREE.Box3();
    if (tight && byTile) this.ranges = new Map();
  }

  // A chave acompanha a faixa de desenho, inclusive quando o rio ou a encosta muda de lugar no buffer.
  beginRange(start: number) {
    if (!this.ranges) return this.bounds;
    let box = this.ranges.get(start);
    if (!box) this.ranges.set(start, box = new THREE.Box3());
    return box.makeEmpty();
  }

  releaseRange(start: number) {
    this.ranges?.delete(start);
  }

  endRange(box?: THREE.Box3) {
    if (this.ranges && box && !box.isEmpty()) {
      this.bounds!.union(box);
      box.min.y -= RIPPLE_PAD;
      box.max.y += RIPPLE_PAD;
    }
    if (!this.bounds || this.bounds.isEmpty()) return;
    this.bounds.getBoundingSphere(this.cullSphere);
    this.cullSphere.radius += RIPPLE_PAD;
  }

  override intersectsFrustum(frustum: THREE.Frustum | THREE.FrustumArray) {
    if (!this.bounds || this.bounds.isEmpty()) return super.intersectsFrustum(frustum);
    // geometry.boundingSphere continua fornecendo o centro de ordenação de antes ao renderizador.
    if (!frustum.intersectsSphere(worldBounds.copy(this.cullSphere).applyMatrix4(this.matrixWorld))) return false;
    if (!this.ranges) return true;
    // Cada câmera faz seu recorte. Uma única faixa visível conserva o bloco inteiro e a ordem de desenho.
    for (const box of this.ranges.values()) {
      if (!box.isEmpty() && frustum.intersectsBox(worldBox.copy(box).applyMatrix4(this.matrixWorld))) return true;
    }
    return false;
  }
}

/** Ordem de desenho dos opacos grandes. O resto do tabuleiro (casas, copas, peça viva) fica em 0, antes deles. */
export const DRAW_ORDER = { water: 5, ground: 6, around: 10 } as const;

/** Buffers com faixas reaproveitáveis para o chão e a água de um bloco de 8×8 peças. */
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
  private wV = 0;
  private wIdx = new Uint32Array(0);
  // A faixa pública conta cantos de triângulos. Os vértices soldados ficam numa faixa exclusiva da peça.
  private waterVertices = new Map<number, { start: number; capacity: number }>();
  private freeWaterVertices: { start: number; capacity: number }[] = [];
  private centerSum = new THREE.Vector3();
  private tiles = 0;
  private freeGround: GroundSlot[] = [];
  private freeWater: WaterRange[] = [];

  constructor(lib: Pick<Lib, 'ground' | 'water'>, parent: THREE.Object3D, tight = tightBounds, private readonly indexedWater = efficientWater, byTile = tileBounds) {
    this.ground = new ChunkMesh(lib.ground, tight, byTile);
    this.water = new ChunkMesh(lib.water, tight, byTile);
    this.water.visible = false;
    // Depois das casas e das copas e antes do entorno: o chão que elas já cobriram não paga o material mais caro da cena. A água
    // vai antes do chão, que assim também não paga o leito embaixo dela.
    this.water.renderOrder = DRAW_ORDER.water;
    this.ground.renderOrder = DRAW_ORDER.ground;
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

  appendWater(b: WaterSoup, m: THREE.Matrix4): WaterRange {
    return this.appendWaterRange(b, m, this.weldWater(b));
  }

  private weldWater(b: WaterSoup) {
    return this.indexedWater ? weldTriangles(b.water, b.wflow, b.wbed, 2) : undefined;
  }

  private waterVertexStart(start: number, count: number) {
    const old = this.waterVertices.get(start);
    if (old && old.capacity >= count) return old.start;
    if (old) this.freeWaterVertices.push(old);
    const reuse = this.freeWaterVertices.findIndex((slot) => count <= slot.capacity);
    let range;
    if (reuse >= 0) {
      [range] = this.freeWaterVertices.splice(reuse, 1);
    } else {
      this.reserveWater(count, 0);
      range = { start: this.wV, capacity: count };
      this.wV += count;
    }
    this.waterVertices.set(start, range);
    return range.start;
  }

  private appendWaterRange(b: WaterSoup, m: THREE.Matrix4 | undefined, w: Weld | undefined): WaterRange {
    const start = this.wN, count = b.water.length / 3;
    if (!count) return { start, count, capacity: count };
    const reuse = this.freeWater.findIndex((slot) => count <= slot.capacity);
    if (reuse >= 0) {
      const [slot] = this.freeWater.splice(reuse, 1);
      this.writeWater(slot.start, slot.capacity, b, m, w);
      this.water.visible = true;
      return { ...slot, count };
    }
    const vertices = w?.unique ?? count;
    this.reserveWater(vertices, count);
    this.writeWater(start, count, b, m, w);
    this.wN += count;
    if (!w) this.wV += vertices;
    this.water.geometry.setDrawRange(0, this.wN);
    this.water.visible = true;
    return { start, count, capacity: count };
  }

  private reserveWater(vertices: number, count: number) {
    const growW = this.wV + vertices > this.wPos.length / 3;
    const growI = this.indexedWater && this.wN + count > this.wIdx.length;
    if (growW || growI) this.water.geometry.dispose();
    if (growW) {
      const cap = Math.max(1024, (this.wV + vertices) * 2);
      const p = new Float32Array(cap * 3);
      p.set(this.wPos.subarray(0, this.wV * 3));
      const f = new Float32Array(cap * 2);
      f.set(this.wFlow.subarray(0, this.wV * 2));
      const bd = new Float32Array(cap * 4);
      bd.set(this.wBed.subarray(0, this.wV * 4));
      this.wPos = p;
      this.wFlow = f;
      this.wBed = bd;
      this.water.geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
      this.water.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(cap * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      this.water.geometry.setAttribute('wflow', new THREE.BufferAttribute(f, 2));
      this.water.geometry.setAttribute('wbed', new THREE.BufferAttribute(bd, 4));
    }
    if (growI) {
      const ix = new Uint32Array(Math.max(1024, (this.wN + count) * 2));
      ix.set(this.wIdx.subarray(0, this.wN));
      this.wIdx = ix;
      this.water.geometry.setIndex(new THREE.BufferAttribute(ix, 1));
    }
  }

  /** A água alargada pode cortar outros triângulos do leito: troca posição, profundidade e fluxo juntos. */
  replaceWater(slot: WaterRange, b: WaterSoup, m: THREE.Matrix4) {
    this.replaceWaterRange(slot, b, m);
  }

  private replaceWaterRange(slot: WaterRange, b: WaterSoup, m?: THREE.Matrix4) {
    const w = this.weldWater(b);
    const count = b.water.length / 3;
    if (count > slot.capacity) {
      this.collapseWater(slot.start, slot.count);
      if (slot.capacity) this.freeWater.push({ ...slot });
      Object.assign(slot, this.appendWaterRange(b, m, w));
    } else {
      if (count) this.writeWater(slot.start, slot.capacity, b, m, w);
      if ((!w || !count) && count < slot.count) this.collapseWater(slot.start + count, slot.count - count);
      slot.count = count;
    }
  }

  private writeWater(start: number, capacity: number, b: WaterSoup, m: THREE.Matrix4 | undefined, w: Weld | undefined) {
    const e = m?.elements;
    const count = b.water.length / 3;
    const bounds = this.water.beginRange(start);
    const n = w?.unique ?? count;
    const vStart = w ? this.waterVertexStart(start, n) : start;
    for (let k = 0; k < n; k++) {
      const i = w ? w.first[k] : k;
      const x = b.water[i * 3], y = b.water[i * 3 + 1], z = b.water[i * 3 + 2];
      const fx = b.wflow[i * 2], fz = b.wflow[i * 2 + 1];
      const v = vStart + k;
      this.wPos[v * 3] = e ? e[0] * x + e[4] * y + e[8] * z + e[12] : x;
      this.wPos[v * 3 + 1] = e ? e[1] * x + e[5] * y + e[9] * z + e[13] : y;
      this.wPos[v * 3 + 2] = e ? e[2] * x + e[6] * y + e[10] * z + e[14] : z;
      if (bounds) bounds.expandByPoint(vertex.fromArray(this.wPos, v * 3));
      this.wFlow[v * 2] = e ? e[0] * fx + e[8] * fz : fx;
      this.wFlow[v * 2 + 1] = e ? e[2] * fx + e[10] * fz : fz;
      if (w) for (let j = 0; j < 4; j++) this.wBed[v * 4 + j] = b.wbed[i * 4 + j];
    }
    this.water.endRange(bounds);
    if (!w) this.wBed.set(b.wbed, start * 4);
    for (const [name, size] of [['position', 3], ['wflow', 2], ['wbed', 4]] as const) {
      const a = this.water.geometry.getAttribute(name) as THREE.BufferAttribute;
      a.addUpdateRange(vStart * size, n * size);
      a.needsUpdate = true;
    }
    if (w) {
      for (let i = 0; i < count; i++) this.wIdx[start + i] = vStart + w.remap[i];
      this.wIdx.fill(vStart, start + count, start + capacity);
      this.touchWaterIndex(start, capacity);
    }
  }

  private touchWaterIndex(start: number, count: number) {
    const index = this.water.geometry.index!;
    index.addUpdateRange(start, count);
    index.needsUpdate = true;
  }

  private collapseWater(start: number, count: number) {
    if (!count) return;
    this.water.releaseRange(start);
    if (this.indexedWater) {
      this.wIdx.fill(this.wIdx[start], start, start + count);
      this.touchWaterIndex(start, count);
      return;
    }
    const position = this.water.geometry.getAttribute('position') as THREE.BufferAttribute;
    // Todos os vértices da faixa antiga coincidem, sem deixar um segundo canal visível.
    this.wPos.fill(0, start * 3, (start + count) * 3);
    position.addUpdateRange(start * 3, count * 3);
    position.needsUpdate = true;
  }

  private releaseGround(slot: GroundSlot) {
    this.ground.releaseRange(slot.gStart);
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
      const corners = [i, i + 1, i + 2].map((corner) => {
        const v = this.indexedWater ? this.wIdx[corner] : corner;
        return [pos.getX(v), pos.getY(v), pos.getZ(v), bed.getW(v)].map(quant).join(',');
      });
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
    // A barca percorre os triângulos na ordem original da peça.
    if (this.indexedWater) {
      const pos = new Float32Array(count * 3), bed = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const v = this.wIdx[start + i];
        for (let j = 0; j < 3; j++) pos[i * 3 + j] = this.wPos[v * 3 + j];
        for (let j = 0; j < 4; j++) bed[i * 4 + j] = this.wBed[v * 4 + j];
      }
      return { pos, bed, start: 0, count };
    }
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
    const e = m.elements, src = b.pos, P = this.gPos, I = this.gIdx, bounds = this.ground.beginRange(slot.gStart);
    for (let k = 0; k < w.unique; k++) {
      const i = w.first[k] * 3, o = (slot.vStart + k) * 3;
      const x = src[i], y = src[i + 1], z = src[i + 2];
      P[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
      P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
      P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (bounds) bounds.expandByPoint(vertex.fromArray(P, o));
    }
    this.ground.endRange(bounds);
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
  setFlow(slot: WaterRange, b: WaterSoup, m: THREE.Matrix4) {
    if (b.wflow.length / 2 !== slot.count) return false;
    if (!slot.count) return true;
    const e = m.elements;
    const flow = this.indexedWater ? new Float32Array(slot.count * 2) : this.wFlow;
    const start = this.indexedWater ? 0 : slot.start;
    for (let i = 0; i < slot.count; i++) {
      const fx = b.wflow[i * 2], fz = b.wflow[i * 2 + 1];
      flow[(start + i) * 2] = e[0] * fx + e[8] * fz;
      flow[(start + i) * 2 + 1] = e[2] * fx + e[10] * fz;
    }
    if (this.indexedWater) {
      // O novo fluxo pode separar cantos antes idênticos. Preserve posição e leito ao refazer a soldagem.
      const { pos, bed } = this.freightWater(slot.start, slot.count);
      this.replaceWaterRange(slot, { water: pos, wflow: flow, wbed: bed });
    } else {
      const a = this.water.geometry.getAttribute('wflow') as THREE.BufferAttribute;
      a.addUpdateRange(slot.start * 2, slot.count * 2);
      a.needsUpdate = true;
    }
    return true;
  }

  /** O chão de uma peça assentada, para a via em obra (`laying.ts`). Os vetores são relidos a cada vez: o bloco cresce no meio da obra. */
  groundSkin(slot: GroundSlot): Skin {
    return {
      arrays: () => ({ pos: this.gPos, col: this.gCol, spl: this.gSpl }),
      at: (corner) => this.gIdx[slot.gStart + corner],
      touch: (from, n) => this.touchMesh(this.ground, [['position', 3], ['color', 4], ['splat', 4]], from, n),
    };
  }

  waterSkin(slot: WaterRange): Skin {
    return {
      arrays: () => ({ pos: this.wPos, bed: this.wBed }),
      at: (corner) => (this.indexedWater ? this.wIdx[slot.start + corner] : slot.start + corner),
      touch: (from, n) => this.touchMesh(this.water, [['position', 3], ['wbed', 4]], from, n),
    };
  }

  private touchMesh(mesh: ChunkMesh, attrs: readonly (readonly [string, number])[], from: number, n: number) {
    for (const [name, size] of attrs) {
      const a = mesh.geometry.getAttribute(name) as THREE.BufferAttribute;
      widen(a, from * size, n * size);
      a.needsUpdate = true;
    }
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
