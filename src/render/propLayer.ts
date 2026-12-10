import * as THREE from 'three/webgpu';
import { retire } from './retire';

// Detalhes vivos, rodada 2: os enfeites parados (`prop:<kit>`, espantalho) de uma região inteira numa malha só. Com um lote
// instanciado por kit, cada tipo de enfeite custava um draw call (e outro na sombra) por região; o tema passou de 4 para mais de
// 20 tipos, e o catálogo de modelos prontos acrescenta outros. Aqui o número de tipos não custa nada: os triângulos de cada
// enfeite são escritos já no lugar (matriz e cor da instância aplicadas na CPU) num buffer que só cresce, como o chão dos blocos.
// Cada peça tem a sua faixa; refazer a peça (a encosta mudou, a camada subiu) reescreve a faixa ou, se ela cresceu, esvazia a
// antiga em triângulos sem área e usa uma nova. A malha some de longe (os enfeites não leem do zoom aberto).

/** Um detalhe parado: a chave do kit, a geometria dele (formato dos kits: `color`, `tint`, `glow`), a matriz do mundo e a cor da instância. */
export interface PropItem {
  key: string;
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4;
  color: THREE.Color;
}

interface Seg {
  /** Faixa de vértices da peça: começo, capacidade e quantos estão em uso. */
  start: number;
  cap: number;
  count: number;
  /** Um registro por enfeite, para as conferências de cena e os ganchos de captura. */
  items: { key: string; x: number; z: number; y0: number; y1: number; fp: string }[];
}

const v = new THREE.Vector3();
const n3 = new THREE.Matrix3();
const r3 = (x: number) => (Math.round(x * 1000) / 1000 || 0).toFixed(3);

/** Escurece o pé de cada enfeite (oclusão de contato): de `FOOT_AO` no chão a 1 a `FOOT_H` de altura, na escala do kit. */
const FOOT_AO = 0.7;
const FOOT_H = 0.022;

/**
 * Os triângulos de um kit que entram na malha: os de face virada para baixo ficam de fora (o fundo das caixas pousadas no chão, o
 * avesso dos tampos). A câmera fica sempre acima dos enfeites, então nunca os vê, e são 1 em cada 6 triângulos de um kit de caixas.
 */
const keptCache = new WeakMap<THREE.BufferGeometry, Uint32Array>();
function keptOf(g: THREE.BufferGeometry): Uint32Array {
  let k = keptCache.get(g);
  if (k) return k;
  const idx = g.index, P = g.getAttribute('position'), N = g.getAttribute('normal');
  const n = idx ? idx.count : P.count, out: number[] = [];
  for (let t = 0; t + 2 < n; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
    if (N && N.getY(a) < -0.95 && N.getY(b) < -0.95 && N.getY(c) < -0.95) continue;
    out.push(a, b, c);
  }
  keptCache.set(g, (k = Uint32Array.from(out)));
  return k;
}

export class PropLayer {
  mesh: THREE.Mesh;
  /** Vértices em uso (com as faixas esvaziadas no meio) e a capacidade dos buffers. */
  private used = 0;
  private cap: number;
  private pos!: Float32Array;
  private nor!: Float32Array;
  private col!: Float32Array;
  private tint!: Float32Array;
  private glow!: Float32Array;
  private ic!: Float32Array;
  private segs = new Map<number, Seg>();
  /** Faixas soltas (a peça cresceu e mudou de lugar): a próxima que couber as reusa. */
  private holes: { start: number; cap: number }[] = [];
  /** Faixa de vértices alterada desde o último `flush`; `full` = os buffers são novos. */
  private lo = Infinity;
  private hi = 0;
  private full = true;
  private boundsDirty = false;
  /** Caixa do que os enfeites ocupam (vazia sem enfeite): o `World` mede dela a distância da câmera para esconder a camada longe. */
  readonly bounds = new THREE.Box3();

  constructor(
    private mat: THREE.Material,
    private parent: THREE.Object3D,
    cap = 4096,
  ) {
    this.cap = cap;
    this.mesh = this.make();
  }

  private make(old?: PropLayer['mesh']) {
    const grow = (a: Float32Array | undefined, size: number) => {
      const b = new Float32Array(this.cap * size);
      if (a) b.set(a.subarray(0, this.used * size));
      return b;
    };
    this.pos = grow(this.pos, 3);
    this.nor = grow(this.nor, 3);
    this.col = grow(this.col, 3);
    this.tint = grow(this.tint, 1);
    this.glow = grow(this.glow, 1);
    this.ic = grow(this.ic, 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 1));
    g.setAttribute('glow', new THREE.BufferAttribute(this.glow, 1));
    // A cor "da instância" vai por vértice: o material dos kits a lê pelo mesmo nome.
    g.setAttribute('iColor', new THREE.BufferAttribute(this.ic, 3));
    g.setDrawRange(0, this.used);
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    if (old) {
      mesh.visible = old.visible;
      g.boundingSphere = old.geometry.boundingSphere;
      this.parent.remove(old);
      old.geometry.dispose();
    }
    this.parent.add(mesh);
    this.full = true;
    return mesh;
  }

  private touch(a: number, b: number) {
    if (a < this.lo) this.lo = a;
    if (b > this.hi) this.hi = b;
  }

  /** Esvazia a faixa (triângulos sem área na origem). */
  private blank(start: number, count: number) {
    if (!count) return;
    this.pos.fill(0, start * 3, (start + count) * 3);
    this.touch(start, start + count);
  }

  /** Põe (ou troca) os enfeites da peça `owner`. Lista vazia = a peça fica sem nenhum. */
  set(owner: number, items: PropItem[]) {
    let need = 0;
    for (const it of items) need += keptOf(it.geo).length;
    let seg = this.segs.get(owner);
    if (!seg && !need) return;
    if (seg && need > seg.cap) {
      // Cresceu além da faixa: a antiga fica vazia, à espera de quem caiba nela.
      this.blank(seg.start, seg.count);
      this.holes.push({ start: seg.start, cap: seg.cap });
      seg = undefined;
    }
    if (!seg) {
      const h = this.holes.findIndex((x) => x.cap >= need);
      if (h >= 0) {
        const [hole] = this.holes.splice(h, 1);
        seg = { start: hole.start, cap: hole.cap, count: 0, items: [] };
      } else {
        // Folga de um terço: a peça que sobe de camada quase sempre cabe na faixa que já tem.
        const cap = Math.ceil((need * 4) / 3 / 3) * 3;
        if (this.used + cap > this.cap) {
          while (this.used + cap > this.cap) this.cap = Math.ceil(this.cap * 1.5);
          this.mesh = this.make(this.mesh);
        }
        seg = { start: this.used, cap, count: 0, items: [] };
        this.used += cap;
        this.blank(seg.start, cap);
        this.mesh.geometry.setDrawRange(0, this.used);
      }
      this.segs.set(owner, seg);
    }
    let o = seg.start;
    seg.items = [];
    for (const it of items) {
      const g = it.geo, keep = keptOf(g), e = it.m.elements;
      const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), T = g.getAttribute('tint'), G = g.getAttribute('glow');
      const count = keep.length;
      // Escala vertical do kit na peça, para a oclusão de contato valer na medida do kit.
      const sy = Math.hypot(e[4], e[5], e[6]) || 1;
      n3.setFromMatrix4(it.m);
      let lo = e[13], hi = e[13];
      for (let k = 0; k < count; k++, o++) {
        const i = keep[k];
        const y0 = P.getY(i);
        v.set(P.getX(i), y0, P.getZ(i)).applyMatrix4(it.m);
        this.pos[o * 3] = v.x;
        this.pos[o * 3 + 1] = v.y;
        this.pos[o * 3 + 2] = v.z;
        if (v.y < lo) lo = v.y;
        if (v.y > hi) hi = v.y;
        if (N) v.set(N.getX(i), N.getY(i), N.getZ(i)).applyMatrix3(n3).normalize();
        else v.set(0, 1, 0);
        this.nor[o * 3] = v.x;
        this.nor[o * 3 + 1] = v.y;
        this.nor[o * 3 + 2] = v.z;
        const ao = FOOT_AO + (1 - FOOT_AO) * THREE.MathUtils.smoothstep(y0 * sy, 0, FOOT_H * sy);
        this.col[o * 3] = C.getX(i) * ao;
        this.col[o * 3 + 1] = C.getY(i) * ao;
        this.col[o * 3 + 2] = C.getZ(i) * ao;
        this.tint[o] = T ? T.getX(i) : 0;
        this.glow[o] = G ? G.getX(i) : 0;
        this.ic[o * 3] = it.color.r;
        this.ic[o * 3 + 1] = it.color.g;
        this.ic[o * 3 + 2] = it.color.b;
      }
      seg.items.push({ key: it.key, x: e[12], z: e[14], y0: lo, y1: hi, fp: [e[0], e[2], e[5], e[10], e[12], e[13], e[14]].map(r3).join(',') + '#' + [it.color.r, it.color.g, it.color.b].map(r3).join(',') });
    }
    // O resto da faixa (a peça tinha mais coisa antes, ou a folga) fica sem área.
    const end = seg.start + Math.max(seg.count, need);
    if (o < end) this.pos.fill(0, o * 3, end * 3);
    this.touch(seg.start, end);
    seg.count = need;
    this.boundsDirty = true;
  }

  /** Manda à GPU só a faixa alterada. */
  flush() {
    const g = this.mesh.geometry;
    const attrs = ['position', 'normal', 'color', 'tint', 'glow', 'iColor'].map((k) => g.getAttribute(k) as THREE.BufferAttribute);
    if (this.full) {
      for (const a of attrs) {
        a.clearUpdateRanges();
        a.needsUpdate = true;
      }
    } else if (this.lo < this.hi) {
      for (const a of attrs) {
        a.clearUpdateRanges();
        a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo) * a.itemSize);
        a.needsUpdate = true;
      }
    }
    this.full = false;
    this.lo = Infinity;
    this.hi = 0;
    if (!this.boundsDirty) return;
    this.boundsDirty = false;
    // A esfera cobre o que os enfeites ocupam (as faixas vazias ficam na origem e não contam).
    const box = this.bounds.makeEmpty();
    for (const s of this.segs.values()) for (const it of s.items) {
      box.expandByPoint(v.set(it.x, it.y0, it.z));
      box.expandByPoint(v.set(it.x, it.y1, it.z));
    }
    if (box.isEmpty()) return;
    const sphere = (g.boundingSphere ??= new THREE.Sphere());
    box.getBoundingSphere(sphere);
    // Folga para o tamanho do próprio enfeite em volta do ponto em que ele está.
    sphere.radius += 0.35;
  }

  /** O que a peça tem na camada, em forma comparável (kit, matriz e cor arredondadas): a conferência de cena. */
  digest(owner: number): string[] {
    return (this.segs.get(owner)?.items ?? []).map((it) => `${it.key}@${it.fp}`);
  }

  /** Posição de cada enfeite cuja chave começa com `prefix` (ganchos de captura). */
  spots(prefix: string): { key: string; x: number; z: number }[] {
    const out: { key: string; x: number; z: number }[] = [];
    for (const s of this.segs.values()) for (const it of s.items) if (it.key.startsWith(prefix)) out.push(it);
    return out;
  }

  /** Enfeites vivos e triângulos em uso (depuração). */
  get stats() {
    let items = 0, tris = 0;
    for (const s of this.segs.values()) {
      items += s.items.length;
      tris += s.count / 3;
    }
    return { items, tris, cap: this.cap };
  }

  dispose() {
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    // A malha também: o material dos enfeites dura a sessão e seguraria esta malha, com os vértices dela (ver `Chunk.dispose`).
    retire(this.mesh);
  }
}
