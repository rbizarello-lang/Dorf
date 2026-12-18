// Foco que acompanha a ilha (direção de arte, A5; decisão 2 do Roger: no Cinema e na Alta). Contas puras: o círculo que envolve as
// peças, a largura da faixa nítida da profundidade de campo do Cinema e a faixa nítida do desfoque de miniatura da Alta, a partir do
// tamanho da ilha na tela. O World aplica com suavização pelo tempo real, como a câmera (invariante 13), e `?foco=base` volta ao de antes.

/** Círculo que envolve as peças (centros no mundo), com o raio de uma peça de folga. Sem peças, nada. */
export function islandCircle(centers: readonly { x: number; z: number }[]): { x: number; z: number; r: number } | null {
  if (!centers.length) return null;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const c of centers) {
    x0 = Math.min(x0, c.x);
    x1 = Math.max(x1, c.x);
    z0 = Math.min(z0, c.z);
    z1 = Math.max(z1, c.z);
  }
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  let r = 0;
  for (const c of centers) r = Math.max(r, Math.hypot(c.x - x, c.z - z));
  return { x, z, r: r + 1 };
}

/**
 * Largura da faixa nítida da profundidade de campo do Cinema (`P.focalLength`, em unidades do mundo). O ponto de foco fica onde
 * está (a distância ao alvo, `eye`); a faixa passa a cobrir a ilha inteira: a profundidade da beira mais perto e da mais longe do
 * círculo, na direção em que a câmera olha, vezes `ISLE_DOF`. No `DepthOfFieldNode` o borrão é `smoothstep(0, focalLength, |z - foco|)`:
 * com 6× a beira da ilha fica com 7% do borrão máximo (com 3×, 26%: no Cinema a ilha seguia com 60% do detalhe da Alta), o mar a
 * uma ilha de distância da beira com 26% e o largo como antes. Nunca estreita a de sempre (`base`).
 * `along` é a distância (no chão) do alvo da câmera ao centro do círculo, na direção do olhar; `cosPitch`, o cosseno da inclinação.
 */
export const ISLE_DOF = 6;
export function isleFocalLength(base: number, eye: number, along: number, r: number, cosPitch: number): number {
  const back = Math.max(0, along + r) * cosPitch;
  const front = Math.min(eye * 0.65, Math.max(0, r - along) * cosPitch);
  return Math.max(base, Math.max(back, front) * ISLE_DOF);
}

/** A meia faixa nítida de sempre do desfoque de miniatura (fração da altura, a partir do meio da tela) e o teto dela. */
export const TILT_HALF = 0.2;
const TILT_MAX = 0.5;
/** Folga em volta da ilha na tela (fração da altura): a beira dela não fica na rampa do borrão. */
const TILT_PAD = 0.03;

/**
 * Faixa nítida do desfoque de miniatura da Alta pela ilha na tela: `top` e `foot` são o alto e o pé da ilha em `screenUV.y` (0 no alto,
 * 1 no pé). Devolve as meias faixas acima e abaixo do meio, nunca mais estreitas que a de sempre: a ilha fica nítida e o borrão vai
 * para o mar e as nuvens. Com a ilha maior que a tela não sobra borrão.
 */
export function isleTiltBand(top: number, foot: number): { top: number; foot: number } {
  const clamp = (v: number) => Math.min(TILT_MAX, Math.max(TILT_HALF, v));
  return { top: clamp(0.5 - top + TILT_PAD), foot: clamp(foot - 0.5 + TILT_PAD) };
}
