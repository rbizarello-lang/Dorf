// Jogar pelo teclado (ponto 8 da auditoria, dezembro de 2026): as setas levam o fantasma de uma casa vazia da fronteira para a
// vizinha na direção da seta, na tela (não na grade: com a câmera girada, "para cima" continua sendo para cima). Puro, testado
// em tests/hud-text.ts.

/** Uma casa vazia da fronteira e onde ela está na tela (pixels CSS, y para baixo). */
export interface ScreenCell {
  q: number;
  r: number;
  x: number;
  y: number;
}

/** Até quantos graus da direção da seta uma casa ainda conta como "naquela direção". */
export const STEP_CONE_DEG = 60;

/**
 * A casa para onde a seta (dx, dy; y para baixo) leva a partir de `from`: a de menor distância ponderada pelo desvio, só entre
 * as que ficam a até `STEP_CONE_DEG` da direção pedida. Sem casa de partida, a mais perto de `center` (o meio da tela). Devolve
 * null quando não há casa naquela direção (a seta não faz nada).
 */
export function stepCell(cells: readonly ScreenCell[], from: ScreenCell | null, dx: number, dy: number, center: { x: number; y: number }): ScreenCell | null {
  if (!from) {
    let best: ScreenCell | null = null, bd = Infinity;
    for (const c of cells) {
      const d = Math.hypot(c.x - center.x, c.y - center.y);
      if (d < bd) (bd = d), (best = c);
    }
    return best;
  }
  const len = Math.hypot(dx, dy);
  if (!len) return null;
  const ux = dx / len, uy = dy / len;
  const minCos = Math.cos((STEP_CONE_DEG * Math.PI) / 180);
  let best: ScreenCell | null = null, bs = Infinity;
  for (const c of cells) {
    if (c.q === from.q && c.r === from.r) continue;
    const vx = c.x - from.x, vy = c.y - from.y;
    const d = Math.hypot(vx, vy);
    if (d < 1e-6) continue;
    const cos = (vx * ux + vy * uy) / d;
    if (cos < minCos) continue;
    // Quanto mais fora do eixo da seta, mais "longe" a casa parece: a vizinha de lado não ganha da que está à frente.
    const s = d * (1 + 2 * (1 - cos));
    if (s < bs) (bs = s), (best = c);
  }
  return best;
}
