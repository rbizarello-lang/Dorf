import * as THREE from 'three/webgpu';
import { hexToWorld, worldToHex } from '../core/hex';
import type { PatchView, TerraView } from '../core/terra';
import type { Theme } from '../themes/types';
import type { CameraRig } from './cameraRig';
import type { Warp } from './fluid';
import { GROUND_EXTENT, GROUND_SIZE, groundMap } from './groundMap';
import { LandTrace, type TraceWorld } from './landTrace';
import type { LiveTile } from './liveTile';
import { tc } from './tileBuilder';

// O contorno das manchas da Terra contínua no fantasma e o efeito do pouso que fecha uma mancha, tirados do world.ts (ponto 7 da auditoria):
// o `World` cria a classe e a chama; o que ela lê dele chega pelo `TerraTraceHost`. As fitas e os discos são do `landTrace.ts`.

const tmpTop = new THREE.Vector3();
const tmpGoal = new THREE.Vector3();

/** O que o contorno e o pouso leem e pedem ao `World`. */
export interface TerraTraceHost {
  readonly theme: Theme;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly rig: CameraRig;
  /** Encaixe fluido (`?fluido`): o deslocamento do desenho; nulo = hexágonos de sempre. */
  readonly warp: Warp | null;
  readonly reducedMotion: boolean;
  /** O fantasma, a casa dele, quando chegou lá (relógio real), para onde vai e quanto precisa parado (ms). */
  readonly ghost: LiveTile | null;
  readonly ghostCell: { q: number; r: number } | null;
  readonly ghostSince: number;
  readonly ghostTarget: THREE.Vector3;
  readonly settleMs: number;
  heightOf(q: number, r: number): number;
  burst(x: number, z: number, kind: 'dust' | 'sparkle', n: number, y?: number, lift?: number): void;
  /** A onda que faz o chão respirar (`age` > 0: já começada). */
  ripple(x: number, z: number, strength?: number, age?: number): void;
}

export class TerraTrace {
  /** O fantasma que mostra a paisagem (contorno da mancha, bordas abertas, laço que fecha, umidade) e o laço do pouso. */
  private readonly trace = new LandTrace();
  /** A vista da jogada do fantasma, à espera do atraso de ~120 ms, e a casa (e giro) a que pertence; `traceShown` = já montada. */
  private traceWant: { view: TerraView; q: number; r: number; rot: number } | null = null;
  private traceShown = false;
  private traceErr = '';

  constructor(private readonly h: TerraTraceHost) {}

  /** As malhas (fitas e discos), que o `World` põe na cena. */
  get group() {
    return this.trace.group;
  }

  /**
   * Terra contínua: a vista da jogada do fantasma (de `Game.terraView`), ou null. Só é desenhada depois que o fantasma para na casa
   * (`GhostLayer.SETTLE_MS`, o mesmo atraso do campo do chão): uma varredura rápida do mouse não monta nada.
   */
  setTerraView(view: TerraView | null, q = 0, r = 0, rot = 0) {
    const same = this.traceWant && view && this.traceWant.q === q && this.traceWant.r === r && this.traceWant.rot === rot;
    if (same) return;
    if (this.traceShown) this.trace.hide();
    this.traceShown = false;
    this.traceWant = view ? { view, q, r, rot } : null;
  }

  /** Depuração (`window.__trace`): o fantasma da paisagem (quer, mostra, tempo parado) e o que a malha tem. */
  traceInfo() {
    return { want: !!this.traceWant, shown: this.traceShown, ghostOn: !!this.h.ghost?.group.visible, cell: this.h.ghostCell ? [this.h.ghostCell.q, this.h.ghostCell.r] : null, wantCell: this.traceWant ? [this.traceWant.q, this.traceWant.r] : null, settledMs: Math.round(performance.now() - this.h.ghostSince), err: this.traceErr, ticks: this.traceTicks, ...this.trace.stats };
  }

  /** Opção: o contorno do grupo de uma missão (de `Board.groupView`) no chão, por 8 s. */
  showQuestTrace(view: PatchView) {
    this.trace.showQuest(view, this.traceTint(), this.traceWorld());
  }

  /** O mundo visto pelas fitas: o deslocamento do desenho fluido, a altura do chão lida do mapa do chão (já com o fantasma) e a da casa. */
  private traceWorld(): TraceWorld {
    const out: [number, number] = [0, 0];
    const texel = (GROUND_EXTENT * 2) / GROUND_SIZE;
    return {
      warp: (x, z) => (this.h.warp ? this.h.warp.at(x, z, out) : [0, 0]),
      ground: (x, z) => {
        const u = Math.round((x + GROUND_EXTENT) / texel - 0.5), v = Math.round((z + GROUND_EXTENT) / texel - 0.5);
        if (u < 1 || v < 1 || u >= GROUND_SIZE - 1 || v >= GROUND_SIZE - 1) return NaN;
        // O maior dos vizinhos em cruz: a encosta sobe até um texel (0,1) de distância, e a fita não pode afundar nela.
        const i = v * GROUND_SIZE + u;
        let y = -Infinity;
        for (const k of [i, i - 1, i + 1, i - GROUND_SIZE, i + GROUND_SIZE]) {
          const h = THREE.DataUtils.fromHalfFloat(groundMap.relief[k]);
          if (h > y && h > -0.1) y = h;
        }
        return y === -Infinity ? THREE.DataUtils.fromHalfFloat(groundMap.relief[i]) : y;
      },
      levelAt: (x, z) => {
        const [q, r] = worldToHex(x, z);
        return this.h.heightOf(q, r);
      },
    };
  }

  private traceTint(): THREE.Color[] {
    return this.h.theme.terrainColors.slice(0, 4).map((c) => tc(c));
  }

  /** Cada quadro: monta a vista do fantasma quando ele parou, e anda o laço dourado e a peça que volta à pilha do pouso. */
  private traceTicks = 0;
  stepTrace(dt: number) {
    this.traceTicks++;
    const w = this.traceWant;
    if (w && !this.traceShown && this.h.ghost?.group.visible && this.h.ghostCell && this.h.ghostCell.q === w.q && this.h.ghostCell.r === w.r && performance.now() - this.h.ghostSince >= this.h.settleMs) {
      const c = hexToWorld(w.q, w.r);
      this.traceShown = true;
      try {
        const [fx, fz] = this.h.warp ? this.h.warp.at(c.x, c.z, [0, 0]) : [0, 0];
        const cx = c.x + fx, cz = c.z + fz;
        // O chão do mapa foi estampado na altura da casa; o fantasma está em `ghostTarget.y` (flutua e, com relevo por peça, tem o nível próprio).
        const float = Math.max(0, this.h.ghostTarget.y - this.h.heightOf(w.q, w.r));
        const INR = Math.sqrt(3) / 2;
        const tw = this.traceWorld();
        // O fantasma flutua sobre a casa: o contorno que passa por ela sobe junto (a borda do hexágono desce em suave).
        tw.lift = (x, z) => {
          let h = 0;
          for (let k = 0; k < 6; k++) h = Math.max(h, (x - cx) * Math.cos(Math.PI / 6 + (Math.PI / 3) * k) + (z - cz) * Math.sin(Math.PI / 6 + (Math.PI / 3) * k));
          return float * (1 - THREE.MathUtils.smoothstep(h, INR + 0.04, INR + 0.22));
        };
        this.trace.show(w.view, this.traceTint(), tw, c.x, c.z);
      } catch (e) {
        this.traceErr = String(e);
      }
    }
    const age = this.trace.busy ? this.trace.step(dt, this.traceTint(), this.traceWorld()) : null;
    this.stepLandFx(dt, age);
  }

  /** Depuração (`window.__pouso(idade)`): o pouso que fecha uma mancha na idade dada (s): laço, ondulação do chão e peça que sobe, sem esperar o relógio. */
  seekLand(age: number) {
    if (!this.trace.seek(age, this.traceTint(), this.traceWorld())) return false;
    const L = this.landFx;
    L.rippled = false;
    L.burst = false;
    L.t = -1;
    this.stepLandFx(0, age);
    if (L.burst) {
      L.t = Math.max(0, age - 0.9);
      this.stepLandFx(0, age);
    }
    const c = this.trace.fxCenter();
    if (c && age >= 0.45) {
      const [dx, dz] = this.traceWorld().warp(c.x, c.z);
      this.h.ripple(c.x + dx, c.z + dz, 1.3, age - 0.45);
    }
    return true;
  }

  /** O pouso que fecha uma mancha: o chão respira (a onda de sempre) quando o laço está na metade, e a peça sobe da mancha para a pilha. */
  private landFx = { rippled: false, burst: false, tile: null as THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicNodeMaterial> | null, t: -1, from: new THREE.Vector3() };
  private stepLandFx(dt: number, age: number | null) {
    const L = this.landFx;
    const c = age !== null ? this.trace.fxCenter() : null;
    if (age !== null && c) {
      const tw = this.traceWorld();
      const [dx, dz] = tw.warp(c.x, c.z);
      if (!L.rippled && age >= 0.45) {
        L.rippled = true;
        this.h.ripple(c.x + dx, c.z + dz, 1.3);
      }
      if (!L.burst && age >= 0.9) {
        L.burst = true;
        this.h.burst(c.x + dx, c.z + dz, 'sparkle', 28, 0.2);
        let y = tw.ground(c.x + dx, c.z + dz);
        if (!(y > -0.1)) y = tw.levelAt(c.x, c.z);
        L.from.set(c.x + dx, y + 0.2, c.z + dz);
        L.t = 0;
        if (!L.tile) {
          const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
          L.tile = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.09, 6).rotateY(Math.PI / 6), m);
          L.tile.renderOrder = 4;
          L.tile.frustumCulled = false;
          this.h.scene.add(L.tile);
        }
        L.tile.material.color.set('#ffcf5a').lerp(tc(this.h.theme.sparkle), 0.25).multiplyScalar(0.8);
      }
    } else if (age === null && (L.rippled || L.burst)) {
      L.rippled = false;
      L.burst = false;
    }
    const tile = L.tile;
    if (!tile) return;
    if (L.t < 0) {
      tile.visible = false;
      return;
    }
    L.t += dt;
    const D = 1.6;
    const u = L.t / D;
    if (u >= 1) {
      L.t = -1;
      tile.visible = false;
      return;
    }
    // Sobe da mancha e vai para o canto da tela onde fica a pilha (o ponto sai da câmera, então vale no jogo e no vídeo).
    const up = 1 - Math.pow(1 - Math.min(1, u / 0.3), 3);
    const fly = THREE.MathUtils.smoothstep(u, 0.3, 1);
    const top = tmpTop.copy(L.from);
    top.y += 1.4 * up;
    const goal = tmpGoal.set(0.74, -0.62, 0.5).unproject(this.h.camera).sub(this.h.camera.position).normalize().multiplyScalar(this.h.rig.eye * 0.85).add(this.h.camera.position);
    tile.position.lerpVectors(top, goal, fly);
    tile.position.y += Math.sin(fly * Math.PI) * 0.6;
    tile.scale.setScalar(1 - 0.7 * fly);
    tile.rotation.y = fly * 2.2;
    tile.visible = true;
    tile.material.opacity = 0.9 * (1 - THREE.MathUtils.smoothstep(u, 0.82, 1));
  }

  /** Terra contínua: o laço dourado corre pelo contorno das manchas que a jogada fechou, o chão respira e uma peça sobe para a pilha. */
  landClosed(views: readonly PatchView[]) {
    if (!views.length || this.h.reducedMotion) return;
    this.landFx.rippled = false;
    this.landFx.burst = false;
    this.landFx.t = -1;
    // Espera a peça cair (o campo dela ainda não está no mapa do chão) para o laço acompanhar o chão de verdade.
    this.trace.play(views, 0.5);
  }
}
