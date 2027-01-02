type Point = readonly [number, number];

/** A rua lateral sai perpendicular à divisa e chega tangente ao adro.
 * O raio diminui sem nunca passar por dentro da reserva do marco. */
export function courtApproach(from: Point, radius: number, turn: number): [number, number][] {
  const length = Math.hypot(...from), x = from[0] / length, z = from[1] / length;
  return Array.from({ length: 11 }, (_, k) => {
    if (!k) return [from[0], from[1]];
    const t = k / 10, r = radius + (length - radius) * (1 - t) ** 2;
    const a = turn * ((k - 1) / 9) ** 2;
    const c = Math.cos(a), s = Math.sin(a);
    return [r * (x * c - z * s), r * (z * c + x * s)];
  });
}

/** Arco tangente às duas ruas radiais de mesmo comprimento. O peso da
 * quadrática racional evita dobrar a margem interna nas saídas vizinhas. */
export function villageTurn(p: Point, q: Point): [number, number][] {
  const dot = (p[0] * q[0] + p[1] * q[1]) / (Math.hypot(...p) * Math.hypot(...q));
  const weight = Math.sqrt(Math.max(0, (1 - dot) / 2));
  return Array.from({ length: 7 }, (_, i) => {
    const j = 6 - i, d = j * j + 2 * weight * j * i + i * i;
    return [(j * j * p[0] + i * i * q[0]) / d, (j * j * p[1] + i * i * q[1]) / d];
  });
}

/**
 * Projeção dos beirais no chão. A folga vale também entre casas com cumeeiras oblíquas. É classe, e `set` reaproveita o lote: a busca do
 * adro testa dezenas de milhares por peça, e um objeto (com uma função própria) por teste pesava no coletor.
 */
export class Roof {
  x = 0;
  z = 0;
  c = 1;
  s = 0;
  hw = 0;
  hd = 0;
  /** Raio do círculo em volta do lote e do que cabe dentro dele (`separateLots`). */
  outer = 0;
  inner = 0;
  /** `c` e `s` são o cosseno e o seno do giro: quem testa muitos lotes com o mesmo giro calcula uma vez só. */
  set(x: number, z: number, c: number, s: number, hw: number, hd: number) {
    this.x = x;
    this.z = z;
    this.c = c;
    this.s = s;
    this.hw = hw;
    this.hd = hd;
    this.outer = Math.sqrt(hw * hw + hd * hd);
    this.inner = Math.min(hw, hd);
    return this;
  }
  /** Meia largura da projeção no eixo (u, v). */
  span(u: number, v: number) {
    return this.hw * Math.abs(u * this.c - v * this.s) + this.hd * Math.abs(u * this.s + v * this.c);
  }
}

export const roofLot = (x: number, z: number, ry: number, hw: number, hd: number) => new Roof().set(x, z, Math.cos(ry), Math.sin(ry), hw, hd);

export function separateLots(a: Roof, b: Roof) {
  // Longe ou quase no mesmo lugar, a distância dos centros já responde (com folga sobre o arredondamento) e os eixos nem se conferem.
  const dx = a.x - b.x, dz = a.z - b.z, dist = dx * dx + dz * dz;
  const far = a.outer + b.outer + 0.012, near = a.inner + b.inner;
  if (dist > 2.001 * far * far) return true;
  if (dist < near * near) return false;
  const apart = (u: number, v: number) =>
    Math.abs((a.x - b.x) * u + (a.z - b.z) * v) >= a.span(u, v) + b.span(u, v) + 0.012;
  return apart(a.c, -a.s) || apart(a.s, a.c) || apart(b.c, -b.s) || apart(b.s, b.c);
}

/** Procura passagem em torno do eixo da rua. Cada seção escolhe o piso mais
 * próximo da rampa entre as pontas e evita fachadas. Suavizar os desvios juntos
 * deixa a curva começar antes do obstáculo, sem mexer nas tangentes da divisa. */
export function villagePath(axis: [number, number][], room: number, cost: (x: number, z: number, t: number) => number) {
  const n = axis.length - 1;
  const offsets = new Float64Array(n + 1);
  const normals = axis.map((_, i) => {
    const a = axis[Math.max(0, i - 1)], b = axis[Math.min(n, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return [-dz / len, dx / len];
  });
  for (let i = 2; i <= n - 2; i++) {
    const [x, z] = axis[i], [nx, nz] = normals[i];
    let best = Infinity;
    for (let j = -2; j <= 2; j++) {
      const d = room * j / 2;
      const score = cost(x + nx * d, z + nz * d, i / n) + d * d * 0.65;
      if (score < best) { best = score; offsets[i] = d; }
    }
  }
  for (let k = 0; k < 3; k++) {
    let prev = 0;
    for (let i = 2; i <= n - 2; i++) {
      const v = offsets[i];
      offsets[i] = (prev + 2 * v + offsets[i + 1]) * 0.25;
      prev = v;
    }
  }
  return axis.map(([x, z], i): [number, number] => [x + normals[i][0] * offsets[i], z + normals[i][1] * offsets[i]]);
}
export interface VillageLane {
  from: Point;
  to: Point;
  halfWidth: number;
}

interface AccessTread {
  start: number;
  end: number;
  y: number;
}

interface VillageAccess {
  from: Point;
  along: Point;
  across: Point;
  halfWidth: number;
  landing: number;
  treads: AccessTread[];
}

export interface VillageEntrance {
  threshold: Point;
  outward: Point;
  floor: number;
}

/** O patamar termina de frente para a soleira, com chão contínuo até a fundação. */
function reachesVillageEntrance(
  point: Point,
  y: number,
  entrances: readonly VillageEntrance[],
  height: (x: number, z: number) => number,
): boolean {
  return entrances.some(({ threshold, outward, floor }) => {
    if (Math.abs(floor - y) > 0.023) return false;
    const dx = point[0] - threshold[0], dz = point[1] - threshold[1];
    const depth = dx * outward[0] + dz * outward[1];
    if (depth < 0 || depth > 0.10 || Math.abs(dx * outward[1] - dz * outward[0]) > 0.055) return false;
    // A fundação cobre a última fração junto à soleira. Antes dela, o piso tem de alcançar a casa sem outro salto.
    return [0.25, 0.5, 0.75].every((t) =>
      Math.abs(height(point[0] - t * dx, point[1] - t * dz) - (y + t * (floor - y))) <= 0.022,
    );
  });
}

const LANDING = 0.034;
const SURFACE_OFFSET = 0.006;
const LENGTHS = [0.23, 0.19, 0.28] as const;
const LANDING_SAMPLES = [0, 0.5, 1] as const;
const TREAD_SAMPLES = [0, 1 / 6, 1 / 3, 0.5, 2 / 3, 5 / 6, 1] as const;

/** Procura um lance curto entre dois pisos em uma rua existente. A escada ocupa a largura da passagem. */
export function villageAccess(
  lanes: readonly VillageLane[],
  height: (x: number, z: number) => number,
  free: (x: number, z: number) => boolean,
  entrances?: readonly VillageEntrance[],
  tread = 0.028,
  lengths: readonly number[] = LENGTHS,
): VillageAccess | null {
  for (const { from, to, halfWidth } of lanes) {
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz);
    if (length < Math.min(...lengths) + 2 * LANDING) continue;
    const ux = dx / length, uz = dz / length;
    const hw = halfWidth * 0.96;
    const elevation = (t: number, side: number) => height(from[0] + t * ux - side * uz, from[1] + t * uz + side * ux);
    const fit = (t: number, side: number) => free(from[0] + t * ux - side * uz, from[1] + t * uz + side * ux);
    for (const run of lengths) {
      for (let at = LANDING; at + run + LANDING <= length; at += lengths === LENGTHS ? 0.025 : 0.01) {
        const end = at + run;
        const yA = elevation(at, 0), yB = elevation(end, 0);
        const rise = Math.abs(yB - yA);
        if (rise < 0.048 || rise > 0.132) continue;
        const direction = yB > yA ? 1 : -1;
        const entry = direction === 1 ? at : end;
        const count = Math.min(4, Math.round(rise / tread));
        const sides = [-hw, 0, hw];
        const landing = (t: number, toward: number, y: number) => sides.every(side => LANDING_SAMPLES.every(s =>
          fit(t + toward * LANDING * s, side) && Math.abs(elevation(t + toward * LANDING * s, side) - y) <= 0.013,
        ));
        if (!landing(at, -1, yA) || !landing(end, 1, yB)) continue;
        if (entrances) {
          const upper = direction === 1 ? end + LANDING : at - LANDING;
          const point: Point = [from[0] + upper * ux, from[1] + upper * uz];
          if (!reachesVillageEntrance(point, elevation(upper, 0), entrances, height)) continue;
        }

        // O degrau é horizontal: o piso fica acima da rua de baixo, toca o piso de cima e mantém a passagem livre.
        const low = Math.min(yA, yB), step = run / count;
        const treads: AccessTread[] = [];
        for (let i = 0; i < count; i++) {
          const start = i * step, end = start + step, y = low + rise * (i + 1) / count;
          const valid = sides.every(side => TREAD_SAMPLES.every(s => {
            const t = entry + direction * (start + s * step);
            const ground = elevation(t, side);
            return ground <= y + 0.004 && ground >= y - (entrances ? 0.042 : 0.072) && fit(t, side);
          }));
          if (!valid) break;
          treads.push({ start, end, y: y + SURFACE_OFFSET });
        }
        if (treads.length === count) return {
          from: [from[0] + entry * ux, from[1] + entry * uz],
          along: [direction * ux, direction * uz],
          across: [-direction * uz, direction * ux],
          halfWidth: hw,
          landing: LANDING,
          treads,
        };
      }
    }
  }
  return null;
}
