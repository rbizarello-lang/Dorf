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
const ALONG = [0, -0.08, 0.08, -0.17, 0.17, -0.27, 0.27, -0.38, 0.38, -0.47, 0.5, -0.58];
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
  // A faixa mais estreita vai na frente só para desistir cedo: casa sem lugar nela também não tem nas largas.
  for (const [k, halfWidth] of [0.11, 0.28, 0.23, 0.19, 0.15, 0.11].entries()) {
    const passage = roofLot(mx, mz, yaw, halfWidth, span);
    const moving = original.map((_, i) => i).filter((i) => {
      const { x, z } = original[i];
      return !separateLots(own[i], passage) || (Math.abs(x * az - z * ax) > 0.11 && x * ax + z * az > -0.44);
    });
    const fixed = [...solid, ...own.filter((_, i) => !moving.includes(i))];
    // Os lugares de cada casa encostados na faixa, do mais perto ao mais longe do dela (custo zero é não sair). Só se conferem até achar o bastante.
    const choices = moving.map((i) => {
      const h = original[i], along = h.x * ax + h.z * az, cross = h.x * az - h.z * ax;
      const places: Place[] = separateLots(own[i], passage) ? [[0, h, own[i]]] : [], tries: [number, number, number, number][] = [];
      for (const side of [1, -1]) for (const ry of [h.ry, ...[3, 2, 5, 1.5].map((k) => yaw - (side * Math.PI) / k)]) {
        // Quem recua não dá as costas para o largo.
        if (Math.sin(ry - yaw) * side > 0.2) continue;
        const edgeAt = halfWidth + 0.013 + place({ ...h, ry }).span(az, -ax), turn = (1 - Math.cos(ry - h.ry)) * 0.012 + 1e-6;
        for (const a of ALONG) for (let c = 0; c < 4; c++) {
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
    if (!open && !k) break;
    if (!open || !k) continue;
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
    return { lots, roofs: lots.map(place), halfWidth, at, blocks };
  }
  return null;
}
