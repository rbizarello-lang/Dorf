// Cordilheira do entorno (`Theme.relief.range`): os maciços grandes em volta do tabuleiro. Onde fica cada um e de que tamanho pode
// ser é conta pura (`core/ranges.ts`: grade da semente, lei do pé e lei da vista); aqui ficam o molde facetado, os lotes
// instanciados (um por molde, +3 draw calls) e a animação de recuar quando o tabuleiro cresce. Só aparência.
import * as THREE from 'three/webgpu';
import { RANGE_FOOT_SIGHT, RANGE_SIGHT, rangeSites, type RangeSite, type RangeSpec } from '../core/ranges';
import { mulberry32 } from '../core/rng';
import { makeRangeMaterial } from './materials';

/** Moldes diferentes de maciço (cada um é um lote). */
const KINDS = 3;
/** Divisões da grade do molde por lado: cheia (~170 triângulos) e leve (~60, Baixa e Média). */
const CELLS = 11;
const CELLS_LIGHT = 7;
/** Segundos para o maciço chegar ao tamanho novo (a serra recua devagar, não pisca). */
const EASE = 0.9;
/** Folga entre a câmera e a encosta: o maciço em que a câmera entraria baixa até ficar este tanto abaixo dela. */
const CAM_CLEAR = 1.4;

interface Summit {
  x: number;
  z: number;
  r: number;
  h: number;
  lobes: number;
  phase: number;
}

/**
 * Molde de um maciço na medida 1 (pegada de raio 1, cume principal de altura 1): um campo de alturas facetado, união de um cume
 * principal e de dois ou três ombros ao longo de uma linha de cumeada, cada um com cristas e grotas (o raio do cone varia com o
 * ângulo em dente de serra). Um campo só, e não cones que se atravessam: os cumes ficam ligados por selas, como numa serra de
 * verdade. A cor do vértice é só o tom da faceta (o material põe mata, pasto, rocha e neve pela cota do mundo).
 */
function massifGeometry(kind: number, cells: number): THREE.BufferGeometry {
  const rng = mulberry32(0x5e22a1 + kind * 7919);
  const axis = rng() * Math.PI;
  const ax = Math.cos(axis), az = Math.sin(axis);
  const summits: Summit[] = [{ x: (rng() - 0.5) * 0.1, z: (rng() - 0.5) * 0.1, r: 0.78, h: 1, lobes: 5 + (kind % 2), phase: rng() * 6.28 }];
  const extra = 2 + (kind % 2);
  for (let k = 0; k < extra; k++) {
    // Ombros alternados dos dois lados do cume, cada vez mais longe e mais baixos, um pouco fora da linha.
    const side = k % 2 ? -1 : 1;
    const t = side * (0.3 + 0.12 * k + rng() * 0.1);
    const off = (rng() - 0.5) * 0.26;
    const x = ax * t - az * off, z = az * t + ax * off;
    const r = Math.min(0.5 - 0.05 * k + rng() * 0.08, 0.95 - Math.hypot(x, z)) / 1.18;
    summits.push({ x, z, r, h: 0.74 - 0.12 * k + rng() * 0.1, lobes: 4 + Math.floor(rng() * 3), phase: rng() * 6.28 });
  }
  const height = (x: number, z: number) => {
    let best = 0;
    for (const s of summits) {
      const dx = x - s.x, dz = z - s.z;
      const turn = (Math.atan2(dz, dx) * s.lobes) / (Math.PI * 2) + s.phase;
      // Dente de serra: 1 na crista, 0 na grota.
      const ridge = Math.abs(2 * (turn - Math.floor(turn)) - 1);
      const t = Math.hypot(dx, dz) / (s.r * (0.82 + 0.36 * ridge));
      // Encosta côncava (mais em pé perto do cume, deitada no pé) e a crista um pouco mais alta que a grota.
      if (t < 1) best = Math.max(best, s.h * Math.pow(1 - t, 1.28) * (0.9 + 0.1 * ridge));
    }
    return best;
  };
  // Grade triangular (linhas alternadas deslocadas meio passo), com cada nó sorteado em até 28% do passo.
  const step = 2 / cells, rows = Math.ceil(2 / (step * 0.866)) + 1, cols = cells + 2;
  const node: [number, number, number][] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = -1 - step * 0.5 + (i + (j & 1) * 0.5 + (rng() - 0.5) * 0.56) * step;
      const z = -1 + (j + (rng() - 0.5) * 0.56) * step * 0.866;
      node.push([x, 0, z]);
    }
  }
  // O nó mais perto de cada cume vai para o cume: a ponta existe na malha.
  for (const s of summits) {
    let near = 0, nd = Infinity;
    node.forEach((n, k) => {
      const d = Math.hypot(n[0] - s.x, n[2] - s.z);
      if (d < nd) {
        nd = d;
        near = k;
      }
    });
    node[near][0] = s.x;
    node[near][2] = s.z;
  }
  for (const n of node) {
    const h = height(n[0], n[2]);
    // Fora do maciço o nó afunda um pouco: a encosta entra no chão do vale em vez de acabar numa quina no ar.
    n[1] = h > 0 ? h : -0.035;
  }
  const pos: number[] = [], col: number[] = [];
  const tri = (a: number, b: number, c: number) => {
    const A = node[a], B = node[b], C = node[c];
    if (Math.max(A[1], B[1], C[1]) <= 0) return;
    const ux = B[0] - A[0], uz = B[2] - A[2];
    const vx = C[0] - A[0], vz = C[2] - A[2];
    // Face para cima: o y da normal (u × v) positivo.
    const order = uz * vx - ux * vz >= 0 ? [A, B, C] : [A, C, B];
    const tone = 0.86 + rng() * 0.26;
    for (const p of order) {
      pos.push(p[0], p[1], p[2]);
      col.push(tone, tone * (0.98 + rng() * 0.04), tone);
    }
  };
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i + 1 < cols; i++) {
      const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1;
      if (j & 1) {
        tri(a, b, d);
        tri(a, d, c);
      } else {
        tri(a, b, c);
        tri(b, d, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  return g;
}

interface Item {
  site: RangeSite;
  /** Distância do centro do maciço ao centro da peça mais próxima. */
  d: number;
  /** Tamanho (0 a 1) que as leis do tabuleiro permitem e o desenhado agora (que ainda passa pelo limite da câmera). */
  rule: number;
  now: number;
  /** Marca de varredura do `sync`: quem não reaparece na lista encolhe até sumir. */
  seen: boolean;
}

/** O que a câmera pede: onde ela está e para onde olha no chão. */
interface RangeView {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
}

export class RangeLayer {
  readonly group = new THREE.Group();
  private readonly mat = makeRangeMaterial();
  private meshes: THREE.InstancedMesh[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private items = new Map<string, Item>();
  private spec: RangeSpec | null = null;
  private light = false;
  private baseY = 0;
  private cap = 0;
  private dirty = true;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.group.visible = false;
  }

  /** Liga com as medidas do tema (null = o tema não tem cordilheira) e escolhe o molde cheio ou o leve. */
  configure(spec: RangeSpec | null, light: boolean) {
    if (light !== this.light && this.geos.length) this.drop();
    this.light = light;
    this.spec = spec;
    this.group.visible = !!spec;
    if (!spec) {
      this.items.clear();
      for (const m of this.meshes) m.count = 0;
    }
  }

  get on() {
    return !!this.spec;
  }

  private drop() {
    for (const m of this.meshes) {
      this.group.remove(m);
      m.dispose();
    }
    for (const g of this.geos) g.dispose();
    this.meshes = [];
    this.geos = [];
    this.cap = 0;
  }

  private ensure(n: number) {
    if (!this.geos.length) for (let k = 0; k < KINDS; k++) this.geos.push(massifGeometry(k, this.light ? CELLS_LIGHT : CELLS));
    if (n <= this.cap && this.meshes.length) return;
    for (const m of this.meshes) {
      this.group.remove(m);
      m.dispose();
    }
    this.cap = Math.max(64, Math.ceil(n * 1.5));
    this.meshes = this.geos.map((g) => {
      const m = new THREE.InstancedMesh(g, this.mat, this.cap);
      m.count = 0;
      // Não faz sombra (cobriria o tabuleiro inteiro) e não é recortado: os maciços cercam a câmera por todos os lados.
      m.castShadow = false;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
      return m;
    });
    this.dirty = true;
  }

  /**
   * Refaz a lista de maciços para o conjunto de peças (do zero: a resposta não depende da ordem das jogadas). Com `instant`
   * (partida refeita, troca de tema) cada um já sai no tamanho final; senão cresce ou recua aos poucos em `update`.
   */
  sync(seed: number, tiles: Iterable<{ q: number; r: number }>, baseY: number, instant: boolean) {
    if (!this.spec) return;
    this.baseY = baseY;
    for (const it of this.items.values()) it.seen = false;
    const list = rangeSites(seed, tiles, this.spec);
    for (const { site, d, scale } of list) {
      const key = site.i + ',' + site.j;
      const it = this.items.get(key);
      if (it) {
        it.rule = scale;
        it.d = d;
        it.seen = true;
        if (instant) it.now = scale;
      } else this.items.set(key, { site, d, rule: scale, now: instant ? scale : 0, seen: true });
    }
    for (const [key, it] of this.items) {
      if (it.seen) continue;
      // Saiu da lista (o tabuleiro chegou perto demais ou a partida mudou): encolhe até sumir.
      it.rule = 0;
      if (instant) this.items.delete(key);
    }
    this.ensure(this.items.size);
    this.dirty = true;
  }

  /**
   * Quanto a câmera ainda deixa do maciço (0 a 1 do tamanho de regra). As leis de `core/ranges.ts` valem para a inclinação mais
   * baixa da curva do zoom; quem inclina a câmera mais que isso à mão olharia através dos maciços do lado de cá, e uma câmera baixa
   * poderia entrar numa encosta. Então o maciço entre a câmera e o tabuleiro baixa até a linha de vista real, e o que está debaixo
   * da câmera baixa até ficar `CAM_CLEAR` abaixo dela.
   */
  private viewLimit(it: Item, view: RangeView): number {
    const { site } = it;
    const h = site.h * it.rule;
    if (h <= 0) return 1;
    let k = 1;
    const cx = view.x - site.x, cz = view.z - site.z;
    const dc = Math.hypot(cx, cz), r = site.r * it.rule;
    if (dc < r) k = Math.min(k, Math.max(0, view.y - this.baseY - CAM_CLEAR) / (1 - dc / r) / h);
    // Do lado de cá do alvo: o raio da câmera até a borda protegida do tabuleiro passa por cima do cume?
    const tx = view.tx - site.x, tz = view.tz - site.z;
    const side = (cx * tx + cz * tz) / Math.max(1e-6, dc * Math.hypot(tx, tz));
    if (side < 0.2) {
      const reach = Math.max(0.5, it.d - RANGE_FOOT_SIGHT);
      const slope = Math.max(0, view.y - this.baseY) / Math.max(1, dc + reach);
      if (slope < RANGE_SIGHT) {
        const w = Math.min(1, (0.2 - side) / 0.5);
        k = Math.min(k, 1 - w * (1 - (slope * reach) / h));
      }
    }
    return Math.max(0, Math.min(1, k));
  }

  /** Anda os tamanhos (pelo `dt` do mundo) e regrava as matrizes quando algo mudou. */
  update(dt: number, view: RangeView | null) {
    if (!this.spec || !this.meshes.length) return;
    const step = dt > 0 ? Math.min(1, dt / EASE) : 0;
    let moved = this.dirty;
    for (const [key, it] of this.items) {
      const goal = it.rule * (view ? this.viewLimit(it, view) : 1);
      if (Math.abs(goal - it.now) > 1e-4) {
        it.now = step > 0 ? it.now + (goal - it.now) * Math.min(1, step * 3) : it.now;
        if (Math.abs(goal - it.now) < 2e-3) it.now = goal;
        moved = true;
      }
      if (it.rule === 0 && it.now < 0.02) {
        this.items.delete(key);
        moved = true;
      }
    }
    if (!moved) return;
    this.dirty = false;
    const n = new Array<number>(this.meshes.length).fill(0);
    for (const it of this.items.values()) {
      if (it.now <= 0) continue;
      const { site } = it;
      const mesh = this.meshes[site.kind % this.meshes.length];
      const k = site.kind % this.meshes.length;
      this.q.setFromAxisAngle(this.up, site.ry);
      this.v.set(site.x, this.baseY, site.z);
      this.s.set(site.r * it.now, site.h * it.now, site.r * it.now);
      mesh.setMatrixAt(n[k]++, this.m4.compose(this.v, this.q, this.s));
    }
    this.meshes.forEach((m, k) => {
      m.count = n[k];
      m.instanceMatrix.needsUpdate = true;
    });
  }

  /** Para as estatísticas e os testes de cena: maciços à vista, triângulos e o maior cume desenhado. */
  stats() {
    let shown = 0, tris = 0, top = 0;
    for (const it of this.items.values()) {
      if (it.now <= 0) continue;
      shown++;
      tris += (this.geos[it.site.kind % KINDS]?.getAttribute('position').count ?? 0) / 3;
      top = Math.max(top, it.site.h * it.now);
    }
    return { on: this.on, shown, tris, top: Math.round(top * 100) / 100, draws: this.meshes.filter((m) => m.count > 0).length };
  }
}
