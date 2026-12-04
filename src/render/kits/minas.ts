import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { onFace, prism } from './cidade';
import { lathe, loft, sculpt, type SPart, type V3 } from './escultura';

// As Minas do estudo da arquitetura (docs/propostas/arquitetura/ESTUDO.md, seção Brasil): a igreja de torres cilíndricas
// recuadas e frontão sinuoso (São Francisco de Assis de Ouro Preto) e a capela de arraial de uma torre só, marcos em escala e
// esculpidos, com versão leve de longe; as quatro eras do Centro da vila (`center: 'camara'`), do rancho de tropeiros à Casa de
// Câmara e Cadeia; e o santuário do Bom Jesus de Matosinhos com o adro dos profetas e as capelas dos Passos, a maravilha.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#2a221d';
const shade = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);
/** Retângulo horizontal de meias medidas `hw` (x) e `hd` (z). */
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];
/** Folha plana virada para +z, com a base em y = 0: depois `onFace` a encosta numa parede. */
const pane = (w: number, h: number, off = 0) => new THREE.PlaneGeometry(w, h).translate(off, h / 2, 0);

export interface MinasColors {
  /** Cal da parede, telha de barro, cantaria (quartzito e pedra-sabão), madeira pintada da esquadria, ouro, sapé, barro do pau a pique, madeira crua, janela. */
  cal: Col; telha: Col; pedra: Col; madeira: Col; ouro: Col; sape: Col; barro: Col; pau: Col; win: Col;
}

/** Ferramentas comuns às peças mineiras, sobre uma lista de partes. */
function tools(P: Prims, c: MinasColors, parts: SPart[]) {
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  /** Bloco de parede caiada, com a base um tom abaixo. */
  const wall = (w: number, h: number, d: number, x: number, y: number, z: number, color: Col = c.cal) => add(P.box(w, h, d, x, y, z), color, { grad: [0.86, 1.04, y, y + h] });
  /** Duas águas de telha com beiral: a cumeeira corre em z (`alongX` = em x). */
  const gable = (w: number, len: number, y: number, rise: number, x = 0, z = 0, alongX = false, color: Col = c.telha) =>
    add(prism(w + 0.014, rise, len + 0.01, y, x, z, alongX), color, { grad: [0.86, 1.1, y, y + rise] });
  /** Quatro águas de telha com a cumeeira em x (em z quando a planta é mais funda que larga). */
  const hip = (hw: number, hd: number, y: number, rise: number, x = 0, z = 0, color: Col = c.telha) => {
    const top = hw >= hd ? rect(y + rise, hw - hd * 0.92, 0, x, z) : rect(y + rise, 0, hd - hw * 0.92, x, z);
    add(loft([rect(y, hw + 0.008, hd + 0.008, x, z), top], [true, false]), color, { grad: [0.86, 1.1, y, y + rise] });
  };
  /** Janela numa parede: moldura na cor dada e o vidro aceso. `a` é a face (0 = +z, π/2 = +x), `r` a distância do eixo à parede. */
  const win = (a: number, r: number, y: number, off: number, cx: number, cz: number, w = 0.013, h = 0.024, frame: Col = c.madeira) => {
    add(onFace(pane(w + 0.006, h + 0.006, off), a, r + 0.0006, y - 0.003, cx, cz), frame);
    add(onFace(pane(w, h, off), a, r + 0.0014, y, cx, cz), c.win, { glow: 1 });
  };
  /** Porta de madeira pintada com a moldura. */
  const door = (a: number, r: number, y: number, off: number, cx: number, cz: number, w = 0.024, h = 0.048, frame: Col = c.pedra, leaf: Col = c.madeira) => {
    add(onFace(pane(w + 0.008, h + 0.005, off), a, r + 0.0006, y, cx, cz), frame);
    add(onFace(pane(w, h, off), a, r + 0.0014, y, cx, cz), leaf);
  };
  /** Vão escuro (sineira, grade da cadeia). */
  const gap = (a: number, r: number, y: number, off: number, cx: number, cz: number, w: number, h: number) => add(onFace(pane(w, h, off), a, r + 0.0008, y, cx, cz), DARK);
  /** Cruz de braços retos, com a base em `y`. */
  const cross = (x: number, y: number, z: number, h: number, color: Col, extra: Partial<SPart> = {}) => {
    add(P.box(h * 0.13, h, h * 0.13, x, y, z), color, extra);
    add(P.box(h * 0.52, h * 0.13, h * 0.13, x, y + h * 0.6, z), color, extra);
  };
  /** Cruzeiro: a cruz sobre a base de degraus, no adro. */
  const cruzeiro = (x: number, y: number, z: number, h: number, color: Col) => {
    add(P.box(h * 0.5, h * 0.1, h * 0.5, x, y, z), shade(c.pedra, 0.9));
    add(P.box(h * 0.3, h * 0.1, h * 0.3, x, y + h * 0.1, z), c.pedra);
    cross(x, y + h * 0.2, z, h * 0.8, color);
  };
  /**
   * Frontão sinuoso do rococó mineiro: o perfil de curvas e contracurvas (volutas nos ombros, o remate estreito no alto) numa
   * folha de espessura `t`, de frente para +z, com a base em `y`.
   */
  const frontao = (w: number, h: number, t: number, y: number, z: number, color: Col, x = 0) => {
    const half: [number, number][] = [[0.5, 0], [0.5, 0.14], [0.41, 0.2], [0.34, 0.4], [0.23, 0.55], [0.17, 0.78], [0.08, 0.93], [0, 1]];
    const pts = [...half, ...half.slice(0, -1).reverse().map(([u, v]) => [-u, v] as [number, number])];
    const ringAt = (zz: number): V3[] => pts.map(([u, v]) => [x + u * w, y + v * h, zz]);
    add(loft([ringAt(z - t / 2), ringAt(z + t / 2)]), color, { grad: [0.94, 1.06, y, y + h] });
  };
  /**
   * Torre cilíndrica das igrejas de Ouro Preto: fuste caiado com a cornija de cantaria, o corpo dos sinos mais estreito com as
   * quatro sineiras e o coruchéu em bulbo, de pedra, com a esfera e a cruz.
   */
  const torreRedonda = (x: number, z: number, r: number, y: number, h: number, far: boolean) => {
    const yb = y + h * 0.66, yt = y + h;
    add(lathe([[r * 1.05, y], [r, y + 0.008], [r, yb], [r * 1.13, yb + 0.003], [r * 1.13, yb + 0.008], [r * 0.95, yb + 0.011], [r * 0.95, yt - 0.006], [r * 1.14, yt - 0.003], [r * 1.14, yt + 0.004]], far ? 6 : 10, x, z), c.cal, { soft: 50, grad: [0.86, 1.05, y, yt] });
    add(lathe([[r * 0.98, yt + 0.004], [r * 1.02, yt + 0.013], [r * 0.8, yt + 0.029], [r * 0.42, yt + 0.042], [r * 0.28, yt + 0.054], [0, yt + 0.06]], far ? 6 : 10, x, z), c.pedra, { soft: 50, grad: [0.9, 1.1, yt, yt + 0.06] });
    if (far) return;
    add(P.oct(0.0055).translate(x, yt + 0.064, z), c.pedra);
    cross(x, yt + 0.068, z, 0.02, c.ouro, { glow: 0.25 });
    for (let k = 0; k < 4; k++) gap((k * Math.PI) / 2, r * 0.95, yb + 0.018, 0, x, z, r * 0.56, h * 0.17);
    add(P.cone(0.006, 0.01, 6, x, yb + 0.03, z), c.ouro, { glow: 0.3 });
    gap(0, r, y + h * 0.3, 0, x, z, 0.006, 0.016);
  };
  /**
   * Torre quadrada com o coruchéu em sino (Congonhas, Mariana): fuste caiado de cunhais de cantaria, sineiras nas quatro faces
   * e o remate de perfil curvo, de pedra. `tile` troca o remate pelo coruchéu piramidal de telha de beiral arrebitado (a capela
   * de arraial).
   */
  const torreQuadrada = (x: number, z: number, hw: number, y: number, h: number, far: boolean, tile = false, cunhal: Col = c.pedra) => {
    const yt = y + h;
    wall(2 * hw, h, 2 * hw, x, y, z);
    add(P.box(2 * hw + 0.008, 0.005, 2 * hw + 0.008, x, yt, z), cunhal);
    const y0 = yt + 0.005;
    if (tile) add(loft([rect(y0, hw + 0.009, hw + 0.009, x, z), rect(y0 + 0.007, hw * 0.74, hw * 0.74, x, z), rect(y0 + 0.028, hw * 0.3, hw * 0.3, x, z), rect(y0 + 0.05, 0, 0, x, z)], [true, false]), c.telha, { grad: [0.86, 1.1, y0, y0 + 0.05] });
    else add(loft([rect(y0, hw, hw, x, z), rect(y0 + 0.01, hw * 1.02, hw * 1.02, x, z), rect(y0 + 0.026, hw * 0.74, hw * 0.74, x, z), rect(y0 + 0.04, hw * 0.36, hw * 0.36, x, z), rect(y0 + 0.054, hw * 0.24, hw * 0.24, x, z), rect(y0 + 0.062, 0, 0, x, z)], [true, false]), c.pedra, { grad: [0.9, 1.1, y0, y0 + 0.062] });
    const top = y0 + (tile ? 0.05 : 0.062);
    if (far) return;
    for (const sx of [1, -1]) for (const sz of [1, -1]) add(P.box(0.006, h, 0.006, x + sx * hw, y, z + sz * hw), cunhal);
    add(P.oct(0.005).translate(x, top + 0.003, z), tile ? c.telha : c.pedra);
    cross(x, top + 0.006, z, 0.02, c.ouro, { glow: 0.25 });
    for (let k = 0; k < 4; k++) gap((k * Math.PI) / 2, hw, yt - h * 0.26, 0, x, z, hw * 0.9, h * 0.18);
    add(P.cone(0.006, 0.01, 6, x, yt - h * 0.2, z), c.ouro, { glow: 0.3 });
    gap(0, hw, y + h * 0.36, 0, x, z, 0.006, 0.016);
  };
  /** Figura de pedra-sabão sobre o pedestal: um profeta do adro (ou a estátua de canto da Casa de Câmara). */
  const estatua = (x: number, y: number, z: number, k = 1, color: Col = c.pedra) => {
    add(P.box(0.011 * k, 0.01 * k, 0.011 * k, x, y, z), shade(color, 0.9));
    add(loft([rect(y + 0.01 * k, 0.0048 * k, 0.004 * k, x, z), rect(y + 0.022 * k, 0.0042 * k, 0.0034 * k, x, z), rect(y + 0.03 * k, 0.0028 * k, 0.0026 * k, x, z)]), color, { grad: [0.86, 1.08, y, y + 0.034 * k] });
    add(P.oct(0.0036 * k).translate(x, y + 0.0335 * k, z), color);
    add(P.strut([x + 0.004 * k, y + 0.025 * k, z], [x + 0.0085 * k, y + 0.033 * k, z + 0.002 * k], 0.0022 * k), color);
  };
  /** Esteio de madeira. */
  const post = (x: number, z: number, h: number, y = 0, r = 0.004) => add(P.cyl(r * 0.85, r, h, 5, x, y, z), c.pau);
  return { add, wall, gable, hip, win, door, gap, cross, cruzeiro, frontao, torreRedonda, torreQuadrada, estatua, post };
}

/**
 * Corpo de uma igreja mineira de frente para +z: nave caiada de telhado de duas águas, capela-mor mais baixa e estreita com os
 * corredores da sacristia, e o frontispício de cantaria (cunhais, cornija, portal com a sobreporta em medalhão, as duas janelas
 * do coro e o frontão sinuoso com o óculo e a cruz). As torres ficam por conta de quem chama. `k` escala o frontispício.
 */
function igreja(P: Prims, c: MinasColors, parts: SPart[], Y: number, NW: number, Z0: number, Z1: number, NH: number, far: boolean) {
  const t = tools(P, c, parts);
  const RH = NW * 0.72, mid = (Z0 + Z1) / 2;
  t.wall(2 * NW, NH, Z1 - Z0, 0, Y, mid);
  t.gable(2 * NW, Z1 - Z0 - 0.012, Y + NH, RH, 0, mid - 0.006);
  // Capela-mor e os corredores laterais, de meia-água.
  const CW = NW * 0.72, CH = NH * 0.76, CD = NW * 0.9;
  t.wall(2 * CW, CH, CD, 0, Y, Z0 - CD / 2);
  t.gable(2 * CW, CD, Y + CH, RH * 0.72, 0, Z0 - CD / 2);
  for (const s of [1, -1]) {
    const sx = s * (NW + NW * 0.24), sd = (Z1 - Z0) * 0.5, sz = Z0 + sd / 2 - CD * 0.3;
    t.wall(NW * 0.5, NH * 0.48, sd, sx, Y, sz);
    t.add(new THREE.BoxGeometry(NW * 0.6, 0.005, sd + 0.008).rotateZ(-s * 0.42).translate(sx, Y + NH * 0.52, sz), c.telha);
  }
  // Frontispício: o pano da fachada avança um pouco sobre a nave.
  const FZ = Z1 + 0.006;
  t.add(P.box(2 * NW + 0.004, NH + 0.004, 0.012, 0, Y, Z1), c.cal, { grad: [0.9, 1.05, Y, Y + NH] });
  t.add(P.box(2 * NW + 0.014, 0.006, 0.022, 0, Y + NH + 0.004, Z1), c.pedra);
  t.frontao(2 * NW, NW * 1.05, 0.012, Y + NH + 0.01, Z1, c.cal);
  t.cross(0, Y + NH + 0.01 + NW * 1.05, Z1, 0.026, c.pedra);
  if (far) return t;
  for (const s of [1, -1]) {
    t.add(P.box(0.01, NH + 0.004, 0.017, s * (NW - 0.003), Y, Z1), c.pedra);
    t.add(P.box(0.006, NH * 0.94, 0.015, s * NW * 0.42, Y, Z1), c.pedra);
  }
  // Portal, a sobreporta em medalhão e as janelas do coro.
  t.door(0, FZ, Y, 0, 0, 0, NW * 0.42, NH * 0.4);
  t.add(new THREE.CircleGeometry(NW * 0.19, 8).translate(0, Y + NH * 0.58, FZ + 0.0012), shade(c.pedra, 1.08));
  t.add(P.box(NW * 0.52, 0.004, 0.006, 0, Y + NH * 0.43, FZ), c.pedra);
  for (const s of [1, -1]) t.win(0, FZ, Y + NH * 0.6, s * NW * 0.7, 0, 0, NW * 0.2, NH * 0.2, c.pedra);
  // Óculo do frontão.
  t.add(new THREE.CircleGeometry(NW * 0.2, 8).translate(0, Y + NH + 0.01 + NW * 0.36, FZ + 0.0008), c.pedra);
  t.add(new THREE.CircleGeometry(NW * 0.13, 8).translate(0, Y + NH + 0.01 + NW * 0.36, FZ + 0.0016), DARK);
  // Janelas altas da nave.
  for (const s of [1, -1]) for (const k of [0.3, 0.62]) t.win((s * Math.PI) / 2, NW, Y + NH * 0.62, s * (mid - Z0) * (k - 0.5) * -2, 0, mid, 0.01, 0.022, c.pedra);
  return t;
}

/** Tamanho dos dois marcos sobre o desenho: a igreja tem de passar dos sobrados (o telhado de quatro águas deles é alto). */
const MATRIZ_K = 1.5, ERMIDA_K = 1.6;

/**
 * O marco `matriz`: a igreja de irmandade do rococó mineiro (São Francisco de Assis de Ouro Preto, 1766 a 1794), com as duas
 * torres cilíndricas recuadas de coruchéu em bulbo, o frontão sinuoso e o adro murado com o cruzeiro. Cores: cal, telha, cantaria.
 */
export function matrizGeometry(P: Prims, [cal, telha, pedra]: C3, win: Col, madeira: Col, far = false): THREE.BufferGeometry {
  const parts: SPart[] = [];
  const c: MinasColors = { cal, telha, pedra, madeira, ouro: '#d9b44a', sape: '#c2a868', barro: '#c9a47c', pau: '#5a3b2a', win };
  // O adro é alto, de arrimo de pedra: a igreja mineira fica no topo da ladeira e passa dos telhados em volta.
  const Y = 0.03, NW = 0.056, Z0 = -0.1, Z1 = 0.05, NH = 0.125;
  parts.push({ geo: P.box(0.232, Y, 0.336, 0, 0, 0.006), color: shade(pedra, 0.86), grad: [0.8, 1.06, 0, Y] });
  const t = igreja(P, c, parts, Y, NW, Z0, Z1, NH, far);
  for (const s of [1, -1]) t.torreRedonda(s * (NW + 0.021), Z1 - 0.033, 0.026, Y, 0.2, far);
  if (far) return sculpt(P, parts).scale(MATRIZ_K, MATRIZ_K, MATRIZ_K);
  // Adro: mureta caiada com o portão aberto, os degraus e o cruzeiro.
  for (const s of [1, -1]) {
    t.add(P.box(0.008, 0.016, 0.1, s * 0.112, Y, 0.116), c.cal);
    t.add(P.box(0.074, 0.016, 0.008, s * 0.079, Y, 0.166), c.cal);
    t.add(P.box(0.012, 0.024, 0.012, s * 0.04, Y, 0.166), c.pedra);
    t.add(P.oct(0.006).translate(s * 0.04, Y + 0.028, 0.166), c.pedra);
  }
  for (let k = 0; k < 3; k++) t.add(P.box(0.074, Y * (1 - (k + 1) / 4), 0.012, 0, 0, 0.18 + k * 0.012), shade(c.pedra, 0.94 + k * 0.03));
  t.cruzeiro(-0.074, Y, 0.118, 0.055, c.pedra);
  return sculpt(P, parts).scale(MATRIZ_K, MATRIZ_K, MATRIZ_K);
}

/**
 * O marco `ermida`: a capela de arraial das primeiras lavras (Padre Faria, Nossa Senhora do Ó): nave pequena caiada, esquadria e
 * cunhais de madeira pintada, uma torre só, quadrada, com o coruchéu de telha de beiral arrebitado, e o cruzeiro de madeira.
 * Cores: cal, telha, madeira pintada.
 */
export function ermidaGeometry(P: Prims, [cal, telha, madeira]: C3, win: Col, far = false): THREE.BufferGeometry {
  const parts: SPart[] = [];
  const c: MinasColors = { cal, telha, pedra: '#b9b1a0', madeira, ouro: '#d9b44a', sape: '#c2a868', barro: '#c9a47c', pau: '#5a3b2a', win };
  const t = tools(P, c, parts);
  const Y = 0.018, NW = 0.045, Z0 = -0.08, Z1 = 0.04, NH = 0.082, mid = (Z0 + Z1) / 2;
  t.add(P.box(0.2, Y, 0.27, 0.01, 0, 0.012), shade(c.pedra, 0.86), { grad: [0.8, 1.06, 0, Y] });
  for (let k = 0; k < 2; k++) t.add(P.box(0.05, Y * (1 - (k + 1) / 3), 0.012, 0, 0, 0.153 + k * 0.012), shade(c.pedra, 0.96));
  t.wall(2 * NW, NH, Z1 - Z0, 0, Y, mid);
  t.gable(2 * NW, Z1 - Z0, Y + NH, 0.036, 0, mid);
  t.add(prism(2 * NW + 0.002, 0.034, 0.008, Y + NH, 0, Z1 - 0.002), c.cal);
  t.wall(0.062, NH * 0.78, 0.04, 0, Y, Z0 - 0.02);
  t.gable(0.062, 0.04, Y + NH * 0.78, 0.026, 0, Z0 - 0.02);
  t.torreQuadrada(NW + 0.019, Z1 - 0.022, 0.021, Y, 0.15, far, true, madeira);
  if (far) return sculpt(P, parts).scale(ERMIDA_K, ERMIDA_K, ERMIDA_K);
  for (const s of [1, -1]) t.add(P.box(0.007, NH, 0.007, s * NW, Y, Z1), madeira);
  t.add(P.box(2 * NW + 0.008, 0.005, 0.01, 0, Y + NH - 0.002, Z1 + 0.001), madeira);
  t.door(0, Z1, Y, 0, 0, 0, 0.024, 0.046, madeira, shade(madeira, 0.8));
  for (const s of [1, -1]) t.win(0, Z1, Y + 0.05, s * 0.027, 0, 0, 0.011, 0.02);
  t.cross(0, Y + NH + 0.036, Z1 - 0.002, 0.022, c.pau);
  for (const s of [1, -1]) t.win((s * Math.PI) / 2, NW, Y + 0.046, 0, 0, mid, 0.011, 0.02);
  // Cruzeiro de madeira e a mureta de pedra seca do adro.
  t.cruzeiro(-0.06, Y, 0.1, 0.06, c.pau);
  t.add(P.box(0.006, 0.012, 0.09, -0.086, Y, 0.09), c.pedra);
  t.add(P.box(0.006, 0.012, 0.09, 0.106, Y, 0.09), c.pedra);
  return sculpt(P, parts).scale(ERMIDA_K, ERMIDA_K, ERMIDA_K);
}

/**
 * As quatro eras do Centro da vila das Minas (`center: 'camara'`): o rancho de tropeiros do caminho, a capela do arraial com o
 * pouso, a Casa de Câmara com o pelourinho (a vila ganha foro) e a Casa de Câmara e Cadeia de Vila Rica, de torre do relógio,
 * escadaria dupla e chafariz. `flags` = [x, y, z, altura] dos mastros da casa.
 */
export function camaraCenterParts(P: Prims, era: number, c: MinasColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const t = tools(P, c, parts);
  const flags: [number, number, number, number][] = [];
  const couro = '#7a5238', ferro = '#2a2622';
  if (era <= 0) {
    // Rancho de tropeiros: a coberta de sapé sobre esteios, aberta dos lados, com as bruacas e as cangalhas arrumadas embaixo.
    const RW = 0.2, RD = 0.11, PH = 0.056, Z = -0.06;
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) t.post(sx * (RW / 2 - 0.01), Z + sz * (RD / 2 - 0.008), PH);
    t.add(prism(RD + 0.05, 0.06, RW + 0.03, PH - 0.004, 0, Z, true), c.sape, { grad: [0.8, 1.1, PH, PH + 0.06] });
    t.add(P.box(RW + 0.036, 0.006, 0.012, 0, PH + 0.053, Z), shade(c.sape, 0.78));
    for (const [x, z, n] of [[-0.06, Z - 0.02, 2], [-0.034, Z - 0.024, 1], [0.05, Z - 0.02, 2], [0.076, Z - 0.016, 1], [0.0, Z - 0.028, 1]] as [number, number, number][]) {
      for (let k = 0; k < n; k++) t.add(P.box(0.022, 0.015, 0.016, x, k * 0.015, z), k ? shade(couro, 1.15) : couro);
    }
    for (const x of [-0.07, 0.03]) t.add(P.box(0.03, 0.004, 0.02, x, 0.006, Z + 0.03).rotateY(0), '#d9c08a');
    // Casa de pau a pique ao lado, de sapé.
    const hx = 0.15, hz = -0.03;
    t.wall(0.07, 0.046, 0.06, hx, 0, hz, c.barro);
    t.add(prism(0.086, 0.045, 0.084, 0.044, hx, hz), c.sape, { grad: [0.8, 1.1, 0.044, 0.09] });
    t.gap(0, 0.03, 0, 0, hx, hz, 0.018, 0.032);
    // Fogo de tropa com a trempe e o caldeirão, o varal de amarrar as mulas e a cruz de madeira do pouso.
    const fx = 0.01, fz = 0.07;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      t.add(P.strut([fx + Math.cos(a) * 0.024, 0, fz + Math.sin(a) * 0.024], [fx, 0.05, fz], 0.003), c.pau);
    }
    t.add(lathe([[0.006, 0.02], [0.011, 0.024], [0.012, 0.032], [0.009, 0.036]], 6, fx, fz), ferro, { soft: 60 });
    t.add(P.cone(0.014, 0.022, 6, fx, 0, fz), '#ff9a3c', { glow: 1 });
    for (let k = 0; k < 6; k++) t.add(P.box(0.009, 0.006, 0.009, fx + Math.cos(k) * 0.02, 0, fz + Math.sin(k) * 0.02), shade(c.pedra, 0.8));
    for (const x of [-0.15, -0.09]) t.post(x, 0.06, 0.03);
    t.add(P.box(0.074, 0.004, 0.004, -0.12, 0.026, 0.06), c.pau);
    t.cross(-0.16, 0, -0.02, 0.075, c.pau);
    flags.push([0.12, 0, 0.09, 0.2]);
    return { parts, flags };
  }
  if (era === 1) {
    // Capela do arraial: nave caiada de esquadria pintada, o sino num cavalete de madeira ao lado e o cruzeiro no largo.
    const cx = -0.06, NW = 0.045, Z0 = -0.13, Z1 = -0.01, NH = 0.078, mid = (Z0 + Z1) / 2;
    t.add(P.box(0.12, 0.005, 0.16, cx, 0, mid + 0.01), shade(c.pedra, 0.88));
    t.wall(2 * NW, NH, Z1 - Z0, cx, 0.005, mid);
    t.gable(2 * NW, Z1 - Z0, 0.005 + NH, 0.036, cx, mid);
    t.add(prism(2 * NW + 0.002, 0.034, 0.008, 0.005 + NH, cx, Z1 - 0.002), c.cal);
    t.cross(cx, 0.005 + NH + 0.036, Z1 - 0.002, 0.024, c.pau);
    for (const s of [1, -1]) t.add(P.box(0.007, NH, 0.007, cx + s * NW, 0.005, Z1), c.madeira);
    t.add(P.box(2 * NW + 0.008, 0.005, 0.01, cx, 0.003 + NH, Z1 + 0.001), c.madeira);
    t.door(0, Z1, 0.005, 0, cx, 0, 0.024, 0.046, c.madeira, shade(c.madeira, 0.8));
    for (const s of [1, -1]) t.win(0, Z1, 0.05, s * 0.027, cx, 0, 0.011, 0.02);
    for (const s of [1, -1]) t.win((s * Math.PI) / 2, NW, 0.046, 0, cx, mid, 0.011, 0.02);
    for (const x of [cx - NW - 0.03, cx - NW - 0.012]) t.post(x, Z1 - 0.01, 0.07);
    t.add(P.box(0.03, 0.004, 0.006, cx - NW - 0.021, 0.068, Z1 - 0.01), c.pau);
    t.add(prism(0.034, 0.012, 0.02, 0.072, cx - NW - 0.021, Z1 - 0.01, true), c.telha);
    t.add(P.cone(0.007, 0.014, 6, cx - NW - 0.021, 0.052, Z1 - 0.01), c.ouro, { glow: 0.3 });
    // Pouso: a casa térrea comprida de quatro águas, com a varanda de esteios.
    const px = 0.09, pz = -0.07, PW = 0.11, PD = 0.075, PH = 0.056;
    t.wall(PW, PH, PD, px, 0, pz);
    t.hip(PW / 2 + 0.006, PD / 2 + 0.02, PH, 0.04, px, pz + 0.014);
    for (const k of [-1, 0, 1]) t.post(px + k * (PW / 2 - 0.006), pz + PD / 2 + 0.03, PH);
    t.door(0, PD / 2, 0, 0, px, pz, 0.02, 0.04, c.madeira, shade(c.madeira, 0.8));
    for (const s of [1, -1]) t.win(0, PD / 2, 0.018, s * 0.034, px, pz, 0.012, 0.02);
    for (const [x, z] of [[px + 0.03, pz + PD / 2 + 0.012], [px + 0.046, pz + PD / 2 + 0.014]]) t.add(P.box(0.02, 0.014, 0.014, x, 0, z), couro);
    t.cruzeiro(0.0, 0, 0.09, 0.075, c.pedra);
    for (const s of [1, -1]) t.add(P.box(0.07, 0.01, 0.007, s * 0.1, 0, 0.14), shade(c.pedra, 0.9));
    flags.push([0.15, 0, 0.07, 0.21]);
    return { parts, flags };
  }
  // Pelourinho: a coluna de pedra sobre degraus, com os braços de ferro e a esfera, sinal de que o arraial virou vila.
  const pelourinho = (x: number, z: number, k = 1) => {
    for (let i = 0; i < 3; i++) t.add(P.box((0.05 - i * 0.012) * k, 0.006 * k, (0.05 - i * 0.012) * k, x, i * 0.006 * k, z), shade(c.pedra, 0.86 + i * 0.06));
    t.add(lathe([[0.006 * k, 0.018 * k], [0.005 * k, 0.03 * k], [0.0042 * k, 0.074 * k], [0.007 * k, 0.078 * k], [0.007 * k, 0.083 * k]], 6, x, z), c.pedra, { soft: 60, grad: [0.86, 1.08, 0, 0.09 * k] });
    t.add(P.box(0.03 * k, 0.002, 0.002, x, 0.08 * k, z), ferro);
    t.add(P.box(0.002, 0.002, 0.03 * k, x, 0.08 * k, z), ferro);
    t.add(P.oct(0.006 * k).translate(x, 0.089 * k, z), c.pedra);
  };
  /** Fiada de janelas na fachada (+z) e nos fundos, e duas em cada lado. */
  const janelas = (W: number, D: number, Z: number, y: number, n: number, w: number, h: number, skip = -1, bars = false) => {
    for (let k = 0; k < n; k++) {
      if (k === skip) continue;
      const off = -W / 2 + (W * (k + 0.5)) / n;
      for (const a of [0, Math.PI]) {
        if (bars) { t.add(onFace(pane(w + 0.005, h + 0.005, off), a, D / 2 + 0.0006, y - 0.0025, 0, Z), c.pedra); t.gap(a, D / 2 + 0.0006, y, off, 0, Z, w, h); for (const b of [-0.3, 0.3]) t.add(onFace(pane(0.0014, h, off + b * w), a, D / 2 + 0.002, y, 0, Z), '#8a8478'); }
        else t.win(a, D / 2, y, off, 0, Z, w, h);
      }
    }
    for (const s of [1, -1]) for (const off of [-D * 0.22, D * 0.22]) {
      if (bars) t.gap((s * Math.PI) / 2, W / 2, y, off, 0, Z, w, h);
      else t.win((s * Math.PI) / 2, W / 2, y, off, 0, Z, w, h);
    }
  };
  if (era === 2) {
    // Casa de Câmara: sobrado caiado de cunhais de cantaria e quatro águas, a sineta na empena do meio e a escada de pedra.
    const W = 0.2, D = 0.11, H = 0.115, Z = -0.06, Y = 0.01;
    t.add(P.box(W + 0.012, Y, D + 0.012, 0, 0, Z), shade(c.pedra, 0.86));
    t.wall(W, H, D, 0, Y, Z);
    for (const sx of [1, -1]) for (const sz of [1, -1]) t.add(P.box(0.01, H, 0.01, sx * W / 2, Y, Z + sz * D / 2), c.pedra);
    t.add(P.box(W + 0.012, 0.005, D + 0.012, 0, Y + H - 0.003, Z), c.pedra);
    t.add(P.box(W + 0.006, 0.004, D + 0.006, 0, Y + H * 0.48, Z), c.pedra);
    t.hip(W / 2 + 0.006, D / 2 + 0.006, Y + H + 0.002, 0.052, 0, Z);
    janelas(W, D, Z, Y + H * 0.6, 5, 0.014, 0.026);
    janelas(W, D, Z, Y + 0.016, 5, 0.013, 0.02, 2, true);
    t.door(0, D / 2, Y, 0, 0, Z, 0.026, 0.046);
    // Sineta: a empena pequena sobre a cornija, com o sino da câmara.
    const sz = Z + D / 2 - 0.004;
    t.add(P.box(0.036, 0.03, 0.01, 0, Y + H + 0.002, sz), c.cal);
    t.add(prism(0.04, 0.014, 0.014, Y + H + 0.032, 0, sz), c.telha);
    t.gap(0, 0.005, Y + H + 0.008, 0, 0, sz, 0.014, 0.018);
    t.add(P.cone(0.005, 0.009, 6, 0, Y + H + 0.012, sz + 0.004), c.ouro, { glow: 0.3 });
    for (let i = 0; i < 3; i++) t.add(P.box(0.06 - i * 0.008, Y * (1 - i / 3), 0.012, 0, 0, Z + D / 2 + 0.012 + i * 0.012), c.pedra);
    pelourinho(-0.085, 0.1, 1.15);
    for (const s of [1, -1]) flags.push([s * 0.135, 0, 0.02, 0.24]);
    return { parts, flags };
  }
  // Casa de Câmara e Cadeia de Vila Rica (1785): o bloco de dois andares sobre o embasamento, o corpo central de frontão, a torre
  // do relógio, a platibanda com as quatro estátuas, a escadaria de dois lances e o chafariz ao pé dela.
  const W = 0.27, D = 0.14, H = 0.125, Z = -0.075, PD = 0.03, top = PD + H;
  t.add(P.box(W + 0.02, PD, D + 0.02, 0, 0, Z), shade(c.pedra, 0.84), { grad: [0.86, 1.06, 0, PD] });
  t.wall(W, H, D, 0, PD, Z);
  for (const sx of [1, -1]) for (const sz of [1, -1]) t.add(P.box(0.012, H, 0.012, sx * W / 2, PD, Z + sz * D / 2), c.pedra);
  t.add(P.box(W + 0.008, 0.004, D + 0.008, 0, PD + H * 0.46, Z), c.pedra);
  t.add(P.box(W + 0.016, 0.006, D + 0.016, 0, top - 0.002, Z), c.pedra);
  // Platibanda e as estátuas dos cantos (as quatro virtudes).
  for (const s of [1, -1]) {
    t.add(P.box(W + 0.012, 0.01, 0.005, 0, top + 0.004, Z + s * (D / 2 + 0.003)), c.cal);
    t.add(P.box(0.005, 0.01, D + 0.012, s * (W / 2 + 0.003), top + 0.004, Z), c.cal);
    for (const sz of [1, -1]) t.estatua(s * (W / 2), top + 0.014, Z + sz * (D / 2), 0.8);
  }
  t.hip(W / 2 - 0.004, D / 2 - 0.004, top + 0.006, 0.036, 0, Z);
  // Corpo central: avança da fachada, com as pilastras e o frontão.
  const FZ = Z + D / 2;
  t.add(P.box(0.076, H + 0.008, 0.012, 0, PD, FZ), c.cal, { grad: [0.9, 1.05, PD, top] });
  for (const x of [-0.036, -0.013, 0.013, 0.036]) t.add(P.box(0.006, H + 0.004, 0.015, x, PD, FZ), c.pedra);
  t.add(P.box(0.086, 0.006, 0.02, 0, top + 0.006, FZ), c.pedra);
  t.add(prism(0.086, 0.03, 0.016, top + 0.012, 0, FZ), c.cal);
  t.add(new THREE.CircleGeometry(0.008, 8).translate(0, top + 0.022, FZ + 0.0088), c.ouro, { glow: 0.2 });
  janelas(W, D, Z, PD + H * 0.6, 7, 0.014, 0.027, 3);
  janelas(W, D, Z, PD + 0.016, 7, 0.013, 0.022, 3, true);
  t.win(0, 0.006, PD + H * 0.6, 0, 0, FZ, 0.016, 0.03, c.pedra);
  t.door(0, 0.006, PD, 0, 0, FZ, 0.026, 0.05);
  // Torre do relógio: o corpo quadrado, os mostradores, a sineira e o remate em bulbo com a esfera dourada.
  const TZ = Z + 0.012, TW = 0.027, T0 = top + 0.02, TH = 0.085;
  t.wall(2 * TW, TH + 0.02, 2 * TW, 0, top, TZ);
  for (const sx of [1, -1]) for (const sz of [1, -1]) t.add(P.box(0.006, TH + 0.02, 0.006, sx * TW, top, TZ + sz * TW), c.pedra);
  t.add(P.box(2 * TW + 0.01, 0.005, 2 * TW + 0.01, 0, T0 + TH, TZ), c.pedra);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    t.add(onFace(new THREE.CircleGeometry(0.012, 10).translate(0, 0.012, 0), a, TW + 0.0008, T0 + 0.022, 0, TZ), '#f4efe2');
    t.add(onFace(pane(0.0016, 0.009), a, TW + 0.0016, T0 + 0.034, 0, TZ), DARK);
    t.add(onFace(pane(0.007, 0.0016), a, TW + 0.0016, T0 + 0.034, 0, TZ).translate(0, 0, 0), DARK);
    t.gap(a, TW, T0 + TH - 0.028, 0, 0, TZ, 0.016, 0.022);
  }
  t.add(P.cone(0.006, 0.01, 6, 0, T0 + TH - 0.024, TZ), c.ouro, { glow: 0.3 });
  const b0 = T0 + TH + 0.005;
  t.add(lathe([[TW * 0.96, b0], [TW, b0 + 0.01], [TW * 0.76, b0 + 0.026], [TW * 0.4, b0 + 0.038], [TW * 0.26, b0 + 0.05], [0, b0 + 0.056]], 8, 0, TZ), c.pedra, { soft: 50, grad: [0.9, 1.1, b0, b0 + 0.056] });
  t.add(P.oct(0.007).translate(0, b0 + 0.062, TZ), c.ouro, { glow: 0.35 });
  // Escadaria de dois lances ao longo da fachada, com o patamar diante da porta.
  const SZ = FZ + 0.03;
  t.add(P.box(0.07, PD, 0.036, 0, 0, SZ), c.pedra);
  for (const s of [1, -1]) {
    for (let k = 0; k < 5; k++) t.add(P.box(0.016, PD * (1 - (k + 1) / 6), 0.03, s * (0.043 + k * 0.016), 0, SZ - 0.003), shade(c.pedra, 0.94 + k * 0.02));
    t.add(P.box(0.1, 0.008, 0.004, s * 0.085, PD * 0.5, SZ + 0.014).rotateZ(0), c.pedra);
  }
  // Chafariz ao pé do patamar: o espaldar de cantaria de remate curvo, a bica e o tanque.
  const CZ = SZ + 0.02;
  t.add(P.box(0.056, 0.04, 0.008, 0, 0, CZ), c.pedra);
  t.frontao(0.056, 0.02, 0.008, 0.04, CZ, c.pedra);
  t.add(P.box(0.064, 0.012, 0.03, 0, 0, CZ + 0.018), shade(c.pedra, 0.9));
  t.add(P.box(0.054, 0.002, 0.022, 0, 0.012, CZ + 0.018), '#6fb0c0');
  t.add(new THREE.CircleGeometry(0.005, 6).translate(0, 0.028, CZ + 0.0046), c.ouro, { glow: 0.2 });
  for (const s of [1, -1]) flags.push([s * 0.17, 0, 0.04, 0.26]);
  return { parts, flags };
}

/**
 * Corpo da maravilha do Brasil: o santuário do Bom Jesus de Matosinhos, em Congonhas. A igreja de duas torres quadradas com o
 * coruchéu em sino no alto do morro, o adro murado com os doze profetas de pedra-sabão (1800 a 1805) nos parapeitos da
 * escadaria de lances cruzados e, ladeira abaixo, as seis capelas dos Passos. Cores: cal, telha, ouro.
 */
export function matosinhosParts(P: Prims, [cal, telha, ouro]: C3, win: Col): SPart[] {
  const parts: SPart[] = [];
  const sabao = '#a9ab9c';
  const c: MinasColors = { cal, telha, pedra: '#c9c0aa', madeira: '#2f6f4a', ouro, sape: '#c2a868', barro: '#c9a47c', pau: '#5a3b2a', win };
  const grama = '#8fa858';
  // Morro: o patamar do adro, com o muro de arrimo de pedra e o gramado em cima.
  const AY = 0.07, AX = 0.24, A0 = -0.34, A1 = 0.1;
  parts.push({ geo: P.box(2 * AX, AY, A1 - A0, 0, 0, (A0 + A1) / 2), color: shade(c.pedra, 0.82), grad: [0.84, 1.06, 0, AY] });
  parts.push({ geo: P.box(2 * AX - 0.012, 0.003, A1 - A0 - 0.012, 0, AY, (A0 + A1) / 2), color: '#d8cfb8' });
  parts.push({ geo: P.box(0.66, 0.004, 0.3, 0, 0, 0.2), color: grama });
  for (const s of [1, -1]) parts.push({ geo: P.box(0.1, 0.004, 0.4, s * 0.29, 0, -0.14), color: grama });
  // A igreja é desenhada no tamanho dos marcos e ampliada no lugar: portas, janelas e cantaria crescem juntas.
  const K = 1.3, church: SPart[] = [];
  const ig = igreja(P, c, church, 0, 0.068, -0.2, 0, 0.15, false);
  for (const s of [1, -1]) ig.torreQuadrada(s * (0.068 + 0.024), -0.024, 0.026, 0, 0.235, false);
  for (const p of church) {
    p.geo.scale(K, K, K).translate(0, AY + 0.003, 0.012);
    if (p.grad) p.grad = [p.grad[0], p.grad[1], p.grad[2] * K + AY + 0.003, p.grad[3] * K + AY + 0.003];
    parts.push(p);
  }
  const t = tools(P, c, parts);
  // Parapeito do adro, aberto no meio, com seis profetas.
  for (const s of [1, -1]) {
    t.add(P.box(AX - 0.03, 0.014, 0.008, s * (AX + 0.03) / 2, AY, A1 - 0.004), c.cal);
    t.add(P.box(0.008, 0.014, 0.1, s * (AX - 0.004), AY, A1 - 0.05), c.cal);
    for (const x of [0.045, 0.125, 0.205]) t.estatua(s * x, AY + 0.014, A1 - 0.004, 1.4, sabao);
  }
  // Escadaria: dois lances que descem do adro para os lados, os patamares e os dois lances que descem para a frente.
  const SZ = A1 + 0.018;
  t.add(P.box(0.06, AY, 0.036, 0, 0, SZ), c.pedra);
  for (const s of [1, -1]) {
    for (let k = 0; k < 5; k++) t.add(P.box(0.02, AY - (k + 1) * 0.008, 0.034, s * (0.04 + k * 0.02), 0, SZ - 0.001), shade(c.pedra, 0.92 + k * 0.02));
    t.add(P.box(0.04, 0.03, 0.05, s * 0.15, 0, SZ + 0.008), c.pedra);
    for (let k = 0; k < 4; k++) t.add(P.box(0.036, 0.03 - (k + 1) * 0.006, 0.014, s * 0.15, 0, SZ + 0.04 + k * 0.014), shade(c.pedra, 0.92 + k * 0.02));
    t.add(P.box(0.11, 0.01, 0.005, s * 0.085, AY * 0.62, SZ + 0.018), c.cal);
    t.estatua(s * 0.036, AY, SZ + 0.014, 1.4, sabao);
    t.estatua(s * 0.172, 0.03, SZ + 0.03, 1.4, sabao);
    t.estatua(s * 0.172, 0, SZ + 0.1, 1.4, sabao);
  }
  // Calçada da ladeira e as seis capelas dos Passos, cúbicas, de telhado de quatro águas e pináculo.
  t.add(P.box(0.05, 0.006, 0.19, 0, 0, 0.25), shade(c.pedra, 0.94));
  for (const [x, z] of [[0.3, 0.15], [0.1, 0.29], [0.27, 0.3]]) for (const s of [1, -1]) {
    const px = s * x, hw = 0.025, hh = 0.046;
    t.wall(2 * hw, hh, 2 * hw, px, 0.004, z);
    for (const sx of [1, -1]) for (const sz of [1, -1]) t.add(P.box(0.006, hh, 0.006, px + sx * hw, 0.004, z + sz * hw), c.pedra);
    t.add(P.box(2 * hw + 0.008, 0.004, 2 * hw + 0.008, px, 0.004 + hh, z), c.pedra);
    t.add(loft([rect(0.008 + hh, hw + 0.006, hw + 0.006, px, z), rect(0.016 + hh, hw * 0.72, hw * 0.72, px, z), rect(0.04 + hh, 0, 0, px, z)], [true, false]), c.telha, { grad: [0.86, 1.1, hh, hh + 0.04] });
    t.add(P.oct(0.005).translate(px, hh + 0.045, z), c.pedra);
    t.door(-s * Math.PI / 2, hw, 0.004, 0, px, z, 0.018, 0.032, c.pedra, '#a8402f');
  }
  return parts;
}
