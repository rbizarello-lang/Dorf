import type { FetePart } from '../fete';
import { drawBeast } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';

// Perus a caminho do mercado (`Theme.fete`, `fete.ts`): antes do trem, os sítios de Vermont juntavam os perus no outono e os tocavam a pé até
// Boston, umas três semanas de estrada. Na frente, o tropeiro de vara comprida e o peru velho de sino no peito, que os outros seguem; depois o
// bando; o cavalo com os sacos de milho; e o menino que joga milho e recolhe os perdidos. Em milésimos, de frente para +x. A pena leva a cor da
// instância.

const WOOD = '#8a6644', BRASS = '#c9993f', LEATHER = '#5b3a24', SACK = '#d9c7a0', CORN = '#efb52f', RED = '#b8342a', BLUE = '#3d5573', LINEN = '#efe6d4', FELT = '#33302e', STRAW = '#e2c274';

/** O leque da cauda aberto: pena escura, a faixa preta e a ponta clara. */
function fan(f: Figure) {
  const n = f.pick(4, 7, 11), P = (a: number, r: number, x: number): V3 => [x - r * 0.24, 25 + Math.sin(a) * r, Math.cos(a) * r];
  for (let i = 0; i < n; i++) {
    const a = -0.12 + (i / n) * (Math.PI + 0.24), b = -0.12 + ((i + 1) / n) * (Math.PI + 0.24);
    f.leaf([P(a, 3, -13), P(b, 3, -13), P(b, 19, -13), P(a, 19, -13)], '#c9a988', { tint: 1 });
    if (!f.far) f.leaf([P(a, 19, -13), P(b, 19, -13), P(b, 21.6, -13), P(a, 21.6, -13)], '#231a16');
    f.leaf([P(a, f.far ? 19 : 21.6, -13), P(b, f.far ? 19 : 21.6, -13), P(b, 27, -13), P(a, 27, -13)], '#f6e9cd');
  }
}

function boss(f: Figure) {
  drawBeast(f, 'turkey');
  fan(f);
  // O sino no peito, de coleira vermelha.
  f.limb([[11, 31, 0, 6, 5.4], [14, 33, 0, 5, 4.4]], f.pick(4, 6, 8), RED, { soft: 60 });
  f.column([[16.6, 4, 4.2, 17], [19, 3.6, 3.8, 17], [23, 2.8, 3, 17], [25, 1, 1, 17]], f.pick(4, 6, 8), BRASS, { soft: 55, grad: [0.76, 1.15, 17, 25] }, 0, [false, true]);
}

/** O cavalo do milho: dois sacos de cada lado, um aberto com as espigas à vista, e em cima a manta enrolada e o lampião. */
function packhorse(f: Figure) {
  f.place(0, 0, 0, 1, () => drawBeast(f, 'horse'), '#7a4a2c');
  const n = f.pick(5, 7, 9);
  for (const s of [1, -1]) {
    f.leaf([[-17, 53, 0], [9, 53, 0], [9, 46, s * 11], [9, 34, s * 13], [-17, 34, s * 13], [-17, 46, s * 11]], BLUE);
    for (const x of f.far ? [-4] : [-11, 3]) f.column([[25, 5, 4, x], [28, 7, 6, x], [38, 7.2, 6.4, x], [44, 4.6, 4, x], [47, 5.4, 4.6, x]].map(([y, rx, rz, cx]) => [y, f.far ? rx * 1.9 : rx, rz, cx] as [number, number, number, number]), n, SACK, { soft: 60, grad: [0.78, 1.06, 25, 46] }, s * 17.4, [true, true]);
    // Espigas na boca dos sacos.
    for (let i = 0; i < f.pick(1, 3, 5); i++) f.ball((f.far ? -4 : -11 + (i % 2) * 14) + (i - 1) * 1.6, 48.4, s * (16.4 + (i % 3)), f.far ? 9 : 2.2, f.far ? 3 : 4.2, f.far ? 4 : 2.2, CORN, { soft: 60 });
  }
  f.limb([[-15, 57, 0, 1, 1], [-14, 57, 0, 4.4, 4.4], [6, 57, 0, 4.4, 4.4], [7, 57, 0, 1, 1]], n, RED, { soft: 40 });
  if (f.far) return;
  for (const x of [-10, 2]) f.limb([[x - 0.8, 57, 0, 4.8, 4.8], [x + 0.8, 57, 0, 4.8, 4.8]], n, LEATHER, { soft: 40 });
  f.column([[36, 2.6, 2.6, -22], [41, 2.8, 2.8, -22], [43, 1, 1, -22]], 5, BRASS, { soft: 40 }, 11);
}

/** Chapéu de copa baixa e aba larga. */
function hat(f: Figure, x: number, y: number, s: number, c: string, top: number) {
  f.column([[y + 1.2 * s, 9.8 * s, 9.4 * s, x], [y + 2.6 * s, 6.6 * s, 6.4 * s, x], [y + top * s, 5.6 * s, 5.4 * s, x], [y + (top + 0.8) * s, 1.4 * s, 1.4 * s, x]], f.pick(5, 7, 10), c, { soft: 34, grad: [0.86, 1.2, y, y + top * s] }, 0, [true, true]);
}

/** O tropeiro: camisolão azul de trabalho cintado, chapéu preto de copa alta, lenço vermelho e a vara comprida com a tira de pano. */
function drover(f: Figure, folk: Folk) {
  person(f, { ...folk, hat: 'none' }, { hands: [[12, 29, 6.4], [3, 21, -7.6]], walk: true, legs: '#5a4a3a' }, 0, 0, 0, 1.06, LINEN);
  const n = f.pick(5, 7, 9);
  f.worn(0, 18, 34, false, () => f.column([[14, 8, 9.4, 0], [22, 5.8, 7.2, 0.4], [32, 6.4, 8.2, 0.2], [37, 4, 5.4, 0]], n, BLUE, { soft: 58, grad: [0.8, 1.08, 14, 36] }, 0, [false, true]));
  if (!f.far) {
    f.column([[21, 6.3, 7.7, 0.4], [23.4, 6.1, 7.5, 0.4]], n, LEATHER, { soft: 60 }, 0, [false, false]);
    f.column([[36, 4.8, 5.8, 0.4], [39, 3.8, 4.4, 0.6]], n, RED, { soft: 60 }, 0, [false, false]);
  }
  hat(f, 1, 44.6, 1.05, FELT, 9.6);
  f.rod([10, 8, 7.4], [18, 78, 4], 1, WOOD, 0.6, f.pick(3, 3, 5));
  f.leaf([[18, 77, 4], [10, 75, 5], [6, 70, 5.4], [11, 71, 5], [17.4, 72, 4.2]], RED);
}

/** O menino: chapéu de palha, suspensórios, o embornal do milho e um punhado na mão estendida. */
function boy(f: Figure, folk: Folk) {
  person(f, { ...folk, hat: 'none' }, { hands: [[15, 27, 6], [6, 21, -8]], walk: true, legs: '#6d5a44' }, 0, 0, 0, 0.84, LINEN);
  if (!f.far) for (const s of [1, -1]) f.rod([5, 17.6, s * 3.2], [3.2, 31, s * 3.4], 0.7, LEATHER);
  hat(f, 0.8, 35.4, 0.88, STRAW, 6.4);
  f.ball(3, 15.6, -9.4, 5, 5.4, 3, SACK, { soft: 70 });
  if (!f.far) f.rod([2, 19, -8.6], [-1, 31, 4.4], 0.7, SACK);
  f.ball(16, 23, 5.4, 2, 1.8, 2, CORN, { soft: 60 });
}

export function perusFigure(part: FetePart, folk: Folk, d: Detail) {
  const f = new Figure(d);
  if (part === 'guia') boss(f);
  else if (part === 'carga') packhorse(f);
  else if (part === 'pastor') drover(f, folk);
  else if (part === 'fecho') boy(f, folk);
  else f.place(0, 0, 0, 0.84, () => drawBeast(f, 'turkey'));
  return f;
}
