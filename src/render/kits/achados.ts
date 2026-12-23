import * as THREE from 'three/webgpu';
import { figureColors } from '../boardClarity';
import type { Prims } from './inverno';
import { block, curve, lathe, loft, sculpt, secX, secY, sweep, tube, wedge, type SPart, type V3 } from './escultura';
import { tuft } from './arvore';

// Os achados antigos de cada paisagem (`Theme.eggs` de antes dos segredos causados), refeitos com as ferramentas de
// escultura: os Doze Profetas e a onça do Brasil, o gato de Bastet e o íbis do Egito, o troll do Inverno, a cerejeira
// milenar, o lago da carpa e o gato da sorte do Oriente, o queijo gigante e o menino do dique da Holanda. Eram kits de
// caixas; o Roger pediu formas esculpidas (01/12/2026). As chaves estão em `SCULPTED` (kits/segredos.ts), que escolhe o
// material de normais suaves. Convenções do lib: o chão é y = 0, `tint = 1` deixa a cor da instância tingir a parte e
// `glow` acende à noite. As primitivas vêm do lib.ts por injeção (`Prims`).

type Col = THREE.ColorRepresentation;

/** Gira a forma em torno da própria base e só então a põe no lugar. */
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);

/** Elipsoide de poucas faces: com `soft`, lê como forma redonda. */
const blob = (P: Prims, rx: number, ry: number, rz: number, x: number, y: number, z: number, detail = 0) => P.ico(1, detail).scale(rx, ry, rz).translate(x, y, z);

/** Gira em torno do eixo vertical e põe no lugar um conjunto montado na origem (o degradê sobe junto). */
const place = (parts: SPart[], x: number, y: number, z: number, ry = 0): SPart[] =>
  parts.map((p) => ({ ...p, geo: p.geo.rotateY(ry).translate(x, y, z), grad: p.grad ? ([p.grad[0], p.grad[1], p.grad[2] + y, p.grad[3] + y] as [number, number, number, number]) : undefined }));

/** Valor de uma tabela [t, v] em `t`, com trechos retos entre os pontos. */
const along = (tab: readonly (readonly [number, number])[], t: number) => {
  for (let i = 1; i < tab.length; i++) if (t <= tab[i][0]) { const [t0, v0] = tab[i - 1], [t1, v1] = tab[i]; return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0 || 1); }
  return tab[tab.length - 1][1];
};

/** Retângulo horizontal de 4 pontos (frontões e telhados entre anéis). */
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];

/** Lanterna de pedra (ishidōrō): pé, haste, a caixa da luz, que acende à noite, e o chapéu. */
function lantern(P: Prims, s = 1): SPart[] {
  return [
    { geo: lathe([[0.0085 * s, 0], [0.0085 * s, 0.003 * s], [0.0042 * s, 0.006 * s], [0.0034 * s, 0.022 * s], [0.0075 * s, 0.025 * s], [0.0075 * s, 0.028 * s]], 6), color: '#9a9c94', grad: [0.8, 1.05, 0, 0.028 * s] },
    { geo: P.box(0.0085 * s, 0.008 * s, 0.0085 * s, 0, 0.028 * s), color: '#ffd98a', glow: 0.9 },
    { geo: lathe([[0.0128 * s, 0.0355 * s], [0.0066 * s, 0.041 * s], [0.0022 * s, 0.0445 * s], [0.0027 * s, 0.047 * s], [0, 0.0495 * s]], 6), color: '#7d817c' },
  ];
}

/** Torii: dois pilares de base escura, a travessa, a placa e a cumeeira dupla de pontas erguidas. Corre em x. */
function torii(P: Prims): SPart[] {
  const red = '#c8402e', dark = '#2a2624';
  const arch = (y: number, lift: number, half: number): V3[] => curve([[-half, y + lift, 0], [-half * 0.5, y + lift * 0.22, 0], [0, y, 0], [half * 0.5, y + lift * 0.22, 0], [half, y + lift, 0]], 8);
  return [
    ...[-0.026, 0.026].flatMap((x): SPart[] => [
      { geo: lathe([[0.0046, 0], [0.0041, 0.02], [0.0036, 0.056]], 7, x, 0), color: red, soft: 60, grad: [0.8, 1.05, 0, 0.056] },
      { geo: lathe([[0.0062, 0], [0.0058, 0.005]], 7, x, 0), color: dark },
    ]),
    { geo: P.box(0.066, 0.0046, 0.0048, 0, 0.038, 0), color: red },
    { geo: P.box(0.006, 0.0125, 0.005, 0, 0.0426, 0), color: red },
    { geo: sweep(arch(0.0575, 0.004, 0.04), () => [0.0036, 0.0026], 6, 4), color: red },
    { geo: sweep(arch(0.0625, 0.0052, 0.045), () => [0.0048, 0.0028], 6, 4), color: dark },
  ];
}

// ---------------------------------------------------------------- Brasil: os Doze Profetas e a onça

/**
 * Os Doze Profetas de Congonhas: o adro de pedra em dois patamares com as escadas, a igreja de duas torres ao fundo e,
 * sobre os parapeitos, as doze estátuas de pedra-sabão, cada uma com o seu gesto (um braço erguido, o rolo da profecia
 * na outra mão, turbante, mitra ou barrete). A sétima traz o chapéu de tropeiro. A frente é +z.
 */
export function profetasGeometry(P: Prims): THREE.BufferGeometry {
  const LIME = '#f1ece0', SOAP = '#b9c3b1', SOAP2 = '#a8b5a5', PAVE = '#cfc6b4', TILE = '#b5553a', DARK = '#3a332c';
  const prophet = (i: number): SPart[] => {
    const sx = i % 2 ? 1 : -1, c = i % 3 ? SOAP : SOAP2;
    const st = (geo: THREE.BufferGeometry, soft = 60): SPart => ({ geo, color: c, soft, grad: [0.8, 1.1, 0.012, 0.06] });
    const cap = i === 6
      ? { geo: lathe([[0.0122, 0.0526], [0.0122, 0.0536], [0.0062, 0.0546], [0.0056, 0.0598], [0, 0.0606]], 8), color: '#d8c9a0' as Col, soft: 40 }
      : i % 3 === 0 ? st(lathe([[0.0035, 0.052], [0.0045, 0.0538], [0.0038, 0.0566], [0, 0.0579]], 6), 65)
      : i % 3 === 1 ? st(lathe([[0.0034, 0.052], [0.0037, 0.0566], [0, 0.061]], 6), 50)
      : st(lathe([[0.0036, 0.0515], [0.0036, 0.0546], [0, 0.0557]], 6), 50);
    return [
      { geo: block(0.0125, 0.012, 0.0125, 0.0015), color: '#c8c0ae' },
      // A túnica até os ombros, a cabeça e a barba.
      st(lathe([[0.0074, 0.012], [0.0066, 0.016], [0.0052, 0.027], [0.0046, 0.037], [0.0057, 0.0425], [0.0034, 0.0462]], 8)),
      st(blob(P, 0.0034, 0.004, 0.0036, 0, 0.0498, 0.0004), 75),
      st(at(P.cone(0.0022, 0.0056, 5), 0, 0.0492, 0.0028, Math.PI - 0.25)),
      cap,
      // O braço erguido, o outro dobrado com o rolo da profecia, e o manto atravessado no peito.
      st(tube(curve([[sx * 0.0052, 0.041, 0], [sx * 0.0088, 0.0445, 0.002], [sx * 0.0094, 0.052, 0.004]], 3), 0.0016, 0.0013, 5), 70),
      st(tube(curve([[-sx * 0.0052, 0.041, 0], [-sx * 0.0064, 0.034, 0.0032], [-sx * 0.002, 0.032, 0.0058]], 3), 0.0016, 0.0013, 5), 70),
      { geo: tube([[-sx * 0.002, 0.0335, 0.0062], [-sx * 0.0026, 0.027, 0.0066], [-sx * 0.0022, 0.02, 0.0064]], 0.0012, 0.0012, 4), color: '#e9e2cf' },
      st(tube(curve([[-sx * 0.0045, 0.0415, 0.0026], [0, 0.034, 0.0056], [sx * 0.0046, 0.025, 0.0042]], 3), 0.0013, 0.0013, 4), 70),
    ];
  };
  const upper = [-0.078, -0.054, -0.03, 0.03, 0.054, 0.078], lower = [-0.092, -0.064, -0.036, 0.036, 0.064, 0.092];
  return sculpt(P, [
    // O adro (desce abaixo do chão: em encosta o lado de baixo não fica no ar), o patamar de cima e as escadas.
    { geo: block(0.23, 0.1, 0.19, 0.004, 0, -0.088, 0.005), color: PAVE, grad: [0.74, 1, -0.03, 0.012] },
    { geo: block(0.2, 0.012, 0.085, 0.002, 0, 0.012, -0.045), color: '#d8d0be' },
    { geo: block(0.04, 0.004, 0.008, 0.0008, 0, 0.012, 0.0115), color: '#c4bba8' },
    { geo: block(0.04, 0.008, 0.008, 0.0008, 0, 0.012, 0.0035), color: '#c4bba8' },
    { geo: block(0.05, 0.034, 0.01, 0.0008, 0, -0.03, 0.115), color: '#c4bba8' },
    { geo: block(0.05, 0.038, 0.01, 0.0008, 0, -0.03, 0.105), color: '#c4bba8' },
    // Parapeitos, com a passagem das escadas no meio.
    ...[-1, 1].flatMap((s): SPart[] => [
      { geo: block(0.066, 0.006, 0.0055, 0.001, s * 0.054, 0.024, -0.01), color: '#bdb4a2' },
      { geo: block(0.084, 0.006, 0.0055, 0.001, s * 0.064, 0.012, 0.074), color: '#bdb4a2' },
    ]),
    // A igreja: nave caiada, frontão em curva, telhado de barro, portada de pedra-sabão e as duas torres.
    { geo: block(0.066, 0.05, 0.05, 0.002, 0, 0.024, -0.06), color: LIME, grad: [0.88, 1.04, 0.024, 0.074] },
    { geo: loft([rect(0.073, 0.033, 0.004, 0, -0.039), rect(0.083, 0.021, 0.004, 0, -0.039), rect(0.0915, 0.0065, 0.004, 0, -0.039)]), color: LIME },
    { geo: loft([rect(0.073, 0.0335, 0.023, 0, -0.064), rect(0.0865, 0.003, 0.023, 0, -0.064)]), color: TILE },
    { geo: P.box(0.019, 0.0275, 0.001, 0, 0.024, -0.0349), color: SOAP },
    { geo: P.box(0.014, 0.024, 0.0012, 0, 0.024, -0.0342), color: '#2f6a5a' },
    { geo: at(P.cyl(0.0046, 0.0046, 0.001, 8), 0, 0.062, -0.0348, Math.PI / 2), color: DARK },
    { geo: P.box(0.0012, 0.0105, 0.0012, 0, 0.0915, -0.039), color: DARK },
    { geo: P.box(0.006, 0.0012, 0.0012, 0, 0.0975, -0.039), color: DARK },
    ...[-0.045, 0.045].flatMap((x): SPart[] => [
      { geo: block(0.024, 0.07, 0.024, 0.002, x, 0.024, -0.058), color: LIME, grad: [0.88, 1.04, 0.024, 0.094] },
      { geo: block(0.027, 0.003, 0.027, 0.0008, x, 0.093, -0.058), color: SOAP },
      { geo: lathe([[0.0122, 0.096], [0.0116, 0.102], [0.0062, 0.1095], [0.0022, 0.1135], [0, 0.1185]], 8, x, -0.058), color: TILE, soft: 60 },
      { geo: P.box(0.008, 0.013, 0.001, x, 0.074, -0.0458), color: DARK },
    ]),
    ...upper.flatMap((x, i) => place(prophet(i), x, 0.024, -0.01, x * 1.5)),
    ...lower.flatMap((x, i) => place(prophet(i + 6), x, 0.012, 0.074, x * 1.5)),
  ]);
}

/**
 * Onça-pintada cochilando num tronco caído: o tronco torto com o toco de um galho, o musgo e os anéis do corte; a onça
 * deitada de comprido, o queixo no tronco, as patas e a cauda pendendo dos lados, e as rosetas no pelo. Olha para +x.
 */
export function oncaGeometry(P: Prims): THREE.BufferGeometry {
  const FUR = '#e0a42c', SPOT = '#2a1c10', BARK = '#5a3b2a';
  const fur = (geo: THREE.BufferGeometry, soft = 70): SPart => ({ geo, color: FUR, soft, grad: [0.82, 1.08, 0.026, 0.05] });
  const body: [number, number, number, number][] = [[-0.043, 0.029, 0.037, 0.004], [-0.036, 0.0265, 0.044, 0.0098], [-0.02, 0.0255, 0.0462, 0.0118], [0, 0.0255, 0.044, 0.0108], [0.016, 0.0255, 0.0465, 0.0118], [0.028, 0.0275, 0.0458, 0.009], [0.035, 0.03, 0.0435, 0.0052]];
  // Uma roseta sobre o lombo: `th` é o ângulo em torno do corpo (0 = no alto).
  const spot = (x: number, th: number, s = 1): SPart => {
    const hh = 0.0098, hw = 0.011, r = 1 / Math.sqrt((Math.cos(th) / hh) ** 2 + (Math.sin(th) / hw) ** 2) + 0.0003;
    return { geo: at(P.ico(1, 0).scale(0.0024 * s, 0.0007, 0.0024 * s).translate(0, r, 0), x, 0.0362, 0, th), color: SPOT };
  };
  const spots: [number, number, number][] = [[-0.031, 0.1, 1], [-0.028, -0.8, 0.9], [-0.026, 0.95, 0.9], [-0.019, -0.25, 1.1], [-0.016, 0.6, 1], [-0.014, -1.15, 0.9], [-0.008, 0.05, 0.9], [-0.004, -0.7, 1.1], [-0.002, 1.1, 1], [0.004, 0.45, 1], [0.008, -0.25, 0.9], [0.011, -1.1, 1], [0.015, 0.95, 1], [0.019, 0.15, 1.1], [0.022, -0.65, 0.9], [0.027, 0.6, 0.8]];
  return sculpt(P, [
    // O tronco, o corte das pontas, o toco do galho e o musgo.
    { geo: P.jitter(tube(curve([[-0.078, 0.0135, 0.005], [-0.02, 0.0142, -0.002], [0.04, 0.0132, 0.002], [0.08, 0.0148, -0.004]], 8), 0.0148, 0.0126, 8), 0.0012, 3), color: BARK, soft: 55, grad: [0.72, 1.06, 0, 0.028] },
    { geo: at(P.cyl(0.0108, 0.0108, 0.0012, 8), -0.0786, 0.0135, 0.005, 0, 0, Math.PI / 2 + 0.02), color: '#c9a878' },
    { geo: at(P.cyl(0.009, 0.009, 0.0012, 8), 0.0798, 0.0148, -0.004, 0, 0, Math.PI / 2 - 0.03), color: '#c9a878' },
    { geo: tube(curve([[0.052, 0.022, 0.006], [0.06, 0.034, 0.015], [0.062, 0.045, 0.018]], 3), 0.0046, 0.003, 5), color: BARK, soft: 60 },
    ...([[-0.062, 0.027, 0.003, 0.012, 0.007], [0.064, 0.0262, -0.006, 0.009, 0.006], [-0.05, 0.0225, 0.013, 0.008, 0.005]] as const).map(([x, y, z, rx, rz], i): SPart => ({ geo: P.jitter(blob(P, rx, 0.0026, rz, x, y, z, 1), 0.0012, 11 + i), color: '#6f8f3e', soft: 70 })),
    // A onça: corpo, pescoço e cabeça pousada, focinho claro, orelhas e os olhos fechados.
    fur(loft(body.map(([x, y0, y1, w]) => secX(x, y0, y1, w, 10, 2.4)))),
    fur(blob(P, 0.0098, 0.008, 0.0092, 0.0415, 0.0392, 0, 1), 75),
    { geo: blob(P, 0.005, 0.0038, 0.0054, 0.0498, 0.0366, 0), color: '#f3e2c0', soft: 75 },
    { geo: blob(P, 0.0013, 0.001, 0.0018, 0.0546, 0.0378, 0), color: SPOT },
    ...[0.0058, -0.0058].flatMap((z): SPart[] => [
      fur(at(blob(P, 0.0026, 0.0032, 0.0014, 0, 0.0028, 0), 0.0372, 0.045, z, z * 60)),
      { geo: P.box(0.0007, 0.0007, 0.0028, 0.0478, 0.0412, z * 0.72), color: SPOT },
      { geo: blob(P, 0.0016, 0.0006, 0.0016, 0.04, 0.0468, z * 0.55), color: SPOT },
    ]),
    // Patas pendendo dos lados do tronco e a cauda, de ponta escura.
    ...[1, -1].flatMap((s): SPart[] => [
      fur(tube(curve([[0.024, 0.037, s * 0.009], [0.03, 0.028, s * 0.0138], [0.031, 0.016, s * 0.016]], 4), 0.0044, 0.0036, 6)),
      fur(blob(P, 0.0044, 0.0034, 0.004, 0.0318, 0.0142, s * 0.0164)),
      fur(tube(curve([[-0.026, 0.037, s * 0.0095], [-0.022, 0.027, s * 0.0142], [-0.024, 0.015, s * 0.0162]], 4), 0.005, 0.0038, 6)),
      fur(blob(P, 0.0046, 0.0034, 0.0042, -0.0236, 0.0132, s * 0.0166)),
    ]),
    fur(tube(curve([[-0.041, 0.035, 0], [-0.053, 0.031, 0.004], [-0.059, 0.017, 0.009], [-0.055, 0.006, 0.013]], 8), 0.0029, 0.0023, 5)),
    { geo: blob(P, 0.0028, 0.0034, 0.0028, -0.0546, 0.0046, 0.0134), color: SPOT, soft: 70 },
    ...spots.map(([x, th, s]) => spot(x, th, s)),
    ...([[0.041, 0.0468, 0.002], [0.0445, 0.0458, -0.0025], [0.037, 0.0462, -0.0005]] as const).map(([x, y, z]): SPart => ({ geo: blob(P, 0.0013, 0.0006, 0.0013, x, y, z), color: SPOT })),
  ]);
}

// ---------------------------------------------------------------- Egito: o gato de Bastet e o íbis da cheia

/**
 * O gato de Bastet: um gato preto sentado num soco de calcário com uma faixa de lápis-lazúli, as orelhas altas, o
 * colar largo de ouro e os olhos dourados que acendem à noite; a cauda dá a volta nas patas. Ao pé, o monte de grão
 * que ele vigia e duas jarras. Olha para +x.
 */
export function bastetGeometry(P: Prims): THREE.BufferGeometry {
  const FUR = figureColors ? '#141114' : '#221d20', GOLD = '#e2b23c', PL = 0.016;
  const fur = (geo: THREE.BufferGeometry, soft = 72): SPart => ({ geo, color: FUR, soft, grad: [0.85, figureColors ? 1.1 : 1.5, PL, 0.07] });
  const seat: [number, number, number, number][] = [[PL, 0.0105, 0.0095, -0.002], [0.022, 0.0118, 0.0105, -0.002], [0.03, 0.0105, 0.0092, 0], [0.038, 0.008, 0.0072, 0.003], [0.045, 0.0058, 0.0054, 0.0055], [0.05, 0.0042, 0.004, 0.007]];
  return sculpt(P, [
    { geo: block(0.042, 0.076, 0.032, 0.003, 0.001, PL - 0.076, 0), color: figureColors ? '#5a4c46' : '#d9cba8', grad: [0.72, 1, -0.02, PL] },
    { geo: block(0.0432, 0.0034, 0.0332, 0.0008, 0.001, 0.0085, 0), color: '#2c6f9c' },
    fur(loft(seat.map(([y, rx, rz, x]) => secY(y, rx, rz, 10, 2, x, 0)))),
    // Patas da frente, cabeça, focinho, as orelhas altas e os olhos.
    ...[1, -1].flatMap((s): SPart[] => [
      fur(tube([[0.0085, 0.037, s * 0.0036], [0.0105, 0.027, s * 0.004], [0.011, 0.0175, s * 0.004]], 0.0027, 0.0024, 5)),
      fur(blob(P, 0.0032, 0.0018, 0.003, 0.0128, 0.0176, s * 0.004)),
      fur(at(P.cone(0.0031, 0.0092, 4), 0.0074, 0.0602, s * 0.0043, s * 0.22, 0, -0.12), 30),
      { geo: at(P.cone(0.0017, 0.0058, 3), 0.0086, 0.061, s * 0.0043, s * 0.22, 0, -0.12), color: '#8a5a52' },
      { geo: blob(P, 0.001, 0.0013, 0.0012, 0.0152, 0.058, s * 0.003), color: '#f0c038', glow: 0.8 },
    ]),
    fur(blob(P, 0.0072, 0.0066, 0.0068, 0.009, 0.0565, 0, 1), 78),
    fur(blob(P, 0.003, 0.0026, 0.0036, 0.0148, 0.0546, 0)),
    // O colar usekh, de ouro com uma volta azul.
    { geo: lathe([[0.0056, 0.0465], [0.0072, 0.0482], [0.0066, 0.0508], [0.0048, 0.0518]], 9, 0.0058, 0), color: GOLD, glow: 0.3, soft: 60 },
    { geo: lathe([[0.0068, 0.0488], [0.0073, 0.0496], [0.0066, 0.0504]], 9, 0.0058, 0), color: '#2c6f9c' },
    fur(tube(curve([[-0.011, 0.019, 0], [-0.014, 0.0178, 0.008], [-0.006, 0.0174, 0.0135], [0.006, 0.0174, 0.0125], [0.0128, 0.0176, 0.0085]], 8), 0.0021, 0.0015, 5)),
    // O grão que ele vigia e as jarras.
    { geo: P.jitter(lathe([[0.016, -0.01], [0.013, 0.004], [0.007, 0.0105], [0, 0.0128]], 8, 0.036, 0.012), 0.0012, 7), color: '#d9b85a', soft: 65, grad: [0.85, 1.1, 0, 0.012] },
    ...([[0.03, -0.024, 1], [0.042, -0.016, 0.78]] as const).map(([x, z, s]): SPart => ({ geo: lathe([[0.004 * s, 0], [0.0072 * s, 0.006 * s], [0.0078 * s, 0.012 * s], [0.0042 * s, 0.018 * s], [0.005 * s, 0.021 * s]], 7, x, z), color: '#b5623e', soft: 60, grad: [0.8, 1.08, 0, 0.02] })),
  ]);
}

/**
 * O íbis que desce para pescar na cheia: corpo branco, o pescoço e a cabeça pelados e pretos, o bico comprido em curva
 * com um peixinho, as plumas negras da cauda e as pernas finas numa poça entre papiros. Olha para +x.
 */
export function ibisPescadorGeometry(P: Prims): THREE.BufferGeometry {
  const INK = '#1f1d22';
  const body: [number, number, number, number][] = [[-0.024, 0.034, 0.038, 0.002], [-0.016, 0.03, 0.043, 0.0066], [-0.004, 0.028, 0.0452, 0.0086], [0.006, 0.03, 0.0456, 0.0076], [0.0135, 0.034, 0.045, 0.0045]];
  const papyrus = (x: number, z: number, h: number, lean: number): SPart[] => [
    { geo: tube([[x, 0, z], [x + lean * 0.4, h * 0.6, z], [x + lean, h, z]], 0.0008, 0.0006, 4), color: '#5f8a3c' },
    { geo: at(P.cone(0.0052, 0.0052, 6), x + lean, h + 0.0048, z, Math.PI), color: '#8fae4c' },
  ];
  return sculpt(P, [
    // A poça da cheia, com uma onda em volta das pernas.
    { geo: lathe([[0.03, 0.0008], [0.026, 0.0016], [0, 0.0018]], 12).scale(1.15, 1, 0.85), color: figureColors ? '#2f6e86' : '#6fa9b4', glow: 0.1 },
    { geo: lathe([[0.0072, 0.0018], [0.0072, 0.0024], [0.0088, 0.0024], [0.0088, 0.0018]], 10, -0.002, 0), color: '#cfe9ea' },
    { geo: loft(body.map(([x, y0, y1, w]) => secX(x, y0, y1, w, 9, 2.2))), color: figureColors ? '#ffffff' : '#f4f0e6', soft: 72, glow: figureColors ? 0.3 : 0, grad: [0.84, 1.06, 0.028, 0.046] },
    { geo: blob(P, 0.0085, 0.0042, 0.0062, -0.0205, 0.0392, 0), color: INK, soft: 70 },
    { geo: tube(curve([[0.011, 0.041, 0], [0.017, 0.05, 0], [0.02, 0.058, 0], [0.0252, 0.062, 0]], 6), 0.0031, 0.0021, 6), color: INK, soft: 75 },
    { geo: blob(P, 0.0035, 0.003, 0.0028, 0.0268, 0.0626, 0), color: INK, soft: 75 },
    { geo: tube(curve([[0.0285, 0.0626, 0], [0.0362, 0.0606, 0], [0.0422, 0.0546, 0], [0.0447, 0.047, 0]], 6), 0.0014, 0.0005, 4), color: '#2a2622' },
    { geo: blob(P, 0.0032, 0.0012, 0.0008, 0.0448, 0.0458, 0), color: '#c9d3d8', glow: 0.25 },
    ...[1, -1].map((s): SPart => ({ geo: tube([[-0.002, 0.03, s * 0.003], [-0.0005 + s * 0.002, 0.016, s * 0.003], [-0.003 + s * 0.002, 0.001, s * 0.003]], 0.0009, 0.0008, 4), color: '#2a2622' })),
    ...papyrus(-0.022, 0.016, 0.05, -0.005), ...papyrus(-0.016, 0.022, 0.038, 0.004), ...papyrus(-0.027, 0.02, 0.03, -0.008),
    ...papyrus(0.014, -0.021, 0.042, 0.006), ...papyrus(0.02, -0.018, 0.028, 0.01),
  ]);
}

// ---------------------------------------------------------------- Inverno: o troll da ponte

/**
 * Troll de pedra de cócoras: o corpo é um pedregulho, a cabeça afunda entre os ombros, o nariz grande pende sobre a
 * boca de presas, um olho âmbar acende à noite e o outro dorme. Os braços descem até o chão; nas costas, musgo, neve e
 * um pinheirinho que nasceu ali. Olha para +x; a instância tinge a pedra.
 */
export function trollGeometry(P: Prims): THREE.BufferGeometry {
  const MOSS = '#5f7a52', SNOW = '#f1f5f8';
  const rock = (geo: THREE.BufferGeometry, soft = 72, k = 1): SPart => ({ geo, color: new THREE.Color(k, k, k), tint: 1, soft, grad: [0.74, 1.1, 0, 0.08] });
  return sculpt(P, [
    rock(P.jitter(blob(P, 0.031, 0.028, 0.029, -0.002, 0.03, 0, 2), 0.004, 51)),
    rock(P.jitter(blob(P, 0.0175, 0.0155, 0.0165, 0.012, 0.064, 0, 1), 0.0022, 52)),
    // Sobrancelha, nariz, o olho que vigia e o que dorme, a boca e as presas, as orelhas.
    rock(tube([[0.0225, 0.0705, -0.0115], [0.028, 0.0722, 0], [0.0225, 0.0705, 0.0115]], 0.0034, 0.0034, 5), 70, 0.84),
    rock(sweep(curve([[0.025, 0.068, 0], [0.0345, 0.0645, 0], [0.038, 0.0545, 0]], 4), (t) => { const r = 0.0042 + 0.0022 * t; return [r, r]; }, 6), 75, 1.06),
    { geo: blob(P, 0.0026, 0.003, 0.0032, 0.0258, 0.0662, 0.0078), color: '#ffb84a', glow: 1 },
    { geo: P.box(0.001, 0.0008, 0.005, 0.0266, 0.0658, -0.0078), color: '#2e2a2a' },
    { geo: P.box(0.0016, 0.0014, 0.017, 0.0268, 0.0528, 0), color: '#2e2a2a' },
    ...[1, -1].flatMap((s): SPart[] => [
      { geo: P.cone(0.0016, 0.0056, 4, 0.0276, 0.0536, s * 0.0068), color: '#e8dfc9' },
      rock(at(blob(P, 0.0042, 0.0075, 0.0026, 0, 0.005, 0), 0.004, 0.0655, s * 0.0162, s * 0.75), 60, 0.9),
      // Joelhos, braços até o chão, punhos e os pés de três dedos.
      rock(blob(P, 0.014, 0.0148, 0.0125, 0.0195, 0.0165, s * 0.0205, 1)),
      rock(sweep(curve([[0.004, 0.05, s * 0.0275], [0.019, 0.036, s * 0.037], [0.0295, 0.015, s * 0.0352]], 5), (t) => { const r = 0.0085 + 0.0012 * t; return [r, r]; }, 7)),
      rock(P.jitter(blob(P, 0.0112, 0.0092, 0.0112, 0.0328, 0.0086, s * 0.0352, 1), 0.0012, 60 + s)),
      rock(blob(P, 0.0125, 0.0068, 0.0088, 0.0305, 0.0052, s * 0.0135), 70, 0.92),
      ...[-1, 0, 1].map((k): SPart => rock(blob(P, 0.0034, 0.003, 0.0027, 0.0418, 0.0036, s * 0.0135 + k * 0.0052), 70, 0.86)),
    ]),
    // Musgo e neve nos ombros e na cabeça, o pinheirinho e a cauda de tufo.
    { geo: P.jitter(blob(P, 0.017, 0.0042, 0.015, -0.011, 0.0555, 0.011, 1), 0.0016, 71), color: MOSS, soft: 70 },
    { geo: P.jitter(blob(P, 0.012, 0.0036, 0.011, -0.004, 0.051, -0.0185, 1), 0.0014, 72), color: MOSS, soft: 70 },
    { geo: P.jitter(lathe([[0.0128, 0.0745], [0.0105, 0.0782], [0.005, 0.0806], [0, 0.0812]], 8, 0.0095, 0), 0.0012, 73), color: SNOW, soft: 70 },
    { geo: P.jitter(lathe([[0.015, 0.053], [0.0115, 0.0568], [0.005, 0.0588], [0, 0.0592]], 8, -0.016, -0.004), 0.0014, 74), color: SNOW, soft: 70 },
    { geo: P.cyl(0.0011, 0.0014, 0.01, 4, -0.02, 0.057, 0.012), color: '#5c4634' },
    { geo: P.cone(0.0062, 0.011, 6, -0.02, 0.064, 0.012), color: '#3f6a4a' },
    { geo: P.cone(0.0046, 0.01, 6, -0.02, 0.071, 0.012), color: '#4a7a54' },
    rock(tube(curve([[-0.03, 0.02, 0], [-0.042, 0.012, 0.006], [-0.046, 0.005, 0.016], [-0.04, 0.003, 0.024]], 6), 0.0036, 0.0022, 5), 75, 0.9),
    { geo: blob(P, 0.004, 0.0034, 0.004, -0.0385, 0.0036, 0.0262), color: '#3a3436', soft: 70 },
  ]);
}

// ---------------------------------------------------------------- Oriente: cerejeira milenar, lago da carpa, gato da sorte

/**
 * A cerejeira milenar: o tronco grosso e retorcido sobre raízes à mostra, com a corda sagrada e os papéis brancos; os
 * galhos em curva, um deles tão baixo que é escorado por uma forquilha; as nuvens de flor (a instância as tinge) e as
 * pétalas no chão. Diante dela, o torii, a lanterna de pedra e as pedras do caminho.
 */
export function cerejeiraGeometry(P: Prims, trunk: Col): THREE.BufferGeometry {
  const wood = (geo: THREE.BufferGeometry, soft = 60): SPart => ({ geo, color: trunk, soft, grad: [0.7, 1.08, 0, 0.16] });
  const boughs: [V3[], number, number][] = [
    [[[0.008, 0.13, -0.005], [0.05, 0.15, 0], [0.095, 0.165, 0.02], [0.13, 0.16, 0.035]], 0.013, 0.005],
    [[[-0.01, 0.105, 0.006], [-0.05, 0.125, -0.005], [-0.1, 0.15, -0.02], [-0.135, 0.15, -0.03]], 0.013, 0.005],
    [[[0.01, 0.135, -0.006], [0, 0.17, 0.02], [-0.01, 0.2, 0.045], [-0.015, 0.215, 0.07]], 0.011, 0.004],
    [[[0.008, 0.132, -0.006], [0.02, 0.17, -0.03], [0.03, 0.2, -0.06]], 0.011, 0.004],
    [[[-0.016, 0.075, 0.01], [-0.04, 0.086, 0.05], [-0.06, 0.082, 0.09], [-0.07, 0.066, 0.116]], 0.009, 0.004],
  ];
  // A florada: massas com casca de pétalas (as mesmas ferramentas das copas da mata), em três alturas, mais larga que alta. A coroa
  // é clara; a saia, mais funda, desce em cachos na ponta de cada galho. Esfera lisa lia como balão no meio da mata.
  const cloud = (x: number, y: number, z: number, r: number, light: [number, number], tone: string, leaves = 3.4, sy = 0.66): SPart => ({ ...tuft(r, [x, y, z], Math.round(x * 900 + z * 700 + y * 300), 0, { s: [1.2, sy, 1.15], lobes: 0.36, light, leaves }), color: tone, glow: 0.015 });
  const clouds: SPart[] = [
    ...([[0, 0.226, 0.004, 0.088], [0.052, 0.236, -0.03, 0.06], [-0.04, 0.24, 0.044, 0.058]] as const).map(([x, y, z, r]) => cloud(x, y, z, r, [0.86, 1.2], '#ffffff')),
    ...([[0.112, 0.19, 0.03, 0.07], [-0.116, 0.184, -0.026, 0.072], [0.034, 0.196, -0.096, 0.064], [-0.026, 0.198, 0.1, 0.06], [-0.076, 0.206, -0.076, 0.054], [0.09, 0.204, -0.06, 0.052]] as const).map(([x, y, z, r]) => cloud(x, y, z, r, [0.72, 1.12], '#fbeef4')),
    ...([[0.176, 0.152, 0.05, 0.036], [0.158, 0.146, -0.018, 0.032], [-0.18, 0.146, -0.044, 0.038], [-0.162, 0.144, 0.022, 0.032], [0.056, 0.15, -0.152, 0.034], [-0.02, 0.152, -0.142, 0.03], [-0.07, 0.088, 0.12, 0.04], [-0.046, 0.146, 0.142, 0.032], [0.066, 0.156, 0.094, 0.034]] as const).map(([x, y, z, r]) => cloud(x, y, z, r, [0.62, 1], '#f3d3e2', 1.4, 0.95)),
  ];
  const parts: SPart[] = [
    wood(P.jitter(tube(curve([[0, -0.012, 0], [-0.008, 0.03, 0.004], [-0.018, 0.07, 0.01], [-0.006, 0.105, 0.004], [0.01, 0.137, -0.006]], 8), 0.037, 0.019, 9), 0.0045, 21)),
    ...[0.3, 1.5, 2.6, 3.7, 5.1].map((a, i): SPart => wood(tube(curve([[Math.cos(a) * 0.02, 0.022, Math.sin(a) * 0.02], [Math.cos(a) * 0.046, 0.007, Math.sin(a) * 0.046], [Math.cos(a) * (0.07 + (i % 2) * 0.012), -0.007, Math.sin(a) * (0.07 + (i % 2) * 0.012)]], 4), 0.0115, 0.004, 6))),
    ...boughs.map(([path, r0, r1]): SPart => wood(tube(curve(path, 7), r0, r1, 6), 65)),
    // A escora do galho baixo.
    { geo: P.cyl(0.0022, 0.0026, 0.076, 5, -0.058, 0, 0.088), color: '#b79a6a' },
    { geo: P.box(0.014, 0.0026, 0.0034, -0.058, 0.0755, 0.088), color: '#b79a6a' },
    // A corda sagrada (shimenawa) e os papéis.
    { geo: lathe([[0.03, 0.05], [0.0352, 0.0518], [0.0352, 0.0558], [0.03, 0.0576]], 10, -0.013, 0.007), color: '#d9c58a', soft: 60 },
    ...[0.6, 1.5, 2.4].map((a): SPart => ({ geo: P.box(0.0046, 0.0105, 0.001).rotateY(Math.PI / 2 - a).translate(-0.013 + Math.cos(a) * 0.0362, 0.0405, 0.007 + Math.sin(a) * 0.0362), color: '#fbfaf4' })),
    ...clouds,
  ];
  // Pétalas caídas: um tapete ralo em volta do tronco, na cor da copa.
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, d = 0.085 + (i % 4) * 0.03;
    parts.push({ geo: P.cyl(0.0085 - (i % 3) * 0.0018, 0.0085 - (i % 3) * 0.0018, 0.001, 5, Math.cos(a) * d, 0.001, Math.sin(a) * d), color: '#fff', tint: 1, glow: 0.04 });
  }
  parts.push(...place(torii(P), 0.1, 0, 0.125, -0.65), ...place(lantern(P, 1.05), -0.085, 0, 0.14, 0.4));
  for (const [x, z, r] of [[0.085, 0.108, 0.011], [0.066, 0.088, 0.009], [0.05, 0.066, 0.0105]] as const) parts.push({ geo: P.jitter(lathe([[r, -0.004], [r, 0.002], [r * 0.7, 0.0036], [0, 0.004]], 7, x, z), 0.001, 31), color: '#9a9c94', soft: 55 });
  return sculpt(P, parts);
}

/**
 * O lago da Grande Carpa: a bacia de pedras roliças com musgo, a água de jade com as ondas do salto, folhas de
 * nenúfar e as flores de lótus; a carpa dourada em arco no ar, de cauda aberta, com os respingos. Na margem, a bica
 * de bambu que enche o lago, a lanterna baixa e um tufo de íris.
 */
export function lagoCarpaGeometry(P: Prims): THREE.BufferGeometry {
  const GOLD = '#f0b030', RX = 1.12, RZ = 0.9;
  const parts: SPart[] = [
    { geo: lathe([[0.112, -0.03], [0.108, 0.005], [0.1, 0.0085], [0.093, 0.005], [0.093, -0.03]], 18).scale(RX, 1, RZ), color: figureColors ? '#3e4636' : '#6b7458', soft: 60, grad: [0.75, 1.05, -0.01, 0.008] },
    { geo: lathe([[0.097, 0.0066], [0, 0.0066]], 18).scale(RX, 1, RZ), color: figureColors ? '#1f5a62' : '#4f9a9a', glow: 0.1 },
  ];
  // Pedras da margem: tamanhos e tons diferentes, algumas com musgo.
  const N = 15;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (i % 3) * 0.05, r = 0.0125 + ((i * 7) % 5) * 0.0019, x = Math.cos(a) * 0.104 * RX, z = Math.sin(a) * 0.104 * RZ;
    parts.push({ geo: P.jitter(blob(P, r * 1.25, r * 0.72, r, 0, 0, 0, 1).rotateY(-a + i).translate(x, r * 0.3, z), r * 0.14, 40 + i), color: (figureColors ? ['#5c605c', '#6c6e68', '#4c524e'] : ['#8c8f8a', '#9c9e96', '#7b807b'])[i % 3], soft: 62, grad: [0.78, 1.08, 0, 0.016] });
    if (i % 4 === 1) parts.push({ geo: blob(P, r * 0.85, r * 0.2, r * 0.7, x, r * 0.98, z), color: '#6f8f4e', soft: 70 });
  }
  // Nenúfares (a folha com o seu rasgo) e os lótus.
  const pad = (x: number, z: number, r: number, a: number, c: Col): SPart => ({ geo: wedge([[0, 0.0074], [r, 0.0074], [r, 0.0082], [0, 0.0082]], 9, a + 0.3, a + Math.PI * 2 - 0.1).translate(x, 0, z), color: c });
  parts.push(pad(-0.045, -0.035, 0.022, 0.4, '#5f9a5a'), pad(0.058, 0.04, 0.018, 2.2, '#6aa862'), pad(0.03, -0.05, 0.014, 4, '#5a9458'), pad(-0.07, 0.03, 0.013, 1.2, '#74b068'), pad(0.075, -0.012, 0.011, 5.2, '#62a05c'));
  for (const [x, z, s] of [[0.058, 0.04, 1], [-0.07, 0.03, 0.75]] as const) {
    parts.push({ geo: lathe([[0.0016 * s, 0.0084], [0.0062 * s, 0.0112 * s + 0.0084 * (1 - s)], [0.0072 * s, 0.0084 + 0.0072 * s], [0.0048 * s, 0.0084 + 0.0086 * s]], 6, x, z), color: '#f4b6cc' });
    parts.push({ geo: lathe([[0.0012 * s, 0.0088], [0.0036 * s, 0.0084 + 0.005 * s], [0.0026 * s, 0.0084 + 0.0094 * s], [0, 0.0084 + 0.0106 * s]], 6, x, z), color: '#fbe3ec', glow: 0.1 });
  }
  // A carpa no ar, num arco de círculo (centro CX, CY; raio R): a cabeça rombuda já desce, o corpo afina até o
  // pedúnculo e abre na cauda em leque, ainda perto da água. Barriga clara, manchas vermelhas no dorso, nadadeiras e olhos.
  const CX = 0.004, CY = 0.014, CZ = 0.004, R = 0.031, A0 = 2.62, A1 = 0.42;
  const ang = (t: number) => A0 + (A1 - A0) * t;
  const on = (t: number, out = 0, side = 0): V3 => [CX + Math.cos(ang(t)) * (R + out), CY + Math.sin(ang(t)) * (R + out), CZ + side];
  const girth = [[0, 0.0026], [0.1, 0.0036], [0.3, 0.0068], [0.55, 0.0092], [0.76, 0.0096], [0.9, 0.0084], [0.97, 0.0062], [1, 0.0034]] as const;
  const body = (out: number, k: number, wide: number) => sweep(Array.from({ length: 15 }, (_, i) => on(i / 14, out)), (t) => { const r = along(girth, t) * k; return [r * wide, r]; }, 9);
  // Gira a forma (feita com o comprimento em x e a altura em y) para a tangente do arco no ponto t.
  const ride = (g: THREE.BufferGeometry, t: number, out = 0, side = 0, rx = 0, lean = 0) => { const [x, y, z] = on(t, out, side); return g.rotateX(rx).rotateZ(ang(t) - Math.PI / 2 + lean).translate(x, y, z); };
  parts.push(
    { geo: body(0, 1, 0.74), color: GOLD, glow: 0.45, soft: 75, grad: [0.92, 1.1, 0.02, 0.055] },
    { geo: body(-0.0028, 0.86, 0.7), color: '#fbe9c4', glow: 0.35, soft: 75 },
    // A cauda em leque (dois lobos) e a nadadeira do dorso.
    ...[0.5, -0.5].map((k): SPart => ({ geo: ride(P.cone(0.0085, 0.02, 5).scale(1, 1, 0.14).rotateZ(-Math.PI / 2).translate(-0.02, 0, 0), 0.02, 0, 0, 0, k), color: '#ee8a2c', glow: 0.4 })),
    { geo: ride(blob(P, 0.0105, 0.0052, 0.001, 0, 0, 0), 0.5, 0.0098), color: '#ee8a2c', glow: 0.4, soft: 60 },
  );
  for (const s of [1, -1]) {
    // Nadadeiras do peito, abertas para os lados, e os olhos.
    parts.push({ geo: ride(blob(P, 0.0072, 0.0009, 0.0036, -0.005, 0, 0), 0.8, -0.006, s * 0.0085), color: '#ee8a2c', glow: 0.4 });
    parts.push({ geo: blob(P, 0.0015, 0.0015, 0.0009, ...on(0.93, 0.002, s * 0.0052)), color: '#fbfaf0' });
    parts.push({ geo: blob(P, 0.0009, 0.0009, 0.0007, ...on(0.935, 0.002, s * 0.0058)), color: '#20160e' });
  }
  for (const [t, w] of [[0.34, 0.0056], [0.6, 0.0068], [0.82, 0.0048]] as const) parts.push({ geo: ride(blob(P, w * 1.25, 0.002, w * 0.9, 0, 0, 0), t, along(girth, t) - 0.0012), color: '#e04a26', glow: 0.4, soft: 70 });
  // Respingos onde ela saiu da água e as ondas.
  const [sx, , sz] = on(0, 0);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    parts.push({ geo: blob(P, 0.0022, 0.003, 0.0022, sx + Math.cos(a) * 0.013, 0.011 + (i % 3) * 0.006, sz + Math.sin(a) * 0.013), color: '#dff4f4', glow: 0.5, soft: 70 });
  }
  for (const [r, w] of [[0.014, 0.0016], [0.025, 0.0013], [0.036, 0.001]] as const) parts.push({ geo: wedge([[r, 0.0068], [r, 0.0076], [r + w, 0.0076], [r + w, 0.0068]], 14, 0, Math.PI * 2, [false, false]).translate(sx, 0, sz), color: '#cfeeee', glow: 0.2 });
  // A bica de bambu, a lanterna baixa e o tufo de íris.
  parts.push(
    { geo: lathe([[0.0034, 0], [0.0032, 0.034]], 6, 0.108, -0.058), color: '#7fa04a', soft: 50 },
    { geo: tube([[0.115, 0.027, -0.064], [0.092, 0.0235, -0.045]], 0.0026, 0.0024, 6), color: '#8fb056', soft: 50 },
    { geo: tube([[0.092, 0.0225, -0.045], [0.09, 0.014, -0.0435], [0.089, 0.007, -0.043]], 0.0008, 0.0011, 4), color: '#cfeeee', glow: 0.4 },
    ...place(lantern(P, 0.8), -0.105, 0.004, -0.062, 0.5),
  );
  for (let i = 0; i < 6; i++) {
    const x = -0.02 + (i % 3) * 0.011, z = 0.103 + (i % 2) * 0.008, h = 0.026 + (i % 3) * 0.008;
    parts.push({ geo: tube([[x, 0.004, z], [x + (i - 2.5) * 0.0016, h, z + 0.003]], 0.0012, 0.0004, 4), color: '#4f8a4a' });
    if (i % 2) parts.push({ geo: blob(P, 0.003, 0.0036, 0.003, x + (i - 2.5) * 0.0016, h + 0.002, z + 0.003), color: '#7a5ac8', soft: 60 });
  }
  return sculpt(P, parts);
}

/**
 * O gato da sorte: o maneki-neko de cerâmica (a instância tinge o corpo), malhado, de coleira vermelha com o guizo, a
 * pata erguida que acena e a moeda de ouro na outra. Mora num santuário pequeno de pilares vermelhos e telhado de
 * beiral erguido, sobre dois degraus de pedra, com duas lanternas de papel e a caixa das oferendas. Olha para +x.
 */
export function gatoSorteGeometry(P: Prims): THREE.BufferGeometry {
  const RED = '#c8402e', GOLD = '#e8b43a', INK = '#2a2624';
  const cer = (geo: THREE.BufferGeometry, soft = 74): SPart => ({ geo, color: '#fff', tint: 1, soft, grad: [0.86, 1.08, 0.024, 0.09] });
  return sculpt(P, [
    { geo: block(0.094, 0.07, 0.084, 0.003, 0, -0.058, 0), color: '#8a8478', grad: [0.72, 1, -0.02, 0.012] },
    { geo: block(0.062, 0.012, 0.054, 0.002, -0.006, 0.012, 0), color: '#a8a296' },
    // O santuário: pilares, travessas, o telhado de quatro águas com o beiral erguido e a esfera dourada.
    ...[-0.037, 0.037].flatMap((x) => [-0.031, 0.031].map((z): SPart => ({ geo: lathe([[0.0042, 0.012], [0.0036, 0.112]], 6, x, z), color: RED, soft: 60, grad: [0.82, 1.05, 0.012, 0.112] }))),
    ...[-0.031, 0.031].map((z): SPart => ({ geo: P.box(0.084, 0.0044, 0.0044, 0, 0.1, z), color: RED })),
    ...[-0.037, 0.037].map((x): SPart => ({ geo: P.box(0.0044, 0.0044, 0.07, x, 0.105, 0), color: RED })),
    { geo: lathe([[0.076, 0.11], [0.074, 0.1125], [0.05, 0.117], [0.028, 0.128], [0.011, 0.143], [0, 0.147]], 4).rotateY(Math.PI / 4).scale(1, 1, 0.88), color: '#3f4650', grad: [0.82, 1.12, 0.11, 0.147] },
    { geo: blob(P, 0.0052, 0.006, 0.0052, 0, 0.151, 0, 1), color: GOLD, glow: 0.35, soft: 75 },
    ...[-0.02, 0.02].flatMap((z): SPart[] => [
      { geo: P.box(0.0008, 0.008, 0.0008, 0.0385, 0.092, z), color: INK },
      { geo: blob(P, 0.005, 0.0064, 0.005, 0.0385, 0.086, z, 1), color: '#e8442a', glow: 0.8, soft: 75 },
    ]),
    { geo: block(0.012, 0.009, 0.026, 0.001, 0.036, 0.012, 0), color: '#6e5238' },
    // O gato: corpo de pera, cabeça larga, orelhas, as manchas, a coleira com o guizo, a pata que acena e a moeda.
    cer(lathe([[0.0125, 0.024], [0.0156, 0.03], [0.0166, 0.04], [0.014, 0.052], [0.0105, 0.06]], 10, -0.006, 0)),
    cer(blob(P, 0.0135, 0.012, 0.0146, -0.004, 0.071, 0, 1), 78),
    ...[1, -1].flatMap((s): SPart[] => [
      cer(P.cone(0.0046, 0.0082, 4, -0.006, 0.0795, s * 0.0086), 30),
      { geo: P.cone(0.0026, 0.0054, 3, -0.0044, 0.0802, s * 0.0086), color: '#e2604a' },
      { geo: blob(P, 0.001, 0.0022, 0.0016, 0.0088, 0.0735, s * 0.005), color: INK },
      cer(blob(P, 0.0052, 0.0036, 0.0046, 0.006, 0.0268, s * 0.007)),
    ]),
    { geo: blob(P, 0.0012, 0.001, 0.0016, 0.0096, 0.0702, 0), color: '#e2604a' },
    { geo: blob(P, 0.0056, 0.0048, 0.0062, -0.0075, 0.0782, 0.0072), color: '#e8902a', soft: 70 },
    { geo: blob(P, 0.0066, 0.0075, 0.0056, -0.0165, 0.045, -0.0085), color: INK, soft: 70 },
    { geo: lathe([[0.0108, 0.0584], [0.0124, 0.06], [0.0108, 0.0616]], 9, -0.0055, 0), color: RED, soft: 60 },
    { geo: blob(P, 0.003, 0.003, 0.003, 0.0068, 0.0576, 0, 1), color: GOLD, glow: 0.5, soft: 75 },
    cer(tube(curve([[0, 0.052, 0.013], [0.005, 0.066, 0.017], [0.006, 0.08, 0.0162]], 4), 0.0046, 0.0042, 6)),
    cer(blob(P, 0.0052, 0.0044, 0.0046, 0.0092, 0.0838, 0.016)),
    cer(tube([[0, 0.05, -0.012], [0.0065, 0.041, -0.009]], 0.0042, 0.004, 6)),
    { geo: blob(P, 0.0016, 0.0086, 0.0056, 0.0108, 0.04, -0.005), color: GOLD, glow: 0.4, soft: 60 },
  ]);
}

// ---------------------------------------------------------------- Holanda: o queijo gigante e o menino do dique

/**
 * O queijo do tamanho de uma casa: a roda de casca dourada e cera vermelha que escorre pelos lados, com uma fatia
 * tirada (a massa clara e os furos à mostra) e a fatia pousada ao lado; a escada de quem subiu nela, a faca de duas
 * alças e a bandeirinha no alto, e dois ratos de olho na fatia.
 */
export function queijoGeometry(P: Prims): THREE.BufferGeometry {
  const RIND = '#e6ac2c', WAX = '#c8261c', PASTE = '#f8e08a', WOOD = '#8a6a44', CUT = 0.42;
  const wheel = (a0: number, a1: number, seg: number): SPart[] => [
    { geo: wedge([[0, 0], [0.05, 0], [0.058, 0.004], [0.062, 0.014], [0.0628, 0.028], [0.062, 0.042], [0.058, 0.0518], [0.05, 0.0562], [0, 0.0562]], seg, a0, a1, [false, false]), color: RIND, soft: 50, grad: [0.74, 1.1, 0, 0.056] },
    { geo: wedge([[0, 0.0006], [0.049, 0.0006], [0.0568, 0.0045], [0.0608, 0.014], [0.0608, 0.041], [0.0572, 0.05], [0.049, 0.055], [0, 0.055]], seg, a0, a1), color: PASTE, grad: [0.9, 1.05, 0, 0.055] },
  ];
  const hole = (a: number, r: number, y: number, s: number): SPart => ({ geo: P.ico(1, 0).scale(s, s, 0.0007).rotateY(-a).translate(r * Math.cos(a), y, r * Math.sin(a)), color: '#d2a534' });
  const holes: [number, number, number][] = [[0.02, 0.02, 0.0042], [0.04, 0.037, 0.0036], [0.046, 0.014, 0.003], [0.03, 0.0445, 0.0026], [0.012, 0.04, 0.003], [0.033, 0.0265, 0.0022]];
  const mouse = (x: number, z: number, ry: number): SPart[] => place([
    { geo: blob(P, 0.005, 0.0034, 0.0034, 0, 0.0034, 0), color: '#8d8780', soft: 72 },
    { geo: blob(P, 0.0028, 0.0024, 0.0024, 0.0052, 0.0044, 0), color: '#8d8780', soft: 72 },
    ...[0.0018, -0.0018].map((ez): SPart => ({ geo: blob(P, 0.0006, 0.0016, 0.0015, 0.0044, 0.0068, ez), color: '#e3a9a4' })),
    { geo: tube(curve([[-0.0046, 0.003, 0], [-0.009, 0.0016, 0.002], [-0.012, 0.0014, -0.002]], 4), 0.0005, 0.0003, 3), color: '#c99a94' },
  ], x, 0, z, ry);
  return sculpt(P, [
    ...wheel(CUT, Math.PI * 2 - CUT, 16),
    ...[CUT, Math.PI * 2 - CUT].flatMap((a) => holes.map(([r, y, s]) => hole(a, r, y, s))),
    // O selo de cera vermelha no alto (o rasgo dele acompanha a fatia) e a faixa do rótulo.
    { geo: wedge([[0, 0.0564], [0.03, 0.0564], [0.03, 0.0574], [0, 0.0574]], 12, CUT, Math.PI * 2 - CUT), color: WAX },
    { geo: wedge([[0, 0.0576], [0.019, 0.0576], [0.019, 0.0582], [0, 0.0582]], 12, CUT, Math.PI * 2 - CUT), color: '#f6efdc' },
    // A fatia tirada, pousada ao lado.
    ...place(wheel(-0.3, 0.3, 4), 0.034, 0, 0.03, -0.5),
    // A escada, a faca de duas alças cravada no alto e a bandeirinha.
    ...[0.006, -0.006].map((z): SPart => ({ geo: P.strut([-0.094, 0, z - 0.03], [-0.06, 0.058, z - 0.02], 0.0026), color: WOOD })),
    ...[0.15, 0.32, 0.49, 0.66, 0.83].map((t): SPart => ({ geo: P.box(0.0018, 0.0018, 0.0125, -0.094 + 0.034 * t, 0.058 * t, -0.03 + 0.01 * t), color: WOOD })),
    { geo: at(P.box(0.03, 0.012, 0.0012), -0.01, 0.0545, 0.018, 0, 0.5), color: '#c9d3d8' },
    ...[-1, 1].map((s): SPart => ({ geo: P.cyl(0.0018, 0.0018, 0.009, 5).translate(-0.01 + s * 0.0138, 0.0655, 0.018 - s * 0.0075), color: WOOD })),
    { geo: P.cyl(0.0008, 0.0008, 0.03, 4, 0.012, 0.056, -0.02), color: WOOD },
    ...(['#c8261c', '#f4f1ea', '#2c5a9c'] as const).map((c, i): SPart => ({ geo: P.box(0.014, 0.0028, 0.0008, 0.0194, 0.0832 - i * 0.0028, -0.02), color: c })),
    ...mouse(0.066, 0.056, 2.4), ...mouse(0.082, 0.02, 3.4),
  ]);
}

/**
 * O menino do dique: um trecho do dique de terra coberto de capim, com o remendo de pedras onde a água vazava; o
 * menino de barrete azul, casaco vermelho e tamancos se debruça com o dedo no buraco e a outra mão apoiada no talude.
 * Um fio d'água ainda escorre até a poça; ao pé dele, a lanterna da vigília, que acende à noite.
 */
export function meninoDiqueGeometry(P: Prims): THREE.BufferGeometry {
  const SKIN = '#e8bfa0', RED = '#c0392b';
  const bump = (x: number) => 0.0035 * Math.sin(x * 42 + 0.6);
  const xs = [-0.078, -0.047, -0.016, 0.016, 0.047, 0.078];
  const sec = (x: number, pts: readonly (readonly [number, number])[]): V3[] => pts.map(([z, y]) => [x, y > 0.03 ? y + bump(x) : y, z]);
  // Talude da frente: a face sobe de z = 0,038 no chão a 0,023 na altura 0,04.
  const slopeZ = (y: number) => 0.038 - 0.375 * y;
  const stoneAt = (x: number, y: number, w: number, i: number): SPart => ({ geo: P.jitter(at(block(w, 0.0092, 0.0046, 0.0012), x, y, slopeZ(y) - 0.0012, -0.36), 0.0006, 80 + i), color: ['#6f6b68', '#7b7672', '#64605e'][i % 3], soft: 40 });
  const boy: SPart[] = [
    ...[1, -1].flatMap((s): SPart[] => [
      { geo: blob(P, 0.003, 0.0022, 0.005, s * 0.0042, 0.0022, -0.001), color: '#e8c860', soft: 70 },
      { geo: tube([[s * 0.004, 0.0035, 0], [s * 0.0042, 0.012, 0.001], [s * 0.0036, 0.022, 0.0015]], 0.0028, 0.0032, 5), color: '#3a5a8a', soft: 70 },
    ]),
    { geo: at(lathe([[0.006, 0], [0.0066, 0.0065], [0.0058, 0.0155], [0.0034, 0.0193]], 8), 0, 0.0205, 0.0015, -0.3), color: RED, soft: 70, grad: [0.86, 1.08, 0.02, 0.04] },
    { geo: blob(P, 0.005, 0.0054, 0.005, 0, 0.0445, -0.0062, 1), color: SKIN, soft: 78 },
    { geo: blob(P, 0.0052, 0.003, 0.0048, 0, 0.0452, -0.004), color: '#e3c36a', soft: 70 },
    { geo: lathe([[0.0054, 0.0468], [0.0049, 0.0506], [0.002, 0.0536], [0, 0.0542]], 7, 0, -0.0062), color: '#2f4a7a', soft: 65 },
    { geo: blob(P, 0.0036, 0.0008, 0.003, 0, 0.0472, -0.0112), color: '#2f4a7a' },
    // O braço que tapa o buraco e o que se apoia no talude.
    { geo: tube(curve([[0.0052, 0.0365, -0.004], [0.0075, 0.03, -0.011], [0.0088, 0.0222, -0.0185]], 3), 0.0019, 0.0016, 5), color: RED, soft: 70 },
    { geo: blob(P, 0.0018, 0.0018, 0.0018, 0.009, 0.021, -0.0196), color: SKIN },
    { geo: tube(curve([[-0.0052, 0.0365, -0.004], [-0.008, 0.037, -0.015], [-0.0075, 0.037, -0.029]], 3), 0.0019, 0.0016, 5), color: RED, soft: 70 },
    { geo: blob(P, 0.0018, 0.0018, 0.0018, -0.0075, 0.037, -0.0302), color: SKIN },
  ];
  // O menino fica do lado da terra (-x) e as costas do dique olham para +x: na margem, o kit vira +x para a água.
  return sculpt(P, [
    { geo: loft(xs.map((x) => sec(x, [[-0.044, -0.03], [-0.038, 0], [-0.023, 0.04], [-0.012, 0.05], [0.012, 0.05], [0.023, 0.04], [0.038, 0], [0.044, -0.03]]))), color: '#7c6a54', soft: 40, grad: [0.72, 1.05, -0.01, 0.05] },
    { geo: loft(xs.map((x) => sec(x * 1.004, [[-0.0398, 0.0005], [-0.0248, 0.0412], [-0.0126, 0.052], [0.0126, 0.052], [0.0242, 0.0405], [0.0268, 0.034]]))), color: '#6f9a4a', soft: 50, grad: [0.86, 1.1, 0, 0.052] },
    // O remendo de pedras, o buraco, o fio d'água e a poça.
    ...[0.004, 0.0142, 0.0244].flatMap((y, r) => [-0.0135, 0, 0.0135].map((x, c): SPart => stoneAt(x + (r % 2) * 0.0066 - 0.0033, y, 0.0125, r * 3 + c))),
    { geo: blob(P, 0.003, 0.003, 0.0012, 0.002, 0.0205, slopeZ(0.0205) + 0.0036), color: '#1e1a16' },
    { geo: tube([[0.002, 0.018, slopeZ(0.018) + 0.0038], [0.0026, 0.008, slopeZ(0.008) + 0.004], [0.003, 0.0006, 0.045]], 0.0009, 0.0011, 4), color: '#9fd0ef', glow: 0.4 },
    { geo: lathe([[0.0115, 0.0005], [0.009, 0.0014], [0, 0.0016]], 9, 0.004, 0.052).scale(1.2, 1, 0.8), color: '#8fc4e6', glow: 0.3 },
    ...place(boy, -0.007, 0, 0.055),
    // A lanterna da vigília e o capim alto no coroamento.
    { geo: lathe([[0.003, 0], [0.003, 0.0016], [0.0022, 0.002]], 6, 0.014, 0.062), color: '#3a3430' },
    { geo: P.box(0.0036, 0.005, 0.0036, 0.014, 0.002, 0.062), color: '#ffd98a', glow: 0.9 },
    { geo: lathe([[0.0034, 0.007], [0.0012, 0.0092], [0, 0.0096]], 6, 0.014, 0.062), color: '#3a3430' },
    ...([[-0.06, 0.004, 0.012], [-0.035, -0.006, 0.01], [0.03, 0.006, 0.013], [0.058, -0.004, 0.011], [0.066, 0.008, 0.009], [-0.012, -0.008, 0.012]] as const).flatMap(([x, z, h]) => [-1, 0, 1].map((k): SPart => ({ geo: tube([[x + k * 0.002, 0.05 + bump(x), z], [x + k * 0.0045, 0.05 + bump(x) + h, z + k * 0.001]], 0.001, 0.0003, 3), color: '#86b055' }))),
  ]).rotateY(-Math.PI / 2);
}
