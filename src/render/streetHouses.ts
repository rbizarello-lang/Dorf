import * as THREE from 'three/webgpu';
import { housesAtEra } from '../themes/progress';
import type { Theme } from '../themes/types';
import { type Acabado, acabamentoJob } from './kits/acabamento';
import { ACABAMENTOS } from './kits/acabamentosDaRua';
import { STREET_HOUSES } from './kits/casasDaRua';
import { fechaPorBaixo } from './kits/fachada';
import { pasDaRua } from './kits/pasDaRua';
import { KitMesh } from './kitMesh';
import { BODY, type Lib, instGeometry, packKit, roofSignal, setInstColor } from './lib';
import { Pool, poolKey } from './pool';
import { retire } from './retire';
import { wallCode } from './streetDetail';
import { FOOT_HALF } from './tileBuilder';
import { markScale } from './villageMark';

// As casas do passeio na rua (`Theme.streetHouses`): as mais próximas de quem anda saem do lote do mapa, emprestadas, para um lote com a
// casa inteira (porta, caixilho, cordões, telha por telha), como as árvores de perto em `closeTrees.ts`. No mapa nenhuma está emprestada.
// Igreja, moinho e Centro da vila entram do mesmo jeito, com a forma do mapa coberta de telha, tábua e caixilho (`kits/acabamento.ts`); o
// Centro é uma malha só, fora dos lotes: a dele some enquanto a da rua está no lugar.
// As pás do moinho trocam de forma no lote da vida, todas de uma vez (`kits/pasDaRua.ts`).
// Cada forma é montada na primeira vez que alguém chega perto dela, uma por quadro, durante a descida.
/** Alcance em volta de quem anda e teto de cada espécie, a folga de quem já está emprestada e o passo que pede outra rodada. */
const KINDS = { wall: [3, 40], roof: [3, 40], mark: [4.2, 4], mill: [3, 5] } as const;
type Kind = keyof typeof KINDS;
const KEEP = 0.5, STEP = 0.12;
/** Milissegundos por quadro para montar uma igreja, um moinho ou o Centro: o piso, e a parte do quadro anterior numa máquina lenta. */
const SLICE = 6, SHARE = 0.3;
/** A telha das igrejas e do Centro é maior que a das casas: há muito mais telhado, e ele fica no alto. */
const GRAIN = { mark: 1.5, mill: 1.1, center: 1.3 };
const tmpM = new THREE.Matrix4(), tmpColor = new THREE.Color(), white = new THREE.Color('#ffffff');

const kindOf = (key: string): Kind | null => (key.startsWith('wall:') ? 'wall' : key.startsWith('roof:') ? 'roof' : key === 'landmark' || key.startsWith('landmark:') ? 'mark' : key === 'mill' || key === 'mill:water' ? 'mill' : null);
interface Loan { to: Pool; ci: number; m: Float32Array }

export class StreetHouses {
  constructor(private readonly h: { readonly pools: ReadonlyMap<string, Pool>; readonly lib: Lib; readonly staticRoot: THREE.Group; readonly center?: THREE.InstancedMesh | null; shapeSails?(geo: THREE.BufferGeometry | null): void }) {}

  private theme: Theme | null = null;
  /** Por chave do kit (`idOf`); nulo = a família não desenha essa casa. */
  private readonly forms = new Map<string, THREE.BufferGeometry | null>();
  private era = -1;
  private readonly lots = new Map<string, Pool>();
  private readonly lent = new Map<Pool, Map<number, Loan>>();
  private readonly touched = new Set<Pool>();
  /** As pás de perto, enquanto estão no lote da vida. */
  private sails: THREE.BufferGeometry | null = null;
  private at = new THREE.Vector2(1e9, 1e9);
  /** Falta montar uma forma, ou uma peça mexeu numa casa: a rodada se repete no próximo quadro. */
  private dirty = true;

  /** Depuração (`__casas`): quantas casas estão emprestadas e quantas formas já foram montadas. */
  stats() {
    let houses = 0, marks = 0;
    for (const [p, of] of this.lent) {
      const kind = kindOf(p.tag);
      if (kind === 'wall') houses += of.size;
      else if (kind !== 'roof') marks += of.size;
    }
    return { houses, marks, center: !!this.center, forms: [...this.forms].filter(([k, g]) => g && k !== 'sails' && !k.includes('roof:')).length };
  }

  private readonly giveBack = (p: Pool, i: number) => {
    const of = this.lent.get(p), loan = of?.get(i);
    if (!loan) return;
    p.show(i, loan.m);
    loan.to.remove(loan.ci);
    of!.delete(i);
    this.touched.add(p).add(loan.to);
    this.dirty = true;
  };

  private flush() {
    for (const p of this.touched) p.flush();
    this.touched.clear();
    for (const p of this.lots.values()) p.mesh.visible = p.live > 0;
  }

  /** Devolve todas ao mapa. */
  restore() {
    this.worked = Infinity;
    this.dropCenter();
    if (this.sails) this.h.shapeSails?.((this.sails = null));
    if (!this.lent.size) return;
    for (const [p, of] of this.lent) {
      for (const i of [...of.keys()]) this.giveBack(p, i);
      p.guard = null;
    }
    this.lent.clear();
    this.flush();
    this.dirty = true;
  }

  /** O mapa vai trocar de casas (era, tema, mapa refeito): devolve as emprestadas e solta os lotes. `forget` = os lotes do mapa já se foram. */
  reset(forget = false) {
    if (forget) this.lent.clear(), this.dropCenter();
    else this.restore();
    this.touched.clear();
    for (const p of this.lots.values()) p.dispose();
    this.lots.clear();
    this.job = null;
    this.dirty = true;
  }

  /** Casa e Centro são de uma era; marco e moinho são os mesmos em todas. */
  private idOf(key: string) {
    const kind = kindOf(key);
    return kind === 'mark' || kind === 'mill' ? key : `${this.h.lib.era}:${key}`;
  }
  private form(key: string) {
    return this.forms.get(this.idOf(key));
  }
  private keep(id: string, g: THREE.BufferGeometry | null) {
    this.forms.set(id, g && packKit(g));
  }
  /** Solta as formas: todas, ou só as de outras eras (a vila não volta de era, e um Centro ocupa alguns megabytes). */
  private forget(all: boolean) {
    for (const [id, g] of this.forms) if (all || (/^\d/.test(id) && !id.startsWith(`${this.h.lib.era}:`))) {
      g?.dispose();
      this.forms.delete(id);
    }
  }
  /** A igreja, o moinho ou o Centro em obra: leva alguns quadros e termina antes de a próxima começar. */
  private job: { id: string; run: Generator<void, Acabado> } | null = null;
  private worked = 0;
  private work() {
    const { id, run } = this.job!, now = performance.now(), until = now + Math.max(SLICE, Math.min(100, (now - this.worked) * SHARE));
    this.worked = now;
    while (performance.now() < until) {
      const r = run.next();
      if (!r.done) continue;
      this.job = null;
      this.dirty = true;
      this.keep(id, r.value.body);
      if (id.endsWith('center')) this.keep(`${id}+`, r.value.cloth);
      return;
    }
  }
  private build(theme: Theme, key: string) {
    const lib = this.h.lib, kind = key === 'center' ? key : kindOf(key), id = this.idOf(key);
    if (kind === 'mark' || kind === 'mill' || kind === 'center') {
      const scale = kind === 'mark' ? markScale(theme) : kind === 'center' ? (theme.centerScale ?? 1) : 1;
      this.job = { id, run: acabamentoJob(lib.geo(kind === 'center' ? `center:${lib.era}` : key)!, ACABAMENTOS[theme.streetHouses!], scale, GRAIN[kind]) };
      this.worked = performance.now();
      return;
    }
    const i = +key.slice(5), k = housesAtEra(theme, lib.era)[i], made = STREET_HOUSES[theme.streetHouses!](k, theme.window), body = BODY[k.body];
    if (made) (made.wall = fechaPorBaixo(made.wall, body.w * FOOT_HALF, body.d * FOOT_HALF)).userData.near = wallCode(k);
    this.keep(this.idOf(`wall:${i}`), made && made.wall);
    this.keep(this.idOf(`roof:${i}`), made && roofSignal(k, made.roof, made.ridge));
  }

  // ---------------------------------------------------------------- Centro da vila

  /** As malhas da rua no lugar do Centro do mapa: a obra e os panos das bandeiras, que levam a cor da casa. */
  private center: { of: THREE.InstancedMesh; mine: KitMesh[] } | null = null;
  private seen: THREE.InstancedMesh | null = null;
  private dropCenter() {
    if (!this.center) return;
    this.center.of.visible = true;
    for (const m of this.center.mine) {
      this.h.staticRoot.remove(m);
      m.geometry.dispose();
      retire(m);
    }
    this.center = null;
    this.dirty = true;
  }
  private raiseCenter(of: THREE.InstancedMesh) {
    const body = this.form('center')!, cloth = this.form('center+')!, ink = of.geometry.getAttribute('iColor').array;
    const mine = [body, cloth].filter(Boolean).map((g) => {
      const m = new KitMesh(instGeometry(g, 1), this.h.lib.material('center'), 1);
      m.setMatrixAt(0, tmpM.fromArray(of.instanceMatrix.array));
      setInstColor(m, 0, g === cloth ? tmpColor.fromArray(ink) : white);
      m.castShadow = of.castShadow;
      m.receiveShadow = true;
      m.computeBoundingSphere();
      this.h.staticRoot.add(m);
      return m;
    });
    of.visible = false;
    this.center = { of, mine };
  }

  /** Um quadro do passeio, com quem anda em (x, z); `on` falso = de volta ao mapa. */
  step(theme: Theme, on: boolean, x: number, z: number) {
    if (!on || !theme.streetHouses) return this.restore();
    if (theme !== this.theme) {
      this.reset();
      this.forget(true);
      this.theme = theme;
    }
    if (this.era !== this.h.lib.era) this.forget(false), (this.era = this.h.lib.era);
    const plain = this.h.lib.geo('sails');
    if (plain && !this.forms.has('sails')) this.keep('sails', pasDaRua(plain));
    this.sails = this.forms.get('sails') ?? null;
    if (this.sails) this.h.shapeSails?.(this.sails);
    const center = this.h.center ?? null;
    if (this.center?.of !== center) this.dropCenter();
    // O Centro que acabou de assentar na era nova entra mesmo com quem anda parado.
    if (this.seen !== center) (this.seen = center), (this.dirty = true);
    // A cota do Centro muda quando a peça dele refaz a encosta.
    if (this.center && center) for (const { instanceMatrix: m } of this.center.mine) {
      if (m.array[13] === center.instanceMatrix.array[13]) continue;
      m.array[13] = center.instanceMatrix.array[13];
      m.needsUpdate = true;
    }
    const still = Math.hypot(x - this.at.x, z - this.at.y) < STEP;
    // Com uma obra em curso, quem anda continua recebendo as casas que já têm forma.
    if (this.job) {
      this.work();
      if (!this.job || still) return;
    } else if (!this.dirty && still) return;
    this.dirty = false;
    this.at.set(x, z);
    let missing = '', miss = Infinity;
    for (const kind of ['wall', 'roof', 'mark', 'mill'] as const) {
      const [reach, most] = KINDS[kind];
      const near: { p: Pool; i: number; d: number }[] = [];
      for (const [id, p] of this.h.pools) {
        const key = poolKey(id);
        if (kindOf(key) !== kind) continue;
        const of = this.lent.get(p), a = p.mesh.instanceMatrix.array as Float32Array, form = this.form(key);
        if (form === null) continue;
        for (let i = 0; i < p.count; i++) {
          const loan = of?.get(i), o = i * 16;
          if (!loan && a[o + 5] === 0) continue;
          const d = Math.hypot((loan ? loan.m[12] : a[o + 12]) - x, (loan ? loan.m[14] : a[o + 14]) - z) - (loan ? KEEP : 0);
          if (d > reach) continue;
          if (form) near.push({ p, i, d });
          else if (d < miss) (miss = d), (missing = key);
        }
      }
      near.sort((p, q) => p.d - q.d);
      near.length = Math.min(near.length, most);
      const keep = new Map<Pool, Set<number>>();
      for (const { p, i } of near) (keep.get(p) ?? keep.set(p, new Set()).get(p)!).add(i);
      for (const [p, of] of this.lent) if (kindOf(p.tag) === kind) for (const i of [...of.keys()]) if (!keep.get(p)?.has(i)) this.giveBack(p, i);
      for (const { p, i } of near) if (!this.lent.get(p)?.has(i)) this.lend(kind, p, i);
    }
    this.flush();
    // O Centro é uma forma como as outras, a última da fila.
    if (!missing && center && !this.center && Math.hypot(x, z) < KINDS.mark[0]) {
      if (this.form('center')) this.raiseCenter(center);
      else missing = 'center';
    }
    // Devolver as que ficaram longe não pede outra rodada; montar a forma que falta, sim.
    this.dirty = !!missing || !!this.job;
    if (missing && !this.job) this.build(theme, missing);
  }

  private lend(kind: Kind, p: Pool, i: number) {
    let to = this.lots.get(p.tag);
    if (!to) {
      // O marco do mapa tem material próprio, liso; na rua ele é de tijolo, reboco ou tábua como as casas.
      const mat = this.h.lib.material(kind === 'mark' || kind === 'mill' ? 'center' : p.tag);
      to = new Pool(this.form(p.tag)!, mat, this.h.staticRoot, this.h.lib.castsShadow(p.tag), KINDS[kind][1]);
      to.tag = p.tag;
      this.lots.set(p.tag, to);
    }
    const m = p.matrixAt(i, new Float32Array(16)), ci = to.add(tmpM.fromArray(m), p.colorAt(i, tmpColor));
    p.guard = this.giveBack;
    p.hide(i);
    let of = this.lent.get(p);
    if (!of) this.lent.set(p, (of = new Map()));
    of.set(i, { to, ci, m });
    this.touched.add(p).add(to);
  }
}
