import * as THREE from 'three/webgpu';
import type { Board, PlaceResult, Placed } from '../core/board';
import { isTopLevel } from '../core/levels';
import type { PatchView } from '../core/terra';
import { DIRS, HEX_R, hexToWorld, hkey, opposite, worldToHex } from '../core/hex';
import { seasonIndex } from '../core/worldRhythm';
import { T } from '../core/tiles';
import type { Theme } from '../themes/types';
import type { CameraRig } from './cameraRig';
import type { Chunk, WaterRange } from './chunk';
import type { FallLayer } from './falls';
import type { Soil, Sprites } from './fx';
import { soilDust } from './boardClarity';
import type { HarborLayer } from './harbors';
import type { Lib } from './lib';
import type { Life } from './life';
import { U } from './materials';
import { FALL_D } from './relief';
import { CHIM } from './chimneys';
import { TILE_T, WATER_Y, tc } from './tileBuilder';

// Os efeitos de uma jogada no mapa e as partículas que o mundo solta sozinho (anéis, fios do encaixe, nascentes, névoa das quedas e
// fumaça), tirados do world.ts (ponto 7 da auditoria): o `World` cria a classe e a chama; o que ela lê dele chega pelo `PlaceEffectsHost`.
// O instante em que saem (`World.placeFx`, o contato da queda) continua no `World`.

/** Realce do encaixe ligado (padrão); `?realce=0` o desliga, para capturas antes e depois com o mesmo build. */
let seamOff = false;
export const setSeamOff = (on: boolean) => {
  seamOff = on;
};
/** O material dos anéis e dos fios de luz: cada malha tem o seu (a cor e a força mudam), todos com o mesmo programa. */
const glowMaterial = () => new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
const WHITE_C = new THREE.Color('#ffffff');

/** O que os efeitos leem e pedem ao `World`. */
export interface PlaceEffectsHost {
  readonly theme: Theme;
  readonly scene: THREE.Scene;
  readonly board: Board | null;
  readonly reducedMotion: boolean;
  readonly sprites: Sprites;
  readonly life: Life;
  readonly harbors: HarborLayer | null;
  readonly falls: FallLayer;
  readonly rig: CameraRig;
  readonly lib: Lib;
  readonly waterColor: THREE.Color;
  /** Chaminés (x, y, z, casa, altura da casa) das peças assentadas. */
  readonly chimneys: number[];
  /** Encostas: casas ainda por refazer, e a faixa da água de cada peça assentada (a carga das entregas sai da água pronta). */
  readonly hillQueue: number[];
  readonly waterSlots: ReadonlyMap<number, WaterRange & { chunk: Chunk }>;
  /** A cor do pó em cada ponto (`null` = água ou barro). */
  readonly soil: Soil;
  /** Lê a água da peça `key` na forma final, com a obra dela em curso ou não. */
  wholeWater<R>(key: number, read: () => R): R;
  heightAt(x: number, z: number): number;
  riseAt(x: number, z: number): number;
  /** O ponto já com o deslocamento do desenho fluido. */
  fl(x: number, z: number): { x: number; z: number };
  ripple(x: number, z: number, strength?: number): void;
  levelUp(level: number): void;
  /** Terra contínua: o laço do pouso nas manchas que a jogada fechou (`terraTrace.ts`). */
  landClosed(views: readonly PatchView[]): void;
}

export class PlaceEffects {
  /** Anéis dourados que se abrem em volta da peça (encaixe perfeito, nova era); cada um com o próprio material para apagar sozinho. */
  private halos: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicNodeMaterial>; t: number; dur: number; grow: number }[] = [];
  /** Realce do encaixe (item 10 da rodada 3 do visual): a emenda de cada borda que casou acende e apaga em ~1,2 s. */
  private seamGlows: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicNodeMaterial>; t: number }[] = [];
  private smokeClock = 0;
  private smokeCursor = 0;
  private springClock = 0;

  constructor(private readonly h: PlaceEffectsHost) {}

  /** O desfazer apaga na hora os anéis e os fios que ainda brilhavam. */
  hide() {
    for (const h of this.halos) h.mesh.visible = false;
    for (const s of this.seamGlows) s.mesh.visible = false;
  }

  /** Uma malha sem tamanho com o material dos anéis e dos fios, para `warmKits.ts` deixar o programa pronto antes do primeiro encaixe. */
  static warmMesh(): THREE.Mesh {
    return new THREE.Mesh(new THREE.PlaneGeometry(0, 0), glowMaterial());
  }

  /** Anel dourado que sai das bordas da peça e se apaga; acima de 1 a cor alimenta o bloom. */
  halo(x: number, z: number, strength = 1) {
    if (this.h.reducedMotion) return;
    let h = this.halos.find((o) => !o.mesh.visible);
    if (!h) {
      if (this.halos.length >= 6) h = this.halos[0];
      else {
        const geo = this.halos[0]?.mesh.geometry ?? new THREE.RingGeometry(0.93, 1.0, 6, 1).rotateX(-Math.PI / 2);
        const mat = glowMaterial();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 2;
        this.h.scene.add(mesh);
        h = { mesh, t: 0, dur: 1, grow: 1 };
        this.halos.push(h);
      }
    }
    h.mesh.material.color.copy(tc(this.h.theme.sparkle)).multiplyScalar(1.1 + strength * 0.4);
    h.mesh.position.set(x, 0.06 + this.h.heightAt(x, z), z);
    h.mesh.visible = true;
    h.t = 0;
    h.dur = 0.8 + strength * 0.35;
    h.grow = 0.35 + strength * 0.4;
  }

  moveFx(res: PlaceResult) {
    const { x, z } = hexToWorld(res.placed.q, res.placed.r);
    this.seamFx(res.placed);
    if (this.h.board && this.h.harbors && !this.h.reducedMotion) {
      for (const port of res.deliveries) this.h.harbors.depart(this.h.board, port, (q, r) => {
        const key = hkey(q, r);
        if (this.h.hillQueue.includes(key)) return undefined;
        const slot = this.h.waterSlots.get(key);
        // A barca lê a água pronta, mesmo que o leito ainda esteja enchendo.
        return slot && this.h.wholeWater(key, () => slot.chunk.freightWater(slot.start, slot.count, true));
      }, (x, z) => this.h.fl(x, z));
    }
    // Encaixe perfeito (R11): o brilho e o anel crescem com as vizinhas (2 = o de sempre); com as 6, o bando de pássaros.
    if (res.perfect) {
      const n = Math.max(2, Math.min(6, res.neighbors));
      this.burst(x, z, 'sparkle', 14 + 6 * n);
      this.halo(x, z, 1 + 0.15 * (n - 2));
      if (n === 6 && !this.h.reducedMotion) this.flushBirds(x, z);
    }
    if (res.placed.eraMark !== undefined) {
      this.burst(x, z, 'sparkle', 30, 0.3);
      this.halo(x, z, 1.5);
    }
    for (const t of res.closed) {
      const w = hexToWorld(t.q, t.r);
      this.burst(w.x, w.z, 'sparkle', 16);
    }
    for (const q of res.questsDone) {
      const w = hexToWorld(q.anchor.q, q.anchor.r);
      this.burst(w.x, w.z, 'sparkle', 40);
    }
    if (res.site) this.burst(x, z, 'sparkle', 46);
    // Águas que descem: a nascente brilha ao nascer; ao chegar ao mar, o anel dourado e o bando de pássaros (a mesma festa das eras).
    if (res.water?.spring) this.burst(x, z, 'sparkle', 20, 0.05);
    if (res.water && res.water.seas > 0) {
      this.burst(x, z, 'sparkle', 60);
      if (!this.h.reducedMotion) {
        this.halo(x, z, 2);
        this.flushBirds(x, z);
      }
    }
    // Terra contínua: a mancha que a jogada fechou (o laço dourado, o chão que respira, a peça que volta).
    if (res.terra?.closedPatches) this.h.landClosed(res.terra.closedViews());
    if (res.levelUp !== null) {
      this.h.levelUp(res.levelUp);
      // A festa grande é da era nova; os níveis entre elas têm só a da praça.
      if ((res.eraUp !== null || (this.h.board && isTopLevel(this.h.board.rules, res.levelUp))) && !this.h.reducedMotion) {
        this.h.ripple(x, z, 2.2);
        this.burst(x, z, 'sparkle', 60);
        this.halo(x, z, 2);
        this.flushBirds(x, z);
      }
    }
  }

  /**
   * O que o encaixe juntou: cada borda que casou com a vizinha acende como um fio de luz ao longo da emenda (a água na cor da
   * água, o resto no brilho do tema), com faíscas por cima. Sem malha nova por jogada: até 6 fios reaproveitados. `?realce=0` desliga.
   */
  private seamFx(p: Placed) {
    if (!this.h.board || seamOff) return;
    const c = hexToWorld(p.q, p.r);
    for (let i = 0; i < 6; i++) {
      const [dq, dr] = DIRS[i];
      const nb = this.h.board.get(p.q + dq, p.r + dr);
      if (!nb || nb.edges[opposite(i)] !== p.edges[i]) continue;
      const n = hexToWorld(nb.q, nb.r);
      const mx = (c.x + n.x) / 2, mz = (c.z + n.z) / 2;
      // A emenda é perpendicular à reta entre os centros.
      const ax = -(n.z - c.z), az = n.x - c.x, al = Math.hypot(ax, az) || 1;
      let s = this.seamGlows.find((o) => !o.mesh.visible);
      if (!s) {
        if (this.seamGlows.length >= 6) s = this.seamGlows[0];
        else {
          // Cada fio tem a sua malha (8 trechos): os vértices vão para o chão de verdade da emenda, que sobe e desce com as Encostas.
          const geo = new THREE.PlaneGeometry(HEX_R * 0.9, 0.06, 8, 1).rotateX(-Math.PI / 2);
          geo.userData.base = (geo.attributes.position.array as Float32Array).slice();
          const mat = glowMaterial();
          const mesh = new THREE.Mesh(geo, mat);
          mesh.renderOrder = 2;
          this.h.scene.add(mesh);
          s = { mesh, t: 0 };
          this.seamGlows.push(s);
        }
      }
      const water = p.edges[i] === T.Water;
      s.mesh.material.color.copy(water ? this.h.waterColor.clone().lerp(WHITE_C, 0.55) : tc(this.h.theme.sparkle)).multiplyScalar(water ? 1.2 : 1.5);
      s.mesh.material.opacity = 0;
      const pos = s.mesh.geometry.attributes.position as THREE.BufferAttribute, base = s.mesh.geometry.userData.base as Float32Array;
      const ux = ax / al, uz = az / al;
      for (let v = 0; v < pos.count; v++) {
        const along = base[v * 3], across = base[v * 3 + 2];
        const wx = mx + ux * along - uz * across, wz = mz + uz * along + ux * across;
        pos.setXYZ(v, wx, this.h.heightAt(wx, wz) + this.h.riseAt(wx, wz) + 0.035, wz);
      }
      pos.needsUpdate = true;
      s.mesh.geometry.computeBoundingSphere();
      s.mesh.visible = true;
      s.t = 0;
      for (let k = -1; k <= 1; k++) {
        const t = k * HEX_R * 0.3;
        const px = mx + (ax / al) * t, pz = mz + (az / al) * t;
        if (!this.h.reducedMotion) this.h.sprites.sparkle(px, pz, tc(this.h.theme.sparkle), 2, this.h.heightAt(px, pz) + this.h.riseAt(px, pz) + 0.05);
      }
    }
  }

  /** Bando de pássaros que levanta voo do lugar (marcos da partida). */
  flushBirds(x: number, z: number) {
    if (this.h.reducedMotion) return;
    this.h.life.flush(x, z);
  }

  /**
   * Pouso perto da mata (4 bordas de mata ou mais, na peça e nas vizinhas): metade das vezes um bando pequeno levanta com o baque.
   * A vez sai da semente da peça (a mesma jogada, o mesmo bando). Não soma com a festa que já solta o bando grande.
   */
  landBirds(p: Placed, res?: PlaceResult) {
    if (!this.h.board || this.h.reducedMotion) return;
    if (res && ((res.perfect && res.neighbors >= 6) || res.eraUp !== null || (res.water?.seas ?? 0) > 0)) return;
    if (Math.imul(p.def.seed ^ 0x2c1b3c6d, 0x9e3779b1) >>> 31) return;
    let forest = p.edges.filter((e) => e === T.Forest).length;
    for (const [dq, dr] of DIRS) forest += this.h.board.get(p.q + dq, p.r + dr)?.edges.filter((e) => e === T.Forest).length ?? 0;
    if (forest < 4) return;
    const { x, z } = hexToWorld(p.q, p.r);
    this.h.life.flush(x, z, false, 5);
  }

  /** Nascentes: um brilho que sobe da poça de tempos em tempos (pelo `dt` do mundo, então a foto congela e o vídeo repete). */
  stepSprings(dt: number) {
    if (!this.h.board?.rules.springs) return;
    this.springClock += dt;
    if (this.springClock < 0.9) return;
    this.springClock = 0;
    for (const p of this.h.board.list) {
      if (!p.spring) continue;
      const { x, z } = hexToWorld(p.q, p.r);
      this.burst(x, z, 'sparkle', 2, 0.04);
    }
  }

  stepHalos(dt: number) {
    for (const s of this.seamGlows) {
      if (!s.mesh.visible) continue;
      s.t += dt;
      // Acende rápido (0,15 s) e apaga devagar até 1,3 s.
      const u = s.t;
      s.mesh.material.opacity = u < 0.15 ? u / 0.15 : Math.max(0, 1 - (u - 0.15) / 1.15) ** 2;
      if (u >= 1.3) s.mesh.visible = false;
    }
    for (const h of this.halos) {
      if (!h.mesh.visible) continue;
      h.t += dt;
      const u = Math.min(1, h.t / h.dur);
      const e = 1 - Math.pow(1 - u, 3);
      h.mesh.scale.setScalar(1 + e * h.grow);
      h.mesh.material.opacity = (1 - u) * (1 - u);
      if (u >= 1) h.mesh.visible = false;
    }
  }

  /**
   * O pó de uma obra, em dobro para se ver em volta da parede (`?po=base`, como antes). A reforma de uma vila grande abre dezenas de canteiros:
   * com metade do lote em uso ele espera, para o pouso, o Centro e as rodas ainda terem lugar.
   */
  workDust(x: number, z: number, n: number, r: number) {
    if (!soilDust) this.burst(x, z, 'dust', n);
    else if (this.h.sprites.dustLoad < 0.5) this.burst(x, z, 'dust', n * 2, 0, 0, r);
  }

  /** `r` = raio de onde o pó sai: a peça inteira ou o pé de uma casa. */
  burst(x: number, z: number, kind: 'dust' | 'sparkle', n: number, y = 0, lift = 0, r = 0.86) {
    const h = this.h.heightAt(x, z) + lift;
    if (kind === 'dust' && soilDust) this.h.sprites.soilPuff(x, z, this.h.soil, (px, pz) => this.h.heightAt(px, pz) + this.h.riseAt(px, pz), n, r);
    else if (kind === 'dust') this.h.sprites.dust(x, z, tc(this.h.theme.smoke), n, h);
    else this.h.sprites.sparkle(x, z, tc(this.h.theme.sparkle), n, y + h);
  }

  /** Névoa no pé das quedas à vista: 2 a 4 bolas vivas por queda, sorteadas pelo `dt` do mundo (parado no modo foto). */
  spawnMist(dt: number) {
    const spots = this.h.falls.spots;
    if (!spots.length || dt <= 0 || this.h.rig.dist > 24) return;
    const tx = this.h.rig.target.x, tz = this.h.rig.target.z;
    const reach = this.h.rig.dist * 1.2 + 3;
    const f0 = this.h.theme.relief?.fall;
    const col = tc(f0?.mist ?? f0?.foam ?? '#f4f9ff');
    for (const f of spots) {
      if (this.h.sprites.count > 380) return;
      if (Math.abs(f.x - tx) > reach || Math.abs(f.z - tz) > reach) continue;
      if (Math.random() >= dt * 1.8) continue;
      // Casa vizinha vazia: a queda segue até o mar (ou o vazio); com a peça baixa assentada, a névoa sobe da água dela.
      const [nq, nr] = worldToHex(f.x + f.nx * 0.5, f.z + f.nz * 0.5);
      const y = this.h.board?.tiles.has(hkey(nq, nr)) ? f.y + WATER_Y - f.drop : -TILE_T - 0.1;
      this.h.sprites.mist(f.x + f.nx * FALL_D, y + 0.012, f.z + f.nz * FALL_D, f.nx, f.nz, col);
    }
  }

  /** Distância (no plano) de (x, z) à cachoeira mais próxima; Infinity se o mapa não tem nenhuma. */
  nearestFall(x: number, z: number): number {
    let best = Infinity;
    for (const f of this.h.falls.spots) best = Math.min(best, Math.hypot(f.x + f.nx * FALL_D * 0.5 - x, f.z + f.nz * FALL_D * 0.5 - z));
    return best;
  }

  spawnSmoke(dt: number) {
    const n = this.h.chimneys.length / CHIM;
    if (!n || this.h.sprites.count > 380) return;
    const winter = seasonIndex(U.season.value) === 3;
    this.smokeClock += dt * Math.min(n * (winter ? 0.8 : 0.25), winter ? 14 : 7);
    const tx = this.h.rig.target.x, tz = this.h.rig.target.z;
    const view = this.h.rig.dist * 1.1;
    const puff = (i: number) => {
      const x = this.h.chimneys[i], y = this.h.lib.chimTop(this.h.chimneys, i), z = this.h.chimneys[i + 2];
      if (Math.abs(x - tx) > view || Math.abs(z - tz) > view) return false;
      this.h.sprites.smoke(x, y, z, tc(this.h.theme.smoke), U.wind.value);
      return true;
    };
    while (this.smokeClock > 1 && this.h.sprites.count <= 380) {
      this.smokeClock -= 1;
      if (winter) {
        // Cada chaminé à vista solta fumaça na sua vez.
        for (let k = 0; k < n && this.h.sprites.count <= 380; k++) if (puff((this.smokeCursor++ % n) * CHIM)) break;
      } else {
        for (let tries = 0; tries < 6; tries++) if (puff(Math.floor(Math.random() * n) * CHIM)) break;
      }
    }
  }
}
