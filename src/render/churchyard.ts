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

/** O polígono de `clipRing` (e o rascunho dele): vértices de `stride` números, x em [0] e z em [2]. Fixos, para o recorte não alocar. */
export const clipped = new Float64Array(160);
const scratch = new Float64Array(160);

/**
 * Recorta os `n` vértices de `clipped` pelo anel [x0, z0, x1, z1, ...]; `side` é o sentido do anel (positivo quando ele vai de +x para +z).
 * Devolve quantos sobraram, também em `clipped`, com o resto do vértice interpolado junto.
 */
export function clipRing(n: number, stride: number, ring: ArrayLike<number>, side: number) {
  let from = clipped, to = scratch;
  for (let i = 0; i < ring.length && n; i += 2) {
    const ax = ring[i], az = ring[i + 1], j = (i + 2) % ring.length, ux = ring[j] - ax, uz = ring[j + 1] - az;
    let m = 0;
    for (let v = 0; v < n; v++) {
      const a = v * stride, b = ((v + 1) % n) * stride;
      const l = (ux * (from[a + 2] - az) - uz * (from[a] - ax)) * side, r = (ux * (from[b + 2] - az) - uz * (from[b] - ax)) * side;
      if (l >= 0) {
        for (let k = 0; k < stride; k++) to[m * stride + k] = from[a + k];
        m++;
      }
      if (l >= 0 !== r >= 0) {
        for (let k = 0; k < stride; k++) to[m * stride + k] = from[a + k] + ((from[b + k] - from[a + k]) * l) / (l - r);
        m++;
      }
    }
    n = m;
    [from, to] = [to, from];
  }
  if (from !== clipped) for (let k = 0; k < n * stride; k++) clipped[k] = from[k];
  return n;
}

/** Os quatro cantos de um lote, no sentido de +x para +z. */
export const cornersOf = ({ x, z, c, s, hw, hd }: Roof) => [-1, 1].flatMap((b) => [b, -b].map((a) => [x + a * hw * c + b * hd * s, z - a * hw * s + b * hd * c]));

/** A pegada encosta no triângulo (da rua desenhada)? O que sobra dele depois do recorte pelos quatro lados do lote. */
export function onTriangle(lot: Roof, p: ArrayLike<number>, i: number) {
  // Quase todo triângulo passa longe da caixa do lote: nem se recorta.
  const { x, z, c, s, hw, hd } = lot, w = hw * Math.abs(c) + hd * Math.abs(s) + 1e-9, d = hw * Math.abs(s) + hd * Math.abs(c) + 1e-9;
  if (Math.min(p[i], p[i + 3], p[i + 6]) > x + w || Math.max(p[i], p[i + 3], p[i + 6]) < x - w ||
    Math.min(p[i + 2], p[i + 5], p[i + 8]) > z + d || Math.max(p[i + 2], p[i + 5], p[i + 8]) < z - d) return 0;
  for (let k = 0; k < 9; k += 3) {
    clipped[k] = p[i + k];
    clipped[k + 1] = 0;
    clipped[k + 2] = p[i + k + 2];
  }
  return clipRing(3, 3, cornersOf(lot).flat(), 1);
}

/** O lote fica todo fora do círculo do marco? */
export function offMark({ x, z, c, s, hw, hd }: Roof, radius: number) {
  const u = Math.max(0, Math.abs(x * c - z * s) - hw), v = Math.max(0, Math.abs(x * s + z * c) - hd);
  // Quase sempre um dos dois catetos já decide, e o `hypot` (caro) nem roda.
  return u >= radius || v >= radius || (u + v >= radius && Math.hypot(u, v) >= radius);
}

/** Um lugar de banca à beira do adro. */
export interface Stall {
  x: number;
  z: number;
  ry: number;
  roof: Roof;
}

/** Lugares de casa já conferidos: o grosso do custo de montar um miolo, numa conta sem relógio (`tests/churchyard.ts`). */
export const yardWork = { tried: 0 };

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
  const place = (h: Lot, x = h.x, z = h.z, ry = h.ry) => {
    const [, gx, gz] = houseGrowth(x, z, 3);
    return roofLot(x + Math.sin(ry) * 0.01, z + Math.cos(ry) * 0.01, ry, h.hw * gx, h.hd * gz + 0.01);
  };
  const yaw = Math.atan2(ax, az);
  const span = (length - doorstep) / 2;
  const [mx, mz] = at(length - span, 0);
  const own = original.map((h) => place(h));
  const within = ({ x, z, c, s, hw, hd }: Roof) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!bank(x + a * hw * c + b * hd * s, z - a * hw * s + b * hd * c)) return false;
    return true;
  };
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
    const pair: Stall[] = [];
    for (const side of [-1, 1]) {
      let best: Stall | undefined, least = Infinity;
      for (const o of stallsAt(halfWidth)(side)) {
        const n = crowd(o);
        if (n < least) (best = o), (least = n);
        if (!n) break;
      }
      if (!best) return null;
      pair.push(best);
    }
    return pair;
  };
  // Três grupos de tentativas: a faixa mais estreita, só para desistir cedo (casa sem lugar nela também não tem nas largas); com a feira
  // sorteada, as duas mais estreitas com o lugar das bancas guardado (o adro estreito ainda vale a feira); e todas as larguras sem reserva.
  const widths = [0.28, 0.23, 0.19, 0.15, 0.11];
  /** As casas que já derrubaram uma largura vão na frente na seguinte: a que não cabe se descobre cedo. A ordem de conferir não muda o resultado. */
  const tight = new Set<number>();
  /** Duas casas que não saem do lugar guardam entre si a distância que já tinham. */
  const apart = (a: Place, b: Place) => (!a[0] && !b[0]) || separateLots(a[2], b[2]);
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
    // Basta uma casa sem lugar para a largura cair: as outras nem se conferem. Na sondagem, só interessa se há um lugar para cada.
    const enough = probe ? 1 : 40;
    const choices: { i: number; places: Place[] }[] = [];
    let open = true;
    /** Os lugares obrigatórios (das casas que só têm um). */
    const only: Place[] = [];
    const room = (places: readonly Place[]) => places.some((p) => only.every((o) => o === p || apart(o, p)));
    for (const i of [...moving].sort((a, b) => Number(tight.has(b)) - Number(tight.has(a)))) {
      const h = original[i], along = h.x * ax + h.z * az, cross = h.x * az - h.z * ax;
      const places: Place[] = separateLots(own[i], passage) && stalls.every((o) => separateLots(own[i], o.roof)) ? [[0, h, own[i]]] : [];
      // Os candidatos em vetores corridos (custo, avanço, afastamento, giro), ordenados por um índice: sem um vetor por candidato.
      const costs: number[] = [], alongs: number[] = [], offs: number[] = [], yaws: number[] = [];
      for (const side of [1, -1]) for (const ry of [h.ry, ...[3, 2, 5, 1.5].map((k) => yaw - (side * Math.PI) / k)]) {
        // Quem recua não dá as costas para o largo.
        if (Math.sin(ry - yaw) * side > 0.2) continue;
        const edgeAt = halfWidth + 0.013 + place({ ...h, ry }).span(az, -ax), turn = (1 - Math.cos(ry - h.ry)) * 0.012 + 1e-6;
        for (const a of ALONG) for (let c = 0; c < (stalls.length ? 6 : 4); c++) {
          const to = side * (edgeAt + c * 0.07);
          costs.push(a * a + (to - cross) ** 2 + turn);
          alongs.push(a);
          offs.push(to);
          yaws.push(ry);
        }
      }
      // Do mais barato ao mais caro; na sondagem a ordem não conta.
      const order = costs.map((_, n) => n);
      if (!probe) order.sort((m, n) => costs[m] - costs[n]);
      if (places.length < enough) for (const n of order) {
        const ry = yaws[n], [x, z] = at(along + alongs[n], offs[n]);
        const roof = place(h, x, z, ry);
        yardWork.tried++;
        if (clear(roof, fixed) && places.push([costs[n], { ...h, x, z, ry }, roof]) >= enough) break;
      }
      choices.push({ i, places });
      // Casa sem lugar, ou sem nenhum que conviva com os obrigatórios: a largura cai sem conferir o resto.
      if (!probe && places.length === 1) only.push(places[0]);
      const stuck = places.length ? (places.length === 1 ? choices.find((c) => !room(c.places)) : !room(places) && choices.at(-1)) : choices.at(-1);
      if (stuck) {
        tight.add(i).add(stuck.i);
        open = false;
        break;
      }
    }
    if (!open && probe) break;
    if (!open || probe) continue;
    // As de menos lugares primeiro; no empate, a ordem das casas.
    choices.sort((a, b) => a.places.length - b.places.length || a.i - b.i);
    const lots = [...original], placed: Place[] = [];
    let budget = 100;
    const assign = (n: number): boolean => {
      if (n === choices.length) return true;
      if (--budget < 0) return false;
      const { i, places } = choices[n];
      return places.some((choice) => {
        if (!placed.every((o) => apart(o, choice))) return false;
        placed.push(choice);
        lots[i] = choice[1];
        if (assign(n + 1)) return true;
        placed.pop();
        return false;
      });
    };
    if (!assign(0)) continue;
    const blocks = (x: number, z: number, margin = 0) => Math.abs(x * ax + z * az - length + span) <= span + margin && Math.abs(x * az - z * ax) <= halfWidth + margin;
    return { lots, roofs: lots.map((h) => place(h)), halfWidth, at, blocks, strip: strip(halfWidth), stalls, stallsAt: stallsAt(halfWidth) };
  }
  return null;
}
