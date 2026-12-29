// A virada de nível da vila (pedido do Roger, 26/12/2026: "um efeito visual, um passeio panorâmico, uma foto"): a câmera vai ao Centro
// e vê a vila mudar, sobe devagar girando em volta da ilha enquanto a onda dourada corre por ela, e no fim sai a foto, um
// cartão-postal da partida naquele nível. Um clique ou uma tecla pula. Só câmera e interface: nada entra no save nem no replay. Com "menos
// movimento" a câmera fica onde está e sai só a foto. O relógio é o da câmera (tempo real, invariante 13); o main.ts chama `step` antes
// de desenhar o quadro e `shoot` logo depois.
import { hexToWorld } from '../core/hex';
import { START_YAW } from '../render/cameraRig';
import type { World } from '../render/world';
import type { Hud } from './hud';
import { drawPhotoFrame, frameLayout, type PhotoFrameSpec } from './photoFrame';

/** O que a virada mostra: o nome do nível, a linha de baixo e as peças de vila que brilham quando a onda passa. */
export interface LevelInfo {
  title: string;
  sub: string;
  village: readonly { q: number; r: number }[];
}

export interface LevelMomentHost {
  readonly canvas: HTMLCanvasElement;
  readonly world: World;
  readonly hud: Hud;
  /** Mira a ilha inteira (`rig.goal`, `rig.goalDist`), a partir do giro e da inclinação de destino. */
  frame(): void;
  /** A interface some e volta: sem fantasma nem casa sob o cursor. */
  clearHover(): void;
  updateGhost(): void;
  /** A moldura do cartão-postal. */
  spec(info: LevelInfo): PhotoFrameSpec;
  /** Agora não: modo foto, gravação de vídeo ou partida acabada no meio-tempo. */
  blocked(): boolean;
  /** O passeio acabou, com a foto (ou null, se foi pulado antes dela). */
  done(photo: Blob | null): void;
}

/** Os tempos do passeio, em segundos desde a jogada: a câmera sai, chega ao Centro (a vila muda), começa a subir, chega ao alto, e a foto. */
export const BEATS = { start: 0.9, centre: 2.6, rise: 4.2, top: 8.6, photo: 9 } as const;
/** Quanto a câmera gira em volta da ilha no passeio inteiro. */
const SWEEP = 0.95;
/** Até onde o passeio leva o giro a partir do inicial: a luz de diorama segue de lado (a mesma faixa de `cameraFraming.ts`). */
const TURN = Math.PI / 3;
/** De perto, no Centro: distância e inclinação (mais rasante que a do zoom, para ver as fachadas). */
const CLOSE = { dist: 7, tilt: -0.14 };
/** A volta à vista de quem joga, em segundos. */
const BACK = 1.6;
/** Velocidade da onda dourada (`eraBand`, em render/materials.ts). */
const WAVE = 6;
/** Lado maior da foto, em pixels. */
const PHOTO_MAX = 2560;

interface Pose { x: number; z: number; dist: number; yaw: number; tilt: number }

const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * u * (u * (u * 6 - 15) + 10); };
const mix = (a: Pose, b: Pose, t: number): Pose => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dist: a.dist * (b.dist / a.dist) ** t, yaw: a.yaw + (b.yaw - a.yaw) * t, tilt: a.tilt + (b.tilt - a.tilt) * t });

/** Onde o giro do passeio acaba: para o lado que volta ao giro inicial, sem passar da faixa em que o sol fica de lado. */
export function sweepTo(yaw: number) {
  const off = Math.atan2(Math.sin(yaw - START_YAW), Math.cos(yaw - START_YAW));
  if (Math.abs(off) > TURN) return yaw - Math.sign(off) * SWEEP;
  return yaw + (off > 0 ? Math.max(-SWEEP, -TURN - off) : Math.min(SWEEP, TURN - off));
}

/** A câmera do passeio no instante `t`, entre a vista de quem joga, o Centro e a ilha inteira. O giro corre sem parar do começo ao fim. */
export function tourPose(t: number, from: Pose, top: Pose): Pose {
  const close: Pose = { x: 0, z: 0, dist: Math.min(CLOSE.dist, top.dist), yaw: 0, tilt: CLOSE.tilt };
  const p = t < BEATS.rise ? mix(from, close, ease((t - BEATS.start) / (BEATS.centre - BEATS.start))) : mix(close, top, ease((t - BEATS.rise) / (BEATS.top - BEATS.rise)));
  p.yaw = from.yaw + (top.yaw - from.yaw) * ease((t - BEATS.start) / (BEATS.photo - BEATS.start));
  return p;
}

export class LevelMoment {
  /** Parado; à espera da peça pousar; passeio; foto sendo feita; parado no alto (a carta da era está aberta); de volta. */
  private phase: 'off' | 'wait' | 'tour' | 'print' | 'top' | 'back' = 'off';
  private t = 0;
  private calm = false;
  private info!: LevelInfo;
  private home!: Pose;
  private from!: Pose;
  private top!: Pose;
  private manual = 0;
  /** Peças de vila que ainda vão brilhar, da mais longe para a mais perto do Centro. */
  private glow: { x: number; z: number; d: number }[] = [];
  private released = false;
  private readonly el = document.createElement('div');

  constructor(private h: LevelMomentHost) {
    this.el.className = 'moment';
    this.el.hidden = true;
    document.body.appendChild(this.el);
    const hold = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const skip = (e: Event) => {
      hold(e);
      // Quem estava clicando depressa não pula o passeio sem querer.
      if (this.t > BEATS.start + 0.6) this.finish(null);
    };
    // Pula no clique, não ao encostar: o clique que vem depois do toque cairia na carta da era que acabou de abrir debaixo do dedo.
    this.el.addEventListener('pointerdown', hold);
    this.el.addEventListener('click', skip);
    this.el.addEventListener('wheel', skip, { passive: false });
    // A tecla que pulou, ainda apertada, repete: sem isto o Enter segurado escolhia a carta que acabou de abrir.
    let skipped = '';
    window.addEventListener('keyup', () => (skipped = ''), true);
    window.addEventListener('keydown', (e) => {
      if (e.repeat && e.key === skipped) return hold(e);
      // O que é do navegador (F5, F11, Tab, atalhos) segue com ele.
      if (this.flying && !this.calm && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(F\d+|Tab|Shift)$/.test(e.key)) {
        skipped = e.key;
        skip(e);
      }
    }, true);
  }

  /** A jogada subiu o nível: chame antes de a peça cair (a mudança do Centro espera a câmera). */
  begin(info: LevelInfo) {
    this.cancel();
    this.info = info;
    this.calm = this.h.world.reducedMotion;
    this.phase = 'wait';
    this.t = 0;
    this.released = this.calm;
    this.h.world.holdEra = !this.released;
  }

  /** Em que ponto o passeio está (gancho `__momento`). */
  get state() {
    return { phase: this.phase, t: this.t };
  }

  /** O passeio está na tela: a interface está escondida. */
  private get flying() {
    return this.phase === 'tour' || this.phase === 'print';
  }

  /** O passeio está na tela, ou para começar: as dicas e os cartões esperam. */
  get busy() {
    return this.phase === 'wait' || this.flying;
  }

  /** Uma jogada no meio de tudo: a câmera já volta a ser a de quem joga. Com `quiet` (desfazer) nada se abre: a virada deixou de existir. */
  settle(quiet = false) {
    if (this.flying) this.finish(null, quiet);
    if (this.phase === 'top' || this.phase === 'back') {
      this.phase = 'off';
      if (this.h.world.rig.manual === this.manual) this.aim(this.home);
    }
  }

  /** Partida trocada: some sem mexer na câmera nem abrir nada. */
  cancel() {
    if (this.flying) this.ui(false);
    this.phase = 'off';
    this.release();
  }

  step(dt: number) {
    if (this.phase === 'off') return;
    const { world, hud } = this.h, rig = world.rig;
    this.t += Math.min(dt, 0.1);
    if (this.phase === 'wait') {
      // Com "menos movimento" não há passeio: a onda e a fanfarra, e a foto dali mesmo.
      if (this.t < BEATS.start + (this.calm ? 0.6 : 0)) return;
      if (this.h.blocked()) return this.finish(null);
      // Um diálogo aberto no meio-tempo fica na frente: o passeio espera ele fechar, com o relógio parado.
      this.t = Math.min(this.t, BEATS.start + (this.calm ? 0.6 : 0));
      if (hud.modalOpen) return;
      this.start();
    }
    if (this.phase === 'tour' && !this.calm) {
      if (this.t >= BEATS.centre - 0.2 && !this.released) this.release();
      const wave = (this.t - BEATS.centre) * WAVE;
      while (this.glow.length && this.glow[this.glow.length - 1].d < wave) {
        const g = this.glow.pop()!;
        world.burst(g.x, g.z, 'sparkle', 9, 0.25);
      }
      this.put(tourPose(this.t, this.from, this.top));
    } else if (this.phase === 'top') {
      // As cartas saíram da frente (escolha ou Esc): a câmera volta.
      if (hud.modalOpen) return;
      this.phase = 'back';
      this.t = 0;
      this.from = this.pose();
      this.manual = rig.manual;
    } else if (this.phase === 'back') {
      if (rig.manual !== this.manual) this.phase = 'off';
      else if (this.t >= BACK) this.settle();
      else this.put(mix(this.from, this.home, ease(this.t / BACK)));
    }
  }

  /** Depois do quadro desenhado: no instante da foto, copia a tela (no mesmo quadro, porque o canvas não guarda a imagem). */
  shoot() {
    if (this.phase !== 'tour' || (!this.calm && this.t < BEATS.photo)) return;
    const src = this.h.canvas, k = Math.min(1, PHOTO_MAX / Math.max(src.width, src.height));
    const c = document.createElement('canvas');
    // A moldura do modo foto cobre a beirada da imagem; aqui o papel é maior que a foto, e a ilha enquadrada na tela inteira aparece inteira.
    const w = src.width * k, h = src.height * k, rim = Math.min(w, h) * 0.033;
    c.width = Math.round(w + 2 * rim);
    c.height = Math.round(h + 4 * rim);
    const win = frameLayout(c.width, c.height).window;
    const ctx = c.getContext('2d');
    if (!ctx) return this.finish(null);
    ctx.drawImage(src, win.x, win.y, win.w, win.h);
    // A foto demora uns décimos para ficar pronta: a tela espera parada no alto, e outra partida aberta nesse tempo a descarta.
    const info = this.info;
    this.phase = 'print';
    if (this.calm) this.ui(false);
    else this.el.classList.add('flash');
    void drawPhotoFrame(ctx, c.width, c.height, this.h.spec(info))
      .then(() => new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92)))
      .catch(() => null)
      .then((blob) => this.phase === 'print' && this.info === info && this.finish(blob));
  }

  /** A onda sai do Centro, os pássaros sobem e as casas brilham na ordem em que ela passa. */
  private release() {
    this.released = true;
    this.h.world.releaseEra();
    if (this.phase === 'tour' && !this.calm) {
      this.h.world.burst(0, 0, 'sparkle', 40, 0.4);
      this.h.world.flushBirds(0, 0);
    }
  }

  private start() {
    const { world, hud } = this.h, rig = world.rig;
    world.follow(null);
    this.manual = rig.manual;
    this.home = { x: rig.goal.x, z: rig.goal.z, dist: rig.goalDist, yaw: rig.goalYaw, tilt: rig.goalTilt };
    this.from = this.pose();
    this.phase = 'tour';
    this.ui(true);
    hud.say(`${this.info.title}. ${this.info.sub}`);
    if (this.calm) return;
    // A vista do alto: a ilha inteira, com a tela livre da interface, no giro em que o passeio acaba.
    rig.goalYaw = sweepTo(this.from.yaw);
    rig.goalTilt = rig.clampTilt(0);
    this.h.frame();
    this.top = { x: rig.goal.x, z: rig.goal.z, dist: rig.goalDist, yaw: rig.goalYaw, tilt: 0 };
    this.put(this.from);
    this.glow = this.info.village.map((p) => { const { x, z } = hexToWorld(p.q, p.r); return { x, z, d: Math.hypot(x, z) }; }).sort((a, b) => b.d - a.d);
    this.el.innerHTML = '<div><b></b><span></span><small>Clique para pular</small></div>';
    this.el.querySelector('b')!.textContent = this.info.title;
    this.el.querySelector('span')!.textContent = this.info.sub;
  }

  private finish(photo: Blob | null, quiet = false) {
    const flown = this.flying;
    this.release();
    if (flown) this.ui(false);
    // Sem passeio (diálogo na frente, "menos movimento") a câmera não saiu do lugar.
    this.phase = flown && !this.calm ? 'top' : 'off';
    if (!quiet) this.h.done(photo);
  }

  private ui(on: boolean) {
    const { world, hud } = this.h;
    // "Menos movimento": só o quadro da foto sai sem as casas vazias e o fantasma; a interface nem pisca.
    if (!this.calm) {
      this.el.hidden = !on;
      this.el.classList.remove('flash');
      document.body.classList.toggle('capture', on);
    }
    world.showSlots = !on;
    if (on) {
      hud.closeThemeMenu();
      this.h.clearHover();
      world.clearGhost();
      hud.confirm.hidden = true;
    } else this.h.updateGhost();
  }

  private pose(): Pose {
    const r = this.h.world.rig;
    return { x: r.target.x, z: r.target.z, dist: r.dist, yaw: r.yaw, tilt: r.tilt };
  }

  private aim(p: Pose) {
    const r = this.h.world.rig;
    r.goal.x = p.x;
    r.goal.z = p.z;
    r.goalDist = p.dist;
    r.goalYaw = p.yaw;
    r.goalTilt = p.tilt;
  }

  private put(p: Pose) {
    const r = this.h.world.rig;
    this.aim(p);
    r.target.x = p.x;
    r.target.z = p.z;
    r.dist = p.dist;
    r.yaw = p.yaw;
    r.tilt = p.tilt;
  }
}
