import * as THREE from 'three/webgpu';
import { housesAtEra } from '../themes/progress';
import type { Theme } from '../themes/types';
import { STREET_HOUSES } from './kits/casasDaRua';
import { fechaPorBaixo } from './kits/fachada';
import { BODY, type Lib, roofSignal } from './lib';
import { Pool, poolKey } from './pool';
import { wallCode } from './streetDetail';
import { FOOT_HALF } from './tileBuilder';

// As casas do passeio na rua (`Theme.streetHouses`): as mais próximas de quem anda saem do lote do mapa, emprestadas, para um lote com a
// casa inteira (porta, caixilho, cordões, telha por telha), como as árvores de perto em `closeTrees.ts`. No mapa nenhuma está emprestada.
// Cada forma é montada na primeira vez que alguém chega perto dela, uma por quadro, durante a descida.
/** Alcance em volta de quem anda, a folga de quem já está emprestada, o teto de casas e o passo que pede outra rodada. */
const REACH = 3, KEEP = 0.5, MAX = 40, STEP = 0.12;
const tmpM = new THREE.Matrix4(), tmpColor = new THREE.Color();

type Form = Record<'wall' | 'roof', THREE.BufferGeometry>;
interface Loan { to: Pool; ci: number; m: Float32Array }

export class StreetHouses {
  constructor(private readonly h: { readonly pools: ReadonlyMap<string, Pool>; readonly lib: Lib; readonly staticRoot: THREE.Group }) {}

  private theme: Theme | null = null;
  private readonly forms = new Map<string, Form | null>();
  private readonly lots = new Map<string, Pool>();
  private readonly lent = new Map<Pool, Map<number, Loan>>();
  private readonly touched = new Set<Pool>();
  private at = new THREE.Vector2(1e9, 1e9);
  /** Falta montar uma forma, ou uma peça mexeu numa casa: a rodada se repete no próximo quadro. */
  private dirty = true;

  /** Depuração (`__casas`): quantas casas estão emprestadas e quantas formas já foram montadas. */
  stats() {
    let houses = 0;
    for (const [p, of] of this.lent) if (p.tag.startsWith('wall:')) houses += of.size;
    return { houses, forms: [...this.forms.values()].filter(Boolean).length };
  }

  private readonly giveBack = (p: Pool, i: number) => {
    const of = this.lent.get(p), loan = of?.get(i);
    if (!loan) return;
    p.show(i, loan.m);
    loan.to.remove(loan.ci);
    of!.delete(i);
    this.touched.add(p).add(loan.to);
    this.dirty = true;
  };

  private flush() {
    for (const p of this.touched) p.flush();
    this.touched.clear();
    for (const p of this.lots.values()) p.mesh.visible = p.live > 0;
  }

  /** Devolve todas ao mapa. */
  restore() {
    if (!this.lent.size) return;
    for (const [p, of] of this.lent) {
      for (const i of [...of.keys()]) this.giveBack(p, i);
      p.guard = null;
    }
    this.lent.clear();
    this.flush();
    this.dirty = true;
  }

  /** O mapa vai trocar de casas (era, tema, mapa refeito): devolve as emprestadas e solta os lotes. `forget` = os lotes do mapa já se foram. */
  reset(forget = false) {
    if (forget) this.lent.clear();
    else this.restore();
    this.touched.clear();
    for (const p of this.lots.values()) p.dispose();
    this.lots.clear();
    this.dirty = true;
  }

  private form(i: number): Form | null | undefined {
    return this.forms.get(`${this.h.lib.era}:${i}`);
  }
  private build(theme: Theme, i: number) {
    const era = this.h.lib.era, k = housesAtEra(theme, era)[i], made = STREET_HOUSES[theme.streetHouses!](k, theme.window), body = BODY[k.body];
    if (made) (made.wall = fechaPorBaixo(made.wall, body.w * FOOT_HALF, body.d * FOOT_HALF)).userData.near = wallCode(k);
    this.forms.set(`${era}:${i}`, made && { wall: made.wall, roof: roofSignal(k, made.roof, made.ridge) });
  }

  /** Um quadro do passeio, com quem anda em (x, z); `on` falso = de volta ao mapa. */
  step(theme: Theme, on: boolean, x: number, z: number) {
    if (!on || !theme.streetHouses) return this.restore();
    if (theme !== this.theme) {
      this.reset();
      for (const f of this.forms.values()) f?.wall.dispose(), f?.roof.dispose();
      this.forms.clear();
      this.theme = theme;
    }
    if (!this.dirty && Math.hypot(x - this.at.x, z - this.at.y) < STEP) return;
    this.dirty = false;
    this.at.set(x, z);
    let missing = -1, miss = Infinity;
    for (const part of ['wall', 'roof'] as const) {
      const near: { p: Pool; i: number; d: number }[] = [];
      for (const [id, p] of this.h.pools) {
        const key = poolKey(id);
        if (!key.startsWith(part + ':')) continue;
        const of = this.lent.get(p), a = p.mesh.instanceMatrix.array as Float32Array, form = this.form(+key.slice(5));
        if (form === null) continue;
        for (let i = 0; i < p.count; i++) {
          const loan = of?.get(i), o = i * 16;
          if (!loan && a[o + 5] === 0) continue;
          const d = Math.hypot((loan ? loan.m[12] : a[o + 12]) - x, (loan ? loan.m[14] : a[o + 14]) - z) - (loan ? KEEP : 0);
          if (d > REACH) continue;
          if (form) near.push({ p, i, d });
          else if (d < miss) (miss = d), (missing = +key.slice(5));
        }
      }
      near.sort((p, q) => p.d - q.d);
      near.length = Math.min(near.length, MAX);
      const keep = new Map<Pool, Set<number>>();
      for (const { p, i } of near) (keep.get(p) ?? keep.set(p, new Set()).get(p)!).add(i);
      for (const [p, of] of this.lent) if (p.tag.startsWith(part)) for (const i of [...of.keys()]) if (!keep.get(p)?.has(i)) this.giveBack(p, i);
      for (const { p, i } of near) if (!this.lent.get(p)?.has(i)) this.lend(part, p, i);
    }
    this.flush();
    // Devolver as que ficaram longe não pede outra rodada; montar a forma que falta, sim.
    this.dirty = missing >= 0;
    if (missing >= 0) this.build(theme, missing);
  }

  private lend(part: 'wall' | 'roof', p: Pool, i: number) {
    let to = this.lots.get(p.tag);
    if (!to) {
      to = new Pool(this.form(+p.tag.slice(5))![part], this.h.lib.material(p.tag), this.h.staticRoot, this.h.lib.castsShadow(p.tag), MAX);
      to.tag = p.tag;
      this.lots.set(p.tag, to);
    }
    const m = p.matrixAt(i, new Float32Array(16)), ci = to.add(tmpM.fromArray(m), p.colorAt(i, tmpColor));
    p.guard = this.giveBack;
    p.hide(i);
    let of = this.lent.get(p);
    if (!of) this.lent.set(p, (of = new Map()));
    of.set(i, { to, ci, m });
    this.touched.add(p).add(to);
  }
}
