import * as THREE from 'three/webgpu';
import { HEX_R, hexToWorld } from '../core/hex';
import type { Placed } from '../core/board';
import { GROW, fadeEase, growDelay, growEase, growMix, onlyMoved, seedShape } from '../core/worldRhythm';
import type { Pool } from './pool';

// O tabuleiro que cresce (A11), tirado do world.ts (ponto 7 da auditoria): a onda que parte do contato da peça e leva cada instância
// refeita da forma de antes à nova. O `World` cria a classe e a chama; o que ela lê dele chega pelo `GrowthHost`. Quais peças são
// refeitas (`drainHills`, `drainLiving`, `rebakeHill`) e a ordem em que a fila espera a onda (`refreshHills`) continuam no `World`.

/** Tabuleiro que cresce (padrão; `?cresce=0` desliga): construções sobem do chão (só a altura); copas, plantas e enfeites brotam inteiros do pé. */
const GROW_RISES = /^(wall:|roof:|house|barn|shed|farm:|mill|landmark|special:|syn:|tower)/;
const growBuf = new Float32Array(16);
/** Uma instância na onda do tabuleiro que cresce: vai de `from` a `to` a partir de `t0` (tempo do mundo); `out` = sai (encolhe e solta a vaga). */
interface Grow { pool: Pool; i: number; from: Float32Array; to: Float32Array; color: THREE.Color; t0: number; out: boolean }
const tmpM2 = new THREE.Matrix4();

/** O que a onda lê e pede ao `World`. */
export interface GrowthHost {
  /** Relógio do mundo (`__cresce` o adianta). */
  time: number;
  readonly reducedMotion: boolean;
  /** Árvores e casas emprestadas ao lote de perto (`CloseTrees.syncTrees`, `StreetHouses`): quem cresce emprestada cresce lá. */
  readonly lent: { get(p: Pool): ReadonlyMap<number, { readonly to: Pool; readonly ci: number; readonly m: Float32Array }> | undefined };
  readonly closeTouched: Set<Pool>;
  /** O anel das árvores de perto precisa se refazer. */
  closeDirty: boolean;
  /** Peças que ainda esperam nas filas das Encostas e da Paisagem viva. */
  readonly queued: number;
  flushPools(): void;
  redrawShadow(): void;
}

export class Growth {
  constructor(private readonly h: GrowthHost) {}

  /**
   * Tabuleiro que cresce (A11; o `main.ts` liga por padrão, `?cresce=0` desliga): depois de uma jogada, o que muda nas peças (a própria, as vizinhas da encosta e as da
   * fila da Paisagem viva) cresce em onda a partir do contato: cada instância vai da forma de antes à nova em `GROW.dur` s, começando
   * quando a onda (`GROW.speed`) chega a ela; o que nasce brota de quase nada e o que sai encolhe antes de soltar a vaga. Só matriz
   * de instância (nenhum triângulo ou draw call a mais) e pelo tempo do mundo (invariante 13: a foto congela, o vídeo repete). O estado
   * final é o de sempre (invariante 3), e `pending()` conta a onda, então a conferência de cena espera o fim. Carregar, desfazer e o
   * lote sem queda não animam; movimento reduzido também não.
   */
  cresce = false;
  wave: { key: number; t: number; x: number; z: number } | null = null;
  readonly growAt = new Map<number, number>();
  grows: Grow[] = [];
  /** Ligado enquanto o `World` refaz uma peça que entra na onda (`noteBake` lê). */
  growing = false;
  private growFrames = 0;
  /** Depuração (`__cresce`): instâncias que entraram na onda, que ficaram iguais (ou só mudaram de altura) e que saíram encolhendo. */
  private growStats = { reg: 0, same: 0, out: 0, bakes: [] as string[] };
  growOk() {
    return this.cresce && !this.h.reducedMotion;
  }
  /** O contato da peça com o chão: a onda nasce aqui (o instante `t` do mundo em que tocou). */
  startWave(p: Placed, t: number) {
    if (!this.growOk()) return;
    const { x, z } = hexToWorld(p.q, p.r);
    this.wave = { key: p.key, t, x, z };
    this.growStats = { reg: 0, same: 0, out: 0, bakes: [] };
  }
  /** A matriz de agora da instância (a emprestada ao lote de perto guarda a dela à parte). */
  instMatrix(pool: Pool, i: number): Float32Array {
    const rec = this.h.lent.get(pool)?.get(i);
    return rec ? rec.m.slice() : pool.matrixAt(i, new Float32Array(16));
  }
  /** Escreve a forma da instância; a emprestada ao lote de perto (`syncTrees`) cresce lá, sem voltar ao lote de longe no meio da onda. */
  growSet(pool: Pool, i: number, m: THREE.Matrix4, color: THREE.Color) {
    const rec = this.h.lent.get(pool)?.get(i);
    if (!rec) return pool.regrow(i, m, color);
    rec.m.set(m.elements);
    rec.to.setMarked(rec.ci, m, color);
    this.h.closeTouched.add(rec.to);
  }
  /** Põe a instância na forma de partida e agenda a ida à forma `to`. `from` nulo = instância nova: nasce do pé. */
  growFrom(pool: Pool, i: number, key: string, from: Float32Array | null, to: THREE.Matrix4, color: THREE.Color) {
    const end = Float32Array.from(to.elements);
    if (from && onlyMoved(from, end)) {
      this.growStats.same++;
      this.growSet(pool, i, to, color);
      return;
    }
    const w = this.wave!;
    const start = from ?? seedShape(end, GROW_RISES.test(key));
    this.growStats.reg++;
    this.growSet(pool, i, tmpM2.fromArray(start), color);
    const t0 = Math.max(this.h.time, w.t + growDelay(Math.hypot(end[12] - w.x, end[14] - w.z), HEX_R));
    this.grows.push({ pool, i, from: start, to: end, color: color.clone(), t0, out: false });
  }
  /** A instância que a forma nova não tem: encolhe na vez dela e só então solta a vaga. */
  growOut(pool: Pool, i: number, from: Float32Array) {
    const w = this.wave!;
    this.growStats.out++;
    const t0 = Math.max(this.h.time, w.t + growDelay(Math.hypot(from[12] - w.x, from[14] - w.z), HEX_R));
    this.grows.push({ pool, i, from, to: seedShape(from, GROW_RISES.test(pool.tag)), color: pool.colorAt(i, new THREE.Color()), t0, out: true });
  }
  tickGrow() {
    const still: Grow[] = [];
    // A onda só escala no lugar: o anel das árvores de perto não precisa se refazer a cada quadro dela (`Pool.set` o pediria).
    const dirty = this.h.closeDirty;
    let moved = false;
    for (const g of this.grows) {
      const u = (this.h.time - g.t0) / GROW.dur;
      if (u <= 0) {
        still.push(g);
        continue;
      }
      moved = true;
      if (u >= 1) {
        if (g.out) g.pool.remove(g.i);
        else this.growSet(g.pool, g.i, tmpM2.fromArray(g.to), g.color);
        continue;
      }
      this.growSet(g.pool, g.i, tmpM2.fromArray(growMix(g.from, g.to, g.out ? fadeEase(u) : growEase(u), growBuf)), g.color);
      still.push(g);
    }
    this.grows = still;
    this.h.closeDirty = dirty;
    if (!moved) return;
    this.h.flushPools();
    // A sombra acompanha a onda a cada 3 quadros (e no último): o custo do redesenho fica limitado no pior quadro da jogada.
    if (++this.growFrames % 3 === 0 || !still.length) this.h.redrawShadow();
    // A onda acabou: o anel das árvores de perto se refaz com as formas finais.
    if (!still.length) this.h.closeDirty = true;
  }
  /** Estas instâncias chegam já à forma final: a obra que vai reescrevê-las (`World.standing`) parte dela, e a onda não mexe mais nelas. */
  settle(slots: readonly { pool: Pool; i: number }[]) {
    if (!this.grows.length) return;
    const mine = new Map<Pool, Set<number>>();
    for (const { pool, i } of slots) (mine.get(pool) ?? mine.set(pool, new Set()).get(pool)!).add(i);
    this.grows = this.grows.filter((g) => {
      if (g.out || !mine.get(g.pool)?.has(g.i)) return true;
      this.growSet(g.pool, g.i, tmpM2.fromArray(g.to), g.color);
      return false;
    });
    if (!this.grows.length) this.h.closeDirty = true;
  }
  /** Leva a onda ao fim já (desfazer): cada instância na forma final, as que saíam soltam a vaga. */
  finishGrow() {
    for (const g of this.grows) {
      if (g.out) g.pool.remove(g.i);
      else this.growSet(g.pool, g.i, tmpM2.fromArray(g.to), g.color);
    }
    if (this.grows.length) {
      this.h.flushPools();
      this.h.closeDirty = true;
    }
    this.grows = [];
    this.growAt.clear();
    this.wave = null;
  }
  /** Depuração (`window.__cresce`): leva o mundo a `age` s depois do último contato (só para a frente) e devolve os contadores. */
  seekGrow(age: number) {
    const w = this.wave;
    if (w) this.h.time = Math.max(this.h.time, w.t + age);
    return {
      on: this.growOk(),
      age: w ? +(this.h.time - w.t).toFixed(3) : null,
      grows: this.grows.length,
      queue: this.h.queued,
      reg: this.growStats.reg,
      same: this.growStats.same,
      out: this.growStats.out,
      bakes: this.growStats.bakes.join(' '),
    };
  }

  /**
   * A peça `key` vai ser refeita (`World.rebakeHill`): devolve se as instâncias dela (`decos`) entram na onda e tira da lista o que
   * ainda crescia delas. `restore` (desfazer) não anima.
   */
  noteBake(key: number, restore: boolean, decos: readonly ({ pool: Pool; i: number } | null)[]): boolean {
    // Tabuleiro que cresce: a onda desta jogada leva cada instância da forma de agora à nova. O que ainda crescia de uma jogada anterior
    // sai da lista e parte da forma em que está (a encolher continua: não é mais desta peça).
    const grow = this.growing && !restore && !!this.wave;
    if (this.growing) this.growStats.bakes.push(`${grow ? 'g' : '-'}${key}@${(this.h.time - (this.wave?.t ?? this.h.time)).toFixed(2)}`);
    if (this.grows.length) this.grows = this.grows.filter((g) => g.out || !decos.some((sl) => sl && sl.pool === g.pool && sl.i === g.i));
    return grow;
  }

  /** Reconstrução do mapa: a onda some sem chegar ao fim (os lotes são refeitos já na forma final). */
  clear() {
    this.grows = [];
    this.growAt.clear();
    this.wave = null;
  }
}
