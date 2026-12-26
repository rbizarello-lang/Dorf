import * as THREE from 'three/webgpu';
import { Fn, abs, cameraPosition, float, max, mix, normalize, positionWorld, pow, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import { A } from './atmosphere';
import { U, noiseTex } from './materials';

/**
 * Passeio na rua: a câmera desce do tabuleiro para a altura dos olhos e quem joga anda pela paisagem que montou.
 * Só aparência: nada vai no save, nem muda peça ou ponto. A descida funde a câmera de mapa com a do chão (`mix`, 0 a 1), e com ela a
 * lente, a névoa, o traço de tinta e o céu, que a vista de mapa não tem.
 */
const EYE = 0.13;
const FOV_STREET = 58, SPEED = 0.34, RUN = 2.4, DESCENT = 2.6;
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
  real: uniform(0),
  zenith: uniform(new THREE.Color('#4f86c6')),
};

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
      const d = normalize(positionWorld.sub(cameraPosition));
      const h = max(d.y, 0);
      const base = mix(A.bg, STREET.zenith, pow(h, 0.55).mul(0.92));
      // Nuvens: duas oitavas do ruído do vento projetadas num teto plano; somem no horizonte.
      const p = d.xz.div(max(d.y.add(0.12), 0.05));
      const drift = U.windDrift.mul(0.0016);
      const n = texture(noiseTex, p.mul(0.09).sub(drift)).a.mul(0.62).add(texture(noiseTex, p.mul(0.27).sub(drift.mul(1.7)).add(vec2(0.3, 0.7))).a.mul(0.38));
      const cloud = smoothstep(0.5, 0.74, n).mul(smoothstep(0.04, 0.3, d.y)).mul(float(1).sub(U.night.mul(0.75)));
      const lit = mix(vec3(0.72, 0.77, 0.86), vec3(1, 0.99, 0.96), smoothstep(0.5, 0.95, n.oneMinus().mul(1.6)));
      const sun = max(d.dot(U.sunDir), 0);
      const col = mix(base, mix(base, lit, 0.88), cloud).add(vec3(1, 0.86, 0.62).mul(sun.pow(420).mul(3).add(sun.pow(12).mul(0.16))).mul(float(1).sub(U.night)));
      return mix(A.bg, col, STREET.mix.mul(smoothstep(-0.02, 0.05, abs(d.y).mul(d.y.sign()))));
    })();
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), mat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.sky.visible = false;
  }

  get active() { return this.t > 0; }

  enter(x: number, z: number, yaw: number) {
    this.on = true;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.pitch = 0.02;
    this.y = this.h.ground(x, z);
    this.goal = null;
  }

  leave() { this.on = false; }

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
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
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
