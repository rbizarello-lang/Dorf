import { gardenStudy } from '../boardClarity';
import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { block, lathe, loft, sculpt, type SPart, type V3 } from './escultura';

// A cidade holandesa do estudo da arquitetura (docs/propostas/arquitetura/, piloto da Holanda): a fazenda de telhado em
// pirâmide do pôlder (stolp), o moinho de galeria da cidade (stellingmolen), a torre de igreja de tijolo com a coroa (De Keyser),
// a prefeitura de arenito de Van Campen (a maravilha) e as quatro eras do Centro da vila (das casas de tábua à Waag).
// Marcos em escala: passam das casas. As formas curvas (boné do moinho, cúpula, coroa) saem das ferramentas de escultura e
// levam normais suaves (`soft`); as chaves entram em `Lib.softKeys`, que as manda para o material `reliefSoft`.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#241d19';
const GOLD = '#d9b44a';
const TRIM = '#efe6d2';
const shade = (c: Col, f: number) => new THREE.Color(c).multiplyScalar(f);

/**
 * Anel regular de `n` lados com uma FACE virada para +z (e, no oitavado e no quadrado, também para ±x e -z): `r` é a distância
 * do centro à face, então uma janela posta em z = r encosta na parede.
 */
export const poly = (y: number, r: number, n = 8, x = 0, z = 0): V3[] => {
  const R = r / Math.cos(Math.PI / n), out: V3[] = [];
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    out.push([x + Math.cos(a) * R, y, z + Math.sin(a) * R]);
  }
  return out;
};
/** Retângulo horizontal de meias medidas `hw` (x) e `hd` (z). */
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];
/** Aro de seção retangular (corrimão, tabuado da galeria): raio médio `r` até a face, meia espessura `t`, altura `h`. */
const hoop = (y: number, r: number, t: number, h: number, n = 8, x = 0, z = 0) => loft([poly(y, r + t, n, x, z), poly(y + h, r + t, n, x, z), poly(y + h, r - t, n, x, z), poly(y, r - t, n, x, z), poly(y, r + t, n, x, z)], [false, false]);
/** Telhado de duas águas: prisma de largura `w`, altura `h` e comprimento `len`, com a cumeeira ao longo de z (`alongX` = de x). */
export const prism = (w: number, h: number, len: number, y: number, x = 0, z = 0, alongX = false) => {
  const tri = (zz: number): V3[] => [[-w / 2, y, zz], [w / 2, y, zz], [0, y + h, zz]];
  const g = loft([tri(-len / 2), tri(len / 2)], [true, true]);
  if (alongX) g.rotateY(Math.PI / 2);
  return g.translate(x, 0, z);
};
/** Folha plana virada para +z, com a base em y = 0 (janela, relógio): depois `onFace` a encosta numa parede. */
const pane = (w: number, h: number) => new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
/** Encosta numa parede a forma feita de frente para +z: sobe a `y`, avança `r` e gira `a` em torno do eixo (0 = +z, π/2 = +x). */
export const onFace = (g: THREE.BufferGeometry, a: number, r: number, y: number, x = 0, z = 0) => g.translate(0, y, r).rotateY(a).translate(x, 0, z);
/** Leva a forma para (x, z) com o +z dela virado para o centro. */
const facing = (g: THREE.BufferGeometry, x: number, z: number) => g.rotateY(Math.atan2(-x, -z)).translate(x, 0, z);

// ---------------------------------------------------------------- stolp

/**
 * Stolp, a fazenda do pôlder da Holanda do Norte: paredes baixas de tijolo em planta quadrada e, por cima, o telhado em
 * pirâmide de junco que abriga o feno, com a fiada de telha no beiral. Na frente (+z), a porta dupla do celeiro sob a
 * água-furtada e a porta e as janelas da moradia. Cabe na clareira do celeiro (`developBuild`), como os outros.
 */
export function stolpGeometry(P: Prims, [wall, roof, det]: C3, door: Col, win: Col): THREE.BufferGeometry {
  const W = 0.1, H = gardenStudy ? 0.068 : 0.03, f = W / 2 + 0.0012;
  const rise = H - 0.03, k = H / 0.03;
  const parts: SPart[] = [
    { geo: P.box(W + 0.006, 0.005, W + 0.006), color: det },
    { geo: P.box(W, H, W), color: wall, grad: [0.86, 1.04, 0, H] },
    // Beiral de telha e, acima dele, o junco: barriga leve e cumeeira curta.
    { geo: loft([rect(H - 0.004, 0.06, 0.06), rect(H + 0.007, 0.053, 0.053)], [true, false]), color: '#a5553a' },
    { geo: loft([rect(H + 0.006, 0.054, 0.054), rect(0.066 + rise, 0.031, 0.03), rect(0.094 + rise, 0.013, 0.003)], [false, true]), color: roof, grad: [0.84, 1.1, H, 0.094 + rise] },
    { geo: P.box(0.03, 0.004, 0.008, 0, 0.092 + rise, 0), color: shade(roof, 0.78) },
    // Água-furtada do feno sobre a porta do celeiro.
    { geo: P.box(0.026, 0.02, 0.022, 0.02, H - 0.002, 0.043), color: wall },
    { geo: prism(0.032, 0.012, 0.026, H + 0.018, 0.02, 0.043), color: roof },
    { geo: P.box(0.012, 0.012, 0.002, 0.02, H + 0.003, 0.0545), color: DARK },
    { geo: P.box(0.03, 0.024 * k, 0.003, 0.02, 0, f), color: door },
    { geo: P.box(0.002, 0.024 * k, 0.0035, 0.02, 0, f), color: det },
    { geo: P.box(0.009, 0.019 * k, 0.003, -0.016, 0, f), color: door },
    { geo: P.box(0.011, 0.011 * k, 0.003, -0.034, 0.011 * k, f), color: win, glow: 1 },
    ...[-0.022, 0.012].flatMap((z) => [-1, 1].map((s) => ({ geo: P.box(0.003, 0.011 * k, 0.011, s * f, 0.011 * k, z), color: win, glow: 1 }))),
    { geo: P.box(0.009, 0.02, 0.009, -0.022, 0.072 + rise, -0.004), color: wall },
    { geo: P.box(0.011, 0.003, 0.011, -0.022, 0.092 + rise, -0.004), color: det },
  ];
  if (gardenStudy) {
    parts.push({ geo: P.box(W, 0.036, W, 0, -0.035, 0), color: shade(det, 0.65) });
    return P.kit(parts).scale(1.1, 1, 1.1);
  }
  return P.kit(parts);
}

// ---------------------------------------------------------------- moinho de galeria

/** Cubo das pás do moinho de galeria, no espaço do kit: altura e avanço à frente (+z). As pás são as de `sailsGeometry`. */
export const STELLING_HUB = { y: 0.392, z: 0.084 };

/**
 * Moinho de galeria (stellingmolen), o moinho da cidade: como as casas tiram o vento, o corpo sobe sobre uma base alta de
 * tijolo, e o moleiro alcança as pás e o rabo de uma galeria de madeira a meia altura. Soco de pedra, base oitavada de tijolo,
 * galeria com parapeito branco e escoras, corpo oitavado coberto de junco, boné em casco de barco e o rabo que desce à galeria.
 * Tem 0,44 de altura (0,55 com as pás): na escala do marco passa das cumeeiras. `far` = a versão leve do zoom aberto.
 */
export function stellingmolenGeometry(P: Prims, [wall, roof, det]: C3, win: Col, door: Col, far = false): THREE.BufferGeometry {
  const DECK = 0.2, BODY_TOP = 0.362, c8 = Math.cos(Math.PI / 8);
  /** Distância do eixo à face da base de tijolo na altura `y`. */
  const base = (y: number) => 0.074 - (0.016 * (y - 0.022)) / (DECK - 0.022);
  const upper = (y: number) => 0.056 - (0.014 * (y - DECK)) / (BODY_TOP - DECK);
  const parts: SPart[] = [
    { geo: loft([poly(0, 0.086), poly(0.022, 0.08)], [false, true]), color: '#8f887c', grad: [0.8, 1.02, 0, 0.022] },
    { geo: loft([poly(0.022, base(0.022)), poly(DECK, base(DECK))], [false, false]), color: wall, grad: [0.82, 1.05, 0.022, DECK] },
    { geo: loft([poly(DECK, upper(DECK)), poly(BODY_TOP, upper(BODY_TOP))], [false, true]), color: roof, grad: [0.92, 1.12, DECK, BODY_TOP] },
    // Tabuado da galeria.
    { geo: hoop(DECK - 0.008, 0.084, 0.026, 0.008), color: '#7d6549' },
    // Boné: casco de barco virado, mais comprido no sentido do eixo das pás.
    { geo: lathe([[0.045, BODY_TOP - 0.002], [0.052, 0.374], [0.05, 0.397], [0.04, 0.42], [0.022, 0.435], [0, 0.44]], far ? 6 : 10).scale(1, 1, 1.18), color: shade(roof, 0.86), soft: 70, grad: [0.86, 1.14, BODY_TOP, 0.44] },
  ];
  if (far) return sculpt(P, parts);
  // Parapeito branco: corrimão, travessa e um pilarete em cada canto; escoras da galeria até a parede de tijolo.
  parts.push({ geo: hoop(DECK + 0.024, 0.107, 0.0024, 0.0045), color: TRIM }, { geo: hoop(DECK + 0.011, 0.107, 0.0014, 0.003), color: TRIM });
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), R = 0.107 / c8;
    parts.push({ geo: P.box(0.0046, 0.027, 0.0046, cs * R, DECK, sn * R), color: TRIM });
    const r0 = 0.1 / c8, r1 = (base(0.118) + 0.002) / c8;
    parts.push({ geo: P.strut([cs * r0, DECK - 0.008, sn * r0], [cs * r1, 0.118, sn * r1], 0.0048), color: det });
  }
  // Cordão de arenito no pé da base, portas (uma de cada lado: uma delas fica sempre fora do giro das pás) e janelas.
  parts.push({ geo: loft([poly(0.022, base(0.022) + 0.003), poly(0.03, base(0.03) + 0.003)], [true, true]), color: '#d9cfb8' });
  for (const a of [0, Math.PI]) {
    parts.push({ geo: onFace(P.box(0.026, 0.044, 0.004), a, base(0.05) - 0.001, 0.022), color: door });
    parts.push({ geo: onFace(P.box(0.032, 0.005, 0.005), a, base(0.068) - 0.001, 0.066), color: TRIM });
  }
  for (const a of [Math.PI / 2, -Math.PI / 2]) {
    parts.push({ geo: onFace(P.box(0.014, 0.022, 0.004), a, base(0.13) - 0.0012, 0.115), color: win, glow: 1 });
    parts.push({ geo: onFace(P.box(0.018, 0.003, 0.005), a, base(0.115) - 0.0012, 0.112), color: TRIM });
  }
  parts.push({ geo: onFace(P.box(0.016, 0.03, 0.004), Math.PI, upper(DECK + 0.02) - 0.001, DECK), color: door });
  for (const a of [Math.PI / 4, (-3 * Math.PI) / 4, (3 * Math.PI) / 4]) parts.push({ geo: onFace(P.box(0.012, 0.016, 0.004), a, upper(0.29) - 0.0012, 0.275), color: win, glow: 1 });
  // Tábua da frente do boné (baard), eixo das pás e o rabo: a viga que desce do boné até a galeria, com as duas escoras.
  parts.push({ geo: P.box(0.054, 0.012, 0.004, 0, BODY_TOP + 0.002, 0.06), color: TRIM });
  parts.push({ geo: P.cyl(0.0068, 0.0068, 0.034, 6).rotateX(Math.PI / 2).translate(0, STELLING_HUB.y, STELLING_HUB.z - 0.034), color: '#3e3530' });
  parts.push({ geo: P.strut([0, 0.412, -0.05], [0, DECK + 0.014, -0.099], 0.006), color: det });
  for (const s of [1, -1]) parts.push({ geo: P.strut([s * 0.045, 0.386, -0.012], [0, DECK + 0.07, -0.085], 0.0042), color: det });
  parts.push({ geo: P.box(0.03, 0.005, 0.005, 0, DECK + 0.016, -0.099), color: det });
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- torre de igreja

/**
 * Igreja de tijolo da cidade de canal, à maneira de Hendrick de Keyser (Zuiderkerk, Westerkerk): nave de tijolo com telhado
 * íngreme de ardósia, janelas altas entre contrafortes de arenito e, na frente (+z), a torre: fuste quadrado de tijolo com
 * cordões de arenito, sineira, relógios, balaustrada com pináculos, um andar recuado de arenito e duas lanternas oitavadas
 * de madeira e chumbo, rematadas pela coroa azul com o globo dourado. Tem 0,63 de altura: a silhueta mais alta da vila.
 */
export function kerkGeometry(P: Prims, [wall, roof, det]: C3, win: Col, door: Col, far = false): THREE.BufferGeometry {
  const T = 0.078, TZ = 0.095, SH = 0.33; // lado e centro da torre, altura do fuste
  const NW = 0.13, NL = 0.19, NH = 0.135, NZ = TZ - T / 2 - NL / 2 + 0.006; // nave
  const LEAD = '#8d98a3', CROWN = '#3d68a8';
  const parts: SPart[] = [
    { geo: P.box(NW, NH, NL, 0, 0, NZ), color: wall, grad: [0.84, 1.05, 0, NH] },
    { geo: prism(NW + 0.014, 0.1, NL + 0.006, NH - 0.002, 0, NZ), color: roof, grad: [0.9, 1.1, NH, NH + 0.1] },
    { geo: P.box(T + 0.012, 0.014, T + 0.012, 0, 0, TZ), color: det },
    { geo: block(T, SH - 0.012, T, 0.003, 0, 0.012, TZ), color: wall, grad: [0.82, 1.06, 0, SH] },
    { geo: P.box(T + 0.016, 0.009, T + 0.016, 0, SH, TZ), color: det },
    // Andar de arenito recuado, as duas lanternas e a coroa.
    { geo: block(0.056, 0.07, 0.056, 0.003, 0, SH + 0.009, TZ), color: det, grad: [0.9, 1.06, SH, SH + 0.08] },
    { geo: P.box(0.066, 0.006, 0.066, 0, SH + 0.079, TZ), color: det },
    { geo: loft([poly(SH + 0.085, 0.0235, 8, 0, TZ), poly(SH + 0.14, 0.0215, 8, 0, TZ)], [false, true]), color: LEAD, grad: [0.9, 1.08, SH + 0.085, SH + 0.14] },
    { geo: loft([poly(SH + 0.14, 0.028, 8, 0, TZ), poly(SH + 0.146, 0.028, 8, 0, TZ)], [true, true]), color: det },
    { geo: loft([poly(SH + 0.146, 0.0155, 8, 0, TZ), poly(SH + 0.184, 0.0145, 8, 0, TZ)], [false, true]), color: LEAD },
    { geo: loft([poly(SH + 0.184, 0.02, 8, 0, TZ), poly(SH + 0.189, 0.02, 8, 0, TZ)], [true, true]), color: det },
    { geo: lathe([[0.012, SH + 0.189], [0.0215, SH + 0.201], [0.0205, SH + 0.216], [0.012, SH + 0.232], [0.0052, SH + 0.243], [0.004, SH + 0.262], [0, SH + 0.264]], far ? 6 : 9, 0, TZ), color: CROWN, soft: 65, grad: [0.86, 1.16, SH + 0.189, SH + 0.262] },
    { geo: P.oct(0.0085).translate(0, SH + 0.27, TZ), color: GOLD, glow: 0.4 },
  ];
  if (far) return sculpt(P, parts);
  parts.push({ geo: P.box(0.0022, 0.032, 0.0022, 0, SH + 0.276, TZ), color: GOLD }, { geo: P.box(0.014, 0.0022, 0.0022, 0, SH + 0.296, TZ), color: GOLD });
  // Cordões de arenito, sineira, relógios e pináculos da balaustrada.
  for (const y of [0.112, 0.214]) parts.push({ geo: P.box(T + 0.007, 0.006, T + 0.007, 0, y, TZ), color: det });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    parts.push({ geo: onFace(P.box(0.02, 0.058, 0.004), a, T / 2 - 0.001, 0.136, 0, TZ), color: DARK });
    parts.push({ geo: onFace(new THREE.CircleGeometry(0.018, 12), a, T / 2 + 0.002, 0.272, 0, TZ), color: '#f4ecd8', glow: 0.3 });
    parts.push({ geo: onFace(new THREE.CircleGeometry(0.0215, 12), a, T / 2 + 0.001, 0.272, 0, TZ), color: GOLD });
    parts.push({ geo: onFace(P.box(0.018, 0.04, 0.004), a, 0.027, SH + 0.022, 0, TZ), color: DARK });
    parts.push({ geo: onFace(P.box(0.009, 0.034, 0.003), a, 0.0222, SH + 0.094, 0, TZ), color: DARK });
    const c = a + Math.PI / 4, R = (T / 2 + 0.003) * Math.SQRT2;
    parts.push({ geo: P.cone(0.0065, 0.03, 4, Math.sin(c) * R, SH + 0.009, TZ + Math.cos(c) * R), color: det });
  }
  // Portal de arenito na torre; janelas altas e contrafortes na nave; lanternim na cumeeira.
  parts.push({ geo: P.box(0.036, 0.056, 0.004, 0, 0.014, TZ + T / 2 + 0.0006), color: det }, { geo: P.box(0.026, 0.046, 0.005, 0, 0.014, TZ + T / 2 + 0.0008), color: door });
  for (const s of [1, -1]) {
    for (const z of [-0.06, 0, 0.06]) parts.push({ geo: P.box(0.004, 0.07, 0.02, s * (NW / 2 + 0.0004), 0.04, NZ + z), color: win, glow: 1 });
    for (const z of [-0.09, -0.03, 0.03]) parts.push({ geo: P.box(0.01, 0.1, 0.012, s * (NW / 2 + 0.004), 0, NZ + z), color: det, grad: [0.86, 1.04, 0, 0.1] });
  }
  parts.push({ geo: P.box(0.05, 0.075, 0.004, 0, 0.045, NZ - NL / 2 - 0.0004), color: win, glow: 1 });
  parts.push({ geo: P.box(0.014, 0.022, 0.014, 0, NH + 0.09, NZ - 0.05), color: LEAD }, { geo: P.cone(0.0125, 0.034, 4, 0, NH + 0.112, NZ - 0.05), color: roof });
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- maravilha: a prefeitura de Van Campen

/**
 * Corpo da maravilha da Holanda: a prefeitura de Amsterdã de Jacob van Campen (1648 a 1665, hoje o Palácio Real). Bloco largo
 * de arenito amarelado sobre embasamento baixo, com o avanço central de sete vãos sob o frontão e os pavilhões de canto;
 * pilastras, três fiadas de janelas, as sete arcadas pequenas no lugar de uma porta grande, telhado baixo de ardósia e, no
 * meio, a torre da cúpula: tambor oitavado de arcos e colunas, cúpula e lanterna. Estátuas de bronze no frontão.
 */
export function stadhuisParts(P: Prims, [stone, slate, gold]: C3, win: Col): SPart[] {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const W = 0.64, D = 0.3, B = 0.04, H = 0.205, TOP = B + H, light = shade(stone, 1.07);
  add(P.box(W + 0.02, B, D + 0.02), shade(stone, 0.84), { grad: [0.9, 1.05, 0, B] });
  add(P.box(W, H, D, 0, B), stone, { grad: [0.9, 1.05, B, TOP] });
  add(P.box(W + 0.03, 0.012, D + 0.056, 0, TOP), light);
  /** Avanço de cada vão de janela sobre a fachada: o corpo central e os pavilhões saem da parede. */
  const proud = (x: number) => (Math.abs(x) < 0.125 ? 0.021 : Math.abs(x) > W / 2 - 0.092 ? 0.017 : 0) + 0.0012;
  for (const s of [1, -1]) {
    const flip = (g: THREE.BufferGeometry) => (s > 0 ? g : g.rotateY(Math.PI));
    add(P.box(0.25, TOP, 0.02, 0, 0, s * (D / 2 + 0.01)), stone, { grad: [0.86, 1.05, 0, TOP] });
    for (const x of [-1, 1]) add(P.box(0.092, H, 0.016, x * (W / 2 - 0.046), B, s * (D / 2 + 0.008)), stone, { grad: [0.9, 1.05, B, TOP] });
    // Frontão raso com o tímpano claro e as três estátuas.
    add(prism(0.25, 0.058, 0.03, TOP + 0.012, 0, s * (D / 2 + 0.008)), stone);
    add(flip(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.105, 0.006, 0, 0.105, 0.006, 0, 0, 0.05, 0], 3))).translate(0, TOP + 0.012, s * (D / 2 + 0.0236)), light);
    for (const [x, y] of [[0, TOP + 0.07], [-0.118, TOP + 0.012], [0.118, TOP + 0.012]]) {
      add(P.box(0.008, 0.022, 0.006, x, y, s * (D / 2 + 0.012)), gold, { glow: 0.15 });
      add(P.oct(0.005).translate(x, y + 0.027, s * (D / 2 + 0.012)), gold, { glow: 0.15 });
    }
    // Pilastras do avanço central e as sete arcadas pequenas do térreo.
    for (let k = 0; k < 8; k++) add(P.box(0.006, H - 0.008, 0.003, -0.126 + k * 0.036, B + 0.002, s * (D / 2 + 0.0215)), light);
    for (let k = 0; k < 7; k++) add(flip(pane(0.016, 0.026)).translate(-0.108 + k * 0.036, 0.004, s * (D / 2 + 0.0204)), DARK);
    // Janelas: 17 vãos em duas fiadas altas e uma baixa no embasamento.
    for (let k = 0; k < 17; k++) {
      const x = (k - 8) * 0.036, z = s * (D / 2 + proud(x));
      add(flip(pane(0.016, 0.05)).translate(x, B + 0.03, z), win, { glow: 1 });
      add(flip(pane(0.016, 0.036)).translate(x, B + 0.118, z), win, { glow: 1 });
      if (Math.abs(x) > 0.125) add(flip(pane(0.014, 0.014)).translate(x, 0.014, s * (D / 2 + 0.0112)), win, { glow: 0.6 });
    }
  }
  for (const s of [1, -1]) for (let k = 0; k < 7; k++) {
    const z = (k - 3) * 0.036;
    for (const [y, h] of [[B + 0.03, 0.05], [B + 0.118, 0.036]]) add(pane(0.016, h).rotateY((s * Math.PI) / 2).translate(s * (W / 2 + 0.0012), y, z), win, { glow: 1 });
  }
  // Telhado baixo de quatro águas, chaminés e a torre da cúpula.
  add(loft([rect(TOP + 0.012, W / 2 - 0.004, D / 2 - 0.004), rect(TOP + 0.06, W / 2 - 0.11, 0.03)], [false, true]), slate, { grad: [0.9, 1.12, TOP, TOP + 0.06] });
  for (const [x, z] of [[-0.21, 0.06], [0.21, 0.06], [-0.21, -0.06], [0.21, -0.06]]) add(P.box(0.02, 0.04, 0.014, x, TOP + 0.028, z), stone);
  const D0 = TOP + 0.085, D1 = D0 + 0.085, c8 = Math.cos(Math.PI / 8);
  add(P.box(0.124, 0.05, 0.124, 0, TOP + 0.036), stone, { grad: [0.9, 1.04, TOP + 0.036, D0] });
  add(P.box(0.134, 0.006, 0.134, 0, D0 - 0.004), light);
  add(loft([poly(D0, 0.05), poly(D1, 0.05)], [false, true]), stone, { grad: [0.92, 1.05, D0, D1] });
  add(loft([poly(D1, 0.059), poly(D1 + 0.008, 0.059)], [true, true]), light);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, v = a + Math.PI / 8, R = 0.05 / c8 + 0.002;
    add(onFace(pane(0.024, 0.056), a, 0.0506, D0 + 0.014), win, { glow: 0.7 });
    add(P.cyl(0.0036, 0.0036, 0.085, 5, Math.sin(v) * R, D0, Math.cos(v) * R), light);
  }
  add(lathe([[0.053, D1 + 0.008], [0.051, D1 + 0.03], [0.041, D1 + 0.056], [0.027, D1 + 0.074], [0.013, D1 + 0.083]], 12), slate, { soft: 70, grad: [0.86, 1.18, D1, D1 + 0.083] });
  const L0 = D1 + 0.082;
  add(P.cyl(0.011, 0.0125, 0.032, 8, 0, L0), light);
  for (let k = 0; k < 4; k++) add(onFace(pane(0.007, 0.02), (k * Math.PI) / 2, 0.0118, L0 + 0.006), win, { glow: 0.7 });
  add(P.cone(0.015, 0.022, 8, 0, L0 + 0.032), slate);
  add(P.cyl(0.0016, 0.0022, 0.03, 4, 0, L0 + 0.05), gold);
  return parts;
}

// ---------------------------------------------------------------- Centro da vila

export interface WaagColors {
  /** Tijolo, telha e parede da casa do tema; arenito, ardósia; madeira, pedra do calçamento, janela e porta. */
  brick: Col; tile: Col; plank: Col; sand: Col; slate: Col; wood: Col; stone: Col; win: Col; door: Col;
}

/**
 * As quatro eras do Centro da vila numa cidade de canal, no lugar do castelo de todos os temas: (0) casas de tábua com telhado
 * de junco em volta do fogo, sobre o aterro; (1) a casa da balança de tijolo, de empenas escalonadas, com o alpendre e os
 * queijos à porta; (2) a prefeitura de empena escalonada e venezianas vermelhas, com a torre do sino de remate em bulbo;
 * (3) a Waag: o bloco de tijolo de torreões redondos com coruchéus de ardósia e a torre oitavada no meio. Cabe num raio de
 * ~0,26. Devolve as partes e os mastros das bandeiras [x, y, z, altura], que o `centerGeometry` desenha na cor da casa.
 */
export function waagCenterParts(P: Prims, era: number, c: WaagColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const lit = { glow: 1 };
  if (era <= 0) {
    // Aldeia de pôlder: três casas de tábua escura com a empena para o fogo, o varal de peixe e as pedras da fogueira.
    const reed = '#a89a72';
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / 3, x = Math.cos(a) * 0.155, z = Math.sin(a) * 0.155;
      add(facing(P.box(0.074, 0.046, 0.1), x, z), c.plank, { grad: [0.84, 1.04, 0, 0.046] });
      add(facing(prism(0.088, 0.07, 0.112, 0.044), x, z), reed, { grad: [0.84, 1.1, 0.044, 0.114] });
      add(facing(P.box(0.02, 0.034, 0.004, 0, 0, 0.051), x, z), c.door);
      add(facing(P.box(0.014, 0.014, 0.004, 0, 0.056, 0.0545), x, z), DARK);
    }
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      add(P.box(0.012, 0.008, 0.012, Math.cos(a) * 0.036, 0, Math.sin(a) * 0.036), c.stone);
    }
    add(P.cyl(0.005, 0.005, 0.05, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(0, 0.006, 0), c.wood);
    add(P.cyl(0.005, 0.005, 0.05, 5).rotateZ(Math.PI / 2).rotateY(-0.6).translate(0, 0.006, 0), c.wood);
    add(P.cone(0.022, 0.05, 6, 0, 0.006), '#ff9a3c', lit);
    add(P.cone(0.012, 0.072, 5, 0.004, 0.006, -0.003), '#ffd36a', lit);
    add(P.box(0.005, 0.07, 0.005, -0.2, 0, -0.05), c.wood);
    add(P.box(0.005, 0.07, 0.005, -0.2, 0, 0.07), c.wood);
    add(P.box(0.003, 0.003, 0.12, -0.2, 0.065, 0.01), c.wood);
    for (const z of [-0.025, 0, 0.025, 0.05]) add(P.box(0.002, 0.026, 0.008, -0.2, 0.038, z), '#b9c0c4');
    return { parts, flags: [] };
  }
  /** Empena escalonada: degraus de tijolo com a capa de arenito, na parede de largura `w` (em x) posta em `z`. */
  const stepGable = (w: number, y: number, rh: number, x: number, z: number, n = 4) => {
    const sh = rh / n + 0.004;
    for (let i = 0; i < n; i++) {
      const wd = w * (1 - i / n) + 0.01;
      add(P.box(wd, sh, 0.012, x, y + (i * rh) / n, z), c.brick);
      add(P.box(wd + 0.004, 0.004, 0.015, x, y + (i * rh) / n + sh, z), c.sand);
    }
  };
  if (era === 1) {
    // Casa da balança: salão de tijolo com a cumeeira ao longo de x, empenas escalonadas nas duas pontas e alpendre na frente.
    const W = 0.24, D = 0.14, H = 0.105, Y = 0.012, RH = 0.09;
    add(P.box(0.36, Y, 0.24), c.stone);
    add(P.box(W, H, D, 0, Y), c.brick, { grad: [0.84, 1.05, Y, Y + H] });
    add(prism(D + 0.012, RH, W - 0.01, Y + H - 0.002, 0, 0, true), c.tile, { grad: [0.9, 1.1, Y + H, Y + H + RH] });
    for (const s of [1, -1]) {
      const g0 = parts.length;
      stepGable(D, Y + H, RH, 0, 0);
      for (const p of parts.slice(g0)) p.geo.rotateY(Math.PI / 2).translate(s * (W / 2 - 0.004), 0, 0);
    }
    add(P.box(W + 0.004, 0.005, D + 0.004, 0, Y + 0.05), c.sand);
    add(P.box(0.2, 0.004, 0.04, 0, Y + 0.062, D / 2 + 0.018).rotateX(0), c.wood);
    for (const x of [-0.094, 0.094]) add(P.box(0.005, 0.062, 0.005, x, Y, D / 2 + 0.034), c.wood);
    add(P.box(0.044, 0.056, 0.004, 0, Y, D / 2 + 0.001), c.door);
    for (const x of [-0.085, -0.045, 0.045, 0.085]) for (const s of [1, -1]) add(P.box(0.018, 0.022, 0.004, x, Y + 0.07, s * (D / 2 + 0.0006)), c.win, lit);
    // A balança de braços e os queijos empilhados à porta.
    add(P.box(0.004, 0.04, 0.004, 0.14, Y, 0.095), c.wood);
    add(P.box(0.05, 0.003, 0.003, 0.14, Y + 0.04, 0.095), c.wood);
    for (const s of [-1, 1]) add(P.cyl(0.009, 0.009, 0.002, 7, 0.14 + s * 0.022, Y + 0.022, 0.095), '#8a7a5a');
    for (const [x, z, y] of [[-0.14, 0.09, 0], [-0.122, 0.096, 0], [-0.131, 0.092, 0.008], [-0.15, 0.104, 0]]) add(P.cyl(0.0095, 0.0095, 0.008, 8, x, Y + y, z), '#e8b93c');
    return { parts, flags: [[-0.2, 0, 0.1, 0.22], [0.2, 0, -0.1, 0.22]] };
  }
  if (era === 2) {
    // Prefeitura de empena: corpo de tijolo com a empena escalonada para a praça, escada de pedra e venezianas vermelhas;
    // ao lado, a torre do sino com a lanterna aberta e o bulbo de ardósia.
    const W = 0.2, D = 0.16, H = 0.13, Y = 0.012, RH = 0.105, X = -0.035, Z = -0.02, fz = Z + D / 2;
    add(P.box(0.4, Y, 0.3), c.stone);
    add(P.box(W, H, D, X, Y, Z), c.brick, { grad: [0.84, 1.05, Y, Y + H] });
    add(prism(W + 0.006, RH, D - 0.012, Y + H - 0.002, X, Z), c.tile, { grad: [0.9, 1.1, Y + H, Y + H + RH] });
    stepGable(W, Y + H, RH, X, fz - 0.004);
    stepGable(W, Y + H, RH, X, Z - D / 2 + 0.004);
    add(P.box(W + 0.004, 0.005, D + 0.004, X, Y + 0.064, Z), c.sand);
    add(P.box(0.07, 0.008, 0.03, X, Y, fz + 0.015), c.sand);
    add(P.box(0.05, 0.008, 0.02, X, Y + 0.008, fz + 0.01), c.sand);
    add(P.box(0.032, 0.05, 0.004, X, Y + 0.016, fz + 0.0006), c.door);
    for (const [y, h] of [[0.026, 0.026], [0.082, 0.03]] as const) for (const dx of [-0.062, 0.062]) {
      add(P.box(0.02, h, 0.004, X + dx, Y + y, fz + 0.0006), c.win, lit);
      for (const s of [-1, 1]) add(P.box(0.007, h, 0.003, X + dx + s * 0.0145, Y + y, fz + 0.0006), '#a8352c');
    }
    add(P.box(0.02, 0.03, 0.004, X, Y + 0.082, fz + 0.0006), c.win, lit);
    add(P.box(0.016, 0.02, 0.004, X, Y + H + 0.02, fz + 0.003), c.win, lit);
    const TX = 0.12, TZ = 0.01, T = 0.066, SH = 0.29;
    add(block(T, SH, T, 0.003, TX, Y, TZ), c.brick, { grad: [0.82, 1.06, Y, Y + SH] });
    for (const y of [0.11, 0.21]) add(P.box(T + 0.006, 0.005, T + 0.006, TX, Y + y, TZ), c.sand);
    add(P.box(T + 0.014, 0.008, T + 0.014, TX, Y + SH, TZ), c.sand);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      add(onFace(P.box(0.016, 0.03, 0.004), a, T / 2 - 0.001, Y + 0.14, TX, TZ), c.win, lit);
      add(onFace(new THREE.CircleGeometry(0.014, 10), a, T / 2 + 0.0016, Y + 0.25, TX, TZ), '#f4ecd8', { glow: 0.3 });
      add(onFace(P.box(0.011, 0.03, 0.003), a, 0.0224, Y + SH + 0.014, TX, TZ), DARK);
    }
    add(loft([poly(Y + SH + 0.008, 0.0235, 8, TX, TZ), poly(Y + SH + 0.052, 0.022, 8, TX, TZ)], [false, true]), c.sand);
    add(loft([poly(Y + SH + 0.052, 0.028, 8, TX, TZ), poly(Y + SH + 0.057, 0.028, 8, TX, TZ)], [true, true]), c.sand);
    add(lathe([[0.018, Y + SH + 0.057], [0.026, Y + SH + 0.07], [0.024, Y + SH + 0.086], [0.012, Y + SH + 0.104], [0.005, Y + SH + 0.116], [0.003, Y + SH + 0.136]], 9, TX, TZ), c.slate, { soft: 65, grad: [0.86, 1.16, Y + SH + 0.057, Y + SH + 0.13] });
    return { parts, flags: [[TX, Y + SH + 0.13, TZ, 0.1], [-0.2, 0, 0.13, 0.2]] };
  }
  // A Waag: bloco de tijolo com faixas de arenito, quatro torreões redondos de coruchéu de ardósia, portal de arenito e, no
  // meio do telhado, a torre oitavada.
  const W = 0.26, D = 0.18, H = 0.15, Y = 0.014;
  add(P.box(0.46, Y, 0.36), c.stone);
  add(P.box(W, H, D, 0, Y), c.brick, { grad: [0.84, 1.05, Y, Y + H] });
  for (const y of [0.05, 0.1]) add(P.box(W + 0.004, 0.005, D + 0.004, 0, Y + y), c.sand);
  add(P.box(W + 0.012, 0.008, D + 0.012, 0, Y + H), c.sand);
  add(loft([rect(Y + H + 0.008, W / 2 + 0.004, D / 2 + 0.004), rect(Y + H + 0.075, 0.06, 0.02)], [false, true]), c.slate, { grad: [0.9, 1.12, Y + H, Y + H + 0.075] });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const tx = (x * W) / 2, tz = (z * D) / 2, th = 0.2;
    add(P.cyl(0.04, 0.042, th, 10, tx, Y, tz), c.brick, { grad: [0.82, 1.06, Y, Y + th] });
    for (const y of [0.05, 0.1, 0.15]) add(P.cyl(0.0425, 0.0425, 0.005, 10, tx, Y + y, tz), c.sand);
    add(P.cyl(0.046, 0.044, 0.008, 10, tx, Y + th, tz), c.sand);
    add(P.cone(0.049, 0.1, 10, tx, Y + th + 0.008, tz), c.slate, { grad: [0.9, 1.14, Y + th, Y + th + 0.108] });
    add(P.oct(0.007).translate(tx, Y + th + 0.112, tz), GOLD, { glow: 0.3 });
    const a = Math.atan2(x, z);
    add(onFace(P.box(0.012, 0.024, 0.004), a, 0.0395, Y + 0.115, tx, tz), c.win, lit);
  }
  add(P.box(0.064, 0.094, 0.012, 0, Y, D / 2 + 0.004), c.sand);
  add(P.box(0.04, 0.066, 0.004, 0, Y, D / 2 + 0.0095), c.door);
  add(prism(0.07, 0.026, 0.014, Y + 0.094, 0, D / 2 + 0.004), c.sand);
  for (const s of [1, -1]) {
    for (const x of [-0.07, 0.07]) for (const y of [0.016, 0.066, 0.112]) add(P.box(0.02, 0.026, 0.004, x, Y + y, s * (D / 2 + 0.0006)), c.win, lit);
    add(P.box(0.02, 0.026, 0.004, 0, Y + 0.112, s * (D / 2 + 0.0006)), c.win, lit);
  }
  const C0 = Y + H + 0.03, C1 = Y + H + 0.16;
  add(loft([poly(C0, 0.048), poly(C1, 0.044)], [false, true]), c.brick, { grad: [0.86, 1.06, C0, C1] });
  add(loft([poly(C1, 0.052), poly(C1 + 0.008, 0.052)], [true, true]), c.sand);
  for (let k = 0; k < 4; k++) add(onFace(P.box(0.016, 0.03, 0.004), (k * Math.PI) / 2, 0.0445, C1 - 0.05), c.win, lit);
  add(loft([poly(C1 + 0.008, 0.054), poly(C1 + 0.05, 0.03), poly(C1 + 0.12, 0.004)], [false, true]), c.slate, { grad: [0.9, 1.16, C1, C1 + 0.12] });
  add(P.oct(0.008).translate(0, C1 + 0.124, 0), GOLD, { glow: 0.3 });
  return { parts, flags: [[-0.21, 0, 0.165, 0.24], [0.21, 0, 0.165, 0.24]] };
}
