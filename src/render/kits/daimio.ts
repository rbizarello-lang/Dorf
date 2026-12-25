import { drawBeast } from './bichos';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';
import type { DrovePart } from './tropa';

// Cortejo do daimiô (`Theme.drove`, `kind: 'daimio'`), a viagem obrigatória dos senhores a Edo, como nas estampas da Tokaido de Hiroshige: na
// frente os lanceiros, com o penacho de plumas na ponta da lança; depois os carregadores das caixas de laca, e o palanquim (norimono) entre
// quatro homens; por fim o senhor a cavalo, com o guarda-sol vermelho atrás. Em milésimos, na escala dos veículos, de frente para +x. O quimono
// de quem vai a pé leva a cor da instância. Nada passa de 82 de altura: é o vão do torii da estrada (`tests/town-drove.ts`).

const LACQUER = '#2c2a2f', GOLD = '#d9a93f', VERMILION = '#c8402e', BAMBOO = '#d8bf86', WOOD = '#6a4630', INK = '#241f1e', PAPER = '#f3ead6';

/** Homem a pé, de perna nua, com o quimono preso na cintura; `bald` = sem chapéu, com o coque. */
function marcher(f: Figure, folk: Folk, x: number, z: number, hands: [V3, V3], bald = false, shirt?: string) {
  person(f, { ...folk, hat: bald ? 'shaved' : 'straw', hatColor: LACQUER }, { hands, legs: folk.skin, walk: true }, x, 0, z, 1, shirt);
  if (f.far) return;
  if (bald) f.limb([[x - 5.6, 45, z, 1.6, 1.8], [x - 3, 48.6, z, 1.5, 1.4], [x + 1.6, 48.8, z, 1, 1]], 3, INK);
  // Os dois sabres na cintura.
  else for (const y of [20.4, 22.4]) f.rod([x + 5, y + 2, z + 5.6], [x - 13, y - 4, z + 8.4], 0.8, INK);
}

/** Lança de cortejo: a haste laqueada e, na ponta, o penacho de plumas sobre o anel dourado. */
function plumedLance(f: Figure, x: number, z: number, plume: string) {
  f.rod([x, 8, z], [x, 66, z], 1, VERMILION, 1, f.pick(3, 3, 5));
  f.limb([[x, 62, z, 2, 2], [x, 67, z, 5.4, 5.4], [x, 75, z, 6, 6], [x, 81, z, 2.4, 2.4]], f.pick(4, 6, 8), plume, { soft: 60, grad: [0.78, 1.1, 62, 81] });
  if (!f.far) f.ball(x, 62, z, 2.2, 1.4, 2.2, GOLD);
}

/** Caixa de laca (hasamibako) na vara, no ombro, com o brasão dourado: uma preta, outra encarnada. */
function strongbox(f: Figure, x: number, z: number, body = LACQUER) {
  f.rod([x + 13, 35, z], [x - 21, 40, z], 1, WOOD);
  f.box(19, 13, 12, x - 15, 38, z, body, { grad: [0.9, body === LACQUER ? 1.3 : 1.1, 38, 51] });
  f.box(20, 2.2, 13, x - 15, 48, z, GOLD);
  if (!f.far) for (const s of [1, -1]) f.ball(x - 15, 44.4, z + s * 6.1, 2.8, 2.8, 0.6, GOLD);
}

function palanquin(f: Figure) {
  f.rod([-47, 40.6, 0], [47, 40.6, 0], 1.7, LACQUER, 1.7, f.pick(3, 4, 6));
  if (!f.far) for (const e of [1, -1]) f.ball(e * 47, 40.6, 0, 2.2, 2.2, 2.2, GOLD);
  // Caixa de laca, com a cortina de bambu na janela e o filete dourado, pendurada logo acima do chão.
  f.box(34, 26, 23, 0, 8, 0, LACQUER, { grad: [0.9, 1.35, 8, 34] });
  for (const s of [1, -1]) {
    f.leaf([[-12, 18, s * 11.9], [12, 18, s * 11.9], [12, 31.4, s * 11.9], [-12, 31.4, s * 11.9]], BAMBOO);
    f.leaf([[-17.2, 10, s * 11.9], [17.2, 10, s * 11.9], [17.2, 13, s * 11.9], [-17.2, 13, s * 11.9]], GOLD);
    if (f.far) continue;
    for (const x of [-12, 0, 12]) f.box(1.2, 14, 0.8, x, 17.6, s * 12.1, GOLD);
    for (const x of [-14.6, 14.6]) f.limb([[x, 32, s * 12.6, 0.8, 0.8], [x, 25, s * 12.8, 1.5, 1.5], [x, 20, s * 12.8, 1.9, 1.9]], 3, VERMILION);
  }
  // Teto curvo, de beiral dourado, pendurado na vara.
  for (const s of [1, -1]) {
    f.leaf([[-20.5, 38.6, 0], [20.5, 38.6, 0], [20, 36.8, s * 8], [-20, 36.8, s * 8]], '#4a3038');
    f.leaf([[-20, 36.8, s * 8], [20, 36.8, s * 8], [20.6, 32.6, s * 14.4], [-20.6, 32.6, s * 14.4]], '#4a3038');
    f.leaf([[-20.6, 32.8, s * 14.6], [20.6, 32.8, s * 14.6], [20.6, 30.8, s * 14.6], [-20.6, 30.8, s * 14.6]], GOLD);
  }
}

/** Guarda-sol de cabo comprido, com a franja e a ponteira. */
function parasol(f: Figure, x: number, z: number, y: number) {
  const n = f.pick(6, 10, 16);
  f.rod([x - 4, 14, z], [x, y + 7, z], 1, WOOD);
  f.column([[y - 2.6, 20.6, 20.6, x], [y, 20.4, 20.4, x], [y + 4.6, 11.4, 11.4, x], [y + 7.6, 1.6, 1.6, x]], n, (_a, h) => (h < y - 0.6 ? PAPER : VERMILION), { soft: 35, grad: [0.86, 1.08, y - 2, y + 7] }, z, [true, true]);
  if (!f.far) f.ball(x, y + 8.6, z, 1.6, 2, 1.6, GOLD);
}

export function daimyoFigure(part: DrovePart, folk: Folk, d: Detail) {
  const f = new Figure(d);
  if (part === 'lead') {
    for (const [x, z, plume] of [[7, 11, INK], [-7, -11, PAPER]] as const) {
      marcher(f, folk, x, z, [[9, 27, 3], [8.6, 19, -1]]);
      plumedLance(f, x + 9.6, z + 1, plume);
    }
  } else if (part === 'packB') {
    for (const [x, z] of [[9, 11], [-11, -11]] as const) {
      marcher(f, folk, x, z, [[10, 33, 4.4], [2, 17, -9]], true);
      strongbox(f, x, z + 6, x > 0 ? VERMILION : LACQUER);
    }
  } else if (part === 'packA') {
    palanquin(f);
    for (const x of [35, -35]) for (const s of [1, -1]) {
      const beam: V3 = [6, 39, -s * 6], rest: V3 = [1.5, 16.5, s * 9.6];
      marcher(f, folk, x, s * 8, s > 0 ? [rest, beam] : [beam, rest], true);
    }
    // O guarda-sol de quem vai dentro: visto de cima, na estrada, é ele que mostra o palanquim.
    parasol(f, 0, 0, 69.5);
  } else {
    // O senhor, de colete de ombros largos (kataginu), sobre a manta vermelha.
    drawBeast(f, 'horse');
    for (const s of [1, -1]) {
      f.leaf([[-17, 51.4, 0], [9, 51.4, 0], [9, 44, s * 10.8], [8, 28, s * 12], [-17, 28, s * 12], [-17, 44, s * 10.8]], VERMILION);
      if (!f.far) f.leaf([[-17.4, 31, s * 12.4], [8.4, 31, s * 12.4], [8.4, 28, s * 12.4], [-17.4, 28, s * 12.4]], GOLD);
    }
    person(f, { ...folk, hat: 'straw', hatColor: GOLD }, { sit: true, hands: [[11, 24, 5], [11, 24, -5]] }, -3, 48, 0, 0.9, '#3b3f78');
    for (const s of [1, -1]) f.leaf([[-1, 66.4, s * 2], [2, 65.4, s * 13.2], [-6, 65.4, s * 13.2], [-7.6, 54, s * 4], [-7, 65.8, s * 2]], PAPER);
    marcher(f, folk, -44, 0, [[9, 31, 3], [8, 22, -2]], true, '#5a6f8c');
    parasol(f, -33, 0, 69.5);
  }
  return f;
}
