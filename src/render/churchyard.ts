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
/** Quanto a casa anda ao longo da rua. */
const ALONG = [0, -0.08, 0.08, -0.17, 0.17, -0.27, 0.27, -0.38, -0.47];
/** Custo do recuo, lote e beiral. */
type Place = [number, Lot, Roof];

export interface Churchyard {
  lots: Lot[];
  /** Os beirais já crescidos. */
  roofs: Roof[];
  halfWidth: number;
  at: (along: number, cross: number) => Point;
  blocks: (x: number, z: number, margin?: number) => boolean;
}

/**
 * O adro mais largo que couber na frente do marco. Trabalha com os beirais já sorteados: recua e gira as casas que o estreitam (em último
 * caso para o outro lado da rua), sem trocar nenhuma, e só confirma se todas couberem.
 */
export function churchyard(
  original: readonly Lot[], edge: Point, doorstep: number, bank: (x: number, z: number) => boolean, solid: readonly Roof[],
): Churchyard | null {
  const length = Math.hypot(...edge);
  if (length - doorstep < 0.27 || !original.length) return null;
  const ax = edge[0] / length, az = edge[1] / length;
  const at = (along: number, cross: number): Point => [along * ax + cross * az, along * az - cross * ax];
  // O beiral com o crescimento inteiro da Paisagem viva naquele ponto: a casa que recua não encosta em ninguém nem no estágio 3.
  const place = (h: Lot) => {
    const [, gx, gz] = houseGrowth(h.x, h.z, 3);
    return roofLot(h.x, h.z, h.ry, h.hw * gx, h.hd * gz);
  };
  const yaw = Math.atan2(ax, az);
  const fits = (h: Lot, { c, s, hw, hd }: Roof) =>
    // Fora do círculo do marco, como nos lotes de sempre.
    Math.hypot(Math.max(0, Math.abs(h.x * c - h.z * s) - hw), Math.max(0, Math.abs(h.x * s + h.z * c) - hd)) > doorstep - 0.012 &&
    [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => bank(h.x + a * hw * c + b * hd * s, h.z - a * hw * s + b * hd * c)));
  const span = (length - doorstep) / 2;
  const [mx, mz] = at(length - span, 0);
  const own = original.map(place);
  let first = true;
  // A faixa mais estreita vai na frente só para desistir cedo: casa sem lugar nela também não tem nas largas.
  for (const halfWidth of [0.13, 0.28, 0.23, 0.19, 0.16, 0.13]) {
    const passage = roofLot(mx, mz, yaw, halfWidth, span);
    const moving = original.map((_, i) => i).filter((i) => {
      const { x, z } = original[i];
      return !separateLots(own[i], passage) || (Math.abs(x * az - z * ax) > 0.13 && x * ax + z * az > -0.44);
    });
    const fixed = [...solid, ...own.filter((_, i) => !moving.includes(i))];
    // Os lugares de cada casa encostados na faixa, do mais perto ao mais longe do dela (custo zero é não sair). Só se conferem até achar o bastante.
    const choices = moving.map((i) => {
      const h = original[i], along = h.x * ax + h.z * az, cross = h.x * az - h.z * ax, near = Math.sign(cross) || 1;
      const places: Place[] = separateLots(own[i], passage) ? [[0, h, own[i]]] : [], tries: [number, number, number, number][] = [];
      for (const side of [near, -near]) for (const ry of [h.ry, ...[3, 2, 5, 1].map((k) => yaw - (side * Math.PI) / k)]) {
        const edgeAt = halfWidth + 0.02 + place({ ...h, ry }).span(az, -ax), turn = (1 - Math.cos(ry - h.ry)) * 0.012 + 1e-6;
        for (const a of ALONG) for (let c = 0; c < 4; c++) {
          const to = side * (edgeAt + c * 0.07);
          tries.push([a * a + (to - cross) ** 2 + turn, a, to, ry]);
        }
      }
      for (const [cost, a, to, ry] of tries.sort((m, n) => m[0] - n[0])) {
        const [x, z] = at(along + a, to);
        const lot = { ...h, x, z, ry }, roof = place(lot);
        if (fits(lot, roof) && fixed.every((o) => separateLots(o, roof)) && places.push([cost, lot, roof]) >= 40) break;
      }
      return { i, places };
    }).sort((a, b) => a.places.length - b.places.length);
    if (!choices.every((c) => c.places.length)) if (first) return null; else continue;
    if (first) { first = false; continue; }
    // A conta de dois lugares que se encostam é feita uma vez só: a busca volta aos mesmos pares muitas vezes.
    const lots = [...original], placed: number[] = [], all = choices.flatMap((c) => c.places), size = all.length, known = new Uint8Array(size * size);
    const apart = (m: number, n: number) => {
      const k = m * size + n;
      // Duas casas que não saem do lugar guardam entre si a distância que já tinham.
      return (known[k] ||= (!all[m][0] && !all[n][0]) || separateLots(all[m][2], all[n][2]) ? 1 : 2) === 1;
    };
    let budget = 1200, base = 0;
    const from = choices.map((c) => (base += c.places.length) - c.places.length);
    const assign = (n: number): boolean => {
      if (n === choices.length) return true;
      if (--budget < 0) return false;
      const { i, places } = choices[n];
      return places.some((choice, k) => {
        const id = from[n] + k;
        if (!placed.every((o) => apart(o, id))) return false;
        placed.push(id);
        lots[i] = choice[1];
        if (assign(n + 1)) return true;
        placed.pop();
        return false;
      });
    };
    if (!assign(0)) continue;
    const blocks = (x: number, z: number, margin = 0) => Math.abs(x * ax + z * az - length + span) <= span + margin && Math.abs(x * az - z * ax) <= halfWidth + margin;
    return { lots, roofs: lots.map(place), halfWidth, at, blocks };
  }
  return null;
}
