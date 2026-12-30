import { dyedFolk } from '../boardClarity';
import { drawBeast } from './bichos';
import { daimyoFigure } from './daimio';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';
import { raideFigure } from './raide';

// Tropa de mulas (`Theme.drove`), como nas gravuras de Debret e Rugendas: a madrinha enfeitada na frente, com a cabeçada de prata, o penacho
// e os cincerros que as outras seguem; as mulas de cangalha, com bruacas de couro ou sacas de café; e o arrieiro atrás, de poncho e chapéu
// largo. Em milésimos, na escala dos veículos, de frente para +x. O pelo das mulas é a cor da instância.

// Caravana de camelos (`kind: 'camelos'`), a da Rota da Seda pela Anatólia: o guia vai num jumento, na frente, e puxa os camelos pela corda, cada
// um preso ao de trás; panos de kilim, borlas e sinos, tapetes enrolados e fardos de seda e especiarias; e o cameleiro fecha a fila montado
// no último, o do sino grande.

/** Os lugares da fila: quem guia, os dois tipos de carga e quem fecha. */
export const DROVE_PARTS = ['lead', 'packA', 'packB', 'rear'] as const;
export type DrovePart = (typeof DROVE_PARTS)[number];
export type DroveKind = 'mulas' | 'camelos' | 'daimio' | 'renas';
const thirds = (k: number) => k % 3 === 1;
/** A cor de quem guia e a de quem fecha a fila, o nome dela para a câmera que a segue e em que lugares do meio vai a carga `packA`. */
export const DROVES: Record<DroveKind, { lead: string; rear: string; name: string; packA: (k: number) => boolean }> = {
  mulas: { lead: '#d9d2c6', rear: '#8a4f30', name: 'a tropa de mulas', packA: thirds },
  camelos: { lead: '#8d8178', rear: '#a57a4c', name: 'a caravana de camelos', packA: thirds },
  // Um palanquim só, logo atrás das primeiras caixas.
  daimio: { lead: '#6d94c0', rear: '#efe9dd', name: 'o cortejo do daimiô', packA: (k) => k === 2 },
  // Uma rena, um trenó.
  renas: { lead: '#2f62ad', rear: '#6e5e4e', name: 'a fila de renas', packA: (k) => k % 2 === 1 },
};

const LEATHER = '#8a5a38', DARK = '#3a2a20', SILVER = '#dcdcd6', RED = '#c23b2e', JUTE = dyedFolk ? '#f6efdf' : '#e2cda0', MAT = dyedFolk ? '#b5382c' : '#b08a4a', BRASS = '#d0a548';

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

/** Cangalha: a armação sobre a manta de lã (vermelha, para a tropa não ter a cor da estrada na vista de jogo). */
function saddle(f: Figure) {
  for (const s of [1, -1]) f.leaf([[-17, 47.6, 0], [11, 47.6, 0], [11, 40, s * 11], [11, 27, s * 12], [-17, 27, s * 12], [-17, 40, s * 11]], MAT);
  if (f.far) return;
  for (const x of [-12, 6]) for (const s of [1, -1]) f.rod([x, 40, s * 10], [x, 57, -s * 2.4], 1.2, DARK);
}

export function droveFigure(kind: DroveKind, part: DrovePart, folk: Folk, d: Detail) {
  if (kind === 'camelos') return caravanFigure(part, folk, d);
  if (kind === 'daimio') return daimyoFigure(part, folk, d);
  if (kind === 'renas') return raideFigure(part, folk, d);
  const f = new Figure(d), n = f.pick(4, 5, 7);
  if (part === 'rear') {
    f.place(0, 0, 0, 1, () => drawBeast(f, 'horse'));
    // Pelego e poncho aberto sobre a garupa.
    for (const s of [1, -1]) f.leaf([[-14, 51.4, 0], [9, 51.4, 0], [9, 44, s * 10.8], [8, 35, s * 11.8], [-13, 35, s * 11.8], [-14, 44, s * 10.8]], '#efe6d2');
    person(f, { ...folk, hat: 'straw', hatColor: '#6b4a30' }, { sit: true, hands: [[11, 24, 5], [11, 24, -5]] }, -3, 54, 0, 1.06, '#3f5f8a');
    for (const s of [1, -1]) f.leaf([[4, 74, 0], [-10, 74, 0], [-15, 60, s * 6], [-13, 51, s * 13], [4, 51, s * 13], [7, 62, s * 7]], '#3f5f8a', { grad: [0.8, 1.08, 51, 74] });
    if (!f.far) f.rod([9, 72, -7], [26, 90, -10], 0.6, DARK);
    return f;
  }
  drawBeast(f, 'mule');
  if (part === 'lead') {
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
    if (part === 'packA') {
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
  if (part === 'packA') for (const s of [1, -1]) f.leaf([...top(0, 57), ...top(s * 13, 47).reverse()] as V3[], '#c9a878');
  else f.limb([[-16, 53, 0, 4, 4], [-10, 54, 0, 6.6, 5.6], [5, 54, 0, 6.6, 5.6], [11, 53, 0, 4, 4]], n, JUTE, { soft: 60 });
  return f;
}

const KILIM = '#a8322a', INDIGO = '#2f4a78', OCHRE = '#dba23c', IVORY = '#f1e6cc', TEAL = '#2f8a86', ROPE = '#7a5a3a';

/** Pano de kilim que desce dos dois lados, com as barras tecidas e a franja. */
function kilim(f: Figure, x0: number, x1: number, top: number, w: number, drop: number, main: string, bars: [string, string]) {
  const mid = (x0 + x1) / 2, y = top - drop;
  for (const s of [1, -1]) {
    f.leaf([[x0, top, 0], [x1, top, 0], [x1, top - drop * 0.3, s * w * 0.8], [x1, y, s * w], [x0, y, s * w], [x0, top - drop * 0.3, s * w * 0.8]], main);
    if (f.far) continue;
    const z = s * (w + 0.5);
    f.leaf([[x0 - 0.4, y + 5.4, z], [x1 + 0.4, y + 5.4, z], [x1 + 0.4, y + 1.4, z], [x0 - 0.4, y + 1.4, z]], bars[0]);
    for (const x of [x0 + 2, mid, x1 - 2]) f.leaf([[x - 1.6, y, z], [x + 1.6, y, z], [x, y - 4, z]], bars[1]);
  }
}

/** Cabeçada de borlas do camelo, a coleira e o sino no peito. */
function camelHead(f: Figure, bell: number) {
  f.limb([[33, 78.4, 0, 3.4, 1.6], [37, 82.6, 0, 3.8, 1.6], [42, 79.6, 0, 4.4, 1.4]], f.pick(4, 5, 7), KILIM, { soft: 60 });
  f.limb([[36, 82, 0, 2, 2], [34, 88, 0, 2.6, 2.6], [32, 92, 0, 0.8, 0.8]], f.pick(3, 4, 6), OCHRE, { soft: 60 });
  f.limb([[30.4, 54, 0, 4.4, 1.8], [35, 51.4, 0, 4.6, 1.8]], f.pick(4, 5, 7), INDIGO, { soft: 60 });
  if (!f.far || bell > 3) f.ball(34.6, 46.6 - bell * 0.4, 0, bell, bell * 1.3, bell, BRASS);
}

/** A corda que vai da sela à cabeça de quem vem atrás (`gap` de distância, em milésimos). */
function lead(f: Figure, x: number, y: number, gap: number) {
  if (f.far) return;
  const X = 48 - gap, Y = 72;
  f.rod([x, y, 0], [(x + X) / 2, Math.min(y, Y) - 7, 0], 0.55, ROPE);
  f.rod([(x + X) / 2, Math.min(y, Y) - 7, 0], [X, Y, 0], 0.55, ROPE);
}

/** A distância entre um e outro na fila, na escala do kit (`DROVE.gap` do `life.ts` sobre a escala dos veículos). */
const ROW = 98;

function caravanFigure(part: DrovePart, folk: Folk, d: Detail) {
  const f = new Figure(d), n = f.pick(4, 5, 7);
  if (part === 'lead') {
    // O guia no jumento: baixo e à frente dos camelos altos, é o começo da fila que se lê de longe.
    drawBeast(f, 'donkey');
    kilim(f, -13, 8, 46, 11, 21, KILIM, [OCHRE, IVORY]);
    person(f, { ...folk, hat: 'scarf', hatColor: IVORY }, { sit: true, hands: [[11, 24, 5], [8, 22, -7]] }, -3, 48, 0, 1.02, INDIGO);
    lead(f, -12, 47, ROW);
    return f;
  }
  drawBeast(f, 'camel');
  camelHead(f, part === 'rear' ? 4 : 2.3);
  if (part === 'rear') {
    // Sentado adiante da corcova: assim passa por baixo do portal da estrada.
    kilim(f, -20, 12, 70, 12.4, 30, TEAL, [IVORY, KILIM]);
    person(f, { ...folk, hat: 'scarf', hatColor: KILIM }, { sit: true, hands: [[11, 23, 5], [11, 23, -5]] }, 7, 63, 0, 0.94, OCHRE);
    return f;
  }
  if (part === 'packA') {
    // Tapetes enrolados, um de cada lado e um por cima, com a ponta à mostra.
    kilim(f, -20, 10, 71, 12.2, 27, INDIGO, [OCHRE, KILIM]);
    for (const [y, z, c, e] of [[48, 16.6, KILIM, IVORY], [48, -16.6, KILIM, IVORY], [59, 14, OCHRE, KILIM], [59, -14, OCHRE, KILIM]] as [number, number, string, string][]) {
      f.limb([[-26, y, z, 5.2, 5.2], [16, y, z, 5.2, 5.2]], n, (x) => (x < -22 || x > 12 ? e : c), { soft: 60, grad: [0.82, 1.08, y - 5, y + 5] });
    }
    f.limb([[-22, 78, 0, 5.6, 5], [12, 78, 0, 5.6, 5]], n, (x) => (x < -18 || x > 8 ? IVORY : KILIM), { soft: 60, grad: [0.84, 1.08, 73, 83] });
  } else {
    // Fardos de seda e especiarias em pano claro, amarrados, com o tesouro no alto.
    kilim(f, -20, 10, 71, 12.2, 27, KILIM, [IVORY, OCHRE]);
    for (const s of [1, -1]) {
      f.limb([[-20, 51, s * 16.4, 4, 7], [-14, 51, s * 17, 6, 10.4], [5, 51, s * 17, 6, 10.4], [11, 51, s * 16.4, 4, 7]], n, IVORY, { soft: 60, grad: [0.78, 1.06, 41, 61] });
      if (!f.far) for (const x of [-11, 2]) f.limb([[x - 0.9, 51, s * 17, 6.5, 10.9], [x + 0.9, 51, s * 17, 6.5, 10.9]], n, ROPE, { soft: 60 });
    }
    f.limb([[-16, 77, 0, 5, 4], [-10, 78, 0, 8, 6], [2, 78, 0, 8, 6], [8, 77, 0, 5, 4]], n, TEAL, { soft: 60, grad: [0.82, 1.08, 72, 84] });
  }
  lead(f, -18, 62, ROW);
  return f;
}
