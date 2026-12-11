import * as THREE from 'three/webgpu';
import { retire } from './retire';

// Detalhes vivos, rodada 2: os enfeites parados (`prop:<kit>`, espantalho) de uma região inteira numa malha só. Com um lote
// instanciado por kit, cada tipo de enfeite custava um draw call (e outro na sombra) por região; o tema passou de 4 para mais de
// 20 tipos, e o catálogo de modelos prontos acrescenta outros. Aqui o número de tipos não custa nada: os triângulos de cada
// enfeite são escritos já no lugar (matriz e cor da instância aplicadas na CPU) num buffer por região, como o chão dos blocos.
// Cada peça tem a sua faixa; refazer a peça (a encosta mudou, a camada subiu) reescreve a faixa ou, se ela cresceu, esvazia a
// antiga em triângulos sem área e usa outra. A malha some de longe (os enfeites não leem do zoom aberto).
//
// Memória (ponto 5 da auditoria de dezembro de 2026): eram 52 MB com 300 peças na Alta, o maior bloco de memória do jogo. Cada
// vértice levava 56 bytes em seis atributos de float32, e os buffers tinham 1,6 vez os vértices vivos (folga de um terço em cada
// faixa, faixas largadas que só voltavam a ser usadas inteiras e crescimento de 1,5×). Agora são 28 bytes: a posição segue em
// float32 (o material lê `positionGeometry`, que aqui é o mundo), a cor do kit com o `tint` e a cor da instância com o `glow` vão
// em dois vec4 de 16 bits normalizados (`PROP_COLOR_RANGE`), e a normal não vai: o material dos enfeites tem faces planas
// (`flatShading`), tira a normal da derivada da posição e nunca a lê. As faixas nascem do tamanho exato, a faixa largada é
// repartida, e quando as sobras passam de `COMPACT_SHARE` do buffer as faixas são juntadas no começo (`compact`).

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
const r3 = (x: number) => (Math.round(x * 1000) / 1000 || 0).toFixed(3);

/** Escurece o pé de cada enfeite (oclusão de contato): de `FOOT_AO` no chão a 1 a `FOOT_H` de altura, na escala do kit. */
const FOOT_AO = 0.7;
const FOOT_H = 0.022;

/**
 * Escala da cor nos 16 bits normalizados: há cor de kit e de instância um pouco acima de 1 (até 1,12 medido nos nove temas), e o
 * material dos enfeites (`decoMaterial({ packed })`) a multiplica de volta. Valor fora de 0 a 2 é cortado e contado (`clipped`).
 */
export const PROP_COLOR_RANGE = 2;
/** Capacidade inicial de uma região, em vértices, e o crescimento dos buffers. */
const START_CAP = 4096;
const GROW = 1.25;
/** Sobra de faixa que vale guardar para reuso (menos que isso fica com a faixa que a recebeu). */
const MIN_HOLE = 96;
/** Quando as faixas vazias passam desta parte do que está em uso (e de `COMPACT_MIN` vértices), as faixas são juntadas no começo. */
const COMPACT_SHARE = 0.2;
const COMPACT_MIN = 2048;

const K16 = 65535 / PROP_COLOR_RANGE;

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
  /** Posição no mundo (3 × float32), cor do kit com o pé escurecido e `tint` (4 × 16 bits), cor da instância e `glow` (4 × 16 bits). */
  private pos!: Float32Array;
  private col!: Uint16Array;
  private ic!: Uint16Array;
  private segs = new Map<number, Seg>();
  /** Faixas soltas (a peça cresceu e mudou de lugar, ou ficou sem enfeite): a próxima que couber usa o começo delas. */
  private holes: { start: number; cap: number }[] = [];
  /** Vértices nas faixas soltas, juntadas (`compact`) e valores de cor cortados pelos 16 bits (deve ficar em 0). */
  private holed = 0;
  private compactions = 0;
  private clipped = 0;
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
    cap = START_CAP,
  ) {
    this.cap = cap;
    this.mesh = this.make();
  }

  private make(old?: PropLayer['mesh']) {
    const keep = this.used;
    const pos = new Float32Array(this.cap * 3), col = new Uint16Array(this.cap * 4), ic = new Uint16Array(this.cap * 4);
    if (old) {
      pos.set(this.pos.subarray(0, keep * 3));
      col.set(this.col.subarray(0, keep * 4));
      ic.set(this.ic.subarray(0, keep * 4));
    }
    this.pos = pos;
    this.col = col;
    this.ic = ic;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    // Sem `normal`: o material tem faces planas e não a lê (ver o cabeçalho). Material de enfeite com normais suaves pediria a
    // normal de volta, em 4 × 8 bits.
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4, true));
    // A cor "da instância" vai por vértice: o material dos kits a lê pelo mesmo nome.
    g.setAttribute('iColor', new THREE.BufferAttribute(this.ic, 4, true));
    g.setDrawRange(0, this.used);
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    if (old) {
      mesh.visible = old.visible;
      mesh.castShadow = old.castShadow;
      g.boundingSphere = old.geometry.boundingSphere;
      this.parent.remove(old);
      old.geometry.dispose();
      // Invariante 10: a malha que sai da cena com o jogo aberto vai para o descarte adiado (o material dura a sessão).
      retire(old);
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

  /** Larga a faixa: fica vazia, à espera de quem caiba nela; a que está no fim do buffer devolve o espaço. */
  private free(seg: Seg) {
    this.blank(seg.start, seg.count);
    if (seg.start + seg.cap !== this.used) {
      this.holes.push({ start: seg.start, cap: seg.cap });
      this.holed += seg.cap;
      return;
    }
    this.used = seg.start;
    // As sobras que ficaram encostadas no fim também voltam a ser espaço livre do fim.
    for (let h = this.holes.findIndex((x) => x.start + x.cap === this.used); h >= 0; h = this.holes.findIndex((x) => x.start + x.cap === this.used)) {
      this.used = this.holes[h].start;
      this.holed -= this.holes[h].cap;
      this.holes.splice(h, 1);
    }
    this.mesh.geometry.setDrawRange(0, this.used);
  }

  /** Uma faixa de `need` vértices: o começo da primeira sobra que caiba, senão o fim do buffer (que cresce se preciso). */
  private alloc(need: number): Seg {
    const h = this.holes.findIndex((x) => x.cap >= need);
    if (h >= 0) {
      const hole = this.holes[h];
      const start = hole.start;
      let cap = need;
      if (hole.cap - need >= MIN_HOLE) {
        hole.start += need;
        hole.cap -= need;
      } else {
        // O resto é pequeno demais para outra peça: fica com esta, como folga.
        cap = hole.cap;
        this.holes.splice(h, 1);
      }
      this.holed -= cap;
      return { start, cap, count: 0, items: [] };
    }
    if (this.used + need > this.cap) {
      while (this.used + need > this.cap) this.cap = Math.ceil(this.cap * GROW);
      this.mesh = this.make(this.mesh);
    }
    const seg = { start: this.used, cap: need, count: 0, items: [] };
    this.used += need;
    this.mesh.geometry.setDrawRange(0, this.used);
    return seg;
  }

  /**
   * Junta as faixas no começo do buffer, na ordem em que estão, e devolve as sobras (uma cópia dentro dos próprios arrays e o
   * buffer inteiro reenviado: raro, porque só roda quando as sobras passam de `COMPACT_SHARE`). Se o buffer ficou muito maior que
   * o que está em uso, encolhe. A imagem não muda: os mesmos triângulos, em outro lugar do buffer.
   */
  private compact() {
    const order = [...this.segs.values()].sort((a, b) => a.start - b.start);
    let o = 0;
    for (const sg of order) {
      if (sg.start !== o) {
        this.pos.copyWithin(o * 3, sg.start * 3, (sg.start + sg.count) * 3);
        this.col.copyWithin(o * 4, sg.start * 4, (sg.start + sg.count) * 4);
        this.ic.copyWithin(o * 4, sg.start * 4, (sg.start + sg.count) * 4);
        sg.start = o;
      }
      sg.cap = sg.count;
      o += sg.count;
    }
    this.pos.fill(0, o * 3, this.used * 3);
    this.touch(0, this.used);
    this.used = o;
    this.holes = [];
    this.holed = 0;
    this.compactions++;
    const fit = Math.max(START_CAP, Math.ceil(o * GROW));
    if (this.cap > fit * GROW) {
      this.cap = fit;
      this.mesh = this.make(this.mesh);
    }
    this.mesh.geometry.setDrawRange(0, this.used);
  }

  /** Põe (ou troca) os enfeites da peça `owner`. Lista vazia = a peça fica sem nenhum. */
  set(owner: number, items: PropItem[]) {
    let need = 0;
    for (const it of items) need += keptOf(it.geo).length;
    let seg = this.segs.get(owner);
    if (!seg && !need) return;
    if (seg && (!need || need > seg.cap)) {
      // Cresceu além da faixa (ou ficou sem nada): a antiga é largada.
      if (need && seg.start + seg.cap === this.used && this.used - seg.cap + need <= this.cap) {
        // A faixa é a última do buffer e cabe crescer no lugar: só anda o fim.
        this.used += need - seg.cap;
        seg.cap = need;
        this.mesh.geometry.setDrawRange(0, this.used);
      } else {
        this.free(seg);
        this.segs.delete(owner);
        seg = undefined;
        if (!need) {
          this.settle();
          return;
        }
      }
    }
    if (!seg) {
      seg = this.alloc(need);
      this.segs.set(owner, seg);
    }
    let o = seg.start;
    seg.items = [];
    const pos = this.pos, col = this.col, ic = this.ic;
    for (const it of items) {
      const g = it.geo, keep = keptOf(g), e = it.m.elements;
      const P = g.getAttribute('position'), C = g.getAttribute('color'), T = g.getAttribute('tint'), G = g.getAttribute('glow');
      const count = keep.length;
      // Escala vertical do kit na peça, para a oclusão de contato valer na medida do kit.
      const sy = Math.hypot(e[4], e[5], e[6]) || 1;
      const ir = this.q16(it.color.r * K16), ig = this.q16(it.color.g * K16), ib = this.q16(it.color.b * K16);
      let lo = e[13], hi = e[13];
      for (let k = 0; k < count; k++, o++) {
        const i = keep[k];
        const y0 = P.getY(i);
        v.set(P.getX(i), y0, P.getZ(i)).applyMatrix4(it.m);
        pos[o * 3] = v.x;
        pos[o * 3 + 1] = v.y;
        pos[o * 3 + 2] = v.z;
        if (v.y < lo) lo = v.y;
        if (v.y > hi) hi = v.y;
        const ao = (FOOT_AO + (1 - FOOT_AO) * THREE.MathUtils.smoothstep(y0 * sy, 0, FOOT_H * sy)) * K16;
        col[o * 4] = this.q16(C.getX(i) * ao);
        col[o * 4 + 1] = this.q16(C.getY(i) * ao);
        col[o * 4 + 2] = this.q16(C.getZ(i) * ao);
        col[o * 4 + 3] = this.q16((T ? T.getX(i) : 0) * 65535);
        ic[o * 4] = ir;
        ic[o * 4 + 1] = ig;
        ic[o * 4 + 2] = ib;
        ic[o * 4 + 3] = this.q16((G ? G.getX(i) : 0) * 65535);
      }
      seg.items.push({ key: it.key, x: e[12], z: e[14], y0: lo, y1: hi, fp: [e[0], e[2], e[5], e[10], e[12], e[13], e[14]].map(r3).join(',') + '#' + [it.color.r, it.color.g, it.color.b].map(r3).join(',') });
    }
    // O resto da faixa (a peça tinha mais coisa antes, ou a sobra que veio junto) fica sem área.
    const end = seg.start + Math.max(seg.count, need);
    if (o < end) pos.fill(0, o * 3, end * 3);
    this.touch(seg.start, end);
    seg.count = need;
    this.boundsDirty = true;
    this.settle();
  }

  /** Junta as faixas quando as sobras ficaram grandes demais. */
  private settle() {
    this.boundsDirty = true;
    if (this.holed > COMPACT_MIN && this.holed > this.used * COMPACT_SHARE) this.compact();
  }

  /** Um valor já na escala dos 16 bits, arredondado e preso à faixa (o corte é contado). */
  private q16(x: number) {
    if (x >= 0 && x <= 65535) return Math.round(x);
    this.clipped++;
    return x > 65535 ? 65535 : 0;
  }

  /** Manda à GPU só a faixa alterada. */
  flush() {
    const g = this.mesh.geometry;
    const attrs = ['position', 'color', 'iColor'].map((k) => g.getAttribute(k) as THREE.BufferAttribute);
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

  /**
   * Enfeites vivos, triângulos em uso, vértices até o fim da última faixa (`used`), nas sobras (`holed`) e de capacidade dos
   * buffers (`cap`), bytes dos buffers, vezes que as faixas foram juntadas e valores de cor cortados pelos 16 bits (depuração).
   */
  get stats() {
    let items = 0, tris = 0;
    for (const s of this.segs.values()) {
      items += s.items.length;
      tris += s.count / 3;
    }
    return { items, tris, used: this.used, holed: this.holed, cap: this.cap, bytes: this.pos.byteLength + this.col.byteLength + this.ic.byteLength, compactions: this.compactions, clipped: this.clipped };
  }

  dispose() {
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    // A malha também: o material dos enfeites dura a sessão e seguraria esta malha, com os vértices dela (ver `Chunk.dispose`).
    retire(this.mesh);
  }
}
