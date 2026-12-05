import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { onFace, poly, prism } from './cidade';
import { block, curve, lathe, loft, sculpt, tube, type SPart } from './escultura';
import { MARK_LIGHTS } from './luzes';

// Os Alpes (docs/propostas/arquitetura/ALPES.md): o que o tema ganhou ao deixar de ser só Chamonix. Kits esculpidos, em escala
// de marco (`Theme.landmarkScale`), com versão leve de longe. Medidas na escala das casas: a torre passa de duas vezes a
// cumeeira de um chalé.

type Col = THREE.ColorRepresentation;
type C3 = [string, string, string];

const DARK = '#241d19';
const GOLD = '#d9b44a';
/** Cobre com pátina: a cobertura dos bulbos da Saboia e do Tirol (cobre, ou escamas de ferro branco). */
const COPPER = '#5f9c8e';

/**
 * Igreja de torre de bulbo (`bulbo`): nave caiada de telhado íngreme de tabuinhas e a torre quadrada na frente, com a sineira,
 * o relógio e o bulbo de cobre sobre um tambor oitavado, rematado por um lanternim e a cruz. É a torre das igrejas barrocas da
 * Saboia (Chamonix, 1807; Combloux, 1828), da Baviera, do Tirol e do nordeste da Itália. `far` = versão leve do zoom aberto.
 */
export function bulboGeometry(P: Prims, [wall, roof, det]: C3, win: Col, door: Col, far = false): THREE.BufferGeometry {
  const T = 0.07, TZ = 0.095, SH = 0.255; // lado e centro da torre, altura do fuste
  const NW = 0.128, NL = 0.19, NH = 0.118, NZ = TZ - T / 2 - NL / 2 + 0.006; // nave
  const B = SH + 0.008, BH = 0.058; // sineira
  const Y = B + BH + 0.006; // pé da cobertura
  const seg = far ? 6 : 10;
  const parts: SPart[] = [
    { geo: P.box(NW, NH, NL, 0, 0, NZ), color: wall, grad: [0.84, 1.05, 0, NH] },
    { geo: prism(NW + 0.016, 0.092, NL + 0.008, NH - 0.002, 0, NZ), color: roof, grad: [0.9, 1.1, NH, NH + 0.092] },
    { geo: P.box(T + 0.012, 0.014, T + 0.012, 0, 0, TZ), color: det },
    { geo: block(T, SH - 0.012, T, 0.002, 0, 0.012, TZ), color: wall, grad: [0.84, 1.06, 0, SH] },
    { geo: P.box(T + 0.012, 0.008, T + 0.012, 0, SH, TZ), color: det },
    { geo: block(T - 0.008, BH, T - 0.008, 0.002, 0, B, TZ), color: wall, grad: [0.92, 1.06, B, B + BH] },
    { geo: P.box(T + 0.006, 0.006, T + 0.006, 0, B + BH, TZ), color: det },
    // A saia de tabuinhas que leva do quadrado da torre ao tambor oitavado.
    { geo: loft([poly(Y, T / 2 + 0.006, 4, 0, TZ), poly(Y + 0.03, 0.017, 4, 0, TZ)], [false, false]), color: roof, grad: [0.9, 1.08, Y, Y + 0.03] },
    // Tambor, bulbo, garganta e lanternim numa peça só de revolução.
    {
      geo: lathe([[0.019, Y + 0.026], [0.019, Y + 0.04], [0.031, Y + 0.05], [0.039, Y + 0.066], [0.038, Y + 0.082], [0.03, Y + 0.098], [0.017, Y + 0.112], [0.0085, Y + 0.122], [0.0065, Y + 0.134], [0.012, Y + 0.14], [0.013, Y + 0.15], [0.007, Y + 0.16], [0.002, Y + 0.172], [0, Y + 0.174]], seg, 0, TZ),
      color: COPPER, soft: 70, grad: [0.84, 1.16, Y + 0.026, Y + 0.17],
    },
    { geo: P.oct(0.0075).translate(0, Y + 0.178, TZ), color: GOLD, glow: 0.4 },
  ];
  if (far) return sculpt(P, parts);
  parts.push({ geo: P.box(0.0022, 0.03, 0.0022, 0, Y + 0.183, TZ), color: GOLD }, { geo: P.box(0.014, 0.0022, 0.0022, 0, Y + 0.201, TZ), color: GOLD });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    // Sineira: o vão em arco (um retângulo com o meio-círculo por cima) e, abaixo dela, o relógio.
    parts.push({ geo: onFace(P.box(0.02, 0.03, 0.004), a, T / 2 - 0.0045, B + 0.008, 0, TZ), color: DARK });
    parts.push({ geo: onFace(new THREE.CircleGeometry(0.01, 10, 0, Math.PI).translate(0, B + 0.038, 0), a, T / 2 - 0.0024, 0, 0, TZ), color: DARK });
    parts.push({ geo: onFace(new THREE.CircleGeometry(0.0155, 12), a, T / 2 + 0.0016, SH - 0.036, 0, TZ), color: '#f4ecd8', glow: 0.3 });
    parts.push({ geo: onFace(new THREE.CircleGeometry(0.0185, 12), a, T / 2 + 0.0008, SH - 0.036, 0, TZ), color: det });
    parts.push({ geo: onFace(P.box(0.012, 0.03, 0.003), a, T / 2 - 0.0008, 0.12, 0, TZ), color: DARK });
  }
  // Portal com alpendre de tabuinhas na torre; janelas em arco e o lanternim da nave.
  parts.push({ geo: P.box(0.03, 0.05, 0.005, 0, 0.014, TZ + T / 2 + 0.0008), color: door });
  parts.push({ geo: prism(0.056, 0.02, 0.03, 0.068, 0, TZ + T / 2 + 0.013), color: roof });
  for (const s of [1, -1]) {
    parts.push({ geo: P.box(0.003, 0.054, 0.003, s * 0.024, 0.014, TZ + T / 2 + 0.024), color: '#5b4333' });
    for (const z of [-0.06, 0, 0.06]) {
      parts.push({ geo: P.box(0.004, 0.05, 0.018, s * (NW / 2 + 0.0004), 0.04, NZ + z), color: win, glow: 1 });
      parts.push({ geo: new THREE.CircleGeometry(0.009, 8, 0, Math.PI).rotateY((s * Math.PI) / 2).translate(s * (NW / 2 + 0.0024), 0.09, NZ + z), color: win, glow: 1 });
    }
  }
  parts.push({ geo: P.box(0.012, 0.018, 0.012, 0, NH + 0.084, NZ - 0.06), color: wall }, { geo: P.cone(0.011, 0.03, 4, 0, NH + 0.102, NZ - 0.06), color: roof });
  return sculpt(P, parts);
}

/**
 * Campanário românico de pedra (`campanile`): a torre das igrejas do Vale de Aosta e do Ticino, quadrada e esguia, de pedra
 * aparente, com os andares marcados por cordões e as aberturas em arco que aumentam para cima (uma, duas, três), sob uma
 * pirâmide de lajes com pináculos nos cantos. Fica ao lado da fachada de uma igreja baixa de pedra, com abside redonda e
 * telhado de lajes. Cores: pedra, lajes, cantaria clara. `far` = versão leve do zoom aberto.
 */
export function campanileGeometry(P: Prims, [wall, roof, det]: C3, win: Col, door: Col, far = false): THREE.BufferGeometry {
  const T = 0.062, TX = 0.052, TZ = 0.07, SH = 0.31; // lado, centro e altura da torre
  const NW = 0.1, NL = 0.17, NH = 0.086, NX = -0.028, NZ = -0.012; // nave
  const tiers = [0.1, 0.165, 0.235, SH]; // topo de cada andar
  const parts: SPart[] = [
    { geo: P.box(NW, NH, NL, NX, 0, NZ), color: wall, grad: [0.82, 1.04, 0, NH] },
    { geo: prism(NW + 0.014, 0.042, NL + 0.01, NH - 0.002, NX, NZ), color: roof, grad: [0.86, 1.06, NH, NH + 0.042] },
    // Abside redonda, com a meia cúpula de lajes.
    { geo: P.cyl(0.036, 0.036, NH - 0.012, far ? 6 : 10, NX, 0, NZ - NL / 2), color: wall, grad: [0.82, 1.04, 0, NH] },
    { geo: P.cone(0.04, 0.03, far ? 6 : 10, NX, NH - 0.012, NZ - NL / 2), color: roof },
    { geo: P.box(T + 0.01, 0.012, T + 0.01, TX, 0, TZ), color: det },
    { geo: block(T, SH - 0.012, T, 0.0015, TX, 0.012, TZ), color: wall, grad: [0.8, 1.06, 0, SH] },
    { geo: P.box(T + 0.008, 0.006, T + 0.008, TX, SH, TZ), color: det },
    { geo: P.pyramid(T + 0.012, 0.082, T + 0.012, SH + 0.006).translate(TX, 0, TZ), color: roof, grad: [0.84, 1.1, SH, SH + 0.09] },
  ];
  if (far) return sculpt(P, parts);
  /** Folha rente à parede (2 triângulos), com a base em y = 0, a `dx` do eixo da face. */
  const flat = (w: number, h: number, dx = 0) => new THREE.PlaneGeometry(w, h).translate(dx, h / 2, 0);
  for (const y of tiers.slice(0, 3)) parts.push({ geo: P.box(T + 0.005, 0.004, T + 0.005, TX, y, TZ), color: det });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push({ geo: P.cone(0.006, 0.022, 4, TX + x * (T / 2 - 0.002), SH + 0.006, TZ + z * (T / 2 - 0.002)), color: det });
  parts.push({ geo: P.box(0.002, 0.026, 0.002, TX, SH + 0.086, TZ), color: DARK }, { geo: P.box(0.012, 0.002, 0.002, TX, SH + 0.102, TZ), color: DARK });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    /** Vão em arco na face `a` da torre: retângulo escuro com o meio-círculo por cima, a `dx` do eixo da face. */
    const arch = (dx: number, w: number, h: number, y: number) => {
      parts.push({ geo: onFace(flat(w, h, dx), a, T / 2 + 0.0012, y, TX, TZ), color: DARK });
      parts.push({ geo: onFace(new THREE.CircleGeometry(w / 2, 6, 0, Math.PI).translate(dx, y + h, 0), a, T / 2 + 0.0012, 0, TX, TZ), color: DARK });
    };
    arch(0, 0.006, 0.022, 0.05);
    arch(0, 0.012, 0.024, tiers[0] + 0.022);
    for (const dx of [-0.009, 0.009]) arch(dx, 0.011, 0.026, tiers[1] + 0.022);
    for (const dx of [-0.017, 0, 0.017]) arch(dx, 0.011, 0.03, tiers[2] + 0.022);
    // As colunetas claras entre os vãos e a faixa de arquinhos sob cada cordão.
    parts.push({ geo: onFace(flat(0.003, 0.03), a, T / 2 + 0.002, tiers[1] + 0.022, TX, TZ), color: det });
    for (const dx of [-0.0085, 0.0085]) parts.push({ geo: onFace(flat(0.003, 0.034, dx), a, T / 2 + 0.002, tiers[2] + 0.022, TX, TZ), color: det });
    for (const y of tiers) parts.push({ geo: onFace(flat(T - 0.006, 0.004), a, T / 2 + 0.0012, y - 0.008, TX, TZ), color: new THREE.Color(wall).multiplyScalar(0.72) });
  }
  // Fachada da igreja: portal em arco, óculo e as janelas estreitas dos lados.
  const fz = NZ + NL / 2;
  parts.push({ geo: P.box(0.024, 0.04, 0.004, NX, 0, fz + 0.0006), color: door });
  parts.push({ geo: new THREE.CircleGeometry(0.012, 8, 0, Math.PI).translate(NX, 0.04, fz + 0.0028), color: door });
  parts.push({ geo: new THREE.CircleGeometry(0.009, 10).translate(NX, NH + 0.006, fz + 0.0058), color: win, glow: 1 });
  parts.push({ geo: P.box(0.003, 0.02, 0.003, NX, NH + 0.04, NZ + NL / 2 - 0.004), color: det }, { geo: P.box(0.011, 0.003, 0.003, NX, NH + 0.05, NZ + NL / 2 - 0.004), color: det });
  for (const z of [-0.05, 0, 0.05]) {
    parts.push({ geo: P.box(0.004, 0.028, 0.008, NX - NW / 2 - 0.0004, 0.036, NZ + z), color: win, glow: 1 });
    if (z < 0.04) parts.push({ geo: P.box(0.004, 0.028, 0.008, NX + NW / 2 + 0.0004, 0.036, NZ + z), color: win, glow: 1 });
  }
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- Centro da vila

type V3 = [number, number, number];
const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];
/** Leva a forma para (x, z) com o +z dela virado para o centro. */
const facing = (g: THREE.BufferGeometry, x: number, z: number) => g.rotateY(Math.atan2(-x, -z)).translate(x, 0, z);

export interface AlpeColors {
  /** Cal da parede, madeira do andar de cima, tronco escurecido, tabuinha do telhado, laje de pedra, pedra do chão, janela, porta e gerânio. */
  wall: Col; wood: Col; log: Col; roof: Col; slab: Col; stone: Col; win: Col; door: Col; red: Col;
}

/**
 * As quatro eras do Centro da vila dos Alpes (`center: 'alpe'`): o alpe de verão (cabanas de tronco em volta do bebedouro), a
 * capela de tabuinhas com a fonte, a casa comunal de arcada e faixa de esgrafito, e o grande hotel de mansarda com torreão, da
 * época em que o trem trouxe os viajantes. `flags` = [x, y, z, altura] dos mastros, que levam a cor da casa.
 */
export function alpeCenterParts(P: Prims, era: number, c: AlpeColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const lit = { glow: 1 };
  /** Bebedouro de pedra com a bica de madeira: a fonte de toda aldeia de montanha. */
  const trough = (x: number, z: number, len = 0.09) => {
    add(P.box(len, 0.02, 0.034, x, 0, z), c.stone, { grad: [0.82, 1.05, 0, 0.02] });
    add(P.box(len - 0.012, 0.002, 0.022, x, 0.0195, z), '#6fb6c4');
    add(P.box(0.007, 0.05, 0.007, x - len / 2 - 0.006, 0, z), c.log);
    add(P.box(0.022, 0.004, 0.004, x - len / 2 + 0.006, 0.04, z), c.log);
  };
  /** Telhado de chalé: duas águas baixas com beiral largo e pedras, cumeeira ao longo de z; `w` e `len` já com o beiral. */
  const chaletRoof = (w: number, len: number, y: number, x: number, z: number, color: Col, rise = 0.3) => {
    const h = (w / 2) * rise;
    add(prism(w + 0.008, h, len + 0.008, y - 0.004, x, z), '#4a392d');
    add(prism(w, h, len, y, x, z), color, { grad: [0.9, 1.08, y, y + h] });
    for (const sg of [-1, 1]) for (const kz of [-0.28, 0.24]) add(P.box(0.013, 0.006, 0.011, x + sg * w * 0.24, y + h * 0.52 + 0.001, z + kz * len).rotateZ(0), '#8d8d86');
    return h;
  };
  if (era <= 0) {
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / 3, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16;
      const hut: SPart[] = [];
      const push = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => hut.push({ geo, color, ...extra });
      push(P.box(0.082, 0.012, 0.094), c.stone);
      push(P.box(0.076, 0.04, 0.088, 0, 0.012), c.log, { grad: [0.84, 1.05, 0.012, 0.052] });
      push(prism(0.118, 0.008 + 0.022, 0.126, 0.046), '#4a392d');
      push(prism(0.112, 0.024, 0.12, 0.052), c.slab, { grad: [0.74, 0.92, 0.052, 0.076] });
      for (const sg of [-1, 1]) push(P.box(0.013, 0.006, 0.011, sg * 0.028, 0.064, 0.01 * sg), '#77776f');
      push(P.box(0.02, 0.032, 0.004, 0, 0.012, 0.045), c.door);
      // A janelinha ao lado da porta, acesa à noite (estudo da luz, onda 2).
      if (MARK_LIGHTS) push(P.box(0.011, 0.011, 0.002, 0.024, 0.027, 0.0445), c.win, lit);
      for (const p of hut) add(facing(p.geo, x, z), p.color, p);
    }
    trough(0.01, 0);
    // A cruz do alpe e os latões de leite.
    add(P.box(0.006, 0.09, 0.006, -0.19, 0, 0.02), c.log);
    add(P.box(0.036, 0.006, 0.006, -0.19, 0.062, 0.02), c.log);
    for (const [x, z] of [[0.07, 0.03], [0.085, 0.045]]) add(P.cyl(0.006, 0.008, 0.022, 6, x, 0, z), '#b9c0c4');
    return { parts, flags: [] };
  }
  if (era === 1) {
    // Capela caiada de telhado íngreme de tabuinhas, com o campanário de madeira na cumeeira e o alpendre.
    const W = 0.11, L = 0.16, H = 0.085;
    add(P.box(W + 0.01, 0.01, L + 0.01), c.stone);
    add(P.box(W, H, L, 0, 0.01), c.wall, { grad: [0.86, 1.05, 0.01, H + 0.01] });
    add(prism(W + 0.02, 0.085, L + 0.03, H + 0.008), c.roof, { grad: [0.88, 1.1, H, H + 0.09] });
    add(P.box(0.03, 0.036, 0.03, 0, H + 0.07, L / 2 - 0.03), c.log);
    add(P.cone(0.028, 0.06, 4, 0, H + 0.106, L / 2 - 0.03).rotateY(0), c.roof);
    add(P.oct(0.005).translate(0, H + 0.17, L / 2 - 0.03), GOLD, { glow: 0.4 });
    add(P.box(0.026, 0.046, 0.004, 0, 0.01, L / 2 + 0.001), c.door);
    add(prism(0.056, 0.018, 0.03, 0.062, 0, L / 2 + 0.013), c.roof);
    for (const s of [1, -1]) {
      add(P.box(0.003, 0.054, 0.003, s * 0.024, 0.01, L / 2 + 0.025), c.log);
      for (const z of [-0.04, 0.02]) add(P.box(0.004, 0.036, 0.014, s * (W / 2 + 0.0004), 0.034, z), c.win, lit);
    }
    trough(0.14, 0.05, 0.08);
    return { parts, flags: [[-0.13, 0, 0.09, 0.2]] };
  }
  if (era === 2) {
    // Casa comunal: térreo de arcada, faixa de esgrafito entre os andares, madeira em cima, balcão de gerânios e o telhado largo.
    const W = 0.21, L = 0.15, H1 = 0.07, H2 = 0.062;
    add(P.box(W + 0.014, 0.01, L + 0.014), c.stone);
    add(P.box(W, H1, L, 0, 0.01), c.wall, { grad: [0.88, 1.04, 0.01, H1 + 0.01] });
    add(P.box(W + 0.002, 0.012, L + 0.002, 0, H1 + 0.004), '#b9ad9a');
    for (let i = -4; i <= 4; i++) add(P.box(0.009, 0.009, 0.002, i * 0.022, H1 + 0.0055, L / 2 + 0.0016).rotateZ(0), '#6e665c');
    add(P.box(W, H2, L, 0, H1 + 0.016), c.wood, { grad: [0.9, 1.06, H1 + 0.016, H1 + H2 + 0.016] });
    for (const x of [-0.066, 0, 0.066]) {
      add(P.box(0.04, 0.036, 0.004, x, 0.01, L / 2 + 0.0006), DARK);
      add(new THREE.CircleGeometry(0.02, 10, 0, Math.PI).translate(x, 0.046, L / 2 + 0.0027), DARK);
      add(P.box(0.03, 0.03, 0.004, x, H1 + 0.03, L / 2 + 0.0006), c.win, lit);
    }
    for (const s of [1, -1]) for (const z of [-0.04, 0.04]) for (const y of [0.03, H1 + 0.03]) add(P.box(0.004, 0.03, 0.026, s * (W / 2 + 0.0004), y, z), c.win, lit);
    add(P.box(W + 0.016, 0.004, 0.024, 0, H1 + 0.016, L / 2 + 0.012), '#4a3324');
    add(P.box(W + 0.016, 0.013, 0.003, 0, H1 + 0.02, L / 2 + 0.0225), '#4a3324');
    add(P.box(W * 0.9, 0.006, 0.006, 0, H1 + 0.032, L / 2 + 0.023), c.red);
    const top = H1 + H2 + 0.016, rh = chaletRoof(W + 0.07, L + 0.07, top - 0.012, 0, 0, c.roof, 0.42);
    // Torrezinha do relógio na cumeeira.
    add(P.box(0.03, 0.04, 0.03, 0, top + rh - 0.02, 0.02), c.wall);
    add(P.cone(0.027, 0.05, 4, 0, top + rh + 0.02, 0.02), c.roof);
    add(new THREE.CircleGeometry(0.009, 10).translate(0, top + rh + 0.002, 0.0356), '#f4ecd8', { glow: 0.3 });
    trough(0.19, 0.09, 0.07);
    return { parts, flags: [[-0.15, 0, 0.11, 0.24], [0.15, 0, 0.11, 0.24]] };
  }
  // Grande hotel: três andares de janelas acesas, varanda de toldo no térreo, mansarda de ardósia com águas-furtadas e o torreão.
  const W = 0.27, L = 0.15, FH = 0.052, N = 3, H = N * FH, SLATE = '#59626c';
  add(P.box(W + 0.016, 0.012, L + 0.016), c.stone);
  add(P.box(W, H, L, 0, 0.012), c.wall, { grad: [0.88, 1.05, 0.012, H + 0.012] });
  for (let f = 1; f <= N; f++) add(P.box(W + 0.005, 0.004, L + 0.005, 0, 0.012 + f * FH - 0.004), '#cfc6b4');
  for (let f = 0; f < N; f++) {
    for (let i = -3; i <= 3; i++) {
      if (f === 0 && i === 0) continue;
      add(P.box(0.022, 0.03, 0.004, i * 0.038, 0.012 + f * FH + 0.012, L / 2 + 0.0006), c.win, lit);
      add(P.box(0.022, 0.03, 0.004, i * 0.038, 0.012 + f * FH + 0.012, -L / 2 - 0.0006), c.win, lit);
    }
    for (const s of [1, -1]) for (const z of [-0.04, 0.04]) add(P.box(0.004, 0.03, 0.022, s * (W / 2 + 0.0004), 0.012 + f * FH + 0.012, z), c.win, lit);
  }
  add(P.box(0.03, 0.044, 0.004, 0, 0.012, L / 2 + 0.0008), c.door);
  // Varanda: toldo listrado sobre esteios, e os balcões de ferro com gerânios no primeiro andar.
  for (let i = -5; i <= 5; i++) add(P.box(0.0245, 0.003, 0.034, i * 0.0245, 0.058, L / 2 + 0.017).rotateX(0), i % 2 ? '#f1ece0' : c.red);
  for (const x of [-0.13, -0.045, 0.045, 0.13]) add(P.box(0.003, 0.046, 0.003, x, 0.012, L / 2 + 0.032), '#2a2622');
  add(P.box(W * 0.92, 0.005, 0.005, 0, 0.012 + FH + 0.006, L / 2 + 0.006), c.red);
  // Mansarda: água íngreme, cimalha e o terraço de cima; águas-furtadas na frente.
  const my = 0.012 + H;
  add(P.box(W + 0.012, 0.006, L + 0.012, 0, my), '#cfc6b4');
  add(loft([rect(my + 0.006, W / 2 + 0.002, L / 2 + 0.002), rect(my + 0.046, W / 2 - 0.02, L / 2 - 0.022)], [false, true]), SLATE, { grad: [0.88, 1.1, my, my + 0.046] });
  for (const x of [-0.095, -0.045, 0.045, 0.095]) {
    add(P.box(0.022, 0.024, 0.02, x, my + 0.008, L / 2 - 0.006), c.wall);
    add(P.box(0.014, 0.016, 0.003, x, my + 0.012, L / 2 + 0.0045), c.win, lit);
    add(prism(0.028, 0.01, 0.024, my + 0.032, x, L / 2 - 0.006), SLATE);
  }
  // Torreão central, um andar acima da cimalha, com a agulha de ardósia e o mastro.
  add(block(0.064, H + 0.05, 0.05, 0.003, 0, 0.012, L / 2 + 0.006), c.wall, { grad: [0.9, 1.05, 0.012, H + 0.062] });
  add(P.box(0.07, 0.005, 0.056, 0, my + 0.05, L / 2 + 0.006), '#cfc6b4');
  add(loft([rect(my + 0.055, 0.034, 0.027, 0, L / 2 + 0.006), rect(my + 0.12, 0.006, 0.005, 0, L / 2 + 0.006)], [false, true]), SLATE, { grad: [0.88, 1.12, my + 0.055, my + 0.12] });
  add(P.box(0.022, 0.028, 0.003, 0, my + 0.014, L / 2 + 0.0315), c.win, lit);
  add(P.box(0.03, 0.044, 0.004, 0, 0.012, L / 2 + 0.0315), c.door);
  for (const s of [1, -1]) add(P.box(0.014, 0.05, 0.014, s * 0.09, my + 0.04, -0.02), '#8a7a70');
  trough(0.21, 0.1, 0.07);
  return { parts, flags: [[0, my + 0.115, L / 2 + 0.006, 0.07], [-0.18, 0, 0.1, 0.26], [0.18, 0, 0.12, 0.26]] };
}

/**
 * Viaduto de Landwasser (maravilha `landwasser`): a ponte da Ferrovia Rética perto de Filisur, de 1901 a 1902. Seis arcos de
 * calcário escuro sobre pilares que afinam para cima, 65 m de altura, em curva de 100 m de raio, e a boca do túnel aberta
 * direto no paredão de rocha. Aqui a curva tem quase a abertura da real (73° contra uns 78°), numa planta de 0,7. O trem a vapor segue
 * para o túnel. Cores: [pedra, lastro e parapeito, vagões].
 */
export function landwasserParts(P: Prims, [stone, bed, red]: C3, win: Col, rock: Col): SPart[] {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const R = 0.42, A = Math.asin(0.25 / 0.42), N = 6, H = 0.3, WD = 0.05, DK = 0.012;
  const XM = (R * (1 + Math.cos(A))) / 2;
  /** Ponto da curva no ângulo `t`, a `r` do centro dela (R = eixo da via). */
  const at = (t: number, r = R): [number, number] => [r * Math.cos(t) - XM, r * Math.sin(t)];
  /** Barra de seção retangular ao longo da curva, de `t0` a `t1`. */
  const bar = (t0: number, t1: number, r0: number, r1: number, y0: number, y1: number, n = 14) => {
    const rings: V3[][] = [];
    for (let i = 0; i <= n; i++) {
      const t = t0 + ((t1 - t0) * i) / n, [xi, zi] = at(t, r0), [xo, zo] = at(t, r1);
      rings.push([[xo, y0, zo], [xo, y1, zo], [xi, y1, zi], [xi, y0, zi]]);
    }
    return loft(rings);
  };
  /** Retângulo deitado, girado para a tangente da curva no ângulo `t`. */
  const quad = (t: number, y: number, along: number, across: number): V3[] => {
    const [x, z] = at(t), c = Math.cos(t), s = Math.sin(t);
    return ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([u, v]) => [x + c * v * across - s * u * along, y, z + s * v * across + c * u * along]);
  };
  const step = (2 * A) / N, chord = 2 * R * Math.sin(step / 2), PW = 0.02;
  const ar = (chord - PW) / 2, yT = H - DK, ys = yT - 0.012 - ar;
  // Tímpanos: a parede entre dois pilares, com o arco de volta inteira recortado.
  for (let i = 0; i < N; i++) {
    const t = -A + step * (i + 0.5), [mx, mz] = at(t, R * Math.cos(step / 2));
    const sh = new THREE.Shape();
    sh.moveTo(-chord / 2 - 0.002, ys);
    sh.lineTo(-chord / 2 - 0.002, yT);
    sh.lineTo(chord / 2 + 0.002, yT);
    sh.lineTo(chord / 2 + 0.002, ys);
    sh.lineTo(ar, ys);
    sh.absarc(0, ys, ar, 0, Math.PI, false);
    sh.lineTo(-chord / 2 - 0.002, ys);
    // O r186 já entrega o ExtrudeGeometry sem índice: `toNonIndexed` só avisava no console.
    const ex = new THREE.ExtrudeGeometry(sh, { depth: WD, bevelEnabled: false, curveSegments: 7 });
    const g = ex.index ? ex.toNonIndexed() : ex;
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    // O x da forma vai para a tangente (-sen t, cos t).
    add(g.translate(0, 0, -WD / 2).rotateY(t - Math.PI / 2).translate(mx, 0, mz), stone, { grad: [0.86, 1.04, ys, yT] });
  }
  // Pilares: afinam para cima, como os de verdade; os das pontas nascem da encosta.
  for (let i = 0; i <= N; i++) {
    const t = -A + step * i, end = i === 0 || i === N;
    add(loft([quad(t, 0, 0.017, WD / 2 + 0.009), quad(t, ys + 0.004, PW / 2, WD / 2)]), stone, { grad: [0.74, 1.02, 0, ys] });
    if (!end) add(loft([quad(t, 0, 0.022, WD / 2 + 0.014), quad(t, 0.014, 0.02, WD / 2 + 0.012)]), stone, { grad: [0.7, 0.8, 0, 0.014] });
  }
  // Tabuleiro, cornija, parapeitos, lastro e trilhos, tudo na curva.
  const t0 = -A - 0.12, t1 = A + 0.07;
  add(bar(t0, t1, R - WD / 2 - 0.004, R + WD / 2 + 0.004, yT, H), stone, { grad: [1.0, 1.1, yT, H] });
  for (const s of [-1, 1]) add(bar(t0, t1, R + s * (WD / 2 + 0.004) - 0.003, R + s * (WD / 2 + 0.004) + 0.003, H, H + 0.009), bed);
  add(bar(t0, t1, R - 0.017, R + 0.017, H, H + 0.003), bed, { grad: [0.8, 0.9, H, H + 0.003] });
  for (const s of [-1, 1]) add(bar(t0, t1, R + s * 0.009 - 0.0016, R + s * 0.009 + 0.0016, H + 0.003, H + 0.0055, 10), '#2a2622');
  // O paredão do túnel (lado +z) e a encosta do outro lado: rocha facetada de anéis irregulares, como as serras do jogo.
  const crag = (t: number, r: number, hs: [number, number, number][], seed: number) => {
    const [cx, cz] = at(t, r);
    let k = seed;
    const rnd = () => ((k = (k * 16807) % 2147483647) / 2147483647);
    const top = hs[hs.length - 1][0];
    const rings: V3[][] = hs.map(([y, ra, rb], n) => Array.from({ length: 7 }, (_, j): V3 => {
      const a = ((j + (n % 2) * 0.5) / 7) * Math.PI * 2, w = 0.74 + rnd() * 0.5;
      // `ra` ao longo da via, `rb` de través.
      const u = Math.cos(a) * ra * w, v = Math.sin(a) * rb * w;
      return [cx - Math.sin(t) * u + Math.cos(t) * v, n === 0 ? 0 : y + (rnd() - 0.5) * 0.03, cz + Math.cos(t) * u + Math.sin(t) * v];
    }));
    add(loft(rings), rock, { grad: [0.66, 1.1, 0, top] });
    // Relva no topo.
    const [ty, ta, tb] = hs[hs.length - 1];
    add(P.jitter(P.ico(1, 1), 0.12, seed).scale(tb * 0.9, 0.012, ta * 0.9).rotateY(-t).translate(cx, ty + 0.004, cz), '#7f9a52');
    return [cx, ty + 0.012, cz] as const;
  };
  const cliff = crag(A + 0.12, R - 0.004, [[0, 0.058, 0.098], [0.11, 0.055, 0.094], [0.24, 0.05, 0.088], [0.35, 0.046, 0.08], [H + 0.105, 0.036, 0.062]], 71);
  const bank = crag(-A - 0.12, R + 0.004, [[0, 0.06, 0.098], [0.1, 0.054, 0.09], [0.2, 0.048, 0.08], [H + 0.012, 0.04, 0.066]], 23);
  // Boca do túnel: moldura de cantaria e o vão escuro.
  {
    const t = A + 0.035, [x, z] = at(t);
    const frame = (g: THREE.BufferGeometry) => g.rotateY(-t).translate(x, 0, z);
    add(frame(block(0.058, 0.056, 0.03, 0.003, 0, H - 0.004, 0)), stone, { grad: [0.96, 1.1, H, H + 0.056] });
    add(frame(P.box(0.036, 0.04, 0.004, 0, H + 0.003, -0.0145)), DARK);
    add(frame(P.cyl(0.018, 0.018, 0.004, 10).rotateX(Math.PI / 2).translate(0, H + 0.043, -0.0145)), DARK);
  }
  // O trem a vapor, a caminho do túnel: locomotiva e dois vagões na tangente da curva.
  const car = (t: number, build: (push: (g: THREE.BufferGeometry, c: Col, e?: Partial<SPart>) => void) => void) => {
    const [x, z] = at(t);
    build((g, c, e = {}) => add(g.rotateY(-t).translate(x, H + 0.0055, z), c, e));
  };
  car(A - 0.2, (push) => {
    push(P.box(0.022, 0.006, 0.062), '#2a2622');
    push(P.cyl(0.0095, 0.0095, 0.036, 8).rotateX(Math.PI / 2).translate(0, 0.0155, 0.01), '#30343a');
    push(P.box(0.022, 0.024, 0.02, 0, 0.006, -0.02), '#30343a');
    push(P.box(0.025, 0.003, 0.023, 0, 0.03, -0.02), '#1f2226');
    push(P.cyl(0.0045, 0.0035, 0.012, 6, 0, 0.024, 0.022), '#1f2226');
    push(P.cyl(0.004, 0.004, 0.005, 6, 0, 0.024, 0.006), GOLD);
    push(P.box(0.0225, 0.007, 0.006, 0, 0.018, -0.02), win, { glow: 1 });
  });
  for (const t of [A - 0.36, A - 0.51]) car(t, (push) => {
    push(P.box(0.02, 0.004, 0.064), '#2a2622');
    push(P.box(0.022, 0.018, 0.066, 0, 0.004), red, { grad: [0.86, 1.06, 0.004, 0.022] });
    push(P.box(0.0225, 0.006, 0.056, 0, 0.012), win, { glow: 1 });
    push(P.box(0.023, 0.003, 0.068, 0, 0.022), '#e6dfcf');
  });
  // Abetos no alto do paredão, na encosta e ao pé dos pilares, para dar a medida da altura.
  const fir = (x: number, y: number, z: number, h: number) => {
    add(P.cyl(0.004, 0.005, 0.016, 5, x, y, z), '#4a3324');
    add(P.cone(0.024, h * 0.62, 6, x, y + 0.012, z), '#2f4a38', { grad: [0.78, 1.1, y, y + h] });
    add(P.cone(0.017, h * 0.55, 6, x, y + 0.012 + h * 0.4, z), '#35523d', { grad: [0.85, 1.15, y, y + h] });
  };
  for (const [dx, dz, h] of [[0.03, 0.012, 0.085], [-0.035, -0.004, 0.07], [0.0, 0.03, 0.06]] as const) fir(cliff[0] + dx, cliff[1], cliff[2] + dz, h);
  for (const [dx, dz, h] of [[0.045, -0.01, 0.075], [-0.04, -0.016, 0.065]] as const) fir(bank[0] + dx, bank[1], bank[2] + dz, h);
  for (const [t, r, h] of [[-A * 0.55, R + 0.1, 0.085], [-A * 0.2, R + 0.14, 0.07], [A * 0.5, R + 0.12, 0.08], [A * 0.1, R - 0.1, 0.075], [-A * 0.5, R - 0.09, 0.065]] as const) {
    const [x, z] = at(t, r);
    fir(x, 0, z, h);
  }
  return parts;
}

// ---------------------------------------------------------------- lavoura: raccard e granja de feno

/**
 * Raccard (ou *mazot*, *Stadel*; a *torba* do Ticino é a mesma ideia): o celeiro de centeio do Valais, caixa de troncos de
 * lariço escurecido pousada em pilares curtos com um disco largo de pedra em cima, que os ratos não passam, tudo sobre um
 * embasamento de alvenaria. Telhado baixo de lajes com pedras. Cores: madeira, lajes, pedra. A frente é o +z.
 */
export function raccardGeometry(P: Prims, wood: Col, slab: Col, stone: Col): THREE.BufferGeometry {
  const W = 0.092, D = 0.08, B = 0.03, PH = 0.022, Y = B + PH + 0.005, BH = 0.062;
  const dark = new THREE.Color(wood).multiplyScalar(0.7);
  const parts: SPart[] = [
    // Embasamento caiado, com a porta da cave.
    { geo: P.box(W + 0.004, B, D + 0.004), color: stone, grad: [0.86, 1.12, 0, B] },
    { geo: P.box(0.018, 0.02, 0.003, -0.014, 0, D / 2 + 0.003), color: dark },
    // A caixa de troncos, com as cabeças das toras saindo nos cantos.
    { geo: P.box(W, BH, D, 0, Y), color: wood, grad: [0.82, 1.06, Y, Y + BH] },
    { geo: P.box(0.02, 0.03, 0.003, 0.012, Y + 0.008, D / 2 + 0.001), color: dark },
    { geo: P.box(W * 0.56, 0.004, 0.018, 0.006, Y, D / 2 + 0.009), color: dark },
    { geo: P.strut([-0.026, 0, D / 2 + 0.03], [-0.006, Y, D / 2 + 0.014], 0.012), color: dark },
  ];
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const px = x * (W / 2 - 0.007), pz = z * (D / 2 - 0.007);
    parts.push({ geo: P.cyl(0.005, 0.006, PH, 5, px, B, pz), color: dark });
    parts.push({ geo: P.cyl(0.019, 0.017, 0.005, 8, px, B + PH, pz), color: '#b9b5a9' });
    for (const y of [0.012, 0.03, 0.048]) parts.push({ geo: P.box(0.006, 0.006, 0.006, x * (W / 2 + 0.002), Y + y, z * (D / 2 + 0.002)), color: dark });
  }
  for (const y of [0.02, 0.041]) parts.push({ geo: P.box(W + 0.002, 0.002, D + 0.002, 0, Y + y), color: dark });
  // Telhado baixo de lajes, cumeeira de frente a fundo, beiral largo e três pedras.
  const yE = Y + BH, RW = W + 0.04, RH = 0.03;
  parts.push({ geo: prism(RW, RH, D + 0.036, yE - 0.004), color: slab, grad: [0.78, 1.0, yE, yE + RH] });
  parts.push({ geo: prism(W, RH * 0.72, D + 0.002, yE - 0.002), color: wood });
  for (const [x, z] of [[-0.03, 0.02], [0.028, -0.024], [0.034, 0.03]]) parts.push({ geo: P.box(0.012, 0.005, 0.01, x, yE + RH * (1 - Math.abs(x) / (RW / 2)) - 0.003, z), color: '#8d8d86' });
  return P.kit(parts);
}

/**
 * Granja de feno dos Alpes (`fenil`, o *fenil* ou *Heustadel*): caixa de troncos sobre um soco de pedra, portão largo, o feno
 * à vista na empena aberta e o telhado baixo de lajes. Cabe na clareira do celeiro do cultivo, com a frente no +z.
 */
export function fenilGeometry(P: Prims, [wall, roof, detail]: C3): THREE.BufferGeometry {
  const W = 0.098, D = 0.066, S = 0.008, H = 0.04, yE = S + H, RH = 0.03;
  const dark = new THREE.Color(wall).multiplyScalar(0.68);
  return P.kit([
    { geo: P.box(W + 0.004, S, D + 0.004), color: detail },
    { geo: P.box(W, H, D, 0, S), color: wall, grad: [0.82, 1.05, S, yE] },
    { geo: P.box(W + 0.003, 0.002, D + 0.003, 0, S + 0.014), color: dark },
    { geo: P.box(W + 0.003, 0.002, D + 0.003, 0, S + 0.028), color: dark },
    { geo: P.box(0.036, 0.03, 0.003, 0, S, D / 2 + 0.001), color: dark },
    { geo: prism(W + 0.036, RH, D + 0.03, yE - 0.004), color: roof, grad: [0.8, 1.02, yE, yE + RH] },
    { geo: prism(W, RH * 0.74, D + 0.002, yE - 0.002), color: wall },
    // O feno na empena aberta e um monte ao lado da porta.
    { geo: prism(W * 0.8, RH * 0.6, 0.006, yE, 0, D / 2 + 0.003), color: '#d8c25a' },
    { geo: P.jitter(P.ico(0.014, 1), 0.003, 9).scale(1.2, 0.8, 1).translate(0.04, 0.008, D / 2 + 0.016), color: '#d8c25a' },
    { geo: P.box(0.014, 0.005, 0.01, -0.024, yE + RH * 0.5, 0.012), color: '#8d8d86' },
    { geo: P.box(0.012, 0.005, 0.01, 0.03, yE + RH * 0.42, -0.014), color: '#8d8d86' },
  ]);
}

// ---------------------------------------------------------------- bichos

const legs4 = (P: Prims, lx: number, lz: number, h: number, c: Col, w: number): SPart[] =>
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ geo: P.box(w, h, w, a * lx, 0, b * lz), color: c }));

/** Cabra-montês (íbex): corpo atarracado, barbicha e os dois chifres compridos e nodosos, recurvados para trás. Olha para o +x. */
export function ibexGeometry(P: Prims): THREE.BufferGeometry {
  const horn = (z: number): SPart => ({
    geo: tube(curve([[0.03, 0.058, z * 0.6], [0.022, 0.082, z], [0.004, 0.094, z * 1.5], [-0.014, 0.084, z * 1.9]], 6), 0.0036, 0.0012, 5),
    color: '#5a4a3c',
  });
  return P.kit([
    { geo: P.box(0.044, 0.022, 0.017, 0, 0.026), color: '#fff', tint: 1 },
    { geo: P.box(0.034, 0.005, 0.014, -0.002, 0.023), color: '#e9dfcb' },
    { geo: P.box(0.012, 0.022, 0.012, 0.021, 0.04).rotateZ(-0.12), color: '#fff', tint: 1 },
    { geo: P.box(0.018, 0.011, 0.01, 0.034, 0.052), color: '#fff', tint: 1 },
    { geo: P.box(0.004, 0.004, 0.006, 0.044, 0.053), color: DARK },
    { geo: P.cone(0.003, 0.01, 4, 0.036, 0.042).rotateZ(Math.PI), color: '#3a2e26' },
    { geo: P.box(0.005, 0.007, 0.005, -0.024, 0.042), color: '#3a2e26' },
    horn(0.004), horn(-0.004),
    ...legs4(P, 0.015, 0.0055, 0.027, '#3a2e26', 0.005),
  ]);
}

/** Marmota de sentinela: em pé nas patas de trás, gorducha, de focinho claro, vigiando o prado. Olha para o +x. */
export function marmotGeometry(P: Prims): THREE.BufferGeometry {
  return P.kit([
    { geo: P.ico(0.011, 1).scale(1, 1.55, 1.05).translate(0, 0.017, 0), color: '#fff', tint: 1 },
    { geo: P.ico(0.0075, 1).scale(1.1, 0.95, 1).translate(0.003, 0.038, 0), color: '#fff', tint: 1 },
    { geo: P.box(0.005, 0.004, 0.006, 0.01, 0.036), color: '#e9dcc4' },
    { geo: P.box(0.002, 0.002, 0.003, 0.0125, 0.0375), color: DARK },
    { geo: P.box(0.002, 0.003, 0.003, 0.001, 0.045, 0.006), color: '#3a2e26' },
    { geo: P.box(0.002, 0.003, 0.003, 0.001, 0.045, -0.006), color: '#3a2e26' },
    { geo: P.box(0.008, 0.003, 0.003, 0.008, 0.024, 0.006), color: '#3a2e26' },
    { geo: P.box(0.008, 0.003, 0.003, 0.008, 0.024, -0.006), color: '#3a2e26' },
    { geo: P.box(0.007, 0.012, 0.009, 0.006, 0.014), color: '#e9dcc4' },
    { geo: P.ico(0.005, 0).scale(2.2, 0.8, 1).translate(-0.016, 0.005, 0), color: '#3a2e26' },
  ]);
}
