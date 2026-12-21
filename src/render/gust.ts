import { WIND_FREQ, WIND_SPEED } from '../core/worldRhythm';
import { U, noiseTex } from './materials';

// A rajada do chão lida no CPU (A12 da direção de arte, a brisa: padrão, `?brisa=0` desliga): o mesmo ruído e o mesmo deslize que o material do chão usa
// (`makeGroundMaterial`, canal g em `p × 0,055 − windDrift × 0,0275`) e que as copas e plantações leem com o vento só (o padrão) (`gustAt` em
// materials.ts). As pás dos moinhos e a fumaça das chaminés pegam a rajada no ponto delas, então a mancha clara que passa pelo
// campo é a que acelera o moinho e deita a coluna de fumaça.

const img = noiseTex.image as { data: Uint8Array; width: number; height: number };
const SLIDE = WIND_SPEED.gust * WIND_FREQ.gust;

/** Canal g do ruído em (u, v), com repetição e filtro bilinear (centro do texel em +0,5), como a amostra da placa no nível 0. */
function sampleG(u: number, v: number): number {
  const w = img.width, h = img.height, d = img.data;
  const x = u * w - 0.5, y = v * h - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const xa = ((x0 % w) + w) % w, xb = (xa + 1) % w, ya = ((y0 % h) + h) % h, yb = (ya + 1) % h;
  const g = (xx: number, yy: number) => d[(yy * w + xx) * 4 + 1];
  const top = g(xa, ya) + (g(xb, ya) - g(xa, ya)) * fx, bot = g(xa, yb) + (g(xb, yb) - g(xa, yb)) * fx;
  return (top + (bot - top) * fy) / 255;
}

/**
 * Rajada (0 = calmaria, 1 = rajada cheia) no ponto (x, z) do mundo agora, na mesma curva das copas (`smoothstep(0,3, 0,7)`).
 * `drift` muda o caminho do vento (teste); sem ele, o de agora (`U.windDrift`).
 */
export function gustAt(x: number, z: number, drift = U.windDrift.value): number {
  const g = sampleG(x * WIND_FREQ.gust - drift.x * SLIDE, z * WIND_FREQ.gust - drift.y * SLIDE);
  const t = Math.min(1, Math.max(0, (g - 0.3) / 0.4));
  return t * t * (3 - 2 * t);
}
