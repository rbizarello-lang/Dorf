import { INR, edgeMid } from '../core/hex';
import { HILL, PEAK, PEAK_CONES } from './relief';
import { vnoise } from './triangulate';

// Morro e sopé da serra (Theme.relief) como relevo do próprio chão: a altura entra na `HillSurface` da peça e a malha dele leva o
// material do chão, então o prado, a neve e a mata sobem a encosta sem emenda. (Antes o morro era um kit liso pousado no chão, que lia
// como um ovo, e a serra nascia do plano com corte seco.) Tudo sai da peça: nada de ordem das jogadas nem de vizinhas.

/** O relevo decorativo de uma peça: serra ou morro, com o centro, o giro e a escala do kit. */
export interface ReliefSpot {
  kind: 'peak' | 'hill';
  x: number;
  z: number;
  ry: number;
  sx: number;
  sy: number;
  sz: number;
  /** Altura do sopé da serra (1 = a de sempre; o conjunto de chaminés leva menos e o mosteiro, de porta no chão, nenhum). */
  apron?: number;
}

/** Até onde o morro se espalha, em `HILL.r`: além do raio 1 é só a barra, quase plana. */
const MOUND_R = 1.34;
/** Sopé da serra: raio e altura de cada cume, em relação ao cone dele. */
const APRON_R = 1.8, APRON_H = 0.36;
/** Inclinação máxima perto da emenda, da água, da via e da lavoura (o relevo chega a zero nelas). */
const LIMIT = 1.05;
const TAU = Math.PI * 2;

const MIDS = Array.from({ length: 6 }, (_, i) => edgeMid(i));
const bell = (t: number) => (t >= 1 ? 0 : (1 - t * t) ** 2);

/** Altura do relevo no ponto (x, z) da peça, sem os limites de volta: um morro de dois ombros ou o sopé dos cumes da serra. */
function rawMound(s: ReliefSpot, x: number, z: number): number {
  const dx = x - s.x, dz = z - s.z, c = Math.cos(s.ry), n = Math.sin(s.ry);
  const kx = (dx * c - dz * n) / s.sx, kz = (dx * n + dz * c) / s.sz;
  if (s.kind === 'peak') {
    let h = 0;
    for (const [a, d, r, k] of PEAK_CONES) {
      const t = Math.hypot(kx - Math.cos(a) * d * PEAK.r, kz - Math.sin(a) * d * PEAK.r) / (r * PEAK.r * APRON_R);
      h = Math.max(h, bell(t) * k ** 0.6);
    }
    return h * PEAK.h * APRON_H * s.sy * (s.apron ?? 1) * (1 + 0.22 * vnoise(kx * 5 + s.ry, kz * 5));
  }
  const u = kx / HILL.r, v = kz / HILL.r, a = Math.atan2(v, u);
  const wob = 1 + 0.09 * Math.sin(a * 2 + 0.6) + 0.06 * Math.sin(a * 3 + 2 + s.ry);
  // O cume fica fora do meio e um ombro mais baixo sai do outro lado: de nenhum ângulo o contorno é uma meia esfera.
  const main = bell(Math.hypot(u - 0.12, v) / (MOUND_R * wob)), side = 0.62 * bell(Math.hypot(u + 0.5, v - 0.2) / 0.86);
  return HILL.h * s.sy * (Math.max(main, side) + 0.18 * Math.min(main, side)) * (1 + 0.12 * vnoise(u * 2.1 + s.ry, v * 2.1));
}

/**
 * Altura do relevo já limitada: `gap(x, z)` é a distância à água, à via e aos setores que não recebem relevo. Junto dela e da emenda a
 * altura cai a zero com inclinação de no máximo `LIMIT`, sem parede.
 */
export function moundOf(s: ReliefSpot, gap: (x: number, z: number) => number): (x: number, z: number) => number {
  const reach = moundReach(s);
  return (x, z) => {
    if ((x - s.x) ** 2 + (z - s.z) ** 2 >= reach * reach) return 0;
    const h = rawMound(s, x, z);
    if (h <= 0) return 0;
    let edge = Infinity;
    for (const [mx, mz] of MIDS) edge = Math.min(edge, INR - (x * mx + z * mz) / INR);
    const d = Math.min(edge - 0.03, gap(x, z));
    if (d <= 0) return 0;
    const cap = (LIMIT * d * d) / (d + 0.07);
    // Mínimo suave: a quina entre a encosta e o limite não aparece.
    return (h * cap) / (h ** 4 + cap ** 4) ** 0.25;
  };
}

/** Raio, em volta do centro, fora do qual o relevo é zero. */
function moundReach(s: ReliefSpot): number {
  const k = Math.max(s.sx, s.sz);
  return s.kind === 'hill' ? HILL.r * 1.58 * k : k * PEAK.r * Math.max(...PEAK_CONES.map(([, d, r]) => d + r * APRON_R));
}

/** Pontos da malha: anéis em volta do centro (raios em fração do alcance), cada vez mais abertos para a barra. */
export const MOUND_RINGS: readonly number[] = [0.13, 0.27, 0.41, 0.55, 0.69, 0.84, 1];
export const MOUND_SEGS = 18;
/** Ponto da malha. O anel de fora para rente à borda da peça, onde o relevo já é zero: além dela a face ficava no ar, sobre a costa. */
export const moundPoint = (s: ReliefSpot, ring: number, seg: number): [number, number] => {
  const a = ((seg + (ring % 2) * 0.5) / MOUND_SEGS) * TAU, dx = Math.cos(a), dz = Math.sin(a);
  let reach = moundReach(s);
  for (const [mx, mz] of MIDS) {
    const out = (dx * mx + dz * mz) / INR;
    if (out > 1e-6) reach = Math.min(reach, (INR - 0.02 - (s.x * mx + s.z * mz) / INR) / out);
  }
  return [s.x + dx * reach * MOUND_RINGS[ring], s.z + dz * reach * MOUND_RINGS[ring]];
};

/** Cota do pé da saia da serra: afunda no chão o bastante para a malha dele, mais grossa que a cota, não abrir fresta, sem passar de `floor`, o fundo da peça. */
export const skirtLow = (y: number, ground: number, floor: number) => Math.min(y, Math.max(ground - 0.05, Math.min(ground - 0.005, floor)));
