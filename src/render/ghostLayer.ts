import * as THREE from 'three/webgpu';
import { attribute, uniform, vec4 } from 'three/tsl';
import type { Board, Check, Placed } from '../core/board';
import { DIRS, edgeMid, hexToWorld } from '../core/hex';
import { hillSignature } from '../core/hills';
import { livingPreview, stageSig, type StageMap, type Stages } from '../core/living';
import { tileProfile, worldHeights } from '../core/relief';
import type { SiteKind } from '../core/sites';
import type { SynKind } from '../core/synergy';
import { T, rotateEdges, type TileDef } from '../core/tiles';
import type { Theme } from '../themes/types';
import type { CameraRig } from './cameraRig';
import type { Warp } from './fluid';
import type { Lib } from './lib';
import { LiveTile } from './liveTile';
import { MAGRA } from './magra';
import { slotFocus } from './materials';
import { flowBase, levelSig, synBase, synSig } from './pieceSig';
import type { Quality } from './post';
import type { PreviewView } from './preview';
import { LEVEL_STEP, type BuildOpts, type TileBuild } from './tileBuilder';

// O fantasma da peça da vez, tirado do world.ts (ponto 7 da auditoria): a montagem e a guarda dos fantasmas, o realce das vizinhas que
// sobem ou crescem, o anel de foco e as marcas de borda. O `World` cria a classe e a chama; o que ela lê dele chega pelo `GhostHost`.
// A estampa do fantasma nos mapas do chão (`World.restamp`) e o reaproveitamento na queda (`placeAnimated`) continuam no `World`.

/** Anel de foco do fantasma (D51), de perto: fio de 0,055 (era 0,13) e menos opaco; ao lado das divisas das peças ele não pode pesar mais que elas. */
const HOVER_OPACITY = 0.4;
/** Opacidade do anel com o zoom aberto (`rig.dist` 24 ou mais): ali o fio já é fino na tela. */
const HOVER_FAR = 0.8;
/** Quanto do anel some sobre fundo claro (D57): 0,5 deixa o fio branco legível sem pesar mais que as divisas das peças. */
const HOVER_LIGHT_CUT = 0.35;

type At = { q: number; r: number; rot: number };

/** O que o fantasma lê e pede ao `World`. */
export interface GhostHost {
  readonly theme: Theme;
  readonly scene: THREE.Scene;
  readonly board: Board | null;
  readonly lib: Lib;
  readonly quality: Quality;
  readonly rig: CameraRig;
  readonly preview: PreviewView;
  /** Relógio do mundo (o balanço do fantasma). */
  readonly time: number;
  readonly reducedMotion: boolean;
  readonly showSlots: boolean;
  /** 0 a 1: o quanto o entorno é claro (leveza do anel de foco). */
  readonly hoverLight: number;
  /** Encaixe fluido (`?fluido`): o deslocamento do desenho; nulo = hexágonos de sempre. */
  readonly warp: Warp | null;
  readonly hillsOn: boolean;
  readonly vivaOn: boolean;
  readonly pieceRelief: boolean;
  levelsFor(q: number, r: number, rot: number, def?: TileDef): BuildOpts['levels'];
  flowAt(q: number, r: number, edges: readonly T[], ownLevel?: number, idx?: number, spring?: boolean): number[];
  hillSig(def: TileDef, at: At): string;
  hillFor(def: TileDef, at?: At, board?: Board | null): Pick<BuildOpts, 'hill'>;
  widthsAt(q: number, r: number, def: TileDef, rot: number, board?: Board | null, viva?: boolean): number[];
  channelNeighbors(p: Placed, board: Board): Iterable<Placed>;
  stageMap(): StageMap;
  stagesAt(def: TileDef, at?: At): Stages;
  vivaSig(def: TileDef, at?: At & { eraMark?: number; site?: SiteKind; wonder?: boolean }): string;
  build(def: TileDef, synergies: { sector: number; kind: SynKind }[], flow?: number[], extra?: { eraMark?: number; site?: SiteKind; wonder?: boolean; widths?: number[]; spring?: boolean; levels?: BuildOpts['levels']; at?: At }): TileBuild;
  shaped(b: TileBuild, q: number, r: number, rot: number): TileBuild;
  skirtOf(heights: readonly number[] | undefined): number;
  /** O ponto já com o deslocamento do desenho fluido. */
  fl(x: number, z: number): { x: number; z: number };
  heightOf(q: number, r: number): number;
  riseAt(x: number, z: number): number;
  /** Terra contínua: apaga o contorno das manchas do fantasma (`terraTrace.ts`). */
  clearTerraView(): void;
}

export class GhostLayer {
  /** Quanto o fantasma precisa parado numa casa (ms) para entrar nos mapas e mostrar vizinhas e manchas. */
  static readonly SETTLE_MS = 120;
  private static readonly CACHE = 8;
  ghost: LiveTile | null = null;
  private ghostKey = '';
  /** Casa, giro e margem da saia do fantasma (para a pré-visualização no mapa do chão). */
  ghostCell: { q: number; r: number; rot: number; skirt: number } | null = null;
  /** Quando o fantasma chegou à casa atual (relógio real). */
  ghostSince = 0;
  readonly ghostTarget = new THREE.Vector3();
  private ghostAngle = 0;
  /** Velocidade suavizada do fantasma (inclina na direção do movimento). */
  private ghostVel = new THREE.Vector2();
  private ghostPrev = new THREE.Vector3();
  /** Depuração (`window.__ghostCost`): ms da última montagem do fantasma. */
  ghostMs = 0;
  /** Fantasmas já montados por casa e giro, os mais recentes por último. */
  private ghostCache = new Map<string, LiveTile>();
  private ghostCacheDef: TileDef | null = null;
  /** Para onde vai a força da laje cheia em volta do fantasma (`slotFocus.z`): 1 com o fantasma à vista, 0 em repouso. */
  slotNearGoal = 0;
  /** Manchas de luz no chão das vizinhas que mudam: malha que segue o terreno, com teste de profundidade (não cobre casa nem árvore). */
  private nbMesh!: THREE.Mesh;
  private nbPulse = uniform(1);
  private nbMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  /** Jogada válida do fantasma. Os estágios finais e o realce chegam depois de `SETTLE_MS` parado. */
  nbWant: { board: Board; n: number; def: TileDef; q: number; r: number; rot: number; angle: number; check: Check; stages?: Stages } | null = null;
  private nbShown = false;
  private nbT = 0;
  /** Quantas peças sobem, crescem e fazem ambos na prévia desenhada (depuração: `window.__nbPreview`). */
  nbInfo = { rise: 0, grow: 0, both: 0 };
  private hoverMat = new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: HOVER_OPACITY, depthWrite: false, fog: false });
  private hoverRing!: THREE.Mesh;
  private markers: THREE.Mesh[] = [];
  /** Posição das marcas de borda relativa ao fantasma (elas acompanham a peça flutuando). */
  private markerLocal: THREE.Vector3[] = [];

  constructor(private readonly h: GhostHost) {}

  /**
   * Põe o anel, o realce das vizinhas e as marcas na cena, com o contorno da Terra (`terra`) no meio deles: a ordem de criação e de
   * `scene.add` é a ordem de desenho. O `World` chama uma vez, no construtor.
   */
  attach(terra: THREE.Object3D) {
    this.hoverRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.945, 6).rotateX(-Math.PI / 2), this.hoverMat);
    this.hoverRing.visible = false;
    this.h.scene.add(this.hoverRing);
    // Prévia das vizinhas que sobem (Encostas) ou crescem (Paisagem viva) com a peça do fantasma: um realce suave sobre a casa delas.
    this.nbMat.colorNode = vec4(attribute('color', 'vec3'), attribute('alpha', 'float').mul(this.nbPulse));
    this.nbMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.nbMat);
    this.nbMesh.frustumCulled = false;
    this.nbMesh.renderOrder = 3;
    this.nbMesh.visible = false;
    this.h.scene.add(this.nbMesh);
    this.h.scene.add(terra);

    // Marcas de borda do fantasma: finas (raio 0,02) e um pouco translúcidas, para não pesarem mais que as divisas (D51).
    const pill = new THREE.CapsuleGeometry(0.02, 0.5, 3, 8).rotateZ(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(pill, new THREE.MeshBasicNodeMaterial({ fog: false, transparent: true, opacity: 0.85 }));
      m.visible = false;
      this.markers.push(m);
      this.markerLocal.push(new THREE.Vector3());
      this.h.scene.add(m);
    }
  }

  /** Encaixe fluido: o anel vira um círculo. */
  setFluid(on: boolean) {
    this.hoverRing.geometry.dispose();
    this.hoverRing.geometry = on ? new THREE.RingGeometry(0.79, 0.845, 28).rotateX(-Math.PI / 2) : new THREE.RingGeometry(0.9, 0.945, 6).rotateX(-Math.PI / 2);
  }

  /** Esconde o realce das vizinhas e esquece o pedido (o tabuleiro vai mudar). */
  cancelNeighbors() {
    this.nbWant = null;
    this.hideNeighbors();
  }

  /** Uma peça vai pousar e as vizinhas mudam: os fantasmas guardados da peça anterior não valem mais. */
  forget() {
    this.clearGhostCache();
    this.cancelNeighbors();
  }

  /** Entrega o fantasma à queda quando ele já é a peça colocada (mesma montagem e, quando a pose conta, mesma casa e giro), ou null. */
  take(p: Placed, sig: string): LiveTile | null {
    if (!(this.ghost && this.ghost.def === p.def && this.ghost.sig === sig && (!this.ghostUsesPose(p.def) || this.ghostKey.endsWith(`:${p.q},${p.r},${p.rot}`)))) return null;
    const live = this.ghost;
    this.ghost = null;
    this.ghostKey = '';
    return live;
  }

  /** Apaga o anel, a força da laje e as marcas de borda. */
  hideMarks() {
    this.hoverRing.visible = false;
    this.slotNearGoal = 0;
    for (const m of this.markers) m.visible = false;
  }

  /** O fantasma ainda desliza até a casa (a economia de quadros espera). */
  moving() {
    const g = this.ghost?.group;
    return !!g?.visible && (Math.hypot(this.ghostTarget.x - g.position.x, this.ghostTarget.z - g.position.z) > 2e-3 || Math.abs(this.ghostVel.x) + Math.abs(this.ghostVel.y) > 0.02);
  }

  private ghostUsesPose(def: TileDef) {
    return !!this.h.warp || (!!this.h.theme.tulipFields && def.edges.includes(T.Field));
  }

  setGhost(def: TileDef, rot: number, angle: number, q: number, r: number, check: Check) {
    const samePose = this.ghost?.group.visible && this.ghost.def === def && this.ghostCell?.q === q && this.ghostCell.r === r && this.ghostCell.rot === rot;
    const w = this.nbWant;
    const board = this.h.board;
    if (!check.valid || !board || (!this.h.hillsOn && !this.h.vivaOn)) {
      this.nbWant = null;
      this.hideNeighbors();
    } else if (!w || w.board !== board || w.n !== board.list.length || w.def !== def || w.q !== q || w.r !== r || w.rot !== rot) {
      this.hideNeighbors();
      this.nbWant = { board, n: board.list.length, def, q, r, rot, angle, check };
    } else {
      w.angle = angle;
      w.check = check;
    }
    const syn = check.valid ? synBase(check.synergies, rot) : [];
    const lvs = this.h.levelsFor(q, r, rot, def);
    const ew = rotateEdges(def.edges, rot);
    const own = this.h.pieceRelief ? lvs?.own ?? Math.min(...worldHeights(tileProfile(def.edges, def.seed), rot)) : undefined;
    const flow = flowBase(this.h.flowAt(q, r, ew, own, Infinity, !!check.water?.spring), rot);
    const hillSig = this.h.hillSig(def, { q, r, rot });
    const widths = flowBase(this.h.widthsAt(q, r, def, rot, this.h.board, this.h.vivaOn && check.valid), rot);
    // O fantasma já mostra o marco da era que a peça ergueria.
    // A peça especial não ergue marco nem começa a maravilha (Board.place): o fantasma também não.
    const mark = check.valid && !def.special ? (check.eraMark ?? undefined) : undefined;
    const site = check.valid ? check.site?.kind : undefined;
    const wonder = check.valid && check.wonder && !def.special ? true : undefined;
    const sig = `${check.water?.spring ? 's' : ''}${synSig(syn)}|${flow.join('')}|${widths.join(',')}|${mark ?? ''}|${site ?? ''}|${wonder ? 'w' : ''}|${hillSig}|${this.h.vivaSig(def, { q, r, rot, eraMark: mark, site, wonder })}`;
    const usesPose = this.ghostUsesPose(def);
    this.h.preview.setFieldPose(def, check.valid && this.h.theme.tulipFields && def.edges.includes(T.Field) ? { ...hexToWorld(q, r), turn: rot, stage: this.h.vivaOn ? this.h.stagesAt(def, { q, r, rot })[T.Field] : undefined } : undefined);
    const key = `${def.seed}:${this.h.theme.id}:${sig}:${levelSig(lvs)}${usesPose ? `:${q},${r},${rot}` : ''}`;
    if (!this.ghost || this.ghostKey !== key) {
      const t0 = performance.now();
      const old = this.ghost;
      const oldKey = this.ghostKey;
      // A deformação do fluido e as faixas de tulipas dependem da casa e do giro.
      if (this.ghostCacheDef !== def) {
        this.clearGhostCache();
        this.ghostCacheDef = def;
      }
      const cached = usesPose ? this.ghostCache.get(key) : undefined;
      if (cached) this.ghostCache.delete(key);
      this.ghost = cached ?? new LiveTile(def, this.h.shaped(this.h.build(def, syn, flow, { eraMark: mark, site, wonder, widths, spring: check.water?.spring, levels: lvs, at: { q, r, rot } }), q, r, rot), sig, this.h.lib, this.h.quality !== 'low');
      this.ghostKey = key;
      if (!cached) this.h.scene.add(this.ghost.group);
      if (old && old.def === def) {
        // Mesma peça, outras construções: preserva posição e giro para não "pular".
        this.ghost.group.position.copy(old.group.position);
        this.ghost.inner.rotation.y = old.inner.rotation.y;
      } else {
        const { x, z } = hexToWorld(q, r);
        this.ghost.group.position.set(x, 0.5 + (lvs ? lvs.own * LEVEL_STEP : 0), z);
        this.ghost.inner.rotation.y = -angle;
        this.ghostPrev.copy(this.ghost.group.position);
        this.ghostVel.set(0, 0);
      }
      if (old) this.stashGhost(old, oldKey, def);
      this.ghostMs = performance.now() - t0;
    }
    if (!samePose) {
      this.ghostCell = { q, r, rot, skirt: this.h.skirtOf(this.h.pieceRelief ? worldHeights(tileProfile(def.edges, def.seed), rot) : undefined) };
      this.ghostSince = performance.now();
    }
    this.ghost.group.visible = true;
    this.ghostAngle = angle;
    const { x, z } = hexToWorld(q, r);
    const ly = lvs ? lvs.own * LEVEL_STEP : 0;
    this.ghostTarget.set(x, (MAGRA.ghost ? 0.14 : 0.32) + ly, z);
    this.hoverRing.visible = true;
    const hf = this.h.fl(x, z);
    this.hoverRing.position.set(hf.x, -0.1 + ly, hf.z);
    // A laje cheia das casas vazias acompanha o fantasma (`slotHex`); a força sobe e desce na `tick`.
    slotFocus.value.x = hf.x;
    slotFocus.value.y = hf.z;
    this.slotNearGoal = 1;
    this.hoverMat.color.set(check.valid ? '#ffffff' : '#ff5a4f');
    for (let i = 0; i < 6; i++) {
      const m = this.markers[i];
      const s = check.edgeState[i];
      const hs = check.heightState[i];
      m.visible = s === 1 || s === 3 || s === 4 || hs >= 2;
      if (!m.visible) continue;
      const [mx, mz] = edgeMid(i);
      this.markerLocal[i].set(mx * 0.93, 0.03, mz * 0.93);
      m.rotation.y = -(Math.PI / 6 + (Math.PI / 3) * i) + Math.PI / 2;
      (m.material as THREE.MeshBasicNodeMaterial).color.set(hs === 3 ? '#ff4a3d' : hs === 2 ? '#6fd0ff' : s === 1 ? '#ffffff' : s === 4 ? '#ffc83d' : '#ff4a3d');
    }
  }

  /** A candidata e as peças afetadas pela mesma jogada hipotética, já com as manchas da Terra e as emendas dos rios. */
  private landscapePreview(board: Board, def: TileDef, q: number, r: number, rot: number) {
    const after = board.clone();
    const placed = after.placeRaw(q, r, def, rot);
    const living = this.h.vivaOn ? livingPreview(after, placed, this.h.stageMap()) : null;
    const grow = living?.grown ?? new Set<number>();
    if (this.h.vivaOn) for (const p of this.h.channelNeighbors(placed, after)) {
      const before = this.h.widthsAt(p.q, p.r, p.def, p.rot, board);
      const next = this.h.widthsAt(p.q, p.r, p.def, p.rot, after);
      if (next.some((width, side) => width !== before[side])) grow.add(p.key);
    }
    const rise = new Set<number>();
    if (this.h.hillsOn) for (const [dq, dr] of DIRS) {
      const p = board.get(q + dq, r + dr);
      // Retirar a faixa lateral ou mudar a largura de um canal, por si só, não é elevar a vizinha.
      if (p && hillSignature(this.h.hillFor(p.def, p, after).hill) !== hillSignature(this.h.hillFor(p.def, p, board).hill)) rise.add(p.key);
    }
    const cells = [...new Set([...rise, ...grow])].map((key) => ({ p: board.tiles.get(key)!, rise: rise.has(key), grow: grow.has(key) }));
    return { cells, stages: living?.stages, info: { rise: rise.size, grow: grow.size, both: rise.size + grow.size - cells.length } };
  }

  /**
   * Uma mancha de luz por casa: dourada quando sobe, verde quando cresce e verde com borda dourada quando faz os dois.
   * A mancha acompanha o chão; casas e árvores ficam na frente dela.
   */
  private neighborGlow(cells: { p: Placed; rise: boolean; grow: boolean }[]): THREE.BufferGeometry {
    const RINGS = 6, SEG = 28;
    const pos: number[] = [], col: number[] = [], alpha: number[] = [], idx: number[] = [];
    const up = new THREE.Color('#ffd36b'), gr = new THREE.Color('#9be37a'), blend = new THREE.Color();
    for (const { p, rise, grow } of cells) {
      const o = hexToWorld(p.q, p.r);
      const base = pos.length / 3;
      const phase = ((p.q * 7 + p.r * 13) % 11) * 0.6;
      for (let k = 0; k <= RINGS; k++) {
        const t = k / RINGS;
        const c = rise && grow ? blend.copy(gr).lerp(up, THREE.MathUtils.smoothstep(t, 0.32, 0.68)) : rise ? up : gr;
        for (let sg = 0; sg < (k === 0 ? 1 : SEG); sg++) {
          const a = (sg / SEG) * Math.PI * 2;
          // Borda de "mancha": o raio oscila de leve com o ângulo, sem virar o hexágono da casa.
          const R = 0.76 * (1 + 0.07 * Math.sin(3 * a + phase) + 0.04 * Math.sin(5 * a + phase * 1.7));
          const rr = (k / RINGS) * R;
          const ux = o.x + Math.cos(a) * rr, uz = o.z + Math.sin(a) * rr;
          const f = this.h.fl(ux, uz);
          pos.push(f.x, this.h.heightOf(p.q, p.r) + this.h.riseAt(f.x, f.z) + 0.07, f.z);
          col.push(c.r, c.g, c.b);
          alpha.push(0.8 * (1 - THREE.MathUtils.smoothstep(t, 0.4, 1)));
        }
      }
      const ring = (k: number) => (k === 0 ? base : base + 1 + (k - 1) * SEG);
      for (let sg = 0; sg < SEG; sg++) {
        const n = (sg + 1) % SEG;
        idx.push(ring(0), ring(1) + sg, ring(1) + n);
        for (let k = 1; k < RINGS; k++) idx.push(ring(k) + sg, ring(k + 1) + sg, ring(k + 1) + n, ring(k) + sg, ring(k + 1) + n, ring(k) + n);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('alpha', new THREE.Float32BufferAttribute(alpha, 1));
    g.setIndex(idx);
    return g;
  }

  private hideNeighbors() {
    this.nbShown = false;
    this.nbMesh.visible = false;
    this.nbInfo = { rise: 0, grow: 0, both: 0 };
  }

  /** Uma vez por jogada estabilizada, completa o fantasma e monta o realce das peças que mudam. */
  stepNeighbors(dt: number) {
    const w = this.nbWant;
    if (!w || w.board !== this.h.board || w.n !== w.board.list.length || !this.ghost?.group.visible) {
      if (this.nbShown) this.hideNeighbors();
      return;
    }
    if (!this.nbShown) {
      if (performance.now() - this.ghostSince < GhostLayer.SETTLE_MS) return;
      const { q, r, rot } = w;
      // Testes de render também conseguem posicionar um fantasma sobre uma peça já posta.
      if (w.board.get(q, r)) return;
      const { cells, stages, info } = this.landscapePreview(w.board, w.def, q, r, rot);
      this.nbShown = true;
      if (stages && stageSig(stages) !== stageSig(this.h.stagesAt(w.def, w))) {
        w.stages = stages;
        this.setGhost(w.def, rot, w.angle, q, r, w.check);
      }
      if (cells.length) {
        this.nbMesh.geometry.dispose();
        this.nbMesh.geometry = this.neighborGlow(cells.slice(0, 24));
      }
      this.nbInfo = info;
    }
    this.nbMesh.visible = (this.nbInfo.rise > 0 || this.nbInfo.grow > 0) && this.h.showSlots;
    this.nbT += dt;
    this.nbPulse.value = 0.85 + 0.15 * Math.sin(this.nbT * 2.2);
  }

  clearGhost() {
    this.h.preview.clearFieldPose();
    this.nbWant = null;
    this.hideNeighbors();
    this.h.clearTerraView();
    if (this.ghost) this.ghost.group.visible = false;
    this.hoverRing.visible = false;
    this.slotNearGoal = 0;
    for (const m of this.markers) m.visible = false;
  }

  dropGhost() {
    this.h.preview.clearFieldPose();
    this.nbWant = null;
    this.hideNeighbors();
    this.h.clearTerraView();
    this.ghost?.dispose();
    this.ghost = null;
    this.ghostKey = '';
    this.clearGhostCache();
    this.ghostCell = null;
  }

  private clearGhostCache() {
    for (const g of this.ghostCache.values()) g.dispose();
    this.ghostCache.clear();
    this.ghostCacheDef = null;
  }
  /** O fantasma que saiu de cena vai para o guardado (escondido) se é da mesma peça; de outra peça, ele e os guardados são descartados. */
  private stashGhost(old: LiveTile, key: string, def: TileDef) {
    if (!this.ghostUsesPose(def) || old.def !== def) {
      old.dispose();
      if (this.ghostCacheDef !== def) this.clearGhostCache();
      this.ghostCacheDef = def;
      return;
    }
    this.ghostCacheDef = def;
    old.group.visible = false;
    this.ghostCache.set(key, old);
    if (this.ghostCache.size > GhostLayer.CACHE) {
      const first = this.ghostCache.keys().next().value!;
      this.ghostCache.get(first)!.dispose();
      this.ghostCache.delete(first);
    }
  }

  /** O fantasma anda até a casa pelo relógio real (`realDt`), com o anel e as marcas de borda. */
  stepGhost(realDt: number) {
    // Flutua e gira suavemente até a orientação escolhida.
    if (this.ghost && this.ghost.group.visible) {
      const g = this.ghost.group;
      const k = 1 - Math.exp(-realDt * 16);
      g.position.x += (this.ghostTarget.x - g.position.x) * k;
      g.position.z += (this.ghostTarget.z - g.position.z) * k;
      const bob = this.h.reducedMotion ? 0 : Math.sin(this.h.time * 2.4) * 0.025;
      g.position.y += (this.ghostTarget.y + bob - g.position.y) * k;
      const inner = this.ghost.inner;
      inner.rotation.y += (-this.ghostAngle - inner.rotation.y) * (1 - Math.exp(-realDt * 18));
      // Inclina na direção em que desliza, como uma bandeja carregada.
      const kv = 1 - Math.exp(-realDt * 10);
      this.ghostVel.x += ((g.position.x - this.ghostPrev.x) / Math.max(realDt, 1e-3) - this.ghostVel.x) * kv;
      this.ghostVel.y += ((g.position.z - this.ghostPrev.z) / Math.max(realDt, 1e-3) - this.ghostVel.y) * kv;
      this.ghostPrev.copy(g.position);
      const lean = this.h.reducedMotion ? 0 : 0.035;
      g.rotation.x = THREE.MathUtils.clamp(this.ghostVel.y * lean, -0.22, 0.22);
      g.rotation.z = THREE.MathUtils.clamp(-this.ghostVel.x * lean, -0.22, 0.22);
      for (let i = 0; i < 6; i++) if (this.markers[i].visible) this.markers[i].position.copy(g.position).add(this.markerLocal[i]);
      // De perto o anel é um fio discreto; de longe ele fica fino na tela e volta a ser a marca de onde a peça cai.
      this.hoverMat.opacity = (HOVER_OPACITY + (HOVER_FAR - HOVER_OPACITY) * THREE.MathUtils.smoothstep(this.h.rig.dist, 10, 24)) * (1 - HOVER_LIGHT_CUT * this.h.hoverLight);
    }
  }
}
