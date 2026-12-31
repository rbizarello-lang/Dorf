import * as THREE from 'three/webgpu';
import { warmZoom } from './boardClarity';
import type { CameraRig } from './cameraRig';
import type { Lib } from './lib';
import { Pool, poolKey } from './pool';
import type { Quality } from './post';

// As árvores por distância, tiradas do world.ts (ponto 7 da auditoria): a versão leve de longe dos lotes e os anéis que emprestam as
// árvores de miniatura perto da câmera. O `World` cria a classe e a chama; o que ela lê dele chega pelo `CloseTreesHost`. O aquecimento
// do zoom (`World.prepareZoom`) e a criação dos lotes (`World.pool`) continuam no `World`.

// Árvores de miniatura: o lote de cada espécie fica SEMPRE na forma de longe (nível 2), e só as árvores que a câmera vê de
// perto passam, emprestadas, para um lote à parte (`CloseTrees.syncTrees`). O custo acompanha o que está na tela, não o tamanho
// do tabuleiro: com 300 peças, trocar todos os lotes para a vista de jogo punha 37% de triângulos na cena da Holanda.
// - Anel de perto (nível 0, da Alta para cima, câmera a menos de `TREE_CLOSE`, do `world.ts`): as `CLOSE_MAX` árvores mais próximas do
//   chão entre o alvo da câmera e o olho, a até `CLOSE_R` dele (a árvore grande conta como mais perto). Uma árvore de perto tem 5 a 12 vezes os triângulos da vista de jogo.
// - Anel do meio (nível 1, a vista de jogo): as árvores dentro da tela (com `MID_IN` de margem; a que já está emprestada só
//   sai depois de `MID_KEEP`) e mais perto do olho que a distância em que a mata inteira vira a versão leve; no máximo
//   `MID_MAX` (vezes o alcance do nível), as mais próximas primeiro.
const CLOSE_R = 4, CLOSE_OUT = 0.6, CLOSE_MAX = 140, CLOSE_STEP = 0.3, CLOSE_EVERY = 4;
export const MID_MAX = 2600;
/** Moitas de folha miúda em volta de quem anda na rua: alcance, folga de quem já está nele e quantas cabem. */
const BUSH_R = 1.3, BUSH_OUT = 0.25, BUSH_MAX = 24;
/** O mesmo das árvores com a casca à vista (`Lib.treeJob`). */
const BARK_R = 1.7, BARK_OUT = 0.25, BARK_MAX = 24;
/** 0 = perto, 1 = vista de jogo, 2 = a um palmo, só no passeio na rua. */
type Tier = 0 | 1 | 2;
const MID_IN = 1.12, MID_KEEP = 1.3, MID_DEEP = 1.06;
const tmpM = new THREE.Matrix4();
const tmpVP = new THREE.Matrix4();
const tmpColor = new THREE.Color();

/** O que as árvores por distância leem do `World`. */
export interface CloseTreesHost {
  readonly pools: ReadonlyMap<string, Pool>;
  readonly lib: Lib;
  readonly staticRoot: THREE.Group;
  readonly camera: THREE.PerspectiveCamera;
  readonly rig: CameraRig;
  readonly quality: Quality;
}

export class CloseTrees {
  constructor(private readonly h: CloseTreesHost) {}

  /**
   * Versão leve de longe: pedras, serras, plantações (O6), capim, flores e as árvores sem miniatura trocam de forma no lote inteiro
   * (`Lib.farGeo`, `Pool.retarget`: mesmas instâncias e cores, sem lote novo). As árvores de miniatura e os arbustos não: o lote deles é sempre
   * o de longe. A metade fina das plantas (`~`) fica de fora: a essa distância ela já está escondida.
   */
  farTrees = false;
  /** As plantas com forma do meio (`Lib.midGeo`, hoje a tulipa) estão nela, as duas metades: a flor tem poucos pixels e a imagem é a mesma. */
  midPlants = false;
  setForms(far: boolean, mid: boolean) {
    if (far === this.farTrees && mid === this.midPlants) return;
    const was = [...this.h.pools].filter(([, pool]) => !this.miniPools.has(pool)).map(([id, pool]) => [pool, poolKey(id), this.form(poolKey(id))] as const);
    this.farTrees = far;
    this.midPlants = mid;
    for (const [pool, k, a] of was) {
      const b = this.form(k);
      if (a !== b && b) pool.retarget(b, warmZoom);
    }
  }
  /** A forma que a distância de agora pede para o lote `key` (com o `~` da metade fina). */
  form(key: string) {
    const fine = key.endsWith('~'), base = fine ? key.slice(0, -1) : key, lib = this.h.lib;
    if (this.farTrees && !fine) return lib.lodGeo(base, 2);
    return (this.midPlants ? lib.midGeo(base) : null) ?? lib.lodGeo(base, 1);
  }

  /** A versão de perto só entra da Alta para cima: a Média e a Baixa ficam com a da vista de jogo. */
  get closeTrees() {
    return this.h.quality !== 'medium' && this.h.quality !== 'low';
  }
  /** Lotes de árvores de miniatura e de arbustos (na forma de longe): só eles emprestam. */
  readonly miniPools = new Set<Pool>();
  /** Lotes de perto (`Lib.closeGeo`) e da vista de jogo (nível 1), um por lote de origem que já emprestou alguma árvore. */
  readonly closePools = new Map<Pool, Pool>();
  readonly midPools = new Map<Pool, Pool>();
  /** Lotes das árvores a um palmo de quem anda na rua (`Lib.streetGeos`). */
  readonly barkPools = new Map<Pool, Pool>();
  /** Árvores emprestadas: por lote de origem, a instância de lá, a do lote que a recebeu, a matriz guardada e o anel (`Tier`). */
  readonly lent = new Map<Pool, Map<number, { to: Pool; ci: number; m: Float32Array; tier: Tier; seen: number }>>();
  private lentCount: [number, number, number] = [0, 0, 0];
  private ringOn = false;
  closeOn = false;
  private midOn = false;
  private closeAt = new THREE.Vector2(1e9, 1e9);
  private ringEye = new THREE.Vector3(1e9, 1e9, 1e9);
  private ringAspect = 0;
  private closeClock = 0;
  private ringSync = 0;
  /** Uma peça assentou ou foi refeita: as árvores dela podem ter entrado num anel. */
  closeDirty = false;
  private bushesOn = false;
  /** No passeio, com a moita de perto já montada (`Lib.bushJob`): as que rodeiam o olho passam para ela. */
  get bushes() { return this.bushesOn; }
  set bushes(on: boolean) {
    if (on === this.bushesOn) return;
    this.bushesOn = on;
    this.closeDirty = true;
    if (on) return;
    // De volta ao mapa, a moita de perto não ocupa memória: devolve as emprestadas e solta o lote (a forma é de quem a montou).
    for (const p of [...this.closePools.keys()]) if (p.tag === 'bush') this.close(this.closePools, p, 0);
    this.flushClose();
  }
  /** Devolve as árvores que um lote emprestado tem e o solta. */
  private close(pools: Map<Pool, Pool>, p: Pool, tier: Tier) {
    for (const [i, rec] of [...(this.lent.get(p) ?? [])]) if (rec.tier === tier) this.unlend(p, i);
    const to = pools.get(p)!;
    pools.delete(p);
    this.closeTouched.delete(to);
    to.dispose();
  }
  private barkOn = false;
  /** A espécie mais próxima de quem anda que ainda não tem a forma de rua, e a distância até ela. */
  wants: { key: string; d: number } | null = null;
  /** No passeio na rua: as árvores que rodeiam o olho passam para a forma com casca, à medida que `StreetThings` as monta. */
  set bark(on: boolean) {
    if (on === this.barkOn) return;
    this.barkOn = this.closeDirty = on;
    if (on) return;
    this.wants = null;
    this.closeDirty = true;
    for (const p of [...this.barkPools.keys()]) this.close(this.barkPools, p, 2);
    this.flushClose();
  }
  private treesGrew = () => {
    this.closeDirty = true;
  };
  /** Devolve a árvore `i` do lote `p` ao lote de origem (chamado pelo próprio lote antes de mexer nela). */
  private unlend = (p: Pool, i: number) => {
    const of = this.lent.get(p), rec = of?.get(i);
    if (!rec) return;
    p.show(i, rec.m);
    rec.to.remove(rec.ci);
    this.closeTouched.add(p).add(rec.to);
    of!.delete(i);
    this.lentCount[rec.tier]--;
    this.closeDirty = true;
  };
  detailPool(p: Pool, tier: Tier) {
    const pools = tier === 0 ? this.closePools : tier === 2 ? this.barkPools : this.midPools;
    let to = pools.get(p);
    if (!to) {
      const geo = tier === 0 ? this.h.lib.closeGeo(p.tag)! : tier === 2 ? this.h.lib.streetGeos.get(p.tag)! : this.h.lib.lodGeo(p.tag, 1)!;
      const initial = tier === 1 ? 128 : tier ? BARK_MAX : 32;
      const cap = warmZoom && tier < 2 ? Math.max(initial, Math.min(p.count, tier === 0 ? CLOSE_MAX : MID_MAX)) : initial;
      to = new Pool(geo, this.h.lib.material(p.tag), this.h.staticRoot, this.h.lib.castsShadow(p.tag), cap);
      to.mesh.visible = false;
      to.tag = p.tag;
      pools.set(p, to);
    }
    return to;
  }
  private lend(p: Pool, i: number, tier: Tier, seen: number) {
    const to = this.detailPool(p, tier);
    const m = p.matrixAt(i, new Float32Array(16));
    const ci = to.add(tmpM.fromArray(m), p.colorAt(i, tmpColor));
    p.hide(i);
    this.closeTouched.add(p).add(to);
    let of = this.lent.get(p);
    if (!of) this.lent.set(p, (of = new Map()));
    of.set(i, { to, ci, m, tier, seen });
    this.lentCount[tier]++;
  }
  /** Árvores de miniatura agora (`window.__arvores`): quantas no nível de perto (`lent`) e no da vista de jogo (`mid`), e em quantos lotes. */
  closeStats() {
    const live = (m: Map<Pool, Pool>) => [...m.values()].filter((p) => p.live > 0).length;
    return { on: this.closeOn, lent: this.lentCount[0], pools: live(this.closePools), max: CLOSE_MAX, bark: this.lentCount[2], mid: this.lentCount[1], midPools: live(this.midPools), far: this.farTrees };
  }
  /** Lotes em que o empréstimo mexeu desde o último envio à GPU. */
  readonly closeTouched = new Set<Pool>();
  flushClose() {
    for (const p of this.closeTouched) p.flush();
    this.closeTouched.clear();
    // Lote emprestado vazio não desenha (as instâncias soltas ficam com escala zero, mas a chamada continuaria lá).
    for (const p of this.closePools.values()) p.mesh.visible = p.live > 0;
    for (const p of this.midPools.values()) p.mesh.visible = p.live > 0;
    for (const p of this.barkPools.values()) p.mesh.visible = p.live > 0;
  }
  unlendAll() {
    for (const [p, of] of this.lent) for (const i of [...of.keys()]) this.unlend(p, i);
    this.flushClose();
  }
  // Candidatas ao anel do meio na rodada (vetores reaproveitados: a rodada roda a cada peça que assenta).
  private ringP: Pool[] = [];
  private ringI: number[] = [];
  private ringD: number[] = [];
  /**
   * Árvores de miniatura por distância: as que estão na tela e perto do olho passam, emprestadas, para o lote da vista de jogo
   * (`mid`), e as mais próximas do alvo da câmera, para o lote de perto (`close`); a instância de origem fica escondida até a
   * árvore sair do anel (ou até a peça ser refeita: `Pool.guard`). `depth` é a distância ao olho além da qual a árvore fica na
   * forma de longe e `cap`, o teto do anel do meio. Só aparência; nada disto entra na conferência de cena (`sceneSig` devolve
   * tudo antes de ler).
   */
  syncTrees(mid: boolean, close: boolean, depth: number, cap: number) {
    this.closeClock++;
    if (!this.miniPools.size) return;
    if (!mid && !close) {
      if (this.ringOn) this.unlendAll();
      this.ringOn = this.closeOn = this.midOn = false;
      return;
    }
    const cam = this.h.camera, tx = this.h.rig.target.x, tz = this.h.rig.target.z;
    const moved = !this.ringOn || mid !== this.midOn || close !== this.closeOn || Math.hypot(tx - this.closeAt.x, tz - this.closeAt.y) > CLOSE_STEP || cam.position.distanceTo(this.ringEye) > CLOSE_STEP
      // A janela que muda de forma muda o que cabe na tela, com a câmera parada.
      || cam.aspect !== this.ringAspect;
    if (!moved && !this.closeDirty) return;
    // Câmera andando: no máximo uma rodada a cada `CLOSE_EVERY` quadros (em quadros, não em tempo: o `?timescale=` encolhe o
    // `dt` que chega aqui). A peça que assentou ou foi refeita não espera: as árvores dela apareceriam um instante na forma de longe.
    if (!this.closeDirty && this.ringOn && this.closeClock < CLOSE_EVERY) return;
    this.closeClock = 0;
    this.ringOn = true;
    this.midOn = mid;
    this.closeOn = close;
    this.closeAt.set(tx, tz);
    this.ringEye.copy(cam.position);
    this.ringAspect = cam.aspect;
    cam.updateMatrixWorld();
    const e = tmpVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    const sync = ++this.ringSync;
    const near: { p: Pool; i: number; d: number }[] = [], trunks: { p: Pool; i: number; d: number }[] = [];
    this.wants = null;
    const ex = cam.position.x - tx, ez = cam.position.z - tz, ee = Math.max(1e-6, ex * ex + ez * ez);
    // A moita só tem dois níveis. Não disputa as vagas das árvores e conserva as folhas
    // até sair do quadro, inclusive no fundo de uma tomada com a câmera baixa.
    const shrubs: [Pool, number][] = [], hedge: { p: Pool; i: number; d: number }[] = [], leafy = this.bushesOn && close;
    const P = this.ringP, I = this.ringI, D = this.ringD;
    P.length = I.length = D.length = 0;
    for (const p of this.miniPools) {
      const bush = p.tag === 'bush';
      const of = this.lent.get(p), a = p.mesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < p.count; i++) {
        const rec = of?.get(i), o = i * 16;
        // Instância solta (escala zero) não é árvore; a emprestada também está zerada, mas tem a matriz guardada.
        if (!rec && a[o] === 0 && a[o + 2] === 0 && a[o + 5] === 0) continue;
        const x = rec ? rec.m[12] : a[o + 12], y = (rec ? rec.m[13] : a[o + 13]) + (bush ? 0.04 : 0.25), z = rec ? rec.m[14] : a[o + 14];
        if (close && !bush) {
          // Casca é das árvores: as plantas dos jardins (`verde:`) seguem no anel de perto.
          if (this.barkOn && p.tag.startsWith('tree:')) {
            const d = Math.hypot(x - cam.position.x, z - cam.position.z) - (rec?.tier === 2 ? BARK_OUT : 0);
            if (d < BARK_R) {
              if (this.h.lib.streetGeos.has(p.tag)) {
                trunks.push({ p, i, d });
                continue;
              }
              if (this.h.lib.closeGeo(p.tag) && !(this.wants && this.wants.d <= d)) this.wants = { key: p.tag, d };
            }
          }
          // A que já está no anel vale um pouco mais perto do que é: o teto não fica trocando duas árvores vizinhas.
          // Conta do chão entre o alvo e o olho (a árvore em primeiro plano é a maior da tela, por mais longe que o alvo esteja), e a
          // árvore grande (o plátano da praça, a anciã) vale mais perto: ela ocupa a tela como uma comum a menos distância.
          const t = Math.min(1, Math.max(0, ((x - tx) * ex + (z - tz) * ez) / ee));
          const big = rec ? Math.hypot(rec.m[0], rec.m[1], rec.m[2]) : Math.hypot(a[o], a[o + 1], a[o + 2]);
          const d = Math.hypot(x - tx - ex * t, z - tz - ez * t) / Math.max(1, big / 1.5) - (rec?.tier === 0 ? CLOSE_OUT : 0);
          if (d < CLOSE_R) {
            near.push({ p, i, d });
            continue;
          }
        }
        if (leafy && bush) {
          const d = Math.hypot(x - cam.position.x, z - cam.position.z) - (rec?.tier === 0 ? BUSH_OUT : 0);
          if (d < BUSH_R) {
            hedge.push({ p, i, d });
            continue;
          }
        }
        if (!mid) continue;
        const keep = rec?.tier === 1, k = keep ? MID_KEEP : MID_IN;
        const w = e[3] * x + e[7] * y + e[11] * z + e[15];
        if (bush) {
          // A folga em unidades do mundo cobre a largura da moita e o passo da câmera.
          const limit = k * w + 0.55 * Math.max(e[5], Math.abs(e[0]), Math.abs(e[8]));
          if (w > 0 && Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) <= limit && Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) <= limit) shrubs.push([p, i]);
          continue;
        }
        if (w <= 0 || w > depth * (keep ? MID_DEEP : 1)) continue;
        if (Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12]) > k * w || Math.abs(e[1] * x + e[5] * y + e[9] * z + e[13]) > k * w) continue;
        P.push(p);
        I.push(i);
        D.push(keep ? w * 0.97 : w);
      }
    }
    // O que passa do teto da rua entra no anel de perto, à frente das outras.
    trunks.sort((a, b) => a.d - b.d);
    near.push(...trunks.splice(BARK_MAX).map((n) => ({ ...n, d: 0 })));
    near.sort((a, b) => a.d - b.d);
    // O que passa do teto de perto fica no anel do meio, à frente das outras.
    if (mid) for (let n = CLOSE_MAX; n < near.length; n++) (P.push(near[n].p), I.push(near[n].i), D.push(0));
    if (near.length > CLOSE_MAX) near.length = CLOSE_MAX;
    let order: number[] | null = null;
    if (P.length > cap) {
      order = P.map((_, n) => n).sort((a, b) => D[a] - D[b]);
      order.length = cap;
    }
    // Quem já está no anel certo fica; o resto volta ao lote de origem antes de as novas entrarem (as vagas são reusadas).
    const todo: [Pool, number, Tier][] = [];
    const want = (p: Pool, i: number, tier: Tier) => {
      const rec = this.lent.get(p)?.get(i);
      if (rec && rec.tier === tier) rec.seen = sync;
      else todo.push([p, i, tier]);
    };
    for (const n of trunks) want(n.p, n.i, 2);
    for (const n of near) want(n.p, n.i, 0);
    hedge.sort((a, b) => a.d - b.d).forEach(({ p, i }, n) => want(p, i, n < BUSH_MAX ? 0 : 1));
    for (const [p, i] of shrubs) want(p, i, 1);
    if (order) for (const n of order) want(P[n], I[n], 1);
    else for (let n = 0; n < P.length; n++) want(P[n], I[n], 1);
    for (const [p, of] of this.lent) for (const [i, rec] of of) if (rec.seen !== sync) this.unlend(p, i);
    for (const [p, i, tier] of todo) this.lend(p, i, tier, sync);
    // O empréstimo mexeu só em matrizes: o que mudou não foi a peça, e a troca não pede outra rodada.
    this.closeDirty = false;
    this.flushClose();
  }

  /** Lote novo de árvore de miniatura (`World.pool`): passa a emprestar, devolve a árvore antes de mexer nela e avisa quando cresce. */
  adopt(p: Pool) {
    p.guard = this.unlend;
    p.grew = this.treesGrew;
    this.miniPools.add(p);
  }

  /** Reconstrução do mapa: os lotes emprestados saem e os anéis recomeçam (`farTrees` é da câmera e fica). */
  clear() {
    for (const p of this.closePools.values()) p.dispose();
    for (const p of this.midPools.values()) p.dispose();
    for (const p of this.barkPools.values()) p.dispose();
    this.barkPools.clear();
    this.closePools.clear();
    this.midPools.clear();
    this.miniPools.clear();
    this.lent.clear();
    this.closeTouched.clear();
    this.lentCount = [0, 0, 0];
    this.closeOn = this.midOn = this.ringOn = false;
  }
}
