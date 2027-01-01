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
/**
 * A pegada do kit `banca` (a de longe e a do passeio), que o caixote deixa torta: na escala 1, de -0,057 a 0,088 na largura e de -0,033 a
 * 0,04 na profundidade.
 */
export function stallLot(x: number, z: number, ry: number, scale: number): Roof {
  const c = Math.cos(ry) * scale, s = Math.sin(ry) * scale;
  return roofLot(x + 0.015 * c + 0.004 * s, z - 0.015 * s + 0.004 * c, ry, 0.073 * scale, 0.037 * scale);
}

/**
 * O que do polígono (x em [0], z em [2], o resto interpolado junto) fica dentro do anel de vértices [x, z]; `side` é o sentido do anel
 * (positivo quando ele vai de +x para +z).
 */
export function clipRing(poly: number[][], ring: readonly number[][], side: number): number[][] {
  return ring.reduce((left, [ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length], out: number[][] = [], at = (q: number[]) => ((bx - ax) * (q[2] - az) - (bz - az) * (q[0] - ax)) * side;
    left.forEach((a, n) => {
      const b = left[(n + 1) % left.length], l = at(a), r = at(b);
      if (l >= 0) out.push(a);
      if (l >= 0 !== r >= 0) out.push(a.map((v, k) => v + ((b[k] - v) * l) / (l - r)));
    });
    return out;
  }, poly);
}

/** Os quatro cantos de um lote, no sentido de +x para +z. */
export const cornersOf = ({ x, z, c, s, hw, hd }: Roof) => [-1, 1].flatMap((b) => [b, -b].map((a) => [x + a * hw * c + b * hd * s, z - a * hw * s + b * hd * c]));

/** A pegada encosta no triângulo (da rua desenhada)? O que sobra dele depois do recorte pelos quatro lados do lote. */
export function onTriangle(lot: Roof, p: ArrayLike<number>, i: number) {
  const tri = [0, 3, 6].map((k) => [p[i + k], 0, p[i + k + 2]]);
  return clipRing(tri, cornersOf(lot), 1).length;
}

/** O lote fica todo fora do círculo do marco? */
export function offMark({ x, z, c, s, hw, hd }: Roof, radius: number) {
  return Math.hypot(Math.max(0, Math.abs(x * c - z * s) - hw), Math.max(0, Math.abs(x * s + z * c) - hd)) >= radius;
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
  /** A pegada da faixa em que banca não entra. */
  strip: Roof;
}

/**
 * O adro mais largo que couber na frente do marco. Trabalha com os beirais já sorteados: recua e gira as casas que o estreitam (em último
 * caso para o outro lado da rua), sem trocar nenhuma, e só confirma se todas couberem.
 */
export function churchyard(
  original: readonly Lot[], edge: Point, doorstep: number, bank: (x: number, z: number) => boolean, solid: readonly Roof[], fair: boolean,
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
  const span = (length - doorstep) / 2;
  const [mx, mz] = at(length - span, 0);
  const own = original.map(place);
  const within = ({ x, z, c, s, hw, hd }: Roof) => [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => bank(x + a * hw * c + b * hd * s, z - a * hw * s + b * hd * c)));
  /** Fora do marco, sem encostar em `others` e em chão que serve. */
  const clear = (roof: Roof, others: readonly Roof[]) => offMark(roof, doorstep - 0.012) && others.every((o) => separateLots(o, roof)) && within(roof);
  /** A faixa em que banca não entra: de 0,15 do meio até a divisa, mais larga para o meio do que o trecho que as casas liberam. */
  const strip = (halfWidth: number) => roofLot(...at((length + 0.15) / 2, 0), yaw, halfWidth, (length - 0.15) / 2);
  // As bancas olham para a ladeira, compridas ao longo dela, do lado de fora da faixa.
  const stallsAt = (halfWidth: number) => (side: number) => {
    const out: Stall[] = [], ry = Math.atan2(-side * az, side * ax);
    for (const over of [0, 0.05, 0.1, 0.15]) for (const along of [0.2, 0.28, 0.13, 0.36, 0.06, 0.44]) {
      const [x, z] = at(doorstep + along, side * (Math.max(0.17, halfWidth + 0.06) + over)), roof = stallLot(x, z, ry, 1.1);
      if (clear(roof, [...solid, strip(halfWidth)])) out.push({ x, z, ry, roof });
    }
    return out;
  };
  // Para a reserva, o lugar de cada lado que desaloja menos casas.
  const pairAt = (halfWidth: number) => {
    const crowd = (o: Stall) => own.filter((h) => !separateLots(h, o.roof)).length;
    const pair = [-1, 1].map((side) => stallsAt(halfWidth)(side).sort((a, b) => crowd(a) - crowd(b))[0]);
    return pair[0] && pair[1] ? pair : null;
  };
  // Três grupos de tentativas: a faixa mais estreita, só para desistir cedo (casa sem lugar nela também não tem nas largas); com a feira
  // sorteada, as duas mais estreitas com o lugar das bancas guardado (o adro estreito ainda vale a feira); e todas as larguras sem reserva.
  const widths = [0.28, 0.23, 0.19, 0.15, 0.11];
  for (const [k, halfWidth] of [0.11, ...(fair ? [0.15, 0.11] : []), ...widths].entries()) {
    const probe = k < 1, stalls = fair && k && k < 3 ? pairAt(halfWidth) : [];
    if (!stalls) continue;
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
        if (clear(roof, fixed) && places.push([cost, lot, roof]) >= 40) break;
      }
      return { i, places };
    }).sort((a, b) => a.places.length - b.places.length);
    const open = choices.every((c) => c.places.length);
    if (!open && probe) break;
    if (!open || probe) continue;
    const lots = [...original], placed: Place[] = [];
    let budget = 100;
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
    return { lots, roofs: lots.map(place), halfWidth, at, blocks, strip: strip(halfWidth), stalls, stallsAt: stallsAt(halfWidth) };
  }
  return null;
}
