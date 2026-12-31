import * as THREE from 'three/webgpu';
import type { Prims } from '../inverno';
import { bench, IRON, PALE, tone, type OficioColors } from '../oficios';
import { block, lathe, loft, secY, tube, type V3 } from '../escultura';
import { prism } from '../cidade';

// Os sítios que todo tema tem (`site:relic` e `site:lookout`), esculpidos com as cores do lugar: a madeira, a pedra e o telhado
// vêm do tema, o desenho é um só. Frente em +x, pé em y = 0, planta dentro de um raio de 0,13.

const GOLD = '#e2b13c', GEMS = ['#b8323a', '#2f63a8', '#3d8a5c'];
const Q = Math.PI / 2;

/**
 * Relicário: a arca dourada em forma de casa, com o telhado de escamas, a cumeeira rendada e as pedras engastadas, sobre um
 * pedestal de pedra torneado. Dois degraus gastos no pé, o musgo nas juntas e quatro lamparinas acesas nos cantos.
 */
export function relicGeometry(P: Prims, c: OficioColors): THREE.BufferGeometry {
  const { add, done } = bench(P), S = c.stone;
  // Degraus: blocos soltos, cada um com o seu tom e a sua altura, em vez de uma laje lisa.
  for (const [r, y, h, n] of [[0.078, 0, 0.013, 10], [0.056, 0.012, 0.013, 8]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = (2 * Math.PI * r) / n;
    add(block(r * 0.62, h * (0.94 + ((i * 7) % 5) * 0.03), w * 0.95, 0.003, r * 0.69, y, 0).rotateY(a), tone(S, 0.86 + ((i * 3) % 4) * 0.06));
  }
  for (const [a, r, k] of [[0.5, 0.071, 1], [2.7, 0.073, 0.8], [4.4, 0.07, 1.1]] as const) add(P.ico(0.0085 * k, 0).scale(1.3, 0.4, 1).translate(Math.cos(a) * r, 0.013, Math.sin(a) * r), '#6a8a4a', { soft: 60 });
  // Pedestal: base, garganta e mesa, de um torno só; o anel de folhas no colo.
  add(lathe([[0.034, 0.024], [0.034, 0.03], [0.026, 0.035], [0.0205, 0.046], [0.0195, 0.066], [0.024, 0.076], [0.033, 0.081], [0.034, 0.088], [0, 0.088]], 12), S, { soft: 38, grad: [0.8, 1.1, 0.024, 0.088] });
  for (let i = 0; i < 8; i++) add(P.cone(0.005, 0.013, 4).scale(1, 1, 0.5).rotateZ(-0.35).translate(0.0215, 0.064, 0).rotateY((i / 8) * Math.PI * 2), tone(S, 1.08));
  // A arca: caixa com a moldura do pé e da cimalha, o telhado de duas águas em fiadas e a cumeeira de contas.
  const Y = 0.088, W = 0.03, L = 0.052, H = 0.024;
  add(block(W + 0.008, 0.005, L + 0.008, 0.0015, 0, Y, 0), tone(GOLD, 0.82));
  add(P.box(W, H, L, 0, Y + 0.005, 0), GOLD, { glow: 0.22, grad: [0.84, 1.06, Y, Y + H] });
  add(block(W + 0.006, 0.004, L + 0.006, 0.0012, 0, Y + H + 0.004, 0), tone(GOLD, 1.12), { glow: 0.22 });
  for (const [k, w, y0] of [[0.86, 0.04, 0], [1.02, 0.03, 0.0088], [1.2, 0.0195, 0.018]] as const) add(prism(w, 0.0265 * (w / 0.04), L + 0.004 - y0 * 0.2, Y + H + 0.008 + y0, 0, 0, false), tone(GOLD, k), { glow: 0.22 });
  for (let i = -2; i <= 2; i++) add(P.oct(i ? 0.0032 : 0.0052).translate(0, Y + H + (i ? 0.0395 : 0.042), i * 0.0118), i ? tone(GOLD, 1.2) : '#ffe9a8', { glow: i ? 0.3 : 0.85 });
  // Arcos cegos com as pedras nas duas faces compridas e uma pedra grande em cada empena.
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      add(new THREE.CircleGeometry(0.0066, 8).scale(1, 1.35, 1).rotateY(s * Q).translate(s * (W / 2 + 0.0006), Y + 0.0165, i * 0.0166), tone(GOLD, 0.6));
      add(P.oct(0.0036).scale(0.7, 1.2, 1).translate(s * (W / 2 + 0.001), Y + 0.0165, i * 0.0166), GEMS[(i + 4) % 3], { glow: 0.3 });
    }
    add(P.oct(0.005).scale(1, 1.25, 0.6).translate(0, Y + 0.018, s * (L / 2 + 0.001)), GEMS[s > 0 ? 0 : 1], { glow: 0.35 });
  }
  // Lamparinas de barro nos cantos do degrau de cima.
  for (let i = 0; i < 4; i++) {
    const a = 0.6 + i * Q, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05;
    add(lathe([[0.0042, 0.0245], [0.0064, 0.029], [0.0045, 0.0325], [0, 0.0315]], 6, x, z), '#a5653c', { soft: 50 });
    add(P.cone(0.0026, 0.009, 5, x, 0.032, z), '#ffb84a', { glow: 0.85 });
  }
  return done();
}

/**
 * Mirante: a torre de vigia de madeira, com os pés em sapatas de pedra, os paus inclinados travados em X, a escada de mão, o
 * piso de tábuas com guarda-corpo, o telhado de quatro águas com a barriga do beiral e a lanterna acesa sob ele.
 */
export function lookoutGeometry(P: Prims, c: OficioColors): THREE.BufferGeometry {
  const { add, done } = bench(P), W = c.wood, FLOOR = 0.25, B = 0.06, T = 0.036;
  const at = (y: number, sx: number, sz: number): V3 => { const r = B + ((T - B) * y) / FLOOR; return [sx * r, y, sz * r]; };
  const bar = (a: V3, b: V3, r: number, k = 1) => add(tube([a, b], r, r * 0.92, 5, [false, false]), tone(W, k), { soft: 80 });
  const corner = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
  corner.forEach(([sx, sz], i) => {
    const [x, , z] = at(0, sx, sz), [mx, mz] = corner[(i + 1) % 4];
    add(P.jitter(block(0.025, 0.014, 0.025, 0.005), 0.0016, 40 + i).rotateY(i * 0.7).translate(x, 0, z), tone(c.stone, 0.9 + i * 0.05));
    bar(at(0.008, sx, sz), [sx * T, FLOOR + 0.062, sz * T], 0.0052);
    // Cada face: a travessa e o X de cada andar, em tons desencontrados.
    for (const [y0, y1] of [[0.02, 0.09], [0.096, 0.163], [0.169, 0.232]] as const) {
      bar(at(y1, sx, sz), at(y1, mx, mz), 0.0032, 0.9);
      bar(at(y0, sx, sz), at(y1 - 0.004, mx, mz), 0.0026, 1.16);
      bar(at(y0, mx, mz), at(y1 - 0.004, sx, sz), 0.0026, 1.06);
    }
  });
  // Piso: vigas, tábuas com pontas desencontradas e o alçapão da escada (falta a tábua do meio, na frente).
  for (const s of [-1, 1]) add(P.box(0.112, 0.006, 0.006, 0, FLOOR - 0.006, s * 0.034), tone(W, 0.8));
  for (let i = 0; i < 8; i++) {
    const cut = i === 3 || i === 4 ? 0.026 : 0;
    add(P.box(0.106 + ((i * 5) % 3) * 0.004 - cut, 0.005, 0.0122, -cut / 2, FLOOR, -0.0455 + i * 0.013), tone(PALE, 0.62 + ((i * 3) % 4) * 0.07));
  }
  // Guarda-corpo: balaústres, corrimão e a trave do meio; aberto na boca da escada.
  const R = 0.0485, G = FLOOR + 0.005;
  for (let f = 0; f < 4; f++) {
    const turn = (g: THREE.BufferGeometry) => g.rotateY(f * Q);
    for (const [y, h] of [[0.029, 0.004], [0.015, 0.0028]] as const) if (f) add(turn(P.box(0.0036, h, R * 2, R, G + y, 0)), tone(W, 1.12)); else for (const s of [-1, 1]) add(P.box(0.0036, h, R - 0.013, R, G + y, s * (R + 0.013) / 2), tone(W, 1.12));
    for (const u of f ? [-1, -0.5, 0, 0.5] : [-1, -0.27, 0.27]) add(turn(P.box(0.0042, 0.03, 0.0042, R, G, u * R)), tone(W, 0.96));
  }
  // Escada de mão, da frente até o alçapão.
  for (const s of [-1, 1]) bar([0.106, 0, s * 0.0095], [0.047, FLOOR + 0.03, s * 0.0095], 0.0026, 1.2);
  for (let i = 1; i < 12; i++) { const t = i / 12.4; add(P.box(0.0028, 0.0028, 0.019, 0.106 - 0.059 * t, (FLOOR + 0.03) * t, 0), tone(PALE, 0.8)); }
  // Telhado: quatro águas com a barriga do beiral, em três fiadas, o forro escuro e o pináculo.
  const Y = FLOOR + 0.06, eave = (y: number, r: number) => secY(y, r, r, 4, 2).map(([x, h, z]) => [(x - z) * Math.SQRT1_2, h, (x + z) * Math.SQRT1_2] as V3);
  add(loft([eave(Y - 0.001, 0.088), eave(Y, 0.092)], [true, false]), tone(W, 0.6));
  ([[0.094, 0, 0.066, 0.017], [0.071, 0.0155, 0.045, 0.035], [0.05, 0.0335, 0.006, 0.066]] as const).forEach(([r0, y0, r1, y1], i) => add(loft([eave(Y + y0 - 0.0025, r0 * 0.985), eave(Y + y0, r0), eave(Y + y1, r1)], [false, true]), tone(c.roof, 0.92 + i * 0.08), { grad: [0.86, 1.08, Y + y0, Y + y1] }));
  for (const [sx, sz] of corner) add(tube([[sx * 0.0655, Y + 0.001, sz * 0.0655], [sx * 0.046, Y + 0.018, sz * 0.046], [sx * 0.031, Y + 0.036, sz * 0.031], [sx * 0.003, Y + 0.068, sz * 0.003]], 0.0028, 0.0024, 4, [true, false]), tone(c.roof, 0.72));
  add(lathe([[0.006, Y + 0.063], [0.0035, Y + 0.071], [0.0052, Y + 0.077], [0, Y + 0.09]], 6), IRON, { soft: 50 });
  // Lanterna pendurada, que se vê sob o beiral e acende à noite.
  add(P.box(0.0014, 0.012, 0.0014, 0, Y - 0.012, 0), IRON);
  add(P.box(0.0115, 0.0135, 0.0115, 0, Y - 0.0265, 0), c.win, { glow: 1 });
  for (const y of [-0.0285, -0.0135]) add(P.box(0.014, 0.0024, 0.014, 0, Y + y, 0), IRON);
  return done();
}
