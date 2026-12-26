import * as THREE from 'three/webgpu';
import { hasStreetForm } from './kits/feiraDaRua';
import { retire } from './retire';
import { widen } from './updateRange';

// Detalhes vivos, rodada 2: os enfeites parados (`prop:<kit>`, espantalho) de uma região inteira numa malha só. Com um lote
// instanciado por kit, cada tipo de enfeite custava um draw call (e outro na sombra) por região; o tema passou de 4 para mais de
// 20 tipos. Aqui o número de tipos não custa nada: os triângulos de cada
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
//
// Indexação: a malha era sem índice, três vértices próprios por triângulo. Os kits repetem muito vértice (mesma posição, mesma cor,
// mesmo `tint` e `glow`: os cantos que dois triângulos dividem), e soldá-los deixa cerca de 22% dos vértices nos nove temas. Agora cada
// enfeite escreve só os vértices únicos (`weldOf`, guardado por geometria) e um índice Uint32 de 3 por triângulo, na mesma ordem de
// antes: a imagem não muda. Com 1.000 peças a malha era o maior bloco de memória JS do jogo (62,8 MB em 114 buffers); com o índice
// os bytes caem para uns 37%. Cada peça tem duas faixas, uma de vértices e uma de índices, ambas geridas por `Space`. Os índices são
// absolutos (o WebGL2 não tem `baseVertex`): quando a faixa de vértices de uma peça muda de lugar na junção, os índices dela são
// reescritos. Faixa largada: vértices zerados e índices zerados (triângulos 0,0,0 sem área).

/** Um detalhe parado: a chave do kit, a geometria dele (formato dos kits: `color`, `tint`, `glow`), a matriz do mundo e a cor da instância. */
export interface PropItem {
  key: string;
  geo: THREE.BufferGeometry;
  m: THREE.Matrix4;
  color: THREE.Color;
}

interface Range {
  start: number;
  cap: number;
  count: number;
}

interface Seg {
  /** Faixa de vértices da peça e faixa de índices (absolutos) da peça: começo, capacidade e quantos estão em uso. */
  v: Range;
  i: Range;
  /** Um registro por enfeite, para as conferências de cena e os ganchos de captura. */
  items: Prop[];
}

interface Prop { key: string; x: number; z: number; y0: number; y1: number; fp: string; street?: StreetProp }

/** O enfeite que tem forma de perto (`kits/feiraDaRua.ts`): o que o passeio precisa para tirá-lo da malha e devolvê-lo (`streetThings.ts`). */
export interface StreetProp {
  key: string;
  /** Matriz e cor da instância. */
  m: Float32Array;
  color: THREE.Color;
  geo: THREE.BufferGeometry;
  /** A peça, e onde começam nela os índices e os vértices dele. */
  of: Seg;
  i: number;
  v: number;
  /** Fora da malha, emprestado; `gone` = a peça foi refeita e este registro não vale mais. */
  lent: boolean;
  gone: boolean;
}

const vec = new THREE.Vector3();
const r3 = (x: number) => (Math.round(x * 1000) / 1000 || 0).toFixed(3);

/** Escurece o pé de cada enfeite (oclusão de contato): de `FOOT_AO` no chão a 1 a `FOOT_H` de altura, na escala do kit. */
const FOOT_AO = 0.7;
const FOOT_H = 0.022;

/**
 * Escala da cor nos 16 bits normalizados: há cor de kit e de instância um pouco acima de 1 (até 1,12 medido nos nove temas), e o
 * material dos enfeites (`decoMaterial({ packed })`) a multiplica de volta. Valor fora de 0 a 2 é cortado e contado (`clipped`).
 */
export const PROP_COLOR_RANGE = 2;
/** Capacidade inicial de uma região, em vértices (a dos índices é `IDX_PER_VERT` vezes), e o crescimento dos buffers. */
const START_CAP = 4096;
const IDX_PER_VERT = 4;
const GROW = 1.25;
/** Sobra de faixa que vale guardar para reuso, em vértices e em índices (menos que isso fica com a faixa que a recebeu). */
const MIN_HOLE = 96;
/** Quando as faixas vazias passam desta parte do que está em uso (e de `COMPACT_MIN` vértices ou índices), as faixas são juntadas no começo. */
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

/** Os vértices únicos de um kit (`src`: o índice do vértice no kit) e, para cada triângulo mantido, os três índices locais (`idx`). */
interface Weld {
  src: Uint32Array;
  idx: Uint32Array;
}
const weldCache = new WeakMap<THREE.BufferGeometry, Weld>();
const weldF = new Float64Array(8), weldU = new Uint32Array(weldF.buffer);
/**
 * Solda os vértices de `keptOf(g)` que têm exatamente a mesma posição, cor, `tint` e `glow` (valores do atributo do kit, sem
 * tolerância; a comparação é pelos bits). A cor, o pé escurecido e a posição no mundo saem só desses valores e da matriz do
 * enfeite, então o vértice soldado tem, bit a bit, o que cada cópia teria. A ordem dos triângulos e dos vértices de cada um não muda.
 */
function weldOf(g: THREE.BufferGeometry): Weld {
  let w = weldCache.get(g);
  if (w) return w;
  const keep = keptOf(g);
  const P = g.getAttribute('position'), C = g.getAttribute('color'), T = g.getAttribute('tint'), G = g.getAttribute('glow');
  const seen = new Map<string, number>(), src: number[] = [], idx = new Uint32Array(keep.length);
  for (let k = 0; k < keep.length; k++) {
    const i = keep[k];
    weldF[0] = P.getX(i); weldF[1] = P.getY(i); weldF[2] = P.getZ(i);
    weldF[3] = C.getX(i); weldF[4] = C.getY(i); weldF[5] = C.getZ(i);
    weldF[6] = T ? T.getX(i) : 0; weldF[7] = G ? G.getX(i) : 0;
    const key = Array.prototype.join.call(weldU, ',');
    let u = seen.get(key);
    if (u === undefined) {
      u = src.length;
      seen.set(key, u);
      src.push(i);
    }
    idx[k] = u;
  }
  weldCache.set(g, (w = { src: Uint32Array.from(src), idx }));
  return w;
}

/**
 * Um espaço de faixas num buffer (o de vértices e o de índices usam um cada): onde termina o que está em uso, a capacidade, as
 * faixas largadas no meio (`holes`) e o que mudou desde o último `flush` (`lo`, `hi`). Quem guarda os dados escreve neles;
 * `blank` zera a faixa largada e `regrow` refaz os buffers quando a capacidade sobe.
 */
class Space {
  used = 0;
  holed = 0;
  holes: { start: number; cap: number }[] = [];
  lo = Infinity;
  hi = 0;
  constructor(
    public cap: number,
    private minHole: number,
    private compactMin: number,
    private blank: (start: number, count: number) => void,
    private regrow: () => void,
  ) {}

  touch(a: number, b: number) {
    if (a < this.lo) this.lo = a;
    if (b > this.hi) this.hi = b;
  }

  /** Larga a faixa: fica vazia, à espera de quem caiba nela; a que está no fim do buffer devolve o espaço. */
  free(r: Range) {
    if (r.count) {
      this.blank(r.start, r.count);
      this.touch(r.start, r.start + r.count);
    }
    if (r.start + r.cap !== this.used) {
      this.holes.push({ start: r.start, cap: r.cap });
      this.holed += r.cap;
      return;
    }
    this.used = r.start;
    // As sobras que ficaram encostadas no fim também voltam a ser espaço livre do fim.
    for (let h = this.holes.findIndex((x) => x.start + x.cap === this.used); h >= 0; h = this.holes.findIndex((x) => x.start + x.cap === this.used)) {
      this.used = this.holes[h].start;
      this.holed -= this.holes[h].cap;
      this.holes.splice(h, 1);
    }
  }

  /** Uma faixa de `need`: o começo da primeira sobra que caiba, senão o fim do buffer (que cresce se preciso). */
  alloc(need: number): Range {
    const h = this.holes.findIndex((x) => x.cap >= need);
    if (h >= 0) {
      const hole = this.holes[h];
      const start = hole.start;
      let cap = need;
      if (hole.cap - need >= this.minHole) {
        hole.start += need;
        hole.cap -= need;
      } else {
        // O resto é pequeno demais para outra peça: fica com esta, como folga.
        cap = hole.cap;
        this.holes.splice(h, 1);
      }
      this.holed -= cap;
      return { start, cap, count: 0 };
    }
    if (this.used + need > this.cap) {
      while (this.used + need > this.cap) this.cap = Math.ceil(this.cap * GROW);
      this.regrow();
    }
    const r = { start: this.used, cap: need, count: 0 };
    this.used += need;
    return r;
  }

  /** A faixa de `need` que serve a quem tinha `r`: a mesma se cabe, a mesma crescida no lugar se é a última, senão outra (a antiga é largada). */
  fit(r: Range | undefined, need: number): Range {
    if (r && need <= r.cap) return r;
    if (r) {
      if (r.start + r.cap === this.used && this.used - r.cap + need <= this.cap) {
        this.used += need - r.cap;
        r.cap = need;
        return r;
      }
      this.free(r);
    }
    return this.alloc(need);
  }

  needsCompact() {
    return this.holed > this.compactMin && this.holed > this.used * COMPACT_SHARE;
  }

  /** Depois de a junção mover as faixas: `o` é o que ficou em uso e as sobras acabaram. */
  packed(o: number) {
    this.touch(0, this.used);
    this.used = o;
    this.holes = [];
    this.holed = 0;
  }
}

/** O formato da malha dos enfeites: quem o aquece (`World.warmKits`) usa este mesmo. */
export function propGeometry(pos: Float32Array, col: Uint16Array, ic: Uint16Array, idx: Uint32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // Sem `normal`: o material tem faces planas e não a lê (ver o cabeçalho). Material de enfeite com normais suaves pediria a
  // normal de volta, em 4 × 8 bits.
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  // A cor "da instância" vai por vértice: o material dos kits a lê pelo mesmo nome.
  g.setAttribute('iColor', new THREE.BufferAttribute(ic, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export class PropLayer {
  mesh: THREE.Mesh;
  /** Posição no mundo (3 × float32), cor do kit com o pé escurecido e `tint` (4 × 16 bits), cor da instância e `glow` (4 × 16 bits). */
  private pos!: Float32Array;
  private col!: Uint16Array;
  private ic!: Uint16Array;
  /** Os índices (3 por triângulo), absolutos: apontam para o vértice no buffer, não para a faixa da peça. */
  private idx!: Uint32Array;
  /** Vértices (`used`, `cap`, sobras `holed` em vértices) e índices, cada um com o seu espaço de faixas. */
  private vs: Space;
  private is: Space;
  private segs = new Map<number, Seg>();
  /** Junções das faixas e valores de cor cortados pelos 16 bits (deve ficar em 0). */
  private compactions = 0;
  private clipped = 0;
  /** `full` = os buffers são novos. */
  private full = true;
  private boundsDirty = false;
  /** Caixa do que os enfeites ocupam (vazia sem enfeite): o `World` mede dela a distância da câmera para esconder a camada longe. */
  readonly bounds = new THREE.Box3();

  constructor(
    private mat: THREE.Material,
    private parent: THREE.Object3D,
    cap = START_CAP,
  ) {
    const regrow = () => (this.mesh = this.make(this.mesh));
    this.vs = new Space(cap, MIN_HOLE, COMPACT_MIN, (s, n) => this.pos.fill(0, s * 3, (s + n) * 3), regrow);
    this.is = new Space(cap * IDX_PER_VERT, MIN_HOLE * IDX_PER_VERT, COMPACT_MIN * IDX_PER_VERT, (s, n) => this.idx.fill(0, s, s + n), regrow);
    this.mesh = this.make();
  }

  private make(old?: PropLayer['mesh']) {
    const vc = this.vs.cap, ic = this.is.cap;
    const pos = new Float32Array(vc * 3), col = new Uint16Array(vc * 4), icol = new Uint16Array(vc * 4), idx = new Uint32Array(ic);
    if (old) {
      const keep = this.vs.used;
      pos.set(this.pos.subarray(0, keep * 3));
      col.set(this.col.subarray(0, keep * 4));
      icol.set(this.ic.subarray(0, keep * 4));
      idx.set(this.idx.subarray(0, this.is.used));
    }
    this.pos = pos;
    this.col = col;
    this.ic = icol;
    this.idx = idx;
    const g = propGeometry(this.pos, this.col, this.ic, this.idx);
    g.setDrawRange(0, this.is.used);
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

  /**
   * Junta as faixas no começo dos buffers, na ordem em que estão, e devolve as sobras (uma cópia dentro dos próprios arrays e os
   * buffers inteiros reenviados: raro, porque só roda quando as sobras passam de `COMPACT_SHARE`). Os índices vão junto e somam a
   * distância que a faixa de vértices andou. Se um buffer ficou muito maior que o que está em uso, encolhe. A imagem não muda: os
   * mesmos triângulos, em outro lugar dos buffers.
   */
  private compact() {
    const all = [...this.segs.values()];
    const vOrder = all.sort((a, b) => a.v.start - b.v.start);
    const vNew = new Map<Seg, number>();
    let ov = 0;
    for (const sg of vOrder) {
      vNew.set(sg, ov);
      ov += sg.v.count;
    }
    // Índices primeiro, enquanto as faixas de vértices ainda estão nos lugares de antes (`delta` = quanto cada uma vai andar).
    const idx = this.idx;
    let oi = 0;
    for (const sg of [...all].sort((a, b) => a.i.start - b.i.start)) {
      const delta = vNew.get(sg)! - sg.v.start, n = sg.i.count;
      for (let k = 0; k < n; k++) idx[oi + k] = idx[sg.i.start + k] + delta;
      sg.i.start = oi;
      sg.i.cap = n;
      // O emprestado segue sem área: os zeros dele também somaram a distância.
      for (const { street } of sg.items) if (street?.lent) idx.fill(0, oi + street.i, oi + street.i + weldOf(street.geo).idx.length);
      oi += n;
    }
    idx.fill(0, oi, this.is.used);
    for (const sg of vOrder) {
      const o = vNew.get(sg)!;
      if (sg.v.start !== o) {
        this.pos.copyWithin(o * 3, sg.v.start * 3, (sg.v.start + sg.v.count) * 3);
        this.col.copyWithin(o * 4, sg.v.start * 4, (sg.v.start + sg.v.count) * 4);
        this.ic.copyWithin(o * 4, sg.v.start * 4, (sg.v.start + sg.v.count) * 4);
        sg.v.start = o;
      }
      sg.v.cap = sg.v.count;
    }
    this.pos.fill(0, ov * 3, this.vs.used * 3);
    this.vs.packed(ov);
    this.is.packed(oi);
    this.compactions++;
    const fitV = Math.max(START_CAP, Math.ceil(ov * GROW)), fitI = Math.max(START_CAP * IDX_PER_VERT, Math.ceil(oi * GROW));
    let shrink = false;
    if (this.vs.cap > fitV * GROW) {
      this.vs.cap = fitV;
      shrink = true;
    }
    if (this.is.cap > fitI * GROW) {
      this.is.cap = fitI;
      shrink = true;
    }
    if (shrink) this.mesh = this.make(this.mesh);
  }

  /** Peças postas ou refeitas até agora: quem emprestou um enfeite confere por aqui se a lista mudou. */
  edits = 0;
  /** Os enfeites com forma de perto. */
  *street(): Generator<StreetProp> {
    for (const s of this.segs.values()) for (const it of s.items) if (it.street) yield it.street;
  }
  /** Tira o enfeite da malha (os triângulos dele ficam sem área) ou o devolve ao lugar. Falta o `flush`. */
  lend(p: StreetProp, out: boolean) {
    if (p.gone || p.lent === out) return;
    p.lent = out;
    const { idx } = weldOf(p.geo), at = p.of.i.start + p.i, base = p.of.v.start + p.v;
    for (let k = 0; k < idx.length; k++) this.idx[at + k] = out ? 0 : base + idx[k];
    this.is.touch(at, at + idx.length);
  }

  /** Põe (ou troca) os enfeites da peça `owner`. Lista vazia = a peça fica sem nenhum. */
  set(owner: number, items: PropItem[]) {
    let vNeed = 0, iNeed = 0;
    const welds = items.map((it) => weldOf(it.geo));
    for (const w of welds) {
      vNeed += w.src.length;
      iNeed += w.idx.length;
    }
    let seg = this.segs.get(owner);
    if (!seg && !iNeed) return;
    this.edits++;
    if (seg) for (const { street } of seg.items) if (street) street.gone = true;
    if (seg && !iNeed) {
      this.vs.free(seg.v);
      this.is.free(seg.i);
      this.segs.delete(owner);
      this.settle();
      return;
    }
    // Cresceu além da faixa: a antiga é largada (ou cresce no lugar, se é a última do buffer).
    const v = this.vs.fit(seg?.v, vNeed), i = this.is.fit(seg?.i, iNeed);
    if (!seg) {
      seg = { v, i, items: [] };
      this.segs.set(owner, seg);
    } else {
      seg.v = v;
      seg.i = i;
    }
    seg.items = [];
    // Os buffers podem ter sido refeitos pelo crescimento: só agora se pegam.
    const pos = this.pos, col = this.col, ic = this.ic, idx = this.idx;
    let o = v.start, ix = i.start;
    for (let n = 0; n < items.length; n++) {
      const it = items[n], w = welds[n], g = it.geo, e = it.m.elements;
      const P = g.getAttribute('position'), C = g.getAttribute('color'), T = g.getAttribute('tint'), G = g.getAttribute('glow');
      // Escala vertical do kit na peça, para a oclusão de contato valer na medida do kit.
      const sy = Math.hypot(e[4], e[5], e[6]) || 1;
      const ir = this.q16(it.color.r * K16), ig = this.q16(it.color.g * K16), ib = this.q16(it.color.b * K16);
      let lo = e[13], hi = e[13];
      const base = o;
      for (let u = 0; u < w.src.length; u++, o++) {
        const k = w.src[u];
        const y0 = P.getY(k);
        vec.set(P.getX(k), y0, P.getZ(k)).applyMatrix4(it.m);
        pos[o * 3] = vec.x;
        pos[o * 3 + 1] = vec.y;
        pos[o * 3 + 2] = vec.z;
        if (vec.y < lo) lo = vec.y;
        if (vec.y > hi) hi = vec.y;
        const ao = (FOOT_AO + (1 - FOOT_AO) * THREE.MathUtils.smoothstep(y0 * sy, 0, FOOT_H * sy)) * K16;
        col[o * 4] = this.q16(C.getX(k) * ao);
        col[o * 4 + 1] = this.q16(C.getY(k) * ao);
        col[o * 4 + 2] = this.q16(C.getZ(k) * ao);
        col[o * 4 + 3] = this.q16((T ? T.getX(k) : 0) * 65535);
        ic[o * 4] = ir;
        ic[o * 4 + 1] = ig;
        ic[o * 4 + 2] = ib;
        ic[o * 4 + 3] = this.q16((G ? G.getX(k) : 0) * 65535);
      }
      for (let k = 0; k < w.idx.length; k++) idx[ix + k] = base + w.idx[k];
      const street = hasStreetForm(it.key) ? { key: it.key, m: new Float32Array(e), color: it.color.clone(), geo: g, of: seg, i: ix - i.start, v: base - v.start, lent: false, gone: false } : undefined;
      ix += w.idx.length;
      seg.items.push({ street, key: it.key, x: e[12], z: e[14], y0: lo, y1: hi, fp: [e[0], e[2], e[5], e[10], e[12], e[13], e[14]].map(r3).join(',') + '#' + [it.color.r, it.color.g, it.color.b].map(r3).join(',') });
    }
    // O resto das faixas (a peça tinha mais coisa antes, ou a sobra que veio junto) fica sem área.
    const vEnd = v.start + Math.max(v.count, vNeed), iEnd = i.start + Math.max(i.count, iNeed);
    if (o < vEnd) pos.fill(0, o * 3, vEnd * 3);
    if (ix < iEnd) idx.fill(0, ix, iEnd);
    this.vs.touch(v.start, vEnd);
    this.is.touch(i.start, iEnd);
    v.count = vNeed;
    i.count = iNeed;
    this.settle();
  }

  /** Junta as faixas quando as sobras ficaram grandes demais e põe a faixa desenhada no fim do que está em uso. */
  private settle() {
    this.boundsDirty = true;
    if (this.vs.needsCompact() || this.is.needsCompact()) this.compact();
    this.mesh.geometry.setDrawRange(0, this.is.used);
  }

  /** Um valor já na escala dos 16 bits, arredondado e preso à faixa (o corte é contado). */
  private q16(x: number) {
    if (x >= 0 && x <= 65535) return Math.round(x);
    this.clipped++;
    return x > 65535 ? 65535 : 0;
  }

  /** Manda à GPU só as faixas alteradas (vértices e índices têm a sua cada um). */
  flush() {
    const g = this.mesh.geometry;
    const vAttrs = ['position', 'color', 'iColor'].map((k) => g.getAttribute(k) as THREE.BufferAttribute), iAttr = g.index!;
    const send = (attrs: THREE.BufferAttribute[], s: Space) => {
      for (const a of attrs) {
        if (this.full) {
          a.clearUpdateRanges();
          a.needsUpdate = true;
        } else if (s.lo < s.hi) {
          // A camada escondida (de longe, ou o bloco fora de vista) não é desenhada e guarda a faixa pendente: a nova se soma a ela
          // (`widen`), senão a primeira troca se perderia e o índice apontaria para vértices velhos.
          widen(a, s.lo * a.itemSize, (s.hi - s.lo) * a.itemSize);
          a.needsUpdate = true;
        }
      }
      s.lo = Infinity;
      s.hi = 0;
    };
    send(vAttrs, this.vs);
    send([iAttr], this.is);
    this.full = false;
    if (!this.boundsDirty) return;
    this.boundsDirty = false;
    // A esfera cobre o que os enfeites ocupam (as faixas vazias ficam na origem e não contam).
    const box = this.bounds.makeEmpty();
    for (const s of this.segs.values()) for (const it of s.items) {
      box.expandByPoint(vec.set(it.x, it.y0, it.z));
      box.expandByPoint(vec.set(it.x, it.y1, it.z));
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
   * Enfeites vivos, triângulos em uso (índices em uso ÷ 3), vértices até o fim da última faixa (`used`), nas sobras (`holed`) e de
   * capacidade dos buffers (`cap`): `used`, `holed` e `cap` seguem em VÉRTICES, como antes da indexação (os índices têm `iUsed`,
   * `iHoled` e `iCap`); `bytes` soma os quatro buffers; vezes que as faixas foram juntadas e valores de cor cortados pelos 16
   * bits (depuração).
   */
  get stats() {
    let items = 0, tris = 0;
    for (const s of this.segs.values()) {
      items += s.items.length;
      tris += s.i.count / 3;
    }
    return {
      items, tris, used: this.vs.used, holed: this.vs.holed, cap: this.vs.cap, iUsed: this.is.used, iHoled: this.is.holed, iCap: this.is.cap,
      bytes: this.pos.byteLength + this.col.byteLength + this.ic.byteLength + this.idx.byteLength, compactions: this.compactions, clipped: this.clipped,
    };
  }

  dispose() {
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    // A malha também: o material dos enfeites dura a sessão e seguraria esta malha, com os vértices dela (ver `Chunk.dispose`).
    retire(this.mesh);
  }
}
