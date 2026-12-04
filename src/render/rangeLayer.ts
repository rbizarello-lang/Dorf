// Cordilheira do entorno (`Theme.relief.range`): os maciços grandes em volta do tabuleiro. Onde fica cada um e de que tamanho pode
// ser é conta pura (`core/ranges.ts`: grade da semente, lei do pé e lei da vista); aqui ficam o molde facetado, os lotes
// instanciados (um por molde, +3 draw calls) e a animação de recuar quando o tabuleiro cresce. Só aparência.
import * as THREE from 'three/webgpu';
import { MASSIF_CELLS, MASSIF_CELLS_LIGHT, MASSIF_KINDS, massifMould, type MassifForm } from '../core/massif';
import { RANGE_FOOT_SIGHT, RANGE_SIGHT, rangeCrown, rangeSites, rangeTop, type RangeSite, type RangeSpec } from '../core/ranges';
import { makeRangeMaterial } from './materials';

/** Segundos para o maciço chegar ao tamanho novo (a serra recua devagar, não pisca). */
const EASE = 0.9;
/** Folga entre a câmera e a encosta: o maciço em que a câmera entraria baixa até ficar este tanto abaixo dela. */
const CAM_CLEAR = 1.4;

/** O molde de `core/massif.ts` como geometria (triângulos soltos, com a normal suave do campo; o material junta a da faceta). */
function massifGeometry(form: MassifForm, kind: number, cells: number): THREE.BufferGeometry {
  const { pos, col, nrm } = massifMould(form, kind, cells);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}

interface Item {
  site: RangeSite;
  /** Distância do centro do maciço ao centro da peça mais próxima. */
  d: number;
  /** Tamanho (0 a 1) que as leis do tabuleiro permitem e o que já cresceu ou recuou até agora (anda pelo `dt` do mundo). */
  rule: number;
  grow: number;
  /** Quanto a câmera deixa do maciço (0 a 1, anda pelo tempo real); -1 = ainda não medido, entra já no valor certo. */
  look: number;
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
  /** De que mundo são os `items`: a semente e as medidas do tema. Mudou, a lista recomeça do zero (a grade é outra). */
  private world = '';
  /** As formas dos moldes que estão nas geometrias (`forms`). */
  private shapes = '';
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

  /** As formas dos moldes do tema, na ordem dos lotes: os gigantes, se houver, ficam com o último. */
  private static forms(spec: RangeSpec | null): string {
    if (!spec) return '';
    return Array.from({ length: MASSIF_KINDS }, (_, k) => (spec.giant && k === MASSIF_KINDS - 1 ? spec.giant.form : spec.form)).join(' ');
  }

  /** Liga com as medidas do tema (null = o tema não tem cordilheira) e escolhe o molde cheio ou o leve. */
  configure(spec: RangeSpec | null, light: boolean) {
    // Outro molde (qualidade) ou outra forma (tema): as geometrias e os lotes são refeitos na próxima sincronia.
    const forms = RangeLayer.forms(spec);
    if ((light !== this.light || (spec && forms !== this.shapes)) && this.geos.length) this.drop();
    if (spec) this.shapes = forms;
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
    if (!this.geos.length) {
      const forms = this.shapes.split(' ') as MassifForm[];
      for (let k = 0; k < MASSIF_KINDS; k++) this.geos.push(massifGeometry(forms[k], k, this.light ? MASSIF_CELLS_LIGHT : MASSIF_CELLS));
    }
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
    // Outra semente ou outras medidas: a casa (i, j) da grade guarda outro maciço. Nada do que estava desenhado serve.
    const g = this.spec.giant;
    const world = [seed, this.spec.height, this.spec.density, this.spec.spread, this.shapes, g?.scale ?? 1, g?.share ?? 0].join(' ');
    if (world !== this.world) {
      this.world = world;
      this.items.clear();
    }
    for (const it of this.items.values()) it.seen = false;
    const list = rangeSites(seed, tiles, this.spec);
    for (const { site, d, scale } of list) {
      const key = site.i + ',' + site.j;
      const it = this.items.get(key);
      if (it) {
        it.site = site;
        it.rule = scale;
        it.d = d;
        it.seen = true;
        if (instant) {
          it.grow = scale;
          it.look = -1;
        }
      } else this.items.set(key, { site, d, rule: scale, grow: instant ? scale : 0, look: -1, seen: true });
    }
    for (const [key, it] of this.items) {
      if (it.seen) continue;
      // Saiu da lista (o tabuleiro chegou perto demais): encolhe até sumir.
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
    // Câmera em cima da pegada: o maciço baixa até o teto dele dali para fora (cume ou ombro) ficar `CAM_CLEAR` abaixo dela.
    if (dc < r) k = Math.min(k, Math.max(0, view.y - this.baseY - CAM_CLEAR) / Math.max(1e-6, rangeTop(site, dc / r) * it.rule));
    // Do lado de cá do alvo: o raio da câmera até a borda protegida do tabuleiro passa por cima do maciço (cume e ombros)?
    const tx = view.tx - site.x, tz = view.tz - site.z;
    const side = (cx * tx + cz * tz) / Math.max(1e-6, dc * Math.hypot(tx, tz));
    if (side < 0.2) {
      const reach = Math.max(0.5, it.d - RANGE_FOOT_SIGHT);
      const slope = Math.max(0, view.y - this.baseY) / Math.max(1, dc + reach);
      if (slope < RANGE_SIGHT) {
        const w = Math.min(1, (0.2 - side) / 0.5);
        k = Math.min(k, 1 - w * (1 - (slope * reach) / (rangeCrown(site, slope) * it.rule)));
      }
    }
    return Math.max(0, Math.min(1, k));
  }

  /**
   * Anda os tamanhos e regrava as matrizes quando algo mudou. A serra que recua é animação do mundo e anda pelo `dt` dele (no
   * vídeo, 1/60 por quadro; na foto, parada); o limite da câmera segue o tempo real (`realDt`), como a câmera, para responder a
   * quem inclina a vista com o mundo parado.
   */
  update(dt: number, realDt: number, view: RangeView | null) {
    if (!this.spec || !this.meshes.length) return;
    const kg = dt > 0 ? Math.min(1, (dt / EASE) * 3) : 0;
    const kl = realDt > 0 ? Math.min(1, (realDt / EASE) * 3) : 0;
    let moved = this.dirty;
    for (const [key, it] of this.items) {
      const lim = view ? this.viewLimit(it, view) : 1;
      if (it.look < 0) {
        it.look = lim;
        moved = true;
      } else if (kl > 0 && Math.abs(lim - it.look) > 1e-4) {
        it.look += (lim - it.look) * kl;
        if (Math.abs(lim - it.look) < 2e-3) it.look = lim;
        moved = true;
      }
      if (kg > 0 && Math.abs(it.rule - it.grow) > 1e-4) {
        it.grow += (it.rule - it.grow) * kg;
        if (Math.abs(it.rule - it.grow) < 2e-3) it.grow = it.rule;
        moved = true;
      }
      if (it.rule === 0 && it.grow < 0.02) {
        this.items.delete(key);
        moved = true;
      }
    }
    if (!moved) return;
    this.dirty = false;
    const n = new Array<number>(this.meshes.length).fill(0);
    for (const it of this.items.values()) {
      const now = it.grow * it.look;
      if (now <= 0) continue;
      const { site } = it;
      const k = site.kind % this.meshes.length;
      this.q.setFromAxisAngle(this.up, site.ry);
      this.v.set(site.x, this.baseY, site.z);
      this.s.set(site.r * now, site.h * now, site.r * now);
      this.meshes[k].setMatrixAt(n[k]++, this.m4.compose(this.v, this.q, this.s));
    }
    this.meshes.forEach((m, k) => {
      m.count = n[k];
      m.instanceMatrix.needsUpdate = true;
    });
  }

  /** Os maciços como estão desenhados (centro, giro, raio do pé e altura do cume): para os testes compararem duas camadas. */
  drawn(): { key: string; x: number; z: number; ry: number; form: MassifForm; kind: number; r: number; h: number }[] {
    const out = [];
    for (const [key, it] of this.items) {
      const now = it.grow * Math.max(0, it.look);
      if (now > 0) out.push({ key, x: it.site.x, z: it.site.z, ry: it.site.ry, form: it.site.form, kind: it.site.kind, r: it.site.r * now, h: it.site.h * now });
    }
    return out;
  }

  /** Para as estatísticas e os testes de cena: maciços à vista, triângulos e o maior cume desenhado. */
  stats() {
    let shown = 0, tris = 0, top = 0;
    for (const it of this.items.values()) {
      // Antes do primeiro quadro (`look` ainda sem medir) vale o tamanho de regra.
      const now = it.grow * (it.look < 0 ? 1 : it.look);
      if (now <= 0) continue;
      shown++;
      tris += (this.geos[it.site.kind % MASSIF_KINDS]?.getAttribute('position').count ?? 0) / 3;
      top = Math.max(top, it.site.h * now);
    }
    return { on: this.on, shown, tris, top: Math.round(top * 100) / 100, draws: this.meshes.filter((m) => m.count > 0).length };
  }
}
