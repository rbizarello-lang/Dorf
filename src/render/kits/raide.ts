import { drawBeast } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';
import type { DrovePart } from './tropa';

// Raide (`Theme.drove`, `kind: 'renas'`), a fila de renas dos sámi na mudança de inverno: o guia a pé, de cajado, puxa a primeira pela corda;
// atrás vêm, uma sim outra não, a rena de arreio bordado e o pulka, o trenó em forma de canoa que ela arrasta, com a carga sob peles; e fecha a
// fila uma rena que puxa um esquiador. Em milésimos, na escala dos veículos, de frente para +x. A rena e o casco do pulka levam a cor da
// instância.

const BLUE = '#2f62ad', RED = '#cf3a2c', YELLOW = '#f0bf3f', WOOD = '#7a5636', ROPE = '#5a4030', FUR = '#e9e2d4', BRASS = '#d0a548';

/** A distância entre um e outro na fila, na escala do kit. */
const ROW = 98;

/** Faixas do gákti: a barra vermelha e amarela na saia da túnica e o cinto. */
function braid(f: Figure, x: number, y: number, z: number, s: number) {
  if (f.far) return;
  f.column([[y + 13.2 * s, 6.9 * s, 7.9 * s, x], [y + 15.6 * s, 6.6 * s, 7.6 * s, x]], f.pick(4, 6, 8), RED, { soft: 60 }, z, [false, false]);
  f.column([[y + 15.6 * s, 6.65 * s, 7.65 * s, x], [y + 16.8 * s, 6.4 * s, 7.4 * s, x]], f.pick(4, 6, 8), YELLOW, { soft: 60 }, z, [false, false]);
}

/** Rena de arreio: a coleira bordada com o sino, a manta e os tirantes até a anca (o resto deles é do que vem atrás: a última pode ir solta). */
function harnessed(f: Figure) {
  drawBeast(f, 'reindeer');
  f.limb([[14, 23, 0, 10.4, 2.4], [17, 36, 0, 10.8, 2.6], [18.6, 48, 0, 7, 2.4]], f.pick(4, 5, 7), RED, { soft: 60 });
  for (const s of [1, -1]) {
    f.leaf([[-14, 47.4, 0], [6, 47.4, 0], [6, 42, s * 9.4], [6, 30, s * 11], [-14, 30, s * 11], [-14, 42, s * 9.4]], BLUE);
    if (f.far) continue;
    f.leaf([[-14.4, 33, s * 11.4], [6.4, 33, s * 11.4], [6.4, 29.4, s * 11.4], [-14.4, 29.4, s * 11.4]], YELLOW);
    f.leaf([[-14.4, 36, s * 11.2], [6.4, 36, s * 11.2], [6.4, 33, s * 11.4], [-14.4, 33, s * 11.4]], RED);
    f.rod([15, 30, s * 10.6], [-26, 23, s * 8.4], 0.7, ROPE);
  }
  if (!f.far) f.ball(24, 26, 0, 2.6, 3.2, 2.6, BRASS);
}

/** Pulka: casco de canoa sobre a neve, proa erguida, e a carga coberta de peles, amarrada. */
function pulk(f: Figure) {
  const n = f.pick(5, 7, 10);
  const hull: [number, number, number, number, number][] = [[-31, 11, 0, 8, 7], [-26, 8.6, 0, 12.4, 8.4], [-6, 8, 0, 14, 8], [14, 8.4, 0, 12.4, 8.2], [27, 11.4, 0, 7, 6.4], [36, 17, 0, 1.6, 2]];
  f.limb(hull, n, '#ffffff', { tint: 1, soft: 50, grad: [0.72, 1.08, 1, 16] });
  f.limb([[-27, 17, 0, 9, 4.6], [-14, 20, 0, 12, 8], [4, 19.4, 0, 11.6, 7.6], [17, 16.6, 0, 7, 4]], n, FUR, { soft: 70, grad: [0.8, 1.06, 12, 28] });
  // Fardo de pano listrado por cima, e as cordas.
  f.limb([[-17, 27.6, 0, 6.6, 4.6], [-12, 28.6, 0, 9, 6.4], [-1, 28.6, 0, 9, 6.4], [4, 27.6, 0, 6.6, 4.6]], n, (x) => (x > -10 && x < -4 ? YELLOW : RED), { soft: 60, grad: [0.8, 1.06, 23, 35] });
  if (f.far) return;
  for (const x of [-19, 7]) f.limb([[x - 0.8, 18.6, 0, 12.6, 8.4], [x + 0.8, 18.6, 0, 12.6, 8.4]], n, ROPE, { soft: 60 });
  // Os tirantes que saem da proa para a rena da frente.
  for (const s of [1, -1]) f.rod([34, 16, s * 1.6], [ROW - 26, 23, s * 8.4], 0.7, ROPE);
}

export function raideFigure(part: DrovePart, folk: Folk, d: Detail) {
  const f = new Figure(d);
  if (part === 'packA') harnessed(f);
  else if (part === 'packB') pulk(f);
  else if (part === 'lead') {
    person(f, { ...folk, hatColor: RED }, { hands: [[10, 27, 6], [-5, 21, -9]], walk: true }, 0, 0, 0, 1.04);
    braid(f, 0, 0, 0, 1.04);
    f.rod([11.4, 2, 6.6], [9.6, 50, 6], 1, WOOD, 1, f.pick(3, 3, 5));
    // A corda da mão até a cabeça da primeira rena, com a barriga dela.
    const hand: V3 = [-5, 21.6, -9], head: V3 = [40 - ROW, 48, 0], mid: V3 = [(hand[0] + head[0]) / 2, 25, -4];
    if (!f.far) f.rod(hand, mid, 0.55, ROPE), f.rod(mid, head, 0.55, ROPE);
  } else {
    harnessed(f);
    // O esquiador: joelhos soltos, corpo para trás e as duas mãos na rédea; os esquis compridos, de ponta erguida.
    for (const s of [1, -1]) f.limb([[-84, 1, s * 4, 1.9, 0.7], [-40, 1, s * 4, 1.9, 0.7], [-33, 3.6, s * 4, 1.5, 0.6]], f.pick(3, 4, 4), WOOD);
    person(f, { ...folk, hatColor: BLUE }, { hands: [[12, 24, 3.4], [12, 24, -3.4]], lean: -3 }, -60, 1, 0, 1, RED);
    if (f.far) return f;
    for (const s of [1, -1]) f.rod([-48, 25, s * 3], [-26, 23, s * 8.4], 0.6, ROPE);
  }
  return f;
}
