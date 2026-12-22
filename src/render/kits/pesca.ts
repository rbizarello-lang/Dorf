import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { loft, sculpt, tube, type SPart, type V3 } from './escultura';
import { prism } from './cidade';

// A pesca no gelo do Inverno (`crop.style: 'icefield'`): a tenda de varas, a cabana de pesca sobre patins e o buraco com a lida em
// volta. A cor da instância tinge a lona e a tábua (cores das casas do tema). Origem no gelo, frente (porta) em +z.

type Col = THREE.ColorRepresentation;
const POLE = '#5a4636', DARK = '#2a2018', SNOW = '#f4faff', EMBER = '#d9853a', ROPE = '#c9b48a', WATER = '#06202f';
const COD = ['#d8ccb2', '#c2b294', '#e6dcc6', '#b3a184'];

type Add = (geo: THREE.BufferGeometry, color: Col, extra?: Partial<SPart>) => void;
function bench(P: Prims) {
  const parts: SPart[] = [];
  const add: Add = (geo, color, extra = {}) => { parts.push({ geo, color, ...extra }); };
  return { add, done: () => sculpt(P, parts) };
}

/** Triângulos soltos, para os panos e os peixes. */
function tris(v: V3[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  g.computeVertexNormals();
  return g;
}

/** Peixe de `len`, com o focinho na origem e o rabo para -y: corpo chato em losango e a cauda aberta. */
function fish(len: number) {
  const w = len * 0.17, t = len * 0.09, m = -len * 0.36, e = -len * 0.82, n: V3 = [0, 0, 0], s: V3 = [0, e, 0];
  const L: V3 = [0, m, -w], R: V3 = [0, m, w], F: V3 = [t, m, 0], B: V3 = [-t, m, 0], a: V3 = [0, -len, -w * 0.9], b: V3 = [0, -len, w * 0.9];
  return tris([n, F, R, n, L, F, n, R, B, n, B, L, s, R, F, s, F, L, s, B, R, s, L, B, s, a, b, s, b, a]);
}

/** Neve batida em volta de um pé redondo: um cordão baixo de contorno solto. */
function drift(P: Prims, r: number, sx: number, sz: number, seed: number) {
  return P.jitter(P.cyl(r * 0.9, r, 0.007, 12), 0.006, seed).scale(sx, 1, sz);
}

/** Varal de bacalhau: dois cavaletes, as varas e os peixes pendurados pela cauda, de tamanhos desencontrados. */
function rack(add: Add, P: Prims, x: number, z: number, len: number) {
  const h = 0.072, half = len / 2;
  for (const s of [-1, 1]) for (const k of [-1, 1]) add(P.strut([x + k * 0.02, 0, z + s * half], [x - k * 0.004, h + 0.006, z + s * half], 0.0036), POLE);
  for (const [dx, y] of [[0, h], [0.0095, h * 0.8], [-0.0095, h * 0.8]] as const) {
    add(P.strut([x + dx, y, z - half - 0.008], [x + dx, y, z + half + 0.008], 0.003), POLE);
    const n = dx ? 5 : 6;
    for (let i = 0; i < n; i++) {
      const k = i * 5 + (dx > 0 ? 1 : dx < 0 ? 3 : 0), l = 0.027 + (k % 3) * 0.004;
      add(fish(l).rotateY((k % 5) * 0.22 - 0.4).translate(x + dx, y, z - half + ((i + 0.5) / n) * len), COD[k % 4]);
    }
  }
}

/** Trenó de carga: patins que sobem na frente (+z), as travessas, o caixote de peixe e o fardo amarrado. */
function sled(add: Add, P: Prims, x: number, z: number, yaw: number) {
  const put = (g: THREE.BufferGeometry) => g.rotateY(yaw).translate(x, 0, z);
  for (const s of [-1, 1]) {
    const rx = s * 0.0135;
    add(put(tube([[rx, 0.003, -0.036], [rx, 0.003, 0.02], [rx, 0.008, 0.033], [rx, 0.02, 0.04]], 0.0022, 0.0018, 4)), POLE);
    for (const pz of [-0.024, 0.012]) add(put(P.box(0.003, 0.01, 0.003, rx, 0.003, pz)), POLE);
  }
  for (let i = 0; i < 4; i++) add(put(P.box(0.032, 0.0025, 0.0105, 0, 0.012, -0.028 + i * 0.0135)), i % 2 ? '#8a6a48' : '#7a5c3e');
  add(put(P.strut([-0.0135, 0.02, 0.04], [0.0135, 0.02, 0.04], 0.0024)), POLE);
  add(put(P.box(0.024, 0.012, 0.02, 0, 0.0145, -0.02)), '#a07c50');
  for (let i = 0; i < 3; i++) add(put(fish(0.021).rotateX(Math.PI / 2).rotateY(0.3 - i * 0.3).translate(-0.006 + i * 0.006, 0.028, -0.029)), COD[(i + 1) % 4]);
  add(put(P.jitter(P.ico(0.0105, 1), 0.001, 41).scale(1.05, 0.72, 0.9).translate(0, 0.021, 0.006)), '#6f7f8c', { soft: 60 });
  add(put(P.box(0.0235, 0.0015, 0.002, 0, 0.0285, 0.006)), ROPE);
}

/** Tenda de varas (lavvu): a lona cede entre as varas, a porta fica aberta com a brasa dentro e a fumaça sai entre as pontas cruzadas. */
export function iceCampGeometry(P: Prims): THREE.BufferGeometry {
  const { add, done } = bench(P);
  const N = 9, R = 0.071, TOP = 0.134;
  // Raio da lona na altura `y`: quase reto, com a barra um pouco aberta.
  const rad = (y: number) => 0.0125 + (R - 0.0125) * Math.pow(1 - y / TOP, 0.94);
  const ring = (y: number, sag: number, out = 0): V3[] => Array.from({ length: N * 2 }, (_, i): V3 => {
    const a = ((i + 0.5) / (N * 2)) * Math.PI * 2 + Math.PI / 2, pole = i % 2 === 1;
    const r = (rad(y) + out) * (pole ? 1 : 1 - sag);
    return [Math.cos(a) * r, y, -Math.sin(a) * r];
  });
  add(loft([ring(0, 0.03), ring(0.03, 0.1), ring(0.085, 0.13), ring(TOP, 0.05)], [false, false]), '#fff', { tint: 1, grad: [0.74, 1.14, 0, TOP], soft: 34 });
  // Barra bordada e a costura do alto: duas faixas que seguem as dobras.
  add(loft([ring(0.014, 0.065, 0.0012), ring(0.021, 0.085, 0.0012)], [false, false]), '#f0e2c0');
  add(loft([ring(0.098, 0.125, 0.0012), ring(0.103, 0.12, 0.0012)], [false, false]), '#f0e2c0');
  // Porta: a abertura escura, o brilho do fogo dentro e a aba de lona dobrada para o lado.
  const at = (x: number, y: number, out: number): V3 => [x, y, rad(y) + out];
  add(tris([at(-0.021, 0.001, 0.0015), at(0.021, 0.001, 0.0015), at(0.002, 0.082, 0.0015)]), DARK);
  add(tris([at(-0.013, 0.001, 0.0025), at(0.012, 0.001, 0.0025), at(0, 0.042, 0.0025)]), EMBER, { glow: 1 });
  const flap = [at(0.021, 0.001, 0.003), at(0.036, 0.006, 0.006), at(0.002, 0.084, 0.003)] as V3[];
  add(tris([...flap, flap[0], flap[2], flap[1]]), '#fff', { tint: 0.8 });
  // As varas passam pela boca da tenda e se cruzam no alto.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3, l = 0.024 + ((i * 3) % 4) * 0.004;
    add(P.strut([Math.cos(a) * 0.011, TOP - 0.008, Math.sin(a) * 0.011], [-Math.cos(a + 0.25) * l * 0.55, TOP + l, -Math.sin(a + 0.25) * l * 0.55], 0.0031), POLE);
  }
  add(drift(P, 0.083, 1, 0.98, 79), SNOW);
  rack(add, P, 0.112, -0.018, 0.078);
  sled(add, P, -0.106, 0.012, 0.35);
  // Lenha e o balde junto da porta.
  for (const [x, y] of [[0, 0.004], [0.0085, 0.004], [0.004, 0.0112]] as const) add(tube([[0.044 + x, y, 0.072], [0.052 + x, y, 0.096]], 0.0042, 0.0038, 5), '#7a5a3e');
  add(P.cyl(0.0075, 0.006, 0.012, 7, -0.04, 0, 0.082), '#8b939a');
  add(P.cyl(0.0062, 0.0062, 0.001, 7, -0.04, 0.0118, 0.082), WATER);
  return done();
}

/** Cabana de pesca sobre patins: tábuas pintadas, telhado com neve, a chaminé de lata do fogareiro e a janela acesa. */
export function iceHutGeometry(P: Prims): THREE.BufferGeometry {
  const { add, done } = bench(P);
  const W = 0.078, D = 0.092, H = 0.058, Y = 0.011;
  for (const s of [-1, 1]) add(tube([[s * 0.028, 0.004, -D * 0.6], [s * 0.028, 0.004, D * 0.5], [s * 0.028, 0.009, D * 0.62], [s * 0.028, 0.019, D * 0.68]], 0.0035, 0.003, 4), POLE);
  // Paredes de tábua em pé, cada uma num tom.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) add(P.box(0.004, H, D / 6 - 0.0008, (s * W) / 2, Y, -D / 2 + (D / 6) * (i + 0.5)), new THREE.Color(0.86 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 0.07, 0.86 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 0.07, 0.86 + ((i * 5 + (s > 0 ? 2 : 0)) % 4) * 0.07), { tint: 1 });
  }
  add(P.box(W - 0.002, H, D - 0.004, 0, Y, 0), '#d8d8d8', { tint: 1 });
  add(prism(W, 0.034, D - 0.004, Y + H, 0, 0, false), '#e4e4e4', { tint: 1 });
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) add(P.box(0.0062, H, 0.0062, x, Y, z), '#f3ead6');
  // Telhado: duas águas de tábua com a manta de neve por cima, mais curta que o beiral.
  const slope = Math.atan2(0.034, W / 2), run = Math.hypot(0.034, W / 2) + 0.013;
  for (const s of [-1, 1]) {
    const water = (w: number, t: number, len: number, lift: number) => P.box(w, t, len, 0, 0, 0).translate((s * w) / 2, lift, 0).rotateZ(-s * slope).translate(0, Y + H + 0.034, 0);
    add(water(run, 0.0042, D + 0.022, 0), '#4b4038');
    add(P.jitter(water(run - 0.006, 0.0085, D + 0.014, 0.004), 0.0014, 90 + s), SNOW);
  }
  // Porta com a verga clara, a janela acesa de cada lado e a da empena.
  add(P.box(0.028, 0.045, 0.003, -0.012, Y, D / 2), '#f3ead6');
  add(P.box(0.022, 0.041, 0.003, -0.012, Y, D / 2 + 0.0014), '#5b4330');
  add(P.box(0.003, 0.003, 0.003, -0.004, Y + 0.02, D / 2 + 0.003), '#d8b25a');
  add(P.box(0.03, 0.005, 0.013, -0.012, 0.002, D / 2 + 0.009), '#8a6a48');
  for (const s of [-1, 1]) {
    add(P.box(0.003, 0.023, 0.026, s * (W / 2 + 0.0018), Y + 0.021, -0.006), '#f3ead6');
    add(P.box(0.002, 0.017, 0.02, s * (W / 2 + 0.0032), Y + 0.024, -0.006), '#ffcf7a', { glow: 1 });
    add(P.box(0.002, 0.017, 0.0022, s * (W / 2 + 0.0038), Y + 0.024, -0.006), '#f3ead6');
  }
  add(P.box(0.017, 0.02, 0.003, 0.02, Y + 0.022, D / 2), '#f3ead6');
  add(P.box(0.012, 0.015, 0.003, 0.02, Y + 0.0245, D / 2 + 0.0012), '#ffcf7a', { glow: 1 });
  // Chaminé de lata com chapéu, e a fieira de peixe na parede do fundo.
  add(P.cyl(0.0048, 0.0048, 0.034, 7, 0.021, Y + H + 0.012, -0.022), '#6a7078');
  add(P.cone(0.0085, 0.007, 7, 0.021, Y + H + 0.048, -0.022), '#4f555c');
  add(P.box(0.003, 0.003, D * 0.7, -W / 2 - 0.0045, Y + H - 0.006, 0.0), POLE);
  for (let i = 0; i < 5; i++) if (i !== 2) add(fish(0.024 + (i % 2) * 0.004).translate(-W / 2 - 0.0055, Y + H - 0.006, -0.026 + i * 0.013), COD[i % 4]);
  add(drift(P, 0.062, 0.86, 1.02, 81), SNOW);
  sled(add, P, 0.094, 0.014, -0.25);
  rack(add, P, -0.1, -0.012, 0.062);
  return done();
}

/** Buraco de pesca: a água escura de contorno solto, a borda de gelo quebrado, o furador fincado, o monte de lascas e a pesca do dia. */
export function iceHoleGeometry(P: Prims): THREE.BufferGeometry {
  const { add, done } = bench(P);
  // O contorno treme só no plano: com a altura solta, a borda clara furava a água.
  add(P.jitter(P.cyl(0.031, 0.037, 0.0022, 13), 0.004, 71).scale(1, 0.25, 0.9).translate(0, 0.0008, 0), '#e4f1f8');
  add(P.jitter(P.cyl(0.0235, 0.0235, 0.0026, 11), 0.0025, 73).scale(1, 0.1, 0.92).translate(0, 0.0032, 0), WATER);
  for (const [a, d, s] of [[0.2, 0.034, 1.2], [0.75, 0.039, 0.9], [2.4, 0.033, 0.8], [3.7, 0.035, 1.05], [5.3, 0.034, 0.7]]) add(P.jitter(P.ico(0.0078 * s, 0), 0.0016, 75 + a * 9).scale(1.35, 0.7, 1).rotateY(a * 2).translate(Math.cos(a) * d, 0.002, Math.sin(a) * d), a > 3 ? '#c6dfee' : SNOW);
  // Furador de gelo fincado, com o cabo em T.
  add(P.strut([-0.034, 0, 0.012], [-0.04, 0.05, 0.016], 0.0026), POLE);
  add(P.strut([-0.0405, 0.05, 0.0075], [-0.0395, 0.05, 0.0245], 0.0026), POLE);
  add(P.strut([-0.0335, -0.002, 0.0118], [-0.0355, 0.014, 0.013], 0.0036), '#6a7078');
  for (let i = 0; i < 3; i++) add(fish(0.024).rotateZ(Math.PI / 2).rotateY(0.5 + i * 0.32).translate(0.026, 0.0022 + i * 0.0006, -0.034 + i * 0.006), ['#8fa3ae', '#a9b8bf', '#7f939f'][i]);
  return done();
}
