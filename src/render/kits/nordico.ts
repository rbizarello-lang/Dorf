import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import type { SPart, V3 } from './escultura';
import { curve, loft, tube } from './escultura';
import { prism } from './cidade';

// O Norte (Inverno Nórdico, docs/propostas/arquitetura/): o Centro da vila em quatro eras. Kits esculpidos: as casas longas e o
// salão têm parede e telhado de seção que muda ao longo do comprimento (loft), em forma de barco, e as cabeças de dragão são tubos
// em curva. O resto (armazéns, galerias, igreja) é de tábua e empena, como era.

type Col = THREE.ColorRepresentation;

export interface TunColors {
  /** Vermelho de Falun, ocre e branco das tábuas pintadas, moldura branca, telhado alcatroado, tronco, turfa, pedra, janela, porta. */
  red: Col; ochre: Col; white: Col; trim: Col; tar: Col; log: Col; turf: Col; stone: Col; win: Col; door: Col;
}

const FIRE = '#ff9a3c';
const EMBER = '#ffd36a';
const BIRCH = '#d9ceb2';
const GOLD = '#d9b44a';
const DARK = '#1c1713';
const RUNE = '#a8372a';
const YELLOW = '#e4d38c';
const OXBLOOD = '#7a2e24';

const rect = (y: number, hw: number, hd: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd], [x - hw, y, z - hd]];
/** Leva a forma para (x, z) com o +z dela virado para o centro. */
const facing = (g: THREE.BufferGeometry, x: number, z: number) => g.rotateY(Math.atan2(-x, -z)).translate(x, 0, z);

type Put = (geo: THREE.BufferGeometry, color: Col, extra?: Partial<SPart>) => void;

/**
 * As quatro eras do Centro da vila do Norte (`center: 'tun'`): o sítio de casas longas de turfa em volta do fogo (era viking), o
 * salão do chefe de cumeeira arqueada e cabeças de dragão, o entreposto de cais, armazéns e guindaste, e o burgo de Bryggen com a
 * igreja de madeira em cruz. `flags` = [x, y, z, altura] dos mastros, que levam a cor da casa.
 */
/** Raio da praça que a peça inicial reserva ao Centro, em unidades do kit (0,3 × `centerScale` no mundo), com folga para a borda. */
const PLAZA_R = 0.29;

/** Encolhe por igual a era cujo desenho passa da praça reservada (o cais e a fileira de Bryggen chegavam a 0,34 e encostavam na mata). */
function fitPlaza(parts: SPart[], flags: [number, number, number, number][]): { parts: SPart[]; flags: [number, number, number, number][] } {
  // Uma geometria pode servir a mais de uma parte: mede e encolhe cada uma uma vez só.
  const geos = new Set(parts.map((p) => p.geo));
  let r = 0;
  for (const g of geos) {
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i++) r = Math.max(r, Math.hypot(pos.getX(i), pos.getZ(i)));
  }
  for (const [x, , z] of flags) r = Math.max(r, Math.hypot(x, z) + 0.01);
  if (r <= PLAZA_R) return { parts, flags };
  const k = PLAZA_R / r;
  for (const g of geos) g.scale(k, k, k);
  return { parts, flags: flags.map(([x, y, z, h]) => [x * k, y * k, z * k, h * k]) };
}

export function tunCenterParts(P: Prims, era: number, c: TunColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const add: Put = (geo, color, extra = {}) => { parts.push({ geo, color, ...extra }); };
  /** Turfa: o verde-oliva do tema puxado de leve para o musgo, no mesmo tom das casas de turfa da vila (relva de inverno, não gramado). */
  const turf = new THREE.Color(c.turf).lerp(new THREE.Color('#7f8f4a'), 0.35);
  const lit = { glow: 1 };

  /**
   * Casa longa de planta em barco, ao longo de x, com o lado da porta em +z: parede de seção retangular (quase vertical) que
   * se estreita nas pontas, telhado de duas águas de CUMEEIRA viva (seção de pentágono, nunca elipse) arqueada e mais baixa
   * nas pontas, beiral que passa da parede, empenas de tábua nas duas pontas, borda de casca de bétula e um tronco no beiral.
   * Devolve a meia largura da parede e a altura da cumeeira em cada x, para pendurar escudos, escoras e dragões.
   */
  const boatHall = (put: Put, L: number, W: number, H: number, R: number, wall: Col, roof: Col, doorX: number, doorH: number, ov = 1.1, taper = 0.3, archK = 0.18) => {
    const hwAt = (x: number) => W * (1 - taper * Math.abs((2 * x) / L) ** 2.4);
    const arch = (x: number) => 1 - archK * Math.min(1.2, (2 * x) / L) ** 2;
    const ridgeAt = (x: number) => H + R * arch(x);
    const n = 11;
    const xs = Array.from({ length: n }, (_, i) => -L / 2 + (L * i) / (n - 1));
    // Parede: retângulo levemente mais estreito embaixo; as quinas ficam vivas.
    const wring = (x: number): V3[] => { const h = hwAt(x); return [[x, 0, h * 0.96], [x, H, h], [x, H, -h], [x, 0, -h * 0.96]]; };
    put(loft(xs.map(wring)), wall, { grad: [0.84, 1.06, 0, H] });
    // Telhado: o beiral passa um pouco da parede e das pontas.
    const yE = H - 0.006, th = 0.008, EX = 1.07;
    const rw = (x: number) => hwAt(x) * ov + 0.008;
    const rring = (x: number): V3[] => { const w = rw(x); return [[x, ridgeAt(x), 0], [x, yE, w], [x, yE - th, w * 0.97], [x, yE - th, -w * 0.97], [x, yE, -w]]; };
    const rx = xs.map((x) => x * EX);
    const eg = 0.009;
    put(loft([...rx.slice(0, -1).map((x, i) => (i === 0 ? x + eg : x)), rx[n - 1] - eg].map(rring)), roof, { grad: [0.95, 1.3, yE - th, H + R] });
    // Empenas de tábua: a ponta do telhado, em cor de parede, com a cumeeira viva.
    for (const e of [-1, 1]) put(loft([e * (rx[n - 1] - eg), e * rx[n - 1]].map(rring)), wall);
    // Borda de casca de bétula no beiral e o tronco que a segura.
    for (const s of [-1, 1]) {
      const strip = (x: number): V3[] => [[x, yE + 0.0015, s * (rw(x) - 0.004)], [x, yE + 0.0015, s * (rw(x) + 0.0025)], [x, yE - 0.009, s * (rw(x) + 0.0025)], [x, yE - 0.009, s * (rw(x) - 0.004)]];
      put(loft(rx.slice(1, -1).map(strip)), BIRCH);
      put(tube([-0.45, -0.15, 0.15, 0.45].map((f) => [f * L, yE + 0.004, s * (rw(f * L) + 0.004)] as V3), 0.0048, 0.0048, 4), c.log);
    }
    // Abertura de fumaça na cumeeira: um capuz baixo com o buraco escuro.
    put(P.box(0.036, 0.008, 0.02, 0, ridgeAt(0) - 0.004, 0), c.tar);
    put(P.box(0.026, 0.002, 0.012, 0, ridgeAt(0) + 0.0042, 0), DARK);
    put(P.box(0.02, doorH, 0.004, doorX, 0, hwAt(doorX) + 0.0005), c.door);
    return { hwAt, ridgeAt };
  };

  /** Cabeça de dragão esculpida: o pescoço sobe em curva da cumeeira, a cabeça vira para fora e a mandíbula fica um pouco aberta. */
  const dragon = (x: number, y: number, z: number, dir: number, k = 1) => {
    const wood = new THREE.Color(c.log).lerp(new THREE.Color('#b8884e'), 0.55);
    const p = (a: number, b: number): V3 => [x + a * dir * k, y + b * k, z];
    add(tube(curve([p(0, -0.004), p(0.007, 0.016), p(0.016, 0.036), p(0.017, 0.054), p(0.026, 0.066), p(0.04, 0.066)], 9), 0.0062 * k, 0.0028 * k, 5), wood);
    add(tube(curve([p(0.025, 0.063), p(0.037, 0.057), p(0.046, 0.0545)], 4), 0.0032 * k, 0.0016 * k, 5), wood);
    add(tube([p(0.023, 0.069), p(0.02, 0.079)], 0.0022 * k, 0.0008 * k, 4), GOLD);
    add(P.oct(0.0028 * k).translate(x + 0.033 * dir * k, y + 0.0715 * k, z + 0.0045 * k), DARK);
    add(P.oct(0.0028 * k).translate(x + 0.033 * dir * k, y + 0.0715 * k, z - 0.0045 * k), DARK);
  };

  /** Escudo redondo pendurado na parede, voltado para +z. */
  const shield = (x: number, y: number, z: number, col: Col) => {
    add(P.cyl(0.0095, 0.0095, 0.003, 9).rotateX(Math.PI / 2).translate(x, y, z), col);
    add(P.cyl(0.0028, 0.0028, 0.0045, 6).rotateX(Math.PI / 2).translate(x, y, z + 0.0006), GOLD);
  };

  /** Barril e fardo do cais. */
  const barrel = (x: number, y: number, z: number) => {
    add(P.cyl(0.0078, 0.0078, 0.017, 8, x, y, z), c.log);
    for (const dy of [0.004, 0.012]) add(P.cyl(0.0082, 0.0082, 0.0015, 8, x, y + dy, z), DARK);
  };
  const bale = (x: number, y: number, z: number, col: Col, rot = 0) => add(P.box(0.02, 0.012, 0.013, x, y, z).rotateY(rot), col);

  /** Armazém de tábua de empena para a frente (+z): moldura branca, janelas acesas, portão de carga e a viga do guincho com polia. */
  const store = (x: number, z: number, w: number, d: number, h: number, rise: number, wall: Col, o: { floors: number; door?: boolean; hatch?: boolean; balcony?: boolean }) => {
    const zf = z + d / 2;
    add(P.box(w, h, d, x, 0, z), wall, { grad: [0.88, 1.04, 0, h] });
    add(prism(w + 0.008, rise, d + 0.01, h - 0.004, x, z), c.tar, { grad: [0.9, 1.1, h, h + rise] });
    for (const s of [-1, 1]) {
      add(P.strut([x + s * (w / 2 + 0.004), h - 0.004, zf + 0.006], [x, h - 0.004 + rise, zf + 0.006], 0.0042), c.trim);
      add(P.box(0.0045, h, 0.0045, x + s * (w / 2), 0, zf), c.trim);
    }
    const cols = w > 0.075 ? [-0.026, 0.026] : [-0.017, 0.017];
    for (let f = 0; f < o.floors; f++) {
      const y = 0.012 + f * ((h - 0.012) / o.floors) + (f === 0 && o.door ? 0.016 : 0.004);
      for (const wx of cols) {
        if (f === 0 && o.door) continue;
        add(P.box(0.014, 0.021, 0.002, x + wx, y, zf + 0.0005), c.trim);
        add(P.box(0.0095, 0.0165, 0.002, x + wx, y + 0.0022, zf + 0.0014), c.win, lit);
      }
    }
    if (o.door) {
      add(P.box(0.024, 0.036, 0.002, x, 0, zf + 0.0005), c.trim);
      add(P.box(0.018, 0.031, 0.002, x, 0, zf + 0.0014), c.door);
    }
    if (o.hatch) {
      // Portão de içar no frontão, a viga que avança da cumeeira e a polia com a corda.
      const top = h + rise;
      add(P.box(0.014, 0.02, 0.002, x, h + 0.004, zf + 0.0005), c.trim);
      add(P.box(0.01, 0.0155, 0.002, x, h + 0.0065, zf + 0.0014), c.door);
      add(P.strut([x, top - 0.004, zf], [x, top - 0.004, zf + 0.036], 0.0038), c.log);
      add(P.cyl(0.0032, 0.0032, 0.0022, 8).rotateZ(Math.PI / 2).translate(x, top - 0.01, zf + 0.032), DARK);
      add(P.box(0.0012, 0.026, 0.0012, x, top - 0.037, zf + 0.0345), c.log);
    }
    if (o.balcony) {
      const yg = h * 0.52;
      add(P.box(w - 0.002, 0.003, 0.015, x, yg, zf + 0.0075), c.log);
      add(P.box(w - 0.002, 0.0025, 0.0025, x, yg + 0.014, zf + 0.0145), c.trim);
      for (let k = -1; k <= 1; k++) add(P.box(0.0025, 0.014, 0.0025, x + k * (w / 2 - 0.004), yg, zf + 0.0145), c.trim);
    }
  };

  // ------------------------------------------------------------------------------------------ Era 0: o sítio
  if (era <= 0) {
    const wall0 = new THREE.Color(c.log).lerp(new THREE.Color('#a8845a'), 0.55);
    for (let k = 0; k < 3; k++) {
      const a = Math.PI / 2 + (k * Math.PI * 2) / 3;
      const x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.17;
      boatHall((g, col, extra) => add(facing(g, x, z), col, extra), 0.24, 0.054, 0.036, 0.042, wall0, turf, 0.035, 0.03, 1.14, 0.22, 0.1);
    }
    // O fogo de pedras no meio, sobre um leito de brasa.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      add(P.box(0.013, 0.009, 0.011, Math.cos(a) * 0.034, 0, Math.sin(a) * 0.034).rotateY(-a), c.stone);
    }
    add(P.cyl(0.026, 0.028, 0.003, 8), '#3a2a22');
    add(P.cone(0.02, 0.05, 6, 0, 0.003), FIRE, { glow: 1 });
    add(P.cone(0.011, 0.07, 5, 0.003, 0.003, -0.002), EMBER, { glow: 1 });
    add(P.cyl(0.0042, 0.0042, 0.05, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(0, 0.006, 0), c.log);
    add(P.cyl(0.0042, 0.0042, 0.05, 5).rotateZ(Math.PI / 2).rotateY(-0.6).translate(0, 0.006, 0), c.log);
    // Varal de peixe seco (bacalhau pendurado numa trave entre dois esteios).
    for (const dz of [-0.04, 0.04]) add(P.box(0.005, 0.07, 0.005, -0.205, 0, 0.115 + dz), c.log);
    add(P.box(0.004, 0.004, 0.092, -0.205, 0.066, 0.115), c.log);
    for (let i = 0; i < 6; i++) {
      const f = (i - 2.5) * 0.014;
      add(P.cone(0.005, 0.028, 4, -0.205, 0.036, 0.115 + f), '#d6cdb6');
    }
    // Pilha de lenha, de toras empilhadas, atrás.
    for (const [dy, n] of [[0, 4], [0.0085, 3], [0.017, 2]] as const) for (let i = 0; i < n; i++) add(P.cyl(0.0045, 0.0045, 0.05, 6).rotateZ(Math.PI / 2).translate(0.01, dy + 0.0045, -0.145 + (i - (n - 1) / 2) * 0.0095), c.log);
    return fitPlaza(parts, []);
  }

  // ------------------------------------------------------------------------------------------ Era 1: o salão do chefe
  if (era === 1) {
    const L = 0.4, W = 0.088, H = 0.082, R = 0.088, Z = -0.03;
    // Parede de prancha em tom médio e telhado de ripa alcatroada mais escuro que ela.
    const planks = new THREE.Color(c.log).lerp(new THREE.Color('#a07a4c'), 0.6);
    const shingle = new THREE.Color(c.tar).lerp(new THREE.Color('#65503b'), 0.6);
    const { hwAt, ridgeAt } = boatHall((g, col, extra) => add(g.translate(0, 0, Z), col, extra), L, W, H, R, planks, shingle, 0.08, 0.055, 1.1);
    // Tábuas verticais: ripas escuras de junta nas duas paredes.
    for (let x = -0.17; x < 0.18; x += 0.034) for (const sg of [-1, 1]) add(P.box(0.0028, H - 0.012, 0.002, x, 0.004, Z + sg * (hwAt(x) + 0.0009)), c.log);
    // Soco de pedra sob a parede, a viga de cumeeira e as cabeças de dragão nas duas pontas.
    add(P.box(L * 0.8, 0.008, 2 * W * 0.9, 0, 0, Z), c.stone, { grad: [0.8, 1.05, 0, 0.008] });
    add(tube([-0.5, -0.25, 0, 0.25, 0.5].map((f) => [f * L * 1.04, ridgeAt(f * L * 1.04) - 0.001, Z] as V3), 0.0048, 0.0048, 5), c.log);
    dragon(-L / 2 * 1.04, ridgeAt(-L / 2 * 1.04) - 0.004, Z, -1, 1.45);
    dragon(L / 2 * 1.04, ridgeAt(L / 2 * 1.04) - 0.004, Z, 1, 1.45);
    // Escoras inclinadas de madeira na parede externa, em volta do salão.
    for (const s of [-1, 1]) for (const x of [-0.15, -0.09, -0.03, 0.15]) {
      const wz = hwAt(x);
      add(P.strut([x, 0, Z + s * (wz + 0.03)], [x, H * 0.85, Z + s * (wz + 0.002)], 0.0065), c.log);
    }
    // Escudos pendurados sob o beiral, no lado da porta.
    [-0.15, -0.115, -0.08, 0.14, 0.175].forEach((x, i) => shield(x, 0.05, Z + hwAt(x) + 0.004, [c.red, c.ochre, c.white, c.red, c.ochre][i]));
    // O portal entalhado: duas ombreiras, a verga e um pequeno alpendre de duas águas, com bichos curvos nos cantos da verga.
    const px = 0.08, pz = Z + hwAt(px) + 0.006;
    for (const s of [-1, 1]) add(P.box(0.006, 0.064, 0.006, px + s * 0.019, 0, pz), c.log);
    add(P.box(0.052, 0.007, 0.008, px, 0.06, pz), c.log);
    for (const s of [-1, 1]) add(tube(curve([[px + s * 0.024, 0.062, pz], [px + s * 0.031, 0.071, pz], [px + s * 0.028, 0.079, pz]], 4), 0.0028, 0.0013, 4), GOLD);
    add(prism(0.062, 0.016, 0.02, 0.065, px, pz + 0.004, false), c.tar);
    // A pedra rúnica em pé na frente, com as runas pintadas de vermelho.
    const rx = -0.1, rz = Z + W + 0.07;
    add(loft([rect(0, 0.012, 0.0055, rx, rz), rect(0.03, 0.0112, 0.005, rx, rz), rect(0.062, 0.0095, 0.0045, rx, rz), rect(0.074, 0.0045, 0.0035, rx, rz)], [true, true]), '#8d8a83', { soft: 60 });
    for (let i = 0; i < 6; i++) add(P.box(0.0016, 0.007, 0.001, rx - 0.004 + (i % 2) * 0.008, 0.012 + i * 0.0085, rz + 0.0054), RUNE);
    add(P.box(0.014, 0.0015, 0.001, rx, 0.058, rz + 0.0049), RUNE);
    return fitPlaza(parts, [[-0.2, 0, 0.12, 0.25], [0.2, 0, 0.12, 0.25]]);
  }

  // ------------------------------------------------------------------------------------------ Era 2: o entreposto
  if (era === 2) {
    const DY = 0.03;
    // Cais: tabuado sobre pilares de madeira que entram na água.
    add(P.box(0.5, 0.006, 0.13, 0, DY - 0.006, 0.145), '#5e4b3a');
    for (const z of [0.09, 0.145, 0.2]) add(P.box(0.5, 0.003, 0.003, 0, DY - 0.0005, z), '#5a4630');
    for (let i = 0; i <= 8; i++) for (const z of [0.09, 0.2]) add(P.cyl(0.0048, 0.0052, DY - 0.004, 6, -0.24 + i * 0.06, 0, z), '#4b3a2c');
    // Armazéns de tábua de empena para o cais: vermelho de Falun e ocre.
    store(-0.15, -0.03, 0.105, 0.2, 0.082, 0.06, c.red, { floors: 2, door: true, hatch: true });
    store(-0.035, -0.045, 0.105, 0.17, 0.095, 0.058, c.ochre, { floors: 2, door: true, hatch: true });
    // O loft: depósito de toras de dois andares sobre pés, com a galeria coberta no andar de cima.
    {
      const x = 0.14, z = -0.03, ys = 0.026;
      for (const dx of [-0.043, 0.043]) for (const dz of [-0.03, 0.03]) {
        add(P.cyl(0.0055, 0.0065, ys, 6, x + dx, 0, z + dz), c.log);
        add(P.cyl(0.0095, 0.0095, 0.004, 8, x + dx, ys - 0.004, z + dz), c.stone);
      }
      add(P.box(0.11, 0.04, 0.078, x, ys, z), c.log, { grad: [0.8, 1.02, ys, ys + 0.04] });
      add(P.box(0.124, 0.044, 0.088, x, ys + 0.04, z), c.log, { grad: [0.92, 1.1, ys + 0.04, ys + 0.084] });
      for (let i = 0; i < 3; i++) add(P.box(0.126, 0.0016, 0.09, x, ys + 0.054 + i * 0.012, z), '#4e3a2a');
      add(P.box(0.126, 0.0035, 0.026, x, ys + 0.04, z + 0.057), c.log);
      add(P.box(0.126, 0.0025, 0.0025, x, ys + 0.072, z + 0.069), c.trim);
      for (const dx of [-0.059, -0.02, 0.02, 0.059]) add(P.box(0.0035, 0.034, 0.0035, x + dx, ys + 0.04, z + 0.069), c.trim);
      add(prism(0.14, 0.04, 0.138, ys + 0.082, x, z + 0.01, true), c.tar, { grad: [0.9, 1.08, ys + 0.082, ys + 0.122] });
      add(P.box(0.02, 0.031, 0.002, x + 0.015, ys, z + 0.0405), c.door);
      add(P.box(0.014, 0.017, 0.002, x - 0.03, ys + 0.054, z + 0.0455), c.win, lit);
    }
    // O guindaste de madeira na ponta do cais: mastro, braço sobre a água, escora e a carga pendurada.
    {
      const x = 0.205, z = 0.18;
      add(P.box(0.009, 0.1, 0.009, x, DY, z), c.log);
      add(P.strut([x, DY + 0.088, z], [x, DY + 0.108, z + 0.07], 0.0055), c.log);
      add(P.strut([x, DY + 0.035, z], [x, DY + 0.092, z + 0.055], 0.0035), c.log);
      add(P.box(0.0012, 0.032, 0.0012, x, DY + 0.077, z + 0.068), '#cdbf9e');
      add(P.box(0.02, 0.013, 0.02, x, DY + 0.0615, z + 0.068), c.ochre);
      add(P.box(0.022, 0.0025, 0.022, x, DY + 0.0735, z + 0.068), c.log);
    }
    // Barris e fardos esperando no cais.
    barrel(-0.19, DY, 0.12); barrel(-0.17, DY, 0.108); barrel(-0.2, DY, 0.098);
    barrel(0.0, DY, 0.14); barrel(0.017, DY, 0.152);
    bale(-0.09, DY, 0.115, c.white); bale(-0.09, DY + 0.012, 0.117, c.ochre, 0.2); bale(-0.07, DY, 0.14, c.white, 0.3);
    bale(0.07, DY, 0.15, c.ochre); bale(0.09, DY, 0.12, c.white, -0.2);
    return fitPlaza(parts, [[-0.235, DY, 0.2, 0.22]]);
  }

  // ------------------------------------------------------------------------------------------ Era 3: o burgo
  // A fileira de armazéns estreitos de empena, colados, como em Bryggen.
  const row: [Col, number, number][] = [[c.red, 0.112, 0.125], [c.ochre, 0.1, 0.115], [c.white, 0.118, 0.125], [YELLOW, 0.104, 0.11], [OXBLOOD, 0.114, 0.12]];
  row.forEach(([col, h, d], i) => {
    const x = -0.206 + i * 0.068;
    store(x, 0.19 - d / 2, 0.062, d, h, 0.05, col, { floors: 2, door: i % 2 === 0, hatch: true, balcony: i % 2 === 1 });
  });
  // A igreja branca de madeira em cruz, com a torre central de agulha.
  {
    const cx = 0.14, cz = -0.1, W = 0.062, L = 0.18, WH = 0.07, RH = 0.045;
    add(P.box(L, WH, W, cx, 0, cz), c.white, { grad: [0.88, 1.04, 0, WH] });
    add(P.box(W, WH, L, cx, 0, cz), c.white, { grad: [0.88, 1.04, 0, WH] });
    add(prism(W + 0.014, RH, L + 0.014, WH - 0.004, cx, cz, true), c.tar, { grad: [0.9, 1.1, WH, WH + RH] });
    add(prism(W + 0.014, RH, L + 0.014, WH - 0.004, cx, cz), c.tar, { grad: [0.9, 1.1, WH, WH + RH] });
    add(P.box(0.046, 0.145, 0.046, cx, 0, cz), c.white, { grad: [0.88, 1.04, 0, 0.145] });
    add(P.box(0.044, 0.04, 0.044, cx, 0.145, cz), c.white);
    add(P.box(0.052, 0.004, 0.052, cx, 0.185, cz), c.tar);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const w = P.box(dz ? 0.014 : 0.002, 0.026, dz ? 0.002 : 0.014, cx + dx * 0.0225, 0.153, cz + dz * 0.0225);
      add(w, DARK);
    }
    add(loft([rect(0.189, 0.029, 0.029, cx, cz), rect(0.198, 0.0225, 0.0225, cx, cz), rect(0.25, 0.0125, 0.0125, cx, cz), rect(0.298, 0.0025, 0.0025, cx, cz)], [true, true]), c.tar);
    add(P.box(0.002, 0.018, 0.002, cx, 0.3, cz), GOLD);
    add(P.box(0.009, 0.002, 0.002, cx, 0.309, cz), GOLD);
    // Janelas de arco acesas nas paredes e nos frontões, e a porta do lado oeste.
    const arched = (x: number, z: number, ang: number, w = 0.012, h = 0.022) => {
      const g = P.box(w, h, 0.002, 0, 0.02, 0);
      const t = new THREE.CircleGeometry(w / 2, 6, 0, Math.PI).translate(0, 0.02 + h, 0.001);
      add(g.rotateY(ang).translate(x, 0, z), c.win, lit);
      add(t.rotateY(ang).translate(x, 0, z), c.win, lit);
    };
    for (const s of [-1, 1]) {
      for (const dx of [-0.062, 0.062]) arched(cx + dx, cz + s * (W / 2 + 0.0005), s > 0 ? 0 : Math.PI);
      for (const dz of [-0.062, 0.062]) arched(cx + s * (W / 2 + 0.0005), cz + dz, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    arched(cx, cz + L / 2 + 0.0005, 0, 0.016, 0.026);
    arched(cx, cz - L / 2 - 0.0005, Math.PI, 0.016, 0.026);
    arched(cx + L / 2 + 0.0005, cz, Math.PI / 2, 0.016, 0.026);
    add(P.box(0.003, 0.032, 0.018, cx - L / 2 - 0.0005, 0, cz), c.door);
  }
  return fitPlaza(parts, [[-0.245, 0, 0.19, 0.22]]);
}
