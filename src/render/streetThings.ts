import * as THREE from 'three/webgpu';
import type { Theme } from '../themes/types';
import { epochPieces } from './boardClarity';
import { feiraJob, hasStreetForm, versionAt } from './kits/feiraDaRua';
import { hasObra, isObra, obraJob } from './kits/obrasDaRua';
import { KitMesh } from './kitMesh';
import { type Lib, instGeometry, packKit, setInstColor } from './lib';
import { type Pool, poolKey } from './pool';
import type { PropLayer, StreetProp } from './propLayer';
import { retire } from './retire';
import type { Slices } from './slices';

// O que está parado na rua do passeio (`kits/feiraDaRua.ts`): bancas da feira, barris, cestos, lenha, horta, vasos, e as toras, pedras e frutas
// da mata; e as obras de água (`kits/obrasDaRua.ts`): poços, fontes e pontes. Os mais próximos de quem anda saem da malha de enfeites (`PropLayer.lend`) ou do lote do mapa (`Pool.hide`) para um lote com a forma
// de um palmo, no material das figuras, e voltam quando ficam para trás. As moitas do tema são das árvores por distância (`CloseTrees.bushes`):
// daqui sai só a obra da forma delas.

/** Alcance em volta de quem anda: enfeite de rua, coisa da mata, serraria, poço, ponte (que se vê de uma margem à outra). */
const REACH = { prop: 1.7, wild: 1.3, yard: 2.2, well: 1.9, bridge: 2.6 };
/** Folga de quem já está emprestado, passo que pede outra rodada, quantos cabem ao todo e em cada lote. */
const KEEP = 0.3, STEP = 0.1, MOST = 40, LOT = 24;
const tmpM = new THREE.Matrix4(), tmpColor = new THREE.Color();

const reachOf = (key: string) => (key.startsWith('prop:') ? REACH.prop : key === 'logs' ? REACH.yard : key === 'bridge' ? REACH.bridge : isObra(key) ? REACH.well : REACH.wild);

interface Lot { mesh: KitMesh; full: boolean[] }
/** `m`: a matriz que o lote do mapa esconde enquanto a instância está fora. */
interface Loan { lot: Lot; s: number; m?: Float32Array; back(): void }

export class StreetThings {
  constructor(private readonly h: { readonly slices: Pick<Slices, 'run'>; readonly pools: ReadonlyMap<string, Pool>; readonly lib: Lib; readonly staticRoot: THREE.Group; layers(): Iterable<PropLayer>; leafy(on: boolean): void; readonly trees: { bark: boolean; closeDirty: boolean; readonly wants: { key: string; d: number } | null } }) {}

  private theme: Theme | null = null;
  private readonly forms = new Map<string, THREE.BufferGeometry>();
  private readonly lots = new Map<string, Lot>();
  /** Por objeto: o registro do enfeite, ou o lote do mapa e a instância. */
  private readonly loans = new Map<StreetProp | string, Loan>();
  private readonly touched = new Set<Pool | PropLayer>();
  private job: { id: string; run: Generator<void, THREE.BufferGeometry | true> } | null = null;
  private at = new THREE.Vector2(1e9, 1e9);
  private edits = 0;
  private bush = false;
  /** Falta montar uma forma, ou o mapa mexeu num dos emprestados. */
  dirty = true;

  /** Depuração (`__banca`). */
  stats() {
    let triangles = 0;
    for (const l of this.lots.values()) triangles += (l.full.filter(Boolean).length * l.mesh.geometry.getAttribute('position').count) / 3;
    return { shown: this.loans.size, triangles, forms: [...this.forms.keys()], bush: this.bush };
  }

  private release(of: StreetProp | string) {
    const loan = this.loans.get(of);
    if (!loan) return;
    this.loans.delete(of);
    loan.back();
    const { lot, s } = loan, im = lot.mesh.instanceMatrix;
    (im.array as Float32Array).fill(0, s * 16, s * 16 + 16);
    im.needsUpdate = true;
    lot.full[s] = false;
    this.fit(lot);
  }
  /** Desenha só até a última vaga cheia: vaga vazia com escala zero ainda custaria os vértices todos. */
  private fit({ mesh, full }: Lot) {
    mesh.count = full.lastIndexOf(true) + 1;
    mesh.visible = mesh.count > 0;
  }
  /** O lote do mapa vai mexer numa instância emprestada: ela volta antes. */
  private readonly giveBack = (p: Pool, i: number) => {
    const of = this.name(p, i);
    if (!this.loans.has(of)) return;
    this.release(of);
    this.dirty = true;
  };
  private readonly ids = new WeakMap<Pool, number>();
  private last = 0;
  private name(p: Pool, i: number) {
    let id = this.ids.get(p);
    if (!id) this.ids.set(p, (id = ++this.last));
    return `${id}:${i}`;
  }

  private flush() {
    for (const p of this.touched) p.flush();
    this.touched.clear();
  }

  /** Devolve tudo ao mapa; lotes e formas ficam, para a próxima rodada. */
  restore() {
    for (const of of [...this.loans.keys()]) this.release(of);
    for (const p of this.h.pools.values()) if (p.guard === this.giveBack) p.guard = null;
    this.flush();
    this.dirty = true;
  }

  /** Devolve tudo e solta lotes e formas. `forget` = as malhas do mapa já se foram. */
  reset(forget = false) {
    if (forget) this.loans.clear(), this.touched.clear();
    else this.restore();
    this.h.leafy(false);
    this.h.trees.bark = false;
    this.h.lib.dropTrees();
    if (this.bush) this.h.lib.dropBush();
    for (const { mesh } of this.lots.values()) {
      this.h.staticRoot.remove(mesh);
      mesh.geometry.dispose();
      retire(mesh);
    }
    this.lots.clear();
    for (const g of this.forms.values()) g.dispose();
    this.forms.clear();
    this.job = null;
    this.bush = false;
    this.dirty = true;
  }

  private make(theme: Theme, id: string): Generator<void, THREE.BufferGeometry | true> {
    if (id === 'bush') return this.h.lib.bushJob(theme);
    if (id.startsWith('tree:')) return this.h.lib.treeJob(theme, id);
    const [key, v] = id.split('@'), { walls, roofs } = theme.houses[0];
    const colors = { wood: theme.trunk, stone: theme.rock, wall: walls[0], roof: roofs[0], wares: theme.details?.wares, bridge: theme.bridge, epoch: epochPieces ? theme.epoch : undefined };
    return isObra(key) ? obraJob(key, colors) : feiraJob(key, colors, +v);
  }
  private work() {
    const made = this.h.slices.run(this.job!.run);
    if (!made) return;
    if (made === true) this.job!.id === 'bush' ? (this.bush = true) : (this.h.trees.closeDirty = true);
    else this.forms.set(this.job!.id, packKit(made));
    this.job = null;
    this.dirty = true;
  }

  /** Um quadro do passeio, com quem anda em (x, z); `on` falso = de volta ao mapa. Com peças a refazer no meio do passeio, o `World` chama `restore`. */
  step(theme: Theme, on: boolean, x: number, z: number) {
    if (!on) {
      if (this.theme) this.reset();
      this.theme = null;
      return;
    }
    if (theme !== this.theme) this.reset(), (this.theme = theme);
    if (this.job) this.work();
    this.h.leafy(this.bush);
    this.h.trees.bark = true;
    let edits = 0;
    for (const l of this.h.layers()) edits += l.edits;
    const wanted = this.h.trees.wants, tree = wanted && !this.job && !this.h.lib.streetGeos.has(wanted.key) ? wanted : null;
    if (edits === this.edits && !this.dirty && !tree && Math.hypot(x - this.at.x, z - this.at.y) < STEP) return;
    this.edits = edits;
    this.at.set(x, z);
    const near: { of: StreetProp | string; id: string; d: number; m: ArrayLike<number>; o: number; lend(): Omit<Loan, 'lot' | 's'> & { color: THREE.Color } }[] = [];
    let missing = '', miss = Infinity;
    const seen = (key: string, of: StreetProp | string, m: ArrayLike<number>, o: number, lend: (typeof near)[number]['lend']) => {
      const d = Math.hypot(m[o + 12] - x, m[o + 14] - z) - (this.loans.has(of) ? KEEP : 0);
      if (d > reachOf(key)) return;
      const id = `${key}@${versionAt(key, m[o + 12], m[o + 14])}`;
      if (this.forms.has(id)) near.push({ of, id, d, m, o, lend });
      else if (d < miss) (miss = d), (missing = id);
    };
    for (const layer of this.h.layers()) for (const p of layer.street()) seen(p.key, p, p.m, 0, () => {
      layer.lend(p, true);
      this.touched.add(layer);
      return { color: p.color, back: () => (layer.lend(p, false), this.touched.add(layer)) };
    });
    let bushes = false;
    for (const [id, p] of this.h.pools) {
      const key = poolKey(id);
      bushes ||= key === 'bush';
      if (isObra(key) ? !hasObra(key, { wood: '', stone: '', roof: '', bridge: theme.bridge, epoch: epochPieces ? theme.epoch : undefined }) : !hasStreetForm(key)) continue;
      const a = p.mesh.instanceMatrix.array;
      for (let i = 0; i < p.count; i++) {
        const of = this.name(p, i), m = this.loans.get(of)?.m;
        if (!m && a[i * 16 + 5] === 0) continue;
        seen(key, of, m ?? a, m ? 0 : i * 16, () => {
          const was = p.matrixAt(i, new Float32Array(16)), color = p.colorAt(i, tmpColor);
          p.guard = this.giveBack;
          p.hide(i);
          this.touched.add(p);
          return { m: was, color, back: () => (p.show(i, was), this.touched.add(p)) };
        });
      }
    }
    near.sort((p, q) => p.d - q.d);
    near.length = Math.min(near.length, MOST);
    const keep = new Set(near.map((n) => n.of));
    for (const of of [...this.loans.keys()]) if (!keep.has(of)) this.release(of);
    for (const { of, id, m, o, lend } of near) {
      if (this.loans.has(of)) continue;
      const lot = this.lots.get(id) ?? this.open(id);
      const s = lot.full.indexOf(false);
      if (s < 0) continue;
      tmpM.fromArray(m, o);
      const { color, back, m: was } = lend();
      lot.mesh.setMatrixAt(s, tmpM);
      setInstColor(lot.mesh, s, color);
      lot.mesh.instanceMatrix.needsUpdate = lot.mesh.geometry.getAttribute('iColor').needsUpdate = true;
      lot.full[s] = true;
      this.fit(lot);
      this.loans.set(of, { lot, s, m: was, back });
    }
    this.flush();
    if (tree && tree.d < miss) missing = tree.key;
    if (!missing && bushes && !this.bush) missing = 'bush';
    this.dirty = !!missing;
    if (missing && !this.job) this.job = { id: missing, run: this.make(theme, missing) };
  }

  private open(id: string): Lot {
    const mesh = new KitMesh(instGeometry(this.forms.get(id)!, LOT), this.h.lib.mats.figure, LOT);
    // Vaga sem ninguém fica com escala zero.
    (mesh.instanceMatrix.array as Float32Array).fill(0);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    this.h.staticRoot.add(mesh);
    const lot = { mesh, full: Array<boolean>(LOT).fill(false) };
    this.lots.set(id, lot);
    return lot;
  }
}
