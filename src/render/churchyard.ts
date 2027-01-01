import { houseGrowth } from './livingBuild';
import { roofLot, separateLots } from './villageAccess';

type Point = [number, number];

interface Lot {
  x: number;
  z: number;
  ry: number;
  hw: number;
  hd: number;
}

type Roof = ReturnType<typeof roofLot>;
/** A pegada do kit `banca` na escala 1 (a de longe e a do passeio): o caixote a deixa torta, mais comprida para um lado. */
const STALL = { x0: -0.057, x1: 0.088, z0: -0.033, z1: 0.04 };

export function stallLot(x: number, z: number, ry: number, scale: number): Roof {
  const c = Math.cos(ry), s = Math.sin(ry), u = (STALL.x0 + STALL.x1) * scale / 2, v = (STALL.z0 + STALL.z1) * scale / 2;
  return roofLot(x + u * c + v * s, z - u * s + v * c, ry, (STALL.x1 - STALL.x0) * scale / 2, (STALL.z1 - STALL.z0) * scale / 2);
}

/** A pegada encosta no triângulo (da rua desenhada)? Eixos separadores: os dois do lote e os três lados. */
export function onTriangle(lot: Roof, tri: readonly Point[]): boolean {
  const apart = (u: number, v: number) => {
    const d = tri.map(([x, z]) => (x - lot.x) * u + (z - lot.z) * v), r = lot.span(u, v);
    return d.every((k) => k > r) || d.every((k) => k < -r);
  };
  return !(apart(lot.c, -lot.s) || apart(lot.s, lot.c) || tri.some(([x, z], i) => {
    const [bx, bz] = tri[(i + 1) % 3], l = Math.hypot(bx - x, bz - z);
    return l > 1e-9 && apart((z - bz) / l, (bx - x) / l);
  }));
}

/** Um lugar de banca à beira do adro. */
export interface Stall {
  x: number;
  z: number;
  ry: number;
  roof: Roof;
}

/** Quanto a casa anda ao longo da rua. */
const ALONG = [0, -0.08, 0.08, -0.17, 0.17, -0.27, 0.27, -0.38, 0.38, -0.47, 0.5, -0.58];
/** Custo do recuo, lote e beiral. */
type Place = [number, Lot, Roof];

export interface Churchyard {
  lots: Lot[];
  /** Os beirais já crescidos. */
  roofs: Roof[];
  halfWidth: number;
  at: (along: number, cross: number) => Point;
  /** Os lugares de banca de um lado (-1 ou 1) do adro, fora da faixa, do preferido ao último. */
  stallsAt: (side: number) => Stall[];
  /** Os dois que as casas deixaram livres (vazio: a feira não foi pedida ou não coube reservar). */
  stalls: Stall[];
  blocks: (x: number, z: number, margin?: number) => boolean;
}

/**
 * O adro mais largo que couber na frente do marco. Trabalha com os beirais já sorteados: recua e gira as casas que o estreitam (em último
 * caso para o outro lado da rua), sem trocar nenhuma, e só confirma se todas couberem.
 */
export function churchyard(
  original: readonly Lot[], edge: Point, doorstep: number, bank: (x: number, z: number) => boolean, solid: readonly Roof[], fair: boolean, ways: readonly Roof[],
): Churchyard | null {
  const length = Math.hypot(...edge);
  if (!original.length) return null;
  const ax = edge[0] / length, az = edge[1] / length;
  const at = (along: number, cross: number): Point => [along * ax + cross * az, along * az - cross * ax];
  // O beiral com o crescimento inteiro da Paisagem viva naquele ponto: a casa que recua não encosta em ninguém nem no estágio 3. Na frente, mais um passo para a porta.
  const place = (h: Lot) => {
    const [, gx, gz] = houseGrowth(h.x, h.z, 3);
    return roofLot(h.x + Math.sin(h.ry) * 0.01, h.z + Math.cos(h.ry) * 0.01, h.ry, h.hw * gx, h.hd * gz + 0.01);
  };
  const yaw = Math.atan2(ax, az);
  const fits = (h: Roof, { c, s, hw, hd } = h) =>
    // Fora do círculo do marco, como nos lotes de sempre.
    Math.hypot(Math.max(0, Math.abs(h.x * c - h.z * s) - hw), Math.max(0, Math.abs(h.x * s + h.z * c) - hd)) > doorstep - 0.012 &&
    [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => bank(h.x + a * hw * c + b * hd * s, h.z - a * hw * s + b * hd * c)));
  const span = (length - doorstep) / 2;
  const [mx, mz] = at(length - span, 0);
  const own = original.map(place);
  const within = ({ x, z, c, s, hw, hd }: Roof) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => bank(x + a * hw * c + b * hd * s, z - a * hw * s + b * hd * c)));
  // As bancas olham para a ladeira, compridas ao longo dela, do lado de fora da faixa.
  const stallsAt = (halfWidth: number) => (side: number) => {
    const out: Stall[] = [], ry = Math.atan2(-side * az, side * ax);
    for (const over of [0, 0.05, 0.1, 0.15]) for (const along of [0.2, 0.28, 0.13, 0.36, 0.06, 0.44]) {
      const [x, z] = at(doorstep + along, side * (Math.max(0.17, halfWidth + 0.06) + over)), roof = stallLot(x, z, ry, 1.1);
      // Fora do círculo do marco.
      const u = Math.max(0, Math.abs(roof.x * roof.c - roof.z * roof.s) - roof.hw), v = Math.max(0, Math.abs(roof.x * roof.s + roof.z * roof.c) - roof.hd);
      if (within(roof) && Math.hypot(u, v) > doorstep - 0.012 && [...solid, ...ways].every((o) => separateLots(o, roof))) out.push({ x, z, ry, roof });
    }
    return out;
  };
  // Para a reserva, o lugar de cada lado que desaloja menos casas.
  const pairAt = (halfWidth: number) => {
    const pair = [-1, 1].map((side) => {
      let best: Stall | undefined, cost = Infinity;
      for (const stall of stallsAt(halfWidth)(side)) {
        const n = own.filter((o) => !separateLots(o, stall.roof)).length;
        if (n < cost) [best, cost] = [stall, n];
      }
      return best;
    });
    return pair[0] && pair[1] ? [pair[0], pair[1]] : null;
  };
  // A faixa mais estreita vai na frente só para desistir cedo: casa sem lugar nela também não tem nas largas. Com a feira sorteada,
  // primeiro todas as larguras com o lugar das duas bancas guardado (um adro mais estreito ainda vale a feira), depois sem.
  const widths = [0.28, 0.23, 0.19, 0.15, 0.11];
  const tries: [boolean, number, Stall[]][] = [[true, 0.11, []]];
  if (fair) for (const halfWidth of widths) {
    const pair = pairAt(halfWidth);
    if (pair) tries.push([false, halfWidth, pair]);
  }
  for (const halfWidth of widths) tries.push([false, halfWidth, []]);
  for (const [probe, halfWidth, stalls] of tries) {
    const passage = roofLot(mx, mz, yaw, halfWidth, span);
    const moving = original.map((_, i) => i).filter((i) => {
      const { x, z } = original[i];
      return !separateLots(own[i], passage) || stalls.some((o) => !separateLots(own[i], o.roof)) ||
        (Math.abs(x * az - z * ax) > 0.11 && x * ax + z * az > -0.44);
    });
    const fixed = [...solid, ...stalls.map((o) => o.roof), ...own.filter((_, i) => !moving.includes(i))];
    // Os lugares de cada casa encostados na faixa, do mais perto ao mais longe do dela (custo zero é não sair). Só se conferem até achar o bastante.
    const choices = moving.map((i) => {
      const h = original[i], along = h.x * ax + h.z * az, cross = h.x * az - h.z * ax;
      const places: Place[] = separateLots(own[i], passage) && stalls.every((o) => separateLots(own[i], o.roof)) ? [[0, h, own[i]]] : [], tries: [number, number, number, number][] = [];
      for (const side of [1, -1]) for (const ry of [h.ry, ...[3, 2, 5, 1.5].map((k) => yaw - (side * Math.PI) / k)]) {
        // Quem recua não dá as costas para o largo.
        if (Math.sin(ry - yaw) * side > 0.2) continue;
        const edgeAt = halfWidth + 0.013 + place({ ...h, ry }).span(az, -ax), turn = (1 - Math.cos(ry - h.ry)) * 0.012 + 1e-6;
        for (const a of ALONG) for (let c = 0; c < (stalls.length ? 6 : 4); c++) {
          const to = side * (edgeAt + c * 0.07);
          tries.push([a * a + (to - cross) ** 2 + turn, a, to, ry]);
        }
      }
      for (const [cost, a, to, ry] of tries.sort((m, n) => m[0] - n[0])) {
        const [x, z] = at(along + a, to);
        const lot = { ...h, x, z, ry }, roof = place(lot);
        if (fits(roof) && fixed.every((o) => separateLots(o, roof)) && places.push([cost, lot, roof]) >= 40) break;
      }
      return { i, places };
    }).sort((a, b) => a.places.length - b.places.length);
    const open = choices.every((c) => c.places.length);
    if (!open && probe) break;
    if (!open || probe) continue;
    const lots = [...original], placed: Place[] = [];
    let budget = 1200;
    const assign = (n: number): boolean => {
      if (n === choices.length) return true;
      if (--budget < 0) return false;
      const { i, places } = choices[n];
      return places.some((choice) => {
        // Duas casas que não saem do lugar guardam entre si a distância que já tinham.
        if (!placed.every((o) => (!o[0] && !choice[0]) || separateLots(o[2], choice[2]))) return false;
        placed.push(choice);
        lots[i] = choice[1];
        if (assign(n + 1)) return true;
        placed.pop();
        return false;
      });
    };
    if (!assign(0)) continue;
    const blocks = (x: number, z: number, margin = 0) => Math.abs(x * ax + z * az - length + span) <= span + margin && Math.abs(x * az - z * ax) <= halfWidth + margin;
    return { lots, roofs: lots.map(place), halfWidth, at, blocks, stalls, stallsAt: stallsAt(halfWidth) };
  }
  return null;
}
