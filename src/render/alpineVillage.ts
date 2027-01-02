// Implantação dos chalés pelo relevo (`Theme.alpineVillage`): escolhe entre a vila de encosta, a de patamares e a orgânica lendo o chão que
// segura as casas, traça a chegada à torre e a rua da curva de nível e acomoda as mesmas casas em volta delas. Sem sorteio e sem three: ou a
// implantação inteira cabe, ou a vila fica como era.
import { edgeMid, INR } from '../core/hex';
import type { AlpineRules } from '../themes/types';
import { offMark } from './churchyard';
import { houseGrowth } from './livingBuild';
import { roofLot, separateLots } from './villageAccess';

type Point = [number, number];
type Roof = ReturnType<typeof roofLot>;

export interface AlpineLot {
  x: number;
  z: number;
  ry: number;
  hw: number;
  hd: number;
  /** Meias medidas da fundação, que fica fora da rua; o beiral pode cobrir a beira dela, como em toda vila. */
  fw: number;
  fd: number;
  /** Anexo (galpão, poço, lenha): não precisa de frente para a rua. */
  annex?: boolean;
}

export interface AlpinePlan {
  /** A encosta, B patamares, C orgânica. */
  kind: 'A' | 'B' | 'C';
  entry: number;
  /** A chegada da borda de baixo à torre e os braços da rua da curva de nível; as outras bordas ficam com a rua de sempre. */
  streets: Point[][];
  /** As passagens das outras bordas de vila, em que arrimo também não fica. */
  passages: Point[][];
  /** Na orgânica, a cota do meio da escada: o corte fica ali e em nenhum outro lugar. */
  cut?: number;
  /** O trecho reto em que a escada tem de caber. */
  climb?: [Point, Point];
  /** Largos: x, z e raio. */
  plazas: [number, number, number][];
  lots: AlpineLot[];
  /** Beirais com o crescimento inteiro da Paisagem viva. */
  roofs: Roof[];
}

/** Meia largura da rua com o acostamento, a faixa que casa nenhuma ocupa. */
const LANE = 0.048;
/** Quanto o beiral de quem se muda pode passar da divisa; quem já passava mais continua podendo. */
const EDGE = -0.02;
/** Perto da ponta da divisa o beiral pode passar um pouco: ali a vizinha não tem casa. Quem já passava só desliza até `SLIDE`. */
const SLIDE = 0.1, SIDE = 0.4;
/** Dois beirais crescidos podem quase se tocar: a folga de `separateLots` cai a este tanto menos de cada lado. */
const SNUG = 0.005;
/** Meia largura da vista da torre a partir da chegada. */
const VIEW = 0.015;
/** A direção de cada borda. */
const NORMALS = [0, 1, 2, 3, 4, 5].map((i) => edgeMid(i).map((v) => v / INR));
const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const curve = (a: Point, b: Point, c: Point, d: Point, n: number) => Array.from({ length: n + 1 }, (_, i): Point => {
  const t = i / n, u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]) as Point;
});

/** Distância do ponto à linha e o ponto dela mais próximo. */
function nearest(pts: readonly Point[], x: number, z: number): [number, number, number] {
  let best = Infinity, bx = 0, bz = 0;
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const px = a[0] + t * dx, pz = a[1] + t * dz, d = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (d < best) [best, bx, bz] = [d, px, pz];
  }
  return [Math.sqrt(best), bx, bz];
}

/** Quanto do arrimo fica em pé no ponto: nada na encosta, só o corte da escada na orgânica, e interrompido nas passagens nos patamares. */
export function alpineWall(plan: AlpinePlan, x: number, z: number) {
  if (!plan.climb) return 0;
  const stair = nearest(plan.climb, x, z)[0];
  if (plan.kind === 'C') return 1 - smooth(0.18, 0.34, stair);
  const lane = Math.min(...[...plan.streets.filter((_, i) => i !== plan.entry), ...plan.passages].map((s) => (s ? nearest(s, x, z)[0] : Infinity)));
  return Math.max(smooth(0.05, 0.13, lane), 1 - smooth(0.09, 0.15, stair));
}

/** O ponto fica a menos de `reach` das ruas do plano? */
export const nearStreets = (plan: AlpinePlan, x: number, z: number, reach: number) => plan.streets.some((s) => s && nearest(s, x, z)[0] < reach);

/** O beiral no maior estágio da Paisagem viva, com um passo à frente para a porta. */
const grown = (h: AlpineLot) => {
  const [, gx, gz] = h.annex ? [1, 1, 1] : houseGrowth(h.x, h.z, 3), step = h.annex ? 0 : 0.01;
  return roofLot(h.x + Math.sin(h.ry) * step, h.z + Math.cos(h.ry) * step, h.ry, h.hw * gx - SNUG, h.hd * gz + step - SNUG);
};

/** A fundação no maior estágio. */
const footing = (h: AlpineLot) => roofLot(h.x, h.z, h.ry, h.fw * 1.05, h.fd * 1.05);

/** O declive da faixa da vila (fora do marco, longe das divisas): médio, para onde cai e quanto as quedas concordam (1 = todas iguais). */
function slopeOf(height: (x: number, z: number) => number, mark: number, hay: (x: number, z: number) => number) {
  let gx = 0, gz = 0, sum = 0, n = 0;
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const x = i * 0.08, z = j * 0.08, r = Math.hypot(x, z), e = 0.06;
    if (r > 0.75 || r < mark - 0.1 || !hay(x, z)) continue;
    const a = (height(x + e, z) - height(x - e, z)) / (2 * e), b = (height(x, z + e) - height(x, z - e)) / (2 * e);
    gx -= a;
    gz -= b;
    sum += Math.hypot(a, b);
    n++;
  }
  return { mean: n ? sum / n : 0, regular: sum ? Math.hypot(gx, gz) / sum : 0, dx: gx, dz: gz };
}

/**
 * A implantação da peça, ou nada. `height` é o chão efetivo sem patamares, `hay` é a distância ao feno, `solid` é o que não sai do
 * lugar e `fits` confere, no chão já com os arrimos do plano, se a escada sobe de um piso ao outro e se arrimo nenhum corta a rua.
 */
export function alpineVillage(
  village: readonly boolean[], original: readonly AlpineLot[], mark: number, rules: AlpineRules, height: (x: number, z: number) => number,
  hay: (x: number, z: number) => number, solid: readonly Roof[], fits: (plan: AlpinePlan) => boolean, only?: AlpinePlan['kind'],
): AlpinePlan | null {
  const { mean, regular, dx, dz } = slopeOf(height, mark, hay), fall = Math.hypot(dx, dz) || 1;
  if (!only && mean < rules.flat) return null;
  const edges = [0, 1, 2, 3, 4, 5].filter((i) => village[i]), door = mark + 0.055, own = original.map(grown);
  // A chegada é por baixo: a borda de vila mais virada para a queda primeiro, e a vizinha dela se não couber.
  const entries = edges.filter((i) => village[(i + 1) % 6] || village[(i + 5) % 6])
    .map((i) => [i, (edgeMid(i)[0] * dx + edgeMid(i)[1] * dz) / INR / fall]).filter(([, d]) => d > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 3);
  /** A ordem em que as casas procuram lugar: a que ficou sem nenhum na última tentativa vai primeiro, para desistir logo. */
  const order = original.map((_, i) => i);
  const kinds: AlpinePlan['kind'][] = only ? [only] : [...(regular >= rules.regular ? ['B' as const] : ['C' as const]), ...(regular >= rules.dominant ? ['A' as const] : [])];
  for (const kind of kinds) for (const [entry] of entries) {
    const [ex, ez] = edgeMid(entry), ax = ex / INR, az = ez / INR;
    const at = (along: number, cross: number): Point => [along * ax - cross * az, along * az + cross * ax];
    // Os braços: saem de frente da divisa e chegam ao largo da torre pela cota que menos sobe e desce.
    const arms: Point[][] = [];
    for (const side of [1, -1]) {
      const i = (entry + side + 6) % 6;
      if (!village[i]) continue;
      const from = edgeMid(i), sign = Math.sign(from[1] * ax - from[0] * az);
      const ways = [0, 0.04, 0.08].map((d) => curve([from[0], from[1]], [from[0] * 0.8, from[1] * 0.8], at(door + d, sign * 0.24), at(door, 0), 12));
      const swing = (pts: Point[]) => {
        const h = pts.map(([x, z]) => height(x, z));
        return Math.max(...h) - Math.min(...h);
      };
      arms[i] = ways.reduce((a, b) => (swing(b) < swing(a) - 0.002 ? b : a));
    }
    // As chegadas a experimentar: [desvio do largo ou da curva, recuo do largo].
    const tries: [number, number][] = kind === 'A' ? [[0.17, 0], [-0.17, 0], [0.1, 0], [-0.1, 0]] : kind === 'B' ? [[0, 0.79], [0.06, 0.79], [-0.06, 0.79]] : [0.74, 0.68].flatMap((d) => [0.17, -0.17, 0.22, -0.22, 0.12, -0.12].map((c): [number, number] => [c, d]));
    // Na orgânica a escada vai onde o ressalto é maior.
    const gain = ([side, out]: [number, number]) => height(...at(door, 0)) - height(...at(out, side));
    if (kind === 'C') tries.sort((a, b) => gain(b) - gain(a)).splice(6);
    // Vila cheia pode abrir mão de um dos braços: aquela borda fica com a rua de sempre.
    const full = arms.map((_, i) => i).filter((i) => arms[i]);
    if (!full.length) continue;
    for (const keep of full.length > 1 ? [full, [full[0]], [full[1]]] : [full]) for (const [side, out] of tries) {
      if (kind === 'C' && gain([side, out]) < rules.bump) break;
      const low = at(out, side), high = at(door, kind === 'C' ? -Math.sign(side) * 0.05 : 0), streets = arms.map((a, i) => (keep.includes(i) ? a : undefined!));
      streets[entry] = kind === 'A' ? curve([ex, ez], at(0.74, 0), at(0.66, side), high, 10)
        : kind === 'B' ? [[ex, ez], low, high] : [...curve([ex, ez], at(0.81, 0), at(out + 0.06, side * 0.8), low, 5), high];
      const passages = edges.filter((i) => !streets[i]).map((i): Point[] => [edgeMid(i), at(0, 0)]);
      const plan: AlpinePlan = { kind, entry, streets, passages, climb: kind === 'A' ? undefined : [low, high], plazas: [[...at(door + 0.01, 0), 0.085]], lots: [], roofs: [] };
      if (kind === 'C') plan.cut = height((low[0] + high[0]) / 2, (low[1] + high[1]) / 2);
      if (plan.climb) plan.plazas.push([...low, 0.09]);
      if (!fits(plan)) continue;
      const placed = settle(plan, original, own, village, door - 0.045, hay, solid, at, order);
      if (placed) return placed;
    }
  }
  return null;
}

/** Acomoda todas as casas em volta das ruas novas, ou desiste. Quem já serve fica onde está; quem sai vai para o lugar mais perto, de frente para uma rua. */
function settle(
  plan: AlpinePlan, original: readonly AlpineLot[], own: readonly Roof[], village: readonly boolean[], mark: number,
  hay: (x: number, z: number) => number, solid: readonly Roof[], at: (along: number, cross: number) => Point, order: number[],
): AlpinePlan | null {
  // As ruas e os largos em pegadas; as das outras bordas só barram quem se muda.
  const strip = (pts: readonly Point[], hw: number) => pts.slice(1).map(([x, z], k) => {
    const [px, pz] = pts[k], l = Math.hypot(x - px, z - pz);
    return roofLot((x + px) / 2, (z + pz) / 2, Math.atan2(x - px, z - pz), hw, l / 2);
  });
  const lanes = plan.streets.filter(Boolean).flatMap((s) => strip(s, LANE)).concat(plan.plazas.map(([x, z, r]) => roofLot(x, z, 0, r * 0.8, r * 0.8)));
  // Da divisa à porta ninguém tapa a torre, nem com o beiral.
  const view = strip([at(INR, 0), at(mark, 0)], VIEW);
  const ways = plan.streets.filter(Boolean), others: Roof[] = [];
  for (let i = 0; i < 6; i++) if (village[i] && !plan.streets[i]) {
    const [x, z] = edgeMid(i), way: Point[] = [[x, z], [(x / INR) * (mark + 0.06), (z / INR) * (mark + 0.06)]];
    ways.push(way);
    others.push(...strip(way, LANE - 0.01));
  }
  const free = (roof: Roof, set: readonly Roof[]) => set.every((o) => separateLots(roof, o));
  /** O beiral passa da divisa só um fio, ou tanto quanto o da mesma casa já passava, e perto de onde passava. */
  const out = (r: Roof, [nx, nz]: number[]) => r.x * nx + r.z * nz + r.span(nx, nz) - INR;
  const indoors = (r: Roof, was: Roof) => NORMALS.every((n) => {
    const over = out(r, n);
    return over < (Math.abs(r.x * n[1] - r.z * n[0]) > SIDE ? 0.025 : EDGE) || (over <= out(was, n) + 0.005 && Math.abs((r.x - was.x) * n[1] - (r.z - was.z) * n[0]) < SLIDE);
  });
  // Casa junto do feno abre uma roda nele: quem está lá não sai, e ninguém chega.
  const farm = (r: Roof) => hay(r.x, r.z) < 0.19 || [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => !hay(r.x + a * r.hw * r.c + b * r.hd * r.s, r.z - a * r.hw * r.s + b * r.hd * r.c)));
  const meadow = hay(0, 0) < Infinity, inside = (r: Roof, was: Roof) => offMark(r, mark) && indoors(r, was) && !(meadow && farm(r));
  const [ux, uz] = at(1, 0);
  type Place = [cost: number, lot: AlpineLot, roof: Roof, stays: boolean];
  // Quem não está na rua nova e mora na metade de cima, ou já olha para a rua, não sai. Quem está torto em relação a ela prefere se alinhar.
  const askew = original.map((h, i) => {
    if (!free(footing(h), lanes) || !free(own[i], view)) return farm(own[i]) ? NaN : -1;
    if (farm(own[i])) return 0;
    if (h.annex || h.x * ux + h.z * uz < 0.1) return 0;
    const [d, px, pz] = ways.map((w) => nearest(w, h.x, h.z)).sort((a, b) => a[0] - b[0])[0];
    return 0.08 * Math.max(0, 0.97 - (Math.sin(h.ry) * (px - h.x) + Math.cos(h.ry) * (pz - h.z)) / (d || 1));
  });
  if (askew.some(Number.isNaN)) return null;
  const fixed = [...solid, ...view, ...own.filter((_, i) => !askew[i])], lots = [...original], roofs = [...own];
  const choices: { i: number; places: Place[] }[] = [];
  for (const i of order) if (askew[i]) {
    const h = original[i];
    // Nem de lado a casa cabe além disto: dispensa de cara os lugares que passam da divisa.
    const reach = NORMALS.map((n) => INR + Math.max(0.025, out(own[i], n) + 0.005) - Math.min(h.hw, h.hd) + 0.016);
    const places: Place[] = askew[i] > 0 ? [[askew[i], h, own[i], true]] : [];
    for (let a = -15; a <= 15; a++) for (let b = -15; b <= 15; b++) {
      const dx = a * 0.04, dz = b * 0.04, x = h.x + dx, z = h.z + dz, gone = dx * dx + dz * dz;
      if (gone > 0.36 || Math.hypot(x, z) > 0.9 || Math.hypot(x, z) < mark + Math.min(h.hw, h.hd)) continue;
      if (NORMALS.some(([nx, nz], k) => x * nx + z * nz > reach[k])) continue;
      // De frente para qualquer uma das ruas ao alcance da porta.
      for (const [d, px, pz] of h.annex ? [[0, x, z]] : ways.map((w) => nearest(w, x, z))) {
        if (!h.annex && (d < h.fd + LANE || d > h.hd + 0.2)) continue;
        const lot = { ...h, x, z, ry: h.annex ? h.ry : Math.atan2(px - x, pz - z) }, roof = grown(lot);
        if (!inside(roof, own[i]) || !free(roof, fixed)) continue;
        const foot = footing(lot);
        if (free(foot, lanes) && free(foot, others)) places.push([0.01 + gone + (h.annex ? 0 : (d - h.hd) * 0.1), lot, roof, false]);
      }
    }
    if (!places.length) {
      order.unshift(...order.splice(order.indexOf(i), 1));
      return null;
    }
    choices.push({ i, places: places.sort((a, b) => a[0] - b[0]).slice(0, 60) });
  }
  choices.sort((a, b) => a.places.length - b.places.length || a.i - b.i);
  const taken: Place[] = [];
  let budget = 400;
  const assign = (n: number): boolean => {
    if (n === choices.length) return true;
    if (--budget < 0) return false;
    const { i, places } = choices[n];
    return places.some((p) => {
      // Duas que não saem do lugar guardam entre si a distância que já tinham.
      if (!taken.every((o) => (o[3] && p[3]) || separateLots(o[2], p[2]))) return false;
      taken.push(p);
      [lots[i], roofs[i]] = [p[1], p[2]];
      if (assign(n + 1)) return true;
      taken.pop();
      return false;
    });
  };
  return assign(0) ? { ...plan, lots, roofs } : null;
}
