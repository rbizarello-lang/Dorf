import * as THREE from 'three/webgpu';
import { selectHerdDetail } from './kits/dairyCow';
import { selectDetail } from './kits/figura';
import { TRAINS } from './kits/trens';
import { ROLL, TOW_HITCH, TRAIN, vehicleScale } from './kits/veiculos';
import { flagField } from './kits/bandeiras';
import { TOW_MAST } from './kits/barcos';
import { balloonInWay } from './balloonClear';
import { GOWN_STEP, heave, NUMBERS, STRIDE, SWING } from './gait';
import { packBody, packHead, packPose, packWalk } from './materials';
import { clearLife, easyGait, figures, ironRoads, livelyBoard, townDay, townTrade } from './boardClarity';
import { folkDyes } from './dyes';
import { AR } from './front';
import { retire } from './retire';
import { widen } from './updateRange';
import { CLIMBER_SCALE } from './kits/chamonix';
import type { Board, Placed } from '../core/board';
import { DIRS, edgeMid, hexToWorld, hkey, INR, opposite, worldToHex } from '../core/hex';
import { outIn, type DayPhase } from '../core/eggs';
import { isMarket, networks } from '../core/routes';
import { T } from '../core/tiles';
import type { MigrantKit, SkyBirdKit, Theme, TrainStyle } from '../themes/types';
import { KitMesh } from './kitMesh';
import { FIGURE, instGeometry, setInstColor, type Lib } from './lib';
import { WAKES, WAKE_K, WAKE_MAX, WAKE_N } from './materials';
import type { Tread } from './trackLayer';
import { LEVEL_STEP, railCurve, RAMP_ROAD, ROAD_Y, WATER_Y } from './tileBuilder';
import { TJALK_MAST_FOOT } from './kits/holanda';
import { warpPath, type Warp } from './fluid';
import { HALO_R, makeHalo } from './beam';
import { SHOULDER, TRAY } from './kits/carga';
import { pile, TRADES } from './trade';
import { CAST_MAX, type Convoy, Town, TOWN_KITS } from './town';
import { type Dog, live, type Manner, pup, settle, type Yard } from './kennel';
import { STREET_CUT } from './streetDetail';
import { spinTo, steer, turn } from './turning';
import type { TowChain } from '../core/towpath';
import { TowPath } from './tow';
import { FETES } from './fete';
import { BARQUE_BACK, FILE, PARADE, Procession } from './parade';
import { RondaSearch, roundAt, type Trail } from './ronda';
import { BEARER_SIDE } from './kits/cortejo';
import { DROVE_PARTS, DROVES, type DrovePart } from './kits/tropa';
import { planVoyage } from './traffic';
import type { WalkGround } from './walkGrid';

// Vida do mapa: tudo que se move depois de assentado.
// - pás de moinho e rodas d'água girando
// - animais pastando (passeio aleatório perto de "casa")
// - barcos percorrendo a rede de rios e veículos a rede de estradas/trilhos
// - bandos de pássaros circulando
// - aldeões trabalhando nas construções (só de perto e de dia); os que andam pelas ruas com destino e os rebanhos saem de `town.ts`
// Cada tipo é um InstancedMesh cujas matrizes são reescritas a cada quadro (poucas centenas).

/** Lotes da carga dos ofícios em cadeia. */
const GOODS = Object.keys(TRADES).map((g) => `good:${g}`), CARGO = new THREE.Matrix4();
const m4 = new THREE.Matrix4();
const shirtTint = new THREE.Color();
const m4b = new THREE.Matrix4();
const q4 = new THREE.Quaternion();
const v3 = new THREE.Vector3();
const s3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const FWD_Z = new THREE.Vector3(0, 0, 1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const qLean = new THREE.Quaternion();
/** O pelo de quem guia e o de quem fecha a fila (`Theme.drove`). */
const DROVE_ENDS = Object.fromEntries(Object.entries(DROVES).map(([k, { lead, rear }]) => [k, [new THREE.Color(lead), new THREE.Color(rear)]]));
const PARADE_KITS = ['parade:barca', 'folk:estandarte', 'folk:sacerdote', 'folk:carregador', 'folk:oferenda'];
/** A corda da barca, e a escala dos kits dela (milésimos para unidades). */
const TOW_ROPE = new THREE.Color('#d8c79a'), TOW_COAT = new THREE.Color('#a8744e'), TOW_SCALE = { barge: FIGURE.towboat / 1000, horse: vehicleScale('cart') / 1000 };
/** Cordada: velocidade no plano (u/s), quanto a subida a freia, distância entre os dois na corda, altura da cintura, barriga da corda, segundos parados no marco e para sumir. */
const ROPE = { speed: 0.1, climb: 1.1, gap: 0.11, hip: 0.024 * CLIMBER_SCALE, sag: 0.016, hold: 9, fade: 1.2 };
interface RopeTeam {
  pts: Float32Array;
  cum: Float32Array;
  /** Onde está o guia (comprimento real desde o chalé). */
  d: number;
  hold: number;
  fade: number;
  colors: [THREE.Color, THREE.Color];
  rope: THREE.Color;
}
const RA = { x: 0, y: 0, z: 0, slope: 0, heading: 0 };
const RB = { x: 0, y: 0, z: 0, slope: 0, heading: 0 };
const rigLow = new THREE.Matrix4();
const rigScale = new THREE.Matrix4();
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const WHITE = new THREE.Color(1, 1, 1);

/**
 * Bytes que os lotes visíveis da vida marcaram para envio desde o começo (matrizes e cores; a matriz anterior do TRAA, que
 * recebe a mesma faixa um quadro depois, fica de fora). `Life.counts().sent` o mostra (`__stats.life.sent`); o smoke mede a
 * média por quadro. É uma estimativa: o lote escondido que volta à vista manda o que juntou sem contar aqui.
 */
let lifeSent = 0;

/**
 * Passo das figuras (`kits/figura.ts`), tirado do próprio caminho: o lote mede quanto cada instância andou desde o quadro anterior e
 * gira as pernas (vão e vêm, `stride` unidades por ciclo, `swing` rad) ou as rodas (`radius`). Quem para volta a ficar de pé.
 */
type Gait = { stride: number; swing: number; stiff?: boolean; toils?: boolean } | { radius: number };
/** O menor passo de quem anda (parte do passo inteiro) e a marcha do passo inteiro, no tamanho do kit. */
const SHORT = 0.35, BRISK = 0.045;
/** O `dt` do mundo neste quadro: 0 (foto, pausa) mantém a pose. */
let gaitDt = 0;
let gaitExp7 = 0;
const WALK = { stride: STRIDE, swing: SWING };
/** O cortejo da barca: os carregadores estão presos aos varais, então o corpo não balança. */
const STIFF = { ...WALK, stiff: true };
/** Os ofícios de quem trabalha curvado (`Works.hands`, os lenhadores): ali a matriz inclinada é o gesto; nos outros lotes, é a ladeira. */
const TOIL = { ...WALK, toils: true };
/** Balanço para o lado e inclinação para a frente de quem anda; e quanto o peso passa de uma perna à outra em quem espera (rad). */
const SWAY = { roll: 0.05, lean: 0.07, idle: 0.045 };
/** O relógio da vida neste quadro, para o balanço de quem está parado. */
let gaitTime = 0;
const gaitOf = (key: string, vehicle: string, iron?: TrainStyle): Gait | undefined => {
  if (iron && key.startsWith('train:')) return { radius: key === 'train:head' ? TRAINS[iron].roll : TRAINS[iron].coach };
  if (key !== 'parade:barca' && PARADE_KITS.includes(key)) return STIFF;
  if (key === 'folk:axe' || key === 'folk:hoe' || key === 'folk:sack') return TOIL;
  if (key === 'animal' || key === 'tow:horse' || key.startsWith('drove:') || key.startsWith('fete:') || key.startsWith('fauna:') || key.startsWith('folk:') || key === 'scout' || key === 'egg:folk') return WALK;
  if (key === 'yard:hen' || key === 'yard:dog' || key === 'wade:heron') return { stride: 0.03, swing: 0.6 };
  if (key === 'egg:trem') return { radius: ROLL.steam };
  if (key === 'cargo') return { radius: ROLL.coach };
  if (key === 'vehicle:head') return vehicle === 'steam' ? { radius: ROLL.steam } : vehicle === 'oxcart' ? { radius: ROLL.oxcart } : WALK;
  if (key === 'vehicle:car') return vehicle === 'steam' ? { radius: ROLL.coach } : vehicle === 'cart' ? { radius: ROLL.cart } : vehicle === 'sled' ? undefined : WALK;
  return undefined;
};

/** Quem deixa esteira na água. */
type Wake = { x: number; z: number; heading: number; wake: number };

export class AnimPool {
  mesh: KitMesh;
  count = 0;
  private cap: number;
  /**
   * Faixa das instâncias que mudaram desde o último `commit`, nas matrizes e nas cores: só ela vai à GPU. Antes o lote
   * inteiro ia a cada quadro, cores e lotes vazios inclusive, e a matriz anterior do TRAA ia junto (ponto 5 da auditoria).
   */
  private lo = Infinity;
  private hi = -1;
  private cLo = Infinity;
  private cHi = -1;
  private pLo = Infinity;
  private pHi = -1;
  /** Lote de figuras com juntas; caminho andado e força do passo de cada instância. */
  readonly figure: boolean;
  /** Tem gente que anda a pé (`gait.ts`): a pose leva a hora do passo. */
  readonly afoot: boolean;
  /** Quanto ela anda num ciclo. */
  private readonly cycle: number;
  private walked: number[] = [];
  private stride: number[] = [];
  constructor(
    private geo: THREE.BufferGeometry,
    private mat: THREE.Material,
    private parent: THREE.Object3D,
    cap = 32,
    private shadows = true,
    private gait?: Gait,
  ) {
    this.figure = !!geo.userData.lods;
    this.afoot = !!geo.userData.afoot && !!gait && 'stride' in gait;
    this.cycle = geo.userData.pace ?? STRIDE * (geo.userData.gown ? GOWN_STEP : 1);
    this.cap = cap;
    this.mesh = this.make(cap);
  }

  private make(cap: number, colors?: Float32Array) {
    const m = new KitMesh(instGeometry(this.geo, cap, colors), this.mat, cap);
    m.count = 0;
    // Sem recorte: barcos e animais atravessam o mapa, e a esfera do lote ficaria para trás.
    m.frustumCulled = false;
    m.castShadow = this.shadows;
    m.receiveShadow = true;
    this.parent.add(m);
    return m;
  }

  /** Garante espaço para o índice i (cresce dobrando). */
  ensure(i: number) {
    if (i < this.cap) return;
    const old = this.mesh;
    while (this.cap <= i) this.cap *= 2;
    this.mesh = this.make(this.cap, old.geometry.getAttribute('iColor').array as Float32Array);
    for (const name of ['iGraze', 'iPose']) old.geometry.getAttribute(name) && this.mesh.geometry.getAttribute(name).array.set(old.geometry.getAttribute(name).array);
    if (this.figure) this.mesh.geometry.setDrawRange(old.geometry.drawRange.start, old.geometry.drawRange.count);
    (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
    this.parent.remove(old);
    old.geometry.dispose();
    if (old.geometry.userData.herd || this.figure) retire(old);
    else old.dispose();
  }

  /** A forma do lote (`Lib`), sem os atributos de instância. */
  get form() { return this.geo; }

  /** Troca a forma do lote, com as mesmas instâncias (as pás de perto do passeio na rua). */
  reshape(geo: THREE.BufferGeometry) {
    if (geo === this.geo) return;
    const old = this.mesh, count = old.count;
    this.geo = geo;
    this.mesh = this.make(this.cap, old.geometry.getAttribute('iColor').array as Float32Array);
    (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
    this.mesh.count = count;
    this.parent.remove(old);
    old.geometry.dispose();
    retire(old);
  }

  /**
   * O corpo de quem anda a pé, direto na matriz `e`: o quadril desce quando as pernas se abrem (as pernas contam com isso, `gait.ts`), o peso
   * vai para a perna de apoio e o tronco se inclina um pouco à frente. Parado, o peso passa devagar de uma perna à outra. É um cisalhamento:
   * os pés não saem do lugar nem do plano.
   */
  private sway(i: number, e: number[], phase: number, go: number) {
    e[13] -= e[5] * heave(NUMBERS, phase, go);
    if (!easyGait || (this.gait as { stiff?: boolean }).stiff) return;
    // O tronco passa sobre o pé de apoio no meio do apoio dele, a um terço do ciclo.
    const roll = -Math.cos((phase - 0.31) * Math.PI * 2) * SWAY.roll * go + Math.max(-1, Math.min(1, Math.sin(gaitTime * 0.55 + i * 2.4) * 2.2)) * SWAY.idle * (1 - go), lean = SWAY.lean * go;
    for (let k = 4; k < 7; k++) e[k] += e[k + 4] * roll + e[k - 4] * lean;
  }

  /** Pose da instância i: `graze` abaixa a cabeça (rad); o passo sai do que ela andou desde o quadro anterior. */
  private pose(i: number, e: number[], graze: number, c?: THREE.Color, id?: number) {
    const a = this.mesh.instanceMatrix.array as Float32Array, o = i * 16;
    const toils = !!this.gait && 'toils' in this.gait;
    let step = 0;
    if (this.gait) {
      const dx = e[12] - a[o + 12], dz = e[14] - a[o + 14];
      const samePos = dx === 0 && dz === 0;
      const sameRot = e[0] === a[o] && e[2] === a[o + 2];
      let went = 0;
      if (i < this.count && (!samePos || !sameRot)) {
        if (!samePos) {
          const d2 = dx * dx + dz * dz;
          if (d2 < 0.0144) {
            const size = Math.hypot(e[0], e[2]) || 1;
            went = Math.sqrt(d2) / size;
          }
        }
        // Quem vira troca as patas, mesmo sem sair do lugar.
        if (went < 0.12 && !sameRot && 'swing' in this.gait) {
          went += Math.abs(Math.atan2(e[2] * a[o] - e[0] * a[o + 2], e[0] * a[o] + e[2] * a[o + 2])) * 0.03;
        }
      }
      // Cada um começa num ponto do passo: com todos no mesmo, quem sai junto marcha em coro.
      const prevWalk = this.walked[i];
      const walked = (prevWalk ?? (this.afoot ? ((i * 0.618) % 1) * this.cycle : 0)) + (this.afoot ? went / Math.max(SHORT, this.stride[i] ?? 0) : went);
      this.walked[i] = walked;
      if ('radius' in this.gait) step = walked / this.gait.radius;
      else {
        const curStride = this.stride[i] ?? 0;
        if (went === 0 && curStride < 1e-4) {
          this.stride[i] = 0;
        } else {
          // Gente: devagar, o passo é mais curto, e não só mais lento; curvada sobre o trabalho, também.
          const speed = went / gaitDt, full = !this.afoot ? speed / 0.012 : speed < 0.004 ? 0 : Math.max(SHORT, Math.sqrt(speed / BRISK));
          const goal = gaitDt > 0 ? Math.min(toils && Math.abs(e[1]) > 0.08 * e[5] ? SHORT : 1, full) : curStride;
          const nextStride = curStride + (goal - curStride) * gaitExp7;
          this.stride[i] = nextStride;
          step = Math.sin((walked / this.gait.stride) * Math.PI * 2) * this.gait.swing * nextStride;
        }
        // O corpo do cachorro se move inteiro no shader (`paws.ts`).
        if (this.afoot && !this.geo.userData.pace) this.sway(i, e, walked / this.cycle, this.stride[i]);
      }
    }
    const pose = this.mesh.geometry.getAttribute('iPose').array as Float32Array, k = i * 4;
    // Quem é: `id`, no elenco (a cor da camisa dele muda com o zoom); fora dele a vaga e, nos ofícios, onde ela muda quando uma turma entra ou
    // sai, a cor da camisa.
    const who = 1 + Math.floor(id ?? (toils && c ? (c.r * 5 + c.g * 11 + c.b * 23) * 37 : i * 7)) % 15;
    const now = this.afoot ? packWalk((this.walked[i] ?? 0) / this.cycle, this.stride[i] ?? 0, who) : packPose(graze, step), was = pose[k + 2] || now;
    if (pose[k] === Math.fround(e[0]) && pose[k + 1] === Math.fround(e[2]) && pose[k + 2] === Math.fround(now) && pose[k + 3] === Math.fround(was)) return;
    pose[k] = e[0];
    pose[k + 1] = e[2];
    pose[k + 2] = now;
    pose[k + 3] = was;
    if (i < this.pLo) this.pLo = i;
    if (i > this.pHi) this.pHi = i;
  }

  /** `id` = um número fixo de quem está na vaga (a cor da calça e a hora dos gestos saem dele). */
  set(i: number, m: THREE.Matrix4, c?: THREE.Color, graze = 0, id?: number) {
    this.ensure(i);
    if (this.figure) this.pose(i, m.elements, graze, c, id);
    // Bicho parado, moinho sem vento, gente na fila: a mesma matriz do quadro anterior não marca nada.
    const a = this.mesh.instanceMatrix.array as Float32Array;
    const e = m.elements;
    const o = i * 16;
    for (let k = 0; k < 16; k++) {
      if (a[o + k] === Math.fround(e[k])) continue;
      this.mesh.setMatrixAt(i, m);
      if (i < this.lo) this.lo = i;
      if (i > this.hi) this.hi = i;
      break;
    }
    if (c) {
      const col = this.mesh.geometry.getAttribute('iColor').array as Float32Array;
      if (col[i * 3] !== Math.fround(c.r) || col[i * 3 + 1] !== Math.fround(c.g) || col[i * 3 + 2] !== Math.fround(c.b)) {
        setInstColor(this.mesh, i, c);
        if (i < this.cLo) this.cLo = i;
        if (i > this.cHi) this.cHi = i;
      }
    }
    if (i >= this.count) this.count = i + 1;
  }

  commit(count = this.count) {
    this.count = count;
    this.mesh.count = count;
    const shown = this.mesh.visible;
    if (this.hi >= this.lo) {
      const attr = this.mesh.instanceMatrix;
      const n = widen(attr, this.lo * 16, (this.hi - this.lo + 1) * 16);
      attr.needsUpdate = true;
      if (shown) lifeSent += n * 4;
      this.lo = Infinity;
      this.hi = -1;
    }
    if (this.cHi >= this.cLo) {
      const attr = this.mesh.geometry.getAttribute('iColor') as THREE.InstancedBufferAttribute;
      const n = widen(attr, this.cLo * 3, (this.cHi - this.cLo + 1) * 3);
      attr.needsUpdate = true;
      if (shown) lifeSent += n * 4;
      this.cLo = Infinity;
      this.cHi = -1;
    }
    if (this.pHi >= this.pLo) {
      const attr = this.mesh.geometry.getAttribute('iPose') as THREE.InstancedBufferAttribute;
      const n = widen(attr, this.pLo * 4, (this.pHi - this.pLo + 1) * 4);
      attr.needsUpdate = true;
      if (shown) lifeSent += n * 4;
      this.pLo = Infinity;
      this.pHi = -1;
    }
  }

  dispose(rebuilding = false) {
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    // Só o que anda usa o material das figuras (ou o de pastejo). A nova malha assume os programas de cor e sombra antes do descarte.
    if (rebuilding && (this.figure || this.mesh.geometry.userData.herd)) retire(this.mesh);
    else this.mesh.dispose();
  }
}

/** Posição de alegria das pás (radianos em volta do eixo, 0 = em cruz): a pá de cima para 0,2 antes do alto. */
const JOY_ANGLE = -0.2;
/** Frenagem e retomada das pás na festa dos moinhos (rad/s²). */
const JOY_BRAKE = 0.32;

/** Veleiro ao largo: atravessa o mar numa corda reta, longe da ilha, e some ao sair do quadro. */
interface Sailer {
  x0: number;
  z0: number;
  dx: number;
  dz: number;
  len: number;
  /** Quanto já andou da corda e a distância da corda à origem (a ilha que cresce além dela o tira do mar). */
  d: number;
  off: number;
  speed: number;
  ph: number;
}

/**
 * Veleiros ao largo: quantos ao mesmo tempo, a faixa de mar em que andam (além do raio da ilha), a velocidade (bem devagar, um
 * terço do barco do rio) e a espera entre um e outro. Com 2 no mar e cordas de ~40 unidades, quase sempre há um à vista.
 */
const SAIL = { n: 2, near: 1, far: 4, reach: 15, speed: 0.11, wait: [25, 60] as const, fade: 2.5, scale: 2.2 };

interface Spinner {
  /** Peça (chave) que pôs este item: refazer a peça troca os dela (`dropOwner`). */
  owner?: number;
  pool: string;
  base: THREE.Matrix4;
  axis: THREE.Vector3;
  speed: number;
  /** Ângulo atual (radianos), somado pelo `dt` do mundo, e a velocidade de agora (freia e retoma na festa dos moinhos). */
  angle: number;
  omega: number;
  /** Festa dos moinhos (`celebrate`): o ângulo em que as pás param, na posição de alegria. */
  joy?: number;
  /** Onde o eixo pousa no chão (a base do moinho): a encosta sob ele dá a altura. */
  sx: number;
  sz: number;
  rise?: number;
  riseGen?: number;
}

// Dentro do cercado, a vaca precisa de espaço para fazer a volta sem tocar a cerca.
const HERD_RADIUS = 0.009;
/** Quanto cada família cresce com a câmera longe (`Life.grow`). */
const BEAST_GROW = livelyBoard ? 0.8 : 0.4, FOLK_GROW = livelyBoard ? 1.25 : 0.6, PARADE_GROW = 1.1, BOAT_GROW = clearLife ? 0.8 : livelyBoard ? 0.45 : 0.3, CART_GROW = livelyBoard ? 0.4 : 0.18;

/** O chão sob quem anda, medido em volta de (x, z) na versão `gen` do chão (`Life.groundGen`): altura e subida por unidade em x e em z. */
interface Foot {
  x: number;
  z: number;
  gen: number;
  rise: number;
  gx: number;
  gz: number;
}
/** Quanto se anda sobre o mesmo plano antes de medir outro, e a meia largura da medida (o corpo de um bicho). */
const FOOT_REACH = 0.012, FOOT_SPAN = 0.025;

interface Animal {
  /** Meia abertura e direção do giro perto de uma parede (`Deco.herdArc`). */
  arc?: number;
  facing?: number;
  graze?: number;
  /** Assustou-se com uma peça que pousou: foge do ponto por estes segundos. */
  fright?: { x: number; z: number; t: number };
  returning?: boolean;
  spin?: number;
  /** No pasto cercado: os próximos passos, que ele escolhe quando acaba de pastar, e por quanto tempo ainda os procura. */
  next?: { x: number; z: number; aim: number; t: number };
  /** Peça (chave) que pôs este item: refazer a peça troca os dela (`dropOwner`). */
  owner?: number;
  /** Pool do bicho: 'animal' (o do pasto do tema) ou `fauna:<kind>` (Theme.fauna). */
  key: string;
  /** Só aparece nesta fase do dia; fora dela some aos poucos (`vis` vai a 0). */
  when?: DayPhase | readonly DayPhase[];
  vis: number;
  x: number;
  foot?: Foot;
  z: number;
  y: number;
  hx: number;
  hz: number;
  heading: number;
  speed: number;
  pause: number;
  s: number;
  /** Fração do passeio de um bicho de pasto (raio e passo): 1 = o do rebanho. */
  reach: number;
  color: THREE.Color;
  phase: number;
}

interface Worker {
  /** Peça (chave) que pôs este item: refazer a peça troca os dela (`dropOwner`). */
  owner?: number;
  key: 'folk:axe' | 'folk:hoe' | 'folk:sack';
  anim: 'chop' | 'tend' | 'carry';
  base: THREE.Matrix4;
  color: THREE.Color;
  phase: number;
  rise?: number;
  riseGen?: number;
}

/** Kits de quem fica parado no lugar: pastor, lavadeira, vendedor, pescador, o cão de quintal e, no arrozal, quem planta e a garça. */
const IDLER_KEYS = ['folk:staff', 'folk:wash', 'folk:plain', 'folk:rod', 'yard:dog', 'folk:plant', 'wade:heron'] as const;
type IdlerKey = (typeof IDLER_KEYS)[number];

/** Gente parada no lugar (detalhes vivos, `Theme.details`): o pastor que olha o rebanho, a lavadeira na margem, o vendedor atrás da banca, o pescador de vara e o cão sentado à porta. */
interface Idler {
  /** Peça (chave) que pôs este item: refazer a peça troca os dela (`dropOwner`). */
  owner?: number;
  key: IdlerKey;
  anim: 'watch' | 'scrub' | 'cast' | 'plant';
  base: THREE.Matrix4;
  color: THREE.Color;
  phase: number;
  rise?: number;
  riseGen?: number;
  /** O cão de quintal, que sai do lugar (`kennel.ts`). */
  dog?: Dog;
}

interface Fish {
  /** Peça (chave) que pôs este item: refazer a peça troca os dela (`dropOwner`). */
  owner?: number;
  cx: number;
  cz: number;
  r: number;
  /** Ângulo no círculo e velocidade angular (rad/s; negativa = sentido horário). */
  a: number;
  w: number;
  y: number;
  color: THREE.Color;
  /** Segundos até o próximo salto; durante o salto, `jump` vai de 0 a 1. */
  next: number;
  jump: number;
}

interface Bobber {
  /** Peça (chave) que pôs este item: refazer a peça troca os dela (`dropOwner`). */
  owner?: number;
  base: THREE.Matrix4;
  color: THREE.Color;
  phase: number;
}

/** Teto de peixes (os cardumes de lagos e remansos). */
const FISH_MAX = 100;
/** Duração de um salto de peixe, em segundos. */
const JUMP_T = 0.7;

/** Teto de aldeões (nas construções e nas estradas). */
const FOLK_MAX = 120;
/** Teto de pastores e lavadeiras (`Idler`). */
const IDLER_MAX = 80;
/** Quanto a mais as figuras crescem com a ilha inteira na tela (fração do crescimento de cada uma), e de quanto em quanto a roda solta poeira (s). */
const FAR_GROW = 0.65, DUST_EVERY = 0.34;
/** Trem e carroça crescem mais: sobre trilho escuro ou mato, sumiam na vista de jogo. Onde anda uma fila (`Theme.drove`) o carro fica no tamanho dela, porque os dois dividem a estrada. */
const RAIL_GROW = easyGait ? 0.65 : CART_GROW, WHEEL_GROW = easyGait ? 1.1 : CART_GROW;
/** Locomotiva a vapor: um rolo de fumaça a cada tanto (juntos fazem um penacho), na altura da chaminé e um pouco à frente do meio. */
const ROLLED = AR.has('fumaca'), STEAM_PUFF = ROLLED ? 0.22 : 0.8, STEAM_Y = figures ? 0.13 : 0.07, STEAM_X = figures ? 0.062 : 0.03;
/** Rastro de cada andar (`trackLayer.ts`): de quanto em quanto se marca o chão e a largura da marca, no tamanho de perto. */
const TREAD: Record<Tread, [number, number]> = { foot: [0.038, 0.015], hoof: [0.058, 0.03], wheel: [0.06, 0.05], ski: [0.06, 0.042] };
const here = new THREE.Vector3();
/** Parada da carroça ou do trem em cada mercado, em segundos. */
const MARKET_STOP = 0.8;
/** Fração do caminho em que vira quem não tem para onde ir: perto da borda, mas dentro da peça. */
const TIP = 0.86;
/** Quanto barcos e veículos andam à direita do eixo (o trem fica no trilho), e a distância que guardam de quem vai à frente. */
const LANE = { boat: 0.036, cart: 0.022, drove: 0.044, tow: 0.085 }, GAP = { boat: 0.26, cart: 0.24, train: 0.5 };
/** Do meio de quem puxa até a frente dele (a junta de bois, a mais comprida), e do meio do último carro até a traseira: o que a distância entre dois comboios desconta. */
const NOSE = 0.12, STERN = 0.045;
/** O trem da ferrovia que chega (`Theme.railway`): o passo dele e os três lotes. */
const IRON_SPEED = 0.3, IRON_PARTS = ['train:head', 'train:car', 'train:load'] as const;
/** Bicho que o pastor leva, na ordem de preferência; sem nenhum destes, o do pasto do tema. */
const DRIVEN = ['sheep', 'goat', 'ox'] as const;

/** Morador andando pelas ruas de dentro da vila (`T.Village`): da borda à praça, uma pausa, e a rua de outra borda (ou a mesma); atravessa para a vizinha de vila. */
interface Villager {
  tile: Placed;
  /** Peça onde nasceu (chave): o teto por peça de vila conta por ela. */
  home: number;
  /** Borda de entrada e de saída (mundo). */
  a: number;
  b: number;
  t: number;
  len: number;
  route: number[];
  cum: number[];
  /** Fração do trajeto onde ele para na praça (0 = já parou). */
  stopAt: number;
  speed: number;
  wait: number;
  shirt: THREE.Color;
  x: number;
  z: number;
  heading: number;
  /** O que ele leva: saco nas costas, cesto na cabeça ou nada (cenas da vila, item 8 da rodada 3 do visual). */
  kit: VillagerKit;
  /** Parado na praça agora (a pausa do meio do trajeto). */
  plaza: boolean;
  /** Com quem conversa (os dois param, viram um para o outro e gesticulam); null = ninguém. */
  talk: Villager | null;
  /** Até quando (relógio do mundo) não puxa conversa de novo: quem acabou de conversar segue o caminho. */
  chatAfter: number;
  /** Vigia da noite (estudo da luz, onda 2): quando os outros se recolhem, este segue a ronda com a lanterna acesa. */
  watch: boolean;
}

/** A poça das lanternas da fila dos segredos, em vezes a do vigia: elas andam juntas e as poças se somam. */
const LAMP_WIDE = 0.95;
/** Um vigia a cada tantos moradores (o primeiro morador do mapa já é um). */
const WATCH_EVERY = 4;

const VILLAGER_KITS = ['folk:sack', 'folk:walk', 'folk:basket'] as const;
type VillagerKit = (typeof VILLAGER_KITS)[number];
/** Dois moradores que se cruzam a menos disto (no plano) param para conversar, com esta chance por encontro. */
const CHAT_NEAR = 0.075, CHAT_CHANCE = 0.55;

/** Pontos de trabalho do passo dos moradores (sem alocar a cada quadro). */
const VP0 = { x: 0, z: 0 }, VP1 = { x: 0, z: 0 };
/** Teto de moradores por peça de vila e no total. */
const VILLAGER_TILE = 2;
const VILLAGER_MAX = 60;
/** Até onde a peça que pousa assusta os bichos do pasto. */
const SCARE_NEAR = 1.2;

interface Mover {
  boat: boolean;
  spin?: number;
  /** O rumo de cada um que vem no rastro dele (`follower`). */
  tail?: { heading: number; spin?: number }[];
  /** Um objeto por carro que segue, a chave dele nos rastros (`tread`). */
  steps?: object[];
  /** Aldeão a pé na estrada (anda na beira, devagar), com a cor da camisa. */
  folk?: boolean;
  shirt?: THREE.Color;
  tile: Placed;
  /** Borda de entrada (-1 = centro) e de saída (-1 = centro). */
  a: number;
  b: number;
  t: number;
  len: number;
  /** Traçado na peça atual, em coordenadas do mundo (x, z intercalados), e o comprimento acumulado. */
  route: number[];
  cum: number[];
  speed: number;
  wait: number;
  /** Já fez a parada de comércio nesta visita à peça. */
  halted: boolean;
  /** Segundos restantes da moeda sobre o veículo (0 = sem moeda). */
  coin: number;
  /** Solta as faíscas neste quadro, depois de a posição assentar. */
  flash: boolean;
  trail: { x: number; z: number }[];
  x: number;
  z: number;
  heading: number;
  /** Força da esteira (0 parado, 1 andando), suavizada para nascer e sumir devagar. */
  wake: number;
  /** Locomotiva a vapor: segundos até o próximo rolo de fumaça. */
  puff?: number;
  /** Viagem com destino (`traffic.ts`): as bordas de saída que faltam; ao fim delas, a parada no meio da peça e o que vem depois. */
  plan: number[];
  stop: 'segue' | 'volta' | 'ponta' | null;
  /** Para onde a via aponta (o rumo do desenho o segue devagar), quanto está à direita do eixo e o andamento (0 parado, 1 a passo). */
  aim: number;
  side: number;
  pace: number;
  /** O que falta absorver da meia-volta: o traçado da volta não passa bem pelo mesmo ponto. */
  jx: number;
  jz: number;
  /** Segundos atrás de alguém parado: passado um tanto, segue assim mesmo. */
  held: number;
  /** O trem da ferrovia que chegou (`Theme.railway`), e não o veículo do tema. */
  iron?: boolean;
  /** Quanto já apareceu (0 a 1; ausente = inteiro). `leaving` = a estrada dele virou trilho, e ele some. */
  vis?: number;
  leaving?: boolean;
  /**
   * Tropa (`Theme.drove`): o pelo de cada mula que ela pode ter, quantas a estrada comporta (`most`) e quantas já entraram na fila (`long`,
   * que cresce aos poucos), onde cada um está agora (da frente para trás), o quanto cada mula e a tropa inteira já apareceram e o tamanho
   * com que foi desenhada. `leaving` = sobrou numa estrada que já tem outra, e some.
   */
  drove?: { coats: THREE.Color[]; most: number; long: number; at: { x: number; z: number; heading: number }[]; shown: number[]; vis: number; size: number; leaving: boolean; steps?: object[] };
}

interface Flock {
  cx: number;
  cz: number;
  tx: number;
  tz: number;
  r: number;
  h: number;
  w: number;
  ang: number;
  n: number;
  retarget: number;
  /** Bando de passagem (levantou voo num marco): sobe com `vh` e some quando `ttl` acaba. */
  vh?: number;
  ttl?: number;
  /** Pássaros dourados (easter egg), de outro pool. */
  gold?: boolean;
}

/** Balão de ar quente à deriva (`Theme.balloons`): todos no mesmo vento, que muda a cada partida. */
interface Balloon {
  x: number;
  z: number;
  h: number;
  /** Fase do balanço e do giro lento. */
  ph: number;
  spin: number;
  size: number;
  /** Velocidade própria (fração do vento). */
  v: number;
  color: THREE.Color;
  /** Na frente da câmera (`balloonClear.ts`): se deve sair, quanto já saiu (0 a 1) e para que lado da tela. */
  away: boolean;
  gone: number;
  side: number;
}

/** Bando de arribação em V (`Theme.migration`): sai de fora do tabuleiro e o cruza em linha reta. */
interface Migration {
  x0: number;
  z0: number;
  /** Direção do voo (unitária). */
  dx: number;
  dz: number;
  h: number;
  n: number;
  /** Distância já voada e a da travessia inteira. */
  t: number;
  len: number;
  ph: number;
}

/** Batida de asa por ave de arribação: [ritmo, quanto a asa fecha]. A cegonha plana quase o tempo todo. */
const MIGRANT_FLAP: Record<MigrantKit, [number, number]> = {
  ganso: [3.4, 0.55], 'ganso-bravo': [3.3, 0.55], flamingo: [3.0, 0.45], cegonha: [1.1, 0.22], ibis: [3.8, 0.5],
  tancho: [2.0, 0.38], grou: [2.2, 0.4], bigua: [4.6, 0.5], cisne: [2.3, 0.5],
};

/**
 * Como voa cada ave do lugar (`Theme.skyBirds`). `form`: `v` = o bando de sempre, em ponta de flecha, dando voltas;
 * `kettle` = cada ave no seu círculo da térmica, em alturas diferentes (quem plana: abutre, milhafre); `loose` = bando solto,
 * cada ave serpenteando em volta do meio do bando (`spread`). `rate` e `fold` são o ritmo e o quanto a asa fecha; `glide` é a
 * parte do tempo planando (0 = bate sem parar); `bank` inclina a ave para dentro da curva (radianos). `n`, `h`, `r` e `w`
 * sorteiam o tamanho do bando, a altura, o raio da volta e a velocidade dela (radianos por segundo).
 */
interface SkyStyle {
  form: 'v' | 'kettle' | 'loose';
  rate: number;
  fold: number;
  glide: number;
  bank: number;
  spread: number;
  n: [number, number];
  h: [number, number];
  r: [number, number];
  w: [number, number];
  /** Escala da ave no céu: a do jogo é maior que a de verdade, ao lado das casas, senão o bando some no zoom de jogo. */
  size: number;
}
const SKY_BASE: SkyStyle = { form: 'v', rate: 7, fold: 0.65, glide: 0, bank: 0, spread: 0, n: [5, 7], h: [1.5, 2.3], r: [1.2, 2.8], w: [0.22, 0.37], size: 1 };
// Ritmo calmo (preferência do Roger, 05/12/2026: "movimentos devem ser mais lentos"): a volta mais rápida (o andorinhão) leva
// ~13 s, e as ondas de cada ave no bando solto levam de 10 a 25 s.
const SKY_STYLE: Partial<Record<SkyBirdKit, Partial<SkyStyle>>> = {
  kievit: { form: 'loose', rate: 4.2, fold: 0.75, glide: 0.08, bank: 0.35, spread: 0.32, n: [6, 10], h: [1.1, 1.7], r: [1.0, 2.2], w: [0.16, 0.26], size: 1.25 },
  abutre: { form: 'kettle', rate: 2.2, fold: 0.3, glide: 0.88, bank: 0.32, n: [2, 4], h: [2.2, 3.0], r: [0.9, 1.6], w: [0.09, 0.14], size: 1.15 },
  milhafre: { form: 'kettle', rate: 2.6, fold: 0.32, glide: 0.82, bank: 0.38, n: [2, 5], h: [1.9, 2.7], r: [0.8, 1.5], w: [0.1, 0.16], size: 1.15 },
  corvo: { form: 'loose', rate: 3.0, fold: 0.5, glide: 0.18, bank: 0.2, spread: 0.3, n: [3, 6], h: [1.4, 2.1], r: [1.2, 2.4], w: [0.12, 0.18], size: 1.2 },
  gralha: { form: 'loose', rate: 5.0, fold: 0.6, glide: 0.4, bank: 0.55, spread: 0.42, n: [7, 12], h: [1.6, 2.6], r: [0.8, 1.8], w: [0.2, 0.32], size: 1.25 },
  andorinhao: { form: 'loose', rate: 10, fold: 0.45, glide: 0.45, bank: 0.6, spread: 0.6, n: [6, 10], h: [1.0, 1.6], r: [1.4, 2.6], w: [0.32, 0.48], size: 1.55 },
  pombo: { form: 'loose', rate: 7.5, fold: 0.6, glide: 0.25, bank: 0.45, spread: 0.16, n: [8, 13], h: [1.3, 2.0], r: [0.9, 1.8], w: [0.24, 0.34], size: 1.3 },
};
const skyStyles = new Map<SkyBirdKit | undefined, SkyStyle>();
/** O estilo de voo da ave, resolvido uma vez por kit (o `updateBirds` o lê a cada quadro). */
const skyStyle = (kit?: SkyBirdKit): SkyStyle => {
  let st = skyStyles.get(kit);
  if (!st) skyStyles.set(kit, (st = { ...SKY_BASE, ...(kit ? SKY_STYLE[kit] : undefined) }));
  return st;
};
/** Parte fracionária: os números de cada ave do bando saem do índice dela, sem sorteio a cada quadro. */
const frac = (v: number) => v - Math.floor(v);
const qRoll = new THREE.Quaternion();
/** Pelo do cão pastor. */
const DOG = new THREE.Color('#5a4030');
/** Velocidade do bando (unidades por segundo), a escala das aves e o espaço entre elas no V. */
const MIGRANT_SPEED = 0.42;
const MIGRANT_SIZE = 1.5;
/** Tropa: a distância entre as mulas, o passo, as peças de estrada para haver uma, quantas no mapa e quantas mulas entram na fila por segundo. */
const DROVE = { gap: 0.128, speed: 0.085, net: 2, max: 3, join: 0.16 };
/** Quantas mulas cabem numa estrada de `tiles` peças, de uma tropa que inteira tem `full`. */
const droveSize = (full: number, tiles: number) => Math.min(full, tiles * 2 + 1);
const MIGRANT_GAP = 0.15;

/** Fila de figurantes que cruza o mapa em linha reta e some (easter eggs): `n` instâncias do kit `key`. */
interface Passage {
  key: string;
  n: number;
  x0: number;
  z0: number;
  dx: number;
  dz: number;
  len: number;
  speed: number;
  spacing: number;
  y: number;
  /** Segundos desde a saída do primeiro. */
  t: number;
  color: THREE.Color;
  /** Balanço do passo (altura em unidades do mundo). */
  bob: number;
  /** Sobe `rise` de altura por unidade andada (balões). */
  rise: number;
  /** Solta fumaça da frente da fila (locomotiva), a cada `puff` segundo, a esta altura. */
  smokeY?: number;
  puff: number;
  /** Em vez da reta, a trilha em terra (`ronda.ts`): a fila anda por ela na altura do chão e cresce com a câmera longe, como a gente da vila. */
  trail?: Trail;
  /** Uma peça da trilha foi refeita (encosta, rio mais largo, casa nova): conferir se ainda dá para passar. */
  check?: boolean;
  /** Fechou o caminho: a fila apaga aos poucos. De 1 a 0. */
  fade?: number;
}

const smooth01 = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export class Life {
  /** Nível de altura da casa (relevo, R2); o World põe o dele. Sem relevo, 0. */
  levelOf: (q: number, r: number) => number = () => 0;
  /** Encostas: quanto o chão sobe no ponto (x, z) do mundo; o World põe a dele. Quem se move (pás, bichos, aldeões, trilhos) soma isto na hora. */
  groundRise: (x: number, z: number) => number = () => 0;
  /** Versão das superfícies de encosta: sobe quando uma peça entra, sai ou é refeita para invalidar as alturas cacheadas. */
  private groundGen = 0;
  invalidateGround() {
    this.groundGen++;
  }
  /** Encaixe fluido: o deslocamento do desenho das peças (o World põe o dele); barcos e trens andam pela água e pelo trilho deslocados. */
  warp: Warp | null = null;

  /**
   * Altura da via no ponto: o chão da casa, menos a descida da rampa de estrada na borda que dá numa casa mais baixa
   * (a mesma curva do `tileBuilder`: `RAMP_ROAD` da borda para dentro). Contínua entre as peças.
   */
  private roadLift(x: number, z: number): number {
    return this.roadLiftBase(x, z) + this.groundRise(x, z);
  }

  private roadLiftBase(x: number, z: number): number {
    // No fluido o ponto já vem deslocado; a casa é a da grade sem deslocamento.
    if (this.warp) [x, z] = this.warp.inverse(x, z);
    const [q, r] = worldToHex(x, z);
    const own = this.levelOf(q, r);
    if (!own) return 0;
    const t = this.board?.tiles.get(hkey(q, r));
    if (!t) return own * LEVEL_STEP;
    const c = hexToWorld(q, r);
    let drop = 0;
    for (let i = 0; i < 6; i++) {
      if (t.edges[i] !== T.Rail) continue;
      const d = (own - this.levelOf(q + DIRS[i][0], r + DIRS[i][1])) * LEVEL_STEP;
      if (d <= 0) continue;
      const [mx, mz] = edgeMid(i);
      drop = Math.max(drop, d * (1 - smooth01(0, RAMP_ROAD, INR - ((x - c.x) * mx + (z - c.z) * mz) / INR)));
    }
    return own * LEVEL_STEP - drop;
  }

  /** Inclinação (rad, positiva subindo) da via em (x, z) no sentido `heading`: a derivada da rampa, para o veículo acompanhá-la. */
  private roadPitch(x: number, z: number, heading: number): number {
    const [q, r] = worldToHex(x, z);
    if (!this.levelOf(q, r)) return 0;
    const h = 0.03, dx = Math.cos(heading) * h, dz = Math.sin(heading) * h;
    return Math.atan2(this.roadLift(x + dx, z + dz) - this.roadLift(x - dx, z - dz), 2 * h);
  }

  /**
   * Quanto o barco para antes de uma queda, contado da borda para dentro: 0 se a vizinha está no mesmo nível; antes do
   * lábio na peça alta e antes da espuma na bacia da peça baixa (R3). O fim de linha do barco é esse ponto.
   */
  private fallPull(tile: Placed, e: number): number {
    const d = this.levelOf(tile.q + DIRS[e][0], tile.r + DIRS[e][1]) - this.levelOf(tile.q, tile.r);
    return d < 0 ? 0.18 : d > 0 ? 0.27 : 0;
  }

  /** Eixo do canal da Paisagem viva, na orientação do mundo e relativo ao centro da peça. */
  riverLine: (tile: Placed, a: number, b: number) => [number, number][] | undefined = () => undefined;
  /** O meio exato do rio na peça, com a largura de agora (a barca puxada a cavalo encosta mais na margem que os outros barcos). */
  riverMiddle: (tile: Placed, a: number, b: number) => [number, number][] = () => [];

  refreshRiver(tile: Placed) {
    for (const mover of this.movers) if (mover.boat && mover.tile.key === tile.key) this.setRoute(mover);
  }

  private root = new THREE.Group();
  private pools = new Map<string, AnimPool>();
  private spinners: Spinner[] = [];
  private animals: Animal[] = [];
  /** Instâncias em uso por pool de bicho neste quadro (os que sumiram da hora não entram). */
  private animalCount = new Map<string, number>();
  /** Fase do dia (World): a fauna do tema some fora da hora dela. */
  phase: DayPhase = 'dia';
  private movers: Mover[] = [];
  private wakeList: Wake[] = [];
  private flocks: Flock[] = [];
  private balloons: Balloon[] = [];
  /** Vento dos balões (direção) e o meio e o raio do tabuleiro, refeitos a cada jogada. */
  private balloonWind = { x: 1, z: 0, cx: 0, cz: 0, r: 3 };
  /** Centros das peças: cada balão passa sobre uma delas (o tabuleiro é irregular, e o raio sozinho os mandava para o mar). */
  private balloonTiles: [number, number][] = [];
  /** 1 de dia e na hora dourada, 0 à noite: os balões descem e somem com o escuro. */
  private balloonVis = 0;
  /** 1 de dia e na hora dourada, 0 à noite: as aves do lugar (`Theme.skyBirds`) se recolhem com o escuro. */
  private skyVis = 1;
  private migration: Migration | null = null;
  /** Segundos até o próximo bando de arribação passar. */
  private migrantWait = 0;
  /** Meio e raio do tabuleiro, refeitos a cada jogada, para o bando o atravessar. */
  private migrantArea = { cx: 0, cz: 0, r: 0 };
  private passages: Passage[] = [];
  /**
   * Brisa (A12 da direção de arte, padrão; `?brisa=0` desliga): a rajada no ponto (0 a 1, `gust.ts`). Com ela as pás de moinho giram mais com a
   * rajada e menos na calmaria. null = as pás de sempre, com a velocidade sorteada fixa.
   */
  gust: ((x: number, z: number) => number) | null = null;
  /**
   * Veleiros ao largo (com a brisa, temas de mar sem cordilheira): o mar (altura, raio da ilha a partir da origem e rumo do vento),
   * posto pelo World a cada quadro; `on` falso tira os que houver.
   */
  sea = { on: false, y: 0, r: 6, wx: 1, wz: 0 };
  private sailers: Sailer[] = [];
  private sailWait = 0;
  private passageKeys = new Set<string>();
  private ropes: RopeTeam[] = [];
  /** Havia cordada no quadro anterior: os lotes precisam de um `commit(0)` para sumir. */
  private ropeLive = false;
  private workers: Worker[] = [];
  /** Quem trabalha nas obras (`works.ts`), já na pose do quadro. */
  hands: { key: 'folk:axe' | 'folk:hoe' | 'folk:sack'; m: THREE.Matrix4; color: THREE.Color }[] = [];
  private idlers: Idler[] = [];
  /** Os cães de quintal por peça: a peça refeita com o jogo aberto reencontra o dela onde ele estava. */
  private dogs = new Map<number, Dog>();
  /** O cão de cada rebanho: há quanto tempo está parado, e o jeito do corpo. */
  private drovers = new WeakMap<object, Manner & { still: number }>();
  private villagers: Villager[] = [];
  /** Moradores com destino e rebanhos em marcha; null = o passeio de antes (`?vida=base`). */
  readonly town: Town | null;
  /** Barcas puxadas a cavalo (`Theme.towboat`); null = nenhuma (`?vida=leva2`). */
  readonly tow: TowPath | null;
  /** Cortejo do tema (`Theme.parade`); null = nenhum (`?vida=leva2`). */
  readonly parade: Procession | null;
  /** Os canais com caminho de sirga (World: `TileContext.towMap`). */
  towChains: () => readonly TowChain<Placed>[] = () => [];
  /** Para onde a câmera olha e a distância dela (World): o elenco mora em volta. */
  readonly focus = { x: 0, z: 0, dist: 20 };
  private herdKit = '';
  private feteCoats: THREE.Color[] = [];
  private herdColors: THREE.Color[] = [];
  private shirts: THREE.Color[] = [];
  /** As mesmas roupas na vista de jogo, mais vivas: ali a pessoa tem poucos pixels e só a cor a separa do chão. */
  private vivid: THREE.Color[] = [];
  private linen: THREE.Color[] = [];
  private fish: Fish[] = [];
  private bobbers: Bobber[] = [];
  /** Centros (x, z) das pontes baixas do mapa: o barco baixa o mastro ao passar sob elas (`boat:rig`). */
  private bridges: { x: number; y: number; z: number; owner?: number }[] = [];
  /** Respingo quando um peixe sai ou volta para a água (o World desenha as gotas). */
  onSplash: (x: number, y: number, z: number) => void = () => {};
  /** Fumaça da locomotiva do easter egg (o World solta o rolo de fumaça). */
  onSmoke: (x: number, y: number, z: number, k?: number) => void = () => {};
  /** Poeira da roda, no tamanho `k`. */
  onDust: (x: number, y: number, z: number, k: number) => void = () => {};
  /** Moeda na parada do mercado: o World solta as faíscas. */
  onTrade: (x: number, z: number) => void = () => {};
  /** Batedor do começo da partida: vai do Centro até a beira, olha o sítio e volta. */
  private scoutRide: { x0: number; z0: number; x1: number; z1: number; t: number } | null = null;
  /** Os aldeões só aparecem de perto (`World` atualiza a cada quadro). */
  folkNear = true;
  /** Peixes e fumaça da locomotiva: só com a câmera mais perto ainda. */
  fineNear = true;
  /** 1 de dia; vai a 0 em ~1 s quando a noite passa de 0,6 (os aldeões "vão para casa"). */
  private home = 1;
  night = 0;
  /** 0 a 1: quanto chove, neva ou venta areia num ponto (World: `SkyDriver.wetAt`). */
  wet: (x: number, z: number) => number = () => 0;
  /** Quanto o chão está molhado ou coberto, também depois que a chuva passa: ali a roda não levanta pó. */
  soaked: (x: number, z: number) => number = (x, z) => this.wet(x, z);
  /** Alguém deu um passo de `a` a `b`, no chão: largura da marca, andar, e se está numa via (World: `TrackLayer`); null = sem rastros. */
  onTread: ((a: THREE.Vector3, b: THREE.Vector3, w: number, gait: Tread, road: boolean) => void) | null = null;
  /** Onde cada um pisou por último. */
  private treads = new WeakMap<object, THREE.Vector3>();

  /** Marca o chão a cada passo de `who`, que acabou de ser posto em `m4`; `size` é o tamanho com que ele é desenhado. */
  private tread(who: object, gait: Tread, size: number, road: boolean) {
    if (!this.onTread) return;
    const e = m4.elements, was = this.treads.get(who), [step, wide] = TREAD[gait];
    if (!was) {
      this.treads.set(who, new THREE.Vector3(e[12], e[13], e[14]));
      return;
    }
    const d = Math.hypot(e[12] - was.x, e[14] - was.z);
    if (d < step * size) return;
    here.set(e[12], e[13], e[14]);
    // Longe demais para um passo: entrou em casa, saiu por outra porta ou o mapa mudou.
    if (d < step * size * 3) this.onTread(was, here, wide * size, gait, road);
    was.copy(here);
  }

  /** A via solta pó (terra e areia); na calçada, não. */
  dusty = true;
  private board: Board | null = null;
  private theme!: Theme;
  /** Cor dos animais de carroça/caravana (as partes de locomotiva ignoram a tinta). */
  private beast = new THREE.Color(1, 1, 1);
  /** Cor da casa (destaque do tema): bandeira dos barcos e camisa de metade dos caminhantes. */
  private house = new THREE.Color(1, 1, 1);
  /** Cor do campo das bandeiras dos barcos (`flagField`). */
  private ensign = new THREE.Color(1, 1, 1);
  private time = 0;

  constructor(
    private lib: Lib,
    parent: THREE.Object3D,
  ) {
    parent.add(this.root);
    const life = this;
    this.town = livelyBoard
      ? new Town({
          get warp() { return life.warp; },
          roadY: (rails) => ROAD_Y[rails && life.theme.road !== 'maglev' ? 'rail' : life.theme.road],
          levelOf: (q, r) => this.levelOf(q, r),
          lift: (x, z) => this.roadLift(x, z),
          low: (x, z) => this.roadLiftBase(x, z),
          has: (kit) => !!this.lib.geo(kit),
          wet: (x, z) => this.wet(x, z),
        })
      : null;
    if (this.town) this.town.day = townDay;
    if (this.town) this.town.easy = easyGait;
    const { town } = this;
    this.tow = town && townTrade
      ? new TowPath({
          grid: (p) => town.grid(p),
          world: (p, at) => town.world(p, at),
          local: (p, x, z) => town.local(p, x, z),
          river: (p, a, b) => {
            const { x, z } = hexToWorld(p.q, p.r), line = this.riverMiddle(p, a, b);
            return (this.warp ? warpPath(line, x, z, this.warp) : line).flatMap(([lx, lz]) => [x + lx, z + lz]);
          },
          level: (p) => this.levelOf(p.q, p.r) * LEVEL_STEP,
          chains: () => this.towChains(),
          closed: (p) => this.closed(p.key, true),
          taken: (x, z) => this.movers.some((m) => m.boat && Math.hypot(m.x - x, m.z - z) < 0.16),
        })
      : null;
    this.parade = town && townTrade ? new Procession(town) : null;
    if (this.tow) this.tow.onLand = (p, x, z) => town!.ashore(p, x, z);
  }

  /** Chão de uma peça para quem anda a pé (`walkGrid.ts`); null = a peça saiu. */
  setGround(key: number, g: WalkGround | null) {
    this.town?.setGround(key, g);
    this.tow?.touch();
    this.parade?.touch(key);
    for (const p of this.passages) if (p.trail?.tiles.some((o) => o.key === key)) p.check = true;
  }

  /** O que barra o caminho numa peça (ou em todas) mudou de forma sem ela ser refeita: virada de era, monumento, maravilha. */
  refit(key?: number) {
    this.town?.refit(key);
    this.parade?.touch(key);
    for (const p of this.passages) if (p.trail && (key === undefined || p.trail.tiles.some((o) => o.key === key))) p.check = true;
  }

  /** O que o tema dá ao elenco: as camisas, o bicho que o pastor leva e as cores dele. */
  private castTown(th: Theme) {
    if (!this.town) return;
    this.town.reset();
    this.tow?.reset();
    this.parade?.reset();
    if (this.parade) this.parade.on = !!th.parade;
    this.linen = (th.parade?.linen ?? []).map((c) => new THREE.Color(c));
    this.town.trades = (townTrade && th.trades) || [];
    [this.shirts, this.vivid] = folkDyes(th);
    this.town.shirts = this.shirts.length;
    // O bicho do pasto já é de rebanho (as ovelhas da Provença, as cabras da Capadócia)? É ele.
    const own = th.animals.kind === 'sheep' || th.animals.kind === 'goat';
    const kind = own ? undefined : DRIVEN.find((k) => th.fauna?.some((f) => f.kind === k) && this.lib.geo(`fauna:${k}`));
    this.herdKit = kind ? `fauna:${kind}` : 'animal';
    this.herdColors = (th.fauna?.find((f) => f.kind === kind)?.colors ?? th.animals.colors).map((c) => new THREE.Color(c));
    this.town.tints = this.herdColors.length;
    const small = own || kind === 'sheep' || kind === 'goat';
    this.town.herdSize = small ? 12 : 7;
    this.town.herdGap = small ? 0.04 : 0.068;
    this.town.herdLong = small ? 0.084 : 0.104;
    this.town.fete = townTrade && th.fete ? FETES[th.fete.kind] : null;
    this.feteCoats = (th.fete?.coats ?? []).map((c) => new THREE.Color(c));
  }

  /** Quantos de cada coisa que se move (conferência de cena). */
  staticCounts() {
    return { spinners: this.spinners.length, animals: this.animals.length, workers: this.workers.length, idlers: this.idlers.length, fish: this.fish.length, bobbers: this.bobbers.length, bridges: this.bridges.length };
  }

  reset(theme: Theme) {
    for (const p of this.pools.values()) p.dispose(true);
    this.pools.clear();
    this.spinners = [];
    this.animals = [];
    this.animalCount.clear();
    this.workers = [];
    this.idlers = [];
    this.dogs.clear();
    this.fish = [];
    this.bobbers = [];
    this.bridges = [];
    this.resetRoutes();
    this.theme = theme;
    this.beast.set(theme.animals.colors[0]);
    this.house.set(theme.ui.accent);
    this.ensign.set(flagField(theme));
    this.castTown(theme);
  }

  /** Rotas guardam referências às peças antigas. Os bichos, pás e aldeões ancorados por peça continuam nos seus lotes. */
  resetRoutes() {
    for (const p of this.pools.values()) p.commit(0);
    this.festEnd = 0;
    this.passages = [];
    this.lamps.length = 0;
    this.ronda = null;
    this.passageKeys.clear();
    this.ropes = [];
    this.ropeLive = false;
    this.movers = [];
    this.flocks = [];
    this.balloons = [];
    this.balloonVis = 0;
    this.migration = null;
    this.migrantWait = 0;
    this.migrantArea.r = 0;
    this.villagers = [];
    this.scoutRide = null;
    if (this.halo) this.halo.visible = false;
  }

  private pool(key: string, shadows = true) {
    let p = this.pools.get(key);
    if (!p) {
      const geo = this.lib.geo(key);
      if (!geo) return null;
      p = new AnimPool(geo, this.lib.material(key), this.root, 32, shadows, gaitOf(key, this.theme?.vehicle, this.theme?.railway?.train));
      this.pools.set(key, p);
    }
    return p;
  }

  /** Os lotes de figuras por chave, para o passeio na rua emprestar as mais próximas (`StreetFigures`). */
  *figures(): Iterable<[string, AnimPool]> {
    for (const e of this.pools) if (e[1].figure) yield e;
  }

  /** As pás dos moinhos com a forma `geo`; sem ela, a do mapa. */
  shapeSails(geo: THREE.BufferGeometry | null) {
    const shape = geo ?? this.lib.geo('sails');
    if (shape) this.pools.get('sails')?.reshape(shape);
  }

  /** Peça que está pondo os itens fixos de agora (`World.bake`); quem não tem dono (rotas, bandos) fica de fora de `dropOwner`. */
  owner: number | undefined;

  /** Tira os itens fixos (pás, bichos, aldeões, peixes, barcos ancorados, pontes) postos pela peça `key`: ela foi refeita. */
  dropOwner(key: number) {
    this.spinners = this.spinners.filter((x) => x.owner !== key);
    this.animals = this.animals.filter((x) => x.owner !== key);
    this.workers = this.workers.filter((x) => x.owner !== key);
    this.idlers = this.idlers.filter((x) => x.owner !== key);
    this.fish = this.fish.filter((x) => x.owner !== key);
    this.bobbers = this.bobbers.filter((x) => x.owner !== key);
    this.bridges = this.bridges.filter((x) => x.owner !== key);
  }

  /** Obras: as pás e a roda da peça esperam o prédio delas ficar pronto (`Works.holds`). */
  held: ((owner: number, x: number, z: number) => boolean) | null = null;
  /** Obras: a estrada (ou a água) da peça ainda não está pronta (`Works.closed`). */
  closed: (key: number, boat: boolean) => boolean = () => false;

  addSpinner(key: string, world: THREE.Matrix4, axis: 'x' | 'z', sx = world.elements[12], sz = world.elements[14]) {
    if (key !== 'sails' && key !== 'rotor' && key !== 'wheel' && !key.startsWith('wheel:')) return;
    if (!this.pool(key)) return;
    this.spinners.push({ pool: key, base: world.clone(), axis: axis === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1), speed: key === 'sails' ? 0.9 + Math.random() * 0.4 : key === 'rotor' ? 2.2 + Math.random() * 0.6 : 1.4, sx, sz, owner: this.owner, angle: 0, omega: 0 });
    const sp = this.spinners[this.spinners.length - 1];
    sp.angle = Math.random() * 6;
    sp.omega = sp.speed;
  }

  /** `reach`: quanto do passeio de um bicho de pasto este faz (as galinhas ficam no quintal). */
  addAnimal(key: string, world: THREE.Matrix4, color: THREE.Color, when?: DayPhase | readonly DayPhase[], reach = 1, arc?: number) {
    const pool = this.pool(key);
    if (!pool) return;
    if (pool.mesh.geometry.userData.herd || (key === 'animal' && pool.figure)) reach *= 0.23;
    const p = new THREE.Vector3().setFromMatrixPosition(world);
    const s = new THREE.Vector3().setFromMatrixScale(world).x;
    const facing = arc === undefined ? undefined : Math.atan2(world.elements[2], world.elements[0]);
    const turn = Math.random() * 2 - 1;
    this.animals.push({ arc, facing, key, when, vis: outIn(when, this.phase) ? 1 : 0, x: p.x, z: p.z, y: p.y, hx: p.x, hz: p.z, heading: facing === undefined ? (turn + 1) * Math.PI : facing + turn * arc!, speed: 0, pause: Math.random() * 3, s, reach, color: color.clone(), phase: Math.random() * 6, owner: this.owner });
  }

  /** Os próximos passos de um bicho cercado: um lugar do palmo dele, de preferência adiante, e o rumo em que vai parar. */
  private graspNext(a: Animal) {
    let best = { x: a.x, z: a.z, aim: a.heading, t: 9 }, least = Infinity;
    for (let k = 0; k < 3; k++) {
      const turn = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * HERD_RADIUS * 0.9, x = a.hx + Math.cos(turn) * r, z = a.hz + Math.sin(turn) * r;
      let aim = Math.atan2(z - a.z, x - a.x);
      if (a.arc !== undefined && a.facing !== undefined) aim = a.facing + THREE.MathUtils.clamp(angleDiff(a.facing, aim), -a.arc, a.arc);
      const off = Math.abs(angleDiff(a.heading, aim));
      if (off < least) (least = off), (best = { x, z, aim, t: 9 });
    }
    return best;
  }

  addWorker(key: string, world: THREE.Matrix4, color: THREE.Color, anim: 'chop' | 'tend' | 'carry') {
    if (key !== 'folk:axe' && key !== 'folk:hoe' && key !== 'folk:sack') return;
    if (this.folkCount() >= FOLK_MAX || !this.pool(key)) return;
    this.workers.push({ key, anim, base: world.clone(), color: color.clone(), phase: Math.random() * 20, owner: this.owner });
  }

  /**
   * Pastor, vendedor, cão e garça (`watch`: olham em volta), lavadeira (`scrub`: esfrega o pano na pedra), pescador (`cast`: a vara
   * sobe e desce) ou quem planta no arrozal (`plant`: o corpo desce até a água, finca a muda e sobe, um passo de cada vez).
   */
  addIdler(key: string, world: THREE.Matrix4, color: THREE.Color, anim: 'watch' | 'scrub' | 'cast' | 'plant') {
    if (!(IDLER_KEYS as readonly string[]).includes(key)) return;
    if (this.idlers.length >= IDLER_MAX || !this.pool(key)) return;
    const w: Idler = { key: key as IdlerKey, anim, base: world.clone(), color: color.clone(), phase: Math.random() * 20, owner: this.owner };
    if (key === 'yard:dog' && this.pool(key)!.afoot) {
      // Um passo à frente do lugar dado pela peça, rente à parede: em pé, a garupa entrava no degrau da porta.
      const e = world.elements, face = Math.atan2(e[2], e[0]), x = e[12] + Math.cos(face) * 0.022, z = e[14] + Math.sin(face) * 0.022, was = this.owner === undefined ? undefined : this.dogs.get(this.owner);
      w.dog = was && Math.hypot(was.home.x - x, was.home.z - z) < 0.02 ? was : pup(x, e[13], z, face, (x + 97) * 7919 + (z + 97) * 104729);
      w.dog.y = e[13];
      if (this.owner !== undefined) this.dogs.set(this.owner, w.dog);
    }
    this.idlers.push(w);
  }

  /** Peixe de cardume: a matriz dá a posição e a direção; `orbit` é o raio (negativo = horário). */
  addFish(world: THREE.Matrix4, color: THREE.Color, orbit: number) {
    if (this.fish.length >= FISH_MAX || !orbit || !this.pool('fish', false)) return;
    const e = world.elements;
    const px = e[12], pz = e[14];
    const l = Math.hypot(e[0], e[2]) || 1;
    const vx = e[0] / l, vz = e[2] / l;
    const r = Math.abs(orbit), cw = orbit < 0;
    // O centro fica à esquerda da direção no sentido anti-horário, à direita no horário.
    const cx = px - r * (cw ? -vz : vz), cz = pz - r * (cw ? vx : -vx);
    const w = ((cw ? -1 : 1) * (0.022 + Math.random() * 0.012)) / r;
    this.fish.push({ cx, cz, r, a: Math.atan2(pz - cz, px - cx), w, y: e[13], color: color.clone(), next: 6 + Math.random() * 30, jump: -1, owner: this.owner });
  }

  /** Ponte levadiça assentada (só as baixas, do kit `draw`): o velame dos barcos que passam por baixo desce. */
  addBridge(world: THREE.Matrix4) {
    if (this.theme.bridge?.style === 'draw' && this.lib.geo('boat:rig')) this.bridges.push({ x: world.elements[12], y: world.elements[13], z: world.elements[14], owner: this.owner });
  }

  /** Barco ancorado: balança no lugar. */
  addBobber(world: THREE.Matrix4, color: THREE.Color) {
    if (!this.pool('moored')) return;
    this.bobbers.push({ base: world.clone(), color: color.clone(), phase: Math.random() * 6, owner: this.owner });
  }

  scout(x0: number, z0: number, x1: number, z1: number) {
    if (this.pool('scout')) this.scoutRide = { x0, z0, x1, z1, t: 0 };
  }

  private folkCount() {
    let n = this.workers.length;
    for (const m of this.movers) if (m.folk) n++;
    return n + this.villagers.length;
  }

  /** Recalcula as redes de rio/estrada e cria barcos, veículos e pássaros que faltam. */
  sync(board: Board) {
    this.board = board;
    const th = this.theme;
    const boatsCap = 20, carsCap = 12;
    if (this.lib.geo('boat')) {
      for (const net of networks(board, T.Water)) {
        if (net.filter((p) => !this.closed(p.key, true)).length < 2) continue;
        const keys = new Set(net.map((p) => p.key));
        const have = this.movers.filter((m) => m.boat && keys.has(m.tile.key)).length;
        const want = Math.min(4, 1 + Math.floor(net.length / (this.town ? 5 : 4)));
        for (let k = have; k < want && this.movers.filter((m) => m.boat).length < boatsCap; k++) this.spawn(net, true);
      }
    }
    // A tropa vem antes dos carros: eles nascem longe da fila.
    if (this.town && townTrade && th.drove) {
      for (const net of networks(board, T.Rail).filter((n) => n.filter((p) => !this.closed(p.key, false)).length >= DROVE.net).sort((a, b) => b.length - a.length)) {
        const droves = this.movers.filter((m) => m.drove && !m.drove.leaving), here = droves.filter((m) => net.includes(m.tile));
        // Onde o trilho chegou não anda mais tropa.
        if (net.some((p) => this.onIron(p))) {
          for (const m of here) m.drove!.leaving = true;
          continue;
        }
        // Duas estradas se juntaram: fica a tropa mais comprida.
        const stay = here.sort((a, b) => b.drove!.long - a.drove!.long)[0];
        for (const m of here) if (m !== stay) m.drove!.leaving = true;
        if (stay) stay.drove!.most = droveSize(stay.drove!.coats.length, net.length);
        else if (droves.length < DROVE.max) this.spawnDrove(net, th.drove);
      }
    }
    if (this.lib.geo('vehicle:head')) {
      for (const net of networks(board, T.Rail)) {
        // Detalhes vivos (onda V): a via de duas peças já tem a sua carroça (ou o seu trem), e a rede longa ganha uma a cada 6 peças,
        // até 3. Antes eram 3 peças para a primeira e 10 para a segunda: com 45 peças quase nenhum tabuleiro tinha veículo andando.
        if (net.filter((p) => !this.closed(p.key, false)).length < 2) continue;
        const keys = new Set(net.map((p) => p.key)), laid = net.filter((p) => this.onIron(p) && !this.closed(p.key, false)).length, iron = net.some((p) => this.onIron(p));
        const here = this.movers.filter((m) => !m.boat && !m.folk && !m.drove && !m.leaving && keys.has(m.tile.key));
        // A ferrovia chegou: a carroça e o carro de boi saem dela, e o trem só entra com o trilho inteiro assentado.
        if (iron) for (const m of here) if (!m.iron) (m.leaving = true), (m.vis ??= 1);
        if (iron && laid < net.length) continue;
        const have = here.filter((m) => !!m.iron === iron).length;
        // O trem não tem como dar passagem a outro: numa rede curta anda um só.
        const want = Math.min(3, 1 + Math.floor(net.length / (this.town && (iron || this.onRails()) ? 14 : 6)));
        for (let k = have; k < want && this.movers.filter((m) => !m.boat && !m.folk && !m.drove && !m.leaving).length < carsCap; k++) {
          const m = this.spawn(net, false);
          if (iron) (m.iron = true), (m.speed = IRON_SPEED), (m.side = 0), (m.vis = 0);
        }
      }
    }
    if (th.towboat) this.tow?.sync(board);
    if (th.parade) this.parade?.sync(board);
    if (this.town) this.town.sync(board);
    else if (this.lib.geo('folk:sack')) {
      for (const net of networks(board, T.Rail)) {
        if (net.filter((p) => !this.closed(p.key, false)).length < 3) continue;
        const keys = new Set(net.map((p) => p.key));
        const have = this.movers.filter((m) => m.folk && keys.has(m.tile.key)).length;
        const want = Math.min(3, 1 + Math.floor(net.length / 8));
        for (let k = have; k < want && this.folkCount() < FOLK_MAX; k++) this.spawn(net, false, true);
      }
    }
    if (!this.town && this.lib.geo('folk:sack')) this.syncVillagers(board);
    if (th.balloons && board.list.length >= 4) this.syncBalloons(board, th.balloons);
    if (th.migration && board.list.length >= 4) this.syncMigration(board);
    if (th.period !== 'futuro' && !this.flocks.some((f) => f.ttl === undefined) && board.list.length >= 6) {
      // Bandos do tema (Theme.skyBirds): as aves do lugar, cada uma no seu jeito de voar (SKY_STYLE); as araras, em pares.
      const st = skyStyle(th.skyBirds?.kit);
      const [nl, nh] = th.skyBirds?.n ?? st.n;
      // A partida que abre de noite não mostra as aves do lugar para depois as recolher: elas chegam de manhã.
      this.skyVis = th.skyBirds && this.phase === 'noite' ? 0 : 1;
      const pick = ([a, b]: [number, number]) => a + Math.random() * (b - a);
      for (let f = 0; f < 3; f++) {
        const t = board.list[Math.floor(Math.random() * board.list.length)];
        const { x, z } = hexToWorld(t.q, t.r);
        this.flocks.push({ cx: x, cz: z, tx: x, tz: z, r: pick(st.r), h: pick(st.h), w: (Math.random() < 0.5 ? -1 : 1) * pick(st.w), ang: Math.random() * 6, n: nl + Math.floor(Math.random() * (nh - nl + 1)), retarget: 10 + Math.random() * 20 });
      }
    }
  }

  /** Bordas de vila da peça por onde um morador pode andar; peça com rio ou trilho fica de fora (a rua é cortada ali). */
  private villageEdges(p: Placed): number[] {
    const out: number[] = [];
    for (let i = 0; i < 6; i++) {
      if (p.edges[i] === T.Water || p.edges[i] === T.Rail) return [];
      if (p.edges[i] === T.Village) out.push(i);
    }
    return out;
  }

  /** Quão perto do centro a rua da borda `e` vai (o mesmo critério do `tileBuilder`: praça com 3+ bordas, 0,3 no Centro, 0,25 com uma só). */
  private laneEnd(p: Placed, n: number) {
    return p.q === 0 && p.r === 0 ? 0.3 : n >= 3 ? 0.14 : n >= 2 ? 0 : 0.25;
  }

  private syncVillagers(board: Board) {
    this.villagers = this.villagers.filter((v) => board.tiles.get(v.tile.key) === v.tile);
    const per = new Map<number, number>();
    for (const v of this.villagers) per.set(v.home, (per.get(v.home) ?? 0) + 1);
    const th = this.theme;
    const roofs = th.houses.flatMap((h) => h.roofs);
    for (const t of board.list) {
      if (this.villagers.length >= VILLAGER_MAX || this.folkCount() >= FOLK_MAX) return;
      const ve = this.villageEdges(t);
      if (!ve.length) continue;
      // Peça de uma borda só é beco: só 1 morador.
      const cap = ve.length >= 2 ? VILLAGER_TILE : 1;
      for (let k = per.get(t.key) ?? 0; k < cap && this.villagers.length < VILLAGER_MAX && this.folkCount() < FOLK_MAX; k++) {
        const a = ve[Math.floor(Math.random() * ve.length)];
        const { x, z } = hexToWorld(t.q, t.r);
        const v: Villager = {
          tile: t, home: t.key, a, b: a, t: Math.random() * 0.9, len: 1, route: [], cum: [], stopAt: 0,
          speed: 0.045 + Math.random() * 0.015, wait: Math.random() * 2,
          shirt: new THREE.Color(Math.random() < 0.5 ? th.ui.accent : roofs[Math.floor(Math.random() * roofs.length)]),
          x, z, heading: 0,
          kit: this.villagerKit(), plaza: false, talk: null, chatAfter: 0,
          watch: this.villagers.filter((o) => o.watch).length * WATCH_EVERY <= this.villagers.length,
        };
        this.pickExit(v, ve);
        this.villagerRoute(v);
        this.villagers.push(v);
        per.set(t.key, (per.get(t.key) ?? 0) + 1);
      }
    }
  }

  /** O que o morador leva: um em três com o saco de sempre, os outros de mãos livres ou com o cesto (só os kits que o tema tem). */
  private villagerKit(): VillagerKit {
    const r = Math.random();
    const k: VillagerKit = r < 0.34 ? 'folk:sack' : r < 0.7 ? 'folk:walk' : 'folk:basket';
    return this.lib.geo(k) ? k : 'folk:sack';
  }

  /** Fim da pausa ou da conversa: os dois seguem o caminho e não puxam conversa de novo logo em seguida. */
  private endChat(v: Villager) {
    const o = v.talk;
    v.talk = null;
    v.plaza = false;
    v.chatAfter = this.time + 6;
    if (o && o.talk === v) {
      o.talk = null;
      o.chatAfter = this.time + 6;
    }
  }

  /** Sorteia a borda de saída: outra de preferência, a mesma (volta) em 1 de 5 ou se for a única. */
  private pickExit(v: Villager, ve: number[]) {
    const others = ve.filter((e) => e !== v.a);
    v.b = others.length && Math.random() < 0.8 ? others[Math.floor(Math.random() * others.length)] : v.a;
  }

  /** Borda (0,94) → fim da rua de entrada → fim da rua de saída → borda; para no primeiro ponto interno. */
  private villagerRoute(v: Villager) {
    const { x: cx, z: cz } = hexToWorld(v.tile.q, v.tile.r);
    const n = this.villageEdges(v.tile).length;
    const end = this.laneEnd(v.tile, n);
    const pt = (e: number, f: number): [number, number] => {
      const [mx, mz] = edgeMid(e);
      return [mx * f, mz * f];
    };
    // Anda um pouco ao lado do eixo da rua para não pisar na linha das casas e dos vizinhos que passam.
    let pts: [number, number][] = [pt(v.a, 0.94), pt(v.a, end / INR), pt(v.b, end / INR), pt(v.b, 0.94)];
    // Rua de ida e volta pela mesma borda: o miolo vira um só ponto.
    if (v.a === v.b) pts = [pts[0], pts[1], pts[3]];
    if (this.warp) pts = warpPath(pts, cx, cz, this.warp);
    v.route.length = 0;
    v.cum.length = 0;
    let acc = 0;
    pts.forEach(([x, z], k) => {
      if (k) acc += Math.hypot(x - pts[k - 1][0], z - pts[k - 1][1]);
      v.route.push(cx + x, cz + z);
      v.cum.push(acc);
    });
    v.len = Math.max(acc, 0.05);
    v.stopAt = v.cum[1] / v.len;
    // Na entrada o morador começa no trecho já andado: não para duas vezes na mesma praça.
    if (v.t > v.stopAt) v.stopAt = 0;
  }

  private advanceVillager(v: Villager) {
    const board = this.board;
    if (!board) return;
    const [dq, dr] = DIRS[v.b];
    const n = board.tiles.get(hkey(v.tile.q + dq, v.tile.r + dr));
    const entry = opposite(v.b);
    if (n && n.edges[entry] === T.Village && this.villageEdges(n).length) {
      v.tile = n;
      v.a = entry;
    } else {
      // Fim da vila: meia-volta pela mesma rua, com uma paradinha.
      v.a = v.b;
      v.wait = 1 + Math.random() * 1.5;
    }
    this.pickExit(v, this.villageEdges(v.tile));
    v.t = 0;
    this.villagerRoute(v);
  }

  private updateVillagers(dt: number) {
    const p0 = VP0, p1 = VP1;
    for (const v of this.villagers) {
      if (v.wait > 0) {
        v.wait -= dt;
        if (v.wait <= 0 && (v.talk || v.plaza)) this.endChat(v);
      } else {
        const step = (v.speed * dt) / v.len;
        if (v.stopAt > 0 && v.t < v.stopAt && v.t + step >= v.stopAt) {
          // Na praça: para de 1 a 3 s; se outro morador da mesma peça já está parado ali, os dois conversam.
          v.t = v.stopAt;
          v.stopAt = 0;
          v.wait = 1 + Math.random() * 2;
          v.plaza = true;
          // De noite só o vigia está na rua: ninguém com quem conversar.
          const o = this.home < 1 ? undefined : this.villagers.find((o) => o !== v && o.tile === v.tile && o.plaza && !o.talk && o.wait > 0.4);
          if (o) {
            v.talk = o;
            o.talk = v;
            v.wait = o.wait = 3 + Math.random() * 3;
          }
        } else {
          v.t += step;
          let guard = 0;
          while (v.t >= 1 && guard++ < 4) this.advanceVillager(v);
        }
      }
      const d = Math.min(v.t, 1) * v.len, d2 = Math.min(v.t + 0.02, 1) * v.len;
      const at = (dd: number, out: { x: number; z: number }) => {
        let k = 1;
        while (k < v.cum.length - 1 && v.cum[k] < dd) k++;
        const seg = v.cum[k] - v.cum[k - 1];
        const f = seg > 0 ? Math.min(1, Math.max(0, (dd - v.cum[k - 1]) / seg)) : 0;
        out.x = v.route[2 * k - 2] + (v.route[2 * k] - v.route[2 * k - 2]) * f;
        out.z = v.route[2 * k - 1] + (v.route[2 * k + 1] - v.route[2 * k - 1]) * f;
      };
      at(d, p0);
      at(d2, p1);
      if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 1e-5) v.heading = Math.atan2(p1.z - p0.z, p1.x - p0.x);
      v.x = p0.x;
      v.z = p0.z;
    }
    // Encontro na rua: dois moradores que se cruzam param e conversam (uma vez por encontro, e não logo depois de outra conversa).
    const vs = this.villagers;
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      if (v.talk || v.wait > 0 || v.chatAfter > this.time || this.home < 1) continue;
      for (let j = i + 1; j < vs.length; j++) {
        const o = vs[j];
        if (o.talk || o.wait > 0 || o.chatAfter > this.time || o.tile !== v.tile || Math.hypot(o.x - v.x, o.z - v.z) > CHAT_NEAR) continue;
        if (Math.random() < CHAT_CHANCE) {
          v.talk = o;
          o.talk = v;
          v.wait = o.wait = 2.5 + Math.random() * 3;
        } else v.chatAfter = o.chatAfter = this.time + 6;
        break;
      }
    }
    for (const v of vs) if (v.talk) v.heading = Math.atan2(v.talk.z - v.z, v.talk.x - v.x);
  }

  private spawn(net: Placed[], boat: boolean, folk = false, tries = 8): Mover {
    const terr = boat ? T.Water : T.Rail;
    const open = net.filter((p) => !this.closed(p.key, boat)), tile = open[Math.floor(Math.random() * open.length)];
    const exits = strictEdges(tile, terr);
    const b = exits[Math.floor(Math.random() * exits.length)];
    // Peça com 2+ bordas: nasce sobre o traçado (borda→borda). Nascer no centro deixaria o
    // mover fora da curva e, se `b` fosse uma borda aberta, preso indo e voltando.
    const others = exits.filter((e) => e !== b);
    const a = others.length ? others[Math.floor(Math.random() * others.length)] : -1;
    const th = this.theme;
    const speed = this.town ? (boat ? 0.12 + Math.random() * 0.04 : th.vehicle === 'maglev' ? 0.6 : th.vehicle === 'steam' ? 0.34 : th.vehicle === 'oxcart' ? 0.1 : 0.13) : folk ? 0.045 + Math.random() * 0.015 : boat ? 0.16 + Math.random() * 0.06 : th.vehicle === 'maglev' ? 0.7 : th.vehicle === 'steam' ? 0.42 : th.vehicle === 'oxcart' ? 0.13 : 0.17;
    const { x, z } = hexToWorld(tile.q, tile.r);
    const roofs = th.houses.flatMap((h) => h.roofs);
    const shirt = folk ? new THREE.Color(Math.random() < 0.5 ? th.ui.accent : roofs[Math.floor(Math.random() * roofs.length)]) : undefined;
    const m: Mover = { boat, folk, shirt, tile, a, b, t: Math.random() * 0.5, len: 1, route: [], cum: [], speed, wait: 0, halted: false, coin: 0, flash: false, trail: [], x, z, heading: 0, wake: 0, plan: [], stop: null, aim: 0, side: 0, pace: 1, held: 0, jx: 0, jz: 0 };
    if (this.town) {
      // Sai por uma borda que leva a algum lugar, quando há uma.
      let plan = this.voyage(tile, b);
      for (const e of others) if (!plan && (plan = this.voyage(tile, e))) [m.a, m.b] = [b, e];
      if (plan) m.plan = plan;
      else m.stop = 'ponta';
    }
    this.setRoute(m);
    m.heading = m.aim = Math.atan2(m.route[3] - m.route[1], m.route[2] - m.route[0]);
    // Dentro da fila de uma tropa ninguém nasce.
    if (!boat && tries && this.movers.some((o) => o.drove)) {
      this.ride(m, 0);
      if (this.movers.some((o) => o.drove?.at.some((p) => Math.hypot(p.x - m.x, p.z - m.z) < GAP.cart))) return this.spawn(net, boat, folk, tries - 1);
    }
    this.movers.push(m);
    return m;
  }

  /** A tropa nasce já em fila: a madrinha anda na frente, sem ninguém ver, até o rastro caber a fila inteira. */
  private spawnDrove(net: Placed[], { beasts: [lo, hi], coats }: NonNullable<Theme['drove']>) {
    const m = this.spawn(net, false), full = lo + Math.floor(Math.random() * (hi - lo + 1)), n = droveSize(full, net.length);
    // De longe as figuras crescem, e a fila se alonga: o rastro e o lugar que ela guarda na estrada contam com o maior tamanho.
    const gap = DROVE.gap * (1 + CART_GROW * (easyGait ? 1 + FAR_GROW : 1));
    m.speed = DROVE.speed;
    m.drove = { coats: Array.from({ length: full }, () => new THREE.Color(coats[Math.floor(Math.random() * coats.length)])), most: n, long: n, at: [], shown: Array<number>(n).fill(1), vis: 0, size: 1, leaving: false };
    for (let k = 0; k < 500 && !trailAt(m, (n + 1) * gap); k++) {
      m.wait = Math.min(m.wait, 0.01);
      this.drive(m, 0.1);
      this.ride(m, 0.1);
      this.mark(m);
    }
    m.coin = 0;
    m.flash = false;
    m.drove.at = Array.from({ length: n + 2 }, (_, k) => (k ? trailAt(m, k * gap) : m)).filter((p) => !!p).map(({ x, z, heading }) => ({ x, z, heading }));
  }

  /** Assenta quem anda pela rede no ponto do traçado em que ele está, com o rumo e o lado da via. */
  private ride(m: Mover, dt: number) {
    const pos = this.ridePos, { ahead } = this;
    this.pathPos(m, Math.min(m.t, 1), pos);
    this.pathPos(m, Math.min(m.t + 0.02, 1), ahead);
    if (Math.hypot(ahead.x - pos.x, ahead.z - pos.z) > 1e-5) m.aim = Math.atan2(ahead.z - pos.z, ahead.x - pos.x);
    // Com destino, o casco e a carroça giram devagar para o rumo da via; o trem segue o trilho.
    if (this.town && (m.boat || !this.onRails(m))) {
      // Na meia-volta ele cruza a via em arco, para o lado da mão nova, e não muda de lado no meio do giro.
      const off = angleDiff(m.heading, m.aim), way = Math.abs(off) > 2.4 && !m.boat ? ((Math.abs(m.spin ?? 0) > 0.05 ? m.spin! : m.side) < 0 ? -Math.abs(off) : Math.abs(off)) : off, most = m.boat ? 0.9 : 1.15;
      spinTo(m, THREE.MathUtils.clamp(way * (m.boat ? 1.5 : 2.4), -most, most), dt);
    }
    else m.heading = m.aim;
    m.jx *= Math.exp(-dt * 1.2);
    m.jz *= Math.exp(-dt * 1.2);
    m.x = pos.x - Math.sin(m.aim) * m.side + m.jx;
    m.z = pos.z + Math.cos(m.aim) * m.side + m.jz;
  }
  private readonly ridePos = { x: 0, z: 0 };
  private readonly ahead = { x: 0, z: 0 };

  /** Rastro de quem puxa, para os vagões e a fila da tropa o seguirem. */
  private mark(m: Mover) {
    // 120 marcas guardam uns 0,71 de estrada; o trem inteiro, no maior tamanho de longe (`RAIL_GROW`), pede 0,68.
    const mark = m.trail[0], most = m.drove ? 420 : 120;
    if (mark && Math.hypot(mark.x - m.x, mark.z - m.z) <= 0.006) return;
    m.trail.unshift({ x: m.x, z: m.z });
    if (m.trail.length > most) m.trail.length = most;
  }

  /** Anda sobre trilho: o veículo do tema de trem (sem `m`, a pergunta é do tema) ou o trem da ferrovia que chegou. */
  private onRails(m?: Mover) {
    return !!m?.iron || this.theme.vehicle === 'steam' || this.theme.vehicle === 'maglev';
  }
  /** O trem da ferrovia que chegou no tema (`Theme.railway`). */
  private get ironTrain() {
    const { railway } = this.theme;
    return railway && ironRoads ? TRAINS[railway.train] : undefined;
  }
  /** Tamanho de quem anda pela estrada neste quadro e quanto o comboio dele se estende atrás de quem puxa, no tamanho de perto. */
  private sizeOf(m: Mover) {
    return m.iron ? this.ironSize : this.cartSize;
  }
  private tailOf(m: Mover) {
    return m.iron ? this.ironTail : this.cartTail;
  }

  /** Viagem de quem vai sair de `tile` pela borda `exit`: as saídas depois dela, até o destino; null = por ali não se passa. */
  private voyage(tile: Placed, exit: number, boat = tile.edges[exit] === T.Water): number[] | null {
    const n = this.board!.tiles.get(hkey(tile.q + DIRS[exit][0], tile.r + DIRS[exit][1])), terr = boat ? T.Water : T.Rail;
    if (!n || n.edges[opposite(exit)] !== terr || !this.joins(tile, n, boat)) return null;
    return planVoyage(this.board!, n, opposite(exit), terr, (a, b) => this.joins(a, b, boat), Math.random)?.exits ?? [];
  }

  /** O ponto fica na água (ou no leito) de uma peça assentada? */
  afloat(x: number, z: number) {
    const [q, r] = worldToHex(x, z), p = this.board?.tiles.get(hkey(q, r));
    return !!p && !!this.town && (this.town.grid(p)?.shore(...this.town.local(p, x, z)) ?? 1) < 0.01;
  }

  /** Passa-se de uma peça à outra? O barco não sobe nem desce cachoeira, e ninguém entra na via em obra. */
  private joins(a: Placed, b: Placed, boat: boolean) {
    return !this.closed(b.key, boat) && (!boat || this.levelOf(a.q, a.r) === this.levelOf(b.q, b.r));
  }

  /** Entrou na peça `m.tile` pela borda `m.a`: segue a viagem ou, no destino, marca a parada e o que faz depois dela. */
  private enter(m: Mover) {
    if (m.plan.length) {
      m.b = m.plan.shift()!;
      return;
    }
    const exits = strictEdges(m.tile, m.boat ? T.Water : T.Rail).filter((e) => e !== m.a);
    const next = planVoyage(this.board!, m.tile, m.a, m.boat ? T.Water : T.Rail, (a, b) => this.joins(a, b, m.boat), Math.random);
    if (next) {
      m.stop = 'segue';
      m.b = next.exits[0];
      m.plan = next.exits.slice(1);
    } else {
      // Fim de linha: descarrega e volta por onde veio.
      m.stop = 'volta';
      m.b = exits.length ? exits[Math.floor(Math.random() * exits.length)] : -1;
    }
  }

  /** Meia-volta no lugar: as pontas trocam, o ponto do caminho é o mesmo e a mão passa para o outro lado aos poucos. */
  private turnBack(m: Mover, tip = false) {
    const was = { x: 0, z: 0 }, now = { x: 0, z: 0 };
    this.pathPos(m, Math.min(m.t, 1), was);
    [m.a, m.b] = [m.b, m.a];
    m.t = Math.min(1, Math.max(0, 1 - m.t));
    m.side = -m.side;
    let next = m.b < 0 ? null : this.voyage(m.tile, m.b, m.boat);
    // Na ponta da peça, onde todas as saídas ainda começam juntas, qualquer outra que leve a algum lugar serve.
    if (tip) for (const e of strictEdges(m.tile, m.boat ? T.Water : T.Rail)) if (!next && e !== m.a && (next = this.voyage(m.tile, e, m.boat))) m.b = e;
    m.plan = next ?? [];
    // Sem passagem nenhuma (rede de uma peça só): vai até a outra ponta e tenta de novo de lá.
    if (!next) m.stop = 'ponta';
    this.setRoute(m);
    this.pathPos(m, m.t, now);
    m.jx += was.x - now.x;
    m.jz += was.z - now.z;
  }

  /** Tamanho do veículo do tema neste quadro (`grow`) e quanto o comboio dele se estende atrás de quem puxa, no tamanho de perto. */
  private cartSize = 1;
  private cartTail = 0;
  private ironSize = 1;
  private ironTail = 0;
  /** A peça já é de trilho (`Theme.railway`): quem sabe é o `World`, que a desenhou. */
  onIron: (p: Placed) => boolean = () => false;

  /** Quem ocupa a estrada, corpo a corpo, para a gente dar passagem (`Town.makeWay`): cada figura das filas, quem puxa e o que vem atrás. */
  private convoys(): Convoy[] {
    const out: Convoy[] = [];
    for (const m of this.movers) {
      if (m.boat || m.folk) continue;
      // No meio da meia-volta ele mal avança, mas varre a estrada: ninguém passa pelo vão.
      const moving = m.pace > 0.1 || Math.abs(m.spin ?? 0) > 0.2;
      if (m.drove) for (const { x, z, heading } of m.drove.at) out.push({ x, z, heading, half: 0.03 * m.drove.size, size: m.drove.size, moving });
      else for (let d = 0, size = this.sizeOf(m); d <= this.tailOf(m); d += 0.1) {
        const p = d ? trailAt(m, d * size) : m;
        if (p) out.push({ x: p.x, z: p.z, heading: p.heading, half: 0.034 * size, size, moving });
      }
    }
    return out;
  }

  /** Um passo de barco ou de veículo com destino: para, espera a vez, guarda distância de quem vai à frente e faz a volta devagar. */
  private drive(m: Mover, dt: number) {
    const train = !m.boat && this.onRails(m), size = this.sizeOf(m);
    // Quem vai à frente, no mesmo sentido e perto demais, segura o passo.
    let clear = 1;
    if (m.wait <= 0) {
      const gap = m.boat ? GAP.boat : train ? GAP.train : GAP.cart, nose = 0.04 + (m.drove ? 0.06 * m.drove.size : NOSE * size), cx = Math.cos(m.aim), cz = Math.sin(m.aim);
      for (const o of this.movers) {
        if (o === m || o.boat !== m.boat) continue;
        const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz);
        // O comboio da frente é comprido, e mais ainda de longe: quem vem atrás para antes da traseira, não do meio de quem puxa.
        const room = m.boat || o.drove || !easyGait ? gap : Math.max(gap, (this.tailOf(o) * this.sizeOf(o) + nose) / 0.6);
        if (d > room || dx * cx + dz * cz < d * 0.6 || Math.cos(o.aim - m.aim) < 0.2) continue;
        // Os dois nasceram no mesmo ponto: só um espera.
        if (d < 1e-3 && this.movers.indexOf(o) > this.movers.indexOf(m)) continue;
        clear = Math.min(clear, Math.max(0, (d / room - 0.6) / 0.4));
      }
      // A fila da tropa também segura quem vem atrás dela, pelo tempo que for: carro nenhum a atravessa.
      let filed = 1;
      if (!m.boat) for (const o of this.movers) if (o !== m && o.drove) for (const p of o.drove.at) {
        const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz);
        // De longe as figuras crescem, e o espaço entre elas também.
        const room = Math.max(gap * o.drove.size, easyGait ? (0.05 * o.drove.size + nose) / 0.6 : 0);
        if (d < room && dx * cx + dz * cz > d * 0.6 && Math.cos(p.heading - m.aim) > 0.2) filed = Math.min(filed, Math.max(0, (d / room - 0.6) / 0.4));
      }
      if (clear < 0.3) m.held += dt;
      else m.held = Math.max(0, m.held - dt * 0.5);
      if (m.held > 14) clear = 1;
      if (m.held > 20) m.held = 0;
      clear = Math.min(clear, filed);
    }
    if (m.wait > 0) {
      m.wait -= dt;
      m.pace = 0;
      if (m.wait <= 0 && m.stop) {
        const { stop } = m;
        m.stop = null;
        if (stop !== 'segue') this.turnBack(m, stop === 'ponta');
      }
    } else {
      // Na volta o casco gira antes de ganhar passo; perto da parada, freia.
      const at = m.b < 0 ? 1 : m.stop === 'ponta' ? TIP : 0.5;
      const off = Math.abs(angleDiff(m.heading, m.aim)), brake = m.stop ? Math.min(1, 0.12 + (Math.abs(at - m.t) * m.len) / 0.16) : 1;
      m.pace += (Math.min(clear, brake, off > 0.6 ? (m.boat ? 0.25 : 0.1) : 1) - m.pace) * (1 - Math.exp(-dt * 2.2));
      const step = (m.speed * m.pace * dt) / m.len;
      if (m.stop && m.t <= at && m.t + step >= at - 1e-4) {
        m.t = at;
        m.wait = ((m.stop === 'segue' ? 4 : 5) + Math.random() * 7) * (m.drove ? 1.6 : 1);
        this.markTrade(m);
      } else {
        m.t += step;
        let guard = 0;
        while (m.t >= 1 && guard++ < 4) this.advance(m);
      }
    }
    let lane = train ? 0 : m.boat ? LANE.boat : m.drove ? LANE.drove : LANE.cart * (easyGait ? Math.min(1.6, size) : 1);
    // Perto da barca puxada a cavalo, o barco passa pelo lado da água: a corda está do outro.
    const by = m.boat ? this.tow?.near(m.x, m.z, 0.7) : null;
    if (by) {
      const away = -Math.sin(m.aim) * by.bx + Math.cos(m.aim) * by.bz > 0 ? -1 : 1, d = away * LANE.tow - m.side, { town } = this;
      // Se ali já é margem ou ilhota, passa rente, na mão de sempre.
      const wet = town?.grid(m.tile)?.shore(...town.local(m.tile, m.x - Math.sin(m.aim) * d, m.z + Math.cos(m.aim) * d)) ?? -1;
      lane = away * (wet < -0.045 ? LANE.tow : LANE.boat);
    }
    // Perto de uma tropa, o carro encosta na beira da estrada: ela vem de carga larga pela outra mão.
    const drove = !m.boat && !m.drove && !train && this.movers.some((o) => o.drove?.at.some((p) => Math.abs(p.x - m.x) < 0.6 && Math.abs(p.z - m.z) < 0.6));
    if (drove) lane = LANE.drove;
    // Quem está parado, devagar ou à espera de dar a volta também abre passagem para elas.
    const turning = !m.boat && !train && m.wait <= 0 && Math.abs(angleDiff(m.heading, m.aim)) > 0.6;
    m.side += (lane - m.side) * (1 - Math.exp(-dt * Math.max(m.pace, turning ? 0.7 : by || drove ? 0.4 : 0) * 1.4));
  }

  /** Fim da festa dos moinhos (tempo do mundo); antes disso as pás marcadas ficam paradas na posição de alegria. */
  private festEnd = 0;

  /**
   * Festa dos moinhos (segredo da Tulipomania): as pás de moinho a menos de `radius` de (x, z) freiam e param na posição de alegria
   * (a "vreugdestand": a pá que sobe para um pouco antes do alto, à direita de quem olha de frente, porque o moinho holandês gira no
   * sentido anti-horário) e ficam assim `hold` segundos; depois voltam a girar. Devolve quantos moinhos entraram na festa.
   */
  celebrate(x: number, z: number, radius = 6, hold = 24) {
    let n = 0;
    for (const s of this.spinners) {
      if (s.pool !== 'sails' || (s.sx - x) ** 2 + (s.sz - z) ** 2 > radius * radius) continue;
      const stop = s.angle + (s.omega * s.omega) / (2 * JOY_BRAKE);
      s.joy = Math.ceil((stop - JOY_ANGLE) / (Math.PI / 2)) * (Math.PI / 2) + JOY_ANGLE;
      n++;
    }
    this.festEnd = this.time + hold;
    return n;
  }

  /**
   * O i-ésimo moinho de vento (pás): onde fica, para onde a frente aponta (x, z do eixo das pás), o ângulo das pás em graus dentro de
   * um quarto de volta (posição de alegria = 90 - 11,5), a velocidade e se está na festa. Para capturas e para o `__mill`.
   */
  millPos(i: number) {
    const s = this.spinners.filter((x) => x.pool === 'sails')[i];
    if (!s) return null;
    const e = s.base.elements, l = Math.hypot(e[8], e[10]) || 1;
    const q = Math.PI / 2, a = ((s.angle % q) + q) % q;
    return { x: s.sx, z: s.sz, fx: e[8] / l, fz: e[10] / l, deg: (a * 180) / Math.PI, omega: s.omega, festa: s.joy !== undefined };
  }

  /** A câmera deste quadro, posta pelo `World` antes do `update` (hoje só os balões a usam). `dt` é o do relógio. */
  view: { camera: THREE.PerspectiveCamera; target: THREE.Vector3; dt: number; snap: boolean } | null = null;

  update(dt: number, distance = 10) {
    this.time += dt;
    gaitDt = dt;
    gaitExp7 = 1 - Math.exp(-dt * 7);
    gaitTime = this.time;
    this.near = distance;
    for (const p of this.pools.values()) if (p.figure) selectDetail(p.mesh.geometry, distance);
    // Pás e rodas.
    const counts: Record<string, number> = {};
    const festa = this.time < this.festEnd;
    for (const s of this.spinners) {
      if (s.owner !== undefined && this.held?.(s.owner, s.sx, s.sz)) {
        s.omega = 0;
        continue;
      }
      const p = this.pools.get(s.pool)!;
      const i = (counts[s.pool] = (counts[s.pool] ?? -1) + 1);
      if (s.joy !== undefined && festa) {
        // Freia por igual até parar exatamente na posição de alegria (a distância já cabe na frenagem, `celebrate`).
        const rem = Math.max(0, s.joy - s.angle);
        s.omega = Math.min(s.speed, Math.sqrt(2 * JOY_BRAKE * rem));
        s.angle += Math.min(rem, s.omega * dt);
      } else {
        if (s.joy !== undefined) s.joy = undefined;
        // Depois da festa as pás voltam a girar aos poucos. Com a brisa, a velocidade segue a rajada no moinho (de 0,55 a 1,45
        // da sorteada), com a mesma retomada suave: a mancha que passa no campo acelera as pás sem tranco.
        const goal = this.gust && s.pool === 'sails' ? s.speed * (0.55 + 0.9 * this.gust(s.sx, s.sz)) : s.speed;
        const step = JOY_BRAKE * 0.6 * dt;
        s.omega = s.omega < goal ? Math.min(goal, s.omega + step) : Math.max(goal, s.omega - step);
        s.angle += s.omega * dt;
      }
      q4.setFromAxisAngle(s.axis, s.angle);
      m4.makeRotationFromQuaternion(q4);
      m4b.copy(s.base).multiply(m4);
      if (s.riseGen !== this.groundGen) {
        s.rise = this.groundRise(s.sx, s.sz);
        s.riseGen = this.groundGen;
      }
      m4b.elements[13] += s.rise!;
      p.set(i, m4b);
    }
    for (const [k, c] of Object.entries(counts)) this.pools.get(k)!.commit(c + 1);

    // Animais: andam um pouco, param, pastam. Os da fauna do tema só aparecem na hora deles.
    if (this.animals.length || this.town?.herds.length) {
      const used = this.animalCount;
      for (const k of used.keys()) used.set(k, 0);
      const beastGrow = this.grow(BEAST_GROW);
      const exp3 = 1 - Math.exp(-dt * 3), exp4 = 1 - Math.exp(-dt * 4), visStep = Math.min(1, dt * 1.2);
      const folkNear = this.folkNear;
      for (const a of this.animals) {
        const small = a.key === 'yard:hen';
        // Galinhas só aparecem de perto (`updateIdlers` esconde o lote quando `!folkNear`).
        if (small && !folkNear) continue;
        const ap = this.pools.get(a.key);
        if (!ap) continue;
        const i = used.get(a.key) ?? 0;
        a.vis += ((outIn(a.when, this.phase) ? 1 : 0) - a.vis) * visStep;
        const dairy = !!ap.mesh.geometry.userData.herd;
        const pen = dairy || (ap.figure && a.key === 'animal');
        const oldX = a.x, oldZ = a.z;
        // A galinha corre da frente de quem passa.
        const crowd = this.town && small && folkNear ? this.town.passing(a.x, a.z, 0.06) : null;
        if (a.fright && (a.fright.t -= dt) <= 0) a.fright = undefined;
        const scare = crowd ?? a.fright;
        if (scare) {
          a.pause = 0;
          // Do susto da peça ele se afasta pouco, para não furar a cerca. De quem passa a galinha sai para o lado, mais depressa que a gente anda: fugindo em linha reta ela seria alcançada.
          a.speed = crowd ? 0.075 : 0.05 * Math.min(1, a.reach);
          let away = Math.atan2(a.z - scare.z, a.x - scare.x);
          if (crowd) away = crowd.heading + (angleDiff(crowd.heading, away) < 0 ? -1.2 : 1.2);
          // Sai correndo em curva: de costas para o susto parte logo, de frente vira primeiro.
          a.speed *= 0.2 + 0.8 * steer(a, away, a.speed, dt, small ? 3 : 1.8);
          a.next = undefined;
        } else if (a.pause > 0) {
          a.pause -= dt;
          a.speed = Math.max(0, a.speed - dt * 0.1);
          spinTo(a, 0, dt);
        } else if (pen) {
          // Cercado, com um palmo de chão: troca de lugar em poucos passos, vira devagar para onde vai e volta a pastar.
          const n = (a.next ??= this.graspNext(a)), dx = n.x - a.x, dz = n.z - a.z, d = Math.hypot(dx, dz);
          const faces = steer(a, n.aim, 0, dt);
          a.speed += ((d > 0.0015 && dx * Math.cos(a.heading) + dz * Math.sin(a.heading) > 0 ? 0.025 * a.reach * faces ** 4 : 0) - a.speed) * exp4;
          n.t -= dt;
          if (n.t <= 0 || (faces > 0.995 && a.speed < 0.0008 && n.t < 6)) (a.next = undefined), (a.pause = 3 + Math.random() * 6);
        } else {
          a.speed = Math.min(0.025 * a.reach, a.speed + dt * 0.05);
          const dx = a.hx - a.x, dz = a.hz - a.z;
          // Começa a volta antes da beira, porque a curva é larga, e a leva até o miolo, para não ficar rodando na linha de retorno.
          const turnAt = 0.05 * a.reach, dist2 = dx * dx + dz * dz, nimble = small ? 2 : 1;
          a.returning = dist2 > (a.returning ? turnAt * 0.4 : turnAt) ** 2;
          if (a.returning) a.speed *= 1 - 0.6 * dt * (1 - steer(a, Math.atan2(dz, dx), a.speed, dt, nimble));
          else spinTo(a, 0.35 * Math.sin(this.time * 0.37 + a.phase * 5) * nimble, dt);
          if (Math.random() < dt * 0.35) a.pause = 1 + Math.random() * 3.5;
        }
        if (a.arc !== undefined && a.facing !== undefined) {
          const off = angleDiff(a.facing, a.heading);
          if (Math.abs(off) > a.arc) (a.heading = a.facing + Math.sign(off) * a.arc), (a.spin = 0);
        }
        a.x += Math.cos(a.heading) * a.speed * dt;
        a.z += Math.sin(a.heading) * a.speed * dt;
        if (pen) {
          const dx = a.x - a.hx, dz = a.z - a.hz, d = Math.hypot(dx, dz);
          if (d > HERD_RADIUS) {
            a.x = a.hx + dx * HERD_RADIUS / d;
            a.z = a.hz + dz * HERD_RADIUS / d;
          }
        }
        const walking = dairy && dt > 0 ? (a.x - oldX) ** 2 + (a.z - oldZ) ** 2 > (0.005 * dt) ** 2 : a.speed > 0.005;
        const bob = walking && !ap.figure ? Math.abs(Math.sin(this.time * 9 + a.phase)) * 0.004 : 0;
        const graze = a.pause > 0 ? Math.sin(this.time * 1.3 + a.phase) * 0.12 - 0.08 : 0;
        // Fora da hora o bicho já saiu de cena: não ocupa instância.
        if (a.vis < 0.02) continue;
        if (ap.figure) {
          // Cabeça no pasto quando para; o corpo acompanha a encosta e as pernas saem do caminho andado (`AnimPool.pose`).
          const goal = a.pause > 0 ? 1.12 + 0.07 * Math.sin(this.time * 2.6 + a.phase) : 0.05 * Math.sin(this.time * 3 + a.phase);
          a.graze = (a.graze ?? 0) + (goal - (a.graze ?? 0)) * exp3;
          this.seat(a, a.s * a.vis * beastGrow);
          ap.set(i, m4, a.color, a.graze);
          used.set(a.key, i + 1);
          continue;
        }
        q4.setFromAxisAngle(UP, -a.heading);
        m4.compose(v3.set(a.x, a.y + bob + this.footing(a), a.z), q4, s3.setScalar(a.s * a.vis));
        if (graze && !dairy) m4.multiply(m4b.makeRotationZ(graze));
        ap.set(i, m4, a.color);
        if (dairy) {
          const prev = a.graze ?? 0;
          const goal = a.pause > 0 ? 1.12 + 0.07 * Math.sin(this.time * 4 + a.phase) : 0;
          a.graze = prev + (goal - prev) * exp4;
          ap.mesh.geometry.getAttribute('iGraze').setXYZW(i, m4.elements[0], m4.elements[2], a.graze, prev);
        }
        used.set(a.key, i + 1);
      }
      this.drawHerds(used);
      for (const [k, n] of used) this.pools.get(k)?.commit(n);
      const herd = this.pools.get('animal');
      if (herd?.mesh.geometry.userData.herd && herd.mesh.count) {
        const pose = herd.mesh.geometry.getAttribute('iGraze') as THREE.InstancedBufferAttribute;
        const n = widen(pose, 0, herd.mesh.count * 4);
        pose.needsUpdate = true;
        lifeSent += n * 4;
        selectHerdDetail(herd.mesh.geometry, distance);
      }
    }

    this.updateMovers(dt);
    if (this.town) {
      this.town.asleep = this.night > 0.6;
      this.town.dark = this.night > 0.25;
      this.town.lamps = this.watch;
      this.town.stretch = 1 + (this.grow(BEAST_GROW) - 1) * 0.6;
      if (easyGait) this.town.convoy = this.folkNear ? this.convoys() : [];
      this.town.update(dt, this.focus.x, this.focus.z, this.focus.dist, this.folkNear);
    }
    this.updateTow(dt);
    this.updateParade(dt);
    this.updateFish(dt);
    this.updateVillagers(dt);
    this.updateFolk(dt);
    this.updateIdlers();
    this.updateScout(dt);
    this.updateBirds(dt);
    this.updateBalloons(dt);
    this.updateMigration(dt);
    this.updatePassages(dt);
    this.updateRopes(dt);
  }

  /** Distância da câmera neste quadro (já dividida pelo alcance da qualidade). */
  private near = 10;
  /**
   * As figuras crescem um pouco quando a câmera se afasta, para gente, bicho e barco não virarem pontos na vista de jogo; de perto
   * voltam à proporção das casas. `most` = quanto a mais com a câmera longe.
   */
  private grow(most: number) {
    return figures ? 1 + most * (livelyBoard ? smooth01(3.5, 12, this.near) + (easyGait ? FAR_GROW * smooth01(12, 26, this.near) : 0) : smooth01(5, 14, this.near)) : 1;
  }

  /** Tamanho do vapor e da poeira: maiores com a câmera longe, para continuarem à vista. */
  private airy() {
    return easyGait ? 1 + 1.3 * smooth01(5, 16, this.near) : 1;
  }

  /** Os bichos em marcha, no lote do kit deles, depois dos do pasto. */
  private drawHerds(used: Map<string, number>) {
    const herds = this.town?.herds;
    if (!herds?.length) return;
    const grow = this.grow(BEAST_GROW), tall = this.home * this.grow(FOLK_GROW);
    const put = (key: string, color: THREE.Color, graze = 0) => {
      const p = this.pool(key), i = used.get(key) ?? 0;
      if (!p || p.mesh.geometry.userData.herd) return;
      p.set(i, m4, color, graze);
      used.set(key, i + 1);
    };
    for (const o of herds) {
      for (const [k, b] of o.beasts.entries()) {
        const afoot = b.role === 'fecho';
        this.seat(b, o.vis * (afoot ? tall : grow));
        this.tread(b, afoot ? 'foot' : 'hoof', grow, false);
        const graze = b.graze * (1.12 + 0.07 * Math.sin(this.time * 2.6 + b.beat)) + (1 - b.graze) * 0.05 * Math.sin(this.time * 3 + b.beat);
        if (b.role) put(`fete:${b.role}`, this.feteCoats[k % this.feteCoats.length], afoot ? 0 : graze);
        else put(this.herdKit, this.herdColors[b.tint], graze);
      }
      if (!o.fete) continue;
      q4.setFromAxisAngle(UP, -o.heading);
      m4.compose(v3.set(o.x, o.y, o.z), q4, s3.setScalar(tall * o.vis));
      put('fete:pastor', this.house);
    }
  }

  /**
   * Altura do chão sob quem anda. O chão em volta fica guardado como um plano: girar no lugar, pastar ou dar um passo não o mede de novo,
   * e a altura segue a encosta sem degrau. Vale até a pessoa ou o bicho andar `FOOT_REACH` ou alguma peça mudar (`invalidateGround`).
   */
  private footing(a: { x: number; z: number; foot?: Foot }): number {
    const f = (a.foot ??= { x: 0, z: 0, gen: -1, rise: 0, gx: 0, gz: 0 });
    const dx = a.x - f.x, dz = a.z - f.z;
    if (f.gen === this.groundGen && dx * dx + dz * dz <= FOOT_REACH * FOOT_REACH) return f.rise + f.gx * dx + f.gz * dz;
    const e = this.groundRise(a.x + FOOT_SPAN, a.z), w = this.groundRise(a.x - FOOT_SPAN, a.z);
    const s = this.groundRise(a.x, a.z + FOOT_SPAN), n = this.groundRise(a.x, a.z - FOOT_SPAN);
    f.x = a.x;
    f.z = a.z;
    f.gen = this.groundGen;
    f.gx = (e - w) / (2 * FOOT_SPAN);
    f.gz = (s - n) / (2 * FOOT_SPAN);
    return (f.rise = (e + w + s + n) / 4);
  }

  /** Assenta o bicho em `m4`: em pé no ponto dele, com o corpo inclinado como a encosta. */
  private seat(a: { x: number; y: number; z: number; heading: number; foot?: Foot }, scale: number) {
    const rise = this.footing(a), { gx, gz } = a.foot!, c = Math.cos(a.heading), s = Math.sin(a.heading);
    q4.setFromAxisAngle(UP, -a.heading);
    m4.compose(v3.set(a.x, a.y + rise, a.z), q4, s3.setScalar(scale));
    // Cisalha em vez de girar: as patas ficam a prumo e o casco, no chão.
    const e = m4.elements;
    e[1] = THREE.MathUtils.clamp(c * gx + s * gz, -0.6, 0.6) * scale;
    e[9] = THREE.MathUtils.clamp(c * gz - s * gx, -0.6, 0.6) * scale;
  }

  private updateFish(dt: number) {
    const bp = this.pools.get('moored');
    if (bp && this.bobbers.length) {
      this.bobbers.forEach((b, i) => {
        const t = this.time + b.phase;
        m4.copy(b.base).multiply(m4b.makeRotationX(Math.sin(t * 1.3) * 0.07));
        m4.multiply(m4b.makeTranslation(0, Math.sin(t * 1.7) * 0.004, 0));
        if (b.owner !== undefined && this.closed(b.owner, true)) m4.scale(s3.setScalar(0));
        bp.set(i, m4, b.color);
      });
      bp.commit(this.bobbers.length);
    }
    const p = this.pools.get('fish');
    if (!p) return;
    p.mesh.visible = this.fineNear;
    this.fish.forEach((f, i) => {
      f.a += f.w * dt;
      const x = f.cx + Math.cos(f.a) * f.r, z = f.cz + Math.sin(f.a) * f.r;
      // Direção da tangente no sentido do giro.
      const s = Math.sign(f.w);
      const heading = Math.atan2(Math.cos(f.a) * s, -Math.sin(f.a) * s);
      let y = f.y, pitch = 0;
      if (f.jump < 0) {
        f.next -= dt;
        if (f.next <= 0) {
          f.jump = 0;
          this.onSplash(x, f.y, z);
        }
      } else {
        f.jump += dt / JUMP_T;
        if (f.jump >= 1) {
          f.jump = -1;
          f.next = 18 + Math.random() * 18;
          this.onSplash(x, f.y, z);
        } else {
          y += Math.sin(Math.PI * f.jump) * 0.06;
          pitch = (0.5 - f.jump) * 1.8;
        }
      }
      // De longe o peixe não aparece, mas o respingo do salto sim: a conta segue e só a matriz fica para depois.
      if (!this.fineNear) return;
      q4.setFromAxisAngle(UP, -heading);
      m4.compose(v3.set(x, y, z), q4, s3.setScalar(f.owner !== undefined && this.closed(f.owner, true) ? 0 : 1));
      if (pitch) m4.multiply(m4b.makeRotationZ(pitch));
      p.set(i, m4, f.color);
    });
    if (this.fineNear) p.commit(this.fish.length);
  }

  private updateScout(dt: number) {
    const p = this.pools.get('scout');
    const r = this.scoutRide;
    if (!p) return;
    if (!r) {
      p.commit(0);
      return;
    }
    // Ida a 0,12 unidade/s, 2,5 s olhando o sítio, volta, e some no Centro.
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    const go = len / 0.12, look = 2.5;
    r.t += dt;
    const back = r.t > go + look;
    const k = r.t < go ? r.t / go : back ? 1 - (r.t - go - look) / go : 1;
    if (k < 0) {
      this.scoutRide = null;
      p.commit(0);
      return;
    }
    const e = k * k * (3 - 2 * k);
    const heading = Math.atan2(r.z1 - r.z0, r.x1 - r.x0) + (back ? Math.PI : 0);
    const moving = r.t < go || back;
    const bob = moving ? Math.abs(Math.sin(this.time * 8)) * 0.005 : 0;
    // Sai e volta crescendo/encolhendo, para não brotar do nada dentro do Centro.
    const s = Math.min(1, k * 6);
    q4.setFromAxisAngle(UP, -heading);
    m4.compose(v3.set(r.x0 + (r.x1 - r.x0) * e, 0.004 + bob, r.z0 + (r.z1 - r.z0) * e), q4, s3.setScalar(1.3 * s));
    p.set(0, m4, this.beast);
    p.commit(1);
  }

  /** Dimensiona os lotes ocultos antes de preparar o material. Se crescerem no
   * primeiro zoom, o three perde o programa da malha que foi substituída. */
  nearMeshes() {
    const sizes = new Map<string, number>();
    const add = (key: string) => sizes.set(key, (sizes.get(key) ?? 0) + 1);
    // De longe a vida não enche os lotes de peixe e de galinha: o tamanho deles sai daqui.
    sizes.set('fish', this.fish.length);
    for (const a of this.animals) if (a.key === 'yard:hen') add(a.key);
    for (const w of this.workers) add(w.key);
    for (const w of this.idlers) add(w.key);
    for (const v of this.villagers) add(v.kit);
    for (const v of this.movers) if (v.folk) add('folk:sack');
    if (this.town) for (const key of TOWN_KITS) if (this.pool(key)) sizes.set(key, (sizes.get(key) ?? 0) + CAST_MAX / 2);
    if (this.villagers.length) {
      for (const key of ['folk:walk', 'folk:basket']) if (this.pool(key)) sizes.set(key, sizes.get(key) ?? 0);
    }
    const result: THREE.InstancedMesh[] = [];
    for (const [key, p] of this.pools) {
      if (!sizes.has(key) && key !== 'yard:hen') continue;
      p.ensure((sizes.get(key) ?? 0) - 1);
      p.mesh.visible = false;
      result.push(p.mesh);
    }
    return result;
  }

  /** Leva 2: 1 no seco, 0 debaixo da chuva (quem trabalha parado se abriga enquanto ela passa por ele). */
  private sheltered(at: THREE.Matrix4) {
    return townDay ? 1 - THREE.MathUtils.smoothstep(this.wet(at.elements[12], at.elements[14]), 0.3, 0.9) : 1;
  }

  private updateFolk(dt: number) {
    this.home = THREE.MathUtils.clamp(this.home + (this.night > 0.6 ? -dt : dt), 0, 1);
    // Na leva 2 o elenco volta para casa andando: à noite ainda há quem chegue de lanterna.
    const show = this.folkNear && (this.home > 0 || !!this.town?.day);
    if (this.hands.length) for (const h of this.hands) this.pool(h.key);
    const pools = { 'folk:axe': this.pools.get('folk:axe'), 'folk:hoe': this.pools.get('folk:hoe'), 'folk:sack': this.pools.get('folk:sack') };
    for (const p of Object.values(pools)) if (p) p.mesh.visible = show;
    for (const k of ['folk:walk', 'folk:basket', 'folk:moca', ...(this.town?.day ? ['folk:watch', 'folk:barrow', ...GOODS] : [])]) {
      const p = this.pools.get(k);
      if (p) p.mesh.visible = show;
    }
    this.updateWatch();
    if (!show) return;
    const n = { 'folk:axe': 0, 'folk:hoe': 0, 'folk:sack': 0 };
    const s = this.home * this.grow(FOLK_GROW);
    const t = this.time;
    for (const w of this.workers) {
      const p = pools[w.key];
      if (!p) continue;
      if (w.anim === 'chop') {
        // Quatro golpes a 1,4 Hz, depois 1 s de pausa.
        const cyc = (t + w.phase) % (4 / 1.4 + 1);
        const a = cyc < 4 / 1.4 ? Math.pow(Math.sin(Math.PI * ((cyc * 1.4) % 1)), 2) * 0.7 : 0;
        m4.copy(w.base).multiply(m4b.makeRotationZ(-a));
      } else if (w.anim === 'tend') {
        const y = 1 - 0.15 * Math.max(0, Math.sin((t + w.phase) * 1.6));
        m4.copy(w.base).multiply(m4b.makeScale(1, y, 1));
      } else {
        // Vai e volta 0,12 a 0,05 unidade/s, com uma parada em cada ponta.
        const per = (0.12 / 0.05) * 2 + 2;
        const c = (t + w.phase) % per;
        const half = per / 2;
        const k = c < half ? c : c - half;
        const d = Math.min(1, Math.max(0, (k - 0.5) / (half - 1))) * 0.12;
        const back = c >= half;
        m4.copy(w.base).multiply(m4b.makeTranslation(back ? 0.12 - d : d, 0, 0));
        if (back) m4.multiply(m4b.makeRotationY(Math.PI));
      }
      const k = s * this.sheltered(w.base);
      if (k !== 1) m4.multiply(m4b.makeScale(k, k, k));
      if (w.anim === 'carry') {
        m4.elements[13] += this.groundRise(m4.elements[12], m4.elements[14]);
      } else {
        if (w.riseGen !== this.groundGen) {
          w.rise = this.groundRise(w.base.elements[12], w.base.elements[14]);
          w.riseGen = this.groundGen;
        }
        m4.elements[13] += w.rise!;
      }
      p.set(n[w.key]++, m4, w.color);
    }
    for (const h of this.hands) {
      const p = pools[h.key];
      if (!p) continue;
      const g = this.grow(FOLK_GROW);
      p.set(n[h.key]++, g === 1 ? h.m : m4.copy(h.m).multiply(m4b.makeScale(g, g, g)), h.color);
    }
    const sack = pools['folk:sack'];
    if (sack) {
      const roadY = ROAD_Y[this.theme.road];
      for (const m of this.movers) {
        if (!m.folk) continue;
        // Anda pela beira direita da estrada.
        const side = 0.045;
        const ox = -Math.sin(m.heading) * side, oz = Math.cos(m.heading) * side;
        q4.setFromAxisAngle(UP, -m.heading);
        m4.compose(v3.set(m.x + ox, roadY + this.roadLift(m.x + ox, m.z + oz), m.z + oz), q4, s3.setScalar(s));
        sack.set(n['folk:sack']++, m4, m.shirt);
      }
    }
    // Moradores da vila: andam pela beira direita da rua, no chão da peça; os que conversam ficam de frente um para o
    // outro e gesticulam (o corpo sobe e desce um pouco, fora de fase entre os dois).
    const vk = { 'folk:sack': sack, 'folk:walk': this.villagers.length ? this.pool('folk:walk') : null, 'folk:basket': this.villagers.length ? this.pool('folk:basket') : null };
    const vn = { 'folk:sack': 0, 'folk:walk': 0, 'folk:basket': 0 };
    for (const v of this.villagers) {
      const p = vk[v.kit] ?? sack;
      if (!p) continue;
      const side = v.talk ? 0 : 0.02;
      const ox = -Math.sin(v.heading) * side, oz = Math.cos(v.heading) * side;
      q4.setFromAxisAngle(UP, -v.heading);
      const nod = v.talk ? 1 - 0.05 * Math.max(0, Math.sin(t * 3.1 + v.speed * 90)) : 1;
      m4.compose(v3.set(v.x + ox, 0.005 + this.roadLift(v.x + ox, v.z + oz), v.z + oz), q4, s3.set(s, s * nod, s));
      if (p === sack) sack.set(n['folk:sack']++, m4, v.shirt);
      else p.set(vn[v.kit]++, m4, v.shirt);
    }
    if (this.town) this.drawCast(n, this.town.day ? this.grow(FOLK_GROW) : s);
    else for (const k of ['folk:walk', 'folk:basket'] as const) vk[k]?.commit(vn[k]);
    for (const [k, c] of Object.entries(n)) pools[k as keyof typeof n]?.commit(c);
  }

  /** O elenco, cada um na vaga dele do lote do kit, depois dos que trabalham nas construções (`n`: quantos deles há em cada lote). */
  private drawCast(n: Record<string, number>, s: number) {
    const t = this.time, goods: Record<string, number> = {}, bright = clearLife ? smooth01(5, 12, this.near) : 0;
    /** Um volume de carga em (x, y, z) milésimos no sistema de `base`. */
    const put = (good: string, base: THREE.Matrix4, x: number, y: number, z: number, ry = 0, k = 1) => {
      const key = `good:${good}`, i = (goods[key] = (goods[key] ?? -1) + 1), u = FIGURE.folk / 1000;
      m4b.makeRotationY(ry).setPosition(x * u, y * u, z * u);
      this.pool(key)?.set(i, m4b.premultiply(base).multiply(CARGO.makeScale(k, k, k)));
    };
    for (const kit of TOWN_KITS) {
      // Sem a leva 2 a lanterna é só dos vigias (`updateWatch`).
      if (kit === 'folk:watch' && !this.town!.day) continue;
      const slots = this.town!.slots[kit];
      const p = slots.length ? this.pool(kit) : this.pools.get(kit);
      if (!p) continue;
      const base = n[kit] ?? 0;
      slots.forEach((w, k) => {
        if (!w) {
          p.set(base + k, m4.makeScale(0, 0, 0));
          return;
        }
        const x = w.x - Math.sin(w.heading) * w.side, z = w.z + Math.cos(w.heading) * w.side, k1 = s * w.vis, beat = t + w.beat;
        const work = w.phase === 'la' && w.wait > 0 && !w.talk;
        // Quem espera no destino olha em volta, sem pressa; quem capina ou corta lenha está ocupado, e quem olha uma peça pousar olha só para ela.
        const look = this.town!.easy && work && !w.gaze && kit !== 'folk:hoe' && kit !== 'folk:axe' ? 0.4 * Math.max(-1, Math.min(1, Math.sin(beat * 0.41) * 2.5)) + 0.25 * Math.sin(beat * 0.17) : 0;
        w.look = w.phase === 'casa' ? 0 : w.look + (look - w.look) * (1 - Math.exp(-gaitDt * 2.5));
        q4.setFromAxisAngle(UP, -w.heading - w.look);
        // Quem conversa gesticula; quem capina curva o corpo; quem corta lenha dá o golpe e descansa.
        const hop = this.town!.cheering(w) ? 0.012 * Math.abs(Math.sin(beat * 5)) : 0;
        const nod = w.talk ? 1 - 0.05 * Math.max(0, Math.sin(beat * 3.1)) : work && kit === 'folk:hoe' ? 1 - 0.15 * Math.max(0, Math.sin(beat * 1.6)) : 1;
        // Cada um tem o seu corpo: mais alto ou mais baixo, mais magro ou mais cheio.
        const tall = 1 + 0.05 * Math.sin(w.beat * 7), wide = 1 + 0.04 * Math.sin(w.beat * 13);
        m4.compose(v3.set(x, w.y + hop, z), q4, s3.set(k1 * wide, k1 * nod * tall, k1 * wide));
        if (w.phase !== 'casa' && w.vis > 0.5) this.tread(w, 'foot', s, false);
        if (work && kit === 'folk:axe') {
          const cyc = beat % 3.9;
          if (cyc < 2.86) m4.multiply(m4b.makeRotationZ(-0.7 * Math.sin(Math.PI * ((cyc * 1.4) % 1)) ** 2));
        }
        p.set(base + k, m4, bright ? shirtTint.copy(this.shirts[w.shirt]).lerp(this.vivid[w.shirt], bright) : this.shirts[w.shirt], 0, w.beat * 7);
        if (w.cargo && kit === 'folk:barrow') for (let i = 0; i < w.cargo.n; i++) {
          const [px, py, pz, ry] = pile(w.cargo.good, i);
          put(w.cargo.good, m4, TRAY[0] + px * 0.5, TRAY[1] + py, TRAY[2] + pz * 0.62, ry, 0.62);
        } else if (w.cargo?.good === 'lenha' && kit !== 'folk:watch') put('lenha', m4, ...SHOULDER, 0.06);
      });
      if (kit in n) n[kit] = base + slots.length;
      else p.commit(slots.length);
    }
    // Os montes à porta da oficina e na feira; de longe crescem menos que a gente, para não cobrir a calçada.
    const k = this.grow(FOLK_GROW * 0.45) * 1.7;
    for (const o of this.town!.stocks) {
      m4.compose(v3.set(o.x, o.y, o.z), q4.setFromAxisAngle(UP, (o.p.key % 7) * 0.9), s3.setScalar(k));
      for (let i = 0; i < Math.ceil(o.shown); i++) put(o.good, m4, ...pile(o.good, i), Math.min(1, o.shown - i));
    }
    for (const key of GOODS) this.pools.get(key)?.commit((goods[key] ?? -1) + 1);
  }

  /** Quem faz a ronda da noite. */
  private watchmen(): { x: number; z: number; y?: number; heading: number; side: number; wait: number; beat: number; shirt: THREE.Color }[] {
    if (this.town) return this.town.cast.flatMap((w) => (w.watch && w.vis > 0.5 ? [{ x: w.x, z: w.z, y: w.y, heading: w.heading, side: w.side, wait: w.wait, beat: w.beat, shirt: this.shirts[w.shirt] }] : []));
    return this.villagers.flatMap((v) => (v.watch ? [{ x: v.x, z: v.z, heading: v.heading, side: 0.02, wait: v.wait, beat: v.speed * 50, shirt: v.shirt }] : []));
  }

  /** Vigias da noite (`Villager.watch`): quando a gente se recolhe (`home` cai), o vigia troca de figura (a de lanterna cresce
   * enquanto a de dia encolhe, no mesmo lugar) e segue a ronda pelas ruas, com o halo da lanterna no chão. Só de perto. */
  private updateWatch() {
    if (this.town?.day) return this.drawHalos();
    const k = (1 - this.home) * this.grow(FOLK_GROW);
    const on = this.watch && this.folkNear && k > 0 && !!this.lib.geo('folk:watch') && (this.town?.cast ?? this.villagers).some((v) => v.watch);
    const had = this.pools.get('folk:watch');
    if (had) had.mesh.visible = on;
    if (this.halo) this.halo.visible = on;
    this.watching = 0;
    if (!on) return;
    const p = this.pool('folk:watch');
    if (!p) return;
    if (!this.halo) this.root.add((this.halo = makeHalo(VILLAGER_MAX)));
    const halo = this.halo;
    halo.visible = true;
    const t = this.time;
    let n = 0;
    for (const v of this.watchmen()) {
      if (n >= VILLAGER_MAX) break;
      const x = v.x - Math.sin(v.heading) * v.side, z = v.z + Math.cos(v.heading) * v.side, y = v.y ?? 0.005 + this.roadLift(x, z);
      q4.setFromAxisAngle(UP, -v.heading);
      m4.compose(v3.set(x, y, z), q4, s3.setScalar(k));
      p.set(n, m4, v.shirt);
      // O halo fica um pouco à frente, onde a lanterna está, e respira de leve com a chama.
      const r = HALO_R * k * (1 + 0.04 * Math.sin(t * 5.3 + v.beat * 1.4));
      m4.compose(v3.set(x + Math.cos(v.heading) * 0.014, y + 0.007, z + Math.sin(v.heading) * 0.014), q4.identity(), s3.set(r, 1, r));
      halo.setMatrixAt(n, m4);
      n++;
    }
    p.commit(n);
    halo.count = n;
    halo.instanceMatrix.needsUpdate = true;
    this.watching = n;
  }

  /** Leva 2: a poça de luz ao pé de cada lanterna do elenco (o vigia e quem volta tarde). */
  private drawHalos() {
    const list = this.folkNear && this.watch ? this.town!.slots['folk:watch'] : [];
    this.watching = 0;
    if ((list.length || this.lamps.length) && !this.halo) this.root.add((this.halo = makeHalo(CAST_MAX * 2)));
    if (!this.halo) return;
    const grow = this.grow(FOLK_GROW);
    for (const w of list) if (w && w.vis > 0.05) {
      // Um terço maior que a do vigia da leva 1: ao entardecer o chão ainda está claro e a poça pequena some.
      const r = HALO_R * 1.35 * grow * w.vis * (1 + 0.04 * Math.sin(this.time * 5.3 + w.beat * 1.4)), c = Math.cos(w.heading), s = Math.sin(w.heading);
      m4.compose(v3.set(w.x - s * w.side + c * 0.014, w.y + 0.007, w.z + c * w.side + s * 0.014), q4.identity(), s3.set(r, 1, r));
      this.halo.setMatrixAt(this.watching++, m4);
    }
    // A fila de lanternas dos segredos também clareia o chão por onde passa.
    for (const [x, y, z, k] of this.lamps) {
      const r = HALO_R * LAMP_WIDE * k * (1 + 0.04 * Math.sin(this.time * 5.3 + x * 40));
      // Deitada na encosta: plana, metade dela entrava no chão e a luz acabava numa reta.
      const at = (dx: number, dz: number) => this.town!.footY(x + dx, z + dz) ?? y;
      v3.set(at(-r / 2, 0) - at(r / 2, 0), r, at(0, -r / 2) - at(0, r / 2)).normalize();
      q4.setFromUnitVectors(UP, v3);
      this.halo.setMatrixAt(this.watching++, m4.compose(v3.set(x, y + 0.01, z), q4, s3.set(r, 1, r)));
    }
    this.halo.visible = this.watching > 0;
    this.halo.count = this.watching;
    this.halo.instanceMatrix.needsUpdate = true;
  }
  /** Liga os vigias (a luz padrão; `?luz=diorama`, `?luz=base` e `?luzes=base` os tiram). */
  watch = true;
  private halo: THREE.InstancedMesh | null = null;
  private watching = 0;
  /** Onde estão as lanternas da fila dos segredos neste quadro: x, y, z e tamanho. */
  private lamps: [number, number, number, number][] = [];

  /** Pastores, lavadeiras, vendedores, pescadores e cães: como os aldeões, só de perto e de dia (`home`, que o `updateFolk` acabou de atualizar). */
  private updateIdlers() {
    const show = this.folkNear && this.home > 0;
    for (const k of IDLER_KEYS) {
      const p = this.pools.get(k);
      if (p) p.mesh.visible = show;
    }
    // As galinhas são bichos (`animals`), mas pequenas como a gente: só de perto.
    const hens = this.pools.get('yard:hen');
    if (hens) hens.mesh.visible = this.folkNear;
    if (!show || !(this.idlers.length || this.town)) return;
    const n = this.idlerCount;
    for (const k of IDLER_KEYS) n[k] = 0;
    const s = this.home * this.grow(FOLK_GROW), t = this.time;
    for (const w of this.idlers) {
      const p = this.pools.get(w.key);
      if (!p) continue;
      if (w.dog) {
        const d = w.dog, key = this.town?.keyAt(d.home.x, d.home.z);
        this.yard.open = (x, z) => (this.town && this.town.keyAt(x, z) === key ? this.town.openAt(x, z) : false);
        if (gaitDt > 0) live(d, gaitDt, this.yard);
        this.seat(d, s);
        this.putDog(p, n[w.key]++, d, w.color);
        continue;
      }
      if (w.anim === 'watch') {
        // Olha para um lado e para o outro, devagar, e balança de leve o peso do corpo.
        m4.copy(w.base).multiply(m4b.makeRotationY(Math.sin((t + w.phase) * 0.31) * 0.7 + Math.sin((t + w.phase) * 0.13) * 0.4));
        m4.multiply(m4b.makeRotationZ(Math.sin((t + w.phase) * 0.9) * 0.03));
      } else if (w.anim === 'cast') {
        // A vara balança devagar com a linha na água e, de vez em quando, dá um puxão seco para cima (o peixe beliscou).
        const cyc = (t + w.phase) % 11;
        const tug = cyc < 0.5 ? Math.sin(Math.PI * (cyc / 0.5)) * 0.2 : 0;
        m4.copy(w.base).multiply(m4b.makeRotationZ(Math.sin((t + w.phase) * 0.7) * 0.025 + tug));
      } else if (w.anim === 'plant') {
        // Finca uma muda a cada 1,6 s: o corpo desce (gira para a frente em torno do pé) e volta; a cada quatro, uma pausa de pé.
        const cyc = (t + w.phase) % 8;
        const a = cyc < 6.4 ? Math.max(0, Math.sin(Math.PI * 2 * (cyc / 1.6))) : 0;
        m4.copy(w.base).multiply(m4b.makeRotationZ(-a * 0.16 + (cyc >= 6.4 ? 0.12 * Math.sin(Math.PI * ((cyc - 6.4) / 1.6)) : 0)));
      } else {
        // Seis esfregadas a 2,2 Hz (o corpo vai e volta sobre a pedra), depois 1,5 s torcendo o pano parada.
        const cyc = (t + w.phase) % (6 / 2.2 + 1.5);
        const a = cyc < 6 / 2.2 ? Math.sin(Math.PI * 2 * cyc * 2.2) : 0;
        m4.copy(w.base).multiply(m4b.makeRotationZ(-0.09 - a * 0.08));
      }
      const k = w.key.startsWith('folk:') ? s * this.sheltered(w.base) : s;
      if (k !== 1) m4.multiply(m4b.makeScale(k, k, k));
      if (w.riseGen !== this.groundGen) {
        w.rise = this.groundRise(w.base.elements[12], w.base.elements[14]);
        w.riseGen = this.groundGen;
      }
      m4.elements[13] += w.rise!;
      // A garça pesca de vez em quando; o cão antigo (`?figuras=base`) fareja o chão.
      const peck = w.key === 'wade:heron' ? 1.1 * Math.max(0, Math.sin((t + w.phase) * 0.5) - 0.8) * 5 : w.key === 'yard:dog' ? 0.5 * Math.max(0, Math.sin((t + w.phase) * 0.7)) : 0;
      p.set(n[w.key]++, m4, w.color, peck);
    }
    // O pastor à frente do rebanho em marcha e o cão atrás.
    for (const o of this.town?.herds ?? []) {
      const man = this.pool('folk:staff'), dog = this.pool('yard:dog');
      q4.setFromAxisAngle(UP, -o.heading);
      m4.compose(v3.set(o.x, o.y, o.z), q4, s3.setScalar(s * o.vis));
      if (!o.fete) man?.set(n['folk:staff']++, m4, this.house);
      const d = o.dog;
      q4.setFromAxisAngle(UP, -d.heading);
      m4.compose(v3.set(d.x, d.y + this.footing(d), d.z), q4, s3.setScalar(s * o.vis));
      if (!dog) continue;
      let m = this.drovers.get(d);
      if (!m) this.drovers.set(d, (m = { sit: 0, dip: 0, yaw: 0, wag: 0, still: 0 }));
      if (gaitDt > 0) {
        m.still = d.speed < 0.003 ? m.still + gaitDt : 0;
        // Sentado, ele vigia o rebanho; em marcha, leva a cabeça baixa de quem toca o gado.
        const watch = m.still > 2.5, at = Math.atan2(o.z - d.z, o.x - d.x);
        settle(m, gaitDt, watch ? 1 : 0, watch ? 0 : 0.12, watch ? turn(d.heading, at) : 0, watch ? 0.15 : 0.3);
      }
      this.putDog(dog, n['yard:dog']++, m, DOG);
    }
    for (const k of IDLER_KEYS) this.pools.get(k)?.commit(n[k]);
  }
  /** O chão e a vizinhança do cão que se move agora: quem anda pela vila e, no passeio, quem joga. */
  private yard: Yard = {
    open: () => false,
    near: (x, z) => {
      const eye = STREET_CUT.value;
      if (eye.z > 0 && Math.hypot(eye.x - x, eye.y - z) < 0.4) return { x: eye.x, z: eye.y };
      return this.town?.passing(x, z, 0.16) ?? null;
    },
  };
  /** Um cão em `m4`, com o corpo no jeito `d`: os dois `w` livres da matriz (`packBody`) levam o que não cabe na pose. */
  private putDog(p: AnimPool, i: number, d: Manner, c: THREE.Color) {
    if (p.afoot) (m4.elements[3] = packBody(d.sit, d.wag)), (m4.elements[7] = packHead(d.yaw, d.dip));
    p.set(i, m4, c);
  }
  private idlerCount: Record<IdlerKey, number> = { 'folk:staff': 0, 'folk:wash': 0, 'folk:plain': 0, 'folk:rod': 0, 'yard:dog': 0, 'folk:plant': 0, 'wade:heron': 0 };

  /** Posição do i-ésimo pastor ou lavadeira (`Idler`) do kit, ou null (capturas). */
  idlerPos(key: string, i: number): { x: number; z: number } | null {
    const w = this.idlers.filter((x) => x.key === key)[i];
    return w ? { x: w.dog?.x ?? w.base.elements[12], z: w.dog?.z ?? w.base.elements[14] } : null;
  }

  /** Monta o traçado de borda a borda na peça atual. A via de trem refaz a curva do
   * tileBuilder (mesmas bordas locais e semente) e gira com a peça. */
  private setRoute(m: Mover) {
    const { x: cx, z: cz } = hexToWorld(m.tile.q, m.tile.r);
    const end = (e: number): [number, number] => {
      if (e < 0) return [0, 0];
      const [mx, mz] = edgeMid(e);
      const pull = m.boat ? this.fallPull(m.tile, e) : 0;
      return pull ? [mx * (1 - pull / INR), mz * (1 - pull / INR)] : [mx, mz];
    };
    let pts: [number, number][];
    // Onde passa a barca puxada a cavalo, todos seguem o eixo que ela segue: pela curva simples o barco cortaria o caminho dela.
    const shared = m.boat && this.towChains().some((c) => c.reaches.some((r) => r.p.key === m.tile.key));
    const river = m.boat ? (shared ? this.riverMiddle : this.riverLine)(m.tile, m.a, m.b) : undefined;
    if (river && river.length >= 2) {
      const trim = (line: [number, number][], pull: number) => {
        if (pull <= 0) return;
        let i = 0;
        while (i + 1 < line.length) {
          const [ax, az] = line[i], [bx, bz] = line[i + 1];
          const dist = Math.hypot(bx - ax, bz - az);
          if (dist > pull) {
            line[i] = [ax + (bx - ax) * (pull / dist), az + (bz - az) * (pull / dist)];
            break;
          }
          if (i + 2 === line.length) break;
          pull -= dist;
          i++;
        }
        line.splice(0, i);
      };
      pts = river;
      if (m.a >= 0) trim(pts, this.fallPull(m.tile, m.a));
      if (m.b >= 0) {
        pts.reverse();
        trim(pts, this.fallPull(m.tile, m.b));
        pts.reverse();
      }
    } else if (m.a < 0 || m.b < 0) pts = [end(m.a), end(m.b)];
    else if (!m.boat) {
      const rot = m.tile.rot;
      const c = Math.cos((rot * Math.PI) / 3), s = Math.sin((rot * Math.PI) / 3);
      // Rotação em y de -rot·60°: no plano XZ (atan2(z, x)) o ângulo cresce rot·60°.
      pts = railCurve(m.tile.def.edges, m.tile.def.seed, (m.a - rot + 6) % 6, (m.b - rot + 6) % 6, m.tile.def.special === 'station').map(([x, z]) => [x * c - z * s, x * s + z * c]);
    } else if (strictEdges(m.tile, T.Water).length === 2) {
      const [A, B] = [end(m.a), end(m.b)];
      pts = [];
      for (let k = 0; k <= 16; k++) {
        const t = k / 16, u = 1 - t;
        pts.push([u * u * A[0] + t * t * B[0], u * u * A[1] + t * t * B[1]]);
      }
    } else pts = [end(m.a), [0, 0], end(m.b)];
    // Encaixe fluido: a água e o trilho foram desenhados deslocados por uma função do mundo, então o caminho leva o mesmo deslocamento.
    if (this.warp) pts = warpPath(pts, cx, cz, this.warp);
    m.route.length = 0;
    m.cum.length = 0;
    let acc = 0;
    pts.forEach(([x, z], k) => {
      if (k) acc += Math.hypot(x - pts[k - 1][0], z - pts[k - 1][1]);
      m.route.push(cx + x, cz + z);
      m.cum.push(acc);
    });
    m.len = Math.max(acc, 0.05);
  }

  private pathPos(m: Mover, t: number, out: { x: number; z: number }) {
    const d = t * m.cum[m.cum.length - 1];
    let k = 1;
    while (k < m.cum.length - 1 && m.cum[k] < d) k++;
    const seg = m.cum[k] - m.cum[k - 1];
    const f = seg > 0 ? (d - m.cum[k - 1]) / seg : 0;
    out.x = m.route[2 * k - 2] + (m.route[2 * k] - m.route[2 * k - 2]) * f;
    out.z = m.route[2 * k - 1] + (m.route[2 * k + 1] - m.route[2 * k - 1]) * f;
  }

  /** Segura o primeiro veículo no meio da peça, com a moeda no ar (captura). */
  holdTrade() {
    const m = this.movers.find((v) => !v.boat && !v.folk);
    if (!m) return false;
    if (m.a >= 0 && m.b >= 0) m.t = 0.5;
    m.wait = 8;
    m.coin = 8;
    m.halted = true;
    m.flash = true;
    return true;
  }

  /** Posição do i-ésimo veículo, ou do que está com a moeda se `coin` (capturas da rota). */
  tradePos(coin: boolean): { x: number; z: number } | null {
    const list = this.movers.filter((m) => !m.boat && !m.folk);
    const hot = list.find((m) => m.coin > 0);
    if (coin && !hot) return null;
    const m = hot ?? list[0];
    return m ? { x: m.x, z: m.z } : null;
  }

  /** Posição de um barco andando, ou null (capturas das esteiras). Com `i`, o i-ésimo barco, parado ou não, e a casa dele. */
  boatPos(i = -1): { x: number; z: number; q?: number; r?: number; t?: number } | null {
    const m = i < 0 ? this.movers.find((m) => m.boat && m.wait <= 0) : this.movers.filter((m) => m.boat)[i];
    return m ? { x: m.x, z: m.z, q: m.tile.q, r: m.tile.r, t: m.t } : null;
  }

  /** Centro do i-ésimo cardume, ou o i-ésimo barco ancorado no cais (`pier`), ou null (capturas). */
  fishingPos(i: number, pier: boolean): { x: number; z: number } | null {
    if (pier) {
      const b = this.bobbers[i];
      return b ? { x: b.base.elements[12], z: b.base.elements[14] } : null;
    }
    // Um por peça: o cardume do rio tem três peixes, o lago do jardim tem de três a cinco.
    const f = this.fish.filter((f, k, all) => all.findIndex((o) => o.owner === f.owner) === k)[i];
    return f ? { x: f.cx, z: f.cz } : null;
  }

  /** Os pastos cercados, do mais cheio para o mais vazio (`__pasto`). */
  pastures() {
    const pen = this.animals.filter((a) => a.key === 'animal'), at = new Map<number | undefined, { x: number; z: number; n: number }>();
    for (const a of pen) {
      const o = at.get(a.owner) ?? { x: 0, z: 0, n: 0 };
      at.set(a.owner, { x: o.x + a.hx, z: o.z + a.hz, n: o.n + 1 });
    }
    return [...at.values()].map((o) => ({ x: o.x / o.n, z: o.z / o.n, n: o.n })).sort((a, b) => b.n - a.n);
  }

  /** Posição do i-ésimo bicho da fauna do tema (`Theme.fauna`) à vista, com o kit dele (capturas). */
  faunaPos(i: number): { x: number; z: number; key: string } | null {
    const list = this.animals.filter((a) => a.key.startsWith('fauna:') && a.vis > 0.5);
    const a = list[i];
    return a ? { x: a.x, z: a.z, key: a.key } : null;
  }

  /** Posição do i-ésimo aldeão de construção, ou null (capturas). */
  workerPos(i: number): { x: number; z: number } | null {
    const w = this.workers[i];
    return w ? { x: w.base.elements[12], z: w.base.elements[14] } : null;
  }

  /** Posição do i-ésimo morador da vila, ou null (capturas: `window.__morador`). */
  villagerPos(i: number): { x: number; z: number } | null {
    // -1 = o primeiro que conversa agora (capturas das cenas da vila).
    const list: { x: number; z: number; talk: unknown }[] = this.town?.cast ?? this.villagers;
    const v = i < 0 ? list.find((o) => o.talk) : list[i];
    return v ? { x: v.x, z: v.z } : null;
  }

  /** Uma peça pousou: quem está perto olha (ou festeja, com `joy`), os bichos fogem um pouco e pela estrada nova chega gente. */
  notice(p: Placed, x: number, z: number, joy: boolean) {
    if (!this.town?.day) return;
    this.town.notice(x, z, joy);
    this.town.landed(p);
    for (const a of this.animals) if (Math.hypot(a.x - x, a.z - z) < SCARE_NEAR) a.fright = { x, z, t: 1.1 + Math.random() * 1.1 };
  }

  /** A figura à vista mais perto de um ponto da tela (`far` dá a distância em pixels de um ponto do mundo): quem é e onde está agora. */
  nearest(far: (x: number, y: number, z: number) => number, reach: number): { name: string; at: () => THREE.Vector3 | null } | null {
    const { town } = this;
    if (!town?.day) return null;
    let best: { name: string; at: () => THREE.Vector3 | null } | null = null, top = reach;
    const seek = (x: number, y: number, z: number, name: () => string, at: () => THREE.Vector3 | null) => {
      const d = far(x, y, z);
      if (d < top) (top = d), (best = { name: name(), at });
    };
    const spot = new THREE.Vector3();
    if (this.folkNear) for (const w of town.cast) if (w.vis > 0.5 && w.phase !== 'casa') seek(w.x, w.y + 0.03, w.z, () => town.nameOf(w), () => (town.cast.includes(w) ? spot.set(w.x, w.y, w.z) : null));
    for (const o of town.herds) for (const b of [o, ...o.beasts]) seek(b.x, b.y + this.groundRise(b.x, b.z) + 0.02, b.z, () => (o.fete ? town.fete!.name : 'o pastor e o rebanho'), () => (town.herds.includes(o) ? spot.set(o.x, o.y, o.z) : null));
    const { vehicle } = this.theme, cart = vehicle === 'steam' || vehicle === 'maglev' ? 'o trem' : vehicle === 'sled' ? 'o trenó' : vehicle === 'caravan' ? 'a caravana' : vehicle === 'oxcart' ? 'o carro de boi' : 'a carroça';
    for (const t of this.tow?.list ?? []) for (const [x, z] of [[t.x, t.z], [t.hx, t.hz]]) seek(x, t.y + 0.04, z, () => 'a barca puxada a cavalo', () => (this.tow!.list.includes(t) ? spot.set(t.x, t.y, t.z) : null));
    const { parade } = this;
    if (parade?.now && this.folkNear) for (const { back } of FILE) {
      const a = parade.at(parade.now, parade.now.s - back);
      if (a.vis > 0.5) seek(a.x, a.y + 0.05, a.z, () => 'o cortejo da barca sagrada', () => (parade.now ? spot.copy(this.paradePos()!) : null));
    }
    for (const m of this.movers) if (!m.folk) for (const { x, z } of m.drove?.at ?? [m]) seek(x, this.levelOf(m.tile.q, m.tile.r) * LEVEL_STEP + 0.04, z, () => (m.boat ? 'o barco' : m.drove ? DROVES[this.theme.drove!.kind].name : m.iron ? 'o trem' : cart), () => (this.movers.includes(m) ? spot.set(m.x, 0, m.z) : null));
    return best;
  }

  /**
   * A cena da paisagem (barca a cavalo, cortejo, fila da estrada, rebanho em festa) mais perto do alvo da câmera, ou null: `at` dá o ponto dela
   * agora, e null quando ela sai do mapa (o que `World.follow` pede).
   */
  scene(): { at: () => THREE.Vector3 | null } | null {
    if (!this.folkNear) return null;
    const all: (() => THREE.Vector3 | null)[] = [], spot = new THREE.Vector3();
    if (this.parade?.now) all.push(() => this.paradePos());
    for (const t of this.tow?.list ?? []) if (t.vis > 0.5) all.push(() => (this.tow?.list.includes(t) ? spot.set(t.x, t.y, t.z) : null));
    for (const o of this.town?.herds ?? []) if (o.fete && o.vis > 0.5) all.push(() => (this.town?.herds.includes(o) ? spot.set(o.x, o.y, o.z) : null));
    for (const m of this.movers) if (m.drove && m.drove.vis > 0.5) all.push(() => (this.movers.includes(m) ? spot.set(m.x, this.levelOf(m.tile.q, m.tile.r) * LEVEL_STEP, m.z) : null));
    let best: (typeof all)[number] | null = null, top = Infinity;
    for (const at of all) {
      const p = at(), d = p ? Math.hypot(p.x - this.focus.x, p.z - this.focus.z) : Infinity;
      if (d < top) (top = d), (best = at);
    }
    return best && { at: best };
  }

  /** Onde vai a barca do cortejo (ou a frente da fila, enquanto ela não sai do templo), ou null (capturas: `window.__cortejo`). */
  paradePos(): THREE.Vector3 | null {
    const { parade } = this, o = parade?.now;
    if (!o) return null;
    const a = parade.at(o, o.s - (o.s > BARQUE_BACK ? BARQUE_BACK : 0));
    return new THREE.Vector3(a.x, a.y, a.z);
  }

  /** Posição da i-ésima barca puxada a cavalo, com o cavalo e a peça da ponta de partida, ou null (capturas: `window.__barca`). */
  towPos(i: number) {
    const t = this.tow?.list[i];
    return t ? { x: t.x, z: t.z, hx: t.hx, hz: t.hz, phase: t.phase, tiles: t.reaches.length } : null;
  }

  /** Onde estão os veículos que não são tropa (`tests/town-drove.ts`). */
  cartList() {
    return this.movers.filter((m) => !m.boat && !m.folk && !m.drove).map(({ x, z, heading }) => ({ x, z, heading }));
  }

  /** O meio da i-ésima tropa e onde está cada um da fila, ou null (capturas: `window.__tropa`; `tests/town-drove.ts`). */
  drovePos(i: number) {
    const m = this.movers.filter((o) => o.drove)[i], at = m?.drove?.at;
    if (!at?.length) return null;
    const { x, z } = at[at.length >> 1];
    return { x, z, wait: m.wait, side: m.side, key: m.tile.key, at };
  }

  /** Onde anda o i-ésimo trem da ferrovia que chegou, no meio do comboio, e quantos há (capturas: `window.__trem`). */
  trainPos(i: number) {
    const all = this.movers.filter((m) => m.iron), m = all[i];
    if (!m) return null;
    const p = trailAt(m, (this.ironTail * this.ironSize) / 2) ?? m;
    return { x: p.x, z: p.z, heading: m.heading, vis: m.vis ?? 1, n: all.length };
  }

  /** Onde anda a i-ésima carroça, trenó ou trem do tema, ou null (capturas: `window.__carro`). */
  cartPos(i: number) {
    const m = this.movers.filter((o) => !o.boat && !o.folk && !o.drove)[i];
    return m ? { x: m.x, z: m.z, wait: m.wait } : null;
  }

  /** Posição do i-ésimo rebanho em marcha (o pastor), ou null (capturas: `window.__rebanho`). */
  herdPos(i: number): { x: number; z: number; heading: number; resting: boolean; fete: boolean; formed: boolean } | null {
    const o = this.town?.herds[i];
    return o ? { x: o.x, z: o.z, heading: o.heading, resting: o.wait > 0, fete: o.fete, formed: o.vis === 1 && o.beasts.every((b) => b.s !== null) } : null;
  }

  /** Posição do primeiro pássaro do i-ésimo bando, com a altura do voo, ou null (capturas: `window.__bando`). */
  flockPos(i: number): { x: number; y: number; z: number } | null {
    const f = this.flocks[i];
    return f ? { x: f.cx + Math.cos(f.ang) * f.r, y: f.h, z: f.cz + Math.sin(f.ang) * f.r } : null;
  }

  /** Onde anda o i-ésimo balão (`Theme.balloons`), para o gancho `__balao`. */
  balloonPos(i: number) {
    const b = this.balloons[i];
    return b ? { x: b.x, y: b.h, z: b.z } : null;
  }

  /** Esteiras para o shader da água: os barcos andando mais perto de (x, z). */
  wakes(x: number, z: number) {
    const near = this.wakeList;
    near.length = 0;
    for (const m of this.movers) if (m.boat && m.wake > 0.01) near.push(m);
    for (const t of this.tow?.list ?? []) if (t.wake * t.vis > 0.01) near.push(t);
    const d2 = (m: Wake) => (m.x - x) ** 2 + (m.z - z) ** 2;
    if (near.length > WAKE_MAX) near.sort((a, b) => d2(a) - d2(b));
    const n = Math.min(WAKE_MAX, near.length);
    for (let i = 0; i < n; i++) {
      const m = near[i];
      (WAKES.array[i] as THREE.Vector4).set(m.x, m.z, Math.cos(m.heading) * m.wake, Math.sin(m.heading) * m.wake);
    }
    WAKE_N.value = n;
    WAKE_K.value = easyGait ? this.grow(BOAT_GROW) * (1 + 0.5 * smooth01(5, 14, this.near)) : 1;
  }

  /** Começa a moeda desta visita. Uma vez por peça: o meio da passagem ou o beco. */
  private markTrade(m: Mover) {
    if (m.boat || m.folk || m.halted || m.coin > 0 || !isMarket(m.tile)) return;
    m.halted = true;
    m.coin = MARKET_STOP;
    m.flash = true;
  }

  private advance(m: Mover) {
    const board = this.board!;
    const terr = m.boat ? T.Water : T.Rail;
    const left = m.tile;
    if (this.town) {
      const n = m.b < 0 ? undefined : board.tiles.get(hkey(m.tile.q + DIRS[m.b][0], m.tile.r + DIRS[m.b][1]));
      if (n && n.edges[opposite(m.b)] === terr && this.joins(m.tile, n, m.boat)) {
        const over = m.t - 1, len = m.len;
        m.a = opposite(m.b);
        m.tile = n;
        m.halted = false;
        this.enter(m);
        this.setRoute(m);
        m.t = (over * len) / m.len;
      } else {
        m.t = 1;
        this.turnBack(m, true);
      }
      return;
    }
    if (m.b < 0) {
      // Chegou ao centro de um beco (lago, estação): volta por onde veio.
      m.b = m.a;
      m.a = -1;
      m.wait = m.boat ? 0.5 : m.folk ? 3 : 1.8;
      this.markTrade(m);
    } else {
      const [dq, dr] = DIRS[m.b];
      const n = board.tiles.get(hkey(m.tile.q + dq, m.tile.r + dr));
      // Relevo: o barco não sobe nem desce a cachoeira: vizinha em outro nível é fim de linha (a rota já acaba antes do lábio, `fallPull`).
      if (n && n.edges[opposite(m.b)] === terr && !(m.boat && this.levelOf(n.q, n.r) !== this.levelOf(m.tile.q, m.tile.r))) {
        const entry = opposite(m.b);
        const exits = strictEdges(n, terr).filter((e) => e !== entry);
        m.tile = n;
        m.a = entry;
        m.b = exits.length ? exits[Math.floor(Math.random() * exits.length)] : -1;
      } else {
        // Borda aberta (fim do mapa): meia-volta.
        const a = m.a;
        m.a = m.b;
        m.b = a;
        m.wait = m.boat ? 0.4 : m.folk ? 2.5 : 1.2;
        this.markTrade(m);
      }
    }
    if (m.tile !== left) m.halted = false;
    m.t = 0;
    this.setRoute(m);
  }

  /**
   * Veleiros ao largo (A12): um a `SAIL.n` barcos do rio, com o velame, cruzam o mar longe da costa, a favor do vento (±30°), e
   * somem ao sair do quadro; outro entra depois de uma espera. Vida de ambiente: sorteio de efeito passageiro (invariante 3), anda
   * pelo `dt` do mundo (invariante 13). A ilha que cresce até a corda de um deles o tira do mar. Desenha depois dos barcos do rio,
   * a partir de `bi`, e devolve o próximo índice.
   */
  private drawSailers(dt: number, boats: AnimPool | null, rigs: AnimPool | null, bi: number): number {
    const sea = this.sea;
    if (!sea.on || !boats) {
      this.sailers.length = 0;
      return bi;
    }
    this.sailWait -= dt;
    if (this.sailers.length < SAIL.n && this.sailWait <= 0) {
      this.sailWait = SAIL.wait[0] + Math.random() * (SAIL.wait[1] - SAIL.wait[0]);
      const a = Math.atan2(sea.wz, sea.wx) + (Math.random() - 0.5) * 1.05;
      const dx = Math.cos(a), dz = Math.sin(a);
      const off = (Math.random() < 0.5 ? -1 : 1) * (sea.r + SAIL.near + Math.random() * (SAIL.far - SAIL.near));
      const outer = sea.r + SAIL.reach, half = Math.sqrt(Math.max(1, outer * outer - off * off));
      // O primeiro entra já no meio da corda: quem abre o jogo vê um veleiro sem esperar minutos.
      const first = !this.sailers.length && this.time < 5;
      this.sailers.push({ x0: -dz * off - dx * half, z0: dx * off - dz * half, dx, dz, len: half * 2, d: first ? half * (0.6 + Math.random() * 0.5) : 0, off: Math.abs(off), speed: SAIL.speed * (0.85 + Math.random() * 0.3), ph: Math.random() * 6.28 });
    }
    const heading = (s: Sailer) => Math.atan2(s.dz, s.dx);
    this.sailers = this.sailers.filter((s) => s.d < s.len && s.off > sea.r + 1);
    for (const s of this.sailers) {
      s.d += s.speed * dt;
      const vis = Math.min(1, s.d / SAIL.fade, (s.len - s.d) / SAIL.fade);
      const t = this.time + s.ph;
      q4.setFromAxisAngle(UP, -heading(s));
      m4.compose(v3.set(s.x0 + s.dx * s.d, sea.y - 0.002 + Math.sin(t * 1.4) * 0.004, s.z0 + s.dz * s.d), q4, s3.setScalar(SAIL.scale * (figures ? 0.75 : 1) * Math.max(0.001, vis)));
      // Adernado a sotavento (o vento empurra o pano) e balançando devagar no mar aberto.
      m4.multiply(m4b.makeRotationX(0.07 + Math.sin(t * 0.9) * 0.04));
      rigs?.set(bi, m4, this.ensign);
      boats.set(bi++, m4, this.ensign);
    }
    return bi;
  }

  /** Veleiros ao largo agora (posição e quanto da corda já andaram), para capturas e para o `__veleiros`. */
  sailPos() {
    return this.sailers.map((s) => ({ x: s.x0 + s.dx * s.d, z: s.z0 + s.dz * s.d, d: s.d, len: s.len, off: s.off }));
  }

  private updateMovers(dt: number) {
    const boats = this.pool('boat');
    const rigs = this.pool('boat:rig');
    const head = this.pool('vehicle:head');
    const car = this.pool('vehicle:car');
    if (!this.movers.length) {
      const n = this.drawSailers(dt, boats, rigs, 0);
      boats?.commit(n);
      rigs?.commit(n);
      head?.commit(0);
      car?.commit(0);
      for (const k of IRON_PARTS) this.pools.get(k)?.commit(0);
      this.pools.get('cargo')?.commit(0);
      this.pools.get('coin')?.commit(0);
      for (const k of DROVE_PARTS) this.pools.get(`drove:${k}`)?.commit(0);
      return;
    }
    const th = this.theme;
    const train = figures ? TRAIN[th.vehicle] : undefined;
    const ds = train ? this.grow(CART_GROW) : 1, cs = train ? this.grow(this.onRails() ? RAIL_GROW : th.drove && townTrade ? CART_GROW : WHEEL_GROW) : 1, bs = this.grow(BOAT_GROW);
    this.cartSize = cs;
    this.cartTail = train ? train[train.length - 1] + STERN * (this.onRails() ? 1.6 : 1) : 0;
    // O trem da ferrovia que chegou anda no mesmo laço, com os lotes, as medidas e a altura do trilho.
    const ironTrain = this.ironTrain, [ironHead, ironCar, ironLoad] = IRON_PARTS.map((k) => (ironTrain && this.movers.some((m) => m.iron) ? this.pool(k) : this.pools.get(k)));
    const iron: [number, number, number] = [0, 0, 0];
    this.ironSize = this.grow(RAIL_GROW);
    this.ironTail = ironTrain ? ironTrain.cars[ironTrain.cars.length - 1] + STERN * 1.6 : 0;
    const cars = train ? train.length : th.vehicle === 'cart' || th.vehicle === 'sled' ? 1 : 2;
    const spacing = th.vehicle === 'steam' ? 0.078 : th.vehicle === 'maglev' ? 0.074 : th.vehicle === 'cart' ? 0.058 : th.vehicle === 'oxcart' ? 0.125 : th.vehicle === 'sled' ? 0.064 : 0.068;
    // Altura da carga sobre a origem do vagão: caçamba, teto do vagão, teto do maglev. A caravana e o trenó já levam a carga no kit.
    const lift = th.vehicle === 'cart' ? 0.034 : th.vehicle === 'steam' ? 0.053 : th.vehicle === 'maglev' ? 0.036 : 0;
    // No trem esculpido o último carro é o vagão de carga, no lote dela.
    const last = train && th.vehicle === 'steam' ? train.length : 0;
    const cargo = train ? (last ? this.pool('cargo') : null) : lift ? this.pool('cargo') : null;
    const coin = this.pool('coin', false);
    const themeY = ROAD_Y[th.road];
    let bi = 0, hi = 0, ci = 0, gi = 0, ni = 0;
    const droves: Record<DrovePart, number> = { lead: 0, packA: 0, packB: 0, rear: 0 };
    for (const m of this.movers) {
      if (this.town) this.drive(m, dt);
      else if (m.wait > 0) m.wait -= dt;
      else {
        const step = (m.speed * dt) / m.len;
        // Mercado de passagem: para no meio da peça, uma vez por visita.
        const halt = !m.boat && !m.folk && !m.halted && m.a >= 0 && m.b >= 0 && m.t < 0.5 && m.t + step >= 0.5 && isMarket(m.tile);
        if (halt) {
          m.t = 0.5;
          m.wait = MARKET_STOP;
          this.markTrade(m);
        } else {
          m.t += step;
          let guard = 0;
          while (m.t >= 1 && guard++ < 4) this.advance(m);
        }
      }
      this.ride(m, dt);
      if (m.vis !== undefined) m.vis = Math.max(0, Math.min(1, m.vis + (m.leaving ? -dt : dt) / 1.5));
      const rig = m.iron ? ironTrain : undefined, roadY = rig ? ROAD_Y.rail : themeY;
      if (m.flash) {
        m.flash = false;
        this.onTrade(m.x, m.z);
      }
      if (m.folk) continue;
      if (m.boat) {
        m.wake += ((m.wait > 0 ? 0 : this.town ? m.pace : 1) - m.wake) * Math.min(1, dt * 1.5);
        const bob = Math.sin(this.time * 2 + m.speed * 40) * 0.003;
        q4.setFromAxisAngle(UP, -m.heading);
        m4.compose(v3.set(m.x, WATER_Y - 0.001 + bob + this.levelOf(m.tile.q, m.tile.r) * LEVEL_STEP, m.z), q4, s3.setScalar(bs));
        m4.multiply(m4b.makeRotationX(Math.sin(this.time * 1.6 + m.speed * 30) * 0.05));
        if (rigs) {
          // Sob a ponte levadiça o mastro desce (o tabuleiro é mais baixo que o velame): escala em y a partir do pé do mastro.
          let near = 1;
          const by = this.levelOf(m.tile.q, m.tile.r) * LEVEL_STEP;
          for (const b of this.bridges) if (Math.abs(b.y - by) < LEVEL_STEP * 0.5) near = Math.min(near, Math.hypot(b.x - m.x, b.z - m.z));
          const k = 1 - 0.7 * (1 - smooth(0.07, 0.17, near));
          const { x: fx, y: fy } = TJALK_MAST_FOOT;
          rigs.set(bi, m4b.copy(m4).multiply(rigLow.makeTranslation(fx, fy, 0)).multiply(rigScale.makeScale(1, k, 1)).multiply(rigLow.makeTranslation(-fx, -fy, 0)), this.ensign);
        }
        boats?.set(bi++, m4, this.ensign);
        continue;
      }
      // Rastro para os vagões seguirem a locomotiva.
      this.mark(m);
      if (m.drove) {
        this.drawDrove(m, m.drove, dt, roadY, ds, droves);
        this.drawCoin(m, coin, roadY, ni) && ni++;
        m.coin -= dt;
        continue;
      }
      const size = this.sizeOf(m), seen = size * smooth01(0, 1, m.vis ?? 1);
      const bounce = train || rig ? 0 : th.vehicle === 'caravan' || th.vehicle === 'oxcart' || th.vehicle === 'sled' ? Math.abs(Math.sin(this.time * 7)) * 0.004 : 0;
      q4.setFromAxisAngle(UP, -m.heading);
      m4.compose(v3.set(m.x, roadY + bounce + this.roadLift(m.x, m.z), m.z), q4, s3.setScalar(seen));
      const pitch = this.roadPitch(m.x, m.z, m.heading);
      if (pitch) m4.multiply(m4b.makeRotationZ(pitch));
      if (rig) ironHead?.set(iron[0]++, m4);
      else head?.set(hi++, m4, this.beast);
      if (!this.onRails(m)) this.tread(m, 'hoof', size, true);
      // A locomotiva a vapor solta fumaça enquanto anda (só de perto, como os aldeões: de longe o rolo é menor que um pixel).
      if ((rig || th.vehicle === 'steam') && !m.leaving && (this.fineNear || (easyGait && this.folkNear)) && m.wait <= 0) {
        m.puff = (m.puff ?? Math.random() * STEAM_PUFF) - dt;
        if (m.puff <= 0) {
          // De longe os rolos saem mais juntos e fazem um penacho: é ele que mostra o trem no meio da mata.
          m.puff = easyGait && !ROLLED ? STEAM_PUFF * (1 - 0.5 * smooth01(5, 14, this.near)) : STEAM_PUFF;
          const [sx, sy] = rig?.stack ?? [STEAM_X, STEAM_Y];
          this.onSmoke(m.x + Math.cos(m.heading) * sx * size, roadY + sy * size + this.roadLift(m.x, m.z), m.z + Math.sin(m.heading) * sx * size, this.airy());
        }
      }
      // A roda levanta poeira na estrada de terra: de longe é o rastro que mostra a carroça andando.
      if (easyGait && !this.onRails(m) && m.wait <= 0 && m.pace > 0.4) {
        m.puff = (m.puff ?? Math.random() * DUST_EVERY) - dt;
        if (m.puff <= 0) {
          m.puff = DUST_EVERY;
          const back = 0.07 * cs, dx = m.x - Math.cos(m.heading) * back, dz = m.z - Math.sin(m.heading) * back;
          // Na chuva e na neve a estrada não solta pó.
          if (this.dusty && this.soaked(dx, dz) < 0.25) this.onDust(dx, roadY + this.roadLift(dx, dz), dz, this.airy() * 1.15);
        }
      }
      for (let k = 1; k <= (rig?.cars.length ?? cars); k++) {
        const far = rig ? rig.cars[k - 1] * size : train ? train[k - 1] * cs : spacing * k, p = this.onRails(m) ? trailAt(m, far) : this.follower(m, k - 1, far, dt);
        if (!p) break;
        q4.setFromAxisAngle(UP, -p.heading);
        const b2 = train || rig ? 0 : th.vehicle === 'caravan' || th.vehicle === 'oxcart' ? Math.abs(Math.sin(this.time * 7 + k)) * 0.004 : 0;
        m4.compose(v3.set(p.x, roadY + b2 + this.roadLift(p.x, p.z), p.z), q4, s3.setScalar(seen));
        const cp = this.roadPitch(p.x, p.z, p.heading);
        if (cp) m4.multiply(m4b.makeRotationZ(cp));
        if (!this.onRails(m)) this.tread((m.steps ??= [])[k] ??= {}, th.vehicle === 'sled' ? 'ski' : th.vehicle === 'caravan' ? 'hoof' : 'wheel', cs, true);
        if (rig) {
          const goods = k === rig.cars.length;
          (goods ? ironLoad : ironCar)?.set(iron[goods ? 2 : 1]++, m4);
          continue;
        }
        if (k === last) cargo?.set(gi++, m4);
        else car?.set(ci++, m4, this.beast);
        if (!train && cargo) {
          // Maior que o desenho do kit: de longe a carga precisa ler em cima do vagão.
          m4.multiply(m4b.makeTranslation(0, lift, 0));
          m4.multiply(m4b.makeScale(1.55, 1.55, 1.55));
          cargo.set(gi++, m4);
        }
      }
      if (this.drawCoin(m, coin, roadY, ni)) ni++;
      m.coin -= dt;
    }
    bi = this.drawSailers(dt, boats, rigs, bi);
    boats?.commit(bi);
    rigs?.commit(bi);
    head?.commit(hi);
    car?.commit(ci);
    cargo?.commit(gi);
    coin?.commit(ni);
    [ironHead, ironCar, ironLoad].forEach((p, k) => p?.commit(iron[k]));
    if (this.movers.some((m) => m.leaving && !m.vis)) this.movers = this.movers.filter((m) => !m.leaving || m.vis);
    if (this.theme.drove) {
      for (const k of DROVE_PARTS) this.pools.get(`drove:${k}`)?.commit(droves[k]);
      if (this.movers.some((m) => m.drove?.leaving && m.drove.vis <= 0)) this.movers = this.movers.filter((m) => !m.drove?.leaving || m.drove.vis > 0);
    }
  }

  /** A moeda sobre quem acabou de comerciar. */
  private drawCoin(m: Mover, coin: AnimPool | null, roadY: number, i: number): boolean {
    if (m.coin <= 0 || !coin) return false;
    const u = 1 - m.coin / MARKET_STOP;
    const k = Math.sin(Math.min(1, Math.max(0, u)) * Math.PI);
    const ox = -Math.sin(m.heading) * 0.06;
    const oz = Math.cos(m.heading) * 0.06;
    q4.setFromAxisAngle(v3.set(1, 0, 0), this.time * 7);
    m4.compose(v3.set(m.x + ox, roadY + 0.1 + k * 0.07 + this.roadLift(m.x, m.z), m.z + oz), q4, s3.setScalar(0.9 + k * 0.55));
    coin.set(i, m4);
    return true;
  }

  /** Quem segue no rastro de `m`, a `d` dele: o corpo se alinha com o trecho em que pisa e vira na curva com o próprio peso, sem copiar o bico. */
  private follower(m: Mover, k: number, d: number, dt: number) {
    const p = trailAt(m, d);
    // Sem o elenco (`?vida=base`) quem puxa inverte o rumo de uma vez, e quem segue também.
    if (!p || !this.town) return p;
    const a = trailAt(m, Math.max(0, d - 0.035)), b = trailAt(m, d + 0.035);
    const to = a && b && Math.hypot(a.x - b.x, a.z - b.z) > 0.01 ? Math.atan2(a.z - b.z, a.x - b.x) : p.heading;
    const f = ((m.tail ??= [])[k] ??= { heading: to });
    spinTo(f, THREE.MathUtils.clamp(angleDiff(f.heading, to) * 3, -1.15, 1.15), dt, 2);
    return { x: p.x, z: p.z, heading: f.heading };
  }

  /** A tropa: a madrinha no lugar do veículo e, no rastro dela, as mulas em fila e o arrieiro. */
  private drawDrove(m: Mover, o: NonNullable<Mover['drove']>, dt: number, roadY: number, size: number, used: Record<DrovePart, number>) {
    o.vis = Math.max(0, Math.min(1, o.vis + (o.leaving ? -dt : dt) / 1.5));
    o.size = size;
    // A estrada cresceu: em marcha, o arrieiro se atrasa aos poucos e, no vão que ele abre, entra mais uma mula.
    if (o.long < o.most && m.wait <= 0 && trailAt(m, (o.long + 1.1) * DROVE.gap * size)) o.long = Math.min(o.most, o.long + m.pace * dt * DROVE.join);
    const mules = Math.floor(o.long + 1e-6);
    let k0 = 0;
    o.at.length = 0;
    const put = (part: DrovePart, d: number, k: number, coat: THREE.Color) => {
      const p = d ? this.follower(m, k0++, d * DROVE.gap * size, dt) : m;
      if (!p) return false;
      o.at.push({ x: p.x, z: p.z, heading: p.heading });
      q4.setFromAxisAngle(UP, -p.heading);
      m4.compose(v3.set(p.x, roadY + this.roadLift(p.x, p.z), p.z), q4, s3.setScalar(size * o.vis * k));
      const pitch = this.roadPitch(p.x, p.z, p.heading);
      if (pitch) m4.multiply(m4b.makeRotationZ(pitch));
      this.pool(`drove:${part}`)?.set(used[part]++, m4, coat);
      this.tread((o.steps ??= [])[k0] ??= {}, 'hoof', size, true);
      return true;
    };
    const { kind } = this.theme.drove!, [lead, rear] = DROVE_ENDS[kind];
    put('lead', 0, 1, lead);
    for (let k = 1; k <= mules; k++) {
      o.shown[k - 1] = Math.min(1, (o.shown[k - 1] ?? 0) + dt / 1.5);
      if (!put(DROVES[kind].packA(k) ? 'packA' : 'packB', k, smooth01(0, 1, o.shown[k - 1]), o.coats[k - 1])) return;
    }
    put('rear', o.long + 1, 1, rear);
    // De longe, o pó que a fila levanta é o que mostra que ela anda (na chuva e na neve, nenhum).
    if (!clearLife || this.near < 5 || m.wait > 0 || (m.puff = (m.puff ?? 0) - dt) > 0) return;
    m.puff = DUST_EVERY * 1.4;
    const { x, z } = o.at[Math.floor(Math.random() * o.at.length)];
    if (this.dusty && this.soaked(x, z) < 0.25) this.onDust(x, roadY + this.roadLift(x, z), z, this.airy());
  }

  /** O cortejo: a barca sagrada, assentada no caminho, os carregadores debaixo dos varais e quem vai na frente e atrás. */
  private updateParade(dt: number) {
    const { parade } = this;
    if (!parade?.on) return;
    parade.asleep = this.night > 0.6;
    if (this.folkNear) parade.update(dt, this.focus);
    const o = this.folkNear ? parade.now : null, barge = this.pools.get('parade:barca');
    if (!o) {
      if (barge?.count) for (const key of PARADE_KITS) this.pools.get(key)?.commit(0);
      return;
    }
    // De longe o cortejo inteiro cresce junto, com os espaços da fila: senão a barca engole quem a leva.
    const k = Math.min(o.size, this.grow(PARADE_GROW) * (clearLife ? 1 + 0.22 * smooth01(1.8, 4, this.near) : 1)), u = (k * FIGURE.folk) / 1000, mid = parade.at(o, o.s - BARQUE_BACK * k, 0.12 * k);
    const bow = parade.at(o, o.s - (BARQUE_BACK - 0.15) * k), stern = parade.at(o, o.s - (BARQUE_BACK + 0.15) * k), sway = Math.sin(this.time * 2.1) * 0.012 * o.pace;
    q4.setFromAxisAngle(UP, -mid.heading);
    m4.compose(v3.set(mid.x, (bow.y + stern.y) / 2 + Math.abs(sway) * 0.1, mid.z), q4, s3.setScalar(k * mid.vis));
    m4.multiply(m4b.makeRotationX(sway));
    m4.elements[1] = ((bow.y - stern.y) / (0.3 * k)) * k * mid.vis;
    this.pool('parade:barca')?.set(0, m4, this.house);
    const n: Record<string, number> = {}, c = Math.cos(mid.heading), s = Math.sin(mid.heading);
    FILE.forEach(({ kind, back, side }, i) => {
      const at = parade.at(o, o.s - back * k, 0.05 * k), key = `folk:${kind}`, j = (n[key] = (n[key] ?? -1) + 1);
      // Meia-volta: um depois do outro, da barca para as pontas.
      const flip = THREE.MathUtils.smoothstep(o.turn * 1.5 - Math.abs(back - BARQUE_BACK) * 0.5, 0, 1) * Math.PI * (side > 0 ? 1 : -1);
      if (kind === 'carregador') {
        const f = (BARQUE_BACK - back) * k, r = side * BEARER_SIDE * u;
        at.x = mid.x + c * f - s * r;
        at.z = mid.z + s * f + c * r;
        at.heading = mid.heading;
        at.vis = Math.min(at.vis, mid.vis);
      } else {
        const r = Math.sign(side) * Math.min(Math.abs(side) * k, at.room * PARADE.wide);
        at.x -= Math.sin(at.heading) * r;
        at.z += Math.cos(at.heading) * r;
      }
      m4.compose(v3.set(at.x, at.y, at.z), q4.setFromAxisAngle(UP, -at.heading - flip), s3.setScalar(k * at.vis));
      this.pool(key)?.set(j, m4, this.linen[i % this.linen.length]);
    });
    for (const key of PARADE_KITS) this.pools.get(key)?.commit((n[key] ?? 0) + 1);
  }

  /** A barca, o cavalo na margem e a corda entre o mastro e os tirantes, em dois trechos com barriga (folgada quando a barca para). */
  private updateTow(dt: number) {
    const { tow } = this;
    if (!tow) return;
    tow.update(dt);
    const had = this.pools.get('tow:barge');
    if (!tow.list.length && !had?.count) return;
    const barge = this.pool('tow:barge'), horse = this.pool('tow:horse'), rope = this.pool('rope', false);
    const bs = this.grow(BOAT_GROW), hs = this.grow(CART_GROW), n = tow.list.length;
    tow.list.forEach((t, i) => {
      const bob = Math.sin(this.time * 1.7 + i * 2) * 0.002;
      q4.setFromAxisAngle(UP, -t.heading);
      m4.compose(v3.set(t.x, WATER_Y - 0.001 + bob + t.y, t.z), q4, s3.setScalar(bs * t.vis));
      m4.multiply(m4b.makeRotationX(Math.sin(this.time * 1.3 + i) * 0.03));
      barge?.set(i, m4, this.ensign);
      const a = new THREE.Vector3(TOW_MAST[0], TOW_MAST[1], 0).multiplyScalar(TOW_SCALE.barge).applyMatrix4(m4);
      q4.setFromAxisAngle(UP, -t.hHeading);
      m4.compose(v3.set(t.hx, t.hy, t.hz), q4, s3.setScalar(hs * t.vis));
      horse?.set(i, m4, TOW_COAT);
      const b = new THREE.Vector3(TOW_HITCH[0], TOW_HITCH[1], 0).multiplyScalar(TOW_SCALE.horse).applyMatrix4(m4);
      // Solta, a corda recolhe para o mastro.
      b.lerpVectors(a, b, t.rope);
      const mid = a.clone().add(b).multiplyScalar(0.5), k = t.vis * Math.min(1, t.rope * 3);
      mid.y -= (0.012 + 0.03 * (1 - t.wake)) * t.rope;
      [[a, mid], [mid, b]].forEach(([p, q], j) => {
        const dir = v3.copy(q).sub(p), len = Math.max(1e-4, dir.length());
        q4.setFromUnitVectors(X_AXIS, dir.multiplyScalar(1 / len));
        rope?.set(i * 2 + j, m4.compose(p, q4, s3.set(len, k * 0.9, k * 0.9)), TOW_ROPE);
      });
    });
    barge?.commit(n);
    horse?.commit(n);
    rope?.commit(n * 2);
  }

  /** Um bando sai do chão em espiral e vai embora; temas sem pássaros (futuro) ficam sem. Dourado = easter egg. */
  flush(x: number, z: number, gold = false, n = gold ? 14 : 9) {
    if (!this.theme || this.theme.period === 'futuro') return;
    if (this.flocks.filter((f) => f.ttl !== undefined).length >= 2) return;
    const w = (Math.random() < 0.5 ? -1 : 1) * 0.9;
    this.flocks.push({ cx: x, cz: z, tx: x + (Math.random() - 0.5) * 8, tz: z + (Math.random() - 0.5) * 8, r: 0.35, h: 0.25, w, ang: Math.random() * 6, n, retarget: 99, vh: 0.55, ttl: gold ? 11 : 7, gold });
  }

  /**
   * Fila de `n` figurantes (instâncias do kit `key`) atravessando de (x0, z0) até (x1, z1) a `speed`
   * unidades por segundo, `spacing` um do outro, e sumindo no fim. Só visual (passa pelo `dt`).
   */
  passage(key: string, n: number, from: [number, number], to: [number, number], speed = 0.06, spacing = 0.07, y = 0, color = WHITE, bob = 0.004, rise = 0, smokeY?: number) {
    if (!this.pool(key)) return;
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    this.passages.push({ key, n, x0: from[0], z0: from[1], dx: (to[0] - from[0]) / len, dz: (to[1] - from[1]) / len, len, speed, spacing, y, t: 0, color: color.clone(), bob, rise, smokeY, puff: 0 });
  }

  /** A fila de lanternas que ainda procura por onde andar. */
  private ronda: { search: RondaSearch; color: THREE.Color } | null = null;
  /** Cinco aldeões de lanterna em fila perto de (x, z), só por terra (`ronda.ts`). Sem chão seco por perto, ninguém sai. */
  lanterns(x: number, z: number, color: THREE.Color) {
    if (!this.town || !this.board || !this.pool('egg:folk')) return;
    const v = this.view, dx = v ? v.camera.position.x - v.target.x : 0, dz = v ? v.camera.position.z - v.target.z : 0, far = Math.hypot(dx, dz) || 1;
    this.ronda = { search: new RondaSearch(this.town, this.board, x, z, [dx / far, dz / far]), color: color.clone() };
  }

  /** O meio da fila de lanternas (captura de conferência), ou null. */
  lanternPos(): { x: number; z: number } | null {
    const p = this.passages.find((o) => o.trail);
    if (!p?.trail) return null;
    const { x, z } = roundAt(p.trail, p.t * p.speed - 2 * p.spacing);
    return { x, z };
  }

  private stepRonda() {
    const trail = this.ronda!.search.step();
    if (trail === undefined) return;
    // Conferida ao sair: uma casa pode ter nascido no caminho enquanto a busca corria.
    if (trail) this.passages.push({ key: 'egg:folk', n: 5, x0: 0, z0: 0, dx: 1, dz: 0, len: trail.cum[trail.cum.length - 1], speed: 0.07, spacing: 0.085, y: 0, t: 0, color: this.ronda!.color, bob: 0.004, rise: 0, puff: 0, trail, check: true });
    this.ronda = null;
  }

  /**
   * Cordada (`Theme.ascent`): dois montanhistas presos a uma corda seguem a trilha `pts` (x, y, z do mundo, já na altura do chão ou
   * da face da serra), mais devagar onde ela sobe, param no fim (ao lado do marco) por um tempo e somem. Só visual (passa pelo `dt`).
   */
  roped(pts: Float32Array, colors: [THREE.Color, THREE.Color], rope: THREE.Color, age = 0) {
    if (!this.pool('climber') || pts.length < 6) return;
    const n = pts.length / 3, cum = new Float32Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 1] - pts[i * 3 - 2], pts[i * 3 + 2] - pts[i * 3 - 1]);
    const team: RopeTeam = { pts, cum, d: 0, hold: ROPE.hold, fade: ROPE.fade, colors, rope };
    // Capturas: já entra com essa idade (o mesmo passo do `tick`, em fatias).
    for (let t = 0; t < age; t += 1 / 30) this.stepRope(team, Math.min(1 / 30, age - t));
    this.ropes.push(team);
  }

  /** Ponto da trilha a `s` do começo (comprimento real), a inclinação ali e a direção no chão. */
  private ropeAt(r: RopeTeam, s: number, out: { x: number; y: number; z: number; slope: number; heading: number }) {
    const n = r.cum.length;
    s = Math.max(0, Math.min(r.cum[n - 1], s));
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (r.cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const a = lo * 3, b = hi * 3, seg = r.cum[hi] - r.cum[lo] || 1, t = (s - r.cum[lo]) / seg;
    const dx = r.pts[b] - r.pts[a], dy = r.pts[b + 1] - r.pts[a + 1], dz = r.pts[b + 2] - r.pts[a + 2], h = Math.hypot(dx, dz);
    out.x = r.pts[a] + dx * t;
    out.y = r.pts[a + 1] + dy * t;
    out.z = r.pts[a + 2] + dz * t;
    out.slope = h > 1e-6 ? dy / h : 0;
    if (h > 1e-6) out.heading = Math.atan2(dz, dx);
    return out;
  }

  private stepRope(r: RopeTeam, dt: number) {
    const L = r.cum[r.cum.length - 1];
    if (r.d < L) {
      const here = this.ropeAt(r, r.d, RA);
      // Subindo, o passo encurta (e descendo, também um pouco): o olho acompanha a parte íngreme.
      r.d = Math.min(L, r.d + (dt * ROPE.speed) / (1 + ROPE.climb * Math.abs(here.slope)));
    } else if (r.hold > 0) r.hold -= dt;
    else r.fade -= dt;
  }

  private updateRopes(dt: number) {
    if (!this.ropes.length && !this.ropeLive) return;
    const cp = this.pool('climber'), rp = this.pool('rope', false);
    let ci = 0, ri = 0;
    for (const r of this.ropes) {
      this.stepRope(r, dt);
      const vis = Math.max(0, Math.min(1, r.fade / ROPE.fade));
      const hips: THREE.Vector3[] = [];
      // O guia na frente; o segundo um lance de corda atrás. Quem ainda não saiu do chalé não aparece.
      for (let k = 0; k < 2; k++) {
        const s = r.d - k * ROPE.gap;
        if (s < 0) continue;
        RA.heading = RB.heading;
        const at = this.ropeAt(r, s, RA);
        // De frente para o caminho; inclinado para a frente na subida.
        const moving = r.d < r.cum[r.cum.length - 1];
        const lean = moving ? -0.3 * Math.atan(Math.max(0, at.slope)) : 0;
        q4.setFromAxisAngle(UP, -at.heading).multiply(qLean.setFromAxisAngle(FWD_Z, lean));
        const bob = moving ? Math.abs(Math.sin(this.time * 7 + k * 1.7)) * 0.0025 : 0;
        m4.compose(v3.set(at.x, at.y + bob, at.z), q4, s3.setScalar(vis));
        cp?.set(ci++, m4, r.colors[k]);
        hips.push(new THREE.Vector3(at.x, at.y + bob + ROPE.hip * vis, at.z));
        RB.heading = at.heading;
      }
      // A corda entre a cintura dos dois, em dois trechos com uma barriga no meio.
      if (rp && hips.length === 2) {
        const [a, b] = hips;
        const mid = a.clone().add(b).multiplyScalar(0.5);
        mid.y -= ROPE.sag * vis;
        for (const [p0, p1] of [[b, mid], [mid, a]] as const) {
          const dir = v3.copy(p1).sub(p0), len = dir.length();
          if (len < 1e-5) continue;
          q4.setFromUnitVectors(X_AXIS, dir.multiplyScalar(1 / len));
          m4.compose(p0, q4, s3.set(len, vis, vis));
          rp.set(ri++, m4, r.rope);
        }
      }
    }
    this.ropes = this.ropes.filter((r) => r.fade > 0);
    cp?.commit(ci);
    rp?.commit(ri);
    this.ropeLive = this.ropes.length > 0;
  }

  /** Ganchos de captura: onde estão o guia e o segundo da i-ésima cordada, e o fim da trilha. */
  ropePose(i = -1) {
    const r = this.ropes.at(i);
    if (!r) return null;
    const L = r.cum[r.cum.length - 1];
    const a = { ...this.ropeAt(r, r.d, { ...RA }) }, b = { ...this.ropeAt(r, r.d - ROPE.gap, { ...RA }) };
    return { lead: [a.x, a.y, a.z], second: [b.x, b.y, b.z], d: r.d, len: L, end: [r.pts[r.pts.length - 3], r.pts[r.pts.length - 2], r.pts[r.pts.length - 1]], start: [r.pts[0], r.pts[1], r.pts[2]] };
  }

  private updatePassages(dt: number) {
    this.lamps.length = 0;
    if (this.ronda) this.stepRonda();
    // Tirada uma peça do caminho, a fila sai de cena na hora (andaria no ar); refeita uma e fechado o caminho, ela se apaga.
    this.passages = this.passages.filter((p) => !p.trail || (p.fade !== 0 && p.trail.tiles.every((o) => this.board?.tiles.has(o.key))));
    for (const p of this.passages) {
      if (p.fade !== undefined) p.fade = Math.max(0, p.fade - dt / 1.5);
      if (!p.check || !this.town) continue;
      const open = p.trail!.pts.map(([x, , z]) => this.town!.passable(x, z));
      p.check = open.includes(null);
      if (open.includes(false)) p.fade ??= 1;
    }
    if (!this.passages.length && !this.passageKeys.size) return;
    const idx = new Map<string, number>();
    for (const p of this.passages) {
      p.t += dt;
      const pool = this.pool(p.key);
      if (!pool) continue;
      this.passageKeys.add(p.key);
      const heading = Math.atan2(p.dz, p.dx);
      const grow = p.trail ? this.grow(FOLK_GROW) : 1, hop = pool.afoot ? 0 : p.bob;
      for (let k = 0; k < p.n; k++) {
        const d = p.t * p.speed - k * p.spacing * grow;
        if (d < 0 || d > p.len) continue;
        const i = idx.get(p.key) ?? 0;
        idx.set(p.key, i + 1);
        if (p.trail) {
          const at = roundAt(p.trail, d), bob = Math.abs(Math.sin(this.time * 6 + k)) * hop;
          q4.setFromAxisAngle(UP, -at.heading);
          // Surge e some aos poucos nas pontas da trilha; a altura é a do chão de agora, que a encosta pode ter refeito.
          const y = this.town?.footY(at.x, at.z) ?? at.y, size = grow * (p.fade ?? 1) * smooth01(0, 0.12, Math.min(d, p.len - d));
          pool.set(i, m4.compose(v3.set(at.x, y + bob, at.z), q4, s3.setScalar(size)), p.color);
          this.lamps.push([at.x + Math.cos(at.heading) * 0.014 * size, y, at.z + Math.sin(at.heading) * 0.014 * size, size]);
          continue;
        }
        q4.setFromAxisAngle(UP, -heading);
        m4.compose(v3.set(p.x0 + p.dx * d, p.y + p.rise * d + Math.abs(Math.sin(this.time * 6 + k)) * hop, p.z0 + p.dz * d), q4, s3.setScalar(1));
        pool.set(i, m4, p.color);
        // A frente da fila (k = 0) solta fumaça pela chaminé, à frente do kit.
        if (k === 0 && p.smokeY !== undefined) {
          p.puff -= dt;
          if (p.puff <= 0) {
            p.puff = 0.28;
            this.onSmoke(p.x0 + p.dx * (d + 0.03), p.smokeY, p.z0 + p.dz * (d + 0.03));
          }
        }
      }
    }
    this.passages = this.passages.filter((p) => p.t * p.speed - (p.n - 1) * p.spacing * (p.trail ? this.grow(FOLK_GROW) : 1) <= p.len);
    for (const k of this.passageKeys) this.pools.get(k)?.commit(idx.get(k) ?? 0);
    if (!this.passages.length) this.passageKeys.clear();
  }

  private syncBalloons(board: Board, spec: NonNullable<Theme['balloons']>) {
    let cx = 0, cz = 0;
    for (const t of board.list) {
      const w = hexToWorld(t.q, t.r);
      cx += w.x;
      cz += w.z;
    }
    cx /= board.list.length;
    cz /= board.list.length;
    let r = 0;
    this.balloonTiles = [];
    for (const t of board.list) {
      const w = hexToWorld(t.q, t.r);
      r = Math.max(r, Math.hypot(w.x - cx, w.z - cz));
      this.balloonTiles.push([w.x, w.z]);
    }
    const W = this.balloonWind;
    W.cx = cx;
    W.cz = cz;
    W.r = r + 1;
    if (this.balloons.length) return;
    // Primeira vez na partida: um vento só para todos (o de lá sopra de manhã cedo, fraco e constante).
    const a = Math.random() * Math.PI * 2;
    W.x = Math.cos(a);
    W.z = Math.sin(a);
    const [lo, hi] = spec.n ?? [3, 5];
    const n = lo + Math.floor(Math.random() * (hi - lo + 1));
    this.balloonVis = this.phase === 'noite' ? 0 : 1;
    for (let k = 0; k < n; k++) {
      // Já sobre o tabuleiro, cada um perto de uma peça: ninguém espera o primeiro chegar da borda.
      const [tx, tz] = this.balloonTiles[Math.floor(Math.random() * this.balloonTiles.length)];
      this.balloons.push({ x: tx + (Math.random() - 0.5) * 0.8, z: tz + (Math.random() - 0.5) * 0.8, h: 1.1 + Math.random() * 1.2, ph: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.12, size: 1.8 + Math.random() * 0.7, v: 0.8 + Math.random() * 0.4, color: new THREE.Color(spec.colors[k % spec.colors.length]), away: false, gone: 0, side: 1 });
    }
  }

  private updateBalloons(dt: number) {
    if (!this.balloons.length) return;
    const bp = this.pool('balloon');
    if (!bp) return;
    const want = this.phase === 'noite' ? 0 : 1;
    this.balloonVis += (want - this.balloonVis) * Math.min(1, dt * 0.25);
    const W = this.balloonWind;
    const speed = 0.06;
    let i = 0;
    for (const b of this.balloons) {
      b.x += W.x * speed * b.v * dt;
      b.z += W.z * speed * b.v * dt;
      b.ph += dt;
      // Saiu pelo lado de baixo do vento: volta pelo de cima, na faixa de uma peça sorteada (passa sobre terra), em outra altura.
      const along = (b.x - W.cx) * W.x + (b.z - W.cz) * W.z;
      if (along > W.r && this.balloonTiles.length) {
        const [tx, tz] = this.balloonTiles[Math.floor(Math.random() * this.balloonTiles.length)];
        const back = (tx - W.cx) * W.x + (tz - W.cz) * W.z + W.r;
        b.x = tx - W.x * back;
        b.z = tz - W.z * back;
        b.h = 1.1 + Math.random() * 1.2;
      }
      if (this.balloonVis < 0.02) continue;
      // À noite descem e encolhem até sumir (pousam longe, fora da vista).
      const vis = this.balloonVis;
      const y = b.h * (0.55 + 0.45 * vis) + Math.sin(b.ph * 0.4) * 0.05;
      const k = this.balloonAside(b, y);
      if (k >= 1) continue;
      q4.setFromAxisAngle(UP, b.ph * b.spin);
      const s = b.size * vis * (1 - k);
      // Encolhe em volta do meio do envelope (não do cesto, senão parece cair) e desliza para o lado, saindo da frente.
      v3.set(b.x, y + 0.19 * (b.size * vis - s), b.z);
      if (k > 0) {
        const e = this.view!.camera.matrixWorld.elements;
        v3.x += e[0] * b.side * k * 0.5;
        v3.z += e[2] * b.side * k * 0.5;
      }
      m4.compose(v3, q4, s3.set(s, s, s));
      bp.set(i++, m4, b.color);
    }
    bp.commit(i);
  }

  /**
   * Quanto o balão já saiu da frente da câmera (0 = inteiro, 1 = fora). Segue o tempo real, como a câmera: na foto, com o
   * mundo parado, o balão sai do mesmo jeito. Com "menos movimento" (`snap`) vai direto, sem transição.
   */
  private balloonAside(b: Balloon, y: number) {
    const view = this.view;
    if (!view) return 0;
    const cam = view.camera;
    v3.set(b.x, y + 0.19 * b.size, b.z).applyMatrix4(cam.matrixWorldInverse);
    const depth = -v3.z;
    v3.applyMatrix4(cam.projectionMatrix);
    const was = b.away;
    b.away = balloonInWay(was, { size: (0.15 * b.size * cam.projectionMatrix.elements[5]) / Math.max(depth, 0.1), x: v3.x, y: v3.y, depth, focus: cam.position.distanceTo(view.target) });
    if (b.away && !was && b.gone === 0) b.side = v3.x < 0 ? -1 : 1;
    const goal = b.away ? 1 : 0;
    b.gone = view.snap ? goal : THREE.MathUtils.clamp(b.gone + (b.away ? view.dt / 1.1 : -view.dt / 1.6), 0, 1);
    return b.gone * b.gone * (3 - 2 * b.gone);
  }

  private syncMigration(board: Board) {
    let cx = 0, cz = 0;
    for (const t of board.list) {
      const w = hexToWorld(t.q, t.r);
      cx += w.x;
      cz += w.z;
    }
    cx /= board.list.length;
    cz /= board.list.length;
    let r = 0;
    for (const t of board.list) {
      const w = hexToWorld(t.q, t.r);
      r = Math.max(r, Math.hypot(w.x - cx, w.z - cz));
    }
    const first = this.migrantArea.r === 0;
    Object.assign(this.migrantArea, { cx, cz, r });
    // O primeiro bando passa logo no começo da partida (quem joga ainda olha o céu); os outros, de tempos em tempos.
    if (first) this.migrantWait = 12 + Math.random() * 14;
  }

  /** Solta um bando de arribação agora: entra por fora do tabuleiro, numa direção sorteada, e passa perto do meio. `at` (0 a 1) já o põe nessa fração da travessia (capturas). */
  migrate(at = 0) {
    const spec = this.theme.migration;
    const A = this.migrantArea;
    if (!spec || !A.r) return false;
    const a = Math.random() * Math.PI * 2;
    const dx = Math.cos(a), dz = Math.sin(a);
    const off = (Math.random() - 0.5) * A.r * 0.8;
    const reach = A.r + 4;
    const [lo, hi] = spec.n ?? [7, 11];
    this.migration = {
      x0: A.cx - dx * reach - dz * off,
      z0: A.cz - dz * reach + dx * off,
      dx, dz,
      h: 2.1 + Math.random() * 0.7,
      n: lo + Math.floor(Math.random() * (hi - lo + 1)),
      t: 0,
      len: reach * 2 + (hi + 1) * MIGRANT_GAP,
      ph: Math.random() * 6.28,
    };
    this.migration.t = this.migration.len * at;
    return true;
  }

  /** Onde anda a ave da frente do bando de arribação, para o gancho `__migracao`. */
  migrantPos() {
    const m = this.migration;
    return m ? { x: m.x0 + m.dx * m.t, y: m.h, z: m.z0 + m.dz * m.t } : null;
  }

  private updateMigration(dt: number) {
    const spec = this.theme.migration;
    if (!spec) return;
    if (!this.migration) {
      if (!this.migrantArea.r) return;
      this.migrantWait -= dt;
      if (this.migrantWait > 0) return;
      const every = spec.every ?? 50;
      this.migrantWait = every * (0.7 + Math.random() * 0.6);
      // À noite não passa bando: a vez fica para depois.
      if (this.phase === 'noite' || !this.migrate()) return;
    }
    const mp = this.pool('migrant', false);
    const m = this.migration!;
    m.t += MIGRANT_SPEED * dt;
    m.ph += dt;
    if (m.t > m.len) {
      this.migration = null;
      mp?.commit(0);
      return;
    }
    if (!mp) return;
    const [rate, fold] = MIGRANT_FLAP[spec.kit];
    const heading = Math.atan2(m.dz, m.dx);
    q4.setFromAxisAngle(UP, -heading);
    const lx = m.x0 + m.dx * m.t, lz = m.z0 + m.dz * m.t;
    for (let k = 0; k < m.n; k++) {
      // V aberto, com um braço mais comprido que o outro e cada ave um pouco fora da linha (o bando de verdade não é régua).
      const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
      const back = row * MIGRANT_GAP * (1 + 0.06 * Math.sin(k * 2.1)), lat = side * row * MIGRANT_GAP * 0.78;
      const bob = Math.sin(m.ph * 0.9 + k * 0.8) * 0.025;
      const x = lx - m.dx * back - m.dz * lat, z = lz - m.dz * back + m.dx * lat;
      const flap = 1 - fold * Math.abs(Math.sin(m.ph * rate + k * 0.55));
      m4.compose(v3.set(x, m.h - row * 0.012 + bob, z), q4, s3.set(MIGRANT_SIZE, MIGRANT_SIZE, MIGRANT_SIZE * flap));
      mp.set(k, m4, WHITE);
    }
    mp.commit(m.n);
  }

  private updateBirds(dt: number) {
    const bp = this.flocks.length ? this.pool('bird', false) : null;
    if (!bp) return;
    const gp = this.flocks.some((f) => f.gold) ? this.pool('bird:gold', false) : this.pools.get('bird:gold') ?? null;
    this.flocks = this.flocks.filter((f) => f.ttl === undefined || f.ttl > 0);
    const sky = this.theme.skyBirds;
    const st = skyStyle(sky?.kit);
    // As aves do lugar se recolhem à noite e voltam de manhã: sobem e encolhem até sumir (os pássaros escuros de sempre, sem
    // `skyBirds`, seguem voando, como antes).
    this.skyVis += ((sky && this.phase === 'noite' ? 0 : 1) - this.skyVis) * Math.min(1, dt * 0.6);
    const glideAt = Math.cos(Math.PI * st.glide), far = clearLife ? 1 + 0.8 * smooth01(6, 16, this.near) : 1;
    const t = this.time;
    let i = 0, gi = 0;
    const put = (f: Flock, k: number, x: number, y: number, z: number, heading: number, inner: number, vis: number) => {
      // Bate a asa, com pausas planando (glide): a ave plana enquanto a onda lenta dela passa do limiar.
      const g = st.glide > 0 ? 1 - THREE.MathUtils.smoothstep(Math.sin(t * 0.45 + k * 1.9), glideAt - 0.15, glideAt + 0.15) : 1;
      const flap = f.gold || f.ttl !== undefined || st.form === 'v' ? 0.35 + 0.65 * Math.abs(Math.sin(t * 7 + k * 1.3)) : 1 - st.fold * g * Math.abs(Math.sin(t * st.rate + k * 1.3));
      q4.setFromAxisAngle(UP, -heading);
      // Só os bandos do lugar inclinam: o dourado e os de passagem (`ttl`) voam como sempre.
      if (st.bank && !f.gold && f.ttl === undefined) q4.multiply(qRoll.setFromAxisAngle(X_AXIS, inner * st.bank * (0.8 + 0.4 * frac(k * 0.41))));
      const sc = (f.gold ? 1.9 : (f.ttl !== undefined ? 1 : st.size) * far) * vis;
      m4.compose(v3.set(x, y, z), q4, s3.set(sc, sc, sc * flap));
      if (f.gold && gp) gp.set(gi++, m4, WHITE);
      else bp.set(i++, m4, WHITE);
    };
    for (const f of this.flocks) {
      if (f.ttl !== undefined) {
        f.ttl -= dt;
        f.h += f.vh! * dt;
        f.r = Math.min(2.4, f.r + dt * 0.5);
        f.w *= Math.exp(-dt * 0.15);
      }
      f.ang += f.w * dt;
      f.retarget -= dt;
      if (f.retarget < 0 && this.board?.list.length) {
        const tl = this.board.list[Math.floor(Math.random() * this.board.list.length)];
        const w = hexToWorld(tl.q, tl.r);
        f.tx = w.x;
        f.tz = w.z;
        f.retarget = 15 + Math.random() * 25;
      }
      const pull = f.ttl !== undefined ? 0.25 : 0.05;
      f.cx += (f.tx - f.cx) * Math.min(1, dt * pull);
      f.cz += (f.tz - f.cz) * Math.min(1, dt * pull);
      const own = f.ttl === undefined && !f.gold;
      const vis = own ? this.skyVis : 1;
      if (vis < 0.02) continue;
      const lift = (1 - vis) * 1.6;
      const turn = f.w > 0 ? 1 : -1;
      const form = own ? st.form : 'v';
      if (form === 'kettle') {
        // Térmica: cada ave no seu círculo, de raio, altura e passo próprios, todas em volta do mesmo meio.
        for (let k = 0; k < f.n; k++) {
          const rk = f.r * (0.45 + 0.55 * frac(k * 0.618 + 0.1));
          const a = f.ang * (0.8 + 0.4 * frac(k * 0.37)) + k * 2.39;
          const y = f.h + lift + 0.35 * frac(k * 0.53) + Math.sin(t * 0.3 + k) * 0.04;
          put(f, k, f.cx + Math.cos(a) * rk, y, f.cz + Math.sin(a) * rk, a + (turn * Math.PI) / 2, turn, vis);
        }
        continue;
      }
      const x = f.cx + Math.cos(f.ang) * f.r;
      const z = f.cz + Math.sin(f.ang) * f.r;
      const heading = f.ang + (turn * Math.PI) / 2;
      const hx = Math.cos(heading), hz = Math.sin(heading);
      if (form === 'loose') {
        // Bando solto: cada ave serpenteia em volta do meio do bando, por duas ondas lentas próprias; o rumo é o da velocidade
        // de verdade (a do bando mais a da onda), e a ave inclina para o lado em que está virando.
        const vx0 = -Math.sin(f.ang) * f.r * f.w, vz0 = Math.cos(f.ang) * f.r * f.w;
        for (let k = 0; k < f.n; k++) {
          const ak = 0.25 + 0.4 * frac(k * 0.37 + 0.2), bk = 0.22 + 0.4 * frac(k * 0.71 + 0.5), pk = k * 2.1, qk = k * 1.3;
          const sp = st.spread * (0.4 + 0.6 * frac(k * 0.29 + 0.3));
          const ox = Math.sin(t * ak + pk) * sp, oz = Math.cos(t * bk + qk) * sp;
          const vx = vx0 + Math.cos(t * ak + pk) * sp * ak, vz = vz0 - Math.sin(t * bk + qk) * sp * bk;
          // Curvatura: o produto vetorial da velocidade com a aceleração diz para que lado a ave vira.
          const ax = -Math.cos(f.ang) * f.r * f.w * f.w - Math.sin(t * ak + pk) * sp * ak * ak, az = -Math.sin(f.ang) * f.r * f.w * f.w - Math.cos(t * bk + qk) * sp * bk * bk;
          const cross = vx * az - vz * ax;
          const y = f.h + lift + Math.sin(t * (0.5 + ak) + k) * 0.06 * (1 + st.spread);
          put(f, k, x + ox, y, z + oz, Math.atan2(vz, vx), THREE.MathUtils.clamp(cross * 12, -1, 1), vis);
        }
        continue;
      }
      for (let k = 0; k < f.n; k++) {
        const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1;
        const bx = x - hx * row * 0.07 - hz * side * row * 0.06;
        const bz = z - hz * row * 0.07 + hx * side * row * 0.06;
        put(f, k, bx, f.h + lift + Math.sin(t * 1.5 + k) * 0.03, bz, heading, turn, vis);
      }
    }
    bp.commit(i);
    gp?.commit(gi);
  }

  counts() {
    return {
      boats: this.movers.filter((m) => m.boat).length,
      vehicles: this.movers.filter((m) => !m.boat && !m.folk).length,
      folk: this.folkCount(),
      villagers: (this.town?.cast ?? this.villagers).length,
      herds: this.town?.herds.length ?? 0,
      watchmen: this.watching,
      chats: ((this.town?.cast ?? this.villagers) as { talk: unknown }[]).filter((v) => v.talk).length / 2,
      scout: this.scoutRide ? 1 : 0,
      animals: this.animals.length,
      passages: this.passages.length,
      /** Da fauna do tema (`fauna:*`), quantos estão à vista na hora do dia de agora. */
      fauna: this.animals.filter((a) => a.key.startsWith('fauna:') && a.vis > 0.5).length,
      faunaKinds: Object.fromEntries([...new Set(this.animals.filter((a) => a.key.startsWith('fauna:')).map((a) => a.key.slice(6)))].map((k) => [k, this.animals.filter((a) => a.key === `fauna:${k}` && a.vis > 0.5).length])),
      spinners: this.spinners.length,
      birds: this.flocks.reduce((a, f) => a + f.n, 0),
      balloons: this.balloons.length,
      migrants: this.migration?.n ?? 0,
      sent: lifeSent,
    };
  }

  dispose() {
    for (const p of this.pools.values()) p.dispose();
    this.pools.clear();
  }
}

function angleDiff(a: number, b: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function strictEdges(p: Placed, terr: T) {
  const out: number[] = [];
  for (let i = 0; i < 6; i++) if (p.edges[i] === terr) out.push(i);
  return out;
}

/**
 * Ponto a uma distância `d` para trás de quem puxa (`m`), pelo rastro dele, com a direção do trecho. A conta parte de onde ele está, não da
 * última marca: o rastro só ganha marca a cada 0,006, e medida dela a fila anda em degraus, parada em quatro de cada cinco quadros.
 */
function trailAt(m: { x: number; z: number; trail: { x: number; z: number }[] }, d: number) {
  const { trail } = m;
  let acc = 0;
  for (let i = -1; i < trail.length - 1; i++) {
    const a = i < 0 ? m : trail[i], b = trail[i + 1];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (acc + seg >= d) {
      const t = (d - acc) / (seg || 1);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: Math.atan2(a.z - b.z, a.x - b.x) };
    }
    acc += seg;
  }
  return null;
}
