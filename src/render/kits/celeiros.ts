import * as THREE from 'three/webgpu';
import { agua, tronco } from './anexos';
import { prism } from './cidade';
import { lathe, type SPart, tube, type V3 } from './escultura';
import type { Prims } from './inverno';

// Celeiros da lavoura (`Theme.barn`) do Egito, do Oriente, do Brasil e do Inverno, redesenhados em 28/12/2026: eram duas ou três caixas
// com um telhado maciço e uma porta por onde só passaria uma criança. A peça os põe a 1,7 ou 1,9×, então a porta de 0,042 tem a altura de
// uma pessoa. Frente em +z, dentro da área que a Paisagem viva abre (`livingBuild.ts`).

type C3 = [string, string, string];
type Col = THREE.ColorRepresentation;
const DOOR = 0.042;
const shade = (c: Col, f: number) => new THREE.Color(c).multiplyScalar(f);
const maker = () => {
  const parts: SPart[] = [];
  return { parts, add: (geo: THREE.BufferGeometry, color: Col, more: Partial<SPart> = {}) => parts.push({ geo, color, ...more }) };
};
/** Duas águas com a cumeeira ao longo de x, o espigão e as empenas da parede. */
function duasAguas(add: ReturnType<typeof maker>['add'], len: number, half: number, y: number, rise: number, over: number, roof: Col, gable: Col, ends = 0.007) {
  add(prism(half * 2, rise, len - 0.002, y, 0, 0, true), gable, { grad: [0.95, 1.05, y, y + rise] });
  const drop = (over * rise) / half;
  for (const s of [-1, 1]) add(agua(len + 2 * ends, s * (half + over), y - drop, 0, y + rise, 0.004), roof, { grad: [0.84, 1.06, y - drop, y + rise] });
  add(new THREE.BoxGeometry(len + 2 * ends + 0.002, 0.004, 0.006).translate(0, y + rise + 0.0035, 0), shade(roof, 0.8));
}

/** Celeiros de barro do Nilo: três cúpulas de adobe num pátio murado, com a escada por onde se sobe para despejar o grão. */
export function celeiroNilo(P: Prims, [wall, roof, det]: C3, far = false) {
  const { parts, add } = maker(), mud = shade(det, 1.15);
  add(P.box(0.114, 0.006, 0.072), mud);
  // O muro do pátio, com o vão de entrada na frente.
  for (const s of [-1, 1]) add(P.box(0.004, 0.018, 0.072, s * 0.055, 0.006, 0), roof), add(P.box(0.034, 0.018, 0.004, s * 0.038, 0.006, 0.034), roof);
  add(P.box(0.114, 0.024, 0.004, 0, 0.006, -0.034), roof);
  for (const [x, z, h, r] of [[-0.033, -0.009, 0.066, 0.0205], [0.004, -0.013, 0.076, 0.022], [0.037, -0.006, 0.058, 0.0175]] as const) {
    add(lathe([[r, 0], [r, h * 0.42], [r * 0.9, h * 0.68], [r * 0.58, h * 0.89], [r * 0.2, h], [0, h]], far ? 6 : 10).translate(x, 0.006, z), wall, { grad: [0.84, 1.1, 0, h] });
    // A boca de cima, com a tampa, e a portinhola de tirar o grão, com a corrediça de madeira.
    add(P.cyl(r * 0.24, r * 0.3, 0.005, far ? 4 : 8, x, h + 0.004, z), roof);
    if (far) continue;
    add(P.box(0.013, 0.015, 0.004, x, 0.016, z + r - 0.001), roof), add(P.box(0.009, 0.011, 0.004, x, 0.018, z + r + 0.0006), '#734332');
  }
  if (far) return P.kit(parts);
  // A escada de adobe entre a primeira e a segunda cúpula.
  for (let i = 0; i < 6; i++) add(P.box(0.013, 0.0088 * (i + 1), 0.0066, -0.0145, 0.006, 0.021 - i * 0.0066), i % 2 ? roof : wall);
  // Grão espalhado, cesto e talhas.
  add(new THREE.ConeGeometry(0.012, 0.011, 8).translate(0.03, 0.0115, 0.024), '#e3c25a');
  add(P.cyl(0.0056, 0.0042, 0.009, 7, 0.014, 0.006, 0.026), '#a9824f');
  for (const [x, z] of [[-0.046, 0.025], [-0.037, 0.027]] as const) add(lathe([[0.002, 0], [0.0055, 0.007], [0.0045, 0.011], [0.0022, 0.0135], [0.003, 0.0155], [0, 0.0155]], 7).translate(x, 0.006, z), '#b0613e');
  return P.kit(parts);
}

/** Kura: o armazém de paredes grossas de cal, com a saia de placas pretas em losango, a porta de duas folhas e o telhado de telha escura. */
export function celeiroKura(P: Prims, [wall, roof, det]: C3) {
  const { parts, add } = maker(), W = 0.078, D = 0.066, H = 0.069, b = 0.007, fz = D / 2, tile = shade(roof, 0.85), skirt = 0.021;
  add(P.box(W + 0.007, b, D + 0.007), '#8f8a80');
  add(P.box(W, H - b, D, 0, b), wall, { grad: [0.9, 1.05, b, H] });
  // Namako: placas pretas com o rejunte branco em relevo.
  add(P.box(W + 0.0022, skirt, D + 0.0022, 0, b), tile);
  for (const [n, len, at] of [[6, W, 0], [5, D, 1]] as const) for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const k of [-1, 1]) {
    const u = (i + 0.5) * (len / n) - len / 2, g = new THREE.PlaneGeometry(0.0016, skirt * 1.12).rotateZ(k * 0.55).translate(u, b + skirt / 2, (at ? W : D) / 2 + 0.0017);
    if (s > 0 && !at && Math.abs(u) < 0.017) continue;
    add(g.rotateY((at ? Math.PI / 2 : 0) + (s < 0 ? Math.PI : 0)), '#f3ead6');
  }
  for (const y of [b + skirt, H - 0.006]) add(P.box(W + 0.0036, 0.0025, D + 0.0036, 0, y), wall);
  // A porta: o vão recuado de tábua, as duas folhas grossas abertas e o telhadinho.
  add(P.box(0.026, DOOR + 0.004, 0.004, 0, b * 0.5, fz + 0.001), '#f3ead6'), add(P.box(0.019, DOOR, 0.004, 0, b * 0.5, fz + 0.0022), det);
  for (const s of [-1, 1]) add(P.box(0.0098, DOOR, 0.0032).rotateY(s * -0.32).translate(s * 0.0172, b * 0.5, fz + 0.0048), wall), add(P.box(0.0062, DOOR - 0.012, 0.0036).rotateY(s * -0.32).translate(s * 0.0174, b * 0.5 + 0.006, fz + 0.0056), tile);
  add(P.box(0.03, 0.004, 0.013, 0, 0, fz + 0.0085), '#8f8a80');
  add(agua(0.044, fz - 0.001, H - 0.007, fz + 0.019, H - 0.0135, 0.0035), roof);
  for (const s of [-1, 1]) add(P.strut([s * 0.018, H - 0.021, fz + 0.001], [s * 0.018, H - 0.0135, fz + 0.015], 0.0022), det);
  // Janelinha de folha de ferro no alto das empenas e o telhado solto da parede, sobre barrotes.
  duasAguas(add, W, fz, H, 0.027, 0.011, roof, wall, 0.011);
  for (const s of [-1, 1]) add(P.box(0.004, 0.012, 0.013, s * (W / 2 + 0.0006), H - 0.001, 0), '#f3ead6'), add(P.box(0.004, 0.009, 0.0095, s * (W / 2 + 0.0016), H + 0.0005, 0), tile);
  for (const s of [-1, 1]) add(P.box(0.0045, 0.0085, 0.009, s * (W / 2 + 0.011), H + 0.0265, 0), tile);
  // Fardos de arroz ao lado da porta.
  for (const [x, y] of [[0.0305, 0.0048], [0.0305, 0.0132]] as const) add(P.cyl(0.0046, 0.0046, 0.0135, 7).rotateZ(Math.PI / 2).translate(x, y, fz + 0.0085), '#cdb466');
  return P.kit(parts);
}

/** Paiol de tábua: a tulha do milho sobre esteios com chapéu de pedra, de frestas largas, varandinha com escada e telha colonial. De longe
 *  (`far`), a parede é uma caixa só. */
export function celeiroPaiol(P: Prims, [wall, roof, det]: C3, far = false) {
  const { parts, add } = maker(), W = 0.08, D = 0.05, y0 = 0.02, H = y0 + 0.052, z0 = -0.008, fz = z0 + D / 2;
  for (const x of [-0.034, 0, 0.034]) for (const z of [z0 - 0.02, z0 + 0.02]) {
    add(P.cyl(0.0034, 0.0044, y0 - 0.003, far ? 3 : 6, x, 0, z), det);
    if (!far) add(P.cyl(0.0068, 0.0068, 0.0026, 8, x, y0 - 0.0052, z), '#aaa191');
  }
  // O estrado passa da parede e vira a varandinha da frente.
  add(P.box(W + 0.008, 0.0042, D + 0.02, 0, y0 - 0.0026, z0 + 0.008), det);
  // As espigas aparecem atrás das frestas.
  if (far) add(P.box(W + 0.0034, H - y0, D + 0.0034, 0, y0, z0), shade(wall, 0.93));
  else add(P.box(W - 0.004, H - y0 - 0.001, D - 0.004, 0, y0 + 0.001, z0), '#c9973f', { grad: [0.6, 0.72, y0, H] });
  const n = 11, w = W / n;
  for (let i = 0; i < n && !far; i++) {
    const x = (i + 0.5) * w - W / 2, tone = shade(wall, 0.92 + ((i * 7) % 5) * 0.045);
    if (Math.abs(x + 0.0145) > 0.0115) add(P.box(w * 0.8, H - y0, 0.0034, x, y0, fz), tone);
    add(P.box(w * 0.8, H - y0, 0.0034, x, y0, z0 - D / 2), tone);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7 && !far; i++) add(P.box(0.0034, H - y0, (D / 7) * 0.8, s * (W / 2), y0, z0 - D / 2 + (i + 0.5) * (D / 7)), shade(wall, 0.9 + ((i * 5) % 4) * 0.05));
  for (const x of [-W / 2, W / 2]) for (const z of [z0 - D / 2, fz]) add(P.box(0.0052, H - y0 + 0.002, 0.0052, x, y0 - 0.001, z), det);
  // Porta com travessas, no vão entre as tábuas.
  add(P.box(0.021, DOOR + 0.003, 0.0034, -0.0145, y0, fz + 0.0004), det), add(P.box(0.0172, DOOR, 0.0036, -0.0145, y0, fz + 0.0014), '#2f6fa8');
  for (const y of [0.009, 0.031]) add(P.box(0.0155, 0.0026, 0.002, -0.0145, y0 + y, fz + 0.0038), shade('#2f6fa8', 0.72));
  // Telhado de duas águas; a da frente cobre a varanda, em dois esteios.
  const r = 0.03, hz = D / 2;
  add(prism(D, r, W - 0.002, H, 0, 0, true).translate(0, 0, z0), wall);
  add(agua(W + 0.02, z0 - hz - 0.009, H - 0.0108, z0, H + r, 0.004), roof, { grad: [0.84, 1.06, H, H + r] });
  add(agua(W + 0.02, z0, H + r, fz + 0.0225, H - 0.0225, 0.004), roof, { grad: [0.84, 1.06, H - 0.02, H + r] });
  add(P.box(W + 0.022, 0.004, 0.006, 0, H + r + 0.0012, z0), shade(roof, 0.8));
  for (const x of [-W / 2 + 0.002, W / 2 - 0.002]) add(P.box(0.0038, H - y0 - 0.019, 0.0038, x, y0, fz + 0.0165), det);
  if (far) return P.kit(parts);
  // Escada e um balaio de milho.
  for (const s of [-1, 1]) add(P.strut([-0.0145 + s * 0.0068, 0, fz + 0.029], [-0.0145 + s * 0.0068, y0 + 0.001, fz + 0.0195], 0.0024), det);
  for (const t of [0.25, 0.55, 0.85]) add(P.box(0.0145, 0.0018, 0.0036, -0.0145, y0 * t, fz + 0.029 - 0.0095 * t), wall);
  add(P.cyl(0.0068, 0.005, 0.0085, 8, 0.023, 0, fz + 0.018), '#a9824f'), add(P.jitter(P.ico(0.0062, 0), 0.001, 3).scale(1, 0.55, 1).translate(0.023, 0.0085, fz + 0.018), '#e3b23c');
  return P.kit(parts);
}

/** Stabbur: a despensa de dois andares do Telemark, o de cima em balanço com a galeria de arcos, sobre pilares que os ratos não sobem. */
export function celeiroStabbur(P: Prims, [wall, roof, det]: C3) {
  const { parts, add } = maker(), y0 = 0.018, y1 = y0 + 0.048, y2 = y1 + 0.031, a = 0.03, A = 0.0405, dark = shade(wall, 0.68), trim = '#f4f0e7';
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(tronco(0, 0.0062, 0.0062, y0 - 0.0045, 0.0036, 0.0036, x * 0.0235, z * 0.0235), det), add(P.box(0.013, 0.0032, 0.013, x * 0.0235, y0 - 0.0045, z * 0.0235), '#7d7a76');
  add(P.box(a * 2 + 0.006, 0.0045, a * 2 + 0.006, 0, y0 - 0.0016), det);
  add(P.box(a * 2, y1 - y0, a * 2, 0, y0), wall, { grad: [0.84, 1.04, y0, y1] });
  // Troncos deitados, com as pontas cruzadas.
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(P.box(a * 2 + 0.01, 0.0036, 0.0036, 0, y0 + 0.007 + i * 0.0112, s * (a + 0.0006)), dark), add(P.box(0.0036, 0.0036, a * 2 + 0.01, s * (a + 0.0006), y0 + 0.0126 + i * 0.0112, 0), dark);
  // O andar de cima, mais largo, com as tábuas em pé e a galeria clara na frente.
  add(P.box(A * 2 + 0.003, 0.0042, A * 2 + 0.003, 0, y1), det);
  add(P.box(A * 2, y2 - y1, A * 2 - 0.011, 0, y1, -0.0055), wall, { grad: [0.9, 1.06, y1, y2] });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(P.box(0.0018, y2 - y1 - 0.004, 0.0018, s * (A + 0.0005), y1 + 0.004, -A + 0.004 + i * 0.0128), dark);
  add(P.box(A * 2 - 0.004, y2 - y1 - 0.004, 0.0012, 0, y1 + 0.004, A - 0.0108), '#2a2420');
  add(P.box(A * 2, 0.0105, 0.003, 0, y1 + 0.004, A - 0.0015), wall), add(P.box(A * 2 + 0.002, 0.0022, 0.0045, 0, y1 + 0.0145, A - 0.0015), trim);
  for (let i = 0; i < 5; i++) add(P.box(0.0036, y2 - y1 - 0.0165, 0.0036, -A + 0.002 + i * ((A * 2 - 0.004) / 4), y1 + 0.0165, A - 0.0015), trim);
  add(P.box(A * 2, 0.0042, 0.0036, 0, y2 - 0.0042, A - 0.0015), wall);
  // A porta talhada, de batentes claros, e os degraus de pedra soltos da parede.
  add(P.box(0.026, DOOR + 0.0045, 0.0034, 0, y0 + 0.001, a + 0.0014), trim), add(P.box(0.0185, DOOR, 0.0036, 0, y0 + 0.001, a + 0.0026), '#4a3326');
  for (const y of [0.01, 0.031]) add(P.box(0.0165, 0.0022, 0.0018, 0, y0 + y, a + 0.005), '#a9a29a');
  for (const [d, h] of [[0.021, 0.0055], [0.0125, 0.0115]] as const) add(P.box(0.022, h, 0.0085, 0, 0, a + d - 0.001), '#8d8a85');
  // Telhado íngreme de empena para a frente, com tábuas de beira e a neve em cima.
  const from = parts.length, r = 0.04, L = A * 2 + 0.012;
  add(prism(A * 2, r, A * 2 - 0.002, y2, 0, 0, true), wall);
  for (const s of [-1, 1]) {
    add(agua(L, s * (A + 0.0085), y2 - 0.0084, 0, y2 + r, 0.004), det), add(agua(L - 0.003, s * (A + 0.007), y2 - 0.0026, 0, y2 + r + 0.0042, 0.0052), roof);
  }
  for (let i = from; i < parts.length; i++) parts[i].geo.rotateY(Math.PI / 2);
  add(P.box(0.013, 0.013, 0.0034, 0, y2 + 0.0065, A + 0.0008), trim), add(P.box(0.009, 0.009, 0.0036, 0, y2 + 0.0085, A + 0.0016), '#2a2420');
  return P.kit(parts);
}

interface FarmColors {
  /** Parede e telhado da casa do tema (a sede), a madeira e a janela acesa. */
  walls: string;
  roofs: string;
  wood: string;
  window: string;
}

/** Caixa-d'água do sítio: tonel de aduelas com cintas de ferro sobre um jirau travado em xis, escada e a bica com o balde. */
export function tankGeometry(P: Prims, c: FarmColors) {
  const { parts, add } = maker(), y = 0.066, h = 0.042, R = 0.0335;
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.strut([x * 0.03, 0, z * 0.03], [x * 0.024, y, z * 0.024], 0.0056), c.wood);
  for (const s of [-1, 1]) for (const k of [-1, 1]) add(P.strut([-k * 0.029, 0.008, s * 0.0295], [k * 0.025, y - 0.006, s * 0.0255], 0.0028), c.wood), add(P.strut([s * 0.0295, 0.008, -k * 0.029], [s * 0.0255, y - 0.006, k * 0.025], 0.0028), c.wood);
  for (let i = 0; i < 6; i++) add(P.box(0.068, 0.0038, 0.0098, 0, y, -0.0275 + i * 0.011), shade(c.wood, i % 2 ? 1.25 : 1.1));
  add(lathe([[R * 0.95, 0], [R, h * 0.5], [R * 0.93, h], [0, h]], 14).translate(0, y + 0.0038, 0), '#9a7a55', { grad: [0.8, 1.08, y, y + h] });
  for (const [t, r] of [[0.1, 0.97], [0.5, 1.01], [0.88, 0.965]] as const) add(new THREE.CylinderGeometry(R * r + 0.0008, R * r + 0.0008, 0.0028, 14, 1, true).translate(0, y + 0.0038 + h * t, 0), '#5d5a56');
  add(new THREE.ConeGeometry(R + 0.0065, 0.02, 14).translate(0, y + h + 0.0135, 0), c.roofs), add(P.oct(0.0036).translate(0, y + h + 0.0245, 0), c.wood);
  add(P.box(0.0034, 0.0034, 0.013, 0, y + 0.0085, R + 0.0035), '#5d5a56'), add(P.box(0.0034, y - 0.012, 0.0034, 0, 0.018, R + 0.0085), '#5d5a56');
  add(P.cyl(0.0062, 0.0048, 0.0085, 8, 0, 0, R + 0.0085), '#8d6a45');
  for (const s of [-1, 1]) add(P.strut([-R - 0.013, 0, s * 0.0062], [-R - 0.0045, y + h, s * 0.0062], 0.0022), c.wood);
  for (let i = 1; i < 9; i++) add(P.box(0.002, 0.0018, 0.0135, -R - 0.013 + 0.0085 * (i / 9), (y + h) * (i / 9), 0), c.wood);
  return P.kit(parts);
}

/** Carro de boi parado no eito, carregado de sacas: mesa de tábuas com os fueiros, as duas rodas maciças de madeira ferrada e o cabeçalho (+x). */
export function cartGeometry(P: Prims, c: FarmColors) {
  const { parts, add } = maker(), w = c.wood, pale = shade(w, 1.35), y = 0.03, R = 0.022;
  for (let i = 0; i < 5; i++) add(P.box(0.098, 0.0036, 0.0098, -0.006, y, -0.022 + i * 0.011), i % 2 ? w : pale);
  for (const s of [-1, 1]) {
    add(P.box(0.106, 0.006, 0.0042, -0.006, y - 0.002, s * 0.0285), w);
    for (const x of [-0.05, -0.027, -0.004, 0.019, 0.038]) add(P.box(0.0028, 0.03, 0.0028, x, y, s * 0.0285), pale);
    add(P.box(0.096, 0.0024, 0.0018, -0.006, y + 0.019, s * 0.0285), w);
    // Roda maciça de três pranchas, com a cinta de ferro, as meias-luas vazadas e o cubo.
    const disc = (r: number, t: number, z: number) => new THREE.CylinderGeometry(r, r, t, r > 0.01 ? 14 : 6).rotateX(Math.PI / 2).translate(-0.008, R, s * z);
    add(disc(R, 0.0052, 0.0375), '#4d4a47'), add(disc(R - 0.0022, 0.0062, 0.0377), '#7a5838'), add(disc(0.0052, 0.0095, 0.0385), w);
    for (const k of [-1, 1]) add(P.box(0.0016, R * 1.62, 0.0008, -0.008 + k * 0.0075, R * 0.19, s * 0.0411), w), add(new THREE.CircleGeometry(0.0034, 7).rotateY(s > 0 ? 0 : Math.PI).translate(-0.008 + k * 0.0135, R, s * 0.0412), '#241d19');
  }
  add(P.box(0.006, 0.006, 0.07, -0.008, R - 0.003, 0), w);
  add(tube([[0.04, y + 0.001, 0], [0.075, y - 0.002, 0], [0.118, 0.012, 0]] as V3[], 0.0032, 0.0024, 6), w), add(P.box(0.0035, 0.0125, 0.0035, 0.112, 0, 0), w);
  add(P.box(0.0045, 0.0045, 0.052, 0.116, 0.0125, 0), pale);
  // Sacas de café, uma por cima das outras.
  for (const [x, h, z, a] of [[-0.034, 0, -0.011, 0.1], [-0.034, 0, 0.012, -0.12], [-0.008, 0, -0.011, 0], [-0.008, 0, 0.012, 0.14], [0.018, 0, 0.001, -0.3], [-0.021, 0.0105, 0, 0.5]] as const) {
    add(P.jitter(P.ico(0.0104, 0), 0.0012, x * 90).scale(1.32, 0.68, 1).rotateY(a).translate(x, y + 0.0098 + h, z), h ? '#e2d3ae' : '#d3c19a');
  }
  return P.kit(parts);
}

/**
 * Sede da fazenda de café: o casarão mineiro de um pavimento sobre o porão de pedra, caiado, com os esteios e as esquadrias azuis, a
 * varanda corrida de guarda-corpo, a escada e o telhado de quatro águas de beiral largo. A cozinha sai para trás.
 */
export function farmhouseGeometry(P: Prims, c: FarmColors) {
  const { parts, add } = maker(), W = 0.112, D = 0.058, b = 0.013, H = b + 0.052, z0 = -0.011, fz = z0 + D / 2, blue = '#2f6fa8', stone = '#8f8272', post = blue;
  add(P.box(W + 0.002, b, D + 0.002, 0, 0, z0), stone, { grad: [0.86, 1.04, 0, b] });
  add(P.box(W, H - b, D, 0, b, z0), c.walls, { grad: [0.92, 1.04, b, H] });
  for (const x of [-W / 2, W / 2]) for (const z of [z0 - D / 2, fz]) add(P.box(0.0045, H - b, 0.0045, x, b, z), post);
  for (const s of [-1, 1]) add(P.box(W, 0.0036, 0.0026, 0, H - 0.0036, z0 + s * (D / 2 + 0.0006)), post), add(P.box(0.0026, 0.0036, D, s * (W / 2 + 0.0006), H - 0.0036, z0), post);
  const vao = (x: number, y: number, z: number, ry: number, w: number, h: number, lit: boolean) => {
    const at = (g: THREE.BufferGeometry) => g.rotateY(ry).translate(x, y, z);
    add(at(P.box(w + 0.005, h + 0.0042, 0.003)), post);
    if (lit) add(at(P.box(w, h - 0.001, 0.003, 0, 0.0016, 0.0011)), c.window, { glow: 1 });
    else add(at(P.box(w, h, 0.003, 0, 0, 0.0011)), shade(blue, 0.82));
    if (lit) for (const s of [-1, 1]) add(at(P.box(w * 0.5, h, 0.0018, s * (w * 0.75 + 0.003), 0.001, 0.001)), shade(blue, 0.88));
  };
  vao(0, b, fz + 0.0008, 0, 0.0165, 0.04, false);
  for (const x of [-0.037, 0.037]) vao(x, b + 0.015, fz + 0.0008, 0, 0.0125, 0.0235, true);
  for (const s of [-1, 1]) vao(s * (W / 2 + 0.0008), b + 0.015, z0, (s * Math.PI) / 2, 0.0125, 0.0235, true);
  // Varanda: o piso de tábua sobre pilares de pedra, os esteios, o guarda-corpo e a escada.
  const vz = fz + 0.0125;
  add(P.box(W + 0.002, 0.0036, 0.026, 0, b - 0.0036, vz), c.wood);
  for (const x of [-0.053, -0.0185, 0.0185, 0.053]) add(P.box(0.007, b - 0.0036, 0.007, x, 0, vz + 0.0085), stone), add(P.box(0.0036, 0.0415, 0.0036, x, b, vz + 0.0105), post);
  for (const s of [-1, 1]) {
    add(P.box(0.0345, 0.0022, 0.0024, s * 0.0358, b + 0.0155, vz + 0.0105), post);
    for (let i = 0; i < 6; i++) add(P.box(0.0015, 0.0155, 0.0015, s * (0.0225 + i * 0.0054), b, vz + 0.0105), post);
  }
  for (let i = 0; i < 3; i++) add(P.box(0.026, (b * (3 - i)) / 4, 0.0052, 0, 0, vz + 0.0155 + i * 0.0052), stone);
  // Quatro águas de telha colonial; a da frente se estende em água mais rasa sobre a varanda.
  add(tronco(H - 0.003, W / 2 + 0.0125, D / 2 + 0.0115, H + 0.034, W / 2 - 0.026, 0.0012, 0, z0), c.roofs, { grad: [0.84, 1.06, H, H + 0.034] });
  add(P.box(W - 0.05, 0.004, 0.0062, 0, H + 0.0325, z0), shade(c.roofs, 0.82));
  add(agua(W + 0.018, fz + 0.004, H + 0.0015, fz + 0.03, H - 0.0095, 0.0036), c.roofs);
  // A cozinha, atrás, com a chaminé do fogão a lenha.
  add(P.box(0.046, H - 0.012, 0.034, -0.026, 0, z0 - D / 2 - 0.016), c.walls);
  add(agua(0.056, z0 - D / 2 - 0.04, H - 0.024, z0 - D / 2 + 0.002, H - 0.007, 0.0036), c.roofs);
  add(P.box(0.0115, 0.044, 0.0115, -0.036, H - 0.026, z0 - D / 2 - 0.019), '#e6dcc8'), add(P.box(0.0145, 0.0034, 0.0145, -0.036, H + 0.018, z0 - D / 2 - 0.019), c.roofs);
  return P.kit(parts);
}
