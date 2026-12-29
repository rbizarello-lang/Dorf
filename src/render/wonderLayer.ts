import * as THREE from 'three/webgpu';
import type { Board, Placed } from '../core/board';
import { flagField } from './kits/bandeiras';
import { hexToWorld, hkey } from '../core/hex';
import { keepIn, viaductPlan, viaductSpan, wallPlan, wallSpan, type ViaductPlan, type WallPlan, type WallSpan, type WonderSpan } from '../core/wonderSpan';
import type { Theme } from '../themes/types';
import { KitMesh } from './kitMesh';
import { WONDER_PODIUM, instGeometry, setInstColor, type Lib } from './lib';
import { VIA, deckAt, viaductDeck, type ViaductDeck, type ViaductGeo } from './kits/viaduto';
import { MUR, type WallGeo } from './kits/muralha';
import type { Quality } from './post';
import { CHIM } from './chimneys';
import type { TileBuild } from './tileBuilder';

// A maravilha (pódio, viaduto e muralha de paisagem) tirada do world.ts (ponto 7 da auditoria): o `World` cria a camada e a chama;
// o que ela lê dele chega pelo `WonderHost`, e o estado que muda (tabuleiro, tema, qualidade) por getter.

/** O que a camada da maravilha lê e pede ao `World`. */
export interface WonderHost {
  readonly board: Board | null;
  readonly theme: Theme;
  readonly quality: Quality;
  readonly lib: Lib;
  /** Onde as malhas da maravilha entram na cena (o bloco estático). */
  readonly staticRoot: THREE.Object3D;
  /** Peças com o kit de um segredo (o ovo é decidido quando a peça pousa); só a presença da chave importa aqui. */
  readonly eggKits: ReadonlyMap<number, unknown>;
  readonly reliefSeed: number;
  levelOf(q: number, r: number, board: Board | null): number;
  heightOf(q: number, r: number): number;
  heightAt(x: number, z: number): number;
  riseAt(x: number, z: number): number;
  /** A peça ainda está caindo (a maravilha só nasce depois que ela pousou). */
  isDropping(tile: Placed): boolean;
  /** Põe a peça na fila das Encostas se ela já foi montada (e ainda não está na fila). */
  queueHill(key: number): void;
  /** Distância da câmera ao alvo (a fumaça e os faróis só de perto). */
  readonly camDist: number;
  burst(x: number, z: number, kind: 'dust' | 'sparkle', n: number, y?: number, lift?: number): void;
  halo(x: number, z: number, strength?: number): void;
  flushBirds(x: number, z: number): void;
  onSmoke(x: number, y: number, z: number): void;
}

const tmpM = new THREE.Matrix4();
const tmpM2 = new THREE.Matrix4();
const tmpQ = new THREE.Matrix4();
const tmpColor = new THREE.Color();
const tmpQuat = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
/** Seções de andaime em volta da maravilha (3 por lado). */
const WONDER_SCAFFOLDS = 12;
/** O viaduto de paisagem montado (`Theme.wonder.span`): a malha, o trem e o relógio dele. `dirty` = uma peça do vão foi refeita. */
interface WonderSpanDraw {
  geo: ViaductGeo;
  loco: THREE.InstancedMesh;
  car: THREE.InstancedMesh;
  dirty: boolean;
  clock: number;
  puff: number;
}
/**
 * A muralha de paisagem (`Theme.wonder.span: 'muralha'`), ao lado da maravilha do canteiro e noutro lugar do mapa: a malha (alicerces,
 * corpo, remate), o andaime, os guardas da ronda e os relógios deles e dos faróis. `sig` = a muralha desenhada (as peças dela); `dirty` =
 * uma peça dela foi refeita; `grow` = segundos da obra que ainda aparece onde a muralha acabou de crescer, em `heads`.
 */
interface WallDraw {
  sig: string;
  geo: WallGeo;
  base: THREE.InstancedMesh;
  body: THREE.InstancedMesh;
  crown: THREE.InstancedMesh;
  scaffold: THREE.InstancedMesh;
  guard: THREE.InstancedMesh;
  dirty: boolean;
  clock: number;
  puff: number;
  grow: number;
  heads: WallGeo['works'][number];
}
/** Guardas da ronda: passo (unidades por segundo), pausa em cada ponta (s), quantos no máximo. Faróis: o ciclo do revezamento, o intervalo entre uma torre e a seguinte e quanto cada uma fumega (s). */
const PATROL = { speed: 0.045, pause: 3.2, max: 8 };
const BEACON = { cycle: 46, relay: 2.4, burn: 8, puff: 0.34 };

export class WonderLayer {
  constructor(private readonly h: WonderHost) {}

  /** Pódio, corpo, remate e andaime da maravilha: objetos avulsos, como o Centro. */
  private wonder: { key: number; x: number; y: number; z: number; base: THREE.InstancedMesh; body: THREE.InstancedMesh; crown: THREE.InstancedMesh; scaffold: THREE.InstancedMesh | null; span?: WonderSpanDraw; wall?: WallDraw } | null = null;
  /** Etapa mostrada (anda devagar até a etapa da regra) e a etapa alvo. */
  private wonderShown = 0;
  private wonderTarget = 0;

  disposeWonder() {
    if (!this.wonder) return;
    const wl = this.wonder.wall;
    for (const m of [this.wonder.base, this.wonder.body, this.wonder.crown, this.wonder.scaffold, this.wonder.span?.loco, this.wonder.span?.car, wl?.base, wl?.body, wl?.crown, wl?.scaffold, wl?.guard]) {
      if (!m) continue;
      this.h.staticRoot.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.wonder = null;
  }

  /**
   * Maravilha de paisagem (`Theme.wonder.span`): o vão escolhido no tabuleiro de agora (`core/wonderSpan.ts`), a planta do viaduto e as
   * casas por onde ele passa. Função das peças mais velhas que o canteiro, então é a mesma na jogada, no replay e na reconstrução; a
   * altura do tabuleiro (`deck`) é lida do chão quando a obra é montada pela primeira vez e fica.
   */
  private spanState: { board: Board; key: number; span: WonderSpan; plan: ViaductPlan; keys: Set<number>; sig: string; deck?: ViaductDeck } | null = null;
  private spanOf(): typeof this.spanState {
    const board = this.h.board, w = board?.wonder;
    if (!board || !w || this.h.theme.wonder?.span !== 'viaduto') return null;
    const st = this.spanState;
    if (st && st.board === board && st.key === w.tile.key) return st;
    // A peça com o kit de um segredo não recebe a montanha de além da ponta (o ovo é decidido quando a peça pousa).
    const span = viaductSpan(board, (q, r) => this.h.levelOf(q, r, board), (p) => this.h.eggKits.has(p.key));
    if (!span) return (this.spanState = null);
    // A semente e o tema entram na assinatura: outra partida com o canteiro na mesma casa lê a altura do próprio chão.
    const sig = `${this.h.theme.id}.${this.h.reliefSeed}.${w.tile.key}.${span.dir}.${span.bend}.${span.cells.length}.${span.mount.map((c) => c.key).join('.')}`;
    // A mesma obra num tabuleiro refeito na mesma sessão (desfazer) guarda a altura já lida: a ponte não pula.
    const deck = st && st.sig === sig ? st.deck : undefined;
    return (this.spanState = { board, key: w.tile.key, span, plan: viaductPlan(span, deck?.portal), keys: new Set([...span.cells, ...span.mount].map((c) => c.key)), sig, deck });
  }
  /**
   * A muralha de paisagem (`span: 'muralha'`): a origem e os braços escolhidos no tabuleiro de agora (`wallSpan`), refeitos quando chega
   * peça nova (a muralha cresce sobre as peças que chegam encostadas nas pontas). Função das peças e dos índices, então é a mesma na
   * jogada, no replay e na reconstrução.
   */
  private wallState: { board: Board; key: number; n: number; eggs: number; span: WallSpan; plan: WallPlan; keys: Set<number>; sig: string } | null = null;
  private wallOf(): typeof this.wallState {
    const board = this.h.board, w = board?.wonder;
    if (!board || !w || this.h.theme.wonder?.span !== 'muralha') return null;
    const st = this.wallState, eggs = this.h.eggKits.size;
    if (st && st.board === board && st.key === w.tile.key && st.n === board.list.length && st.eggs === eggs) return st;
    // A peça com o kit de um segredo fica fora (o ovo é decidido quando a peça pousa, antes desta conta).
    const span = wallSpan(board, (q, r) => this.h.levelOf(q, r, board), (p) => this.h.eggKits.has(p.key));
    if (!span) return (this.wallState = null);
    const sig = `${this.h.theme.id}.${this.h.reliefSeed}.m${span.cells.map((c) => c.key).join('.')}`;
    return (this.wallState = { board, key: w.tile.key, n: board.list.length, eggs, span, plan: wallPlan(span), keys: new Set(span.cells.map((c) => c.key)), sig });
  }
  /** A parte da assinatura da peça que muda quando a obra de paisagem passa por ela (a decoração debaixo da obra sai). */
  spanSig(at: { q: number; r: number }): string {
    const k = hkey(at.q, at.r), st = this.spanOf(), wl = this.wallOf();
    return (st?.keys.has(k) ? st.sig : '') + (wl?.keys.has(k) ? wl.sig : '');
  }
  /** Tira da peça o que ficaria dentro da obra: árvores, casas e enfeites ao pé dos pilares, debaixo do tabuleiro e na rocha do túnel, e junto da muralha. */
  clearSpan(tb: TileBuild, at: { q: number; r: number; rot: number }) {
    const k = hkey(at.q, at.r), st = this.spanOf(), wl = this.wallOf();
    const circles = [...(st?.keys.has(k) ? keepIn(st.plan, at.q, at.r) : []), ...(wl?.keys.has(k) ? keepIn(wl.plan, at.q, at.r) : [])];
    if (!circles.length) return;
    const o = hexToWorld(at.q, at.r), a = (at.rot * Math.PI) / 3, c = Math.cos(a), sn = Math.sin(a);
    const keep = circles.map(([x, z, rad]) => {
      const dx = x - o.x, dz = z - o.z;
      return [dx * c + dz * sn, -dx * sn + dz * c, rad * rad] as const;
    });
    if (!keep.length) return;
    const out = (x: number, z: number) => keep.some(([kx, kz, r2]) => (x - kx) ** 2 + (z - kz) ** 2 < r2);
    tb.decos = tb.decos.filter((d) => !out(d.x, d.z));
    const ch: number[] = [], yard: number[] = [];
    for (let i = 0; i < tb.chimneys.length; i += CHIM) if (!out(tb.chimneys[i], tb.chimneys[i + 2])) {
      if (tb.yardSmoke?.includes(i)) yard.push(ch.length);
      ch.push(...tb.chimneys.slice(i, i + CHIM));
    }
    tb.chimneys = ch;
    if (tb.yardSmoke) tb.yardSmoke = yard;
  }

  /** Cria a maravilha quando o canteiro assenta e acompanha a etapa; com `animate`, a obra sobe aos poucos e a conclusão é festejada. */
  syncWonder(board: Board, animate: boolean) {
    const w = board.wonder;
    if (!w) {
      this.disposeWonder();
      return;
    }
    if (!this.wonder || this.wonder.key !== w.tile.key) {
      // Só depois que a peça do canteiro pousou (ela ainda pode estar caindo).
      if (this.h.isDropping(w.tile)) return;
      this.disposeWonder();
      const mk = (key: string, shadow = true, geo = this.h.lib.geo(key), n = key === 'scaffold' ? WONDER_SCAFFOLDS : 1) => this.wonderMesh(key, geo, n, shadow);
      const { x, z } = hexToWorld(w.tile.q, w.tile.r);
      const scaffold = this.h.lib.geo('scaffold') ? mk('scaffold') : null;
      const st = this.spanOf();
      const geo = st && this.viaductGeo(st);
      if (st && geo) {
        // O viaduto é desenhado no mundo, com a origem no meio do canteiro; o trem só anda na obra pronta.
        const loco = mk('wonder:loco', true, this.h.lib.geo('wonder:loco'), 1), car = mk('wonder:car', true, this.h.lib.geo('wonder:car'), 2);
        loco.count = car.count = 0;
        this.wonder = { key: w.tile.key, x, y: 0, z, base: mk('wonder:base', true, geo.base), body: mk('wonder:body', true, geo.body), crown: mk('wonder:crown', true, geo.crown), scaffold, span: { geo, loco, car, dirty: false, clock: 0, puff: 0 } };
        // As peças do vão e da montanha perdem o que ficaria dentro da obra: entram na fila das Encostas (`clearSpan` na montagem).
        for (const c of [...st.span.cells, ...st.span.mount]) this.h.queueHill(c.key);
      } else {
        this.wonder = { key: w.tile.key, x, y: this.h.heightOf(w.tile.q, w.tile.r), z, base: mk('wonder:base'), body: mk('wonder:body'), crown: mk('wonder:crown'), scaffold };
      }
      this.wonderShown = animate ? 0 : w.stage;
      if (animate) this.h.burst(x, z, 'dust', 30);
    }
    this.syncWall(animate);
    const before = this.wonderTarget;
    this.wonderTarget = w.stage;
    if (!animate) this.wonderShown = w.stage;
    const full = board.rules.wonderStages;
    if (animate && w.stage === full && before < full) {
      // Maravilha pronta: anel dourado, brilhos e um bando de pássaros (no meio do vão, na de paisagem).
      const [fx, fz] = this.wonderFocus() ?? [this.wonder.x, this.wonder.z];
      this.h.halo(fx, fz, 2);
      this.h.flushBirds(fx, fz);
      this.h.burst(fx, fz, 'sparkle', 70, 0.4);
    }
    this.stepWonder(0, full);
  }

  /** Onde está o pódio da maravilha de um canteiro só (a de paisagem passa por cima do chão). */
  get podium(): { key: number; x: number; z: number } | null {
    const w = this.wonder;
    return w && !w.span && !w.wall ? { key: w.key, x: w.x, z: w.z } : null;
  }

  /** O meio da maravilha no chão (o meio do vão, na de paisagem), para a câmera e a festa; null sem maravilha. */
  wonderFocus(): [number, number] | null {
    if (!this.wonder) return null;
    const st = this.wonder.span && this.spanOf();
    return st ? st.plan.at(0.5) : [this.wonder.x, this.wonder.z];
  }

  /** Depuração (`window.__span`): o vão da maravilha de paisagem, a altura do tabuleiro, os arcos e o que está desenhado. */
  spanInfo() {
    const wl = this.wallOf(), D = this.wonder?.wall;
    if (wl) {
      const box = D ? new THREE.Box3().setFromBufferAttribute(D.geo.body.attributes.position as THREE.BufferAttribute) : null;
      return {
        kind: 'muralha', origin: [wl.span.origin.q, wl.span.origin.r, wl.span.origin.index], cells: wl.span.cells.map((c) => [c.q, c.r, c.index]), arms: wl.span.arms.map((a) => a.length), first: wl.span.first,
        len: wl.plan.len, gate: wl.plan.gate, towers: wl.plan.towers.length, side: wl.plan.side, bays: D?.geo.bays.length ?? 0, verts: D?.geo.bays[D.geo.bays.length - 1] ?? 0, drawn: D?.body.geometry.drawRange.count ?? 0,
        tris: D ? (D.geo.base.attributes.position.count + D.geo.body.attributes.position.count + D.geo.crown.attributes.position.count) / 3 : 0,
        box: box && [box.min.toArray(), box.max.toArray()], guards: D?.guard.count ?? 0, beacons: D?.geo.beacons.length ?? 0,
      };
    }
    const st = this.spanOf(), S = this.wonder?.span;
    if (!st) return null;
    const box = S ? new THREE.Box3().setFromBufferAttribute(S.geo.body.attributes.position as THREE.BufferAttribute) : null;
    return {
      cells: st.span.cells.map((c) => [c.q, c.r, c.index]), mount: st.span.mount.map((c) => [c.q, c.r, c.index]), dir: st.span.dir, bend: st.span.bend, len: st.plan.len, piers: st.plan.piers.length, deck: st.deck ?? null,
      bays: S?.geo.bays.length ?? 0, verts: S?.geo.bays[S.geo.bays.length - 1] ?? 0, drawn: this.wonder?.body.geometry.drawRange.count ?? 0,
      tris: S ? (S.geo.base.attributes.position.count + S.geo.body.attributes.position.count + S.geo.crown.attributes.position.count) / 3 : 0,
      box: box && [box.min.toArray(), box.max.toArray()], train: S ? S.loco.count + S.car.count : 0,
    };
  }

  /** Altura do chão desenhado num ponto do mundo (o platô e a encosta da peça). */
  private groundY = (x: number, z: number) => this.h.heightAt(x, z) + this.h.riseAt(x, z);

  /** Monta o viaduto do vão; a altura do tabuleiro é lida do chão só da primeira vez. */
  private viaductGeo(st: NonNullable<typeof this.spanState>): ViaductGeo | null {
    if (!st.deck) {
      // A boca do túnel pode vir para onde a via encontra o morro: a planta é refeita com ela (os círculos do que sai não mudam).
      st.deck = viaductDeck(st.plan, this.groundY);
      st.plan = viaductPlan(st.span, st.deck.portal);
    }
    const [ox, oz] = st.plan.at(0);
    return this.h.lib.viaduct(st.plan, st.deck, this.groundY, ox, oz, st.span.bend > 0 ? -1 : 1);
  }

  /** Um objeto da maravilha (pódio, corpo, remate, andaime, trem): instâncias na cor da casa, ou brancas no andaime e no trem. */
  private wonderMesh(key: string, geo: THREE.BufferGeometry | null, n = 1, shadow = true) {
    const color = key === 'scaffold' || key === 'wonder:loco' || key === 'wonder:car' ? '#ffffff' : key.endsWith(':crown') ? flagField(this.h.theme) : this.h.theme.ui.accent;
    const m = new KitMesh(instGeometry(geo ?? new THREE.BufferGeometry(), n), this.h.lib.material(key), n);
    for (let i = 0; i < n; i++) setInstColor(m, i, tmpColor.set(color));
    m.castShadow = shadow && this.h.quality !== 'low';
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.h.staticRoot.add(m);
    return m;
  }

  /**
   * Troca um objeto da maravilha por outro com a geometria nova (o viaduto refeito com o chão novo das peças do vão). Um objeto novo, e
   * não a geometria trocada no mesmo: no WebGL2 o objeto guardava os buffers da geometria jogada fora ("no buffer is bound").
   */
  private swapWonderMesh(m: THREE.InstancedMesh, key: string, geo: THREE.BufferGeometry) {
    this.h.staticRoot.remove(m);
    m.geometry.dispose();
    m.dispose();
    const n = this.wonderMesh(key, geo);
    n.visible = m.visible;
    return n;
  }

  stepWonder(dt: number, full = this.h.board?.rules.wonderStages ?? 6) {
    const W = this.wonder;
    if (!W || full <= 0) return;
    this.wonderShown = Math.min(this.wonderTarget, this.wonderShown + dt * 1.2);
    const k = this.wonderShown / full;
    if (W.span) {
      this.stepSpan(W, W.span, k, k >= 1, dt);
      return;
    }
    const { h, w } = this.h.lib.wonderSize;
    const y0 = WONDER_PODIUM;
    // O canteiro fica na cota do miolo plano da peça (`coreH` em `buildTile`), que muda quando uma vizinha refaz a encosta.
    const Wy = W.y + this.h.riseAt(W.x, W.z);
    W.base.setMatrixAt(0, tmpM.makeTranslation(W.x, Wy, W.z));
    W.body.setMatrixAt(0, tmpM.makeTranslation(W.x, Wy + y0, W.z).multiply(tmpM2.makeScale(1, Math.max(0.001, k), 1)));
    W.body.visible = k > 0.001;
    const done = this.wonderShown >= full;
    W.crown.visible = done;
    W.crown.setMatrixAt(0, tmpM.makeTranslation(W.x, Wy, W.z));
    if (W.scaffold) {
      // Andaime em volta da obra: três seções por lado, viradas para fora, da altura da obra.
      W.scaffold.visible = !done;
      const half = Math.min(0.36, w / 2 + 0.03), sy = Math.max(0.1, h * k + 0.06);
      let i = 0;
      for (let side = 0; side < 4; side++) {
        const ang = (side * Math.PI) / 2;
        for (const t of [-0.62, 0, 0.62]) {
          const lx = t * half, lz = half;
          const c = Math.cos(ang), sn = Math.sin(ang);
          tmpM.makeTranslation(W.x + lx * c + lz * sn, Wy + y0, W.z - lx * sn + lz * c).multiply(tmpM2.makeRotationY(ang)).multiply(tmpQ.makeScale(1.3, sy, 0.5));
          W.scaffold.setMatrixAt(i++, tmpM);
        }
      }
      W.scaffold.count = i;
      W.scaffold.instanceMatrix.needsUpdate = true;
    }
    for (const m of [W.base, W.body, W.crown]) m.instanceMatrix.needsUpdate = true;
    if (W.wall) this.stepWall(W.wall, k, done, dt);
  }

  /**
   * O viaduto de paisagem: arco por arco do canteiro para a ponta (`bays`, pela faixa de desenho do corpo), o cimbre de madeira sob o
   * arco em obra e, pronto, o trem que sai da estação, cruza o vale e entra no túnel, espera lá dentro e volta.
   */
  private stepSpan(W: NonNullable<typeof this.wonder>, S: WonderSpanDraw, k: number, done: boolean, dt: number) {
    const st = this.spanOf();
    if (!st) return;
    if (S.dirty) {
      // Uma peça do vão foi refeita (encosta nova): os pés dos pilares e da rocha seguem o chão; o tabuleiro fica onde estava.
      S.dirty = false;
      const geo = this.viaductGeo(st);
      if (geo) {
        S.geo = geo;
        W.base = this.swapWonderMesh(W.base, 'wonder:base', geo.base);
        W.body = this.swapWonderMesh(W.body, 'wonder:body', geo.body);
        W.crown = this.swapWonderMesh(W.crown, 'wonder:crown', geo.crown);
      }
    }
    const { geo } = S, [ox, oz] = st.plan.at(0);
    tmpM.makeTranslation(ox, 0, oz);
    for (const m of [W.base, W.body, W.crown]) {
      m.setMatrixAt(0, tmpM);
      m.instanceMatrix.needsUpdate = true;
    }
    const nB = geo.bays.length, total = geo.bays[nB - 1] ?? 0;
    const f = k * nB, i = Math.floor(f);
    let n = total;
    if (i < nB) {
      const a = i > 0 ? geo.bays[i - 1] : 0;
      n = a + Math.floor(((geo.bays[i] - a) * (f - i)) / 3) * 3;
    }
    W.body.geometry.setDrawRange(0, n);
    W.body.visible = n > 0;
    W.crown.visible = done;
    if (W.scaffold) {
      // O cimbre: três seções de andaime sob o arco em obra, do chão ao fecho, ao longo da via.
      W.scaffold.visible = !done;
      const wk = geo.works[Math.min(nB - 1, i)];
      let c = 0;
      if (wk && !done) {
        const cx = Math.cos(wk.ry), sz = Math.sin(wk.ry), sy = Math.max(0.05, wk.y1 - wk.y0);
        for (const t of [-0.09, 0, 0.09]) {
          tmpM.makeTranslation(wk.x + cx * t, wk.y0, wk.z + sz * t).multiply(tmpM2.makeRotationY(-wk.ry)).multiply(tmpQ.makeScale(0.62, sy, 0.62));
          W.scaffold.setMatrixAt(c++, tmpM);
        }
      }
      W.scaffold.count = c;
      W.scaffold.instanceMatrix.needsUpdate = true;
    }
    this.stepTrain(st.plan, S, done, dt);
  }

  /** Volta do trem do viaduto, em segundos: parado na estação, a ida, dentro do túnel e a volta (empurrado, como os da Ferrovia Rética). */
  private static readonly TRAIN = { wait: 7, tunnel: 9, speed: 0.17, gap: 0.078 };
  private stepTrain(plan: ViaductPlan, S: WonderSpanDraw, done: boolean, dt: number) {
    const st = this.spanState;
    if (!done || !st?.deck) {
      S.loco.count = S.car.count = 0;
      return;
    }
    const R = WonderLayer.TRAIN, L = plan.len;
    const s0 = plan.start - 0.03, s1 = plan.portal + 0.26, dist = s1 - s0, run = dist / R.speed;
    const cycle = 2 * (R.wait + run) + R.tunnel - R.wait;
    S.clock = (S.clock + dt) % cycle;
    const t = S.clock, ease = (u: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, u)))) / 2;
    let s = s0, moving = false;
    if (t < R.wait) s = s0;
    else if (t < R.wait + run) { s = s0 + dist * ease((t - R.wait) / run); moving = true; }
    else if (t < R.wait + run + R.tunnel) s = s1;
    else { s = s1 - dist * ease((t - R.wait - run - R.tunnel) / run); moving = true; }
    const hide = plan.portal + 0.03;
    const put = (m: THREE.InstancedMesh, i: number, si: number) => {
      if (si > hide) {
        m.setMatrixAt(i, tmpM.makeScale(0, 0, 0));
        return false;
      }
      const [x, z] = plan.at(si / L), h = plan.heading(si / L);
      tmpQuat.setFromAxisAngle(UP, -h);
      m.setMatrixAt(i, tmpM.compose(tmpV.set(x, deckAt(plan, st.deck!, si) + VIA.railTop, z), tmpQuat, tmpS.set(1, 1, 1)));
      return true;
    };
    const seen = put(S.loco, 0, s);
    put(S.car, 0, s - R.gap);
    put(S.car, 1, s - 2 * R.gap);
    S.loco.count = 1;
    S.car.count = 2;
    S.loco.instanceMatrix.needsUpdate = S.car.instanceMatrix.needsUpdate = true;
    // Fumaça da chaminé enquanto anda e só de perto (de longe o rolo é menor que um pixel).
    if (moving && seen && this.h.camDist < 16 && dt > 0) {
      S.puff -= dt;
      if (S.puff <= 0) {
        S.puff = 0.32;
        const [x, z] = plan.at(s / L), h = plan.heading(s / L);
        this.h.onSmoke(x + Math.cos(h) * 0.026, deckAt(plan, st.deck, s) + VIA.railTop + 0.056, z + Math.sin(h) * 0.026);
      }
    }
  }

  /** Monta a muralha da planta de agora, no chão de agora. */
  private wallGeo(st: NonNullable<typeof this.wallState>): WallGeo | null {
    const o = hexToWorld(st.span.origin.q, st.span.origin.r);
    return this.h.lib.wall(st.plan, this.groundY, o.x, o.z);
  }

  /**
   * Cria, refaz ou desfaz a muralha conforme o tabuleiro: ela nasce com o canteiro da maravilha e cresce quando chega peça encostada numa
   * ponta (`wallSpan`). Com `animate`, o trecho novo de uma muralha pronta aparece com poeira e andaime por uns segundos; as peças dela
   * entram na fila das Encostas, para tirar a decoração de perto do muro (`clearSpan`).
   */
  private syncWall(animate: boolean) {
    const W = this.wonder;
    if (!W) return;
    const st = this.wallOf();
    if (!st) {
      if (W.wall) {
        for (const m of [W.wall.base, W.wall.body, W.wall.crown, W.wall.scaffold, W.wall.guard]) {
          this.h.staticRoot.remove(m);
          m.geometry.dispose();
          m.dispose();
        }
        W.wall = undefined;
      }
      return;
    }
    if (W.wall?.sig === st.sig) return;
    const geo = this.wallGeo(st);
    if (!geo) return;
    const old = W.wall;
    const was = new Set(old ? (old.sig.split('.m')[1] ?? '').split('.').map(Number) : []);
    if (old) {
      old.base = this.swapWonderMesh(old.base, 'muralha:base', geo.base);
      old.body = this.swapWonderMesh(old.body, 'muralha:body', geo.body);
      old.crown = this.swapWonderMesh(old.crown, 'muralha:crown', geo.crown);
      old.geo = geo;
      old.sig = st.sig;
    } else {
      const mk = (key: string, g: THREE.BufferGeometry | null, n = 1) => this.wonderMesh(key, g, n);
      const guard = mk('muralha:guard', this.h.lib.geo('muralha:guard'), PATROL.max);
      const scaffold = mk('scaffold', this.h.lib.geo('scaffold'), 8);
      guard.count = scaffold.count = 0;
      W.wall = { sig: st.sig, geo, base: mk('muralha:base', geo.base), body: mk('muralha:body', geo.body), crown: mk('muralha:crown', geo.crown), scaffold, guard, dirty: false, clock: 0, puff: 0, grow: 0, heads: [] };
    }
    // As peças da muralha perdem o que ficaria junto do muro: a fila das Encostas as refaz (a assinatura delas mudou).
    for (const c of st.span.cells) this.h.queueHill(c.key);
    // A muralha pronta que cresce: poeira e andaime nas peças novas, por uns segundos.
    if (old && animate) {
      const fresh = st.span.cells.filter((c) => !was.has(c.key));
      W.wall!.heads = fresh.map((c) => {
        const o = hexToWorld(c.q, c.r);
        let best = 0, bd = Infinity;
        st.plan.pts.forEach(([x, z], i) => {
          const d = (x - o.x) ** 2 + (z - o.z) ** 2;
          if (d < bd) (bd = d), (best = i);
        });
        const [x, z] = st.plan.pts[best], g = this.groundY(x, z);
        this.h.burst(x, z, 'dust', 26);
        return { x, z, y0: g - 0.02, y1: geo.walk[best] + MUR.towerH * 0.6, ry: st.plan.heading(st.plan.s[best]) };
      });
      W.wall!.grow = W.wall!.heads.length ? 3.5 : 0;
    }
  }

  /** O meio da passagem da muralha, para a câmera (`window.__muralha`); null sem muralha. */
  wallFocus(): [number, number] | null {
    const st = this.wonder?.wall && this.wallOf();
    return st ? st.plan.at(st.plan.gate) : null;
  }

  /**
   * A muralha a cada quadro: a obra trecho a trecho da passagem para as pontas (`bays`), o andaime nas frentes da obra e, pronta, os
   * guardas da ronda entre as torres e os faróis que se revezam de uma ponta à outra (fumaça só de perto).
   */
  private stepWall(D: WallDraw, k: number, done: boolean, dt: number) {
    const st = this.wallOf();
    if (!st) return;
    if (D.dirty) {
      // Uma peça da muralha foi refeita (encosta nova): a muralha segue o chão.
      D.dirty = false;
      const geo = this.wallGeo(st);
      if (geo) {
        D.geo = geo;
        D.base = this.swapWonderMesh(D.base, 'muralha:base', geo.base);
        D.body = this.swapWonderMesh(D.body, 'muralha:body', geo.body);
        D.crown = this.swapWonderMesh(D.crown, 'muralha:crown', geo.crown);
      }
    }
    const { geo } = D, o = hexToWorld(st.span.origin.q, st.span.origin.r);
    tmpM.makeTranslation(o.x, 0, o.z);
    for (const m of [D.base, D.body, D.crown]) {
      m.setMatrixAt(0, tmpM);
      m.instanceMatrix.needsUpdate = true;
    }
    const nB = geo.bays.length, total = geo.bays[nB - 1] ?? 0;
    const f = k * nB, i = Math.floor(f);
    let n = total;
    if (i < nB) {
      const a = i > 0 ? geo.bays[i - 1] : 0;
      n = a + Math.floor(((geo.bays[i] - a) * (f - i)) / 3) * 3;
    }
    D.body.geometry.setDrawRange(0, n);
    D.body.visible = n > 0;
    D.crown.visible = done;
    // O andaime: nas frentes da obra em construção ou, na muralha pronta que cresceu, nas peças novas por uns segundos.
    D.grow = Math.max(0, D.grow - dt);
    const heads = !done ? geo.works[Math.min(nB - 1, i)] ?? [] : D.grow > 0 ? D.heads : [];
    let c = 0;
    for (const wk of heads) {
      const cx = Math.cos(wk.ry), sz = Math.sin(wk.ry), sy = Math.max(0.05, wk.y1 - wk.y0);
      for (const t of [-0.1, 0.1]) {
        if (c >= 8) break;
        tmpM.makeTranslation(wk.x + cx * t, wk.y0, wk.z + sz * t).multiply(tmpM2.makeRotationY(-wk.ry)).multiply(tmpQ.makeScale(0.7, sy, 0.62));
        D.scaffold.setMatrixAt(c++, tmpM);
      }
    }
    D.scaffold.count = c;
    D.scaffold.visible = c > 0;
    D.scaffold.instanceMatrix.needsUpdate = true;
    this.stepPatrol(st.plan, D, done, dt);
  }

  /** Altura do passadiço da muralha em `s`. */
  private wallWalk(plan: WallPlan, walk: number[], s: number) {
    let lo = 0, hi = plan.s.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (plan.s[m] <= s) lo = m;
      else hi = m;
    }
    const f = Math.min(1, Math.max(0, (s - plan.s[lo]) / Math.max(1e-9, plan.s[hi] - plan.s[lo])));
    return walk[lo] + (walk[hi] - walk[lo]) * f;
  }

  /** A ronda: um guarda por trecho entre a passagem e as torres, indo e vindo com uma pausa em cada ponta; e o revezamento dos faróis. */
  private stepPatrol(plan: WallPlan, D: WallDraw, done: boolean, dt: number) {
    if (!done) {
      D.guard.count = 0;
      return;
    }
    D.clock += dt;
    const stops = [...plan.towers, plan.gate].sort((a, b) => a - b);
    let g = 0;
    for (let i = 0; i + 1 < stops.length && g < PATROL.max; i++) {
      const a = stops[i] + 0.09, b = stops[i + 1] - 0.09, L = b - a;
      if (L < 0.12) continue;
      const run = L / PATROL.speed, cyc = 2 * (run + PATROL.pause);
      const t = (D.clock + i * 7.3) % cyc;
      let s = a, dir = 1;
      if (t < PATROL.pause) s = a;
      else if (t < PATROL.pause + run) s = a + L * ((t - PATROL.pause) / run);
      else if (t < 2 * PATROL.pause + run) (s = b), (dir = -1);
      else (s = b - L * ((t - 2 * PATROL.pause - run) / run)), (dir = -1);
      const [x, z] = plan.at(s), h = plan.heading(s) + (dir < 0 ? Math.PI : 0), off = -plan.side * 0.014;
      const nx = -Math.sin(plan.heading(s)), nz = Math.cos(plan.heading(s));
      tmpQuat.setFromAxisAngle(UP, -h);
      D.guard.setMatrixAt(g++, tmpM.compose(tmpV.set(x + nx * off, this.wallWalk(plan, D.geo.walk, s) + 0.002, z + nz * off), tmpQuat, tmpS.set(1, 1, 1)));
    }
    D.guard.count = g;
    D.guard.instanceMatrix.needsUpdate = true;
    // Os faróis: de tempos em tempos o sinal corre de uma ponta à outra, uma torre depois da outra (cada ciclo num sentido).
    if (this.h.camDist >= 18 || dt <= 0 || !D.geo.beacons.length) return;
    D.puff -= dt;
    if (D.puff > 0) return;
    D.puff = BEACON.puff;
    const B = [...D.geo.beacons].sort((a, b) => a[3] - b[3]);
    const lap = Math.floor(D.clock / BEACON.cycle), t = D.clock % BEACON.cycle;
    B.forEach((p, j) => {
      const at = (lap % 2 ? B.length - 1 - j : j) * BEACON.relay;
      if (t >= at && t < at + BEACON.burn) this.h.onSmoke(p[0], p[1] + 0.01, p[2]);
    });
  }

  /** Uma peça foi refeita: o viaduto e a muralha que passam por ela seguem o chão novo no próximo passo. */
  markDirty(key: number) {
    if (this.wonder?.span && this.spanState?.keys.has(key)) this.wonder.span.dirty = true;
    if (this.wonder?.wall && this.wallState?.keys.has(key)) this.wonder.wall.dirty = true;
  }
}
