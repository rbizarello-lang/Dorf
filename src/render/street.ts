import * as THREE from 'three/webgpu';
import { Fn, If, cameraPosition, cross, dot, exp, float, floor, fract, hash, length, max, mix, normalize, positionWorld, pow, sin, smoothstep, step, texture, uniform, vec2, vec3 } from 'three/tsl';
import { A } from './atmosphere';
import { auroraSky } from './aurora';
import { U, noiseTex } from './materials';
import { STREET_REAL } from './streetDetail';

/**
 * Passeio na rua: a câmera desce do tabuleiro para a altura dos olhos e quem joga anda pela paisagem que montou.
 * Só aparência: nada vai no save, nem muda peça ou ponto. A descida funde a câmera de mapa com a do chão (`mix`, 0 a 1), e com ela a
 * lente, a névoa, o traço de tinta e o céu, que a vista de mapa não tem.
 */
const EYE = 0.105;
/** Plano próximo na rua e no mapa: o canto da tela larga (21:9) ainda fica dentro da folga do corpo até a parede (`CLEAR`, `walkGrid.ts`). */
export const NEAR = { street: 0.011, map: 0.1 };
export const FOV_STREET = 58;
const SPEED = 0.34, RUN = 2.4, DESCENT = 2.6;
/** Chão andado entre dois passos (o som deles). */
const STRIDE = 0.15;
/** Desvios (rad) que o passo tenta quando a parede está à frente. */
const SLIDE = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35];

export interface StreetHost {
  /** Cota do chão desenhado no ponto do mundo. */
  ground(x: number, z: number): number;
  /** O ponto dá passagem (sem casa, tronco, água funda ou borda do mapa)? */
  open(x: number, z: number): boolean;
}

export const STREET = {
  mix: uniform(0),
  /** Quanto da camada realista aparece (relva, tamanhos, chão e paredes de perto): entra no fim da descida. */
  real: STREET_REAL,
  zenith: uniform(new THREE.Color('#4f86c6')),
  /** Quão baixo está o sol (0 = dia alto, 1 = perto do horizonte): a cor do poente no céu. */
  low: uniform(0),
};

/** O alto do céu de dia, com o sol baixo e à noite. */
const ZENITH = { day: new THREE.Color('#3f7cc4'), low: new THREE.Color('#5a6a9c'), night: new THREE.Color('#0a1230') };
/** Raio da lua (rad): três vezes a de verdade, que na tela teria poucos pixels. */
const MOON = 0.034;

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const posA = new THREE.Vector3(), look = new THREE.Vector3();

export class StreetView {
  on = false;
  t = 0;
  x = 0;
  z = 0;
  y = 0;
  yaw = 0;
  /** Um pé tocou o chão. */
  onStep: ((run: boolean) => void) | null = null;
  private sinceStep = 0;
  /** O lado do último desvio, para não tremer entre os dois. */
  private lean = 1;
  /** O ponto clicado, enquanto se anda até ele. */
  private goal: { x: number; z: number } | null = null;
  grass: THREE.InstancedMesh | null = null;
  pitch = 0;
  /** Comandos do quadro: frente, lado, giro (-1 a 1) e corrida. */
  readonly input = { ahead: 0, side: 0, turn: 0, run: false };
  readonly sky: THREE.Mesh;

  constructor(private h: StreetHost) {
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
    mat.colorNode = Fn(() => {
      const d = normalize(positionWorld.sub(cameraPosition)).toVar();
      const h = max(d.y, 0), day = float(1).sub(U.night);
      const base = mix(A.bg, STREET.zenith, pow(h, 0.55).mul(0.92)).toVar();
      const sunDot = max(dot(d, U.sunDir), 0).toVar();
      // Sol baixo: o horizonte do lado dele acende, e o brilho sobe um pouco pelo céu.
      const toward = max(dot(normalize(d.xz), normalize(U.sunDir.xz)), 0).pow(3);
      base.addAssign(vec3(0.95, 0.42, 0.16).mul(h.mul(-5.5).exp().mul(toward.mul(0.55).add(0.08)).mul(STREET.low).mul(day)));
      // Nuvens: duas oitavas do ruído do vento projetadas num teto plano; somem no horizonte.
      const p = d.xz.div(max(d.y.add(0.12), 0.05));
      const drift = U.windDrift.mul(0.0016);
      const n = texture(noiseTex, p.mul(0.09).sub(drift)).a.mul(0.62).add(texture(noiseTex, p.mul(0.27).sub(drift.mul(1.7)).add(vec2(0.3, 0.7))).a.mul(0.38)).toVar();
      const cloud = smoothstep(0.5, 0.74, n).mul(smoothstep(0.04, 0.3, d.y)).toVar();
      // Noite: estrelas de dois tamanhos, a faixa da Via Láctea e a lua, do lado de onde vem o luar das casas.
      If(U.night.greaterThan(0.05), () => {
        const clear = float(1).sub(cloud).mul(smoothstep(0.35, 0.95, U.night)).toVar();
        const band = exp(dot(d, vec3(0.53, 0.42, -0.736)).mul(3.4).pow(2).negate()).mul(texture(noiseTex, d.xz.mul(0.42).add(d.y.mul(0.31))).g.mul(1.5).sub(0.35).max(0)).toVar();
        const up = smoothstep(0.02, 0.32, d.y);
        for (const [scale, rare, size] of [[46, 0.9, 0.15], [88, 0.86, 0.17]] as const) {
          const q = d.mul(scale).add(100), c = floor(q);
          const r1 = hash(c.x.add(c.y.mul(199)).add(c.z.mul(39601))), r2 = hash(r1.mul(9973).add(9));
          const spot = smoothstep(size, size * 0.25, length(fract(q).sub(0.5).add(vec3(r1, r2, r1).sub(0.5).mul(0.5)))).mul(step(float(rare).sub(band.mul(0.3)), r2));
          const twinkle = sin(U.time.mul(r1.mul(0.9).add(0.35)).add(r2.mul(44))).mul(0.2).add(0.8);
          base.addAssign(mix(vec3(0.72, 0.82, 1), vec3(1, 0.88, 0.72), r1).mul(spot.mul(twinkle).mul(r1.mul(0.9).add(0.35)).mul(up).mul(clear)));
        }
        base.addAssign(vec3(0.3, 0.36, 0.52).mul(band.mul(0.13).mul(up).mul(clear)));
        const right = normalize(cross(U.sunDir, vec3(0, 1, 0))), above = cross(right, U.sunDir);
        const m = vec2(dot(d, right), dot(d, above)).div(MOON).toVar(), r = length(m).toVar();
        const disc = float(1).sub(smoothstep(0.95, 1.03, r)).mul(step(0, dot(d, U.sunDir)));
        const ball = float(1).sub(r.mul(r)).max(0).sqrt();
        const phase = smoothstep(-0.12, 0.3, m.x.mul(0.75).add(ball.mul(0.62)));
        const seas = smoothstep(0.42, 0.62, texture(noiseTex, m.mul(0.13).add(vec2(0.41, 0.17))).g).mul(0.26);
        const shown = smoothstep(0.55, 0.95, U.night);
        base.assign(mix(base, vec3(0.93, 0.95, 1).mul(float(1).sub(seas)).mul(phase.mul(0.94).add(0.06)), disc.mul(shown)));
        base.addAssign(vec3(0.42, 0.5, 0.7).mul(exp(r.mul(-0.34)).mul(0.3).mul(shown).mul(float(1).sub(disc)).mul(step(0, dot(d, U.sunDir)))));
      });
      // Aurora boreal (Theme.skyFx): aqui, atrás das casas; a cúpula do mapa se apaga na mesma medida (`AURORA_DOME`).
      If(U.aurora.greaterThan(1e-3), () => {
        base.addAssign(auroraSky(d).mul(float(1).sub(cloud.mul(0.6))));
      });
      // De dia a nuvem é clara em cima e azulada na barriga, com o sol baixo ela pega a cor dele; à noite é um véu na cor do céu.
      const lit = mix(vec3(0.72, 0.77, 0.86), vec3(1, 0.99, 0.96), smoothstep(0.5, 0.95, n.oneMinus().mul(1.6))).mul(mix(vec3(1), vec3(1.05, 0.78, 0.6), STREET.low.mul(0.75)));
      const veil = mix(base, mix(A.bg, U.fillSky, 0.12).mul(1.25), 0.72);
      const col = mix(base, mix(mix(base, lit, 0.88), veil, smoothstep(0.2, 0.8, U.night)), cloud)
        .add(vec3(1, 0.86, 0.62).mul(sunDot.pow(900).mul(2.2).add(sunDot.pow(14).mul(0.14))).mul(day).mul(float(1).sub(cloud.mul(0.6))));
      return mix(A.bg, col, STREET.mix.mul(smoothstep(-0.02, 0.05, d.y)));
    })();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), mat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.sky.visible = false;
  }

  get active() { return this.t > 0; }

  /** O céu segue a hora do jogo: `sunY` = seno da altura do sol. */
  light(night: number, sunY: number, hemi: THREE.Color) {
    STREET.low.value = THREE.MathUtils.clamp((0.62 - sunY) / 0.24, 0, 1);
    STREET.zenith.value.copy(ZENITH.day).lerp(hemi, 0.18).lerp(ZENITH.low, STREET.low.value * 0.8).lerp(ZENITH.night, night);
  }

  enter(x: number, z: number, yaw: number) {
    this.on = true;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.pitch = 0.02;
    this.y = this.h.ground(x, z);
    this.goal = null;
  }

  leave() {
    this.on = false;
    this.halt();
  }

  /** Para onde está (a foto, a saída). */
  halt() {
    this.goal = null;
    Object.assign(this.input, { ahead: 0, side: 0, turn: 0, run: false });
  }

  /** Anda até onde o raio da câmera toca o chão (o clique), se for perto e não no céu. */
  aim(from: THREE.Vector3, dir: THREE.Vector3) {
    for (let d = 0.05; d < 7; d += 0.04) {
      const x = from.x + dir.x * d, z = from.z + dir.z * d;
      if (from.y + dir.y * d > this.h.ground(x, z)) continue;
      this.goal = { x, z };
      return true;
    }
    return false;
  }

  turn(dx: number, dy: number) {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -0.9, 0.9);
  }

  /** Anda e funde a câmera; `snap` = sem animação de descida. Devolve a mistura já suavizada. */
  step(dt: number, camera: THREE.PerspectiveCamera, fov: number, snap: boolean): number {
    this.t = THREE.MathUtils.clamp(this.t + (snap ? 1 : dt / DESCENT) * (this.on ? 1 : -1), 0, 1);
    const k = ease(this.t);
    STREET.mix.value = k;
    STREET.real.value = THREE.MathUtils.smoothstep(k, 0.55, 1);
    this.sky.visible = k > 0;
    if (this.grass) this.grass.visible = STREET.real.value > 0;
    if (!k) {
      if (camera.fov !== fov || camera.near !== NEAR.map) {
        camera.fov = fov;
        camera.near = NEAR.map;
        camera.updateProjectionMatrix();
      }
      return 0;
    }
    if (this.on && this.t === 1) this.walk(dt);
    posA.copy(camera.position);
    camera.getWorldDirection(look);
    const yawA = Math.atan2(-look.x, -look.z), pitchA = Math.asin(THREE.MathUtils.clamp(look.y, -1, 1));
    // Giro e inclinação em separado, pelo caminho curto: a rotação direta entre as duas poses deitava o horizonte.
    const turn = Math.atan2(Math.sin(this.yaw - yawA), Math.cos(this.yaw - yawA));
    camera.position.set(THREE.MathUtils.lerp(posA.x, this.x, k), THREE.MathUtils.lerp(posA.y, this.y + EYE, k * k * (3 - 2 * k)), THREE.MathUtils.lerp(posA.z, this.z, k));
    camera.rotation.set(THREE.MathUtils.lerp(pitchA, this.pitch, k * k), yawA + turn * k, 0, 'YXZ');
    camera.fov = THREE.MathUtils.lerp(fov, FOV_STREET, k);
    camera.near = NEAR.map * (NEAR.street / NEAR.map) ** k;
    camera.updateProjectionMatrix();
    this.sky.position.copy(camera.position);
    return k;
  }

  private walk(dt: number) {
    const { turn, run } = this.input;
    let { ahead, side } = this.input;
    this.yaw -= turn * dt * 1.5;
    if (ahead || side) this.goal = null;
    const x0 = this.x, z0 = this.z, to = this.goal;
    if (to) {
      const dx = to.x - x0, dz = to.z - z0, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      ahead = -dx * sin - dz * cos;
      side = dx * cos - dz * sin;
    }
    const s = Math.min(SPEED * (run ? RUN : 1) * dt, to ? Math.hypot(ahead, side) : Infinity), sx = -Math.sin(this.yaw), sz = -Math.cos(this.yaw);
    if (ahead || side) {
      // Desliza pela parede: tenta o rumo pedido e depois desvios cada vez maiores, mais devagar, começando pelo lado do último.
      const n = Math.hypot(ahead, side), dx = ((sx * ahead - sz * side) / n) * s, dz = ((sz * ahead + sx * side) / n) * s;
      for (const a of SLIDE) {
        const t = a * this.lean, c = Math.cos(t), e = Math.sin(t), x = x0 + (dx * c - dz * e) * c, z = z0 + (dx * e + dz * c) * c;
        if (!this.h.open(x, z)) continue;
        this.x = x;
        this.z = z;
        if (t) this.lean = Math.sign(t);
        break;
      }
    }
    const moved = Math.hypot(this.x - x0, this.z - z0);
    // Chegou, ou a parede segurou: o clique acaba ali.
    if (to && (Math.hypot(to.x - this.x, to.z - this.z) < 0.04 || moved < s * 0.2)) this.goal = null;
    if ((this.sinceStep += moved) > STRIDE * (run ? 1.7 : 1)) {
      this.sinceStep = 0;
      this.onStep?.(run);
    }
    this.y += (this.h.ground(this.x, this.z) - this.y) * (1 - Math.exp(-dt * 10));
  }
}
