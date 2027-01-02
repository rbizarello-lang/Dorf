type Triple<T> = readonly [T, T, T];

interface TerracePoint {
  u: number;
  v: number;
  y: number;
  strength: number;
}

interface TerraceFace {
  kind: 'bench' | 'wall' | 'coping';
  points: Triple<TerracePoint>;
}

/** O corte de um patamar: a altura de cada faixa e o perfil dela (até que fração da faixa vai cada trecho e a cota em que ele acaba). */
export interface TerraceShape {
  step: number;
  /** Cota em que uma das faixas começa (zero quando omitida). */
  from?: number;
  profile: readonly { at: number; y: number; kind: TerraceFace['kind'] }[];
}

export const VILLAGE: TerraceShape = { step: 0.11, profile: [
  { at: 0.40, y: 0.04, kind: 'bench' },
  { at: 0.49, y: 0.94, kind: 'wall' },
  { at: 0.66, y: 0.97, kind: 'coping' },
  { at: 1, y: 1, kind: 'bench' },
] };

/**
 * Arrozal em patamares (`Theme.paddyFields.steps`): o piso alagado, largo e plano; o barranco de terra; a taipa, que passa um dedo da água do
 * patamar de cima e a segura; e a descida dela para dentro. Cinco faixas por platô (0,3), então os cortes de duas peças em platôs diferentes
 * caem na mesma altura e a curva de nível atravessa a emenda.
 */
export const PADDY_SHAPE: TerraceShape = { step: 0.06, profile: [
  { at: 0.6, y: 0.03, kind: 'bench' },
  { at: 0.7, y: 1.02, kind: 'wall' },
  { at: 0.79, y: 1.13, kind: 'coping' },
  { at: 0.86, y: 1, kind: 'coping' },
  { at: 1, y: 1, kind: 'bench' },
] };
/** A fração `at` da faixa em que o ponto de cota natural `y` cai, e se ali é barranco ou taipa (onde nada se planta). */
export const onPaddyBank = (y: number) => {
  const at = y / PADDY_SHAPE.step - Math.floor(y / PADDY_SHAPE.step);
  return at > 0.55 && at < 0.9;
};

/** Recorta um triângulo pelas curvas de nível, sem alterar seu contorno em XZ. `u` e `v` são pesos dos vértices 1 e 2. */
export function terraceFaces(ys: Triple<number>, strengths: Triple<number>, { step: STEP, profile, from: start = 0 }: TerraceShape = VILLAGE): TerraceFace[] {
  const lo = Math.min(...ys), hi = Math.max(...ys);
  let remaining: TerracePoint[] = ys.map((y, i) => ({ u: Number(i === 1), v: Number(i === 2), y, strength: strengths[i] }));
  const faces: TerraceFace[] = [];
  for (let band = Math.floor((lo - start) / STEP); remaining.length >= 3; band++) {
    let from = start + band * STEP, foot = from;
    for (const cut of profile) {
      const to = start + (band + cut.at) * STEP, top = start + (band + cut.y) * STEP;
      if (to >= lo) {
        let strip = remaining, next: TerracePoint[] = [];
        if (to < hi) {
          strip = [];
          for (let i = 0; i < remaining.length; i++) {
            const a = remaining[i], b = remaining[(i + 1) % remaining.length];
            if (a.y <= to) strip.push(a);
            if (a.y >= to) next.push(a);
            if ((a.y < to && b.y > to) || (a.y > to && b.y < to)) {
              const t = (to - a.y) / (b.y - a.y);
              const p = { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, y: to, strength: a.strength + (b.strength - a.strength) * t };
              strip.push(p);
              next.push(p);
            }
          }
        }
        remaining = next;
        if (strip.length >= 3) {
          const points = strip.map((p) => ({ ...p, y: Math.fround(p.y + (foot + (top - foot) * (p.y - from) / (to - from) - p.y) * p.strength) }));
          const a = points[0];
          for (let i = 1; i + 1 < points.length; i++) {
            const b = points[i], c = points[i + 1];
            if (Math.abs((b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u)) > 1e-10) faces.push({ kind: cut.kind, points: [a, b, c] });
          }
        }
        if (remaining.length < 3) break;
      }
      from = to;
      foot = top;
    }
  }
  return faces;
}

/** Números por face na forma compacta: (u, v, y) dos três pontos. */
export const TERRACE_STRIDE = 9;

/** Acrescenta as faces a `out` na forma compacta (`TERRACE_STRIDE` números por face), para quem só precisa da cota depois. */
export function packTerraceFaces(faces: readonly TerraceFace[], out: number[]) {
  for (const { points } of faces) for (const p of points) out.push(p.u, p.v, p.y);
}

/**
 * Cota no mesmo subtriângulo que o render usa, lida da forma compacta (`count` faces a partir da face `start`). Na linha de corte
 * qualquer uma das duas faces dá a mesma cota.
 */
export function terraceHeight(data: readonly number[], start: number, count: number, u: number, v: number) {
  for (let f = start * TERRACE_STRIDE, end = f + count * TERRACE_STRIDE; f < end; f += TERRACE_STRIDE) {
    const au = data[f], av = data[f + 1], ay = data[f + 2];
    const ux = data[f + 3] - au, uz = data[f + 4] - av, vx = data[f + 6] - au, vz = data[f + 7] - av;
    const x = u - au, z = v - av, det = ux * vz - uz * vx;
    const s = (x * vz - z * vx) / det, t = (ux * z - uz * x) / det;
    if (s >= -1e-8 && t >= -1e-8 && s + t <= 1 + 1e-8) return ay + (data[f + 5] - ay) * s + (data[f + 8] - ay) * t;
  }
  return undefined;
}
