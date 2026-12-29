import type * as THREE from 'three/webgpu';
import type { Board, Placed } from '../core/board';
import type { EggSpec } from '../core/eggs';
import { DIRS, opposite, unkey } from '../core/hex';
import { T } from '../core/tiles';
import type { Theme } from '../themes/types';
import type { Warp } from './fluid';
import { SHED_BODY } from './kits/anexos';
import { BODY } from './lib';
import type { Life } from './life';
import type { Pool } from './pool';
import { FOOT_HALF, tc, type TileBuild } from './tileBuilder';

// As cordadas (`Theme.ascent`), tiradas do world.ts (ponto 7 da auditoria): as trilhas das peças assentadas, os encontros de vila e serra
// à espera e a subida solta ao vivo. O `World` cria a classe e a chama; o que ela lê dele chega pelo `AscentHost`. Quem decide quais
// bordas ganham trilha na montagem da peça (`TileContext.ascentFor`, chamada pelo `build` do `World`) fica no `TileContext` (`tileContext.ts`).

/** Cordada: bordas da peça da serra de onde a subida pode partir quando a vila encosta nelas (a vila da própria peça também). */
export const ASCENT_FOOT: ReadonlySet<T> = new Set([T.Grass, T.Forest, T.Village]);

/**
 * A vila da peça `n` está ao pé da borda `e` (no mundo) dela: na própria borda ou numa das duas ao lado, que chegam às quinas. A serra não
 * nasce dentro da vila (`relief.peaksOutOfTown`), e vila encostada em prado ou mata é jogada rara: só a própria borda sumia com o segredo.
 */
export const villageBy = (n: { readonly edges: readonly T[] } | undefined, e: number) => !!n && [e, (e + 1) % 6, (e + 5) % 6].some((k) => n.edges[k] === T.Village);

/** O que as cordadas leem e pedem ao `World`. */
export interface AscentHost {
  readonly theme: Theme;
  readonly board: Board | null;
  readonly life: Life;
  /** Encaixe fluido (`?fluido`): o deslocamento do desenho; nulo = hexágonos de sempre. */
  readonly warp: Warp | null;
  readonly reducedMotion: boolean;
  /** As peças assentadas: os kits e as vagas delas nos lotes. */
  readonly baked: ReadonlyMap<number, { readonly keys: readonly string[]; readonly decos: readonly ({ pool: Pool; i: number } | null)[] }>;
  heightOf(q: number, r: number): number;
  riseAt(x: number, z: number): number;
  playEgg(egg: EggSpec, x: number, z: number, announce: boolean): void;
}

export class AscentLayer {
  constructor(private readonly h: AscentHost) {}

  /** Trilhas das cordadas de cada peça assentada (no mundo), pela borda (no mundo) de onde partem. */
  private ascentPaths = new Map<number, { edge: number; pts: Float32Array }[]>();
  /** Encontros de vila e serra da última jogada, esperando a peça da serra ser refeita com a trilha (segundos de folga). */
  private ascentWait: { key: number; edge: number; t: number }[] = [];
  setAscents(p: Placed, b: TileBuild, m: THREE.Matrix4) {
    if (!b.ascents?.length) {
      this.ascentPaths.delete(p.key);
      return;
    }
    const e = m.elements;
    this.ascentPaths.set(p.key, b.ascents.map((a) => {
      const pts = new Float32Array((a.path.length / 4) * 3);
      // No fluido o trecho sobre a rocha já vem com ela (`warpBuild`); o do chão anda aqui, com o próprio ponto.
      for (let k = 0, j = 0; k < a.path.length; k += 4, j += 3) {
        const x = a.path[k], y = a.path[k + 1], z = a.path[k + 2];
        let wx = e[0] * x + e[4] * y + e[8] * z + e[12], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (this.h.warp && !a.path[k + 3]) {
          const [dx, dz] = this.h.warp.at(wx, wz);
          wx += dx;
          wz += dz;
        }
        pts[j] = wx;
        pts[j + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        pts[j + 2] = wz;
      }
      return { edge: (a.edge + p.rot) % 6, pts };
    }));
  }

  /** A peça pousou: a vila de uma peça, ao pé de uma borda de prado, mata ou vila da outra (esta ou a vizinha), pode soltar uma cordada. */
  noteAscents(p: Placed) {
    if (!this.h.theme.ascent || !this.h.board || this.h.reducedMotion) return;
    for (let w = 0; w < 6; w++) {
      const n = this.h.board.get(p.q + DIRS[w][0], p.r + DIRS[w][1]);
      if (!n) continue;
      const mine = p.edges[w], theirs = n.edges[opposite(w)];
      // Vila com vila vale para os dois lados: qualquer uma das duas peças pode ter a serra.
      if (villageBy(p, w) && ASCENT_FOOT.has(theirs)) this.ascentWait.push({ key: n.key, edge: opposite(w), t: 4 });
      if (villageBy(n, opposite(w)) && ASCENT_FOOT.has(mine)) this.ascentWait.push({ key: p.key, edge: w, t: 4 });
    }
  }

  tickAscents(dt: number) {
    for (let k = this.ascentWait.length - 1; k >= 0; k--) {
      const a = this.ascentWait[k];
      const path = this.ascentPaths.get(a.key)?.find((x) => x.edge === a.edge);
      const rec = this.h.baked.get(a.key);
      if (path) this.playAscent(a.key, path);
      else if (!(rec && !rec.keys.includes('peak')) && (a.t -= dt) > 0) continue;
      this.ascentWait.splice(k, 1);
    }
  }

  /** Cordadas já soltas nesta partida (o aviso do segredo sai só na primeira). */
  private ascentsPlayed = 0;

  /**
   * Solta a cordada da trilha `a` da peça `key`: os dois saem da casa da vila vizinha mais perto da borda, andam pela rua até a borda e
   * seguem a trilha até o marco. `age` = segundos já andados (capturas).
   */
  private playAscent(key: number, a: { edge: number; pts: Float32Array }, age = 0) {
    const asc = this.h.theme.ascent;
    if (!asc || !this.h.board) return;
    const [q, r] = unkey(key);
    const v = this.h.board.get(q + DIRS[a.edge][0], r + DIRS[a.edge][1]);
    const sx = a.pts[0], sz = a.pts[2];
    // Plantas das casas da vila vizinha, lidas da matriz de cada instância (giro, era e Paisagem viva inclusos) com a folga de um
    // montanhista: a saída é a casa mais perto da borda cujo caminho até a trilha não atravessa outra casa nem o anexo de quintal (`shed`), de onde ninguém sai.
    const homes: { x: number; z: number; ux: number; uz: number; vx: number; vz: number; hw: number; hd: number; d: number; home: boolean }[] = [];
    const rv = v && this.h.baked.get(v.key);
    rv?.decos.forEach((slot, k) => {
      const home = rv.keys[k].startsWith('wall:'), body = home ? BODY[this.h.theme.houses[Number(rv.keys[k].slice(5))]?.body] : SHED_BODY;
      if (!slot || !body || (!home && rv.keys[k] !== 'shed')) return;
      // Casa emprestada ao passeio na rua está zerada no lote do mapa: volta para ser lida, e o próximo quadro a empresta de novo.
      slot.pool.guard?.(slot.pool, slot.i);
      const el = slot.pool.mesh.instanceMatrix.array as Float32Array, o = slot.i * 16;
      const lu = Math.hypot(el[o], el[o + 2]) || 1, lv = Math.hypot(el[o + 8], el[o + 10]) || 1, x = el[o + 12], z = el[o + 14];
      homes.push({ x, z, ux: el[o] / lu, uz: el[o + 2] / lu, vx: el[o + 8] / lv, vz: el[o + 10] / lv, hw: body.w * lu * FOOT_HALF + 0.025, hd: body.d * lv * FOOT_HALF + 0.025, d: Math.hypot(x - sx, z - sz), home });
    });
    const inside = (h: (typeof homes)[number], x: number, z: number) => Math.abs((x - h.x) * h.ux + (z - h.z) * h.uz) <= h.hw && Math.abs((x - h.x) * h.vx + (z - h.z) * h.vz) <= h.hd;
    let pts = a.pts;
    // Com água na vizinha e a vila do outro lado dela, a saída é a própria borda: ninguém atravessa o rio a pé.
    if (v && (v.edges[opposite(a.edge)] === T.Village || !v.edges.includes(T.Water))) {
      const base = this.h.heightOf(v.q, v.r);
      for (const h of homes.filter((h) => h.home && h.d < 0.8).sort((p, q) => p.d - q.d)) {
        // Da porta (o primeiro passo fora da própria casa, para o lado da borda) até o começo da trilha, pelo chão da vila.
        const n = Math.max(1, Math.ceil(h.d / 0.015)), lead: number[] = [];
        let ok = true;
        for (let j = 0; j < n && ok; j++) {
          const t = j / n, x = h.x + (sx - h.x) * t, z = h.z + (sz - h.z) * t;
          if (inside(h, x, z)) continue;
          if (homes.some((o) => o !== h && inside(o, x, z))) ok = false;
          else lead.push(x, base + this.h.riseAt(x, z), z);
        }
        if (!ok) continue;
        pts = new Float32Array(lead.length + a.pts.length);
        pts.set(lead);
        pts.set(a.pts, lead.length);
        break;
      }
    }
    this.h.life.roped(pts, [tc(asc.colors[0]), tc(asc.colors[1])], tc(asc.colors[2]), age);
    const egg = this.h.theme.eggs?.find((e) => e.when.some((w) => w.kind === 'cena' && w.scene === 'cordada'));
    if (egg) this.h.playEgg(egg, sx, sz, this.ascentsPlayed === 0);
    this.ascentsPlayed++;
  }

  /** Conferência: trilhas de cordada assentadas e subidas soltas ao vivo nesta partida. */
  ascentStats() {
    let paths = 0;
    for (const l of this.ascentPaths.values()) paths += l.length;
    return { paths, played: this.ascentsPlayed };
  }

  /** Capturas: centraliza na i-ésima trilha de cordada assentada e solta a subida com `age` segundos já andados. */
  ascentAt(i = 0, age = 0): { q: number; r: number; edge: number; x: number; y: number; z: number } | null {
    const all = [...this.ascentPaths.entries()].flatMap(([key, list]) => list.map((a) => ({ key, a })));
    const h = all[i];
    if (!h) return null;
    this.playAscent(h.key, h.a, age);
    // A câmera vai ao guia da cordada recém-solta (ou ao meio da trilha, se ela não saiu).
    const lead = this.h.life.ropePose()?.lead;
    const n = h.a.pts.length / 3, m = Math.floor(n * 0.6) * 3;
    const [q, r] = unkey(h.key);
    return { q, r, edge: h.a.edge, x: lead?.[0] ?? h.a.pts[m], y: lead?.[1] ?? h.a.pts[m + 1], z: lead?.[2] ?? h.a.pts[m + 2] };
  }

  /** Há encontros de vila e serra esperando a trilha? (o `tick` só chama `tickAscents` com a fila cheia) */
  get waiting() {
    return this.ascentWait.length > 0;
  }

  /** A peça saiu do mapa (desfazer): as trilhas dela vão junto. */
  remove(key: number) {
    this.ascentPaths.delete(key);
  }

  /** Desfazer: os encontros que esperavam caem. */
  clearWait() {
    this.ascentWait = [];
  }

  /** Reconstrução do mapa: trilhas e encontros somem. */
  clear() {
    this.ascentPaths.clear();
    this.ascentWait = [];
  }

  /** Partida nova: o aviso do segredo volta a valer. */
  resetPlayed() {
    this.ascentsPlayed = 0;
  }
}
