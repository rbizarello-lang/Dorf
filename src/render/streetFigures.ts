import * as THREE from 'three/webgpu';
import { KitMesh } from './kitMesh';
import { heave, NUMBERS } from './gait';
import type { AnimPool } from './life';
import { type Lib, instGeometry, packed } from './lib';
import { strideOf } from './materials';
import { retire } from './retire';
import type { Slices } from './slices';
import { STREET_CUT } from './streetDetail';

// A gente e os bichos do passeio na rua: os mais próximos de quem anda são desenhados num lote à parte, com a forma de um palmo (nível 3 de
// `kits/figura.ts`: rosto, mãos, roupa de época, pele contínua). O `Life` não sabe de nada: ele move as figuras como sempre, e aqui as matrizes,
// cores e poses das que estão perto são copiadas a cada quadro. No lote do mapa a figura emprestada se recolhe no vértice (`STREET_CUT`), pela
// distância até quem anda: assim nenhum índice muda e o passo continua o mesmo.

/** Alcance em volta de quem anda e quantas figuras cabem nele: passando disso, o alcance encolhe até a última que cabe. */
const REACH = 1.25, MOST = 20;
/** Onde a forma começa a ser montada, para estar pronta quando a figura chega ao alcance; e quantas formas ficam guardadas (uns 2 MB cada). */
const AHEAD = 1.9, KEEP = 36;
/** Quantas pessoas diferentes há em cada ofício (barba, cabelo e pele). */
const FACES = 4;
/** Ao lado das portas a miniatura do mapa lê como criança: de perto, gente e bichos que andam soltos ganham o que falta, sem salto na troca. */
const GROW = 0.2;
const LOOSE = /^(folk(?!:(estandarte|sacerdote|carregador|oferenda))|animal|fauna|yard|wade|egg:folk)/;
/** Altura da descida em que a gente de perto entra. */
const SHOWN = 0.6;

/** `at` e `own` = a hora do passo no lote do mapa e a da rua. */
interface Lot { mesh: KitMesh; of: { pool: AnimPool; i: number; at?: number; own?: number }[]; free: number[] }

export class StreetFigures {
  constructor(private readonly h: { readonly slices: Pick<Slices, 'run'>; figures(): Iterable<[string, AnimPool]>; readonly lib: Lib; readonly root: THREE.Object3D }) {}

  private readonly forms = new Map<string, THREE.BufferGeometry>();
  private readonly lots = new Map<string, Lot>();
  /** Falta montar uma forma de quem está perto. */
  dirty = false;
  private on = false;
  /** A forma em obra (`slices.ts`): leva alguns quadros e termina antes de a próxima começar. */
  private job: { id: string; run: Generator<void, THREE.BufferGeometry> } | null = null;

  /** Depuração (`__gente`). */
  stats() {
    let shown = 0, triangles = 0;
    for (const l of this.lots.values()) shown += l.of.filter(Boolean).length, (triangles += l.of.filter(Boolean).length * (l.mesh.geometry.getAttribute('im0') ? l.mesh.geometry.getAttribute('position').count / 3 : 0));
    return { shown, triangles, forms: this.forms.size, reach: STREET_CUT.value.z };
  }

  private close(id: string) {
    const lot = this.lots.get(id);
    if (!lot) return;
    this.h.root.remove(lot.mesh);
    lot.mesh.geometry.dispose();
    retire(lot.mesh);
    this.lots.delete(id);
  }

  /** De volta ao mapa, ou com o tema trocado: os lotes e as formas saem (um passeio longo guarda dezenas de MB delas). */
  reset() {
    for (const id of [...this.lots.keys()]) this.close(id);
    for (const g of this.forms.values()) g.dispose();
    this.forms.clear();
    this.job = null;
    this.on = false;
    STREET_CUT.value.z = 0;
  }

  private face(key: string, i: number) {
    return key.startsWith('folk:') ? (i * 7 + 3) % FACES : 0;
  }

  /**
   * Depois do `Life.update` do quadro, com quem anda em (x, z) e a descida em `t`: no alto monta as formas de quem está no destino, e só com a
   * câmera embaixo troca as figuras.
   */
  step(t: number, x: number, z: number) {
    if (!t) {
      if (this.on) this.reset();
      return;
    }
    this.on = true;
    const near: { key: string; pool: AnimPool; i: number; d: number }[] = [], around = new Set<string>();
    let missing: { id: string; make: (v: number) => Generator<void, THREE.BufferGeometry>; v: number; d: number } | null = null;
    for (const [key, pool] of this.h.figures()) {
      const make = pool.form.userData.street as ((v: number) => Generator<void, THREE.BufferGeometry>) | undefined, a = pool.mesh.instanceMatrix.array;
      if (!make || !pool.mesh.visible) continue;
      pool.mesh.geometry.userData.near = t >= SHOWN ? 1 : 0;
      for (let i = 0; i < pool.count; i++) {
        const o = i * 16, d = Math.hypot(a[o + 12] - x, a[o + 14] - z);
        if (d >= AHEAD || a[o + 5] < 0.02) continue;
        const v = this.face(key, i), id = `${key}@${v}`;
        around.add(id);
        if (d < REACH) near.push({ key, pool, i, d });
        if (!this.forms.has(id) && (!missing || d < missing.d)) missing = { id, make, v, d };
      }
    }
    // O alcance acaba no meio do caminho entre a última que cabe e a primeira que não: a que passa do número, ou a que ainda não tem a forma.
    // Quem está mais perto do que ela continua emprestado.
    near.sort((p, q) => p.d - q.d);
    const lack = missing?.d ?? Infinity, ready = near.findIndex((o) => o.d >= lack), fits = t < SHOWN ? 0 : Math.min(MOST, ready < 0 ? near.length : ready);
    STREET_CUT.value.set(x, z, t < SHOWN ? 0 : fits < near.length ? ((near[fits - 1]?.d ?? 0) + near[fits].d) / 2 : REACH);
    near.length = fits;

    const wanted = new Map<string, Map<AnimPool, Map<number, number>>>();
    for (const { key, pool, i, d } of near) {
      const id = `${key}@${this.face(key, i)}`, of = wanted.get(id) ?? wanted.set(id, new Map()).get(id)!;
      (of.get(pool) ?? of.set(pool, new Map()).get(pool)!).set(i, d);
      if (!this.lots.has(id)) this.lots.set(id, this.open(key, id));
    }
    for (const [id, lot] of this.lots) {
      const want = wanted.get(id), a = lot.mesh.instanceMatrix.array as Float32Array;
      // A vaga de cada figura não muda enquanto ela está perto: o vetor de movimento compara por índice.
      lot.of.forEach((o, s) => {
        const left = o && want?.get(o.pool);
        if (!o || left?.delete(o.i)) return;
        delete lot.of[s];
        lot.free.push(s);
        a.fill(0, s * 16, s * 16 + 16);
        // Quem entrar depois nesta vaga não herda o passo de quem saiu.
        (lot.mesh.geometry.getAttribute('iPose').array as Float32Array).fill(0, s * 4, s * 4 + 4);
      });
      if (want) for (const [pool, left] of want) for (const i of left.keys()) lot.of[lot.free.pop() ?? lot.of.length] = { pool, i };
      this.copy(id, lot, x, z);
    }
    this.dirty = !!missing;
    // Uma forma leva mais que um quadro: em fatias, uma por vez.
    if (missing) this.job ??= { id: missing.id, run: packed(missing.make(missing.v)) };
    const made = this.job && this.h.slices.run(this.job.run);
    if (!made) return;
    this.forms.set(this.job!.id, made);
    this.job = null;
    for (const [id, g] of this.forms) {
      if (this.forms.size <= KEEP) break;
      if (around.has(id)) continue;
      this.close(id);
      g.dispose();
      this.forms.delete(id);
    }
  }

  private open(key: string, id: string): Lot {
    const mesh = new KitMesh(instGeometry(this.forms.get(id)!, MOST), this.h.lib.material(key), MOST);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    (mesh.instanceMatrix.array as Float32Array).fill(0);
    this.h.root.add(mesh);
    return { mesh, of: [], free: [] };
  }

  private copy(id: string, { mesh, of }: Lot, x: number, z: number) {
    const g = mesh.geometry, m = mesh.instanceMatrix.array as Float32Array, pose = g.getAttribute('iPose'), ink = g.getAttribute('iColor'), loose = LOOSE.test(id);
    of.forEach((o, s) => {
      if (!o) return;
      const { pool, i } = o, src = pool.mesh, a = src.instanceMatrix.array, p = src.geometry.getAttribute('iPose').array, c = src.geometry.getAttribute('iColor').array;
      const d = Math.hypot(a[i * 16 + 12] - x, a[i * 16 + 14] - z), k = loose ? 1 + GROW * THREE.MathUtils.smoothstep(STREET_CUT.value.z - d, 0, 0.45) : 1;
      for (let j = 0; j < 16; j++) m[s * 16 + j] = a[i * 16 + j] * (j < 12 && j % 4 < 3 ? k : 1);
      const was = pose.array[s * 4 + 2];
      let now = p[i * 4 + 2];
      const go = strideOf(now);
      if (go >= 0) {
        // Ampliada, a pessoa dá passos maiores e menos deles, senão o pé patina; a altura do quadril vai com a hora dela.
        const at = now % 1, own = o.own === undefined ? at : (o.own + ((at - o.at! + 1) % 1) / k) % 1;
        o.at = at, o.own = own;
        now += Math.min(0.9997, own) - at;
        if (!pool.form.userData.pace) m[s * 16 + 13] += a[i * 16 + 5] * (heave(NUMBERS, at, go) - k * heave(NUMBERS, own, go));
      }
      pose.setXYZW(s, p[i * 4] * k, p[i * 4 + 1] * k, now, was || now);
      for (let j = 0; j < 3; j++) ink.array[s * 3 + j] = c[i * 3 + j];
    });
    mesh.count = of.length;
    mesh.visible = of.some(Boolean);
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    pose.needsUpdate = true;
    ink.needsUpdate = true;
  }
}
