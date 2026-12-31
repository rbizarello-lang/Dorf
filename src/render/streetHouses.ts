import * as THREE from 'three/webgpu';
import { housesAtEra } from '../themes/progress';
import type { Theme } from '../themes/types';
import { acabamentoJob } from './kits/acabamento';
import { ACABAMENTOS } from './kits/acabamentosDaRua';
import { STREET_HOUSES } from './kits/casasDaRua';
import { fechaPorBaixo } from './kits/fachada';
import { pasDaRua } from './kits/pasDaRua';
import { TERMINUS_SCALE } from './kits/terminus';
import { KitMesh, shadeFirst } from './kitMesh';
import { BODY, type Lib, instGeometry, packKit, packed, roofSignal, setInstColor } from './lib';
import { Pool, poolKey } from './pool';
import { retire } from './retire';
import type { Slices } from './slices';
import { NEAR_LOT, wallCode } from './streetDetail';
import { barnSize, FARM_SIZE } from './livingBuild';
import { FOOT_HALF } from './tileBuilder';
import { markScale } from './villageMark';

// As casas do passeio na rua (`Theme.streetHouses`): as mais próximas de quem anda saem do lote do mapa, emprestadas, para um lote com a
// casa inteira (porta, caixilho, cordões, telha por telha), como as árvores de perto em `closeTrees.ts`.
// No tabuleiro, com a câmera perto, valem as casas mais próximas do olho que estão na tela (`view`): só o que se vê grande paga a forma cheia,
// e o custo não cresce com o mapa. A troca é uma dissolução (`Pool.melt`), porque algumas casas mudam de silhueta.
// Igreja, moinho, Centro da vila e as construções do campo (celeiro, anexo do quintal, sítio) entram do mesmo jeito, com a forma do mapa coberta de telha, tábua e caixilho (`kits/acabamento.ts`); o
// Centro é uma malha só, fora dos lotes: a dele some enquanto a da rua está no lugar.
// As pás do moinho trocam de forma no lote da vida, todas de uma vez (`kits/pasDaRua.ts`).
// Cada forma é montada na primeira vez que alguém chega perto dela, uma por vez e em fatias (`slices.ts`), durante a descida.
/** Alcance em volta de quem anda e teto de cada espécie, a folga de quem já está emprestada e o passo que pede outra rodada. */
const KINDS = { wall: [3, 40], roof: [3, 40], mark: [4.2, 4], mill: [3, 5], farm: [3.6, 8] } as const;
type Kind = keyof typeof KINDS;
const KEEP = 0.5, STEP = 0.12;
/** No tabuleiro: até onde do olho, a folga da tela para entrar e para sair, a altura do meio da casa, a duração da troca (s) e de quantos em quantos quadros a escolha se refaz. */
const VIEW = { reach: 15, enter: 1.08, stay: 1.25, mid: 0.2, fade: 0.45, every: 4 };
const tmpVP = new THREE.Matrix4();
/** A telha das igrejas e do Centro é maior que a das casas: há muito mais telhado, e ele fica no alto. */
const GRAIN = { mark: 1.5, mill: 1.1, center: 1.3, farm: 1 };
const tmpM = new THREE.Matrix4(), tmpColor = new THREE.Color(), white = new THREE.Color('#ffffff');

/** Construções soltas da peça: as do campo, a do fim de linha, a estação e os segredos que são prédio. */
export const BUILT = /^(barn$|shed$|farm:|terminus|depot$|special:station$|egg:(abadia|lavoir|acucar|pouso|pombal)$)/;
/** A escala dela no mapa: a telha e o caixilho saem no tamanho dos das casas. */
export function builtScale(theme: Theme, key: string) {
  if (key === 'barn') return barnSize(theme.barn.style);
  if (key.startsWith('farm:')) return FARM_SIZE;
  if (key.startsWith('egg:')) for (const e of theme.eggs ?? []) for (const x of e.effect) if (x.kind === 'kit' && key === `egg:${x.kit}`) return x.scale ?? 1;
  return key === 'shed' ? 1 : TERMINUS_SCALE;
}
const kindOf = (key: string): Kind | null => (BUILT.test(key) ? 'farm' : key.startsWith('wall:') ? 'wall' : key.startsWith('roof:') ? 'roof' : key === 'landmark' || key.startsWith('landmark:') ? 'mark' : key === 'mill' || key === 'mill:water' ? 'mill' : null);
/** `k` = quanto da forma de perto já entrou (1 = a do mapa está escondida); `up` = entrando. */
interface Loan { to: Pool; ci: number; m: Float32Array; k: number; up: boolean }

export class StreetHouses {
  constructor(private readonly h: { readonly slices: Pick<Slices, 'run'>; readonly pools: ReadonlyMap<string, Pool>; readonly lib: Lib; readonly staticRoot: THREE.Group; readonly center?: THREE.InstancedMesh | null; shapeSails?(geo: THREE.BufferGeometry | null): void }) {}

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
  /** A escolha precisa se refazer já, mesmo com uma forma em obra: a câmera andou ou uma peça foi refeita. */
  private stale = false;
  /** Há forma em obra ou casa trocando. */
  get busy() {
    return !!this.job || this.dirty || this.fading;
  }

  /** Há troca de forma em curso, também a de quem volta com a câmera já longe. */
  get fading() {
    return this.melting.size > 0 || this.centerFades;
  }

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

  /** Casas no meio da troca de forma. */
  private readonly melting = new Map<Loan, { p: Pool; i: number }>();
  /** Lugares de onde a casa saiu porque a peça foi refeita: a que voltar ali entra inteira, sem piscar. */
  private readonly kept = new Set<string>();
  /** A próxima rodada troca de uma vez as casas que já têm forma: o mapa foi refeito (desfazer) com elas na tela. */
  private cut = false;
  private readonly spot = (p: Pool, m: ArrayLike<number>, o = 0) => `${p.tag}|${m[o + 12].toFixed(2)}|${m[o + 14].toFixed(2)}`;
  /** Emprestadas, para quem escreve nelas (`Growth.instMatrix`): por lote do mapa e instância. */
  loans(p: Pool): ReadonlyMap<number, Loan> | undefined {
    return this.lent.get(p);
  }
  /** A era vai virar: `reset`, e quem estava de perto com a forma de cada chave. A reforma segura essas casas assim até a vez delas (`Works.renew`). */
  turnEra() {
    const who = new Map<Pool, Set<number>>(), forms = new Map<string, THREE.BufferGeometry>();
    for (const [p, of] of this.lent) {
      const form = /^(wall|roof):/.test(p.tag) && this.lots.get(p.tag)?.shape, ids = [...of].filter(([, l]) => l.up).map(([i]) => i);
      if (form && ids.length) who.set(p, new Set(ids)), forms.set(p.tag, form);
    }
    this.reset();
    return { who, forms };
  }
  private readonly guard = (p: Pool, i: number) => {
    const loan = this.lent.get(p)?.get(i);
    if (loan?.up) this.kept.add(this.spot(p, loan.m));
    this.stale = true;
    this.giveBack(p, i);
  };
  private readonly giveBack = (p: Pool, i: number) => {
    const of = this.lent.get(p), loan = of?.get(i);
    if (!loan) return;
    this.melting.delete(loan);
    p.show(i, loan.m);
    loan.to.remove(loan.ci);
    of!.delete(i);
    this.touched.add(p).add(loan.to);
    this.dirty = true;
  };

  /** Junta no começo de cada lote as casas que ficaram espalhadas depois de outras saírem, e corta as vagas do fim. */
  private tidy() {
    const was = new Float32Array(16);
    for (const p of this.lots.values()) p.trim();
    for (const of of this.lent.values()) for (const loan of of.values()) {
      const { to, ci } = loan;
      if (ci < to.live) continue;
      loan.ci = to.add(tmpM.fromArray(to.matrixAt(ci, was)), to.colorAt(ci, tmpColor));
      to.remove(ci);
      to.trim();
      this.touched.add(to);
    }
  }
  private flush() {
    for (const p of this.touched) p.flush();
    this.touched.clear();
    for (const p of this.lots.values()) p.mesh.visible = p.live > 0;
  }
  /** Leva adiante as trocas de forma; `dt` em segundos de verdade, como a câmera. */
  private stepMelt(dt: number) {
    if (this.centerFades) this.fadeCenter(dt);
    if (!this.melting.size) return;
    for (const [loan, { p, i }] of [...this.melting]) {
      loan.k = Math.min(1, Math.max(0, loan.k + (loan.up ? dt : -dt) / VIEW.fade));
      if (loan.k === 0) {
        this.giveBack(p, i);
        continue;
      }
      const whole = loan.k === 1;
      if (whole) this.melting.delete(loan), p.hide(i);
      else {
        // Quem volta estava escondido no lote do mapa: reaparece por baixo da que sai.
        if (!loan.up) p.show(i, loan.m);
        p.melt(i, loan.k);
      }
      loan.to.melt(loan.ci, whole ? 0 : -loan.k);
      this.touched.add(p).add(loan.to);
    }
    if (!this.melting.size) this.tidy();
    this.flush();
  }

  /** Devolve todas ao mapa. */
  restore() {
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
    this.cut ||= [...this.lent.values()].some((of) => of.size > 0);
    if (forget) this.lent.clear(), this.melting.clear(), this.dropCenter();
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
    return kind && kind !== 'wall' && kind !== 'roof' ? key : `${this.h.lib.eraOf(key)}:${key}`;
  }
  private form(key: string) {
    return this.forms.get(this.idOf(key));
  }
  /** `form` já vem intercalada (`packKit`): parede e telhado entram no mesmo quadro. */
  private keep(id: string, form: THREE.BufferGeometry | null) {
    if (form?.userData.near) form.userData.near += NEAR_LOT;
    this.forms.set(id, form);
  }
  /** Solta as formas: todas, ou só as de outras eras (a vila não volta de era, e um Centro ocupa alguns megabytes). */
  private forget(all: boolean) {
    for (const [id, g] of this.forms) if (all || (/^\d/.test(id) && this.idOf(id.slice(2).replace(/\+$/, '')) !== id.replace(/\+$/, ''))) {
      g?.dispose();
      this.forms.delete(id);
    }
  }
  /** A forma em obra: leva alguns quadros e termina antes de a próxima começar. */
  private job: Generator<void, true> | null = null;
  private work() {
    if (!this.h.slices.run(this.job!)) return;
    this.job = null;
    this.dirty = true;
  }
  /** Monta e guarda a forma de `key`: a casa inteira (parede e telhado), a igreja, o moinho ou o Centro. */
  private *raise(theme: Theme, key: string): Generator<void, true> {
    if (key === 'sails') {
      this.keep(key, yield* packed(pasDaRua(this.h.lib.geo(key)!)));
      return true;
    }
    const lib = this.h.lib, kind = key === 'center' ? key : kindOf(key), id = this.idOf(key);
    if (kind && kind !== 'wall' && kind !== 'roof') {
      const scale = kind === 'mark' ? markScale(theme) : kind === 'center' ? (theme.centerScale ?? 1) : kind === 'farm' ? builtScale(theme, key) : 1;
      const { body, cloth } = yield* acabamentoJob(lib.geo(kind === 'center' ? `center:${lib.eraOf(key)}` : key)!, ACABAMENTOS[theme.streetHouses!], scale, GRAIN[kind]);
      yield* shadeFirst(body);
      yield* packKit(body);
      if (cloth) yield* packKit(cloth);
      this.keep(id, body);
      if (kind === 'center') this.keep(`${id}+`, cloth);
      return true;
    }
    // A era pode virar no meio da obra: as chaves são as de quando ela começou.
    const i = +key.slice(5), wall = this.idOf(`wall:${i}`), roof = this.idOf(`roof:${i}`), k = housesAtEra(theme, lib.era)[i], body = BODY[k.body], job = STREET_HOUSES[theme.streetHouses!](k, theme.window);
    if (!job) {
      this.keep(wall, null);
      this.keep(roof, null);
      return true;
    }
    const made = yield* job, shut = fechaPorBaixo(made.wall, body.w * FOOT_HALF, body.d * FOOT_HALF);
    shut.userData.near = wallCode(k);
    yield;
    const top = roofSignal(k, made.roof, made.ridge);
    yield;
    yield* shadeFirst(shut);
    yield* shadeFirst(top);
    yield* packKit(shut);
    yield* packKit(top);
    this.keep(wall, shut);
    this.keep(roof, top);
    return true;
  }

  // ---------------------------------------------------------------- Centro da vila

  /** As malhas da rua no lugar do Centro do mapa: a obra e os panos das bandeiras, que levam a cor da casa. */
  private center: { of: THREE.InstancedMesh; mine: KitMesh[]; k: number; up: boolean } | null = null;
  private get centerFades() {
    return !!this.center && this.center.k !== (this.center.up ? 1 : 0);
  }
  /** O Centro troca de forma como as casas, com a mesma marca na matriz de cada malha. */
  private fadeCenter(dt: number) {
    const c = this.center!;
    c.k = Math.min(1, Math.max(0, c.k + (c.up ? dt : -dt) / VIEW.fade));
    if (c.k === 0 && !c.up) return this.dropCenter();
    this.markCenter();
  }
  private markCenter() {
    const { of, mine, k } = this.center!, whole = k === 1;
    of.visible = !whole;
    for (const m of [of, ...mine]) {
      m.instanceMatrix.array[3] = whole ? 0 : m === of ? k : -Math.max(k, 0.01);
      m.instanceMatrix.needsUpdate = true;
    }
  }
  private seen: THREE.InstancedMesh | null = null;
  private dropCenter() {
    if (!this.center) return;
    this.center.of.visible = true;
    this.center.of.instanceMatrix.array[3] = 0;
    this.center.of.instanceMatrix.needsUpdate = true;
    for (const m of this.center.mine) {
      this.h.staticRoot.remove(m);
      m.geometry.dispose();
      retire(m);
    }
    this.center = null;
    this.dirty = true;
  }
  private raiseCenter(of: THREE.InstancedMesh, cut: boolean) {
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
    this.center = { of, mine, k: cut ? 1 : 0, up: true };
    this.markCenter();
  }

  private readonly eye = { at: new THREE.Vector3(1e9, 1e9, 1e9), to: new THREE.Vector3(), aspect: 0, rev: -1, clock: 0 };
  /** Soma das escritas nos lotes do mapa: muda quando uma peça pousa ou é refeita. */
  private writes() {
    let n = 0;
    for (const p of this.h.pools.values()) if (p.tag && kindOf(p.tag)) n += p.rev;
    return n;
  }
  /** Um quadro do tabuleiro: as casas perto da câmera e na tela, com `ground` = a cota do chão sob o alvo; `on` falso = longe demais; `dt` 0 = de uma vez. */
  view(theme: Theme, on: boolean, camera: THREE.PerspectiveCamera, ground: number, dt: number) {
    const e = this.eye;
    if (!on) {
      // A câmera se afastou: as casas voltam à forma do mapa aos poucos.
      if (!this.lent.size && !this.center && !this.sails) return;
      // Sem a troca aos poucos (o shader não descarta nada: toque, `?casas=base`) as duas formas apareceriam juntas.
      if (dt <= 0) return this.restore();
      for (const [p, of] of this.lent) for (const [i, loan] of of) if (loan.up) (loan.up = false), this.melting.set(loan, { p, i });
      if (this.center) this.center.up = false;
      this.stepMelt(dt);
      if (!this.melting.size && !this.centerFades) this.restore();
      e.at.setScalar(1e9);
      return;
    }
    camera.updateMatrixWorld();
    const m = tmpVP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
    e.clock++;
    const moved = camera.position.distanceTo(e.at) > STEP || Math.hypot(m[3] - e.to.x, m[7] - e.to.y, m[11] - e.to.z) > 0.02 || camera.aspect !== e.aspect;
    if (e.clock >= VIEW.every && (moved || e.rev !== this.writes())) {
      e.at.copy(camera.position);
      e.to.set(m[3], m[7], m[11]);
      e.aspect = camera.aspect;
      e.clock = 0;
      this.stale = true;
    }
    const y = ground + VIEW.mid;
    this.round(theme, false, dt, camera.position.x, camera.position.z, (x, z, held) => {
      const w = m[3] * x + m[7] * y + m[11] * z + m[15], k = (held ? VIEW.stay : VIEW.enter) * w + 0.35 * m[5];
      if (w <= 0 || Math.abs(m[0] * x + m[4] * y + m[8] * z + m[12]) > k || Math.abs(m[1] * x + m[5] * y + m[9] * z + m[13]) > k) return Infinity;
      return w - (held ? KEEP : 0);
    }, VIEW.reach);
    if (!e.clock) e.rev = this.writes();
    this.stepMelt(dt);
  }

  /** Um quadro do passeio, com quem anda em (x, z); `on` falso = de volta ao mapa. Com `dt` (s) a troca de forma é aos poucos. */
  step(theme: Theme, on: boolean, x: number, z: number, dt = 0) {
    if (!on) return this.restore();
    this.round(theme, true, dt, x, z, (hx, hz, held) => Math.hypot(hx - x, hz - z) - (held ? KEEP : 0));
    this.stepMelt(dt);
  }

  /** Escolhe quem fica de perto: `far` diz a que distância está uma casa (`held` = já emprestada) e `reach`, o alcance (sem ele, o de cada espécie). */
  private round(theme: Theme, street: boolean, dt: number, x: number, z: number, far: (x: number, z: number, held: boolean) => number, reach = 0) {
    if (!theme.streetHouses) return this.restore();
    if (theme !== this.theme) {
      this.reset();
      this.forget(true);
      this.theme = theme;
    }
    if (this.era !== this.h.lib.era) this.forget(false), (this.era = this.h.lib.era);
    // As pás mudam de forma em todos os moinhos do mapa: no tabuleiro, só quando há um moinho de perto.
    if (street || this.sails || [...this.lent].some(([p, of]) => of.size && kindOf(p.tag) === 'mill')) {
      if (!this.job && !this.forms.has('sails') && this.h.lib.geo('sails')) this.job = this.raise(theme, 'sails');
      this.sails = this.forms.get('sails') ?? null;
      if (this.sails) this.h.shapeSails?.(this.sails);
    }
    const center = this.h.center ?? null;
    if (this.center?.of !== center) this.dropCenter();
    if (this.center) this.center.up = true;
    // O Centro que acabou de assentar na era nova entra mesmo com quem anda parado.
    if (this.seen !== center) (this.seen = center), (this.dirty = true);
    // A cota do Centro muda quando a peça dele refaz a encosta.
    if (this.center && center) for (const { instanceMatrix: m } of this.center.mine) {
      if (m.array[13] === center.instanceMatrix.array[13]) continue;
      m.array[13] = center.instanceMatrix.array[13];
      m.needsUpdate = true;
    }
    const still = !street || Math.hypot(x - this.at.x, z - this.at.y) < STEP;
    // Com uma obra em curso, quem anda continua recebendo as casas que já têm forma.
    if (this.job) {
      this.work();
      if (!this.job || (still && !this.stale)) return;
    } else if (!this.dirty && !this.stale && still) return;
    this.dirty = this.stale = false;
    this.at.set(x, z);
    const cut = this.cut || dt <= 0;
    let missing = '', miss = Infinity;
    for (const kind of ['wall', 'roof', 'mark', 'mill', 'farm'] as const) {
      const [round, most] = KINDS[kind], limit = reach || round;
      const near: { p: Pool; i: number; d: number }[] = [];
      for (const [id, p] of this.h.pools) {
        const key = poolKey(id);
        if (kindOf(key) !== kind) continue;
        const of = this.lent.get(p), a = p.mesh.instanceMatrix.array as Float32Array, form = this.form(key);
        if (form === null) continue;
        for (let i = 0; i < p.count; i++) {
          const loan = of?.get(i), o = i * 16;
          if (!loan && a[o + 5] === 0) continue;
          const d = loan ? far(loan.m[12], loan.m[14], loan.up) : far(a[o + 12], a[o + 14], false);
          if (d > limit) continue;
          if (form) near.push({ p, i, d });
          else if (d < miss) (miss = d), (missing = key);
        }
      }
      near.sort((p, q) => p.d - q.d);
      near.length = Math.min(near.length, most);
      const keep = new Map<Pool, Set<number>>();
      for (const { p, i } of near) (keep.get(p) ?? keep.set(p, new Set()).get(p)!).add(i);
      for (const [p, of] of this.lent) if (kindOf(p.tag) === kind) for (const [i, loan] of [...of]) {
        const stays = !!keep.get(p)?.has(i);
        if (!stays && cut) this.giveBack(p, i);
        else if (loan.up !== stays) (loan.up = stays), this.melting.set(loan, { p, i });
      }
      for (const { p, i } of near) if (!this.lent.get(p)?.has(i)) this.lend(kind, p, i, cut || this.kept.has(this.spot(p, p.mesh.instanceMatrix.array, i * 16)));
    }
    this.kept.clear();
    this.cut = false;
    if (!this.melting.size) this.tidy();
    this.flush();
    // O Centro é uma forma como as outras, a última da fila.
    if (!missing && center && !this.center && far(0, 0, false) < (reach || KINDS.mark[0])) {
      if (this.form('center')) this.raiseCenter(center, cut);
      else missing = 'center';
    }
    // Devolver as que ficaram longe não pede outra rodada; montar a forma que falta, sim.
    this.dirty = !!missing || !!this.job;
    if (!missing || this.job) return;
    this.job = this.raise(theme, missing);
    this.work();
  }

  private lend(kind: Kind, p: Pool, i: number, cut: boolean) {
    let to = this.lots.get(p.tag);
    if (!to) {
      // O marco do mapa tem material próprio, liso; na rua ele é de tijolo, reboco ou tábua como as casas.
      const mat = this.h.lib.material(kind === 'wall' || kind === 'roof' ? p.tag : 'center');
      to = new Pool(this.form(p.tag)!, mat, this.h.staticRoot, this.h.lib.castsShadow(p.tag), KINDS[kind][1]);
      to.tag = p.tag;
      this.lots.set(p.tag, to);
    }
    const m = p.matrixAt(i, new Float32Array(16));
    tmpM.fromArray(m).elements[7] = (i + 1) / 65536;
    const ci = to.add(tmpM, p.colorAt(i, tmpColor));
    p.guard = this.guard;
    const loan: Loan = { to, ci, m, k: cut ? 1 : 0, up: true };
    if (cut) p.hide(i);
    else to.melt(ci, -0.01), this.melting.set(loan, { p, i });
    let of = this.lent.get(p);
    if (!of) this.lent.set(p, (of = new Map()));
    of.set(i, loan);
    this.touched.add(p).add(to);
  }
}
