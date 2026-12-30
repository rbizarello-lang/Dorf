import * as THREE from 'three/webgpu';
import type { FolkDress } from '../../themes/types';
import { type V3, loft, ring, sweep } from './escultura';
import { Figure, type Paint, rounded } from './figura';
import { BARE, GOWN } from '../gait';
import type { Folk, Pose } from './gente';

// Gente a um palmo do olho, no passeio na rua (nível 3 de `kits/figura.ts`). No mapa o aldeão é uma miniatura de cabeça grande e perna curta,
// para o gesto ler de longe; aqui ele tem a proporção de gente (seis cabeças e meia), rosto, mãos de cinco dedos, joelho e a roupa do lugar e da
// época (`Theme.folk.dress`). Continua em milésimos, com a mesma pose: as mãos vão aonde a do mapa manda.
//
// Alturas do corpo em pé: tornozelo 3, joelho 13, quadril 24,5, cintura 29, ombro 40,6, queixo 42, alto da cabeça 50.

type Tone = 'main' | string;
interface Dress {
  /** Gola: caída de linho, cruzada de quimono, colar largo, pele, lenço, laço de linho ou nenhuma. */
  neck: 'linho' | 'cruzada' | 'colar' | 'pele' | 'lenco' | 'laco' | 'lisa';
  neckColor: string;
  /** Até onde desce a peça de cima (altura da barra) e quanto ela abre embaixo. */
  hem: number;
  flare: number;
  /** Colete por cima da camisa, ou a frente aberta que mostra outra peça. */
  vest?: string;
  open?: string;
  /** Faixa ou cinto na cintura: cor e altura. */
  belt: [string, number];
  /** Meia altura da faixa, quando não é um cinto comum. */
  wide?: number;
  /** Do que é a peça de cima, quando não é pano liso. */
  cloth?: 'la';
  /** Fivela, botões e galões. */
  metal?: string;
  trim?: string;
  sleeve: 'longa' | 'curta' | 'dobrada' | 'larga';
  cuff?: string;
  suspenders?: string;
  /** Pernas: calça comprida, calção até o joelho com meia, perna nua ou perneira enrolada. */
  legs: 'calca' | 'calcao' | 'nua' | 'perneira';
  legColor: string;
  sock?: string;
  feet: 'bota' | 'sapato' | 'sandalia' | 'tamanco' | 'descalco';
  footColor: string;
  hair: readonly string[];
  /** Quais das quatro variantes têm barba. */
  beards: readonly boolean[];
}

const DRESS: Record<FolkDress, Dress> = {
  // Holanda do século XVII: gibão abotoado, gola caída e punhos de linho, calção escuro e meia clara.
  flamengo: { neck: 'linho', neckColor: '#f3efe4', hem: 20.5, flare: 1.25, belt: ['#2c241e', 27.4], metal: '#c9a14a', sleeve: 'longa', cuff: '#f3efe4', legs: 'calcao', legColor: '#3b342f', sock: '#d9d0bd', feet: 'sapato', footColor: '#241d19', hair: ['#6a4a2c', '#8a6a3c', '#3d2c20', '#a07a48'], beards: [true, false, true, false] },
  // Egito: túnica de linho curta, colar largo de contas e sandália de papiro.
  nilo: { neck: 'colar', neckColor: '#2f7f8c', hem: 14.5, flare: 1.2, belt: ['#c9a14a', 28], trim: '#2f5f8c', sleeve: 'curta', legs: 'nua', legColor: '', feet: 'sandalia', footColor: '#b08a54', hair: ['#1d1714'], beards: [false, false, true, false] },
  // Oriente do período Edo: quimono curto cruzado, faixa e perneira de algodão.
  edo: { neck: 'cruzada', neckColor: '#efe9dc', hem: 14, flare: 1.1, belt: ['#2b2f3d', 27.6], sleeve: 'larga', legs: 'perneira', legColor: '#2d3a52', sock: '#2d3a52', feet: 'sandalia', footColor: '#c0a068', hair: ['#17130f'], beards: [false, false, true, false] },
  // Brasil do ciclo do ouro: camisa de algodão aberta, lenço no pescoço, calça arregaçada e pé no chão.
  sertao: { neck: 'lenco', neckColor: '#a8392c', hem: 20, flare: 1.15, belt: ['#4a3020', 26.6], metal: '#b08a4a', sleeve: 'dobrada', legs: 'calca', legColor: '#b9a888', feet: 'descalco', footColor: '', hair: ['#1c1511', '#2b1f18'], beards: [true, false, false, true] },
  // Inverno nórdico: túnica de lã com galão tecido, gola de pele e perneira enrolada.
  nordico: { neck: 'pele', neckColor: '#c9b89e', hem: 13.4, flare: 1.35, belt: ['#4a3423', 28], cloth: 'la', metal: '#b9b4a6', trim: '#e2d3a4', sleeve: 'longa', cuff: '#e2d3a4', legs: 'perneira', legColor: '#6f6558', sock: '#8d8272', feet: 'bota', footColor: '#4a3525', hair: ['#c9a05a', '#8a5a30', '#d8c08a', '#6b4a30'], beards: [true, true, false, true] },
  // Alpes: camisa e colete, suspensórios com travessa, calção de couro e meia de lã.
  alpino: { neck: 'laco', neckColor: '#a8332c', hem: 23, flare: 1.02, vest: '#4a3a2c', belt: ['#3a2a1e', 26], metal: '#d8cfae', suspenders: '#5b4028', sleeve: 'dobrada', legs: 'calcao', legColor: '#6b4f34', sock: '#e6dfcc', feet: 'bota', footColor: '#3a2a1f', hair: ['#5a3c24', '#7a5a38', '#a88450', '#3a2a1e'], beards: [false, true, false, true] },
  // Provença: camisa larga, colete e a faixa vermelha enrolada na cintura.
  provencal: { neck: 'lisa', neckColor: '#efe6d2', hem: 22, flare: 1.08, vest: '#4b4a44', belt: ['#a8342c', 27.6], wide: 1.5, sleeve: 'dobrada', legs: 'calca', legColor: '#7d7360', feet: 'tamanco', footColor: '#c9b184', hair: ['#2b1f18', '#5a4030', '#8d8a84', '#3a2a20'], beards: [false, false, true, false] },
  // Nova Inglaterra colonial: casaca aberta sobre o colete, laço de linho, calção e meia branca.
  colonial: { neck: 'laco', neckColor: '#f3efe6', hem: 14, flare: 1.4, open: '#cdbf9e', belt: ['#cdbf9e', 27], metal: '#c2a35c', sleeve: 'longa', cuff: '#f3efe6', legs: 'calcao', legColor: '#5a5146', sock: '#ece6d8', feet: 'sapato', footColor: '#221c18', hair: ['#6b4a30', '#8d6a42', '#b9b2a4', '#33261d'], beards: [false, false, false, false] },
  // Capadócia bizantina: túnica comprida com barra e faixas bordadas, bota de couro.
  bizantino: { neck: 'lisa', neckColor: '#c79a3c', hem: 10, flare: 1.3, belt: ['#6b3f2a', 28], metal: '#c79a3c', trim: '#c79a3c', sleeve: 'longa', cuff: '#c79a3c', legs: 'perneira', legColor: '#7a6a58', sock: '#8b7a66', feet: 'bota', footColor: '#5a3a28', hair: ['#231a15', '#3a2a20'], beards: [true, true, true, false] },
};
const PLAIN: FolkDress = 'provencal';

// ---------------------------------------------------------------- proporção

const OLD = [0, 17, 34.6, 42, 48.4], NEW = [0, 24.5, 40.8, 45.8, 50.6];
/** Altura na miniatura do mapa → altura no corpo de verdade; acima da cabeça, o mesmo tanto a mais. */
export const tall = (y: number) => {
  if (y <= 0) return y;
  for (let i = 1; i < OLD.length; i++) if (y <= OLD[i]) return NEW[i - 1] + ((y - OLD[i - 1]) / (OLD[i] - OLD[i - 1])) * (NEW[i] - NEW[i - 1]);
  return y + 2.2;
};
/** O contrário: o corpo de verdade apertado na altura da miniatura, para quem vai sentado, montado ou no barco. */
const small = (y: number) => {
  if (y <= 0) return y;
  for (let i = 1; i < NEW.length; i++) if (y <= NEW[i]) return OLD[i - 1] + ((y - NEW[i - 1]) / (NEW[i] - NEW[i - 1])) * (OLD[i] - OLD[i - 1]);
  return y - 2.2;
};

/** Tira por um caminho já fino, sem arredondar de novo. */
const sweepOf = (path: [number, number, number, number, number][]) => sweep(path.map(([x, y, z]) => [x, y, z] as V3), (t) => { const p = path[Math.round(t * (path.length - 1))]; return [p[3], p[4]]; }, 4);
const bell = (x: number, at: number, w: number) => Math.exp(-(((x - at) / w) ** 2));
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---------------------------------------------------------------- cabeça

/** Perfil da cabeça por altura (−1 queixo, 1 alto): [frente, nuca, lado], em meias alturas. */
const SKULL: [number, number, number, number][] = [
  [-1, 0.5, 0.12, 0.16], [-0.93, 0.7, 0, 0.32], [-0.75, 0.78, -0.12, 0.47], [-0.5, 0.79, -0.34, 0.58], [-0.25, 0.79, -0.62, 0.64], [0, 0.78, -0.82, 0.67], [0.25, 0.81, -0.93, 0.69],
  [0.5, 0.76, -0.93, 0.67], [0.75, 0.55, -0.76, 0.55], [0.92, 0.25, -0.45, 0.33], [1, -0.1, -0.14, 0.02],
];
const ROWS = [-1, -0.95, -0.88, -0.8, -0.72, -0.65, -0.6, -0.56, -0.52, -0.47, -0.41, -0.35, -0.29, -0.22, -0.14, -0.06, 0.02, 0.08, 0.14, 0.2, 0.27, 0.36, 0.48, 0.62, 0.76, 0.88, 0.96, 1];
const COLS = 38;
/** Ângulo da coluna: as da frente são mais juntas, onde ficam nariz, olhos e boca. */
const angle = (k: number) => { const t = (k / COLS) * 2 - 1; return Math.sign(t) * Math.abs(t) ** 1.55 * Math.PI; };
const ANGLES = Array.from({ length: COLS + 1 }, (_, k) => angle(k));
const EYE_Y = 0.07, EYE_Z = 0.29;

/** Ponto da pele da cabeça na altura `v` e no ângulo `a` (0 = frente), empurrado para fora por `out`. */
function skull(v: number, a: number, out = 0, woman = false): V3 {
  let i = 1;
  while (i < SKULL.length - 1 && SKULL[i][0] < v) i++;
  const p = SKULL[i - 1], q = SKULL[i], t = Math.min(1, Math.max(0, (v - p[0]) / (q[0] - p[0]))), k = t * t * (3 - 2 * t);
  const front = p[1] + (q[1] - p[1]) * k, back = p[2] + (q[2] - p[2]) * k, side = (p[3] + (q[3] - p[3]) * k) * (woman && v < 0 ? 0.95 : 1);
  const cx = (front + back) / 2, rx = (front - back) / 2 + out, c = Math.cos(a), s = Math.sin(a), pw = 2 / 2.25;
  let x = cx + Math.sign(c) * Math.abs(c) ** pw * rx;
  const z = Math.sign(s) * Math.abs(s) ** pw * (side + out);
  if (c > 0 && !out) {
    const n = v < -0.28 ? bell(v, -0.28, 0.07) : v < 0.2 ? 0.3 + 0.7 * ((0.2 - v) / 0.48) ** 1.3 : 0.3 * bell(v, 0.2, 0.12);
    x += n * (woman ? 0.2 : 0.25) * bell(z, 0, 0.085 + (v < -0.18 ? 0.035 : 0));
    x -= 0.085 * bell(Math.abs(z), EYE_Z, 0.13) * bell(v, EYE_Y, 0.1);
    x += 0.045 * bell(Math.abs(z), 0.26, 0.2) * bell(v, 0.25, 0.07) * (woman ? 0.5 : 1);
    x += 0.055 * bell(z, 0, 0.19) * (bell(v, -0.5, 0.05) + bell(v, -0.61, 0.05)) + 0.04 * bell(z, 0, 0.16) * bell(v, -0.85, 0.09);
    x += 0.03 * bell(Math.abs(z), 0.42, 0.14) * bell(v, -0.16, 0.14);
  }
  return [x, v, z];
}

const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;
const blend = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

interface Look { skin: string; hair: string; beard: boolean; woman: boolean }

/** Casca por cima da pele (cabelo, barba, touca): `out(v, a)` = quanto sai; onde dá 0 não há casca. */
function shell(f: Figure, at: (p: V3) => V3, out: (v: number, a: number) => number, paint: Paint, of: 'cabelo' | 'pano' | 'la' = 'cabelo') {
  // Cada ponto serve a quatro quadros: a conta dele é feita uma vez.
  const v: number[] = [], W = COLS + 1, far = ROWS.flatMap((r) => ANGLES.map((a) => out(r, a))), pts: V3[] = [];
  const P = (j: number, k: number) => (pts[j * W + k] ??= at(skull(ROWS[j], ANGLES[k], Math.max(0.004, far[j * W + k]))));
  for (let j = 0; j + 1 < ROWS.length; j++) for (let k = 0; k < COLS; k++) {
    const i = j * W + k;
    if (Math.max(far[i], far[i + W], far[i + 1], far[i + W + 1]) <= 0.004) continue;
    const a = P(j, k), b = P(j, k + 1), c = P(j + 1, k + 1), d = P(j + 1, k);
    v.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  if (!v.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  f.add(g, paint, { soft: 80, of });
}

function head(f: Figure, folk: Folk, look: Look, x: number, y: number, z: number, s: number) {
  const H = 4.75 * s, { skin, hair, beard, woman } = look;
  const at = ([a, b, c]: V3): V3 => [x + a * H - 0.12 * H, y + b * H, z + c * H];
  const v: number[] = [];
  const grid = ROWS.map((r) => ANGLES.map((a) => at(skull(r, a, 0, woman))));
  for (let j = 0; j + 1 < grid.length; j++) for (let k = 0; k < COLS; k++) v.push(...grid[j][k], ...grid[j + 1][k], ...grid[j + 1][k + 1], ...grid[j][k], ...grid[j + 1][k + 1], ...grid[j][k + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  const blush = '#c8604a', bare = new THREE.Color(skin), lip = new THREE.Color(blend(skin, '#a0483c', woman ? 0.6 : 0.38)), rosy = new THREE.Color(blush), brow = new THREE.Color(blend(hair, '#2a201a', 0.3)), c = new THREE.Color();
  f.add(g, (px, py, pz) => {
    const u = (py - y) / H, w = Math.abs(pz - z) / H;
    if ((px - x) / H < 0.2) return bare;
    const mouth = bell(u, -0.555, 0.07) * (w < 0.19 ? 1 - (w / 0.19) ** 3 : 0), crease = bell(u, -0.555, 0.018) * (w < 0.18 ? 1 : 0);
    const flush = Math.min(1, bell(w, 0.4, 0.17) * bell(u, -0.2, 0.15) + bell(w, 0, 0.1) * bell(u, -0.28, 0.08) * 0.7) * (woman ? 0.34 : 0.22);
    const arch = (w > 0.1 && w < 0.46 ? 1 : 0) * bell(u, 0.255 - Math.abs(w - 0.3) * 0.12, 0.034), socket = bell(w, EYE_Z, 0.15) * bell(u, EYE_Y, 0.1) * 0.22;
    c.copy(bare).lerp(rosy, flush).lerp(lip, Math.min(1, mouth * 1.25)).lerp(brow, Math.min(1, arch * (woman ? 0.9 : 1.2)));
    return c.multiplyScalar((1 - socket) * (1 - crease * 0.5));
  }, { soft: 80, of: 'pele' }, 'ponto');
  for (const k of [1, -1]) {
    // Olho: o branco fundo na órbita, a íris, o brilho e a pálpebra que o cobre em cima.
    const e = at([0.665, EYE_Y, EYE_Z * k]), r = 0.125 * H;
    f.add(new THREE.SphereGeometry(r, 10, 8).scale(0.75, 0.82, 1).translate(...e), '#efe9df');
    f.add(new THREE.SphereGeometry(r * 0.56, 9, 6).scale(0.5, 1, 1).translate(e[0] + r * 0.56, e[1] - r * 0.06, e[2] - k * r * 0.06), '#3a2618');
    f.add(new THREE.SphereGeometry(r * 0.15, 5, 4).translate(e[0] + r * 0.83, e[1] + r * 0.2, e[2] + r * 0.12), '#ffffff');
    f.add(new THREE.SphereGeometry(r * 1.12, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(0.8, 0.86, 1.06).rotateZ(-0.22).translate(...e), shade(skin, 0.9), { soft: 80 });
    // Orelha: a concha e o vão dela.
    const o = at([-0.06, 0, 0.66 * k]);
    f.add(new THREE.SphereGeometry(1, 9, 7).scale(0.135 * H, 0.21 * H, 0.05 * H).rotateY(k * 0.35).translate(...o), skin, { soft: 80, of: 'pele' });
    f.add(new THREE.SphereGeometry(1, 7, 5).scale(0.07 * H, 0.12 * H, 0.03 * H).rotateY(k * 0.35).translate(o[0] + 0.01 * H, o[1] + 0.01 * H, o[2] + 0.034 * H * k), shade(blush, 0.8), { soft: 80 });
  }
  const strand = (a: number, u: number) => 0.012 * Math.sin(a * 23) + 0.01 * Math.sin(a * 41 + u * 9);
  if (beard) shell(f, at, (u, a) => {
    const w = Math.abs(a);
    if (u > -0.3 + Math.max(0, w - 0.5) * 0.55 || w > 1.5 || u < -0.98) return 0;
    if (Math.abs(u + 0.555) < 0.05 && w < 0.24) return 0;
    return 0.055 + 0.07 * bell(u, -0.85, 0.3) * bell(a, 0, 0.7) + strand(a, u);
  }, hair);
  hatOf(f, folk, look, at, H, strand);
}

/** Cabelo e chapéu. O cabelo só existe onde o chapéu não o cobre. */
function hatOf(f: Figure, { hat, hatColor }: Folk, { hair, woman }: Look, at: (p: V3) => V3, H: number, strand: (a: number, u: number) => number) {
  // Franja, têmporas e nuca: a linha do cabelo sobe na frente e desce atrás.
  const line = (a: number) => { const w = Math.abs(a); return w < 0.75 ? 0.5 : w < 1.25 ? 0.5 - (w - 0.75) * 1.1 : w < 1.75 ? -0.05 + (w - 1.25) * 0.1 : -0.62; };
  const locks = (top: number) => shell(f, at, (u, a) => (u < line(a) || u > top ? 0 : 0.075 + strand(a, u) + 0.03 * bell(u, 0.75, 0.3)), hair);
  /** Anéis em volta da cabeça: [altura, meia medida x, meia medida z, desvio x], em meias alturas. */
  const rings = (r: [number, number, number, number?][], c: string, o: Parameters<Figure['add']>[2] = {}, wave = 0, caps: [boolean, boolean] = [false, true]) => {
    const n = 28, made = r.map(([u, rx, rz, dx = 0]) => { const [cx, cy, cz] = at([dx - 0.05, u, 0]); return ring([cx, cy, cz], [rx * H, 0, 0], [0, 0, rz * H], n, 2).map(([a, b, d], i) => [a, b + wave * H * Math.sin((i / n) * Math.PI * 4 + 0.6) * Math.min(1, rx - 0.9 > 0 ? (rx - 0.9) / 0.8 : 0), d] as V3); });
    f.add(loft(made, caps), c, { soft: 50, ...o });
  };
  if (hat === 'shaved') {
    // Cabeça raspada do sacerdote; no Edo, o coque dobrado sobre o alto.
    return;
  }
  if (hat === 'helmet') {
    rings([[0.12, 1.02, 0.86], [0.5, 1, 0.84], [0.85, 0.75, 0.62], [1.12, 0.3, 0.26], [1.2, 0.02, 0.02]], hatColor, { soft: 60 });
    return;
  }
  if (hat === 'straw') {
    locks(0.55);
    // Aba larga que ondula, copa e fita.
    rings([[0.3, 2.15, 2.05], [0.36, 2.17, 2.07], [0.52, 1.35, 1.25], [0.56, 0.98, 0.84], [1.05, 0.88, 0.76], [1.25, 0.72, 0.62], [1.32, 0.3, 0.26]], hatColor, { of: 'palha', soft: 35 }, 0.09, [true, true]);
    rings([[0.55, 1.01, 0.87], [0.74, 0.98, 0.84]], '#7a3428', { of: 'pano' }, 0, [false, false]);
    return;
  }
  if (hat === 'scarf') {
    // Lenço enrolado: a volta torcida na testa e o pano que cai nas costas.
    rings([[0.2, 0.93, 0.8], [0.5, 1.02, 0.86], [0.8, 0.9, 0.76], [1.05, 0.55, 0.47], [1.12, 0.05, 0.05]], hatColor, { of: 'pano', soft: 75 });
    for (const [u, k] of [[0.34, 0], [0.47, 1.6]] as const) {
      const loop: V3[] = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return at([Math.cos(a) * 0.98 - 0.06, u + 0.05 * Math.sin(a * 2 + k), Math.sin(a) * 0.82]); });
      f.limb(loop.map(([a, b, c]) => [a, b, c, 0.1 * H, 0.1 * H]), 4, shade(hatColor, k ? 0.92 : 1.05), { of: 'pano', soft: 80 });
    }
    drape(f, at, [[0.3, -0.9], [-0.4, -1.15], [-1.15, -1.3], [-1.75, -1.25]], 0.5, hatColor);
    if (!woman) locks(0.2);
    return;
  }
  if (hat === 'hood') {
    // Capuz: aberto no rosto, com a borda de pele e a ponta caída para trás.
    shell(f, at, (u, a) => { const w = Math.abs(a); return w < 0.95 + (u > 0.55 ? -1.2 * (u - 0.55) : 0) + (u < -0.5 ? 0.25 : 0) ? 0 : 0.17 + 0.04 * Math.sin(u * 7); }, hatColor, 'la');
    const rim: V3[] = Array.from({ length: 23 }, (_, i) => { const t = (i / 22) * Math.PI * 2 - Math.PI / 2; return at([0.42 - 0.16 * Math.abs(Math.sin(t)) + (Math.sin(t) > 0 ? 0.08 : 0.05), 0.02 + Math.sin(t) * 0.88, Math.cos(t) * 0.76]); });
    f.limb(rim.map(([a, b, c], i) => [a, b, c, (0.17 + 0.015 * Math.sin(i * 5)) * H, (0.15 + 0.015 * Math.cos(i * 7)) * H]), 4, '#e9e0d0', { of: 'la', soft: 80 });
    f.limb([[...at([-0.5, 0.9, 0]), 0.5 * H, 0.42 * H], [...at([-1.05, 0.75, 0]), 0.3 * H, 0.28 * H], [...at([-1.4, 0.2, 0.05]), 0.14 * H, 0.14 * H], [...at([-1.45, -0.25, 0.06]), 0.03 * H, 0.03 * H]], 6, hatColor, { of: 'la', soft: 80 });
    return;
  }
  if (hat === 'cap') {
    if (woman) {
      // Touca de linho: a copa franzida, a aba que emoldura o rosto e as pontas viradas.
      shell(f, at, (u, a) => { const w = Math.abs(a); return u < -0.35 || w < 0.9 && u < 0.52 ? 0 : 0.13 + 0.03 * Math.sin(a * 16) + 0.12 * bell(w, Math.PI, 0.9) * bell(u, 0.3, 0.6); }, '#f6f1e6', 'pano');
      for (const k of [1, -1]) f.limb([[...at([0.42, 0.5, 0.48 * k]), 0.05 * H, 0.1 * H], [...at([0.3, 0.05, 0.75 * k]), 0.05 * H, 0.13 * H], [...at([0.3, -0.35, 0.86 * k]), 0.04 * H, 0.12 * H], [...at([0.48, -0.5, 0.98 * k]), 0.02 * H, 0.04 * H]], 5, '#fbf7ee', { of: 'pano', soft: 80 });
      shell(f, at, (u, a) => (Math.abs(a) < 0.95 && u > 0.42 && u < 0.62 ? 0.06 + strand(a, u) : 0), hair);
      return;
    }
    locks(0.45);
    rings([[0.36, 0.99, 0.83], [0.5, 1.02, 0.86], [0.62, 1.14, 1], [0.86, 1.12, 0.98], [1.06, 0.8, 0.7], [1.12, 0.05, 0.05]], hatColor, { of: 'pano', soft: 65 });
    // Pala curta e o botão do alto.
    f.limb([[...at([0.7, 0.44, 0]), 0.62 * H, 0.05 * H], [...at([1.1, 0.36, 0]), 0.5 * H, 0.045 * H], [...at([1.34, 0.28, 0]), 0.2 * H, 0.03 * H]], 8, shade(hatColor, 0.8), { of: 'pano', soft: 60 });
    f.ball(...at([-0.05, 1.13, 0]), 0.09 * H, 0.06 * H, 0.09 * H, shade(hatColor, 0.8));
    return;
  }
  locks(1.1);
  if (woman) f.ball(...at([-0.95, 0.35, 0]), 0.36 * H, 0.34 * H, 0.38 * H, hair, { soft: 80, of: 'cabelo' });
}

/** Pano que cai atrás da cabeça: pontos [altura, x], da cabeça às costas. */
function drape(f: Figure, at: (p: V3) => V3, line: [number, number][], half: number, color: string) {
  const v: number[] = [], pts = rounded(line, 3), n = 8;
  const P = (i: number, j: number): V3 => { const t = i / (pts.length - 1), w = (j / n) * 2 - 1; return at([pts[i][1] + 0.05 * Math.cos(w * 9) * t + 0.22 * w * w, pts[i][0], w * half * (1.25 - t * 0.35)]); };
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < n; j++) {
    const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
    v.push(...a, ...c, ...b, ...a, ...d, ...c, ...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  f.add(g, color, { of: 'pano', soft: 40 });
}

// ---------------------------------------------------------------- mãos e pés

/** Mão no fim do braço: palma, quatro dedos e o polegar; `grip` fecha os dedos em volta do que ela segura. */
function hand(f: Figure, wrist: V3, dir: V3, side: number, grip: boolean, skin: string, s: number) {
  const d = unit(dir), down = Math.abs(d[1]) > 0.8, up: V3 = down ? [1, 0, 0] : [0, 1, 0];
  // Largura da mão: solta ao lado do corpo, a palma olha para a coxa; segurando, os dedos se empilham.
  const w = unit(cross(cross(d, up), d)), n: V3 = down ? [0, 0, -side] : unit(cross(d, w)).map((c) => c * side) as V3;
  const L = 1.05 * s;
  const palm = add(wrist, d, 1.5 * L);
  f.limb([[...wrist, 0.72 * L, 0.85 * L], [...palm, 0.62 * L, 1.15 * L], [...add(wrist, d, 2.7 * L), 0.5 * L, 1.1 * L]], 5, skin, { of: 'pele', soft: 80 });
  for (let i = 0; i < 4; i++) {
    const o = add(add(wrist, d, 2.5 * L), w, (i - 1.5) * 0.58 * L), len = [1, 1.12, 1.05, 0.85][i], r = 0.31 * L;
    const p = grip ? [o, add(add(o, d, 1 * len * L), n, 0.45 * L), add(add(o, d, 0.85 * len * L), n, 1.5 * L), add(add(o, d, -0.25 * L), n, 1.6 * L)] : [o, add(o, d, 1 * len * L), add(add(o, d, 1.8 * len * L), n, 0.25 * L), add(add(o, d, 2.4 * len * L), n, 0.7 * L)];
    f.limb(p.map((q, k): [number, number, number, number, number] => [...q, r * (1 - k * 0.1), r * (1 - k * 0.1)]), 3, skin, { of: 'pele', soft: 80 });
  }
  const t = add(add(wrist, d, 0.9 * L), w, 0.9 * L);
  f.limb([[...t, 0.4 * L, 0.4 * L], [...add(add(t, d, 1 * L), n, grip ? 0.7 * L : 0.3 * L), 0.36 * L, 0.36 * L], [...add(add(t, d, 1.7 * L), n, grip ? 1.5 * L : 0.6 * L), 0.26 * L, 0.26 * L]], 3, skin, { of: 'pele', soft: 80 });
}

/** Pé calçado, com o tornozelo em (x, y, z) e o bico para +x. */
function foot(f: Figure, dress: Dress, skin: string, x: number, y: number, z: number, s: number, side: number) {
  const P = (dx: number, dy: number, w: number, h: number): [number, number, number, number, number] => [x + dx * s, y + dy * s, z + Math.max(0, dx) * 0.05 * side * s, w * s, h * s];
  const bare = dress.feet === 'sandalia' || dress.feet === 'descalco', c = bare ? skin : dress.footColor, of = bare ? 'pele' : dress.feet === 'tamanco' ? 'pano' : 'couro';
  f.limb([P(-2.4, -1.7, 1, 0.95), P(-1.5, -1.15, 1.4, 1.6), P(0.4, -0.7, 1.4, 1.9), P(2.6, -1.6, 1.6, 1.15), P(4.4, -2, 1.45, 0.8), P(5.4, -2.2, 0.8, 0.45)], 7, c, { of, soft: 80 });
  if (dress.feet === 'descalco') return;
  // Sola e salto.
  f.limb([P(-2.35, -2.5, 1, 0.53), P(-1, -2.5, 1.35, 0.53), P(2.6, -2.55, 1.7, 0.48), P(4.6, -2.6, 1.5, 0.43), P(5.4, -2.6, 0.75, 0.32)], 7, bare ? dress.footColor : '#1f1813', { of: 'couro', soft: 45 });
  if (bare) {
    const strap = (x0: number, w: number, top: number) => f.limb(([[-1, -2.5], [-0.9, -1.4 + top * 0.4], [0, top], [0.9, -1.4 + top * 0.4], [1, -2.5]] as const).map(([k, dy]): [number, number, number, number, number] => [x + x0 * s, y + dy * s, z + k * w * s, 0.42 * s, 0.13 * s]), 4, dress.footColor, { of: 'couro' });
    strap(3, 1.62, -0.42);
    strap(0.6, 1.5, 1.22);
  } else if (dress.feet === 'sapato') f.box(0.5 * s, 0.9 * s, 1.5 * s, x + 1.9 * s, y - 0.15 * s, z, dress.metal ?? '#c9a14a', { soft: 30 });
}

// ---------------------------------------------------------------- corpo

/** Anel de pano com dobras: `fold` = quanto a onda entra e sai. */
const pleats = (y: number, rx: number, rz: number, x: number, z: number, fold: number, waves = 9, n = 44): V3[] =>
  ring([x, y, z], [rx, 0, 0], [0, 0, rz], n, 2.25).map(([px, py, pz], i) => {
    const a = (i / n) * Math.PI * 2, k = 1 + fold * (0.6 * Math.sin(a * waves + 0.7) + 0.4 * Math.sin(a * (waves + 4) + 2.1));
    return [x + (px - x) * k, py, z + (pz - z) * k];
  });

/** Uma pessoa a um palmo, com o pé (ou o assento) em (ox, oy, oz): a mesma chamada de `person` (gente.ts). */
export function personNear(f: Figure, folk: Folk, { hands, skirt, apron, legs, walk, sit, lean = 0 }: Pose, ox: number, oy: number, oz: number, s: number, shirt?: string) {
  const upright = !!f.lift, was = f.lift, v = Figure.variant % 4;
  f.lift = null;
  const dress = DRESS[folk.dress ?? PLAIN], woman = !!skirt;
  const hair = dress.hair[v % dress.hair.length], skin = shade(folk.skin, [1, 0.93, 1.03, 0.88][v]);
  const base = sit ? -13 : 0;
  // Alturas do corpo de verdade; sentado, montado ou no barco ele cabe na altura da miniatura.
  const up = (y: number) => oy + ((upright ? y : small(y)) + base) * s, hy = (y: number) => oy + ((upright ? tall(y) : y) + base) * s;
  const X = (x: number, y: number) => ox + (x + lean * Math.max(0, (y - 24.5) / 16)) * s, Z = (z: number) => oz + z * s;
  const cloth = shirt ?? '#ffffff', tint = shirt ? 0 : 1, main: Tone = 'main';
  const inTone = (c: Tone): [string, number] => (c === main ? [cloth, tint] : [c, 0]);
  const hip = up(24.5), knee = up(13), ankle = sit || upright ? up(3.1) : oy + 3.05 * s;
  const ramp = (at: number, half: number) => (y: number) => Math.min(1, Math.max(0, (at + half * s - y) / (2 * half * s)));
  /** Quanto cada altura da perna segue a canela (0 a 1) e, no tornozelo, o pé (1 a 2). */
  const bend = ramp(knee, 1.5), roll = ramp(ankle + 0.3 * s, 0.9), limb = (y: number) => bend(y) + roll(y);
  const part = (name: Parameters<Figure['human']>[0], x: number, y: number, k: Parameters<Figure['human']>[3], side: number, more: number, fn: () => void) => (walk ? f.human(name, x, y, k, fn, side, more) : fn());
  const worn = (fn: () => void, gown = false) => (walk ? f.worn(ox, hip, up(39), !hands && !oz, fn, gown) : fn());

  // ---- pernas
  const legCloth = legs ?? dress.legColor, bareLeg = dress.legs === 'nua' && !legs, sock = dress.sock ?? legCloth;
  for (const k of [1, -1]) {
    const z = Z(k * (woman ? 2.4 : 2.7)), x = ox;
    const calf = (fx: number, top: number, bottom: number) => {
      const c = bareLeg || dress.feet === 'descalco' ? skin : dress.legs === 'calca' ? legCloth : sock, of = c === skin ? 'pele' : 'pano';
      const y = (t: number) => bottom + (top - bottom) * t;
      f.limb([[fx, y(1.08), z, 1.85 * s, 2 * s], [fx - 0.35 * s, y(0.78), z, 1.95 * s, 2.15 * s], [fx - 0.3 * s, y(0.5), z, 1.6 * s, 1.75 * s], [fx, y(0.15), z, 1.05 * s, 1.15 * s], [fx, y(-0.05), z, 1.05 * s, 1.2 * s]], 6, c, { of });
      if (dress.legs === 'calca') f.limb(dress.feet === 'descalco' ? [[fx, y(1.05), z, 2.2 * s, 2.35 * s], [fx - 0.2 * s, y(0.7), z, 2.4 * s, 2.5 * s], [fx - 0.2 * s, y(0.45), z, 2.35 * s, 2.45 * s], [fx - 0.2 * s, y(0.42), z, 2.6 * s, 2.7 * s], [fx - 0.2 * s, y(0.33), z, 2.55 * s, 2.65 * s]] : [[fx, y(1.05), z, 2.2 * s, 2.35 * s], [fx - 0.2 * s, y(0.6), z, 2.3 * s, 2.4 * s], [fx, y(0.05), z, 2.1 * s, 2.35 * s]], 7, legCloth, { of: 'pano' });
      if (dress.legs === 'perneira' && !woman && dress.feet !== 'bota') {
        // A tira que sobe enrolada: volta e meia por palmo, um fio por fora da canela.
        const turn: [number, number, number, number, number][] = [];
        for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 10, r = (1.12 + 0.95 * Math.min(1, t * 1.5) - 0.1 * t) * s; turn.push([fx - 0.25 * s + Math.cos(a) * r * 1.08, y(0.08 + t * 0.8), z + Math.sin(a) * r, 0.14 * s, 0.4 * s]); }
        f.add(sweepOf(turn), shade(sock, 0.72), { of: 'pano', soft: 60 });
      }
      if (dress.feet === 'bota') f.limb([[fx, y(-0.05), z, 1.5 * s, 1.7 * s], [fx - 0.2 * s, y(0.35), z, 1.9 * s, 2.1 * s], [fx - 0.2 * s, y(0.6), z, 2.15 * s, 2.35 * s], [fx - 0.2 * s, y(0.63), z, 2.3 * s, 2.5 * s], [fx - 0.2 * s, y(0.56), z, 2.35 * s, 2.55 * s]], 7, dress.footColor, { of: 'couro' });
      if (sit) foot(f, dress, skin, fx, bottom, z, s, k);
      else part('leg', ox, hip, 2, k, BARE + (woman ? GOWN : 0), () => foot(f, dress, skin, fx, bottom, z, s, k));
    };
    const thigh = (path: [number, number, number, number, number][]) => f.limb(path, 7, bareLeg ? skin : legCloth, { of: bareLeg ? 'pele' : 'pano' });
    if (sit) {
      const kx = X(10.2, 0), ky = oy + 3.6 * s;
      thigh([[X(-1, 0), oy + 3.4 * s, z, 3.1 * s, 3 * s], [X(5, 0), oy + 3.9 * s, z + k * 0.6 * s, 3 * s, 2.7 * s], [kx, ky, z + k * 0.8 * s, 2.4 * s, 2.3 * s]]);
      if (!skirt) calf(kx, ky, oy - 8.6 * s);
    } else if (!woman) {
      const dye = legs === folk.skin || bareLeg ? BARE : 0;
      part('leg', x, hip, limb, k, dye, () => thigh([[x, hip + 0.6 * s, z, 2.1 * s, 2.3 * s], [x + 0.3 * s, hip - 3.5 * s, z, 2.75 * s, 3 * s], [x + 0.2 * s, knee + 2 * s, z, 2.2 * s, 2.4 * s], [x, knee - 0.6 * s, z, 2.05 * s, 2.2 * s]]));
      part('leg', x, hip, limb, k, dye, () => {
        if (dress.legs === 'calcao' && !legs) f.limb([[x + 0.1 * s, knee + 2.6 * s, z, 2.7 * s, 2.85 * s], [x, knee - 0.4 * s, z, 2.5 * s, 2.6 * s], [x, knee - 1.5 * s, z, 2.05 * s, 2.15 * s]], 7, legCloth, { of: 'pano' });
        calf(x, knee, ankle);
      });
    } else part('leg', x, hip, limb, k, BARE + GOWN, () => calf(x, ankle + 5 * s, ankle));
  }

  // ---- saia e avental
  worn(() => {
  if (skirt && !sit) {
    f.add(loft([pleats(up(1.6), 7.6 * s, 7.9 * s, ox, oz, 0.075), pleats(up(2.1), 7.7 * s, 8 * s, ox, oz, 0.075), pleats(up(9), 6.7 * s, 7.1 * s, ox, oz, 0.06), pleats(up(17), 5.6 * s, 6.2 * s, ox, oz, 0.045), pleats(up(23.5), 4.7 * s, 5.5 * s, X(0, 24), oz, 0.03), pleats(up(27.5), 3.3 * s, 4.1 * s, X(0, 28), oz, 0.012)], [false, false]), skirt, { soft: 65, of: 'pano', grad: [0.82, 1.05, up(1), up(27)] });
    f.add(loft([pleats(up(1.7), 7.4 * s, 7.7 * s, ox, oz, 0.075), pleats(up(6), 5 * s, 5 * s, ox, oz, 0.02)], [false, false]).scale(1, 1, 1), shade(skirt, 0.5));
  }
  if (apron) {
    const v: number[] = [], rows: [number, number, number][] = skirt ? [[27.6, 3.75, 3], [23.5, 5.05, 4.2], [17, 6, 5], [10, 7.1, 5.7], [5, 7.9, 6]] : [[33, 3.9, 2.9], [28, 4, 3.4], [22, 4.9, 4.4], [14, 5.5, 4.8], [10, 5.8, 5]];
    const lines = rounded(rows, 2), n = 10;
    const P = ([y, x, w]: number[], j: number): V3 => { const t = (j / n) * 2 - 1; return [X(x * Math.sqrt(Math.max(0, 1 - (t * w / 9.4) ** 2)) + 0.16 * Math.sin(t * 11), y), up(y), Z(t * w)]; };
    for (let i = 0; i + 1 < lines.length; i++) for (let j = 0; j < n; j++) { const a = P(lines[i], j), b = P(lines[i], j + 1), c = P(lines[i + 1], j + 1), d = P(lines[i + 1], j); v.push(...a, ...c, ...b, ...a, ...d, ...c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    f.add(g, apron, { soft: 60, of: 'pano' });
  }
  }, woman);

  // ---- tronco
  const hem = sit ? 23 : skirt ? 25.4 : dress.hem, flare = sit || skirt ? 1 : dress.flare, bust = woman ? 0.7 : 0;
  const low: V3[][] = [];
  if (hem < 24) for (const t of [0, 1.6 / (25 - hem), 0.35, 0.7]) { const y = hem + (25 - hem) * t, w = 1 + (flare - 1) * (1 - t); low.push(pleats(up(y), 4.7 * w * s, 5.7 * w * s, X(0, y), oz, 0.035 * (1 - t) + 0.012, 7)); }
  const coat = [...low, ...[pleats(up(25.5), 4.5 * s, 5.5 * s, X(0, 25.5), oz, 0.012, 7), pleats(up(29), (woman ? 3.45 : 3.9) * s, (woman ? 4.35 : 5) * s, X(0, 29), oz, 0.018, 8), pleats(up(33.5), (4.2 + bust) * s, 5.6 * s, X(0.3 + bust * 0.4, 33.5), oz, 0.008, 7), pleats(up(36.8), (4.25 + bust * 0.6) * s, 6 * s, X(0.3 + bust * 0.3, 36.8), oz, 0.004, 7), pleats(up(39.4), 3.4 * s, 5.7 * s, X(0.1, 39.4), oz, 0, 7), pleats(up(41), 2.6 * s, 3.9 * s, X(0.1, 41), oz, 0, 7), pleats(up(42), 1.95 * s, 2.3 * s, X(0.3, 42), oz, 0, 7)]];
  /** O casaco, linha a linha: [altura, meia medida x, meia medida z, x do centro]. */
  const cut: [number, number, number, number][] = [...(hem < 24 ? [0, 0.35, 0.7].map((t): [number, number, number, number] => [hem + (25 - hem) * t, 4.7 * (1 + (flare - 1) * (1 - t)), 5.7 * (1 + (flare - 1) * (1 - t)), 0]) : []), [25.5, 4.5, 5.5, 0], [29, woman ? 3.45 : 3.9, woman ? 4.35 : 5, 0], [33.5, 4.2 + bust, 5.6, 0.3 + bust * 0.4], [36.8, 4.25 + bust * 0.6, 6, 0.3 + bust * 0.3], [39.4, 3.4, 5.7, 0.1], [41, 2.6, 3.9, 0.1], [42, 1.95, 2.3, 0.3]];
  /** Ponto na frente do casaco, na altura `y` e a `w` do meio, saindo `o` dele. */
  const front = (y: number, w: number, o = 0.12): V3 => {
    let i = 1;
    while (i < cut.length - 1 && cut[i][0] < y) i++;
    const a = cut[i - 1], b = cut[i], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), at = (k: number) => a[k] + (b[k] - a[k]) * t;
    return [X(at(3) + (at(1) + o) * Math.max(0, 1 - Math.min(1, Math.abs(w) / at(2)) ** 2.25) ** (1 / 2.25), y), up(y), Z(w)];
  };
  /** Tira costurada na frente (gola cruzada, galão, borda da casaca): pontos [altura, distância do meio]. */
  const strip = (pts: [number, number][], half: number, c: string, thick = 0.16, of: 'pano' | 'couro' = 'pano') => f.limb(rounded(pts, 2).map(([y, w]) => [...front(y, w), half * s, thick * s]), 4, c, { of });
  const yv = (y: number) => (upright ? y : small(y)) + base, back = (y: number) => { let a = 0, b = 60; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (yv(m) * s + oy < y) a = m; else b = m; } return a; };
  const kind = dress.neck;
  worn(() => {
  f.add(loft(coat, [false, false]), (x, y, z) => {
    const h = back(y), w = (z - oz) / s, ahead = x > X(0, h) + 0.4 * s;
    if (ahead && kind === 'cruzada') {
      // Quimono: um lado passa por cima do outro, com a gola clara no traço da diagonal.
      if (h > 31 && Math.abs(w) < (h - 31) * 0.27) return skin;
    }
    if (ahead && dress.open && !woman && Math.abs(w) < 1.7 + (h < 27 ? (27 - h) * 0.14 : 0)) return h < 23.5 ? legCloth : dress.open;
    if (dress.vest && !woman && h > 23 && h < 40.2 && Math.abs(w) < 5.2) return ahead && Math.abs(w) < (h - 30) * 0.24 ? inTone(main) : dress.vest;
    if (dress.trim && !skirt && h < hem + 1.6) return dress.trim;
    return inTone(main);
  }, { soft: 65, of: dress.cloth ?? 'pano', grad: [0.82, 1.05, up(hem), up(38)] }, 'par');
  if (kind === 'cruzada') for (const k of [-1, 1]) strip([[28.5, k * -1.2], [32, k * 0.4], [36.5, k * 1.7], [40, k * 2.1], [41.6, k * 2]], 0.62, dress.neckColor, 0.2 + (k > 0 ? 0.12 : 0));
  if (dress.trim && !woman) for (const k of [-1, 1]) strip([[hem + 0.6, k * 2.6], [24, k * 2.5], [31, k * 2.4], [37, k * 2.5], [40, k * 2.4]], 0.42, dress.trim);
  if (dress.open && !woman) for (const k of [-1, 1]) strip([[hem + 0.2, k * 3.9], [20, k * 2.9], [26, k * 1.9], [33, k * 1.8], [38, k * 2.1], [41, k * 2.2]], 0.5, '#8a7450', 0.3);
  if (dress.vest && !woman) for (const k of [-1, 1]) strip([[24, k * 0.25], [30.5, k * 0.35], [35, k * 1.4], [39.6, k * 2.4]], 0.32, shade(dress.vest, 0.75), 0.2);
  if (hem < 24) f.add(loft([pleats(up(hem + 0.1), 4.5 * flare * s, 5.5 * flare * s, X(0, hem), oz, 0.035, 7), pleats(up(24), 3 * s, 4 * s, X(0, 24), oz, 0)], [false, true]).scale(1, 1, 1), shade(shirt ?? '#8a8078', 0.4));
  // Cinto ou faixa.
  const [beltColor, by] = dress.belt, wide = kind === 'cruzada' ? 1.7 : dress.wide ?? 0.75, bx = woman ? 3.75 : 4.3, bz = woman ? 4.6 : 5.45;
  if (!sit) f.add(loft([-1, -0.8, 0.8, 1].map((t, i) => pleats(up(by + wide * t), (bx + (i % 3 ? 0.25 : 0)) * s, (bz + (i % 3 ? 0.25 : 0)) * s, X(0, by), oz, wide > 1 ? 0.012 : 0, 11)), [false, false]), beltColor, { soft: 40, of: wide > 1 ? 'pano' : 'couro' });
  if (dress.metal && !woman) {
    if (!sit) f.box(0.5 * s, 1.7 * s, 1.9 * s, X(bx + 0.25, by), up(by) - 0.85 * s, oz, dress.metal, { soft: 20 });
    if (kind === 'linho' || kind === 'laco') for (let i = 0; i < 6; i++) for (const side of dress.open ? [0.35] : [0]) f.ball(X(4.35 + (i > 3 ? -0.35 : 0) - (i < 1 ? 0.25 : 0), 30 + i * 1.7), up(30 + i * 1.7), Z(side), 0.3 * s, 0.36 * s, 0.36 * s, dress.metal);
  }
  if (dress.suspenders && !woman) for (const k of [1, -1]) f.limb(([[3.9, 27, 2.7], [4.6, 32, 2.5], [4.4, 36.5, 2.4], [2.2, 40.4, 2.6], [-1.6, 40.6, 2.6], [-4.3, 36, 1.8], [-4, 29, 0.8]] as V3[]).map(([x, y, z]) => [X(x, y), up(y), Z(z * k), 0.55 * s, 0.2 * s]), 3, dress.suspenders, { of: 'couro' });
  if (dress.suspenders && !woman) f.box(0.4 * s, 1.1 * s, 5 * s, X(4.55, 33.6), up(33), oz, dress.suspenders, { of: 'couro' });

  });

  // ---- pescoço e gola
  const hx = X(0.9, 45.8), headY = up(45.9);
  f.limb([[X(-0.1, 40), up(39.5), oz, 1.9 * s, 1.9 * s], [X(0.2, 42), up(42), oz, 1.7 * s, 1.75 * s], [hx - 0.7 * s, headY - 2.2 * s, oz, 1.75 * s, 1.9 * s]], 7, skin, { of: 'pele' });
  const ringed = (r: [number, number, number, number][], c: Paint, fold = 0, of: 'pano' | 'la' = 'pano') => f.add(loft([...r].reverse().map(([y, rx, rz, x]) => pleats(up(y), rx * s, rz * s, X(x, y), oz, fold, 12)), [false, false]), c, { soft: 60, of });
  if (kind === 'linho') ringed([[42.6, 2.1, 2.3, 0.4], [42.1, 2.6, 2.9, 0.4], [40.9, 3.8, 4.8, 0.4], [38.8, 4.75, 6.1, 0.5], [38.4, 4.7, 6, 0.5]], dress.neckColor, 0.012);
  else if (kind === 'colar') for (let i = 0; i < 4; i++) ringed([[41.7 - i * 0.95, 2.6 + i * 0.75, 3.2 + i * 0.95, 0.25], [40.8 - i * 0.95, 3.3 + i * 0.62, 4.1 + i * 0.8, 0.25]], ['#c9a14a', dress.neckColor, '#b5452f', '#2b4a7a'][i], 0.008);
  else if (kind === 'pele') ringed([[42.8, 2.6, 2.9, 0], [42.9, 3.6, 4, 0], [41.4, 4.7, 5.9, 0], [39.2, 5, 6.7, 0], [38.2, 4.5, 6.2, 0]], dress.neckColor, 0.035, 'la');
  else if (kind === 'lenco') { ringed([[42.9, 2.1, 2.3, 0.4], [42.2, 2.9, 3.1, 0.5], [41, 3.3, 3.8, 0.5], [40.4, 3, 3.6, 0.4]], dress.neckColor, 0.03); f.limb([[X(3.2, 41), up(41), oz, 0.9 * s, 0.7 * s], [X(4.4, 38.5), up(38.8), Z(0.5), 1.1 * s, 0.35 * s], [X(4.7, 36), up(36.2), Z(0.9), 0.3 * s, 0.15 * s]], 4, dress.neckColor, { of: 'pano' }); }
  else if (kind === 'laco') { ringed([[43, 2, 2.1, 0.4], [42.3, 2.5, 2.7, 0.4], [41.2, 2.8, 3.2, 0.4]], dress.neckColor, 0.02); for (const k of [1, -1]) f.limb([[X(3.1, 41), up(41.2), oz, 0.4 * s, 0.4 * s], [X(3.9, 40), up(40.4), Z(1.4 * k), 0.8 * s, 0.5 * s], [X(4.2, 38), up(38.2), Z(1.7 * k), 0.4 * s, 0.2 * s]], 4, dress.neckColor, { of: 'pano' }); }
  else if (kind === 'lisa') ringed([[42.7, 2.05, 2.3, 0.35], [42, 2.7, 3.1, 0.3], [41.3, 3, 3.9, 0.2]], dress.neckColor, 0);

  // ---- braços
  const rest: [V3, V3] = [[1.4, 14.8, 7.5], [1.4, 14.8, -7.5]];
  (hands ?? rest).forEach((h, i) => {
    const k = i ? -1 : 1, sh: V3 = [X(0, 39), up(39), Z(k * 5.7)];
    const end: V3 = [X(h[0], tall(h[1])), hy(h[1]), Z(h[2])], at = add(end, [ox, oy, oz], 0);
    // Cotovelo: os dois ossos têm tamanho fixo, e o que sobra da distância vira a dobra, para trás e para fora.
    const reach: V3 = [at[0] - sh[0], at[1] - sh[1], at[2] - sh[2]], len = Math.hypot(...reach), bone = Math.max(9.7 * s * (upright ? 1 : 0.86), len * 0.52), off = Math.sqrt(Math.max(0, bone * bone - (len / 2) ** 2));
    const dir = unit(reach), pole = unit(add([-0.75, -0.6, k * 0.45], dir, -(-0.75 * dir[0] - 0.6 * dir[1] + k * 0.45 * dir[2])));
    const el = add(add(sh, reach, 0.5), pole, off), fore: V3 = [at[0] - el[0], at[1] - el[1], at[2] - el[2]], fd = unit(fore), wrist = add(at, fd, -2 * s);
    const loose = !hands || (h[1] <= 17.5 && Math.abs(h[2]) >= 9);
    const swing = (fn: () => void) => (loose ? part('arm', ox, sh[1], ramp(el[1], 1.4), k, hands || oz ? 0.02 : 0, fn) : fn());
    swing(() => {
      const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const R = (p: V3, r: number): [number, number, number, number, number] => [...p, r * s, r * s];
      const [c, t] = dress.vest && !shirt ? inTone(main) : inTone(main);
      f.limb([R(mix(el, wrist, -0.05), 1.4), R(mix(el, wrist, 0.3), 1.45), R(mix(el, wrist, 0.75), 1), R(wrist, 0.85)], 5, skin, { of: 'pele' });
      if (dress.sleeve === 'curta') {
        f.limb([R(sh, 2.4), R(mix(sh, el, 0.5), 1.85), R(el, 1.45)], 6, skin, { of: 'pele' });
        f.limb([R(add(sh, [0, 0.9 * s, -k * 1.2 * s]), 1.5), R(sh, 2.75), R(mix(sh, el, 0.3), 2.7), R(mix(sh, el, 0.55), 2.75)], 7, c, { tint: t, of: 'pano' });
      } else {
        const puff = dress.sleeve === 'larga' ? 1.35 : dress.sleeve === 'dobrada' ? 1.12 : 1;
        f.limb([R(add(sh, [0, 0.9 * s, -k * 1.2 * s]), 1.5), R(sh, 2.75), R(mix(sh, el, 0.4), 2.35 * puff), R(mix(sh, el, 0.62), 2.1 * puff), R(mix(sh, el, 0.78), 2.25 * puff), R(mix(sh, el, 0.92), 1.95 * puff), R(mix(el, wrist, 0.08), 2.1 * puff)], 7, c, { tint: t, of: 'pano' });
        if (dress.sleeve === 'dobrada') f.limb([R(mix(el, wrist, -0.02), 2.3), R(mix(el, wrist, 0.06), 2.6), R(mix(el, wrist, 0.2), 2.5), R(mix(el, wrist, 0.24), 2)], 7, c, { tint: t, of: 'pano', grad: [0.9, 0.95, 0, 1] });
        else f.limb([R(mix(el, wrist, 0.02), 2.05 * puff), R(mix(el, wrist, 0.35), 1.9 * puff), R(mix(el, wrist, 0.6), 1.6 * puff * puff), R(mix(el, wrist, dress.sleeve === 'larga' ? 0.72 : 0.92), 1.35 * puff * puff)], 7, c, { tint: t, of: 'pano' });
        if (dress.cuff && dress.sleeve === 'longa') f.limb([R(mix(el, wrist, 0.72), 1.7), R(mix(el, wrist, 0.76), 1.95), R(mix(el, wrist, 0.96), 1.7), R(mix(el, wrist, 0.98), 1.2)], 7, dress.cuff, { of: 'pano' });
      }
      hand(f, wrist, fore, k, !!hands, skin, s);
    });
  });

  const top = () => void f.whole(() => head(f, folk, { skin, hair, beard: !woman && dress.beards[v], woman }, hx, headY, oz, s * (upright ? 1 : 0.95)));
  if (!oz && !(hands && hands[0][1] > 40)) f.human('head', X(0.2, 42), up(42), 0, top);
  else top();
  f.lift = was;
  return f;
}

/** Só a cabeça, para as figuras de pose própria (a lavadeira, quem planta o arroz). */
export function headNear(f: Figure, folk: Folk, x: number, y: number, z: number, s: number, woman: boolean) {
  const dress = DRESS[folk.dress ?? PLAIN], v = Figure.variant % 4, was = f.lift;
  f.lift = null;
  head(f, folk, { skin: folk.skin, hair: dress.hair[v % dress.hair.length], beard: !woman && dress.beards[v], woman }, x, y, z, s);
  f.lift = was;
}

/** Capa de lã aberta na frente, dos ombros até `hem` (altura da miniatura), com as pregas que o corpo abre. */
export function capeNear(f: Figure, color: string, hem = 19) {
  const v: number[] = [], rows = rounded([[42.4, 2.6, 2.7], [41, 3.7, 5], [38.6, 4.9, 7.1], [33, 5.6, 7.7], [tall(hem) + (33 - tall(hem)) * 0.45, 6.2, 8.1], [tall(hem), 7, 8.8]], 2), n = 34, was = f.lift;
  const P = ([y, rx, rz]: number[], j: number, i: number, o = 0): V3 => {
    const a = 0.62 + (j / n) * (Math.PI * 2 - 1.24), k = 1 + (i / rows.length) * 0.075 * Math.sin(a * 11) - o;
    return [-0.5 + Math.cos(a) * rx * k, y, Math.sin(a) * rz * k];
  };
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < n; j++) for (const o of [0, 0.03]) {
    const a = P(rows[i], j, i, o), b = P(rows[i], j + 1, i, o), c = P(rows[i + 1], j + 1, i + 1, o), d = P(rows[i + 1], j, i + 1, o);
    if (o) v.push(...a, ...b, ...c, ...a, ...c, ...d);
    else v.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  f.lift = null;
  f.worn(0, 24.5, 39, false, () => f.add(g, color, { of: 'la', soft: 65, grad: [0.78, 1.05, tall(hem), 41] }));
  f.lift = was;
}
