// O enquadramento automático da câmera (a ilha na parte livre da tela, o giro em retrato e a ida ao cais de uma carta), tirado do
// main.ts (ponto 7 da auditoria). O que ele usa chega por `CameraFramingHost`; `game` e `guide` mudam a cada partida e são lidos na
// hora, por getter. O enquadramento da Maquete e a câmera que acompanha a jogada seguem no main.ts.
import * as THREE from 'three/webgpu';
import type { Game } from '../core/game';
import { HEX_R, hexToWorld } from '../core/hex';
import { START_YAW } from '../render/cameraRig';
import type { World } from '../render/world';
import { frameBoard } from './frameBoard';
import type { Guide } from './guide';
import { frameVoyage } from './voyageCamera';

/** O que o enquadramento usa do main.ts. */
export interface CameraFramingHost {
  readonly world: World;
  readonly params: URLSearchParams;
  readonly game: Game;
  readonly guide: Guide | null;
  /** A casa do anel da primeira jogada guiada. */
  guideTarget(): { q: number; r: number } | null;
}

/** Monta o enquadramento sobre o main.ts: devolve as funções que o resto do jogo chama. */
export function cameraFraming(h: CameraFramingHost) {
  const { world, params, guideTarget } = h;

  /** Até onde o enquadramento afasta a câmera em retrato: a ilha larga não cabia na largura com o teto de 46. */
  const NARROW_MAX_DIST = 64;

  /** Até quanto o enquadramento em retrato gira a câmera a partir do giro inicial: a luz de diorama fica a 105° dele, e até 60° o sol segue de lado. */
  const NARROW_TURN = Math.PI / 3;

  /**
   * Em retrato, a ilha comprida deitada na largura ficava pequena e com a tela vazia em cima e embaixo:
   * gira a câmera (até `NARROW_TURN` do giro inicial) para o lado comprido ficar na altura da tela. Só
   * gira se a ilha couber pelo menos 12% maior; quem já girou para longe do início fica com o seu giro.
   */
  function turnLongAxis(tiles: readonly { q: number; r: number }[], aspect: number) {
    const rig = world.rig;
    const off = Math.atan2(Math.sin(rig.goalYaw - START_YAW), Math.cos(rig.goalYaw - START_YAW));
    if (Math.abs(off) > NARROW_TURN + 1e-3 || tiles.length < 4) return;
    const pts = tiles.map(({ q, r }) => hexToWorld(q, r));
    // Largura e fundo da ilha vistos de um giro; o fundo encolhe pela inclinação da câmera de longe.
    const need = (yaw: number) => {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      let w0 = Infinity, w1 = -Infinity, d0 = Infinity, d1 = -Infinity;
      for (const p of pts) {
        const across = p.x * fz - p.z * fx, along = p.x * fx + p.z * fz;
        w0 = Math.min(w0, across); w1 = Math.max(w1, across); d0 = Math.min(d0, along); d1 = Math.max(d1, along);
      }
      return Math.max(w1 - w0 + 2 * HEX_R, (d1 - d0 + 2 * HEX_R) * Math.sin(rig.basePitch(rig.maxDist)) * aspect * 1.25);
    };
    const now = need(rig.goalYaw);
    let best = rig.goalYaw, bestNeed = now;
    for (let d = -NARROW_TURN; d <= NARROW_TURN + 1e-6; d += Math.PI / 36) {
      const n = need(START_YAW + d);
      if (n < bestNeed) { best = START_YAW + d; bestNeed = n; }
    }
    if (bestNeed < now * 0.88) rig.goalYaw = rig.goalYaw + Math.atan2(Math.sin(best - rig.goalYaw), Math.cos(best - rig.goalYaw));
  }

  function frameCamera(instant: boolean) {
    const b = h.game.board;
    const landmarks = b.ports.length ? [...b.list, ...b.ports] : b.list;
    let cx = 0, cz = 0, maxR = 2;
    for (const p of landmarks) {
      const { x, z } = hexToWorld(p.q, p.r);
      cx += x;
      cz += z;
    }
    cx /= landmarks.length;
    cz /= landmarks.length;
    for (const p of landmarks) {
      const { x, z } = hexToWorld(p.q, p.r);
      maxR = Math.max(maxR, Math.hypot(x - cx, z - cz));
    }
    world.rig.goal.set(cx, 0, cz);
    // Em retrato (celular) a largura é o limite: afasta a câmera proporcionalmente.
    const aspect = Math.min(1.4, Math.max(0.45, window.innerWidth / Math.max(1, window.innerHeight)));
    const narrow = Math.max(1, 1.25 / aspect);
    world.rig.goalDist = THREE.MathUtils.clamp((maxR * (b.ports.length ? 2.5 : 2.1) + 5) * narrow, 7, 46);
    // `?enquadra=0` volta à fórmula de antes (capturas antes e depois com o mesmo build).
    const fit = !b.ports.length && params.get('enquadra') !== '0';
    // Em retrato o `frameBoard` acha a distância: parte da fórmula da tela larga e se afasta só até a ilha
    // caber entre os cartões (a fórmula multiplicada pela proporção deixava a ilha pequena e, além do teto
    // de 46, sem caber: o enquadramento a empurrava para o alto da tela).
    if (fit && narrow > 1) {
      world.rig.goalDist = THREE.MathUtils.clamp(maxR * 2.1 + 5, 7, 46);
      turnLongAxis(landmarks, aspect);
    }
    if (fit) {
      // O HUD cobre cantos da tela (pilha, placar, barra): o centro da vista e, se preciso, a distância
      // saem do que está de fato à vista, sem mexer em inclinação, giro nem no zoom de quem joga.
      const seen = new Set<string>();
      const pts: THREE.Vector3[] = [];
      for (const { q, r } of b.list) {
        const c = hexToWorld(q, r), y = world.heightOf(q, r) + 0.4;
        for (let i = 0; i < 6; i++) {
          const x = c.x + HEX_R * Math.cos(i * Math.PI / 3), z = c.z + HEX_R * Math.sin(i * Math.PI / 3);
          const k = `${Math.round(x * 20)},${Math.round(z * 20)}`;
          if (seen.has(k)) continue;
          seen.add(k);
          pts.push(new THREE.Vector3(x, y, z));
        }
      }
      // Na primeira jogada guiada a casa do anel também entra (fica na fronteira, fora das peças, e o
      // cartão da guia, que está na lista do HUD, podia cobri-la na tela baixa).
      const ring = h.guide?.mark === 'anel' ? guideTarget() : null;
      if (ring) {
        const c = hexToWorld(ring.q, ring.r), y = world.heightOf(ring.q, ring.r) + 0.4;
        for (let i = 0; i < 6; i++) pts.push(new THREE.Vector3(c.x + HEX_R * 0.7 * Math.cos(i * Math.PI / 3), y, c.z + HEX_R * 0.7 * Math.sin(i * Math.PI / 3)));
      }
      if (narrow > 1) {
        frameBoard(world.rig, world.mapLens, pts, undefined, 1.6 * narrow, NARROW_MAX_DIST, true);
        // Um respiro de 4% além do justo (o `frameBoard` para no primeiro passo em que tudo cabe).
        if (world.rig.goalDist > maxR * 2.1 + 5) world.rig.goalDist = Math.min(NARROW_MAX_DIST, world.rig.goalDist * 1.04);
      } else frameBoard(world.rig, world.mapLens, pts);
    }
    if (b.ports.length) {
      const marks = landmarks.map(({ q, r }) => {
        const { x, z } = hexToWorld(q, r);
        return new THREE.Vector3(x, world.heightOf(q, r) + 0.25, z);
      });
      frameVoyage(world.rig, world.mapLens, marks);
    }
    if (instant) {
      world.rig.target.copy(world.rig.goal);
      world.rig.dist = world.rig.goalDist;
      world.rig.yaw = world.rig.goalYaw;
    }
  }

  function focusHarbor(id: number) {
    const port = h.game.board.ports[id];
    if (!port) return;
    const { x, z } = hexToWorld(port.q, port.r);
    world.rig.goal.set(x, 0, z);
    world.rig.goalDist = Math.max(9, Math.min(15, world.rig.goalDist));
  }

  return { frameCamera, focusHarbor };
}
