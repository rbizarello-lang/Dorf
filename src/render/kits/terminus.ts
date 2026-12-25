import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { lathe, loft, secY, sweep, tube, type V3 } from './escultura';
import { arch, box, covered, crest, cut, foot, gateway, houseX, houseZ, leaf, merlons, pane, post, rect, roofX, roofZ, XY, XZ, ZY, type P2, type Side } from './recorte';
import type { TerminusStyle } from '../../themes/types';

// Construção do fim de linha de cada tema (`Theme.terminus`): a estalagem do dique, o caravançarai, a casa de chá do
// Tokaido, a venda de beira de estrada, a estrebaria de trenó, a estação de chalé, o relais, o armazém e o han seljúcida.
// Convenções (as mesmas da `station` de antes, que o `tileBuilder` ainda põe nos temas sem o campo): o comprimento fica
// em x, que o `tileBuilder` gira para correr ao longo da linha; a frente (o lado da linha) é -z; o pé em y = 0. A área
// útil é x em ±0,125 e z de -0,085 a +0,085, com a rampa do terreiro até ±0,13 e de -0,103 a +0,092 (vezes `TERMINUS_SCALE`): o leito da estrada fica a `TERMINUS_SIDE` do centro do kit.
// As primitivas vêm do lib.ts por injeção (`Prims`).

type Col = THREE.ColorRepresentation;

/** Cores que o lib.ts tira do tema: parede e telhado da casa principal e da segunda, o aro das janelas, a madeira, a pedra e a janela. */
export interface TerminusColors {
  wall: string;
  roof: string;
  wall2: string;
  roof2: string;
  trim: string;
  wood: string;
  rock: string;
  window: string;
  door: string;
}

/** Quanto o kit recua do eixo da linha, para a borda do leito (0,1) ficar livre. */
export const TERMINUS_SIDE = 0.235;
/** Raio que a construção reserva na peça (nada de árvore ou casa dentro). */
export const TERMINUS_RESERVE = 0.2;
/** Escala da instância: a casa tem ~0,3 de largura e o kit (0,25) tem de ler como construção do porte dela. */
export const TERMINUS_SCALE = 1.25;
/** A escala dela como peça especial Estação, nos temas sem trem: a frente fica onde ficava a plataforma. */
export const SPECIAL_TERMINUS = 1.65;

/** Terreiro de cantos cortados e beira torta, em rampa: o pé da construção não é uma laje retangular. */
function yard(color: Col, h = 0.005): KPart {
  const o: P2[] = [[-0.098, -0.09], [0.02, -0.096], [0.092, -0.088], [0.121, -0.055], [0.117, 0.05], [0.088, 0.082], [-0.03, 0.086], [-0.1, 0.078], [-0.121, 0.042], [-0.117, -0.06]];
  return { geo: loft([o.map(([a, b]): V3 => [a * 1.07, 0, b * 1.07]), o.map(([a, b]): V3 => [a, h, b])], [false, true]), color };
}

/** Lanterna: vidro com a chama e o chapéu em ponta. */
const lantern = (c: TerminusColors, x: number, y: number, z: number, s = 1, color: Col = '#2e2a26'): KPart[] => [
  { geo: post(0.0045 * s, 0.013 * s, x, y, z, 4, 0.0062 * s), color: c.window, glow: 1 },
  { geo: new THREE.ConeGeometry(0.0085 * s, 0.007 * s, 4, 1).translate(x, y + 0.0165 * s, z), color },
];
/** Barril bojudo. */
const barrel = (color: Col, x: number, z: number, y = 0.004, s = 1): KPart => ({ geo: lathe([[0.0078 * s, y], [0.0102 * s, y + 0.01 * s], [0.0078 * s, y + 0.02 * s]], 6, x, z), color, grad: [0.8, 1.12, y, y + 0.02 * s] });
/** Pote ou jarro torneado, de boca aberta. */
const jar = (color: Col, x: number, z: number, y = 0.004, s = 1): KPart => ({ geo: loft([[0.005, 0], [0.0098, 0.01], [0.0045, 0.019], [0.0062, 0.023]].map(([r, h]) => secY(y + h * s, r * s, r * s, 5, 2, x, z)), [false, true]), color, grad: [0.82, 1.08, y, y + 0.02 * s] });
/** Cocho comprido com a água. */
const trough = (stone: Col, w: number, d: number, x: number, z: number, y = 0.004): KPart[] => [
  { geo: loft([rect(x, z - d * 0.42, w * 0.94, d * 0.84), rect(x, z - d / 2, w, d)].map((r, i) => r.map(([a, b]): V3 => [a, y + i * 0.014, b])), [false, true]), color: stone, grad: [0.84, 1.05, y, y + 0.014] },
  { geo: cut(XZ, rect(x, z - d * 0.32, w * 0.86, d * 0.64), y + 0.0152, y, { skip: () => true }), color: '#6fa3b4' },
];

/** Holanda: a estalagem do dique, de tijolo, com a empena escalonada sobre a entrada, o gancho de içar e os postes de amarrar o cavalo. */
function dikeInn(P: Prims, c: TerminusColors): KPart[] {
  const brick = c.wall2, tile = c.roof, white = '#efe6d3', green = '#3d5a45', B = 0.004;
  // Empena de quatro degraus de cada lado.
  const steps: P2[] = [];
  for (let i = 0; i < 4; i++) steps.push([-0.006 + 0.035 - i * 0.0085, 0.072 + i * 0.013], [-0.006 + 0.035 - i * 0.0085 - 0.0085, 0.072 + i * 0.013]);
  const right = steps.map(([x, y]): P2 => [x + 0.006, y]), left = [...right].reverse().map(([x, y]): P2 => [-x, y]);
  const front = [...right.slice(0, -1), ...left.slice(1)].map(([x, y]): P2 => [x - 0.042, y]);
  return [
    yard(c.rock),
    { geo: houseX(0.17, 0.072, 0.052, 0.046, 0.022, B, 0.026), color: brick, grad: [0.84, 1.06, B, 0.07] },
    { geo: roofX(0.184, 0.094, 0.054, 0.05, 0.022, 0.026), color: tile, grad: [0.86, 1.1, 0.05, 0.112] },
    { geo: crest(0.184, 0.022, 0.1105, 0.026), color: '#a8452c' },
    // O corpo da entrada, com o telhado que entra no da casa.
    { geo: cut(XY, [[-0.077, B], [-0.007, B], ...front], -0.036, -0.024, { back: true, skip: foot(B) }), color: brick, grad: [0.84, 1.08, B, 0.12] },
    { geo: houseZ(0.062, 0.05, 0.06, 0.036, -0.042, B, 0.0), color: brick, grad: [0.84, 1.06, B, 0.07] },
    { geo: roofZ(0.048, 0.07, 0.042, 0.058, -0.042, 0.0, 0.005), color: tile, grad: [0.86, 1.08, 0.058, 0.104] },
    // Faixas de pedra clara (speklagen) e a pedra do topo.
    ...[0.044, 0.07, 0.083, 0.096].map((y, i) => ({ geo: leaf('f', rect(-0.042, y, [0.07, 0.07, 0.053, 0.036][i], 0.0028), -0.036), color: white })),
    { geo: box(0.021, 0.004, 0.015, -0.042, 0.111, -0.03), color: white },
    // Porta de duas folhas com a bandeira em arco, e a soleira.
    { geo: leaf('f', gateway(-0.052, -0.032, B, [], -0.042, 0.01, 0.026, 6).slice(1, -1), -0.036), color: white },
    { geo: leaf('f', rect(-0.042, B, 0.015, 0.022), -0.036, 0.0025), color: green },
    { geo: leaf('f', arch(-0.042, 0.0075, 0.027, 4), -0.036, 0.0025), color: c.window, glow: 1 },
    { geo: box(0.026, 0.004, 0.01, -0.042, B - 0.001, -0.042), color: white },
    ...pane(c, 'f', -0.042, 0.052, 0.012, 0.013, -0.036, white, green),
    ...[0.022, 0.056, 0.09].flatMap((x) => pane(c, 'f', x, 0.021, 0.012, 0.02, -0.01, white, green)),
    ...[-0.03, 0.02, 0.07].flatMap((x) => pane(c, 'b', x, 0.021, 0.012, 0.02, 0.062, white)),
    ...pane(c, 'r', 0.026, 0.024, 0.014, 0.02, 0.107, white),
    // Chaminé e o gancho de içar mercadoria.
    { geo: box(0.015, 0.034, 0.013, 0.085, 0.092, 0.026), color: '#8a3f2c' },
    { geo: box(0.019, 0.004, 0.017, 0.085, 0.124, 0.026), color: white },
    { geo: P.strut([-0.042, 0.104, -0.034], [-0.042, 0.104, -0.058], 0.004), color: c.wood },
    { geo: P.strut([-0.042, 0.104, -0.054], [-0.042, 0.088, -0.054], 0.0016), color: '#d8c9a0' },
    // Tabuleta dourada no braço de ferro.
    { geo: P.strut([-0.08, 0.05, -0.036], [-0.08, 0.05, -0.062], 0.0022), color: '#2e2a26' },
    { geo: box(0.0025, 0.014, 0.018, -0.08, 0.034, -0.052), color: '#d0a540' },
    ...lantern(c, -0.066, 0.034, -0.044),
    // Fim da linha: onde se prende o cavalo.
    ...[0.03, 0.068, 0.106].map((x) => ({ geo: post(0.0052, 0.034, x, 0, -0.078), color: c.wood })),
    ...[0.03, 0.068, 0.106].map((x) => ({ geo: new THREE.ConeGeometry(0.0062, 0.005, 5, 1, true).translate(x, 0.036, -0.078), color: white })),
    ...[0.03, 0.068].map((x) => ({ geo: tube([[x, 0.028, -0.078], [x + 0.019, 0.02, -0.078], [x + 0.038, 0.028, -0.078]], 0.0016, 0.0016, 3, [false, false]), color: '#c9b27a' })),
    barrel(c.wood, -0.095, -0.03), barrel(c.wood, -0.1, -0.008),
  ];
}

/** Egito: o caravançarai de adobe, com o portal alto em ogiva, as torres de canto com cúpula, o pátio e o toldo da sombra. */
function khan(c: TerminusColors): KPart[] {
  const adobe = c.wall, dome = c.roof, blue = c.trim, B = 0.004, Z = -0.07;
  const cupola = (r: number, y: number, n: number, x: number, z: number) => lathe([[r, y], [r * 1.1, y + r * 0.45], [r * 0.82, y + r * 1.05], [r * 0.2, y + r * 1.5], [0, y + r * 1.85]], n, x, z);
  return [
    yard(c.rock),
    // Muros da frente, com ameias, e o portal que passa deles.
    ...[-1, 1].map((s) => ({ geo: cut(XY, [[s * 0.03, B], [s * 0.09, B], ...merlons(0.09, 0.03, 0.044, 0.007, 3).map(([x, y]): P2 => [s * x, y])], Z, Z + 0.01, { back: true, skip: foot(B) }), color: adobe, grad: [0.84, 1.05, B, 0.05] as [number, number, number, number] })),
    { geo: cut(XY, gateway(-0.034, 0.034, B, [[0.034, 0.084], [-0.034, 0.084]], 0, 0.019, 0.032, 6, 0.6), Z - 0.01, Z + 0.012, { back: true, skip: foot(B) }), color: adobe, grad: [0.86, 1.05, B, 0.084] },
    { geo: leaf('f', gateway(-0.0235, 0.0235, B, [], 0, 0.0235, 0.032, 6, 0.6).slice(1, -1), Z - 0.01, 0.0008), color: blue },
    { geo: leaf('f', gateway(-0.019, 0.019, B, [], 0, 0.019, 0.032, 6, 0.6).slice(1, -1), Z - 0.01, 0.0016), color: '#2e211c' },
    { geo: leaf('f', rect(0, 0.071, 0.06, 0.0045), Z - 0.01), color: blue },
    { geo: box(0.074, 0.005, 0.028, 0, 0.084, Z + 0.001), color: blue },
    ...lantern(c, 0, 0.05, Z - 0.016, 0.9, '#c99a3c'),
    // Torres de canto, mais largas no pé, com cúpula e a fresta acesa.
    ...[-0.1, 0.1].flatMap((x): KPart[] => [
      { geo: post(0.0205, 0.062, x, B, Z + 0.006, 6, 0.0165), color: adobe, grad: [0.84, 1.05, B, 0.066] },
      { geo: cupola(0.0165, 0.066, 6, x, Z + 0.006), color: dome, grad: [0.9, 1.08, 0.066, 0.098] },
      { geo: leaf('f', rect(x, 0.038, 0.0045, 0.013), Z - 0.0135), color: c.window, glow: 1 },
    ]),
    // Alas do pátio e o corpo dos quartos, com a galeria de arcos.
    ...[-0.105, 0.105].map((x) => ({ geo: box(0.014, 0.036, 0.11, x, B, 0.0), color: adobe })),
    { geo: box(0.222, 0.044, 0.038, 0, B, 0.056), color: adobe, grad: [0.86, 1.05, B, 0.048] },
    { geo: leaf('f', rect(0, 0.042, 0.196, 0.004), 0.037), color: blue },
    ...[-0.075, -0.045, 0.045, 0.075].map((x) => ({ geo: leaf('f', gateway(x - 0.009, x + 0.009, B, [], x, 0.009, 0.02, 2, 0.6).slice(1, -1), 0.037), color: '#3a2a22' })),
    ...[-0.06, 0.06].map((x) => ({ geo: leaf('b', rect(x, 0.024, 0.009, 0.013), 0.075), color: c.window, glow: 1 })),
    { geo: cupola(0.029, 0.048, 7, 0, 0.056), color: dome, grad: [0.88, 1.08, 0.048, 0.1] },
    { geo: post(0.0016, 0.014, 0, 0.0995, 0.056, 3, 0.0006), color: '#c99a3c' },
    ...[-0.075, 0.075].map((x) => ({ geo: lathe([[0.016, 0.046], [0.013, 0.056], [0, 0.063]], 6, x, 0.056), color: adobe })),
    // Toldo listrado no pátio, o cocho e os potes d'água na porta.
    ...[0, 1, 2, 3].map((i) => ({ geo: cut(ZY, [[-0.02, 0.031], [0.036, 0.04], [0.036, 0.0412], [-0.02, 0.0322]], -0.09 + i * 0.012, -0.078 + i * 0.012, { front: false, skip: (p, q) => Math.abs(p[0] - q[0]) < 0.01 }), color: i % 2 ? '#e9dcc0' : '#b5533a' })),
    ...trough(c.rock, 0.046, 0.016, 0.068, -0.094),
    jar('#b5643c', -0.052, -0.092),
  ];
}

/** Japão: a casa de chá do Tokaido, de beiral que levanta nos cantos, varanda de tábuas, noren, lanterna de papel e guarda-sol. */
function chaya(P: Prims, c: TerminusColors): KPart[] {
  const tileC = c.roof, paper = '#f1ead8', indigo = '#2f4775', wood = c.wood, dark = '#3a4150', red = '#c4452f';
  const eave = (hx: number, hz: number, y: number, up: number, z = 0.008): V3[] => [[-hx, y + up, z - hz], [-hx * 0.45, y, z - hz], [hx * 0.45, y, z - hz], [hx, y + up, z - hz], [hx, y, z], [hx, y + up, z + hz], [0, y, z + hz], [-hx, y + up, z + hz], [-hx, y, z]];
  return [
    yard('#9aa08c'),
    // Pedras de apoio e o estrado.
    { geo: box(0.168, 0.012, 0.104, 0, 0.005, 0.01), color: wood, grad: [0.7, 1.05, 0.005, 0.017] },
    { geo: box(0.172, 0.003, 0.108, 0, 0.017, 0.01), color: '#b08a5c' },
    ...[-0.078, 0, 0.078].map((x) => ({ geo: box(0.006, 0.056, 0.006, x, 0.02, -0.038), color: wood })),
    { geo: box(0.17, 0.006, 0.006, 0, 0.07, -0.038), color: wood },
    // Sala de shoji recuada: a varanda fica na sombra do beiral.
    { geo: cut(XZ, rect(0, -0.008, 0.15, 0.064), 0.076, 0.02, { front: false }), color: paper },
    { geo: leaf('f', rect(0, 0.02, 0.146, 0.006), -0.008), color: wood },
    ...[-0.06, -0.036, -0.012, 0.012, 0.036, 0.06].map((x) => ({ geo: leaf('f', rect(x, 0.02, 0.0024, 0.05), -0.008, 0.003), color: wood })),
    ...[-0.024, 0.024].map((x) => ({ geo: leaf('f', rect(x, 0.028, 0.02, 0.026), -0.008), color: c.window, glow: 0.9 })),
    { geo: leaf('f', rect(0, 0.056, 0.146, 0.003), -0.008, 0.003), color: wood },
    ...[-1, 1].flatMap((s) => pane(c, s < 0 ? 'l' : 'r', 0.024, 0.03, 0.022, 0.024, s * 0.075, wood)),
    ...[-0.035, 0.035].flatMap((x) => pane(c, 'b', x, 0.03, 0.022, 0.024, 0.056, wood)),
    // Telhado de quatro águas que levanta nos cantos, com o espigão e as pontas de telha.
    { geo: loft([eave(0.108, 0.078, 0.072, 0.009), eave(0.109, 0.079, 0.077, 0.009), eave(0.07, 0.042, 0.093, 0.002), eave(0.045, 0.007, 0.119, 0)], [true, true]), color: tileC, grad: [0.82, 1.14, 0.072, 0.119] },
    { geo: sweep([[-0.056, 0.127, 0.008], [-0.044, 0.121, 0.008], [0.044, 0.121, 0.008], [0.056, 0.127, 0.008]], () => [0.0048, 0.0042], 4), color: dark },
    // Noren de índigo, com o corte no meio e o sinal da casa.
    ...[-0.062, -0.039, -0.016, 0.016, 0.039, 0.062].map((x) => ({ geo: cut(XY, rect(x, 0.05, 0.0215, 0.021), -0.042, -0.041, { back: true, skip: () => true }), color: indigo })),
    ...[-0.039, 0.039].map((x) => ({ geo: leaf('f', arch(x, 0.005, 0.058, 4), -0.042, 0.0008), color: paper })),
    // Lanterna de papel vermelha na ponta do beiral.
    { geo: P.strut([0.095, 0.082, -0.052], [0.095, 0.07, -0.052], 0.0014), color: dark },
    { geo: loft([secY(0.045, 0.005, 0.005, 7, 2, 0.095, -0.052), secY(0.052, 0.0105, 0.0105, 7, 2, 0.095, -0.052), secY(0.063, 0.0105, 0.0105, 7, 2, 0.095, -0.052), secY(0.07, 0.005, 0.005, 7, 2, 0.095, -0.052)]), color: '#e0523c', glow: 0.8 },
    // Banco de feltro vermelho sob o guarda-sol (nodate-gasa).
    { geo: box(0.058, 0.004, 0.022, -0.062, 0.017, -0.074), color: red },
    ...[-0.084, -0.04].map((x) => ({ geo: box(0.004, 0.014, 0.018, x, 0.004, -0.074), color: wood })),
    { geo: post(0.0018, 0.066, -0.096, 0, -0.062, 3), color: wood },
    { geo: new THREE.ConeGeometry(0.034, 0.013, 10, 1, true).translate(-0.096, 0.066, -0.062), color: red },
    { geo: new THREE.ConeGeometry(0.0125, 0.0055, 8, 1, true).translate(-0.096, 0.0712, -0.062), color: paper },
    // Degrau de pedra e o jarro.
    { geo: loft([secY(0.004, 0.019, 0.01, 6, 3, 0.03, -0.054), secY(0.011, 0.016, 0.008, 6, 3, 0.03, -0.054)], [false, true]), color: '#b4b4a8' },
    jar('#6a7f78', 0.082, -0.05, 0.004, 0.9),
  ];
}

/** Brasil: a venda de beira de estrada, caiada de barrado azul, com o telhado que se estende em alpendre sobre os esteios. */
function venda(P: Prims, c: TerminusColors): KPart[] {
  const cal = c.wall, telha = c.roof, azul = c.trim, wood = c.wood, B = 0.004;
  return [
    yard(c.rock, 0.004),
    { geo: houseX(0.17, 0.062, 0.056, 0.03, 0, B, 0.036), color: cal, grad: [0.88, 1.04, B, 0.07] },
    // Barrado pintado e cunhais.
    { geo: leaf('f', rect(0, B, 0.17, 0.009), 0.005), color: azul },
    { geo: leaf('b', rect(0, B, 0.17, 0.009), 0.067), color: azul },
    ...[-1, 1].map((s) => ({ geo: leaf(s < 0 ? 'l' : 'r', rect(0.036, B, 0.062, 0.009), s * 0.085), color: azul })),
    ...[-0.082, 0.082].map((x) => ({ geo: leaf('f', rect(x, B, 0.006, 0.054), 0.005, 0.002), color: azul })),
    // Um telhado só: a água da frente quebra o caimento e vira o alpendre.
    { geo: cut(ZY, [[-0.066, 0.05], [0.0, 0.066], [0.036, 0.092], [0.078, 0.058], [0.078, 0.064], [0.036, 0.099], [-0.001, 0.072], [-0.066, 0.056]], -0.1, 0.1, { back: true }), color: telha, grad: [0.84, 1.1, 0.05, 0.099] },
    { geo: crest(0.2, 0, 0.0985, 0.036), color: '#e6d9c2' },
    // Fiadas de telha: capas mais claras, em fita dobrada, do espigão ao beiral.
    ...Array.from({ length: 11 }, (_, i) => -0.09 + i * 0.018).map((x) => ({ geo: cut(ZY, [[0.035, 0.0998], [-0.001, 0.0731], [-0.0665, 0.0571], [-0.0665, 0.056], [-0.001, 0.072], [0.035, 0.0988]], x - 0.0028, x + 0.0028, { front: false, skip: (p, q) => p[1] === 0.056 || p[1] === 0.072 || q[1] === 0.056 || p[1] === 0.0988 }), color: '#cf6f40', grad: [0.94, 1.1, 0.05, 0.099] as [number, number, number, number] })),
    // Esteios do alpendre, com a mão-francesa, e o frechal.
    ...[-0.09, -0.032, 0.032, 0.09].map((x) => ({ geo: box(0.0055, 0.05, 0.0055, x, B - 0.002, -0.06), color: wood })),
    { geo: box(0.196, 0.005, 0.005, 0, 0.0475, -0.06), color: wood },
    { geo: box(0.19, 0.004, 0.06, 0, B - 0.001, -0.032), color: '#b98a62' },
    // Porta de duas folhas aberta no escuro da venda, com o balcão, e duas janelas de guilhotina.
    { geo: leaf('f', gateway(-0.013, 0.013, 0.007, [], 0, 0.013, 0.034, 4).slice(1, -1), 0.005), color: azul },
    { geo: leaf('f', gateway(-0.01, 0.01, 0.007, [], 0, 0.01, 0.034, 4).slice(1, -1), 0.005, 0.0025), color: '#33241c' },
    { geo: leaf('f', rect(0, 0.028, 0.016, 0.01), 0.005, 0.0035), color: c.window, glow: 1 },
    ...[-0.017, 0.017].map((x) => ({ geo: leaf('f', rect(x, 0.007, 0.008, 0.03), 0.005, 0.003), color: '#2f5f8a' })),
    ...[-0.054, 0.054].flatMap((x) => pane(c, 'f', x, 0.026, 0.014, 0.02, 0.005, azul, '#2f5f8a')),
    ...[-0.045, 0.045].flatMap((x) => pane(c, 'b', x, 0.026, 0.014, 0.02, 0.067, azul)),
    ...pane(c, 'r', 0.036, 0.026, 0.014, 0.02, 0.085, azul),
    // No alpendre: banco, sacos, cachaça no barril e as cebolas penduradas.
    { geo: box(0.036, 0.004, 0.011, -0.06, 0.017, -0.012), color: wood },
    ...[-0.074, -0.046].map((x) => ({ geo: box(0.004, 0.012, 0.009, x, 0.006, -0.012), color: wood })),
    ...[[0.046, -0.014, 1], [0.062, -0.012, 0.85]].map(([x, z, s]) => ({ geo: loft([secY(0.006, 0.008 * s, 0.007 * s, 6, 2, x, z), secY(0.015, 0.0092 * s, 0.008 * s, 6, 2, x, z), secY(0.006 + 0.019 * s, 0.004 * s, 0.003 * s, 6, 2, x, z)], [false, true]), color: '#dccba2' })),
    barrel('#8a5a38', 0.082, -0.03, 0.006),
    ...[-0.012, 0.012].map((x) => ({ geo: new THREE.OctahedronGeometry(0.0045, 0).scale(1, 2, 1).translate(x, 0.0385, -0.06), color: '#d9a84a' })),
    // Pau de amarrar a tropa e o jarro.
    { geo: P.strut([-0.085, 0.024, -0.094], [-0.005, 0.024, -0.094], 0.0045), color: wood },
    ...[-0.08, -0.01].map((x) => ({ geo: post(0.004, 0.03, x, 0, -0.094), color: wood })),
    jar('#a85a36', 0.06, -0.082), jar('#93492b', 0.074, -0.074, 0.004, 0.75),
    ...lantern(c, 0.032, 0.03, -0.067, 0.9),
  ];
}

/** Noruega: a estrebaria do trenó, de toras com os topos cruzados, telhado de relva sob a neve, o trenó curvo e a lenha. */
function sleighShed(c: TerminusColors): KPart[] {
  const log = c.wall, turf = c.roof, snow = '#f4f7fb', cutWood = '#d2ab78', B = 0.004;
  // Perfil das paredes: cinco toras de cada lado (três faces por tora), corridas de ponta a ponta.
  const front: P2[] = [], N = 5, R = 0.0112;
  for (let i = 0; i < N; i++) front.push([-0.002, B + i * R], [-0.0065, B + (i + 0.3) * R], [-0.0065, B + (i + 0.75) * R]);
  const y1 = B + N * R, back = front.map(([z, y]): P2 => [0.06 - z, y]).reverse();
  return [
    yard('#e2e9f0', 0.004),
    { geo: cut(ZY, [...front, [-0.002, y1], [0.03, y1 + 0.036], [0.062, y1], ...back], -0.07, 0.07, { back: true, skip: covered(B, y1 - B) }), color: log, grad: [0.78, 1.1, B, y1] },
    // Topos das toras, cruzados nos quatro cantos.
    ...[-0.074, 0.074].flatMap((x) => [-0.0045, 0.0645].flatMap((z) => [0, 2, 4].map((i) => ({ geo: box(0.0085, 0.0075, 0.013, x, B + 0.002 + i * R, z), color: i % 4 ? cutWood : '#c0965f' })))).filter((_, i) => i < 6 || i % 3 !== 1),
    // Boca do abrigo, com a moldura, e a porta do cocheiro.
    { geo: leaf('f', rect(-0.026, B, 0.062, 0.041), -0.0065, 0.0012), color: '#e9e2d2' },
    { geo: leaf('f', rect(-0.026, B, 0.055, 0.0375), -0.0065, 0.0022), color: '#2a211d' },
    { geo: leaf('f', rect(0.03, B, 0.021, 0.036), -0.0065, 0.0012), color: '#e9e2d2' },
    { geo: leaf('f', rect(0.03, B, 0.016, 0.0335), -0.0065, 0.0022), color: '#3f5a6a' },
    ...pane(c, 'f', 0.054, 0.024, 0.012, 0.013, -0.0065, '#e9e2d2'),
    ...pane(c, 'r', 0.03, 0.024, 0.014, 0.014, 0.07, '#e9e2d2'),
    ...[-0.03, 0.03].flatMap((x) => pane(c, 'b', x, 0.024, 0.014, 0.014, 0.0665, '#e9e2d2')),
    // Relva grossa e a neve por cima, que não chega ao beiral.
    { geo: roofX(0.166, 0.096, 0.05, 0.053, 0, 0.03, 0.007), color: turf, grad: [0.8, 1.05, 0.053, 0.11] },
    { geo: cut(ZY, [[-0.014, 0.0635], [0.03, 0.109], [0.074, 0.0635], [0.0725, 0.0705], [0.03, 0.117], [-0.0125, 0.0705]], -0.0805, 0.0805, { back: true }), color: snow },
    { geo: box(0.016, 0.03, 0.015, 0.042, 0.096, 0.038), color: c.rock },
    { geo: loft([secY(0.126, 0.011, 0.0105, 6, 4, 0.042, 0.038), secY(0.132, 0.007, 0.0065, 6, 3, 0.042, 0.038)], [false, true]), color: snow },
    // Trenó de passeio: patins que sobem em voluta e o encosto curvo.
    ...[-0.088, -0.064].map((z) => ({ geo: tube([[-0.074, 0.0055, z], [-0.02, 0.0055, z], [-0.004, 0.009, z], [0.002, 0.018, z], [-0.004, 0.022, z]], 0.0018, 0.0014, 3, [false, false]), color: '#2c2622' })),
    { geo: cut(XY, [[-0.076, 0.034], [-0.071, 0.012], [-0.024, 0.012], [-0.012, 0.022], [-0.026, 0.0205], [-0.048, 0.019], [-0.064, 0.021], [-0.07, 0.036]], -0.089, -0.063, { back: true }), color: '#a8352a' },
    { geo: box(0.02, 0.006, 0.022, -0.055, 0.018, -0.076), color: '#e4d6ba' },
    // Lenha empilhada, com as pontas claras, e o fardo de feno.
    ...[[0, 0], [1, 0], [2, 0], [0.5, 1], [1.5, 1]].map(([i, j]) => ({ geo: loft([-0.052, -0.028].map((z) => arch(0.07 + i * 0.0125, 0.0062, B + 0.006 + j * 0.0105, 4).concat([[0.07 + i * 0.0125, B + j * 0.0105]]).map(([x, y]): V3 => [x, y, z])), [true, false]), color: j ? cutWood : '#b98d59' })),
    { geo: box(0.028, 0.015, 0.018, -0.098, B, 0.02), color: '#d4b968' },
    ...lantern(c, 0.012, 0.034, -0.012, 0.95),
  ];
}

/** Alpes: a estação de chalé, com a empena de madeira e a sacada de flores para a linha, a plataforma coberta e a caixa-d'água. */
function chalet(P: Prims, c: TerminusColors): KPart[] {
  const timber = c.wall2 === c.wall ? '#8a5a36' : c.wall2, stone = '#b9b2a4', cream = '#efe4cd', roof = c.roof, wood = c.wood, green = '#3f6248', B = 0.004;
  return [
    yard('#b3a98f', 0.004),
    // Plataforma com a faixa clara da beira e o para-choque do fim da linha.
    { geo: box(0.226, 0.009, 0.036, -0.004, 0.002, -0.074), color: stone },
    { geo: cut(XZ, rect(-0.004, -0.092, 0.226, 0.005), 0.0118, 0, { skip: () => true }), color: '#f2ead2' },
    { geo: box(0.005, 0.009, 0.032, -0.119, 0.016, -0.074), color: '#b8372c' },
    ...[-0.084, -0.064].map((z) => ({ geo: P.strut([-0.108, 0.01, z], [-0.119, 0.021, z], 0.0045), color: '#4a4640' })),
    // Térreo de cal sobre pedra, andar de madeira e a empena larga.
    { geo: box(0.128, 0.034, 0.084, -0.03, B, 0.018), color: cream, grad: [0.86, 1.02, B, 0.038] },
    { geo: leaf('f', rect(-0.03, B, 0.128, 0.011), -0.024), color: stone },
    { geo: leaf('l', rect(0.018, B, 0.084, 0.011), -0.094), color: stone },
    { geo: leaf('r', rect(0.018, B, 0.084, 0.011), 0.034), color: stone },
    { geo: houseZ(0.132, 0.088, 0.026, 0.038, -0.03, 0.038, 0.018), color: timber, grad: [0.82, 1.1, 0.038, 0.1] },
    { geo: roofZ(0.116, 0.166, 0.049, 0.053, -0.03, 0.012, 0.0065), color: roof, grad: [0.84, 1.1, 0.053, 0.108] },
    { geo: crest(0.116, -0.03, 0.1085, 0.012, 'z'), color: '#5c4030' },
    // Tábua recortada do beiral e o relógio da estação.
    { geo: cut(XY, [[-0.112, 0.052], [-0.03, 0.101], [0.052, 0.052], [0.05, 0.047], [-0.03, 0.095], [-0.11, 0.047]], -0.0475, -0.0465, { skip: () => true }), color: cream },
    { geo: leaf('f', arch(-0.03, 0.0075, 0.082, 8).concat(arch(-0.03, 0.0075, 0.082, 8).slice(1, -1).map(([x, y]): P2 => [-0.06 - x, 0.164 - y])), -0.026), color: '#f7f0da', glow: 0.7 },
    ...[[0, 0.005], [0.0038, 0]].map(([dx, dy]) => ({ geo: P.strut([-0.03, 0.082, -0.0285], [-0.03 + dx, 0.082 + dy, -0.0285], 0.0012), color: '#2e2a26' })),
    // Sacada com a floreira.
    { geo: box(0.1, 0.003, 0.014, -0.03, 0.04, -0.033), color: wood },
    { geo: box(0.1, 0.01, 0.0025, -0.03, 0.043, -0.0395), color: timber },
    { geo: box(0.094, 0.0045, 0.0045, -0.03, 0.053, -0.0405), color: '#cf3f3a' },
    ...[-0.062, -0.03, 0.002].flatMap((x) => pane(c, 'f', x, 0.055, 0.01, 0.014, -0.026, cream, green)),
    // Térreo: porta do guichê e janelas; os lados.
    { geo: leaf('f', rect(-0.03, B, 0.018, 0.031), -0.024, 0.002), color: cream },
    { geo: leaf('f', rect(-0.03, B, 0.014, 0.0285), -0.024, 0.003), color: green },
    ...[-0.068, 0.008].flatMap((x) => pane(c, 'f', x, 0.0185, 0.014, 0.015, -0.024, timber)),
    ...[-1, 1].flatMap((s) => pane(c, s < 0 ? 'l' : 'r', 0.02, 0.0185, 0.014, 0.015, s < 0 ? -0.094 : 0.034, timber)),
    ...[-0.055, -0.005].flatMap((x) => pane(c, 'b', x, 0.0185, 0.014, 0.015, 0.06, timber)),
    // Caixa-d'água da locomotiva: pernas abertas, aduelas, chapéu e a tromba.
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): KPart => ({ geo: P.strut([0.086 + sx * 0.0145, 0, 0.012 + sz * 0.0145], [0.086 + sx * 0.0095, 0.058, 0.012 + sz * 0.0095], 0.0042), color: wood }))),
    { geo: loft([secY(0.058, 0.0185, 0.0185, 9, 2, 0.086, 0.012), secY(0.09, 0.02, 0.02, 9, 2, 0.086, 0.012)], [true, false]), color: '#8b6a48', grad: [0.82, 1.08, 0.058, 0.09] },
    { geo: new THREE.CylinderGeometry(0.0205, 0.0202, 0.0028, 9, 1, true).translate(0.086, 0.075, 0.012), color: '#3a3632' },
    { geo: new THREE.ConeGeometry(0.0245, 0.016, 9, 1, true).translate(0.086, 0.098, 0.012), color: '#56616c' },
    { geo: tube([[0.086, 0.066, -0.006], [0.086, 0.064, -0.03], [0.086, 0.05, -0.046]], 0.0032, 0.0032, 4, [false, true]), color: '#2e2a26' },
    // Banco, malas e o lampião da plataforma.
    { geo: box(0.032, 0.0035, 0.01, 0.045, 0.019, -0.064), color: wood },
    { geo: box(0.028, 0.008, 0.006, 0.045, 0.011, -0.063), color: '#4a4640' },
    { geo: box(0.014, 0.01, 0.009, -0.082, 0.011, -0.07), color: '#8a5230' },
    { geo: post(0.0018, 0.042, 0.082, 0.011, -0.08, 4), color: '#2e2a26' },
    ...lantern(c, 0.082, 0.053, -0.08),
  ];
}

/** Provença: o relais de poste, de pedra dourada, com o portal da carruagem, venezianas, a fonte e os ciprestes. */
function relais(c: TerminusColors): KPart[] {
  const stone = c.rock, pale = '#efe4c8', shut = c.trim, roof = c.roof, B = 0.004;
  const cypress = (x: number, z: number, h: number): KPart => ({ geo: loft([[0.004, 0], [0.0135, h * 0.22], [0.011, h * 0.6], [0, h]].map(([r, y]) => secY(y, r, r, 6, 2, x, z)), [false, false]), color: '#4a6a3e', grad: [0.72, 1.18, 0, h] });
  return [
    yard('#d8c79f'),
    // Corpo da frente com o vão da carruagem; o corpo baixo da estrebaria ao lado.
    { geo: cut(XY, gateway(-0.066, 0.05, B, [[0.05, 0.068], [-0.066, 0.068]], -0.04, 0.0145, 0.024, 8), -0.004, 0.006, { back: false, skip: foot(B) }), color: stone, grad: [0.84, 1.06, B, 0.068] },
    { geo: houseX(0.116, 0.06, 0.064, 0.022, -0.008, B, 0.0365), color: stone, grad: [0.84, 1.06, B, 0.068] },
    { geo: leaf('f', rect(-0.04, B, 0.029, 0.035), 0.0065, 0.0005), color: '#5a4030' },
    { geo: leaf('f', rect(-0.04, B, 0.0016, 0.035), 0.0065, 0.0012), color: '#33241c' },
    // Aduelas claras em volta do arco e a chave.
    { geo: cut(XY, [...arch(-0.04, 0.0195, 0.024, 8), ...arch(-0.04, 0.0145, 0.024, 8).reverse()], -0.0065, -0.004, { skip: () => true }), color: pale },
    ...[-0.057, -0.023].map((x) => ({ geo: leaf('f', rect(x, B, 0.005, 0.02), -0.004, 0.0025), color: pale })),
    { geo: roofX(0.13, 0.084, 0.03, 0.066, -0.008, 0.031), color: roof, grad: [0.84, 1.1, 0.066, 0.102] },
    { geo: crest(0.13, -0.008, 0.1015, 0.031), color: '#c98a5c' },
    // Génoise: a fiada de telhas sob o beiral.
    { geo: leaf('f', rect(-0.008, 0.063, 0.116, 0.005), -0.004), color: '#c07a4e' },
    { geo: houseX(0.056, 0.05, 0.034, 0.018, 0.076, B, 0.036), color: stone, grad: [0.84, 1.02, B, 0.045] },
    { geo: roofX(0.06, 0.068, 0.024, 0.035, 0.08, 0.036), color: roof, grad: [0.84, 1.06, 0.035, 0.064] },
    ...[0.0645, 0.088].map((x) => ({ geo: leaf('f', gateway(x - 0.0075, x + 0.0075, B, [], x, 0.0075, 0.02, 4).slice(1, -1), 0.011), color: '#4a3528' })),
    // Janelas de veneziana.
    ...[-0.006, 0.027].flatMap((x) => pane(c, 'f', x, 0.016, 0.012, 0.018, -0.004, pale, shut)),
    ...[-0.04, -0.006, 0.027].flatMap((x) => pane(c, 'f', x, 0.0455, 0.0105, 0.0135, -0.004, pale, shut)),
    ...[-0.04, 0.02].flatMap((x) => pane(c, 'b', x, 0.03, 0.012, 0.018, 0.0665, pale, shut)),
    ...pane(c, 'l', 0.034, 0.03, 0.012, 0.018, -0.066, pale, shut),
    { geo: box(0.012, 0.024, 0.012, 0.03, 0.092, 0.042), color: stone },
    { geo: box(0.016, 0.0035, 0.016, 0.03, 0.115, 0.042), color: roof },
    // Fonte de praça: a bacia redonda, a coluna e a bica.
    { geo: lathe([[0.019, B], [0.021, 0.015], [0.018, 0.0165]], 8, 0.05, -0.066), color: pale, grad: [0.82, 1.04, B, 0.016] },
    { geo: cut(XZ, arch(0, 0.0165, 0, 4).concat(arch(0, 0.0165, 0, 4).slice(1, -1).map(([x, y]): P2 => [-x, -y])).map(([x, z]): P2 => [x + 0.05, z - 0.066]), 0.0175, 0, { skip: () => true }), color: '#6fa3b4' },
    { geo: lathe([[0.0055, 0.015], [0.004, 0.034], [0.007, 0.037], [0, 0.044]], 6, 0.05, -0.066), color: pale },
    // Pilares de amarrar, ciprestes e os potes de alfazema.
    ...[-0.095, -0.066].map((x) => ({ geo: lathe([[0.0062, 0], [0.005, 0.024], [0, 0.03]], 6, x, -0.076), color: pale })),
    cypress(-0.092, 0.03, 0.105), cypress(-0.088, 0.0, 0.08),
    ...[-0.0635, -0.0165].map((x) => ({ geo: new THREE.OctahedronGeometry(0.0065, 0).scale(1, 1.1, 1).translate(x, 0.0155, -0.014), color: '#8d78b8' })),
    ...[-0.0635, -0.0165].map((x) => ({ geo: post(0.0035, 0.009, x, B, -0.014, 5, 0.0052), color: '#b5643c' })),
    ...lantern(c, -0.016, 0.036, -0.0095, 0.85),
  ];
}

/** Nova Inglaterra: o armazém geral de tábuas, com a fachada falsa, a vitrine, a varanda e as abóboras da estação. */
function store(c: TerminusColors): KPart[] {
  const red = '#a3422f', board = c.roof2, white = '#f0ebdf', green = '#2f4a3a', deck = '#b09a74', B = 0.004, Z = -0.028;
  const pumpkin = (x: number, z: number, s: number, y: number): KPart => ({ geo: lathe([[0.004 * s, y], [0.0085 * s, y + 0.005 * s], [0.003 * s, y + 0.0105 * s], [0, y + 0.012 * s]], 6, x, z), color: '#dd7a26', grad: [0.8, 1.12, y, y + 0.012 * s] });
  return [
    yard('#a59468'),
    { geo: houseZ(0.112, 0.1, 0.054, 0.04, -0.008, B, 0.024), color: red, grad: [0.86, 1.05, B, 0.09] },
    { geo: roofZ(0.104, 0.13, 0.0465, 0.052, -0.008, 0.026), color: board, grad: [0.84, 1.1, 0.052, 0.104] },
    // Fachada falsa: a silhueta recortada que esconde o telhado, com a cornija e a tabuleta.
    { geo: cut(XY, [[-0.068, B], [0.052, B], [0.052, 0.086], [0.034, 0.086], [0.034, 0.1], ...arch(-0.008, 0.026, 0.1, 6).map(([x, y]): P2 => [x, 0.1 + (y - 0.1) * 0.45]), [-0.05, 0.1], [-0.05, 0.086], [-0.068, 0.086]], Z, Z + 0.006, { back: true, skip: foot(B) }), color: red, grad: [0.9, 1.06, B, 0.11] },
    ...[-0.062, 0.046].map((x) => ({ geo: box(0.02, 0.004, 0.01, x + (x < 0 ? 0.003 : -0.003), 0.086, Z + 0.002), color: white })),
    { geo: leaf('f', [...arch(-0.008, 0.027, 0.1, 6).map(([x, y]): P2 => [x, 0.1015 + (y - 0.1) * 0.47]), ...arch(-0.008, 0.024, 0.1, 6).reverse().map(([x, y]): P2 => [x, 0.0985 + (y - 0.1) * 0.42])], Z), color: white },
    { geo: leaf('f', rect(-0.008, 0.084, 0.07, 0.0125), Z), color: white },
    { geo: leaf('f', rect(-0.008, 0.0855, 0.066, 0.0095), Z, 0.0025), color: green },
    ...[-0.03, -0.012, 0.006].map((x) => ({ geo: leaf('f', rect(x + 0.004, 0.089, 0.012, 0.0028), Z, 0.0035), color: '#e8c874' })),
    ...[-0.0655, 0.0495].map((x) => ({ geo: leaf('f', rect(x, B, 0.005, 0.082), Z), color: white })),
    // Tábuas sobrepostas: o fio de sombra nos lados.
    ...[0.02, 0.034, 0.048].flatMap((y) => (['l', 'r'] as Side[]).map((s) => ({ geo: leaf(s, rect(0.027, y, 0.094, 0.0016), s === 'l' ? -0.064 : 0.048), color: '#7a2a1e' }))),
    // Vitrines, a porta envidraçada e as janelas dos lados e de trás.
    ...[-0.04, 0.024].flatMap((x) => pane(c, 'f', x, 0.018, 0.026, 0.024, Z, white)),
    { geo: leaf('f', rect(-0.008, 0.012, 0.0195, 0.036), Z), color: white },
    { geo: leaf('f', rect(-0.008, 0.012, 0.0155, 0.0335), Z, 0.0025), color: green },
    { geo: leaf('f', rect(-0.008, 0.028, 0.0095, 0.014), Z, 0.0035), color: c.window, glow: 1 },
    ...pane(c, 'r', 0.03, 0.026, 0.014, 0.02, 0.048, white), ...pane(c, 'l', 0.03, 0.026, 0.014, 0.02, -0.064, white),
    ...pane(c, 'b', -0.008, 0.026, 0.016, 0.02, 0.074, white),
    // Varanda: piso, degrau, esteios torneados, cobertura inclinada e o corrimão.
    { geo: box(0.134, 0.007, 0.05, -0.008, B, -0.053), color: deck },
    { geo: box(0.036, 0.004, 0.012, -0.008, 0.002, -0.083), color: deck },
    ...[-0.07, -0.03, 0.014, 0.054].map((x) => ({ geo: box(0.0045, 0.042, 0.0045, x, 0.011, -0.074), color: white })),
    { geo: cut(ZY, [[-0.081, 0.052], [-0.026, 0.067], [-0.026, 0.071], [-0.081, 0.0565]], -0.079, 0.063, { back: true }), color: board },
    { geo: box(0.134, 0.004, 0.0035, -0.008, 0.049, -0.0745), color: white },
    ...[-0.05, 0.034].map((x) => ({ geo: box(0.038, 0.003, 0.003, x, 0.026, -0.074), color: white })),
    // Mercadoria: barris, caixote de maçãs, abóboras e o saco de grão.
    barrel('#8a5c38', 0.045, -0.044, 0.011), barrel('#7a4e30', 0.034, -0.04, 0.011, 0.9),
    { geo: box(0.02, 0.01, 0.013, -0.052, 0.011, -0.043), color: '#b8905a' },
    { geo: cut(XZ, rect(-0.052, -0.0485, 0.017, 0.011), 0.0218, 0, { skip: () => true }), color: '#b53a2a' },
    pumpkin(-0.034, -0.088, 1.15, 0.003), pumpkin(0.022, -0.09, 1.3, 0.003), pumpkin(0.036, -0.087, 0.9, 0.003),
    // Mastro com a bandeira e a lanterna da porta.
    { geo: post(0.0022, 0.118, 0.092, 0, -0.05, 5, 0.0014), color: white },
    { geo: cut((u, v, w) => [u, v, w + Math.sin((u - 0.092) * 120) * 0.0025], [[0.093, 0.094], [0.105, 0.0925], [0.118, 0.094], [0.118, 0.111], [0.105, 0.1095], [0.093, 0.111]], -0.0502, -0.0498, { back: true, skip: () => true }), color: '#b83a30' },
    ...lantern(c, 0.0085, 0.036, Z - 0.006, 0.8),
  ];
}

/** Capadócia: o han seljúcida, com o portal lavrado em ogiva dupla, as torres de canto, a cúpula facetada e a chaminé de fada. */
function seljukHan(P: Prims, c: TerminusColors): KPart[] {
  const tufa = c.wall, stone = c.rock, dark = '#35261f', turq = '#4f9a94', band = '#c79a70', B = 0.004, Z = -0.066;
  return [
    yard('#d3b793'),
    // Portal alto: a moldura lavrada, a ogiva funda e a porta dentro dela.
    { geo: cut(XY, gateway(-0.042, 0.042, B, [[0.042, 0.1], [-0.042, 0.1]], 0, 0.024, 0.036, 6, 0.7), Z - 0.012, Z + 0.012, { back: true, skip: foot(B) }), color: stone, grad: [0.84, 1.08, B, 0.1] },
    { geo: cut(XY, [...arch(0, 0.0285, 0.036, 6, 0.7), ...arch(0, 0.024, 0.036, 6, 0.7).reverse()], Z - 0.0135, Z, { skip: () => true }), color: band },
    ...[-0.0365, 0.0365].map((x) => ({ geo: leaf('f', rect(x, B + 0.004, 0.0045, 0.084), Z - 0.012), color: band })),
    { geo: leaf('f', rect(0, 0.0905, 0.0775, 0.0045), Z - 0.012), color: turq },
    { geo: cut(XY, gateway(-0.024, 0.024, B, [[0.024, 0.078], [-0.024, 0.078]], 0, 0.0115, 0.022, 4, 0.7), Z + 0.006, Z + 0.01, { skip: foot(B) }), color: '#dcc09a', grad: [0.72, 1, B, 0.07] },
    { geo: leaf('f', rect(0, B, 0.025, 0.042), Z + 0.011, 0.0005), color: dark },
    { geo: box(0.09, 0.005, 0.028, 0, 0.1, Z), color: band },
    // Muros com ameias e as torres de canto de chapéu facetado.
    ...[-1, 1].map((s) => ({ geo: cut(XY, [[s * 0.042, B], [s * 0.1, B], ...merlons(0.1, 0.042, 0.05, 0.007, 3).map(([x, y]): P2 => [s * x, y])], Z, Z + 0.012, { back: true, skip: foot(B) }), color: tufa, grad: [0.84, 1.05, B, 0.057] as [number, number, number, number] })),
    ...[-0.1, 0.1].flatMap((x): KPart[] => [
      { geo: post(0.019, 0.054, x, B, Z + 0.008, 8, 0.0165), color: stone, grad: [0.84, 1.04, B, 0.058] },
      { geo: new THREE.ConeGeometry(0.0195, 0.027, 8, 1, true).translate(x, 0.0715, Z + 0.008), color: band },
    ]),
    ...[-0.07, 0.07].map((x) => ({ geo: leaf('f', gateway(x - 0.0045, x + 0.0045, 0.024, [], x, 0.0045, 0.034, 2, 0.7).slice(1, -1), Z), color: c.window, glow: 1 })),
    // Alas, salão de trás e a cúpula de tambor.
    ...[-0.106, 0.106].map((x) => ({ geo: box(0.013, 0.038, 0.1, x, B, -0.004), color: tufa })),
    { geo: box(0.206, 0.046, 0.046, -0.006, B, 0.05), color: tufa, grad: [0.84, 1.05, B, 0.05] },
    { geo: leaf('f', rect(-0.006, 0.0445, 0.206, 0.004), 0.027), color: band },
    ...[-0.08, -0.05, 0.05].map((x) => ({ geo: leaf('f', gateway(x - 0.01, x + 0.01, B, [], x, 0.01, 0.02, 4, 0.7).slice(1, -1), 0.027), color: dark })),
    ...[-0.06, 0.0].map((x) => ({ geo: leaf('b', rect(x, 0.024, 0.009, 0.014), 0.073), color: c.window, glow: 1 })),
    { geo: post(0.026, 0.016, 0, 0.05, 0.05, 8, 0.025), color: stone },
    { geo: new THREE.ConeGeometry(0.0305, 0.036, 8, 1, true).translate(0, 0.084, 0.05), color: '#d9bd98' },
    // Chaminé de fada com a janela cavada: o han nasce da pedra.
    { geo: loft([[0.03, 0], [0.024, 0.034], [0.0165, 0.07], [0.0105, 0.1]].map(([r, y], i) => secY(y, r, r * 0.92, 8, 2, 0.092 + i * 0.001, 0.056)), [false, false]), color: tufa, grad: [0.86, 1.08, 0, 0.1] },
    { geo: lathe([[0.0105, 0.098], [0.0185, 0.104], [0.013, 0.114], [0, 0.119]], 7, 0.095, 0.056), color: '#7a6252' },
    { geo: P.strut([0.0835, 0.05, 0.036], [0.0835, 0.061, 0.0385], 0.006), color: dark },
    // Cocho, ânforas e a lanterna do portal.
    ...trough(stone, 0.042, 0.016, -0.062, -0.092),
    jar('#a4573a', 0.054, -0.088), jar('#b8694a', 0.068, -0.086, 0.004, 0.8),
    ...lantern(c, 0, 0.052, Z - 0.008, 0.9),
  ];
}

/** Monta a construção do fim de linha de um estilo, com as cores do tema. */
export function terminusGeometry(P: Prims, style: TerminusStyle, c: TerminusColors): THREE.BufferGeometry {
  switch (style) {
    case 'dikeinn': return P.kit(dikeInn(P, c));
    case 'khan': return P.kit(khan(c));
    case 'chaya': return P.kit(chaya(P, c));
    case 'venda': return P.kit(venda(P, c));
    case 'sleighshed': return P.kit(sleighShed(c));
    case 'chalet': return P.kit(chalet(P, c));
    case 'relais': return P.kit(relais(c));
    case 'store': return P.kit(store(c));
    case 'seljukhan': return P.kit(seljukHan(P, c));
  }
}
