/**
 * Pouso da peça (A3 da direção de arte): a curva da queda e do assentamento por instante, sem three.js, para o teste conferir a
 * pose e o `World` só aplicá-la. `t` é o tempo da queda (s, tempo do mundo); o contato é o instante em que a peça toca o chão e
 * em que saem o som, a poeira, a onda e os efeitos da jogada.
 *
 * - `novo` (padrão): sobe um dedo (antecipação de 0,07 s), cai acelerando em 0,2 s e toca o chão aos 0,27 s; no contato comprime
 *   ~5% numa mola amortecida, repica ~1% e para em ~0,45 s. As plantas da peça seguem a mola um pouco atrasadas, cada uma na sua vez.
 * - `curto`: a mesma queda e a mesma mola, sem a antecipação (contato aos 0,2 s).
 * - `base`: o pouso de antes (queda de 0,16 s, quique de 0,022, achatamento de 8% e plantas que incham 18%), com os efeitos no clique.
 *
 * Com "menos movimento" não há antecipação nem mola: a peça cai em 0,16 s e para.
 */
export type LandingMode = 'novo' | 'curto' | 'base';

interface Curve {
  /** Duração da antecipação (s) e quanto a peça sobe nela. */
  lift: number;
  liftH: number;
  /** Duração da queda (s), do alto da antecipação ao chão. */
  fall: number;
}

const CURVES: Record<LandingMode, Curve> = {
  novo: { lift: 0.07, liftH: 0.03, fall: 0.2 },
  curto: { lift: 0, liftH: 0, fall: 0.2 },
  base: { lift: 0, liftH: 0, fall: 0.16 },
};
const REDUCED: Curve = { lift: 0, liftH: 0, fall: 0.16 };

/** Mola do assentamento: amplitude (a compressão máxima fica em ~5%), frequência angular (período de 0,34 s) e decaimento. */
const SQUASH = 0.09, OMEGA = (2 * Math.PI) / 0.34, TAU = 0.12;
/** Quanto a peça estica no fim da queda. */
const STRETCH = 0.012;

const curveOf = (mode: LandingMode, reduced: boolean) => (reduced ? REDUCED : CURVES[mode]);

/** Instante do contato com o chão (s desde o clique). */
export const contactAt = (mode: LandingMode, reduced: boolean) => {
  const c = curveOf(mode, reduced);
  return c.lift + c.fall;
};

/** Pose da peça: altura acima do chão da casa e escala (`sxz` nos lados, `sy` na altura). */
export interface LandingPose {
  dy: number;
  sxz: number;
  sy: number;
}

/** A pose no instante `t` da queda, para uma peça solta a `h0` acima do chão. */
export function landingPose(t: number, h0: number, mode: LandingMode, reduced: boolean): LandingPose {
  const c = curveOf(mode, reduced);
  const contact = c.lift + c.fall;
  if (t < c.lift) return { dy: h0 + c.liftH * Math.sin((t / c.lift) * Math.PI * 0.5), sxz: 1, sy: 1 };
  if (t < contact) {
    const u = (t - c.lift) / c.fall;
    // Estica um pouco no fim da queda (1,2%), como coisa que cai de verdade; o pouso de antes não esticava.
    const st = mode === 'base' || reduced ? 0 : STRETCH * u * u;
    return { dy: (h0 + c.liftH) * (1 - u * u), sxz: 1 - st * 0.5, sy: 1 + st };
  }
  const tt = t - contact;
  if (mode === 'base') {
    // O pouso de antes: quique de 0,022 em 0,34 s e um achatamento de 8% em 0,32 s.
    const ub = Math.min(1, tt / 0.34);
    const sq = reduced ? 0 : Math.sin(Math.min(1, tt / 0.32) * Math.PI);
    return { dy: 0.022 * Math.abs(Math.sin(ub * Math.PI)) * (1 - ub), sxz: 1 + sq * 0.03, sy: 1 - sq * 0.08 };
  }
  // A mola parte da estica da queda (o cosseno), sem quina no contato, e afunda logo depois (o seno).
  const k = reduced ? 0 : Math.exp(-tt / TAU) * (STRETCH * Math.cos(OMEGA * tt) - SQUASH * Math.sin(OMEGA * tt));
  return { dy: 0, sxz: 1 - k * 0.5, sy: 1 + k };
}

/**
 * Escala de uma planta ou enfeite da peça (`i` de `n`), `tt` segundos depois do contato. No pouso novo cada uma entra na mola
 * com um atraso de até 0,1 s e balança em vez de saltar; no de antes, cada uma inchava 18% e voltava.
 */
export function landingPlant(tt: number, i: number, n: number, mode: LandingMode, reduced: boolean) {
  if (mode === 'base') {
    const local = Math.max(0, Math.min(1, (tt - (i / n) * 0.18) / 0.3));
    return 1 + Math.sin(local * Math.PI) * 0.18;
  }
  if (reduced) return 1;
  const local = Math.max(0, tt - (i / n) * 0.1);
  return 1 - 0.6 * SQUASH * Math.exp(-local / 0.16) * Math.sin(OMEGA * 0.8 * local);
}

/** Os efeitos da jogada (som, faíscas, halo, fios do encaixe) esperam o contato; no pouso de antes saíam no clique. */
export const fxAtContact = (mode: LandingMode) => mode !== 'base';
