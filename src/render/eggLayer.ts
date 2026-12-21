import * as THREE from 'three/webgpu';
import type { Placed } from '../core/board';
import { EggTracker, type EggSpec } from '../core/eggs';
import { DIRS, hexToWorld, unkey } from '../core/hex';
import { T } from '../core/tiles';
import type { Theme } from '../themes/types';
import type { Life } from './life';
import type { Sky } from './skyPalette';
import { tc, type BuildOpts } from './tileBuilder';

// Os segredos (easter eggs de peça e de relógio) tirados do world.ts (ponto 7 da auditoria): o `World` cria a camada e a chama; o que ela
// lê dele chega pelo `EggHost`. A partida decide a peça (o `EggTracker` refaz os gatilhos no replay); o relógio só enfeita (invariante 14).

const WHITE = new THREE.Color(1, 1, 1);

/** O que a camada dos segredos lê e pede ao `World`. */
export interface EggHost {
  readonly theme: Theme;
  readonly life: Life;
  readonly reducedMotion: boolean;
  /** Relevo desenhado: sem ele (Relevo e Terra, chão no nível 0) nenhuma borda está em degrau. */
  readonly flatDraw: boolean;
  readonly levelsEnabled: boolean;
  levelOf(q: number, r: number): number;
  burst(x: number, z: number, kind: 'dust' | 'sparkle', n: number, y?: number, lift?: number): void;
  halo(x: number, z: number, strength?: number): void;
  /** Refaz o céu depois que o tom do ovo andou. */
  applySky(): void;
  /** Põe uma onda atrasada na fila das comportas (a "cheia" usa a mesma do pouso). */
  queueSluice(x: number, z: number, t: number): void;
  /** Um ovo disparou: o jogo mostra o aviso e toca os sons. */
  onEgg(egg: EggSpec, sounds: ('sinos' | 'brilho' | 'coro')[], announce: boolean): void;
}

export class EggLayer {
  private tracker: EggTracker | null = null;
  /** Kits de ovo por peça (chave da peça): decididos pela partida, então o replay os reconstrói. */
  readonly kits = new Map<number, NonNullable<BuildOpts['eggs']>>();
  /** Ovos de uma jogada ao vivo, esperando a peça assentar para dispararem. */
  private pending = new Map<number, EggSpec[]>();
  /** Onde cada ovo de peça apareceu nesta partida (a última peça que o disparou): o "ver no mapa" do Almanaque. */
  private at = new Map<string, number>();
  /** Tom de céu de um ovo: `k` vai ao `target` aos poucos; `left` > 0 conta os segundos até soltar. */
  readonly sky = { tint: new THREE.Color(), strength: 0.5, k: 0, target: 0, left: 0, aurora: 0 };
  private skyBuf: Sky | null = null;

  constructor(private readonly h: EggHost) {}

  reset() {
    this.tracker = null;
    this.kits.clear();
    this.pending.clear();
    this.at.clear();
  }

  /** A casa em que o ovo apareceu nesta partida, ou null (ovo de relógio, ou ainda não aconteceu). */
  spot(id: string): { q: number; r: number } | null {
    const key = this.at.get(id);
    if (key === undefined) return null;
    const [q, r] = unkey(key);
    return { q, r };
  }

  /** Recomeço de tema ou de desfazer: esquece os ovos e o tom do céu volta já ao do tema. */
  clear() {
    this.reset();
    this.sky.k = this.sky.target = 0;
  }

  /**
   * Alimenta o rastreador com as peças que faltam, na ordem (até `upto`), e guarda os kits. Com `live`, os ovos
   * da jogada ficam pendentes para disparar quando a peça pousar; sem ele (replay, desfazer) só os kits entram.
   */
  feed(list: readonly Placed[], upto = list.length, live = false) {
    const specs = this.h.theme?.eggs;
    if (!specs?.length) return;
    // O degrau é o desenhado: no Relevo e na Terra (chão no nível 0) nenhuma borda está em degrau.
    const tr = (this.tracker ??= new EggTracker(specs, (q, r) => (this.h.flatDraw || !this.h.levelsEnabled ? 0 : this.h.levelOf(q, r))));
    if (tr.count > list.length) {
      tr.reset();
      this.kits.clear();
      this.pending.clear();
      this.at.clear();
    }
    while (tr.count < Math.min(upto, list.length)) {
      const p = list[tr.count];
      for (const h of tr.add({ q: p.q, r: p.r, index: p.index, edges: p.edges, seed: p.def.seed })) {
        this.at.set(h.egg.id, p.key);
        for (const x of h.egg.effect) {
          if (x.kind !== 'kit' && x.kind !== 'bichos' && x.kind !== 'rastro' && x.kind !== 'barco') continue;
          const kits = this.kits.get(p.key) ?? [];
          kits.push(
            x.kind === 'kit' ? { id: h.egg.id, kit: x.kit, scale: x.scale, color: x.color, where: x.where, size: x.size }
              : x.kind === 'rastro' ? { id: h.egg.id, kit: x.kit, scale: x.scale, color: x.color, trail: x.n }
                : x.kind === 'barco' ? { id: h.egg.id, boat: true }
                  : { id: h.egg.id, life: { animal: x.animal, n: x.n ?? 2, colors: x.colors, time: x.time } },
          );
          this.kits.set(p.key, kits);
        }
        if (live) this.pending.set(p.key, [...(this.pending.get(p.key) ?? []), h.egg]);
      }
    }
  }

  /** A peça acabou de pousar: dispara os ovos dela. */
  fire(p: Placed) {
    const eggs = this.pending.get(p.key);
    if (!eggs) return;
    this.pending.delete(p.key);
    const { x, z } = hexToWorld(p.q, p.r);
    for (const e of eggs) {
      if (e.effect.some((f) => f.kind === 'kit' || f.kind === 'bichos')) {
        this.h.burst(x, z, 'sparkle', 30, 0.1);
        this.h.halo(x, z, 1.4);
      }
      this.play(e, x, z, true, p);
    }
  }

  /** Executa os efeitos visuais de um ovo (evento e céu) em (x, z) e entrega os sons ao jogo. Só cosmético. */
  play(egg: EggSpec, x: number, z: number, announce = true, tile?: Placed) {
    const sounds: ('sinos' | 'brilho' | 'coro')[] = [];
    for (const f of egg.effect) {
      if (f.kind === 'som') sounds.push(f.sound);
      else if (f.kind === 'ceu') this.setSky(f.tint, f.strength ?? 0.5, f.seconds ?? 20, f.aurora ?? 0);
      else if (f.kind === 'evento' && !this.h.reducedMotion) {
        if (f.event === 'bando-dourado') this.h.life.flush(x, z, true);
        else if (f.event === 'moinhos-festa') {
          // Os moinhos em volta param na posição de alegria e pétalas sobem do campo.
          this.h.life.celebrate(x, z);
          this.h.burst(x, z, 'sparkle', 46, 0.08);
        }
        else if (f.event === 'revoada') this.h.life.flush(x, z, false, 16);
        else if (f.event === 'cheia') {
          // A cheia: a onda do pouso passa e, 1,2 s depois, outra corre pelo chão a partir da peça, com brilhos na água
          // (a mesma fila de ondas atrasadas da comporta) e um bando que levanta voo da margem.
          this.h.queueSluice(x, z, 1.2);
          this.h.burst(x, z, 'sparkle', 24, 0.04);
          this.h.life.flush(x, z, false, 6);
        }
        else if (f.event === 'maria-fumaca') {
          // Atravessa a peça pelos trilhos: de uma borda de trilho à outra (ou ao longo de uma qualquer, sem a peça).
          const rail = tile ? [0, 1, 2, 3, 4, 5].filter((i) => tile.edges[i] === T.Rail) : [];
          const dir = (i: number) => {
            const w = hexToWorld(DIRS[i][0], DIRS[i][1]);
            const l = Math.hypot(w.x, w.z) || 1;
            return [w.x / l, w.z / l];
          };
          const [a, b] = rail.length >= 2 ? [dir(rail[0]), dir(rail[1])] : [[1, 0], [-1, 0]];
          this.h.life.passage('egg:trem', 1, [x + a[0] * 0.9, z + a[1] * 0.9], [x + b[0] * 0.9, z + b[1] * 0.9], 0.34, 0.1, 0.012, WHITE, 0.002, 0, 0.06);
        } else if (f.event === 'festa-junina') {
          // Balões de papel em quatro cores sobem à deriva do vento, em fila, e a fogueira da festa faísca.
          const a = Math.random() * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
          ['#ff5a4a', '#ffc83a', '#3fa0e8', '#ee6fb0'].forEach((c, i) => this.h.life.passage('egg:balao', 2, [x + ux * 0.6 + uz * (i - 1.5) * 0.12, z + uz * 0.6 - ux * (i - 1.5) * 0.12], [x + ux * 4.5, z + uz * 4.5], 0.05, 0.5 + i * 0.07, 0.05 + i * 0.1, tc(c), 0.003, 0.11));
          this.h.burst(x, z, 'sparkle', 40, 0.05);
        } else if (f.event === 'corvos') this.h.life.flush(x, z, false, 2);
        else if (f.event === 'treno') {
          // Um trenó de rena cruza o céu bem alto, de um lado ao outro do foco, com a luz vermelha à frente.
          const a = Math.random() * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
          this.h.life.passage('egg:sled', 1, [x - ux * 5, z - uz * 5], [x + ux * 5, z + uz * 5], 0.5, 0.1, 1.5, WHITE, 0.03);
        }
        else if (f.event === 'procissao') {
          // Cinco aldeões com lanterna cruzam a peça numa direção qualquer (cosmético: o sorteio não é da semente).
          const a = Math.random() * Math.PI * 2, ux = Math.cos(a), uz = Math.sin(a);
          this.h.life.passage('egg:folk', 5, [x - ux * 1.2, z - uz * 1.2], [x + ux * 1.2, z + uz * 1.2], 0.07, 0.075, 0, tc(f.color ?? this.h.theme.ui.accent), 0.004);
        }
      }
    }
    this.h.onEgg(egg, sounds, announce);
  }

  /** Tom de céu por cima da hora do dia; `seconds` 0 segura até `clearEggSky`. */
  setSky(tint: string, strength: number, seconds: number, aurora = 0) {
    this.sky.aurora = aurora;
    this.sky.tint.set(tint);
    this.sky.strength = strength;
    this.sky.target = 1;
    this.sky.left = seconds;
  }

  clearSky() {
    this.sky.target = 0;
    this.sky.left = 0;
  }

  stepSky(dt: number) {
    const e = this.sky;
    if (e.left > 0) {
      e.left -= dt;
      if (e.left <= 0) e.target = 0;
    }
    if (e.k === e.target) return;
    e.k += Math.max(-dt * 0.5, Math.min(dt * 0.5, e.target - e.k));
    this.h.applySky();
  }

  /** O céu do tema com o tom do ovo por cima (mais fraco que o clima tocável, que tem a vez quando está ativo). */
  skyOver(s: Sky): Sky {
    const o = (this.skyBuf ??= { ...s, bg: s.bg.clone(), fill: s.fill.clone(), line: s.line.clone(), sun: s.sun.clone(), sunDir: s.sunDir.clone(), hemiSky: s.hemiSky.clone(), hemiGround: s.hemiGround.clone() });
    const k = this.sky.k * this.sky.k * (3 - 2 * this.sky.k);
    const f = k * this.sky.strength;
    o.bg.copy(s.bg).lerp(this.sky.tint, f * 0.6);
    o.fill.copy(s.fill).lerp(this.sky.tint, f * 0.45);
    o.line.copy(s.line).lerp(this.sky.tint, f * 0.4);
    o.sun.copy(s.sun).lerp(this.sky.tint, f * 0.8);
    o.hemiSky.copy(s.hemiSky).lerp(this.sky.tint, f);
    o.hemiGround.copy(s.hemiGround).lerp(this.sky.tint, f * 0.3);
    o.sunDir.copy(s.sunDir);
    o.sunI = s.sunI;
    o.key = s.key;
    o.hemiI = s.hemiI;
    o.night = s.night;
    o.haze = s.haze;
    o.mist = s.mist;
    return o;
  }
}
