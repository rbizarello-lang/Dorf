// Como um corpo vira (tabuleiro vivo). Bicho nenhum gira feito pião: ele vira andando, em curva, e parado só troca as patas devagar.
// A velocidade do giro tem teto, que cresce com o passo, e o giro ganha e perde força aos poucos. Sem three: vale para o `Life` e o `Town`.

/** Diferença de `from` a `to` pelo lado mais curto. */
export const turn = (from: number, to: number) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export interface Turner {
  heading: number;
  /** Velocidade do giro agora (rad/s). */
  spin?: number;
}

/**
 * Raio da curva de um bicho em marcha e o giro de quem está parado (rad/s): meia-volta no lugar leva uns 6 s; andando, uns 3. `most` é o
 * teto do giro: sem ele, quem tem pasto largo e anda depressa virava a 84°/s, meia-volta num estalo.
 */
const CURVE = { radius: 0.06, still: 0.55, most: 1.25 };

/** Vira `a` para o rumo `to`. `nimble` = mais ágil que o gado (cão, galinha, quem se assustou). Devolve o quanto ele já olha para lá (0 a 1). */
export function steer(a: Turner, to: number, speed: number, dt: number, nimble = 1): number {
  const d = turn(a.heading, to), most = Math.min(CURVE.most, Math.abs(speed) / CURVE.radius + CURVE.still) * nimble;
  spinTo(a, Math.max(-most, Math.min(most, d * 1.7 * nimble)), dt, nimble);
  return Math.max(0, Math.cos(turn(a.heading, to)));
}

/** Leva o giro de `a` à velocidade `goal`, aos poucos. */
export function spinTo(a: Turner, goal: number, dt: number, nimble = 1) {
  a.spin = (a.spin ?? 0) + (goal - (a.spin ?? 0)) * (1 - Math.exp(-dt * 6 * nimble));
  a.heading += a.spin * dt;
}
