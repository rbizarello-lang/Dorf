// O som de ambiente (a paisagem em volta do foco da câmera) e os easter eggs de relógio, tirados do main.ts (ponto 7 da
// auditoria). O que eles usam chega por `AmbienceHost`; `game` muda a cada partida e é lido na hora, por getter.
import * as THREE from 'three/webgpu';
import type { Sfx } from './audio';
import { clockEggs } from './core/eggs';
import type { Game } from './core/game';
import { DIRS, hexDistance, hexToWorld, worldToHex } from './core/hex';
import { T } from './core/tiles';
import type { World } from './render/world';
import type { Theme } from './themes/themes';

/** O que o ambiente e os ovos de relógio usam do main.ts. */
export interface AmbienceHost {
  readonly world: World;
  readonly sfx: Sfx;
  readonly params: URLSearchParams;
  readonly game: Game;
  shownTheme(): Theme;
}

/** Monta o ambiente sobre o main.ts: devolve as funções que o laço chama. */
export function ambience(h: AmbienceHost) {
  const { world, sfx, params, shownTheme } = h;

  let ambienceAt = 0;

  /** Quão perto do foco da câmera passa o bando de arribação (`Theme.migration`): 0 sem bando, 1 em cima dele. */
  function flockNear() {
    const b = world.life.migrantPos();
    if (!b) return 0;
    return THREE.MathUtils.clamp(1 - (Math.hypot(b.x - world.rig.target.x, b.z - world.rig.target.z) - 3) / 12, 0, 1);
  }

  /**
   * Som ao redor de quem passeia na rua: pesa o que está a até uma peça e meia, e cada terreno some com a distância (no mapa vale a
   * mistura do raio inteiro). A água ainda diz de que lado corre.
   */
  function aroundWalker(w: { x: number; z: number; yaw: number }) {
    const [q, r] = worldToHex(w.x, w.z), n = [0, 0, 0, 0, 0, 0];
    let right = 0;
    for (const p of h.game.board.list) {
      if (hexDistance(p.q, p.r, q, r) > 2) continue;
      const c = hexToWorld(p.q, p.r);
      for (let i = 0; i < 6; i++) {
        const o = hexToWorld(p.q + DIRS[i][0], p.r + DIRS[i][1]);
        // O meio do setor fica a pouco mais de meio caminho da borda.
        const dx = c.x + (o.x - c.x) * 0.3 - w.x, dz = c.z + (o.z - c.z) * 0.3 - w.z, d = Math.hypot(dx, dz);
        const near = Math.max(0, 1 - d / 2.6) ** 2;
        n[p.edges[i]] += near;
        if (p.edges[i] === T.Water) right += (near * (dx * Math.cos(w.yaw) - dz * Math.sin(w.yaw))) / Math.max(d, 0.3);
      }
    }
    const share = (t: T, k: number) => Math.min(1, n[t] * k);
    return {
      open: Math.min(1, share(T.Grass, 0.25) + share(T.Field, 0.25)),
      forest: share(T.Forest, 0.35),
      water: share(T.Water, 0.8),
      village: share(T.Village, 0.35),
      rail: share(T.Rail, 0.6),
      near: 1,
      fall: THREE.MathUtils.clamp(1 - (world.nearestFall(w.x, w.z) - 0.6) / 5, 0, 1),
      flock: flockNear(),
      waterSide: n[T.Water] ? THREE.MathUtils.clamp(right / n[T.Water], -0.8, 0.8) : 0,
    };
  }

  /**
   * Som de ambiente: a paisagem num raio de 3 casas em volta do foco da câmera. Cada terreno
   * pesa pela fração das bordas, vezes o quanto do raio já tem peça (o vazio é só vento).
   */
  function updateAmbience(now: number) {
    const walk = world.street?.on ? world.street : null;
    if (now - ambienceAt < (walk ? 200 : 500)) return;
    ambienceAt = now;
    if (walk) return sfx.setAmbience(aroundWalker(walk));
    const [fq, fr] = worldToHex(world.rig.target.x, world.rig.target.z);
    const n = [0, 0, 0, 0, 0, 0];
    let tiles = 0;
    for (const p of h.game.board.list) {
      if (hexDistance(p.q, p.r, fq, fr) > 3) continue;
      tiles++;
      for (const t of p.edges) n[t]++;
    }
    const area = 37 * 6;
    const share = (t: T, k: number) => Math.min(1, (n[t] / area) * k);
    sfx.setAmbience({
      open: Math.min(1, share(T.Grass, 1.2) + share(T.Field, 1.2)),
      forest: share(T.Forest, 2),
      water: share(T.Water, 4),
      village: share(T.Village, 2.5),
      rail: share(T.Rail, 4),
      near: tiles ? THREE.MathUtils.clamp(1 - (world.rig.dist - world.rig.minDist) / 20, 0, 1) : 0,
      // Cachoeira: 1 a menos de uma casa do foco, cai até 0 a seis casas (a distância no plano até a queda mais próxima).
      fall: THREE.MathUtils.clamp(1 - (world.nearestFall(world.rig.target.x, world.rig.target.z) - 1.5) / 9, 0, 1),
      // Bando de arribação: 1 a menos de 3 unidades do foco (casa e meia), cai até 0 a 15 (umas sete casas e meia), no plano até a ave da frente.
      flock: flockNear(),
    });
  }

  // Easter eggs de relógio (hora e data): só cosméticos, fora do save e do replay. Reavalia a cada 5 s;
  // ao entrar em vigor o ovo dispara com aviso, e enquanto vale repete o efeito a cada 2 minutos.
  const clockOn = new Map<string, number>();
  let eggClockAt = 0;
  function eggClock(now: number) {
    if (now - eggClockAt < 5000) return;
    eggClockAt = now;
    const eggs = shownTheme().eggs;
    if (!eggs?.length || params.has('stress') || params.has('bench') || params.has('perf')) return;
    const active = new Set(clockEggs(eggs, new Date(), h.game.board.list.length).map((e) => e.id));
    for (const e of eggs) {
      const since = clockOn.get(e.id);
      if (active.has(e.id)) {
        if (since !== undefined && now - since < 120000) continue;
        world.playEgg(e, world.rig.target.x, world.rig.target.z, since === undefined);
        clockOn.set(e.id, now);
      } else if (since !== undefined) {
        clockOn.delete(e.id);
        if (e.effect.some((f) => f.kind === 'ceu')) world.clearEggSky();
      }
    }
  }

  return { updateAmbience, eggClock };
}
