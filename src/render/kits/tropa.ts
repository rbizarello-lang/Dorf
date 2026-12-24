import { drawBeast } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';

// Tropa de mulas (`Theme.drove`), como nas gravuras de Debret e Rugendas: a madrinha enfeitada na frente, com a cabeçada de prata, o penacho
// e os cincerros que as outras seguem; as mulas de cangalha, com bruacas de couro ou sacas de café; e o arrieiro atrás, de poncho e chapéu
// largo. Em milésimos, na escala dos veículos, de frente para +x. O pelo das mulas é a cor da instância.

export type DrovePart = 'madrinha' | 'bruaca' | 'saca' | 'arrieiro';

const LEATHER = '#8a5a38', DARK = '#3a2a20', SILVER = '#dcdcd6', RED = '#c23b2e', JUTE = '#e2cda0', STRAW = '#b08a4a', BRASS = '#d0a548';

/** Cabeçada com o penacho, na cabeça de quem vai na frente (o pescoço da mula e o do cavalo sobem quase igual). */
function plume(f: Figure) {
  f.rod([33, 66, 0], [33, 76, 0], 0.9, SILVER);
  f.limb([[33, 74, 0, 2.6, 2.6], [31, 82, 0, 4.4, 4.4], [27, 88, 0, 1.4, 1.4]], f.pick(4, 5, 7), RED, { soft: 60 });
}

/** Peitoral de cincerros. */
function bells(f: Figure) {
  f.limb([[13, 30, 0, 9.8, 2], [19, 40, 0, 10, 2], [21, 53, 0, 6.4, 1.8]], f.pick(4, 5, 7), RED, { soft: 60 });
  if (!f.far) for (const [y, z] of [[33, 8.4], [30, 3], [30, -3], [33, -8.4]] as const) f.ball(20.5 - Math.abs(z) * 0.4, y, z, 2.3, 2.9, 2.3, BRASS);
}

/** Cangalha: a armação sobre a esteira de palha. */
function saddle(f: Figure) {
  for (const s of [1, -1]) f.leaf([[-17, 47.6, 0], [11, 47.6, 0], [11, 40, s * 11], [11, 27, s * 12], [-17, 27, s * 12], [-17, 40, s * 11]], STRAW);
  if (f.far) return;
  for (const x of [-12, 6]) for (const s of [1, -1]) f.rod([x, 40, s * 10], [x, 57, -s * 2.4], 1.2, DARK);
}

export function droveFigure(part: DrovePart, folk: Folk, d: Detail) {
  const f = new Figure(d), n = f.pick(4, 5, 7);
  if (part === 'arrieiro') {
    f.place(0, 0, 0, 1, () => drawBeast(f, 'horse'));
    // Pelego e poncho aberto sobre a garupa.
    for (const s of [1, -1]) f.leaf([[-14, 51.4, 0], [9, 51.4, 0], [9, 44, s * 10.8], [8, 35, s * 11.8], [-13, 35, s * 11.8], [-14, 44, s * 10.8]], '#efe6d2');
    person(f, { ...folk, hat: 'straw', hatColor: '#6b4a30' }, { sit: true, hands: [[11, 24, 5], [11, 24, -5]] }, -3, 54, 0, 1.06, '#3f5f8a');
    for (const s of [1, -1]) f.leaf([[4, 74, 0], [-10, 74, 0], [-15, 60, s * 6], [-13, 51, s * 13], [4, 51, s * 13], [7, 62, s * 7]], '#3f5f8a', { grad: [0.8, 1.08, 51, 74] });
    if (!f.far) f.rod([9, 72, -7], [26, 90, -10], 0.6, DARK);
    return f;
  }
  drawBeast(f, 'mule');
  if (part === 'madrinha') {
    plume(f);
    bells(f);
    // Manta vermelha de franja, com o madrinheiro (um menino) montado.
    for (const s of [1, -1]) {
      f.leaf([[-19, 48, 0], [10, 48, 0], [10, 41, s * 11], [10, 25, s * 12.4], [-19, 25, s * 12.4], [-19, 41, s * 11]], RED);
      if (!f.far) f.leaf([[-19.4, 29, s * 12.8], [10.4, 29, s * 12.8], [10.4, 24, s * 12.8], [-19.4, 24, s * 12.8]], BRASS);
    }
    person(f, folk, { sit: true, hands: [[10, 23, 4], [10, 23, -4]] }, -4, 50, 0, 0.86, '#f4eedd');
    return f;
  }
  saddle(f);
  for (const s of [1, -1]) {
    if (part === 'bruaca') {
      // Mala quadrada de couro cru, com a tampa e a correia.
      f.box(27, 19, 11, -3, 26, s * 17.4, LEATHER, { grad: [0.78, 1.08, 26, 45] });
      if (!f.far) {
        f.box(28.4, 5.4, 12.4, -3, 41, s * 17.4, '#a87246');
        for (const x of [-10, 4]) f.box(1.8, 16, 12.8, x, 26, s * 17.4, DARK);
      }
    } else {
      // Duas sacas de café por lado, deitadas.
      for (const y of [30, 40.4]) f.limb([[-18, y, s * 16.4, 4, 4.6], [-12, y, s * 17, 5.8, 6.4], [6, y, s * 17, 5.8, 6.4], [12, y, s * 16.4, 4, 4.6]], n, JUTE, { soft: 60, grad: [0.8, 1.08, 26, 46] });
    }
  }
  // Por cima, o couro que cobre a carga da chuva.
  const top = (z: number, y: number): V3[] => [[-17, y, z], [11, y, z]];
  if (part === 'bruaca') for (const s of [1, -1]) f.leaf([...top(0, 57), ...top(s * 13, 47).reverse()] as V3[], '#c9a878');
  else f.limb([[-16, 53, 0, 4, 4], [-10, 54, 0, 6.6, 5.6], [5, 54, 0, 6.6, 5.6], [11, 53, 0, 4, 4]], n, JUTE, { soft: 60 });
  return f;
}
