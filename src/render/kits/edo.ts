import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';
import type { Prims } from './inverno';
import { onFace, prism } from './cidade';
import { lathe, loft, sculpt, type SPart, type V3 } from './escultura';
import { MARK_LIGHTS } from './luzes';

// O Japão de Edo do estudo da arquitetura (docs/propostas/arquitetura/ESTUDO.md, seção Oriente, decisão D3): os telhados da
// casa de comerciante (duas águas de telha com o beiral para a rua, o de quatro águas com empena e o de colmo da primeira
// era), o pagode de cinco andares e o santuário xintoísta com o torii, marcos em escala e esculpidos, com versão leve de
// longe, e as quatro eras do Centro da vila (`center: 'joka'`), da aldeia de colmo à torre do castelo.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#2a2420';
const shade = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);
/** Retângulo horizontal de meias medidas `hw` (x) e `hd` (z). */
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];
/**
 * Anel de oito pontos de um beiral japonês: os quatro cantos sobem `lift` (o arrebitado do beiral) e os meios dos lados
 * ficam em `y`.
 */
const ring8 = (y: number, hw: number, hd: number, lift = 0, x = 0, z = 0): V3[] => [
  [x + hw, y + lift, z - hd], [x + hw, y, z], [x + hw, y + lift, z + hd], [x, y, z + hd],
  [x - hw, y + lift, z + hd], [x - hw, y, z], [x - hw, y + lift, z - hd], [x, y, z - hd],
];
/** Folha plana virada para +z, com a base em y = 0: depois `onFace` a encosta numa parede. */
const pane = (w: number, h: number, off = 0) => new THREE.PlaneGeometry(w, h).translate(off, h / 2, 0);
/** Triângulo virado para +z, com a base em y = 0 (o pano de reboco de uma empena). */
const triPane = (w: number, h: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0]), 3));
  return g;
};

// ---------------------------------------------------------------- telhados das casas

/**
 * Uma água de telha levemente côncava (o `teri` do telhado japonês): tira de espessura `t` do beiral (`ze`, `ye`) à
 * cumeeira (z = 0, `yr`), com uma dobra no meio abaixo da reta, de x = -`len`/2 a +`len`/2. `s` = lado (+z ou -z).
 */
function slope(len: number, ze: number, ye: number, yr: number, s: number, t = 0.006): THREE.BufferGeometry {
  const zm = ze * 0.5, ym = ye + (yr - ye) * 0.42;
  const at = (x: number): V3[] => [[x, ye, s * ze], [x, ym, s * zm], [x, yr, 0], [x, yr - t, 0], [x, ym - t, s * zm], [x, ye - t, s * ze]];
  return loft([at(-len / 2), at(len / 2)]);
}

/** Altura da cumeeira do `kirizuma` sobre a parede: a empena de reboco da parede (`wallGeometry`) usa a mesma. */
export const kirizumaRise = (d: number) => d * 0.32 + 0.012;

/**
 * Telhado da machiya (`kirizuma`, duas águas): a cumeeira corre paralela à rua e o beiral fundo cai para ela (`hirairi`), em
 * telha cinza de forno, com as águas levemente côncavas, a telha de cumeeira e o remate (`onigawara`) nas duas pontas. A
 * empena é de reboco e sobe com a parede.
 */
export function kirizumaRoof(T: KitTools, w: number, h: number, d: number): { parts: KitPart[]; top: number } {
  const ov = 0.02, gv = 0.009, rh = kirizumaRise(d), ye = h - 0.005, yr = h + rh, L = w + gv * 2;
  const parts: KitPart[] = [];
  for (const s of [1, -1]) parts.push({ geo: slope(L, d / 2 + ov, ye, yr, s), color: '#fff', tint: 1, bands: T.roofBands(ye, yr) });
  parts.push({ geo: T.box(L + 0.004, 0.007, 0.011, 0, yr - 0.002), color: '#b4b4b4', tint: 1 });
  for (const s of [1, -1]) parts.push({ geo: T.box(0.006, 0.012, 0.013, s * (L / 2 + 0.001), yr - 0.004), color: '#a2a2a2', tint: 1 });
  return { parts, top: yr + 0.005 };
}

/**
 * Telhado de quatro águas com empena (`irimoya`): a saia de quatro águas em volta e, por cima, as duas águas com a empena de
 * reboco claro. É o telhado da estalagem, da casa do chefe da aldeia e dos salões.
 */
export function irimoyaRoof(T: KitTools, w: number, h: number, d: number): { parts: KitPart[]; top: number } {
  const o = 0.02, ye = h - 0.005, r1 = 0.026, tw = w * 0.31, td = d * 0.25, yk = ye + r1, r2 = 0.03;
  const parts: KitPart[] = [];
  const skirt = loft([rect(ye - 0.005, w / 2 + o - 0.004, d / 2 + o - 0.004), rect(ye, w / 2 + o, d / 2 + o), rect(ye + r1 * 0.34, (w / 2 + o + tw) / 2, (d / 2 + o + td) / 2), rect(yk, tw, td)], [true, false]);
  parts.push({ geo: skirt, color: '#fff', tint: 1, bands: T.roofBands(ye, yk) });
  parts.push({ geo: prism(2 * td, r2, 2 * tw + 0.004, yk - 0.002, 0, 0, true), color: '#fff', tint: 1, bands: T.roofBands(yk, yk + r2) });
  for (const s of [1, -1]) parts.push({ geo: onFace(triPane(2 * td * 0.7, r2 * 0.7), (s * Math.PI) / 2, tw + 0.0028, yk), color: '#e9e0cc' });
  parts.push({ geo: T.box(2 * tw + 0.012, 0.006, 0.01, 0, yk + r2 - 0.004), color: '#b4b4b4', tint: 1 });
  for (const s of [1, -1]) parts.push({ geo: T.box(0.006, 0.011, 0.012, s * (tw + 0.007), yk + r2 - 0.006), color: '#a2a2a2', tint: 1 });
  return { parts, top: yk + r2 + 0.004 };
}

/**
 * Telhado de colmo (`kayabuki`): quatro águas grossas e íngremes de capim, com o beiral cortado reto e a cumeeira presa por
 * uma capa de casca com travessas. É o telhado da casa de lavrador (`minka`) e o da primeira era. A cor é a do colmo; a da
 * instância só a varia de leve.
 */
export function kayabukiRoof(T: KitTools, w: number, h: number, d: number): { parts: KitPart[]; top: number } {
  const o = 0.022, ye = h - 0.012, rh = 0.082, yr = h + rh, tw = Math.max(0.012, w * 0.3);
  const parts: KitPart[] = [];
  const g = loft([rect(ye, w / 2 + o - 0.007, d / 2 + o - 0.007), rect(ye + 0.011, w / 2 + o, d / 2 + o), rect(ye + 0.011 + (yr - ye) * 0.5, (w / 2 + o + tw) * 0.47, (d / 2 + o) * 0.42), rect(yr, tw, 0.006)], [true, true]);
  parts.push({ geo: g, color: '#c4a86c', tint: 0.2, bands: T.roofBands(ye, yr) });
  parts.push({ geo: T.box(2 * tw + 0.016, 0.008, 0.022, 0, yr - 0.004), color: '#7d6c4a' });
  for (const k of [-1, 0, 1]) parts.push({ geo: T.box(0.005, 0.006, 0.034, k * tw * 0.8, yr + 0.002), color: '#5c4c36' });
  return { parts, top: yr + 0.008 };
}

// ---------------------------------------------------------------- ferramentas dos marcos e do Centro

export interface EdoColors {
  /** Madeira escura, reboco claro, telha cinza de forno, pedra, colmo, vermelhão, ouro, casca de cipreste, parede de terra, janela. */
  wood: Col; plaster: Col; tile: Col; stone: Col; thatch: Col; red: Col; gold: Col; bark: Col; earth: Col; win: Col;
}

/** Ferramentas comuns às peças de Edo, sobre uma lista de partes. `far` = versão leve de longe (sem miudezas). */
function tools(P: Prims, c: EdoColors, parts: SPart[], far = false) {
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  /** Bloco de parede, com a base um tom abaixo. */
  const wall = (w: number, h: number, d: number, x: number, y: number, z: number, color: Col = c.plaster) => add(P.box(w, h, d, x, y, z), color, { grad: [0.84, 1.04, y, y + h] });
  /**
   * Telhado de telha de beiral arrebitado: do beiral (`hw` × `hd`, em `y`) sobe `rise` até o retângulo `tw` × `td`, em curva
   * côncava, com a testeira do beiral por baixo. `lift` é o quanto os cantos sobem.
   */
  const tiled = (hw: number, hd: number, y: number, rise: number, tw: number, td: number, x = 0, z = 0, lift = 0.006, color: Col = c.tile) => {
    const rings = far
      ? [rect(y, hw, hd, x, z), rect(y + rise, tw, td, x, z)]
      : [ring8(y - 0.004, hw - 0.004, hd - 0.004, lift, x, z), ring8(y, hw, hd, lift, x, z), ring8(y + rise * 0.34, (hw + tw) / 2, (hd + td) / 2, lift * 0.2, x, z), ring8(y + rise, tw, td, 0, x, z)];
    add(loft(rings, [true, false]), color, { grad: [0.84, 1.12, y - 0.004, y + rise], ...(far ? {} : { soft: 38 }) });
  };
  /** Cumeeira de telha com os remates nas pontas, ao longo de x (de z com `alongZ`). */
  const ridge = (len: number, y: number, x: number, z: number, alongZ = false, color: Col = c.tile) => {
    add(alongZ ? P.box(0.008, 0.006, len, x, y, z) : P.box(len, 0.006, 0.008, x, y, z), shade(color, 0.74));
    if (far) return;
    for (const s of [1, -1]) add(alongZ ? P.box(0.01, 0.011, 0.005, x, y - 0.001, z + (s * len) / 2) : P.box(0.005, 0.011, 0.01, x + (s * len) / 2, y - 0.001, z), shade(color, 0.66));
  };
  /** Duas águas de telha com beiral: a cumeeira corre em x (`alongZ` = em z), com a empena de reboco. Devolve a altura da cumeeira. */
  const gable = (w: number, len: number, y: number, rise: number, x = 0, z = 0, alongZ = false, color: Col = c.tile, end: Col = c.plaster) => {
    add(prism(w + 0.022, rise + 0.004, len + 0.012, y - 0.004, x, z, !alongZ), color, { grad: [0.84, 1.12, y - 0.004, y + rise] });
    if (!far) for (const s of [1, -1]) add(onFace(triPane(w * 0.78, rise * 0.74), alongZ ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2, len / 2 + 0.0068, y, x, z), end);
    ridge(len + 0.016, y + rise - 0.003, x, z, alongZ, color);
    return y + rise;
  };
  /** Quatro águas com empena (`irimoya`) de cumeeira em x; `shachi` põe os dois peixes dourados na cumeeira. Devolve o topo. */
  const irimoya = (hw: number, hd: number, y: number, x = 0, z = 0, color: Col = c.tile, shachi = false) => {
    const r1 = hd * 0.44, tw = hw * 0.58, td = hd * 0.46, r2 = td * 1.1;
    tiled(hw, hd, y, r1, tw, td, x, z, hd * 0.12, color);
    add(prism(2 * td, r2, 2 * tw + 0.004, y + r1 - 0.002, x, z, true), color, { grad: [0.86, 1.12, y + r1, y + r1 + r2] });
    if (!far) for (const s of [1, -1]) add(onFace(triPane(2 * td * 0.7, r2 * 0.7), (s * Math.PI) / 2, tw + 0.0028, y + r1, x, z), c.plaster);
    const yt = y + r1 + r2;
    ridge(2 * tw + 0.012, yt - 0.004, x, z, false, color);
    if (shachi && !far) {
      for (const s of [1, -1]) {
        const sx = x + s * (tw + 0.004);
        add(P.oct(0.0065).scale(0.8, 1.25, 0.8).translate(sx, yt + 0.008, z), c.gold, { glow: 0.25 });
        add(P.strut([sx, yt + 0.012, z], [sx - s * 0.008, yt + 0.024, z], 0.0045), c.gold, { glow: 0.25 });
      }
    }
    return yt;
  };
  /** Colmo de quatro águas com a capa da cumeeira (a `minka`). */
  const thatch = (hw: number, hd: number, y: number, rise: number, x = 0, z = 0) => {
    const tw = Math.max(0.008, hw - hd * 0.8);
    add(loft([rect(y - 0.01, hw - 0.006, hd - 0.006, x, z), rect(y, hw, hd, x, z), rect(y + rise * 0.5, (hw + tw) * 0.5, hd * 0.46, x, z), rect(y + rise, tw, 0.005, x, z)], [true, true]), c.thatch, { grad: [0.78, 1.1, y - 0.01, y + rise] });
    add(P.box(2 * tw + 0.012, 0.007, 0.018, x, y + rise - 0.004, z), shade(c.thatch, 0.66));
    if (!far) for (const k of [-1, 1]) add(P.box(0.004, 0.005, 0.028, x + k * tw * 0.7, y + rise + 0.001, z), shade(c.wood, 0.9));
  };
  /** Janela de papel acesa numa parede, com a moldura de madeira. `a` é a face (0 = +z, π/2 = +x), `r` a distância do eixo à parede. */
  const win = (a: number, r: number, y: number, off: number, cx: number, cz: number, w = 0.014, h = 0.02, frame: Col = c.wood) => {
    if (far) return;
    add(onFace(pane(w + 0.005, h + 0.005, off), a, r + 0.0006, y - 0.0025, cx, cz), frame);
    add(onFace(pane(w, h, off), a, r + 0.0014, y, cx, cz), c.win, { glow: 1 });
  };
  /** Porta de correr de madeira. */
  const door = (a: number, r: number, y: number, off: number, cx: number, cz: number, w = 0.024, h = 0.04, leaf: Col = shade(c.wood, 0.8)) => add(onFace(pane(w, h, off), a, r + 0.001, y, cx, cz), leaf);
  /** Pano claro numa parede (o tramo de reboco entre os esteios). */
  const panel = (a: number, r: number, y: number, off: number, cx: number, cz: number, w: number, h: number, color: Col = c.plaster) => {
    if (!far) add(onFace(pane(w, h, off), a, r + 0.0006, y, cx, cz), color);
  };
  /** Esteio de madeira. */
  const post = (x: number, z: number, h: number, y = 0, t = 0.005, color: Col = c.wood) => add(P.box(t, h, t, x, y, z), color);
  /**
   * Torii: dois pilares sobre a base preta, a travessa que os atravessa, a tabuleta e a viga dupla de cima, com as pontas
   * erguidas e a capa preta. A passagem é ao longo de z.
   */
  const torii = (x: number, y: number, z: number, W: number, H: number, color: Col = c.red) => {
    const r = H * 0.042;
    for (const s of [1, -1]) {
      add(P.cyl(r * 0.88, r, H * 0.93, far ? 4 : 7, x + (s * W) / 2, y, z), color, far ? {} : { soft: 60 });
      if (!far) add(P.cyl(r * 1.3, r * 1.3, H * 0.06, 7, x + (s * W) / 2, y, z), DARK);
    }
    add(P.box(W * 1.2, H * 0.05, r * 1.3, x, y + H * 0.66, z), color);
    add(P.box(W * 1.22, H * 0.055, r * 2, x, y + H * 0.895, z), color);
    add(P.box(W * 1.12, H * 0.045, r * 2.6, x, y + H * 0.95, z), DARK);
    if (far) return;
    add(P.box(r * 1.8, H * 0.18, r, x, y + H * 0.71, z), color);
    for (const s of [1, -1]) add(new THREE.BoxGeometry(W * 0.24, H * 0.045, r * 2.6).rotateZ(s * 0.24).translate(x + s * W * 0.66, y + H * 0.995, z), DARK);
  };
  /** Lanterna de pedra (`tōrō`): base, fuste, a caixa do fogo acesa e o chapéu. */
  const toro = (x: number, y: number, z: number, k = 1) => {
    if (far) return;
    add(P.box(0.014 * k, 0.004 * k, 0.014 * k, x, y, z), shade(c.stone, 0.88));
    add(P.cyl(0.003 * k, 0.0042 * k, 0.02 * k, 6, x, y + 0.004 * k, z), c.stone);
    add(P.box(0.012 * k, 0.003 * k, 0.012 * k, x, y + 0.024 * k, z), c.stone);
    add(P.box(0.008 * k, 0.008 * k, 0.008 * k, x, y + 0.027 * k, z), c.win, { glow: 1 });
    add(P.cone(0.0115 * k, 0.008 * k, 4, 0, y + 0.035 * k, 0).rotateY(Math.PI / 4).translate(x, 0, z), c.stone);
    add(P.oct(0.0028 * k).translate(x, y + 0.045 * k, z), c.stone);
  };
  /** Flâmula de santuário (`nobori`): a vara com a travessa e o pano comprido. */
  const nobori = (x: number, y: number, z: number, h: number, cloth: Col = '#f4efe2', band: Col = c.red) => {
    if (far) return;
    add(P.cyl(0.0022, 0.0028, h, 5, x, y, z), c.wood);
    add(P.box(0.02, 0.002, 0.002, x + 0.008, y + h - 0.006, z), c.wood);
    add(P.box(0.016, h * 0.62, 0.0014, x + 0.01, y + h * 0.36 - 0.008, z), cloth);
    add(P.box(0.0164, h * 0.09, 0.0018, x + 0.01, y + h * 0.86 - 0.008, z), band);
  };
  /**
   * Salão de santuário (`honden`, no estilo `nagare`): o corpo de reboco e esteios de vermelhão sobre o piso elevado, a
   * escada da frente e o telhado de casca de cipreste de duas águas desiguais, com a da frente comprida a cobrir a escada.
   * Na cumeeira, as tesouras cruzadas (`chigi`) e os troncos atravessados (`katsuogi`). De frente para +z; `k` = escala.
   */
  const honden = (x: number, y: number, z: number, k = 1) => {
    const FW = 0.1 * k, FD = 0.07 * k, fy = y + 0.02 * k, wy = fy + 0.005 * k, WH = 0.044 * k, WW = 0.08 * k, WD = 0.052 * k;
    add(P.box(FW * 0.8, 0.02 * k, FD * 0.8, x, y, z), shade(c.wood, 0.55));
    add(P.box(FW + 0.016 * k, 0.005 * k, FD + 0.016 * k, x, fy, z), c.wood);
    wall(WW, WH, WD, x, wy, z, c.plaster);
    add(prism(WD, 0.026 * k, WW, wy + WH, x, z, true), c.plaster);
    const yr = wy + WH + 0.034 * k, t = 0.008 * k, L = 0.124 * k;
    const back = (X: number): V3[] => [[X, yr, z], [X, yr - 0.03 * k, z - 0.046 * k], [X, yr - 0.03 * k - t, z - 0.046 * k], [X, yr - t, z]];
    const front = (X: number): V3[] => [[X, yr, z], [X, yr - t, z], [X, yr - 0.025 * k - t, z + 0.04 * k], [X, yr - 0.04 * k - t, z + 0.086 * k], [X, yr - 0.04 * k, z + 0.086 * k], [X, yr - 0.025 * k, z + 0.04 * k]];
    add(loft([back(x - L / 2), back(x + L / 2)]), c.bark, { grad: [0.86, 1.1, yr - 0.04 * k, yr] });
    add(loft([front(x - L / 2), front(x + L / 2)]), c.bark, { grad: [0.86, 1.1, yr - 0.04 * k, yr] });
    add(P.box(L + 0.006 * k, 0.006 * k, 0.012 * k, x, yr - 0.002 * k, z), shade(c.bark, 0.7));
    for (const s of [1, -1]) post(x + s * 0.042 * k, z + 0.078 * k, yr - 0.04 * k - t - y, y, 0.006 * k, c.red);
    for (let i = 0; i < 3; i++) add(P.box(0.034 * k, (0.018 - i * 0.006) * k, 0.008 * k, x, y, z + FD / 2 + (0.012 + i * 0.008) * k), shade(c.stone, 0.9 + i * 0.04));
    if (far) return;
    for (const sx of [1, -1]) for (const sz of [1, -1]) post(x + sx * (WW / 2), z + sz * (WD / 2), WH, wy, 0.006 * k, c.red);
    add(P.box(WW + 0.006 * k, 0.004 * k, WD + 0.006 * k, x, wy + WH - 0.004 * k, z), c.red);
    add(onFace(pane(0.03 * k, 0.034 * k), 0, WD / 2 + 0.0008, wy, x, z), shade(c.wood, 0.7));
    add(onFace(pane(0.012 * k, 0.03 * k, -0.0068 * k), 0, WD / 2 + 0.0016, wy + 0.002 * k, x, z), c.gold, { glow: 0.2 });
    add(onFace(pane(0.012 * k, 0.03 * k, 0.0068 * k), 0, WD / 2 + 0.0016, wy + 0.002 * k, x, z), c.gold, { glow: 0.2 });
    for (const s of [1, -1]) {
      const X = x + s * (L / 2 - 0.004 * k);
      add(P.strut([X, yr - 0.006 * k, z - 0.016 * k], [X, yr + 0.03 * k, z + 0.014 * k], 0.0045 * k), c.gold, { glow: 0.2 });
      add(P.strut([X, yr - 0.006 * k, z + 0.016 * k], [X, yr + 0.03 * k, z - 0.014 * k], 0.0045 * k), c.gold, { glow: 0.2 });
    }
    for (const i of [-1, 0, 1]) add(P.box(0.007 * k, 0.007 * k, 0.026 * k, x + i * 0.03 * k, yr + 0.003 * k, z), c.gold, { glow: 0.2 });
    // A corda de palha (`shimenawa`) entre os esteios da frente, com as tiras de papel.
    const ry = wy + WH * 0.7, rz = z + 0.078 * k;
    add(P.box(0.084 * k, 0.005 * k, 0.005 * k, x, ry, rz), '#d9c88a');
    for (const i of [-1, 0, 1]) add(P.box(0.006 * k, 0.012 * k, 0.0012, x + i * 0.022 * k, ry - 0.012 * k, rz), '#f6f2e6');
  };
  return { add, wall, tiled, ridge, gable, irimoya, thatch, win, door, panel, post, torii, toro, nobori, honden };
}

// ---------------------------------------------------------------- marcos

/** Tamanho dos dois marcos sobre o desenho (vezes o `landmarkScale` do tema). */
const GOJU_K = 1.3, JINJA_K = 1.3;

/**
 * O marco `gojunoto`: o pagode budista de cinco andares (Hōryū-ji, Tō-ji, Kōfuku-ji). Planta quadrada sobre a base de pedra,
 * cinco beirais fundos de cantos arrebitados que diminuem pouco de um andar para o outro, o corpo de vermelhão com os panos
 * de reboco e, no alto, a agulha de bronze com os nove anéis (`sōrin`). Cores: vermelhão, telha, bronze dourado.
 */
export function gojunotoGeometry(P: Prims, [red, tile, gold]: C3, win: Col, far = false): THREE.BufferGeometry {
  const c: EdoColors = { wood: '#4a3528', plaster: '#efe6d2', tile, stone: '#a9a69b', thatch: '#b7a26c', red, gold, bark: '#5b4a3c', earth: '#cbb894', win };
  const parts: SPart[] = [];
  const t = tools(P, c, parts, far);
  t.add(P.box(0.136, 0.012, 0.136), c.stone, { grad: [0.82, 1.04, 0, 0.012] });
  if (!far) for (let k = 0; k < 4; k++) t.add(onFace(P.box(0.04, 0.007, 0.012, 0, 0, 0.006), (k * Math.PI) / 2, 0.068, 0), shade(c.stone, 0.92));
  // Par de lanternas de pedra na frente da plataforma: de noite o pé do pagode fica aceso (estudo da luz, onda 2).
  if (MARK_LIGHTS) for (const s of [1, -1]) t.toro(s * 0.05, 0.012, 0.055, 1.15);
  let y = 0.012;
  for (let i = 0; i < 5; i++) {
    const bw = 0.034 - i * 0.0038, bh = i === 0 ? 0.046 : 0.034, ew = 0.08 - i * 0.0088, last = i === 4;
    t.add(P.box(2 * bw, bh, 2 * bw, 0, y, 0), red, { grad: [0.8, 1.04, y, y + bh] });
    if (!far) {
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        if (i === 0) {
          // Térreo: a porta de duas folhas no meio e as janelas de grade verde dos lados.
          t.panel(a, bw, y + 0.005, 0, 0, 0, 2 * bw - 0.01, bh - 0.012);
          t.add(onFace(pane(0.018, 0.026), a, bw + 0.0014, y + 0.005, 0, 0), shade(c.wood, 0.8));
          for (const s of [1, -1]) t.add(onFace(pane(0.011, 0.016, s * 0.02), a, bw + 0.0014, y + 0.011, 0, 0), '#4f7a5c');
        } else {
          t.panel(a, bw, y + 0.008, 0, 0, 0, 2 * bw - 0.012, bh - 0.013);
          t.add(onFace(pane(0.01, bh - 0.02), a, bw + 0.0014, y + 0.0115, 0, 0), '#4f7a5c');
        }
      }
      // A varanda de balaústres de cada andar de cima, pousada no telhado de baixo.
      if (i > 0) t.add(P.box(2 * bw + 0.016, 0.0035, 2 * bw + 0.016, 0, y + 0.004, 0), shade(red, 0.82));
      t.add(P.box(2 * bw + 0.008, 0.004, 2 * bw + 0.008, 0, y + bh - 0.004, 0), shade(c.wood, 0.9));
    }
    y += bh;
    const rise = last ? 0.04 : 0.024, nb = last ? 0 : bw - 0.0038 + 0.004;
    t.tiled(ew, ew, y, rise, nb, nb, 0, 0, 0.0095 - i * 0.001);
    y += last ? rise : rise - 0.006;
  }
  // Agulha (`sōrin`): a caixa do orvalho, a tigela virada, os nove anéis e a joia.
  if (far) t.add(P.cone(0.007, 0.105, 4, 0, y - 0.004, 0), gold);
  else {
    const prof: [number, number][] = [[0.011, y - 0.004], [0.011, y + 0.004], [0.0075, y + 0.006], [0.0085, y + 0.012], [0.003, y + 0.016]];
    for (let k = 0; k < 7; k++) prof.push([0.0092 - k * 0.0008, y + 0.021 + k * 0.0095], [0.003, y + 0.0256 + k * 0.0095]);
    prof.push([0.0048, y + 0.091], [0.0022, y + 0.098], [0.004, y + 0.104], [0, y + 0.113]);
    t.add(lathe(prof, 6, 0, 0), gold, { soft: 30, glow: 0.2, grad: [0.86, 1.12, y, y + 0.113] });
  }
  return sculpt(P, parts).scale(GOJU_K, GOJU_K, GOJU_K);
}

/**
 * O marco `jinja`: o santuário xintoísta da aldeia. O salão de vermelhão e reboco sobre a plataforma de pedra, de telhado de
 * casca de cipreste com as tesouras e os troncos na cumeeira; à frente, o grande torii, o par de lanternas de pedra e as
 * flâmulas. Cores: vermelhão, casca do telhado, ouro.
 */
export function jinjaGeometry(P: Prims, [red, bark, gold]: C3, win: Col, far = false): THREE.BufferGeometry {
  const c: EdoColors = { wood: '#5a4030', plaster: '#f1e9d6', tile: '#4b5462', stone: '#a9a69b', thatch: '#b7a26c', red, gold, bark, earth: '#cbb894', win };
  const parts: SPart[] = [];
  const t = tools(P, c, parts, far);
  // O santuário fica no alto: o terraço de arrimo de pedra, a escadaria larga e o torii ao pé dela.
  const Y = 0.05, N = far ? 3 : 6;
  t.add(loft([rect(0, 0.108, 0.086, 0, -0.04), rect(Y, 0.1, 0.08, 0, -0.04)], [false, true]), c.stone, { grad: [0.74, 1.04, 0, Y] });
  for (let i = 0; i < N; i++) t.add(P.box(0.066, Y * (1 - (i + 0.5) / N), 0.052 / N + 0.001, 0, 0, 0.04 + (i + 0.5) * (0.052 / N)), shade(c.stone, 0.9 + (i % 2) * 0.07));
  if (!far) for (const s of [1, -1]) t.add(loft([rect(0, 0.005, 0.03, s * 0.038, 0.066), rect(0.012, 0.005, 0.03, s * 0.038, 0.066), rect(Y + 0.008, 0.005, 0.004, s * 0.038, 0.042)], [true, true]), shade(c.stone, 0.84));
  t.honden(0, Y, -0.066, 1.12);
  t.torii(0, 0, 0.122, 0.13, 0.19);
  for (const s of [1, -1]) {
    t.toro(s * 0.064, Y, 0.016, 1.3);
    t.toro(s * 0.058, 0, 0.1, 1.25);
    t.nobori(s * 0.096 - 0.01, 0, 0.112, 0.18);
  }
  // Cerca baixa de vermelhão (`tamagaki`) em volta do terraço, aberta na escada.
  if (!far) {
    for (const s of [1, -1]) t.add(P.box(0.004, 0.014, 0.156, s * 0.096, Y, -0.04), red);
    t.add(P.box(0.194, 0.014, 0.004, 0, Y, -0.118), red);
    for (const s of [1, -1]) t.add(P.box(0.058, 0.014, 0.004, s * 0.068, Y, 0.038), red);
  }
  return sculpt(P, parts).scale(JINJA_K, JINJA_K, JINJA_K);
}

// ---------------------------------------------------------------- Centro da vila

/**
 * As quatro eras do Centro da vila do Japão de Edo (`center: 'joka'`): a aldeia de casas de colmo em volta do poço, com o
 * oratório de beira de caminho; a vila de mercado, com o santuário, o torii e a casa de chá; a vila de posta, com a
 * estalagem oficial (`honjin`) de muro caiado, portão, armazém e a torre de vigia de incêndio; e a cidade de castelo, com a
 * torre de menagem (`tenshu`) sobre a base de pedra em talude. `flags` = [x, y, z, altura] dos mastros da casa.
 */
export function jokaCenterParts(P: Prims, era: number, c: EdoColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const t = tools(P, c, parts);
  const flags: [number, number, number, number][] = [];
  /** As eras baixas são desenhadas pequenas e crescem no lugar, para a praça não ficar vazia ao lado da torre do castelo. */
  const grown = (k: number) => {
    for (const p of parts) {
      p.geo.scale(k, k, k);
      if (p.grad) p.grad = [p.grad[0], p.grad[1], p.grad[2] * k, p.grad[3] * k];
    }
    return { parts, flags: flags.map(([x, y, z, h]) => [x * k, y * k, z * k, h] as [number, number, number, number]) };
  };
  /** Muro de taipa caiado com a capa de telha, de (x0, z0) a (x1, z1), reto num dos eixos. */
  const dobei = (x0: number, z0: number, x1: number, z1: number, h = 0.03, y = 0) => {
    const lx = Math.abs(x1 - x0), lz = Math.abs(z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    t.add(P.box(lx + 0.008, h, lz + 0.008, mx, y, mz), c.plaster, { grad: [0.82, 1.04, y, y + h] });
    t.add(prism(0.016, 0.007, Math.max(lx, lz) + 0.012, y + h, mx, mz, lx > lz), c.tile);
  };
  /** Armazém de taipa caiada (`kura`): o rodapé de ladrilho escuro, a janela de folhas grossas e as duas águas de telha. */
  const kura = (x: number, z: number, w = 0.056, d = 0.066, h = 0.066) => {
    t.wall(w, h, d, x, 0, z, '#f6f1e4');
    t.add(P.box(w + 0.002, h * 0.3, d + 0.002, x, 0, z), '#3c424c');
    t.gable(w, d, h, 0.03, x, z, true, c.tile, '#f6f1e4');
    t.add(onFace(pane(0.016, 0.018), 0, d / 2 + 0.0064, h + 0.004, x, z), DARK);
    t.door(0, d / 2 + 0.001, 0, 0, x, z, 0.022, 0.034, DARK);
  };
  if (era <= 0) {
    // Aldeia (`mura`): três casas de lavrador de parede de terra e colmo, o poço, a secagem do arroz e o oratório do caminho.
    for (const [x, z, w, d] of [[-0.115, -0.05, 0.09, 0.062], [0.1, -0.075, 0.1, 0.066], [0.0, -0.15, 0.08, 0.058]] as [number, number, number, number][]) {
      t.wall(w, 0.04, d, x, 0, z, c.earth);
      t.thatch(w / 2 + 0.018, d / 2 + 0.018, 0.04, 0.062, x, z);
      t.door(0, d / 2, 0, -w * 0.18, x, z, 0.022, 0.03);
      t.win(0, d / 2, 0.012, w * 0.22, x, z, 0.016, 0.016);
      for (const s of [1, -1]) t.post(x + s * (w / 2), z + d / 2, 0.04, 0, 0.005);
    }
    // Poço: a boca de pedra, os dois esteios, a cobertura e o balde.
    const wx = 0.0, wz = 0.035;
    t.add(lathe([[0.02, 0], [0.02, 0.016], [0.015, 0.016], [0.015, 0.006]], 8, wx, wz), c.stone, { soft: 50, grad: [0.82, 1.06, 0, 0.016] });
    for (const s of [1, -1]) t.post(wx + s * 0.024, wz, 0.052, 0, 0.004);
    t.add(prism(0.04, 0.014, 0.064, 0.05, wx, wz, true), shade(c.thatch, 0.86));
    t.add(P.box(0.008, 0.008, 0.008, wx + 0.006, 0.022, wz), shade(c.wood, 1.2));
    // Varal de arroz (`hasa`): os feixes dourados pendurados na trave.
    const hx = 0.105, hz = 0.07;
    for (const s of [1, -1]) t.post(hx + s * 0.04, hz, 0.036, 0, 0.004);
    t.add(P.box(0.088, 0.003, 0.003, hx, 0.034, hz), c.wood);
    for (let k = 0; k < 6; k++) t.add(P.box(0.011, 0.02, 0.008, hx - 0.033 + k * 0.0132, 0.013, hz), k % 2 ? '#d9b84a' : '#cfa93e');
    // Oratório de beira de caminho (`hokora`) com as duas imagens de Jizō de babador vermelho.
    const ox = -0.13, oz = 0.085;
    t.add(P.box(0.03, 0.012, 0.03, ox, 0, oz), c.stone);
    t.add(P.box(0.02, 0.02, 0.018, ox, 0.012, oz), c.wood);
    t.add(prism(0.03, 0.012, 0.03, 0.032, ox, oz, true), c.bark);
    t.add(onFace(pane(0.01, 0.012), 0, 0.0098, 0.015, ox, oz), c.win, { glow: 0.7 });
    for (const s of [0, 1]) {
      const jx = ox + 0.034 + s * 0.016;
      t.add(loft([rect(0, 0.0045, 0.004, jx, oz + 0.004), rect(0.014, 0.004, 0.0036, jx, oz + 0.004), rect(0.018, 0.0026, 0.0026, jx, oz + 0.004)]), c.stone);
      t.add(P.oct(0.0038).translate(jx, 0.0205, oz + 0.004), c.stone);
      t.add(P.box(0.0084, 0.005, 0.002, jx, 0.011, oz + 0.0082), c.red);
    }
    flags.push([-0.045, 0, 0.11, 0.2]);
    return grown(1.3);
  }
  if (era === 1) {
    // Vila de mercado: o santuário da aldeia com o torii e as lanternas, e a casa de chá do caminho.
    const sx = -0.075, sz = -0.085;
    t.add(P.box(0.13, 0.01, 0.11, sx, 0, sz), c.stone, { grad: [0.82, 1.04, 0, 0.01] });
    t.honden(sx, 0.01, sz - 0.012, 0.86);
    t.torii(sx, 0, 0.05, 0.085, 0.125);
    for (const s of [1, -1]) t.toro(sx + s * 0.036, 0, 0.0, 1.1);
    t.nobori(sx + 0.07, 0, 0.04, 0.14);
    // Casa de chá: a frente aberta com a cortina de anil, o banco de pano vermelho e o guarda-sol.
    const cx = 0.1, cz = -0.07, CW = 0.12, CD = 0.074, CH = 0.05;
    t.wall(CW, CH, CD, cx, 0, cz, c.wood);
    t.panel(0, CD / 2, 0.03, 0, cx, cz, CW - 0.012, 0.016);
    t.gable(CD, CW, CH, 0.034, cx, cz);
    t.add(onFace(pane(0.07, 0.03), 0, CD / 2 + 0.001, 0, cx, cz), DARK);
    for (let k = 0; k < 3; k++) t.add(onFace(pane(0.02, 0.014, (k - 1) * 0.023), 0, CD / 2 + 0.002, 0.03, cx, cz), '#2f4f7a');
    t.win(Math.PI / 2, CW / 2, 0.018, 0, cx, cz, 0.018, 0.018);
    // Alpendre de telha sobre a frente.
    t.add(new THREE.BoxGeometry(CW + 0.01, 0.004, 0.03).rotateX(0.3).translate(cx, CH - 0.006, cz + CD / 2 + 0.013), c.tile);
    t.add(P.box(0.05, 0.004, 0.018, cx - 0.01, 0.012, cz + CD / 2 + 0.036), c.red);
    for (const s of [1, -1]) t.post(cx - 0.01 + s * 0.02, cz + CD / 2 + 0.036, 0.012, 0, 0.003);
    t.add(P.cyl(0.002, 0.002, 0.06, 5, cx + 0.036, 0, cz + CD / 2 + 0.04), c.wood);
    t.add(P.cone(0.03, 0.01, 8, cx + 0.036, 0.056, cz + CD / 2 + 0.04), c.red);
    // Quadro de avisos (`kōsatsu`) coberto, no largo.
    const kx = 0.03, kz = 0.11;
    for (const s of [1, -1]) t.post(kx + s * 0.02, kz, 0.04, 0, 0.004);
    t.add(P.box(0.044, 0.02, 0.003, kx, 0.016, kz), shade(c.wood, 1.3));
    t.add(prism(0.02, 0.008, 0.056, 0.04, kx, kz, true), c.tile);
    flags.push([0.165, 0, 0.085, 0.21]);
    return grown(1.3);
  }
  if (era === 2) {
    // Vila de posta: a estalagem oficial (`honjin`) atrás do muro caiado, com o portão coberto, o salão de quatro águas com
    // empena e o pórtico, o armazém e a torre de vigia de incêndio com o sino.
    const X0 = -0.175, X1 = 0.105, Z0 = -0.17, Z1 = 0.06;
    dobei(X0, Z0, X1, Z0);
    dobei(X0, Z0, X0, Z1);
    dobei(X1, Z0, X1, Z1);
    dobei(X0, Z1, -0.075, Z1);
    dobei(0.005, Z1, X1, Z1);
    // Portão: dois esteios grossos, as folhas e as duas águas de telha.
    const gx = -0.035;
    for (const s of [1, -1]) t.post(gx + s * 0.036, Z1, 0.05, 0, 0.008);
    t.add(P.box(0.064, 0.04, 0.003, gx, 0, Z1), shade(c.wood, 0.75));
    t.gable(0.03, 0.09, 0.05, 0.02, gx, Z1);
    // Salão principal.
    const hx = -0.04, hz = -0.075, HW = 0.17, HD = 0.1, HH = 0.058;
    t.add(P.box(HW + 0.02, 0.008, HD + 0.02, hx, 0, hz), c.stone);
    t.wall(HW, HH, HD, hx, 0.008, hz, c.plaster);
    t.add(P.box(HW + 0.002, 0.018, HD + 0.002, hx, 0.008, hz), c.wood);
    for (const s of [-1, -1 / 3, 1 / 3, 1]) t.post(hx + s * (HW / 2), hz + HD / 2, HH, 0.008, 0.006);
    for (const s of [-1, 1]) t.post(hx + s * (HW / 2), hz - HD / 2, HH, 0.008, 0.006);
    for (const o of [-0.056, 0.056]) t.win(0, HD / 2, 0.03, o, hx, hz, 0.03, 0.022);
    for (const s of [1, -1]) t.win((s * Math.PI) / 2, HW / 2, 0.03, 0, hx, hz, 0.03, 0.022);
    t.irimoya(HW / 2 + 0.022, HD / 2 + 0.022, 0.008 + HH, hx, hz);
    // Pórtico de entrada (`genkan`) com a empena para a frente.
    t.wall(0.05, 0.04, 0.03, hx, 0.008, hz + HD / 2 + 0.015, c.plaster);
    t.door(0, 0.03, 0.008, 0, hx, hz + HD / 2, 0.03, 0.034);
    t.gable(0.05, 0.036, 0.048, 0.022, hx, hz + HD / 2 + 0.016, true);
    kura(0.062, -0.12);
    // Torre de vigia de incêndio (`hinomi-yagura`): quatro pernas, a escada, o estrado coberto e o sino.
    const fx = 0.155, fz = 0.02, FH = 0.19;
    for (const sx of [1, -1]) for (const sz of [1, -1]) t.add(P.strut([fx + sx * 0.026, 0, fz + sz * 0.026], [fx + sx * 0.013, FH, fz + sz * 0.013], 0.005), c.wood);
    for (const yy of [0.06, 0.12]) t.add(P.box(0.046 - yy * 0.1, 0.003, 0.046 - yy * 0.1, fx, yy, fz), shade(c.wood, 0.8));
    t.add(P.box(0.046, 0.004, 0.046, fx, FH - 0.03, fz), c.wood);
    for (const s of [1, -1]) {
      t.add(P.box(0.046, 0.003, 0.003, fx, FH - 0.016, fz + s * 0.022), c.wood);
      t.add(P.box(0.003, 0.003, 0.046, fx + s * 0.022, FH - 0.016, fz), c.wood);
    }
    t.tiled(0.034, 0.034, FH, 0.022, 0, 0, fx, fz, 0.004);
    t.add(P.cone(0.007, 0.012, 6, fx, FH - 0.014, fz), c.gold, { glow: 0.3 });
    t.add(P.strut([fx - 0.02, 0, fz + 0.03], [fx - 0.012, FH - 0.03, fz + 0.024], 0.003), shade(c.wood, 1.2));
    // Lanternas de pedra dos dois lados do portão.
    for (const s of [1, -1]) t.toro(gx + s * 0.06, 0, Z1 + 0.03, 1.2);
    flags.push([-0.15, 0, 0.11, 0.23]);
    return grown(1.18);
  }
  // Cidade de castelo: a torre de menagem (`tenshu`) de três beirais sobre a base de pedra em talude curvo, com o rodapé de
  // tábua preta, as empenas triangulares, a varanda do último andar e os peixes dourados na cumeeira; ao lado, a torre menor
  // ligada por um muro caiado.
  const stoneBase = (x: number, z: number, hw: number, hd: number, h: number) =>
    t.add(loft([rect(0, hw * 1.34, hd * 1.38, x, z), rect(h * 0.36, hw * 1.15, hd * 1.17, x, z), rect(h * 0.72, hw * 1.04, hd * 1.05, x, z), rect(h, hw, hd, x, z)], [false, true]), c.stone, { grad: [0.74, 1.06, 0, h], soft: 30 });
  const kx = -0.03, kz = -0.04, B = 0.095;
  stoneBase(kx, kz, 0.098, 0.082, B);
  /** Um andar da torre: a parede caiada com o rodapé de tábua preta e as janelas acesas. */
  const tier = (hw: number, hd: number, y: number, h: number, x: number, z: number, n: number) => {
    t.wall(2 * hw, h, 2 * hd, x, y, z, '#f4eede');
    t.add(P.box(2 * hw + 0.003, h * 0.4, 2 * hd + 0.003, x, y, z), DARK);
    for (let k = 0; k < n; k++) {
      const o = n === 1 ? 0 : -hw * 0.6 + (k * hw * 1.2) / (n - 1);
      for (const a of [0, Math.PI]) t.win(a, hd, y + h * 0.5, o, x, z, 0.011, h * 0.3, DARK);
    }
    for (const s of [1, -1]) t.win((s * Math.PI) / 2, hw, y + h * 0.5, 0, x, z, 0.011, h * 0.3, DARK);
  };
  /** Empena triangular (`chidori-hafu`) pousada num beiral, de frente para a face `a`. */
  const hafu = (a: number, r: number, y: number, w: number, h: number, x: number, z: number) => {
    t.add(onFace(prism(w, h, 0.03, 0, 0, 0), a, r - 0.015, y, x, z), c.tile, { grad: [0.86, 1.12, y, y + h] });
    t.add(onFace(triPane(w * 0.72, h * 0.72), a, r + 0.0008, y, x, z), '#f4eede');
  };
  let y = B;
  tier(0.09, 0.074, y, 0.056, kx, kz, 4);
  y += 0.056;
  t.tiled(0.116, 0.1, y, 0.022, 0.07, 0.056, kx, kz, 0.008);
  for (const a of [0, Math.PI]) hafu(a, 0.094, y + 0.002, 0.07, 0.03, kx, kz);
  y += 0.016;
  tier(0.066, 0.052, y, 0.05, kx, kz, 3);
  y += 0.05;
  t.tiled(0.09, 0.076, y, 0.02, 0.05, 0.04, kx, kz, 0.007);
  for (const s of [1, -1]) hafu((s * Math.PI) / 2, 0.086, y + 0.002, 0.056, 0.026, kx, kz);
  y += 0.014;
  tier(0.046, 0.036, y, 0.046, kx, kz, 2);
  // Varanda do último andar.
  t.add(P.box(0.108, 0.003, 0.088, kx, y + 0.012, kz), shade(c.wood, 0.7));
  for (const s of [1, -1]) {
    t.add(P.box(0.108, 0.002, 0.002, kx, y + 0.024, kz + s * 0.043), c.red);
    t.add(P.box(0.002, 0.002, 0.088, kx + s * 0.053, y + 0.024, kz), c.red);
  }
  y += 0.046;
  t.irimoya(0.07, 0.058, y, kx, kz, c.tile, true);
  // Torre menor (`yagura`) sobre a sua base, e o muro que a liga à maior.
  const yx = 0.135, yz = 0.02, YB = 0.05;
  stoneBase(yx, yz, 0.05, 0.044, YB);
  tier(0.044, 0.038, YB, 0.04, yx, yz, 2);
  t.irimoya(0.062, 0.054, YB + 0.04, yx, yz);
  dobei(0.07, yz, yx - 0.05, yz, 0.024, 0);
  // Muro baixo e o portão de entrada do recinto, com a rampa de pedra.
  dobei(-0.19, 0.105, -0.085, 0.105, 0.026);
  dobei(-0.005, 0.105, 0.19, 0.105, 0.026);
  for (const s of [1, -1]) t.post(-0.045 + s * 0.036, 0.105, 0.05, 0, 0.008);
  t.add(P.box(0.064, 0.04, 0.003, -0.045, 0, 0.105), shade(c.wood, 0.7));
  t.gable(0.03, 0.09, 0.05, 0.02, -0.045, 0.105);
  for (const s of [1, -1]) t.toro(-0.045 + s * 0.058, 0, 0.135, 1.2);
  flags.push([-0.17, 0, 0.14, 0.24], [0.185, 0, 0.14, 0.22]);
  return { parts, flags };
}

// ---------------------------------------------------------------- maravilha

/** Anel de um octógono de apótema `a` (distância do eixo à face): as faces ficam viradas para os múltiplos de 45° (0 = +z). */
const octo = (y: number, a: number): V3[] => {
  const R = a / Math.cos(Math.PI / 8);
  return Array.from({ length: 8 }, (_, k): V3 => {
    const t = -(k + 0.5) * (Math.PI / 4);
    return [R * Math.sin(t), y, R * Math.cos(t)];
  });
};
/**
 * Anel de beiral octogonal de 16 pontos: os oito cantos sobem `lift` (o beiral arrebitado da tradição chinesa) e o meio de
 * cada face fica em `y`.
 */
const octEave = (y: number, a: number, lift: number): V3[] => {
  const R = a / Math.cos(Math.PI / 8), out: V3[] = [];
  for (let k = 0; k < 8; k++) {
    const tc = -(k + 0.5) * (Math.PI / 4), tm = -(k + 1) * (Math.PI / 4);
    out.push([R * Math.sin(tc), y + lift, R * Math.cos(tc)], [a * Math.sin(tm), y, a * Math.cos(tm)]);
  }
  return out;
};
/** Faixa octogonal entre os apótemas `aIn` e `aOut`, de `y0` a `y1` (parapeito, friso). */
const octBand = (aOut: number, aIn: number, y0: number, y1: number) => {
  const a = octo(y0, aOut), b = octo(y1, aOut), c = octo(y1, aIn), d = octo(y0, aIn);
  return loft([a, b, c, d, a], [false, false]);
};

/**
 * A maravilha `porcelana`: a Torre de Porcelana de Nanquim, o pagode do templo de Bao'en (dinastia Ming, 1412 a 1431), que os
 * viajantes europeus contavam entre as maravilhas do mundo. Octogonal, de nove andares que estreitam para o alto, revestida de
 * tijolo de porcelana branca, com os beirais de telha vidrada verde de cantos arrebitados, as portas em arco nas quatro faces
 * principais, as lanternas penduradas nos cantos de cada beiral (acesas à noite) e, no alto, a agulha de ouro com os anéis.
 * Sobre o pedestal de mármore de cintura (`xumizuo`), com a balaustrada e as quatro escadas. Cores: porcelana, vidrado,
 * ouro. É o pagode chinês da decisão D3: o resto do tema é o Japão de Edo.
 */
export function porcelanaParts(P: Prims, [porcelain, glaze, gold]: C3, win: Col): SPart[] {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const marble = '#e6e2d6', door = '#3a2a22', band = '#c9a646';
  // Pedestal de cintura: base, cintura recuada e coroa, com a balaustrada e as escadas nas quatro faces principais.
  const A = 0.3, PY = 0.07;
  add(loft([octo(0, A), octo(0.022, A), octo(0.03, A - 0.022), octo(0.05, A - 0.022), octo(0.058, A + 0.004), octo(PY, A + 0.004)]), marble, { grad: [0.8, 1.04, 0, PY] });
  add(octBand(A + 0.002, A - 0.004, PY, PY + 0.016), marble);
  for (let k = 0; k < 8; k++) {
    const t = -(k + 0.5) * (Math.PI / 4), R = (A - 0.001) / Math.cos(Math.PI / 8);
    add(P.box(0.009, 0.024, 0.009, R * Math.sin(t), PY, R * Math.cos(t)), marble);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    for (let s = 0; s < 4; s++) add(onFace(P.box(0.1, PY * (1 - s / 4), 0.022, 0, 0, 0.011), a, A + s * 0.02 - 0.004, 0), shade(marble, 0.94 + (s % 2) * 0.05));
  }
  // Nove andares: corpo octogonal de porcelana, friso amarelo vidrado sob o beiral e o beiral de telha verde.
  const N = 9;
  let y = PY;
  for (let i = 0; i < N; i++) {
    const a = 0.185 - i * 0.0102, H = i === 0 ? 0.112 : 0.082 - i * 0.0022, last = i === N - 1;
    add(loft([octo(y, a * 1.012), octo(y + H, a)], [false, false]), porcelain, { grad: [0.86, 1.05, y, y + H] });
    add(octBand(a + 0.005, a - 0.002, y + H - 0.014, y + H), band);
    if (i === 0) add(octBand(a + 0.008, a - 0.002, y, y + 0.012), shade(marble, 0.92));
    const fw = 2 * a * Math.tan(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const f = (k * Math.PI) / 4;
      // Cantos: a coluna de vidrado verde em cada aresta.
      const R = a / Math.cos(Math.PI / 8), t = f + Math.PI / 8;
      add(P.box(0.007, H - 0.014, 0.007, (R + 0.0005) * Math.sin(t), y, (R + 0.0005) * Math.cos(t)), shade(glaze, 0.9));
      if (k % 2 === 0) {
        // Porta em arco nas quatro faces principais, com a moldura de ouro.
        const dw = Math.min(fw * 0.42, i === 0 ? 0.05 : 0.034), dh = i === 0 ? 0.06 : H * 0.48, dy = y + (i === 0 ? 0.012 : H * 0.12);
        add(onFace(pane(dw + 0.008, dh + 0.004), f, a + 0.0008, dy - 0.002), band);
        add(onFace(new THREE.CircleGeometry(dw / 2 + 0.004, 8, 0, Math.PI).translate(0, dh + 0.002, 0), f, a + 0.0008, dy - 0.002), band);
        add(onFace(pane(dw, dh), f, a + 0.0016, dy), door);
        add(onFace(new THREE.CircleGeometry(dw / 2, 8, 0, Math.PI).translate(0, dh, 0), f, a + 0.0016, dy), door);
      } else {
        // Janela acesa nas faces de esguelha.
        const ww = Math.min(fw * 0.32, 0.022), wh = H * 0.32, wy = y + H * 0.28;
        add(onFace(pane(ww + 0.006, wh + 0.006), f, a + 0.0008, wy - 0.003), band);
        add(onFace(pane(ww, wh), f, a + 0.0016, wy), win, { glow: 1 });
      }
    }
    y += H;
    // Beiral: do lábio arrebitado sobe em curva côncava até o corpo do andar de cima.
    const e = 0.07 - i * 0.0018, lift = 0.016 - i * 0.0006, rise = last ? 0.07 : 0.032;
    const top = last ? 0.018 : 0.185 - (i + 1) * 0.0102 - 0.004;
    add(loft([octEave(y - 0.006, a + e - 0.004, lift), octEave(y, a + e, lift), octEave(y + rise * 0.32, (a + e + top) / 2, lift * 0.25), octEave(y + rise, top, 0)], [true, !last]), glaze, { grad: [0.82, 1.12, y - 0.006, y + rise], soft: 38 });
    // Lanternas penduradas nos oito cantos do beiral.
    const Rl = (a + e - 0.006) / Math.cos(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const t = -(k + 0.5) * (Math.PI / 4);
      add(P.oct(0.0065).scale(1, 1.4, 1).translate(Rl * Math.sin(t), y + lift - 0.016, Rl * Math.cos(t)), win, { glow: 1 });
    }
    y += last ? rise : rise * 0.55;
  }
  // Agulha de ouro: a base de lótus, a tigela, os nove anéis e a joia do alto.
  const prof: [number, number][] = [[0.026, y - 0.004], [0.026, y + 0.006], [0.016, y + 0.012], [0.02, y + 0.024], [0.007, y + 0.032]];
  for (let k = 0; k < 9; k++) prof.push([0.0155 - k * 0.0011, y + 0.04 + k * 0.012], [0.006, y + 0.046 + k * 0.012]);
  prof.push([0.011, y + 0.152], [0.004, y + 0.17], [0.009, y + 0.18], [0, y + 0.198]);
  add(lathe(prof, 8, 0, 0), gold, { soft: 30, glow: 0.25, grad: [0.86, 1.12, y, y + 0.2] });
  return parts;
}
