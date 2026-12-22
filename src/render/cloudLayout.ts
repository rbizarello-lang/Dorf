// Contas puras das nuvens esculpidas (clouds.ts): onde nascem, como dão a volta e quando se recolhem para não cobrir a ilha.

/** Lugares de nuvem (o clima decide quantos aparecem). */
export const CLOUD_SLOTS = 16;
/** Faixa (fração do meio lado) em que a nuvem some antes de dar a volta: ela troca de lado com tamanho zero. */
const WRAP_FADE = 0.16;

export interface CloudSpot {
  /** Posição na caixa em volta da ilha, de -1 a 1 (vezes o meio lado dela). */
  u: number;
  v: number;
  /** Altura da base. */
  y: number;
  /** Raio no chão. */
  r: number;
  yaw: number;
  /** Variação de claridade de uma nuvem para outra. */
  tone: number;
}

const frac = (x: number) => x - Math.floor(x);

/** Sequência de baixa discrepância: qualquer começo da lista já cobre a caixa sem amontoar (os dias secos usam só o começo). */
export function cloudLayout(): CloudSpot[] {
  return Array.from({ length: CLOUD_SLOTS }, (_, i) => ({
    u: frac(0.11 + i * 0.7548776662) * 2 - 1,
    v: frac(0.37 + i * 0.5698402910) * 2 - 1,
    y: 3.3 + frac(i * 0.6180339887) * 1.2,
    r: 1.1 + frac(0.2 + i * 0.4142135624) ** 1.5 * 1.6,
    yaw: frac(i * 0.2360679775) * Math.PI * 2,
    tone: 0.95 + frac(0.5 + i * 0.7320508076) * 0.09,
  }));
}

/** Volta para dentro de [-1, 1). */
export const wrapUnit = (x: number) => frac((x + 1) / 2) * 2 - 1;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0 na beira da caixa, 1 para dentro dela. */
export const edgeFade = (u: number, v: number) => smooth(0, WRAP_FADE, 1 - Math.max(Math.abs(u), Math.abs(v)));

interface P3 { x: number; y: number; z: number }

/**
 * Quanto a nuvem pode aparecer (0 a 1) sem cobrir na tela o círculo do chão: o que se compara é o lugar do chão que o olhar
 * alcança através dela, no pé e no alto, com o raio aumentado pela mesma perspectiva. `soft` é a largura da transição.
 */
export function screenClear(cam: P3, at: P3, radius: number, height: number, circle: { x: number; z: number; r: number }, soft: number): number {
  let gap = Infinity;
  for (const y of [at.y, at.y + height]) {
    const h = cam.y - y;
    if (h < 0.5) return 0;
    const k = cam.y / h;
    gap = Math.min(gap, Math.hypot(cam.x + (at.x - cam.x) * k - circle.x, cam.z + (at.z - cam.z) * k - circle.z) - radius * k - circle.r);
  }
  return smooth(0, soft, gap);
}

/** Raio de uma casa do tabuleiro (peça ou vaga), com um fio de folga. */
const CELL = 1.15;

/**
 * O mesmo contra o tabuleiro de verdade: `cells` são os centros das peças e das vagas, e `bound` um círculo que envolve todos
 * (longe dele nem olha casa por casa). A nuvem pode passar nas enseadas entre os braços da ilha, nunca sobre uma casa.
 */
export function boardClear(cam: P3, at: P3, radius: number, height: number, bound: { x: number; z: number; r: number }, cells: readonly { x: number; z: number }[], soft: number): number {
  let k = screenClear(cam, at, radius, height, bound, soft);
  if (k === 1) return 1;
  if (!cells.length) return k;
  k = 1;
  for (const c of cells) {
    k = Math.min(k, screenClear(cam, at, radius, height, { x: c.x, z: c.z, r: CELL }, soft));
    if (k === 0) break;
  }
  return k;
}
