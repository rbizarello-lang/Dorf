import * as THREE from 'three/webgpu';

/** Inclinação permitida (radianos acima do chão): de quase rasante, com o horizonte, à vista de mapa. */
export const PITCH_MIN = 0.31;
export const PITCH_MAX = 1.31;

/**
 * Lente: campo de visão vertical em graus. `LENS` encurta a distância real da câmera para que
 * cada valor de `dist` enquadre o mesmo pedaço do chão que enquadrava com a lente antiga de 32°;
 * a lente mais aberta dá perspectiva (o perto fica maior que o longe) e tira o achatado.
 */
export const FOV = 40;
const lensOf = (fov: number) => Math.tan((32 / 2) * THREE.MathUtils.DEG2RAD) / Math.tan((fov / 2) * THREE.MathUtils.DEG2RAD);
/** Lente de maquete (estudo de miniatura, `?miniatura=lente`): campo mais fechado, a câmera recua e a perspectiva achata como numa foto de longe. */
export const FOV_MAQUETE = 30;

/** Giro inicial da câmera (a luz de diorama põe o sol em relação a ele). */
export const START_YAW = 0.55;

/** Câmera orbital suave: alvo no chão, distância, giro e inclinação com amortecimento. */
export class CameraRig {
  readonly target = new THREE.Vector3();
  readonly goal = new THREE.Vector3();
  yaw = START_YAW;
  goalYaw = START_YAW;
  dist = 8.5;
  goalDist = 8.5;
  readonly minDist = 3.2;
  readonly maxDist = 46;
  bounds = 6;
  /** Ajuste de inclinação de quem joga, somado à curva do zoom (radianos). */
  tilt = 0;
  goalTilt = 0;
  /** Sem amortecimento: a câmera chega no mesmo quadro (opção "menos movimento"). */
  snap = false;

  /**
   * Ângulo acima do chão. A curva do zoom fica baixa como no Dorfromantik: 32° de perto, ~38° no
   * zoom inicial e no máximo 50° de longe; a vista de mapa fica com quem inclina.
   */
  pitch() {
    return THREE.MathUtils.clamp(this.basePitch(this.dist) + this.tilt, PITCH_MIN, PITCH_MAX);
  }

  basePitch(dist: number) {
    const t = (dist - this.minDist) / (this.maxDist - this.minDist);
    return THREE.MathUtils.lerp(0.56, 0.87, Math.sqrt(THREE.MathUtils.clamp(t, 0, 1)));
  }

  /** Distância real da câmera ao alvo (a lente mais aberta chega mais perto). */
  get eye() {
    return this.dist * this.lens;
  }

  /** Campo de visão vertical em graus (padrão `FOV`); quem troca também põe o mesmo valor na câmera. */
  private lens = lensOf(FOV);
  setFov(fov: number) {
    this.lens = lensOf(fov);
  }

  /** No relevo a altura segue o terreno sob o foco, independentemente da meta de navegação. */
  moving(height = this.goal.y) {
    const dx = this.target.x - this.goal.x, dy = this.target.y - height, dz = this.target.z - this.goal.z;
    return dx*dx + dy*dy + dz*dz > 1e-6 || Math.abs(this.goalYaw - this.yaw) > 1e-3 ||
      Math.abs(this.goalDist - this.dist) > 1e-3 || Math.abs(this.goalTilt - this.tilt) > 1e-3;
  }

  update(dt: number) {
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 9);
    this.target.lerp(this.goal, k);
    this.yaw += (this.goalYaw - this.yaw) * k;
    this.dist += (this.goalDist - this.dist) * k;
    this.tilt += (this.goalTilt - this.tilt) * k;
  }

  apply(camera: THREE.PerspectiveCamera) {
    const p = this.pitch();
    const e = this.eye;
    const c = Math.cos(p) * e;
    camera.position.set(this.target.x + Math.sin(this.yaw) * c, this.target.y + Math.sin(p) * e, this.target.z + Math.cos(this.yaw) * c);
    camera.lookAt(this.target);
  }

  /** Conta os gestos de quem joga (pan, zoom, giro, inclinação): a câmera que acompanha a ilha dá trégua depois de cada um. */
  manual = 0;

  panWorld(dx: number, dz: number, immediate = false) {
    this.manual++;
    this.goal.x += dx;
    this.goal.z += dz;
    this.clamp();
    if (immediate) this.target.copy(this.goal);
  }

  /** Pan relativo à tela (teclado): dx para a direita, dy para frente. */
  panScreen(dx: number, dy: number) {
    const s = this.dist * 0.08;
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    this.panWorld((rx * dx + fx * dy) * s, (rz * dx + fz * dy) * s);
  }

  zoom(factor: number) {
    this.manual++;
    // O enquadramento em retrato pode passar do teto (`NARROW_MAX_DIST`): dali o zoom só aproxima, sem pulo.
    this.goalDist = THREE.MathUtils.clamp(this.goalDist * factor, this.minDist, Math.max(this.maxDist, this.goalDist));
  }

  rotate(d: number) {
    this.manual++;
    this.goalYaw += d;
  }

  /**
   * Giro e zoom na hora, com o mapa preso aos dedos (`panWorld` com `immediate` faz o mesmo no arraste). Parte de onde a câmera está,
   * e não da meta: um enquadramento a meio caminho para ali, em vez de pular para o fim.
   */
  hold(turn: number, factor: number) {
    this.goal.x = this.target.x;
    this.goal.z = this.target.z;
    this.goalDist = this.dist;
    this.goalYaw = this.yaw;
    this.rotate(turn);
    this.zoom(factor);
    this.yaw = this.goalYaw;
    this.dist = this.goalDist;
  }

  /** Inclina (positivo sobe para a vista de mapa). O ajuste fica preso à faixa em toda distância. */
  incline(d: number) {
    this.manual++;
    this.goalTilt = this.clampTilt(this.goalTilt + d);
  }

  /** Prende o ajuste para que a inclinação final caiba na faixa no zoom de destino. */
  clampTilt(tilt: number) {
    const b = this.basePitch(this.goalDist);
    return THREE.MathUtils.clamp(tilt, PITCH_MIN - b, PITCH_MAX - b);
  }

  private clamp() {
    const r = Math.hypot(this.goal.x, this.goal.z);
    const max = this.bounds + 4;
    if (r > max) this.goal.multiplyScalar(max / r);
  }
}
