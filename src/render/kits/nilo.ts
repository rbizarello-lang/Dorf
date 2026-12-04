import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { lathe, loft, sculpt, type SPart, type V3 } from './escultura';
import { MARK_LIGHTS } from './luzes';

// O Nilo do estudo da arquitetura (docs/propostas/arquitetura/ESTUDO.md, seção Egito): o templo de pilone e a capela de túmulo
// de Deir el-Medina, marcos em escala e esculpidos, com versão leve de longe, e as quatro eras do Centro da vila (`center:
// 'templo'`). A cor forte (azul egípcio, vermelho, verde dos capitéis) fica aqui, no templo: nas casas ela está só na porta.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#2a211c';
const shade = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);
/** Retângulo horizontal de meias medidas `hw` (x) e `hd` (z). */
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];

export interface NiloColors {
  /** Cal da parede, tijolo de barro, arenito do templo, ouro, azul egípcio, vermelho, junco, verde dos capitéis, madeira, janela. */
  cal: Col; mud: Col; stone: Col; gold: Col; blue: Col; red: Col; reed: Col; green: Col; wood: Col; win: Col;
}

/** Ferramentas comuns às peças do templo, sobre uma lista de partes. */
function tools(P: Prims, c: NiloColors, parts: SPart[]) {
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  /** Bloco em talude: a base (`hw0`, `hd0`) estreita até o topo (`hw1`, `hd1`), como toda parede de templo egípcio. */
  const batter = (hw0: number, hd0: number, hw1: number, hd1: number, y0: number, y1: number, x: number, z: number, color: Col) =>
    add(loft([rect(y0, hw0, hd0, x, z), rect(y1, hw1, hd1, x, z)]), color, { grad: [0.84, 1.06, y0, y1] });
  /** Cornija de gola: o toro pintado e a garganta que abre para fora. Devolve a altura do topo. */
  const cavetto = (hw: number, hd: number, y: number, x: number, z: number, wall: Col, band: Col, k = 1) => {
    add(P.box(2 * hw + 0.004 * k, 0.004 * k, 2 * hd + 0.004 * k, x, y, z), band);
    add(loft([rect(y + 0.004 * k, hw, hd, x, z), rect(y + 0.016 * k, hw + 0.007 * k, hd + 0.007 * k, x, z)]), wall, { grad: [0.92, 1.1, y, y + 0.016 * k] });
    return y + 0.016 * k;
  };
  /** Coluna papiriforme: fuste de arenito que afina para cima e o capitel aberto, pintado de verde, com o ábaco. */
  const column = (x: number, z: number, h: number, r: number, y = 0, seg = 6) => {
    add(lathe([[r * 0.92, y], [r, y + h * 0.2], [r * 0.8, y + h * 0.8]], seg, x, z), c.stone, { soft: 60, grad: [0.86, 1.05, y, y + h] });
    add(lathe([[r * 0.8, y + h * 0.8], [r * 1.45, y + h * 0.95], [r * 1.45, y + h]], seg, x, z), c.green, { soft: 60 });
    add(P.box(r * 2.1, 0.004, r * 2.1, x, y + h, z), c.stone);
  };
  /** Obelisco: soco, fuste que afina e o piramídio dourado. */
  const obelisk = (x: number, z: number, h: number, w: number, y = 0) => {
    add(P.box(w * 2.6, 0.01, w * 2.6, x, y, z), shade(c.stone, 0.88));
    add(loft([rect(y + 0.01, w, w, x, z), rect(y + h, w * 0.62, w * 0.62, x, z)]), c.stone, { grad: [0.86, 1.08, y, y + h] });
    add(loft([rect(y + h, w * 0.62, w * 0.62, x, z), rect(y + h + w * 1.9, 0, 0, x, z)], [false, false]), c.gold, { glow: 0.35 });
  };
  /** Mastro de cedro com a flâmula comprida, de cor fixa (os mastros da casa são as `flags`). */
  const mast = (x: number, z: number, h: number, flag: Col, y = 0) => {
    add(P.cyl(0.0015, 0.0027, h, 5, x, y, z), c.wood);
    add(P.box(0.03, 0.008, 0.0012, x + 0.0165, y + h - 0.016, z), flag);
  };
  /** Vão escuro numa parede virada para +z. */
  const gap = (w: number, h: number, x: number, y: number, z: number) => add(new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z), DARK);
  /** Disco solar alado sobre um portal virado para +z. */
  const sun = (x: number, y: number, z: number, r = 0.008) => {
    add(new THREE.CircleGeometry(r, 10).translate(x, y, z + 0.0012), c.gold, { glow: 0.4 });
    for (const s of [1, -1]) add(new THREE.PlaneGeometry(r * 3.4, r * 0.9).translate(x + s * r * 2.5, y, z + 0.0008), c.blue);
  };
  /** Braseiro de templo: o pedestal de pedra que abre em taça e a chama, que acende à noite como as janelas (estudo da luz, onda 2). */
  const brazier = (x: number, z: number, y = 0, k = 1) => {
    if (!MARK_LIGHTS) return;
    add(lathe([[0.0062 * k, y], [0.0034 * k, y + 0.006 * k], [0.0034 * k, y + 0.021 * k], [0.0082 * k, y + 0.027 * k]], 6, x, z), shade(c.stone, 0.78), { soft: 60 });
    add(lathe([[0.0066 * k, y + 0.0272 * k], [0.0042 * k, y + 0.034 * k], [0.0006 * k, y + 0.044 * k]], 6, x, z), '#ffb45a', { glow: 1 });
  };
  return { add, batter, cavetto, column, obelisk, mast, gap, sun, brazier };
}

/**
 * Templo de pilone do Novo Império: as duas torres em talude com a cornija de gola e os frisos pintados, o portal mais baixo
 * com o disco alado, os mastros de flâmula, o par de obeliscos de piramídio dourado e, atrás, o pátio murado e o santuário.
 * `big` (o do Centro da vila) acrescenta as colunatas do pátio e a sala hipostila de nave alta. `flags` = [x, y, z, altura]
 * dos dois mastros de dentro, que no Centro levam a cor da casa (no marco, todos os mastros têm cor fixa).
 */
function piloneParts(P: Prims, c: NiloColors, big: boolean, far: boolean): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const t = tools(P, c, parts);
  const PZ = big ? 0.105 : 0.075, TH = big ? 0.25 : 0.225, TW = big ? 0.06 : 0.054, TX = TW + 0.015;
  const d0 = 0.027, d1 = 0.016, w1 = TW - 0.009;
  const CW = TX + TW - 0.014, c0 = PZ - 0.02, CD = big ? 0.105 : 0.06;
  // Calçada de arenito sob o templo todo.
  const back = c0 - CD - (big ? 0.15 : 0.085);
  t.add(P.box(2 * (TX + TW) + 0.016, 0.006, PZ + 0.1 - back + 0.012, 0, 0, (PZ + 0.1 + back) / 2), shade(c.stone, 0.84));
  const flags: [number, number, number, number][] = [];
  for (const s of [1, -1]) {
    const x = s * TX;
    t.batter(TW, d0, w1, d1, 0.006, TH, x, PZ, c.stone);
    t.cavetto(w1, d1, TH, x, PZ, c.stone, c.blue);
    if (far) continue;
    // Frisos pintados no alto da torre: azul e vermelho, acompanhando o talude.
    for (const [y, col] of [[TH - 0.026, c.blue], [TH - 0.038, c.red]] as [number, Col][]) {
      const k = (y - 0.006) / (TH - 0.006), hw = TW + (w1 - TW) * k + 0.0012, hd = d0 + (d1 - d0) * k + 0.0012;
      t.add(loft([rect(y, hw, hd, x, PZ), rect(y + 0.006, hw - 0.0003, hd - 0.0003, x, PZ)], [false, false]), col);
    }
    // Mastros: o de dentro e o de fora de cada torre, mais altos que ela.
    const mz = PZ + d0 + 0.006;
    if (big) flags.push([s * (TX - TW * 0.5), 0.006, mz, TH + 0.07]);
    else t.mast(s * (TX - TW * 0.5), mz, TH + 0.085, s > 0 ? c.red : c.blue, 0.006);
    t.mast(s * (TX + TW * 0.55), mz, TH + 0.085, s > 0 ? c.blue : c.red, 0.006);
  }
  // Portal entre as torres, mais baixo, com a sua cornija e o disco alado.
  const GH = TH * 0.6;
  t.add(P.box(0.05, GH, 0.04, 0, 0.006, PZ), c.stone, { grad: [0.86, 1.04, 0, GH] });
  t.cavetto(0.021, 0.02, GH + 0.006, 0, PZ, c.stone, c.red, 0.8);
  t.gap(0.024, GH * 0.66, 0, 0.006, PZ + 0.0204);
  if (!far) t.sun(0, GH * 0.84, PZ + 0.0204);
  // Braseiros dos dois lados do portal: de noite a entrada do templo fica acesa.
  if (!far) for (const s of [1, -1]) t.brazier(s * 0.021, PZ + 0.04, 0.006, big ? 1.25 : 1.15);
  // Obeliscos à frente, um de cada lado do eixo.
  for (const s of [1, -1]) t.obelisk(s * (big ? 0.04 : 0.036), PZ + 0.07, TH * 0.88, 0.0088, 0.006);
  // Pátio murado atrás do pilone.
  const WH = TH * 0.42;
  for (const s of [1, -1]) t.batter(0.008, CD / 2 + 0.004, 0.006, CD / 2 + 0.004, 0.006, WH, s * CW, c0 - CD / 2, c.stone);
  let z = c0 - CD;
  if (big) {
    // Colunatas dos dois lados do pátio, com a arquitrave.
    if (!far) {
      for (const s of [1, -1]) {
        const cx = s * (CW - 0.022);
        for (let i = 0; i < 3; i++) t.column(cx, c0 - 0.02 - i * ((CD - 0.04) / 2), WH - 0.012, 0.0075, 0.006);
        t.add(P.box(0.02, 0.008, CD - 0.012, cx, WH - 0.002, c0 - CD / 2), c.stone);
        t.add(P.box(0.034, 0.003, CD - 0.008, s * (CW - 0.014), WH + 0.006, c0 - CD / 2), shade(c.stone, 0.9));
      }
    }
    // Sala hipostila: o bloco largo e a nave do meio mais alta, com as janelas de grade de pedra do clerestório.
    const HD = 0.085, HH = TH * 0.5, NH = TH * 0.64;
    t.batter(CW + 0.008, HD / 2, CW + 0.003, HD / 2 - 0.003, 0.006, HH, 0, z - HD / 2, c.stone);
    t.cavetto(CW + 0.003, HD / 2 - 0.003, HH, 0, z - HD / 2, c.stone, c.blue, 0.8);
    t.add(P.box(0.066, NH - HH, HD - 0.012, 0, HH, z - HD / 2), c.stone, { grad: [0.9, 1.05, HH, NH] });
    t.cavetto(0.033, HD / 2 - 0.006, NH, 0, z - HD / 2, c.stone, c.red, 0.7);
    t.gap(0.03, HH * 0.6, 0, 0.006, z + 0.0012);
    if (!far) for (const s of [1, -1]) for (const k of [-1, 0, 1]) t.add(P.box(0.002, 0.012, 0.014, s * 0.0335, HH + 0.012, z - HD / 2 + k * 0.022), c.win, { glow: 1 });
    z -= HD;
  }
  // Santuário, o fundo do templo: baixo e fechado.
  const SD = big ? 0.06 : 0.08, SW = big ? CW * 0.62 : CW + 0.006, SH = big ? TH * 0.36 : TH * 0.46;
  t.batter(SW, SD / 2, SW - 0.004, SD / 2 - 0.003, 0.006, SH, 0, z - SD / 2, c.stone);
  t.cavetto(SW - 0.004, SD / 2 - 0.003, SH, 0, z - SD / 2, c.stone, big ? c.red : c.blue, 0.8);
  if (!big) t.gap(0.026, SH * 0.6, 0, 0.006, z + 0.0012);
  return { parts, flags };
}

/** O marco `pilone`: o templo de pilone em escala (`Theme.landmarkScale`), com a versão leve de longe. Cores: arenito, ouro, azul. */
export function piloneGeometry(P: Prims, [stone, gold, blue]: C3, win: Col, wood: Col, far = false): THREE.BufferGeometry {
  return sculpt(P, piloneParts(P, { cal: '#f3ecdc', mud: '#c9ad7c', stone, gold, blue, red: '#b5533a', reed: '#b89a5c', green: '#5f8f5a', wood, win }, false, far).parts);
}

/**
 * O marco `capela`: capela de túmulo de Deir el-Medina. Pátio murado de tijolo caiado com um portal de pilone pequeno, a capela
 * de cornija de gola no fundo e, por cima dela, a pirâmide íngreme de tijolo rebocado com o piramídio de pedra escura e o nicho
 * da estela. Cores: cal, tijolo de barro, pedra do piramídio.
 */
export function capelaGeometry(P: Prims, [cal, mud, cap]: C3, door: Col, far = false): THREE.BufferGeometry {
  const parts: SPart[] = [];
  const c: NiloColors = { cal, mud, stone: cal, gold: '#c9a24a', blue: '#2a4b8d', red: '#b5533a', reed: '#b89a5c', green: '#5f8f5a', wood: '#6a4a2a', win: '#ffcf7a' };
  const t = tools(P, c, parts);
  const CZ = -0.05, CW = 0.062, CD = 0.05, CH = 0.07;
  t.add(P.box(0.2, 0.005, 0.24, 0, 0, 0.005), shade(mud, 0.92));
  // Capela: bloco em talude, cornija e a porta.
  t.batter(CW, CD, CW - 0.005, CD - 0.004, 0.005, CH, 0, CZ, cal);
  const top = t.cavetto(CW - 0.005, CD - 0.004, CH, 0, CZ, cal, c.red, 0.8);
  // Pirâmide íngreme (a de tijolo dos artesãos, perto de 70°) e o piramídio.
  const PW = 0.047, PH = 0.125, k = 0.84;
  t.add(loft([rect(top, PW, PW, 0, CZ), rect(top + PH * k, PW * (1 - k), PW * (1 - k), 0, CZ)], [false, false]), cal, { grad: [0.86, 1.08, top, top + PH] });
  t.add(loft([rect(top + PH * k, PW * (1 - k), PW * (1 - k), 0, CZ), rect(top + PH, 0, 0, 0, CZ)], [false, false]), cap);
  t.add(P.box(0.03, 0.05, 0.004, 0, 0.005, CZ + CD + 0.0006), door);
  // Pátio: muro baixo em volta e o portal de duas ombreiras em talude.
  const YW = 0.086, Y0 = CZ + CD, YD = 0.115, WH = 0.04;
  for (const s of [1, -1]) t.add(P.box(0.01, WH, YD, s * YW, 0.005, Y0 + YD / 2), cal, { grad: [0.86, 1.04, 0, WH] });
  for (const s of [1, -1]) {
    t.add(P.box(YW - 0.03, WH, 0.01, s * (YW + 0.03) / 2, 0.005, Y0 + YD), cal, { grad: [0.86, 1.04, 0, WH] });
    t.batter(0.014, 0.011, 0.011, 0.008, 0.005, 0.072, s * 0.03, Y0 + YD, cal);
  }
  t.add(P.box(0.084, 0.008, 0.02, 0, 0.066, Y0 + YD), cal);
  t.cavetto(0.04, 0.009, 0.074, 0, Y0 + YD, cal, c.blue, 0.7);
  if (far) return sculpt(P, parts);
  // Nicho da estela na face da pirâmide, a estela do pátio, a mesa de oferendas e os jarros.
  const ny = top + PH * 0.3, nz = CZ + PW * (1 - 0.3 * 0.84 / k) + 0.0008;
  t.add(new THREE.PlaneGeometry(0.016, 0.022).translate(0, ny, nz).rotateX(0), DARK);
  t.add(new THREE.PlaneGeometry(0.009, 0.014).translate(0, ny - 0.002, nz + 0.0008), '#d9c79a');
  t.add(P.box(0.02, 0.034, 0.006, -0.05, 0.005, Y0 + 0.03), '#d9c79a');
  t.add(P.box(0.03, 0.012, 0.022, 0.03, 0.005, Y0 + 0.05), shade(cal, 0.85));
  for (const [x, z] of [[0.058, Y0 + 0.02], [0.066, Y0 + 0.038]]) t.add(lathe([[0.004, 0.005], [0.008, 0.014], [0.006, 0.026], [0.0035, 0.03]], 6, x, z), '#b8683c', { soft: 60 });
  t.sun(0, 0.07, Y0 + YD + 0.0102, 0.005);
  t.brazier(-0.028, Y0 + 0.078, 0.005, 1.1);
  return sculpt(P, parts);
}

/**
 * As quatro eras do Centro da vila do Nilo (`center: 'templo'`): o santuário de junco do Pré-dinástico (a cabana de teto curvo
 * com os dois mastros e a cerca), a capela de tijolo no pátio murado do Antigo Império, o templo de pórtico de colunas com o
 * obelisco do Médio Império e o templo de pilone do Novo Império. `flags` = [x, y, z, altura] dos mastros da casa.
 */
export function temploCenterParts(P: Prims, era: number, c: NiloColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  if (era >= 3) return piloneParts(P, c, true, false);
  const parts: SPart[] = [];
  const t = tools(P, c, parts);
  const flags: [number, number, number, number][] = [];
  if (era <= 0) {
    // Santuário de junco: paredes de esteira com os feixes nos cantos, o teto curvo que sobe para a frente e a cerca do pátio.
    const W = 0.058, D = 0.07, H = 0.07, Z = -0.05;
    t.add(P.box(2 * W, H, 2 * D, 0, 0, Z), c.reed, { grad: [0.8, 1.06, 0, H] });
    for (const sx of [1, -1]) for (const sz of [1, -1]) t.add(P.cyl(0.006, 0.007, H + 0.02, 5, sx * W, 0, Z + sz * D), shade(c.reed, 0.78));
    const n = 5, ring = (z: number, r: number): V3[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [Math.cos(a) * (W + 0.006), H + Math.sin(a) * r, z] as V3; });
    t.add(loft([ring(Z - D - 0.006, 0.028), ring(Z + D + 0.006, 0.05)]), shade(c.reed, 0.9), { soft: 50, grad: [0.86, 1.1, H, H + 0.05] });
    t.gap(0.03, 0.05, 0, 0, Z + D + 0.001);
    // Cerca de junco em volta do pátio, aberta na frente.
    const FW = 0.13, F0 = Z - D - 0.02, F1 = 0.14, FH = 0.03;
    for (const s of [1, -1]) {
      t.add(P.box(0.006, FH, F1 - F0, s * FW, 0, (F0 + F1) / 2), shade(c.reed, 0.86));
      t.add(P.box(FW - 0.035, FH, 0.006, s * (FW + 0.035) / 2, 0, F1), shade(c.reed, 0.86));
      flags.push([s * 0.035, 0, F1, 0.2]);
    }
    t.add(P.box(2 * FW, FH, 0.006, 0, 0, F0), shade(c.reed, 0.86));
    // O estandarte do deus no pátio (uma haste com o emblema) e os jarros de oferenda.
    t.add(P.cyl(0.002, 0.003, 0.11, 5, 0.07, 0, 0.06), c.wood);
    t.add(P.box(0.03, 0.004, 0.006, 0.07, 0.106, 0.06), c.wood);
    t.add(lathe([[0.004, 0.11], [0.009, 0.118], [0.004, 0.13]], 6, 0.07, 0.06), c.gold, { soft: 60 });
    for (const [x, z] of [[-0.07, 0.07], [-0.085, 0.05], [-0.06, 0.045]]) t.add(lathe([[0.005, 0], [0.011, 0.012], [0.008, 0.028], [0.0045, 0.033]], 6, x, z), '#b8683c', { soft: 60 });
    t.brazier(-0.03, 0.085, 0, 1.2);
    // Duas cabanas redondas de barro ao lado, as casas de quem cuida do santuário.
    for (const s of [1, -1]) t.add(lathe([[0.034, 0], [0.036, 0.03], [0.026, 0.052], [0.008, 0.064]], 8, s * 0.2, -0.02 + s * 0.03), c.mud, { soft: 60, grad: [0.84, 1.08, 0, 0.064] });
    for (const s of [1, -1]) t.add(P.box(0.018, 0.03, 0.004, s * 0.2 - s * 0.035, 0, -0.02 + s * 0.03), DARK);
    return { parts, flags };
  }
  if (era === 1) {
    // Capela de tijolo caiado no pátio murado, com a mesa de oferendas e o depósito de abóbada ao lado.
    const YW = 0.15, Y0 = -0.14, Y1 = 0.15, WH = 0.05;
    t.add(P.box(2 * YW + 0.02, 0.005, Y1 - Y0 + 0.02, 0, 0, (Y0 + Y1) / 2), shade(c.mud, 0.95));
    for (const s of [1, -1]) {
      t.add(P.box(0.012, WH, Y1 - Y0, s * YW, 0.005, (Y0 + Y1) / 2), c.cal, { grad: [0.86, 1.04, 0, WH] });
      t.add(P.box(YW - 0.034, WH, 0.012, s * (YW + 0.034) / 2, 0.005, Y1), c.cal, { grad: [0.86, 1.04, 0, WH] });
      t.batter(0.016, 0.013, 0.013, 0.01, 0.005, 0.085, s * 0.036, Y1, c.cal);
      flags.push([s * 0.075, 0.005, Y1 + 0.016, 0.2]);
    }
    t.add(P.box(2 * YW, WH, 0.012, 0, 0.005, Y0), c.cal, { grad: [0.86, 1.04, 0, WH] });
    t.add(P.box(0.1, 0.008, 0.024, 0, 0.078, Y1), c.cal);
    t.cavetto(0.048, 0.011, 0.086, 0, Y1, c.cal, c.blue, 0.8);
    t.sun(0, 0.082, Y1 + 0.0124, 0.006);
    const CZ = -0.06, CW = 0.075, CD = 0.055, CH = 0.105;
    t.batter(CW, CD, CW - 0.007, CD - 0.005, 0.005, CH, 0, CZ, c.cal);
    t.cavetto(CW - 0.007, CD - 0.005, CH, 0, CZ, c.cal, c.red);
    t.add(P.box(0.044, 0.07, 0.004, 0, 0.005, CZ + CD - 0.002), c.blue);
    t.gap(0.032, 0.062, 0, 0.005, CZ + CD + 0.0006);
    // Mesa de oferendas de pedra e o pequeno obelisco do sol, de uma pedra só.
    t.add(P.box(0.04, 0.014, 0.03, 0, 0.005, 0.045), c.stone, { grad: [0.84, 1.05, 0, 0.02] });
    t.add(P.box(0.03, 0.004, 0.022, 0, 0.019, 0.045), shade(c.stone, 0.9));
    t.obelisk(-0.085, 0.07, 0.11, 0.0075, 0.005);
    for (const s of [1, -1]) t.brazier(s * 0.05, CZ + CD + 0.022, 0.005, 1.2);
    // Depósito de abóbada de berço, de tijolo de barro, encostado no muro.
    const r = 0.03;
    t.add(P.box(0.06, 0.035, 0.1, 0.105, 0.005, -0.05), c.mud, { grad: [0.84, 1.04, 0, 0.04] });
    t.add(new THREE.CylinderGeometry(r, r, 0.1, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0.105, 0.04, -0.05), c.mud, { soft: 50, grad: [0.86, 1.1, 0.04, 0.07] });
    for (const [x, z] of [[0.09, 0.06], [0.11, 0.075], [0.105, 0.045]]) t.add(lathe([[0.005, 0.005], [0.011, 0.017], [0.008, 0.033], [0.0045, 0.038]], 6, x, z), '#b8683c', { soft: 60 });
    return { parts, flags };
  }
  // Era 2: templo de pórtico. Terraço de pedra com a rampa, o pórtico de quatro colunas, a cela em talude e o obelisco.
  const TW = 0.16, T0 = -0.15, T1 = 0.12, TY = 0.018;
  t.add(P.box(2 * TW, TY, T1 - T0, 0, 0, (T0 + T1) / 2), shade(c.stone, 0.86), { grad: [0.86, 1.04, 0, TY] });
  t.add(loft([[[0.03, 0, T1 + 0.07], [-0.03, 0, T1 + 0.07], [-0.03, 0, T1], [0.03, 0, T1]] as V3[], [[0.03, 0.0005, T1 + 0.07], [-0.03, 0.0005, T1 + 0.07], [-0.03, TY, T1], [0.03, TY, T1]] as V3[]]), shade(c.stone, 0.92));
  const CZ = -0.065, CW = 0.115, CD = 0.07, CH = 0.125;
  t.batter(CW, CD, CW - 0.008, CD - 0.006, TY, TY + CH, 0, CZ, c.stone);
  t.cavetto(CW - 0.008, CD - 0.006, TY + CH, 0, CZ, c.stone, c.blue);
  t.gap(0.034, 0.08, 0, TY, CZ + CD + 0.0008);
  // Pórtico: quatro colunas, a arquitrave pintada e a laje com a sua cornija.
  const PZ = CZ + CD + 0.045, PH = 0.098;
  for (const x of [-0.084, -0.03, 0.03, 0.084]) t.column(x, PZ, PH, 0.0095, TY, 7);
  t.add(P.box(0.2, 0.012, 0.024, 0, TY + PH + 0.004, PZ), c.stone);
  t.add(P.box(0.202, 0.004, 0.026, 0, TY + PH + 0.008, PZ), c.blue);
  t.add(P.box(0.21, 0.005, 0.07, 0, TY + PH + 0.016, PZ - 0.022), shade(c.stone, 0.92));
  t.cavetto(0.103, 0.034, TY + PH + 0.021, 0, PZ - 0.022, c.stone, c.red, 0.8);
  t.sun(0, TY + PH + 0.011, PZ + 0.0122, 0.0045);
  t.obelisk(0.115, T1 - 0.03, 0.19, 0.0095, TY);
  for (const s of [1, -1]) flags.push([s * 0.06, 0, T1 + 0.03, 0.22]);
  for (const s of [1, -1]) t.brazier(s * 0.052, T1 - 0.014, TY, 1.25);
  // Jarros de oferenda ao pé da rampa.
  for (const s of [1, -1]) t.add(lathe([[0.006, 0], [0.012, 0.014], [0.009, 0.034], [0.005, 0.04]], 6, s * 0.05, T1 + 0.085), '#b8683c', { soft: 60 });
  return { parts, flags };
}
