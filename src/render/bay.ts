import { DIRS, INR, edgeMid } from '../core/hex';

/** Raio do pé da saia na casa vazia, antes do deslocamento fluido. */
export const BAY_RADIUS = 0.55;

/** Casa cercada: -1 se fechada, ou a única borda que abre para fora. */
export function bayMouth(q: number, r: number, occupied: (q: number, r: number) => boolean): number | undefined {
  if (occupied(q, r)) return undefined;
  let mouth = -1;
  for (let i = 0; i < 6; i++) {
    const [dq, dr] = DIRS[i];
    if (occupied(q + dq, r + dr)) continue;
    if (mouth >= 0) return undefined;
    mouth = i;
  }
  return mouth;
}

/** Na boca, a curva devolve a faixa da costa original antes de alcançar a casa seguinte. */
export function bayBlend(mouth: number, x: number, z: number): number {
  if (mouth < 0) return 1;
  const [mx, mz] = edgeMid(mouth);
  const t = Math.min(1, Math.max(0, ((x * mx + z * mz) / INR - 0.15) / 0.65));
  return 1 - t * t * (3 - 2 * t);
}

/** Distância dentro da lâmina arredondada. Quando aberta, a lâmina continua pelo canal da boca. */
export function bayWaterDistance(mouth: number, x: number, z: number): number {
  if (mouth >= 0) {
    const [mx, mz] = edgeMid(mouth);
    const t = Math.max(0, (mx * x + mz * z) / (INR * INR));
    x -= t * mx;
    z -= t * mz;
  }
  return Math.max(0, BAY_RADIUS - Math.hypot(x, z));
}

/**
 * Poços (pacote `?arte=poco`, A1 da direção de arte): as casas vazias sem caminho, por casas vazias, até fora da caixa do tabuleiro
 * (as coordenadas axiais das peças com uma casa de folga). Só o tabuleiro de agora conta, não a ordem das jogadas: a recarga e o
 * replay dão os mesmos poços. Devolve [q, r] de cada poço, linha a linha.
 */
export function enclosedCells(tiles: readonly { q: number; r: number }[]): [number, number][] {
  if (!tiles.length) return [];
  let q0 = Infinity, q1 = -Infinity, r0 = Infinity, r1 = -Infinity;
  for (const p of tiles) {
    q0 = Math.min(q0, p.q - 1);
    q1 = Math.max(q1, p.q + 1);
    r0 = Math.min(r0, p.r - 1);
    r1 = Math.max(r1, p.r + 1);
  }
  const W = q1 - q0 + 1, H = r1 - r0 + 1;
  // 0 = vazia ainda não alcançada, 1 = peça, 2 = vazia alcançada de fora.
  const cell = new Uint8Array(W * H);
  for (const p of tiles) cell[(p.r - r0) * W + (p.q - q0)] = 1;
  const todo: number[] = [];
  for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
    const i = r * W + q;
    if ((q === 0 || r === 0 || q === W - 1 || r === H - 1) && cell[i] === 0) {
      cell[i] = 2;
      todo.push(i);
    }
  }
  while (todo.length) {
    const i = todo.pop()!, q = i % W, r = (i - q) / W;
    for (const [dq, dr] of DIRS) {
      const nq = q + dq, nr = r + dr;
      if (nq < 0 || nr < 0 || nq >= W || nr >= H) continue;
      const j = nr * W + nq;
      if (cell[j] !== 0) continue;
      cell[j] = 2;
      todo.push(j);
    }
  }
  const out: [number, number][] = [];
  for (let i = 0; i < cell.length; i++) if (cell[i] === 0) out.push([(i % W) + q0, Math.floor(i / W) + r0]);
  return out;
}
