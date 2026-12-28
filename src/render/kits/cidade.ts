import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { block, lathe, loft, type SPart, type V3 } from './escultura';

// A cidade holandesa do estudo da arquitetura (docs/propostas/arquitetura/, piloto da Holanda): a fazenda de telhado em
// pirâmide do pôlder (stolp), a prefeitura de arenito de Van Campen (a maravilha) e as quatro eras do Centro da vila (das casas
// de tábua à Waag). O moinho de galeria e a igreja de tijolo são marcos gerados (`marcos*.ts`). As formas curvas (cúpula) saem das ferramentas de escultura e
// levam normais suaves (`soft`); as chaves entram em `Lib.softKeys`, que as manda para o material `reliefSoft`.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#241d19';
const GOLD = '#d9b44a';
const shade = (c: Col, f: number) => new THREE.Color(c).multiplyScalar(f);

/**
 * Anel regular de `n` lados com uma FACE virada para +z (e, no oitavado e no quadrado, também para ±x e -z): `r` é a distância
 * do centro à face, então uma janela posta em z = r encosta na parede.
 */
const poly = (y: number, r: number, n = 8, x = 0, z = 0): V3[] => {
  const R = r / Math.cos(Math.PI / n), out: V3[] = [];
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    out.push([x + Math.cos(a) * R, y, z + Math.sin(a) * R]);
  }
  return out;
};
/** Retângulo horizontal de meias medidas `hw` (x) e `hd` (z). */
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];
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

/** Stolp: planta e altura da parede e do telhado, na escala do kit (a peça o põe a 1,7 a 2×). */
const STOLP = { w: 0.118, h: 0.052, roof: 0.108 };

/**
 * Stolp, a fazenda do pôlder da Holanda do Norte: paredes baixas de tijolo em planta quadrada e, por cima, o telhado em
 * pirâmide de junco que abriga o feno, com a fiada de telha no beiral. Na frente (+z), a moradia: a porta com bandeira, as janelas de
 * guilhotina com as folhas pintadas e, no meio do junco, o "espelho", o pano de telha recortado que é a marca dessas fazendas. Do lado
 * +x, o portão do celeiro, alto, que sobe pelo beiral. Refeita em 28/12/2026: a de antes tinha uma porta mais baixa que uma pessoa, uma
 * janela só e as paredes nuas (pedido do Roger). A porta tem 0,043, uma pessoa na escala de 1,7.
 */
export function stolpGeometry(P: Prims, [wall, roof, det]: C3, door: Col, win: Col, far = false): THREE.BufferGeometry {
  const W = STOLP.w, H = STOLP.h, f = W / 2, e = f + 0.011, top = H + STOLP.roof, tile = '#a5553a', white = '#f1ead8';
  /** Meia largura do telhado na altura `y`: a barriga leve do junco. */
  const waist = H + STOLP.roof * 0.5, half = (y: number) => (y < waist ? e - 0.007 + ((e * 0.56 - e + 0.007) * (y - H - 0.008)) / (waist - H - 0.008) : (e * 0.56 * (top - y)) / (top - waist) + 0.004);
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, more: Partial<SPart> = {}) => parts.push({ geo, color, ...more });
  // Alicerce: na encosta o canto de baixo não fica no ar.
  add(P.box(W, 0.034, W, 0, -0.034, 0), shade(det, 0.65));
  add(P.box(W + 0.005, 0.007, W + 0.005), shade(det, 0.6));
  add(P.box(W, H - 0.007, W, 0, 0.007, 0), wall, { grad: [0.86, 1.04, 0, H] });
  add(P.box(W + 0.006, 0.004, W + 0.006, 0, H - 0.004), white);
  // Beiral de telha e, acima dele, o junco, com o capelo claro na ponta.
  add(loft([rect(H - 0.002, e, e), rect(H + 0.009, e - 0.007, e - 0.007)], [true, false]), tile);
  add(loft([rect(H + 0.008, e - 0.006, e - 0.006), rect(waist, half(waist), half(waist)), rect(top, 0.014, 0.004)], [false, true]), roof, { grad: [0.84, 1.1, H, top] });
  add(P.box(0.034, 0.005, 0.011, 0, top - 0.002, 0), shade(roof, 0.72));
  // O espelho: o pano de telha no junco da frente, com a borda branca em três degraus.
  const at = (y: number, x: number, o: number): V3 => [x, y, half(y) + o];
  const panel = (y0: number, y1: number, x0: number, x1: number, o: number) => loft([[at(y0, -x0, o), at(y0, x0, o), at(y0, x0, o - 0.006), at(y0, -x0, o - 0.006)], [at(y1, -x1, o), at(y1, x1, o), at(y1, x1, o - 0.006), at(y1, -x1, o - 0.006)]]);
  const y0 = H + 0.008, ym = H + 0.03, yt = H + 0.05;
  add(panel(y0, ym, 0.036, 0.028, 0.0046), white), add(panel(ym - 0.001, yt + 0.002, 0.022, 0.014, 0.0046), white);
  add(panel(y0, ym - 0.002, 0.0325, 0.0248, 0.0062), tile), add(panel(ym - 0.002, yt - 0.001, 0.0185, 0.0108, 0.0062), tile);
  // A janelinha do sótão dentro do espelho.
  add(P.box(0.013, 0.013, 0.012, 0, H + 0.013, half(H + 0.02) + 0.001), white);
  add(P.box(0.009, 0.0095, 0.003, 0, H + 0.0145, half(H + 0.02) + 0.0065), win, { glow: 1 });

  // A frente da moradia: porta verde de moldura branca e bandeira acesa; de cada lado, a janela de guilhotina e a folha pintada.
  const z = f + 0.0008;
  add(P.box(0.022, 0.0465, 0.004, 0, 0, z), white);
  add(P.box(0.0165, 0.036, 0.0035, 0, 0.002, z + 0.0014), door);
  add(P.box(0.0145, 0.0055, 0.0035, 0, 0.0392, z + 0.0014), win, { glow: 1 });
  add(P.box(0.028, 0.003, 0.012, 0, 0, z + 0.006), shade(det, 0.75));
  // De longe (`Lib.farGeo`) bastam o corpo, o telhado, o espelho e a porta.
  if (far) return P.kit(parts);
  for (const s of [-1, 1]) {
    const x = s * 0.0335;
    add(P.box(0.0165, 0.027, 0.0035, x, 0.015, z), white);
    add(P.box(0.0125, 0.0225, 0.0035, x, 0.0172, z + 0.001), win, { glow: 1 });
    add(P.box(0.0135, 0.0014, 0.0042, x, 0.028, z + 0.0012), white);
    add(P.box(0.019, 0.0022, 0.006, x, 0.0132, z + 0.0012), shade(det, 0.85));
    add(P.box(0.0065, 0.0225, 0.0028, x + s * 0.0122, 0.0172, z + 0.0006), door);
  }
  // Os lados: o portão do celeiro (+x), que corta o beiral sob um telhadinho próprio, e as janelas em meia-lua do estábulo.
  add(P.box(0.02, 0.058, 0.04, f - 0.0085, 0.004, -0.008), wall);
  add(prism(0.05, 0.02, 0.044, 0.061, 0.008, f - 0.007).rotateY(Math.PI / 2), roof);
  add(P.box(0.0035, 0.053, 0.034, f + 0.0016, 0.003, -0.008), white);
  for (const s of [-1, 1]) add(P.box(0.0035, 0.049, 0.0143, f + 0.0028, 0.004, -0.008 + s * 0.0077), door);
  for (const [s, zs] of [[1, [0.036]], [-1, [-0.034, -0.004, 0.028]]] as const) for (const q of zs) {
    add(P.box(0.0035, 0.0155, 0.0175, s * (f + 0.0004), 0.021, q), white);
    add(P.box(0.0035, 0.0115, 0.0135, s * (f + 0.0014), 0.023, q), win, { glow: 1 });
  }
  // As âncoras de ferro que prendem as vigas, a chaminé na cumeeira e o banco com os latões de leite à porta.
  for (const x of [-0.05, 0.05]) add(P.box(0.0016, 0.009, 0.002, x, 0.036, z + 0.0004), DARK);
  add(P.box(0.012, 0.03, 0.012, -0.012, top - 0.02, -0.005), wall), add(P.box(0.015, 0.0035, 0.015, -0.012, top + 0.009, -0.005), white);
  add(P.box(0.017, 0.0025, 0.007, 0.0355, 0.0085, z + 0.0085), door);
  for (const x of [0.029, 0.042]) add(P.box(0.002, 0.0085, 0.006, x, 0, z + 0.0085), door);
  for (const [x, zz] of [[-0.03, 0.0085], [-0.038, 0.0065]] as const) add(lathe([[0.0036, 0], [0.0038, 0.0085], [0.002, 0.011], [0.0025, 0.0135], [0, 0.0135]], 6, x, z + zz), '#b9c0c2');
  return P.kit(parts);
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
  /**
   * Embasamento baixo de tijolo escuro, da largura das paredes, enterrado um fio no chão. Não há placa em volta: a praça é o
   * chão de terra batida da peça (o Roger não gosta de laje sob as coisas).
   */
  const SINK = 0.006, T_ERA2 = 0.066, base = new THREE.Color(c.brick).multiplyScalar(0.62);
  const footing = (w: number, d: number, y: number, x = 0, z = 0) => add(P.box(w + 0.012, y + SINK, d + 0.012, x, -SINK, z), base);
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
    footing(W, D, Y);
    add(P.box(W, H, D, 0, Y), c.brick, { grad: [0.84, 1.05, Y, Y + H] });
    add(prism(D + 0.012, RH, W - 0.01, Y + H - 0.002, 0, 0, true), c.tile, { grad: [0.9, 1.1, Y + H, Y + H + RH] });
    for (const s of [1, -1]) {
      const g0 = parts.length;
      stepGable(D, Y + H, RH, 0, 0);
      for (const p of parts.slice(g0)) p.geo.rotateY(Math.PI / 2).translate(s * (W / 2 - 0.004), 0, 0);
    }
    add(P.box(W + 0.004, 0.005, D + 0.004, 0, Y + 0.05), c.sand);
    add(P.box(0.2, 0.004, 0.04, 0, Y + 0.062, D / 2 + 0.018).rotateX(0), c.wood);
    for (const x of [-0.094, 0.094]) add(P.box(0.005, Y + 0.062, 0.005, x, 0, D / 2 + 0.034), c.wood);
    add(P.box(0.044, 0.056, 0.004, 0, Y, D / 2 + 0.001), c.door);
    for (const x of [-0.085, -0.045, 0.045, 0.085]) for (const s of [1, -1]) add(P.box(0.018, 0.022, 0.004, x, Y + 0.07, s * (D / 2 + 0.0006)), c.win, lit);
    // A balança de braços e os queijos empilhados à porta.
    add(P.box(0.004, Y + 0.04, 0.004, 0.14, 0, 0.095), c.wood);
    add(P.box(0.05, 0.003, 0.003, 0.14, Y + 0.04, 0.095), c.wood);
    for (const s of [-1, 1]) add(P.cyl(0.009, 0.009, 0.002, 7, 0.14 + s * 0.022, Y + 0.022, 0.095), '#8a7a5a');
    for (const [x, z, y] of [[-0.14, 0.09, 0], [-0.122, 0.096, 0], [-0.131, 0.092, 0.008], [-0.15, 0.104, 0]]) add(P.cyl(0.0095, 0.0095, 0.008, 8, x, y, z), '#e8b93c');
    return { parts, flags: [[-0.2, 0, 0.1, 0.22], [0.2, 0, -0.1, 0.22]] };
  }
  if (era === 2) {
    // Prefeitura de empena: corpo de tijolo com a empena escalonada para a praça, escada de pedra e venezianas vermelhas;
    // ao lado, a torre do sino com a lanterna aberta e o bulbo de ardósia.
    const W = 0.2, D = 0.16, H = 0.13, Y = 0.012, RH = 0.105, X = -0.035, Z = -0.02, fz = Z + D / 2;
    footing(W, D, Y, X, Z);
    footing(T_ERA2, T_ERA2, Y, 0.12, 0.01);
    add(P.box(W, H, D, X, Y, Z), c.brick, { grad: [0.84, 1.05, Y, Y + H] });
    add(prism(W + 0.006, RH, D - 0.012, Y + H - 0.002, X, Z), c.tile, { grad: [0.9, 1.1, Y + H, Y + H + RH] });
    stepGable(W, Y + H, RH, X, fz - 0.004);
    stepGable(W, Y + H, RH, X, Z - D / 2 + 0.004);
    add(P.box(W + 0.004, 0.005, D + 0.004, X, Y + 0.064, Z), c.sand);
    add(P.box(0.07, Y + 0.008, 0.03, X, 0, fz + 0.015), c.sand);
    add(P.box(0.05, Y + 0.016, 0.02, X, 0, fz + 0.01), c.sand);
    add(P.box(0.032, 0.05, 0.004, X, Y + 0.016, fz + 0.0006), c.door);
    for (const [y, h] of [[0.026, 0.026], [0.082, 0.03]] as const) for (const dx of [-0.062, 0.062]) {
      add(P.box(0.02, h, 0.004, X + dx, Y + y, fz + 0.0006), c.win, lit);
      for (const s of [-1, 1]) add(P.box(0.007, h, 0.003, X + dx + s * 0.0145, Y + y, fz + 0.0006), '#a8352c');
    }
    add(P.box(0.02, 0.03, 0.004, X, Y + 0.082, fz + 0.0006), c.win, lit);
    add(P.box(0.016, 0.02, 0.004, X, Y + H + 0.02, fz + 0.003), c.win, lit);
    const TX = 0.12, TZ = 0.01, T = T_ERA2, SH = 0.29;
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
  footing(W, D, Y);
  // Os torreões têm o embasamento redondo deles; o degrau à porta cobre a soleira.
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) add(P.cyl(0.047, 0.049, Y + SINK, 10, x, -SINK, z), base);
  add(P.box(0.07, Y, 0.022, 0, 0, D / 2 + 0.014), c.sand);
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
