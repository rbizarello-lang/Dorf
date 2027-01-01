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

/** Custo do recuo, lote e beiral. */
type Place = [number, Lot, ReturnType<typeof roofLot>];

export interface Churchyard {
  lots: Lot[];
  /** Os beirais já crescidos. */
  roofs: ReturnType<typeof roofLot>[];
  halfWidth: number;
  at: (along: number, cross: number) => Point;
  blocks: (x: number, z: number, margin?: number) => boolean;
}

/**
 * O adro mais largo que couber na frente do marco. Trabalha com os beirais já sorteados: recua e gira as casas que o estreitam (em último
 * caso para o outro lado da rua), sem trocar nenhuma, e só confirma se todas couberem.
 */
export function churchyard(
  original: readonly Lot[], edge: Point, doorstep: number, bank: (x: number, z: number) => boolean,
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
  const fits = (h: Lot, { c, s, hw, hd }: ReturnType<typeof place>) =>
    // Fora do círculo do marco, como nos lotes de sempre.
    Math.hypot(Math.max(0, Math.abs(h.x * c - h.z * s) - hw), Math.max(0, Math.abs(h.x * s + h.z * c) - hd)) > doorstep - 0.012 &&
    [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => bank(h.x + a * hw * c + b * hd * s, h.z - a * hw * s + b * hd * c)));
  const span = (length - doorstep) / 2;
  const [mx, mz] = at(length - span, 0);
  for (const halfWidth of [0.28, 0.23, 0.19, 0.16, 0.13]) {
    const passage = roofLot(mx, mz, yaw, halfWidth, span);
    const occupied = original.map(place);
    const moving = original.map((_, i) => i).filter((i) => {
      const { x, z } = original[i];
      return !separateLots(occupied[i], passage) || (Math.abs(x * az - z * ax) > 0.13 && x * ax + z * az > -0.44);
    });
    if (moving.length > 10) continue;
    const fixed = occupied.filter((_, i) => !moving.includes(i));
    // Lugares de cada casa, do mais perto ao mais longe do dela; custo zero é o próprio lugar.
    const choices = moving.map((i) => {
      const h = original[i], along = h.x * ax + h.z * az, cross = h.x * az - h.z * ax, own = Math.sign(cross) || 1;
      const places: Place[] = separateLots(occupied[i], passage) ? [[0, h, occupied[i]]] : [];
      for (const side of [own, -own]) for (const a of [0, -0.07, 0.07, -0.14, 0.14, -0.22, 0.22, -0.3, 0.3, -0.39, -0.47]) {
        for (const off of [0, 0.045, 0.09, 0.135, 0.18, 0.225]) {
          for (const ry of [h.ry, ...[3, 2, 5, 1].map((k) => yaw - (side * Math.PI) / k)]) {
            const crossAt = side * (halfWidth + place({ ...h, ry }).span(az, -ax) + 0.02 + off);
            const [x, z] = at(along + a, crossAt);
            const lot = { ...h, x, z, ry }, roof = place(lot);
            if (fits(lot, roof) && fixed.every((o) => separateLots(o, roof)))
              places.push([a * a + (crossAt - cross) ** 2 + (1 - Math.cos(ry - h.ry)) * 0.012 + 1e-6, lot, roof]);
          }
        }
      }
      return { i, places: places.sort((a, b) => a[0] - b[0]).slice(0, 60) };
    }).sort((a, b) => a.places.length - b.places.length);
    const lots = [...original], placed: Place[] = [];
    let budget = 7000;
    const assign = (n: number): boolean => {
      if (n === choices.length) return true;
      if (--budget < 0) return false;
      const { i, places } = choices[n];
      return places.some((choice) => {
        // Duas casas que não saem do lugar guardam entre si a distância que já tinham.
        if (placed.some((o) => (o[0] || choice[0]) && !separateLots(o[2], choice[2]))) return false;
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
