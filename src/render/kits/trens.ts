import * as THREE from 'three/webgpu';
import type { TrainStyle } from '../../themes/types';
import { loft, secY, type V3 } from './escultura';
import { Figure, type Detail, type Paint } from './figura';
import { person, type Folk } from './gente';
import type { KPart, Prims } from './inverno';
import { arch, box, cut, foot, houseX, leaf, pane, post, rect, roofX, XY, XZ, ZY, type P2 } from './recorte';
import { bogies, drum, ROLL, roof, TRAIN_SCALE } from './veiculos';

// O trem de cada ferrovia que chega (`Theme.railway`). Mesmas convenções de `veiculos.ts`: medidas em milésimos, frente em +x, topo do trilho
// em y = 0, escala `TRAIN_SCALE` no jogo e bitola `RAIL_GAUGE` (o meio das rodas em z = ±16,4). Três composições de época: a Baldwin da
// Oeste de Minas, a locomotiva-tênder da linha de Nice a Digne e a "American" da Nova Inglaterra. O tênder vai no kit da locomotiva.
// Roda motriz tem peso 1 (o raio dela é o `roll` do estilo); roda miúda tem a METADE do raio e peso 2, para não patinar.

export type TrainPart = 'head' | 'car' | 'load';
export interface TrainLook { colors: readonly [string, string, string]; folk: Folk }
interface TrainSpec {
  /** Raio, em unidades do jogo, da roda de peso 1 da locomotiva e dos carros: quem anda `d` gira `d / raio`. */
  roll: number;
  coach: number;
  /** A que distância da origem da locomotiva vai cada carro, em unidades do jogo; o último é o de carga. */
  cars: readonly number[];
  /** Boca da chaminé (x, y), em unidades do jogo. */
  stack: readonly [number, number];
}

const u = (x: number) => (x * TRAIN_SCALE) / 1000;
/** Raio das rodas motrizes de cada estilo, em milésimos. */
const DRIVER: Record<TrainStyle, number> = { mineira: 9.5, pinhas: 10, ianque: 11.5 };
export const TRAINS: Record<TrainStyle, TrainSpec> = {
  mineira: { roll: u(DRIVER.mineira), coach: ROLL.coach, cars: [u(87), u(159)], stack: [u(28), u(62)] },
  pinhas: { roll: u(DRIVER.pinhas), coach: ROLL.coach, cars: [u(76), u(141)], stack: [u(27), u(60)] },
  ianque: { roll: u(DRIVER.ianque), coach: ROLL.coach, cars: [u(90), u(166)], stack: [u(27), u(68)] },
};

// ---------------------------------------------------------------- ajudantes

const BLACK = '#26241f', IRON = '#43464a', STEEL = '#9aa0a5', BRASS = '#d7aa4a', LAMP = '#ffd98a', PANE = '#ffe2a8', VARNISH = '#8a5630', PLANK = '#a9784a', DARK = '#33261c', CREAM = '#efe3c4', CUT = '#e2bd86', BARK = '#6e4b31';

/** Face de um lado só, virada para `to`: janela, filete e almofada, sem pagar o avesso. */
function face(f: Figure, pts: V3[], to: V3, paint: Paint, o: { glow?: number } = {}) {
  const [a, b, c] = pts;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
  const flip = (uy * wz - uz * wy) * to[0] + (uz * wx - ux * wz) * to[1] + (ux * wy - uy * wx) * to[2] < 0;
  const v: number[] = [];
  for (let i = 1; i + 1 < pts.length; i++) v.push(...pts[0], ...pts[flip ? i + 1 : i], ...pts[flip ? i : i + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  f.add(g, paint, o);
}
/** Polígono (x, y) nas duas laterais, em z = ±`z`. */
const sides = (f: Figure, pts: P2[], z: number, paint: Paint, o?: { glow?: number }) => {
  for (const s of [1, -1]) face(f, pts.map(([x, y]): V3 => [x, y, s * z]), [0, 0, s], paint, o);
};
/** Polígono (z, y) numa ponta, em `x`, virado para `e`. */
const end = (f: Figure, pts: P2[], x: number, e: number, paint: Paint, o?: { glow?: number }) => face(f, pts.map(([z, y]): V3 => [x, y, z]), [e, 0, 0], paint, o);
/** Retângulo com o alto em arco pleno (janela, porta); com `n` 0, o vão reto. */
const arched = (cx: number, y: number, w: number, h: number, n: number): P2[] => (n ? [[cx - w / 2, y], [cx + w / 2, y], ...arch(cx, w / 2, y + h - w / 2, n)] : rect(cx, y, w, h));
/** Filete: moldura fina pintada nas laterais. */
function lining(f: Figure, x0: number, x1: number, y0: number, y1: number, z: number, c: string, t = 0.7) {
  sides(f, [[x0, y0], [x1, y0], [x1, y0 + t], [x0, y0 + t]], z, c);
  sides(f, [[x0, y1 - t], [x1, y1 - t], [x1, y1], [x0, y1]], z, c);
  for (const x of [x0, x1 - t]) sides(f, [[x, y0 + t], [x + t, y0 + t], [x + t, y1 - t], [x, y1 - t]], z, c);
}
/** Peça torneada em pé: `[y, raio]` de baixo para cima. */
function turned(f: Figure, x: number, z: number, profile: P2[], n: number, paint: Paint, soft = 50) {
  // De longe bastam o pé, o colo, o bojo e o topo.
  const last = profile.length - 1, wide = profile.reduce((m, p, i) => (p[1] > profile[m][1] ? i : m), 0);
  const keep = f.far && last > 3 ? profile.filter((_, i) => i === 0 || i === 2 || i === wide || i === last) : profile;
  return f.column(keep.map(([y, r]) => [y, r, r, x]), n, paint, { soft }, z);
}
/** Anel de latão em volta da caldeira. */
const band = (f: Figure, x: number, y: number, r: number, n: number, w = 1.1, c = BRASS) => f.add(new THREE.CylinderGeometry(r, r, w, n, 1, true).rotateZ(-Math.PI / 2).translate(x, y, 0), c, { soft: 40 });
/** Roda miúda (guia, tênder): meio raio da motriz, peso 2, disco com o cubo. De longe o par é um cilindro só. */
function smallWheel(f: Figure, x: number, r: number, c: string, hub: string) {
  f.at(x, r, 0, 2, () => {
    // Fora de perto o par é um cilindro só: de lado o disco é o mesmo, pela metade dos triângulos.
    if (!f.near) {
      f.add(new THREE.CylinderGeometry(r, r, 35.4, f.pick(5, 7, 7)).rotateX(Math.PI / 2).translate(x, r, 0), c, { soft: 40 });
      if (!f.far) for (const s of [1, -1]) face(f, [[x - r * 0.62, r, s * 17.9], [x, r - r * 0.3, s * 17.9], [x + r * 0.62, r, s * 17.9], [x, r + r * 0.3, s * 17.9]], [0, 0, s], hub);
      return;
    }
    const n = 7;
    for (const s of [1, -1]) {
      const z = s * 16.4;
      f.add(new THREE.CylinderGeometry(r, r, 2.6, n).rotateX(Math.PI / 2).translate(x, r, z), c, { soft: 40 });
      face(f, [[x - r * 0.62, r, z + s * 1.5], [x, r - r * 0.22, z + s * 1.5], [x + r * 0.62, r, z + s * 1.5], [x, r + r * 0.22, z + s * 1.5]], [0, 0, s], hub);
      face(f, [[x, r - r * 0.62, z + s * 1.55], [x + r * 0.22, r, z + s * 1.55], [x, r + r * 0.62, z + s * 1.55], [x - r * 0.22, r, z + s * 1.55]], [0, 0, s], hub);
    }
  });
}
/** A motriz de perto: aro de dez lados e raios de um lado só (o avesso ninguém vê), por dois terços da `Figure.wheel`. */
function spoked(f: Figure, x: number, r: number, s: number, rim: string, spoke: string) {
  f.at(x, r, 0, 1, () => {
    const n = 10, ri = r * 0.76, zo = s * 17.9, zi = s * 14.9;
    const P = (rr: number, i: number, z: number): V3 => [x + Math.cos((i / n) * Math.PI * 2) * rr, r + Math.sin((i / n) * Math.PI * 2) * rr, z];
    for (let i = 0; i < n; i++) {
      const c = Math.cos(((i + 0.5) / n) * Math.PI * 2), k = Math.sin(((i + 0.5) / n) * Math.PI * 2);
      face(f, [P(r, i, zi), P(r, i + 1, zi), P(r, i + 1, zo), P(r, i, zo)], [c, k, 0], rim);
      face(f, [P(ri, i, zo), P(r, i, zo), P(r, i + 1, zo), P(ri, i + 1, zo)], [0, 0, s], rim);
      face(f, [P(ri, i, zi), P(ri, i + 1, zi), P(ri, i + 1, zo), P(ri, i, zo)], [-c, -k, 0], rim);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.2, c = Math.cos(a), k = Math.sin(a), t = r * 0.09;
      face(f, [[x - k * t, r + c * t, s * 16.6], [x + k * t, r - c * t, s * 16.6], [x + c * ri + k * t, r + k * ri - c * t, s * 16.6], [x + c * ri - k * t, r + k * ri + c * t, s * 16.6]], [0, 0, s], spoke);
    }
    f.add(new THREE.CylinderGeometry(r * 0.2, r * 0.24, 4, 5).rotateX((s * Math.PI) / 2).translate(x, r, s * 17), spoke);
  });
}
/** Rodas motrizes com a biela de acoplamento; os dois lados defasados em um quarto de volta. */
function drivers(f: Figure, xs: number[], r: number, rim: string, spoke: string) {
  if (f.far) {
    for (const x of xs) f.at(x, r, 0, 1, () => f.add(new THREE.CylinderGeometry(r, r, 35.8, 6).rotateX(Math.PI / 2).translate(x, r, 0), rim));
    return;
  }
  for (const s of [1, -1]) {
    for (const x of xs) {
      if (f.near) spoked(f, x, r, s, rim, spoke); else f.wheel(x, r, s * 16.4, r, 3, rim, spoke, 6);
      // Contrapeso entre os raios.
      f.at(x, r, 0, 1, () => face(f, [[x - r * 0.55, r - r * 0.42, s * 17], [x, r - r * 0.74, s * 17], [x + r * 0.55, r - r * 0.42, s * 17], [x, r - r * 0.3, s * 17]], [0, 0, s], spoke));
    }
    const a = s > 0 ? 0.6 : 0.6 + Math.PI / 2, rx = Math.cos(a) * r * 0.45, ry = Math.sin(a) * r * 0.45;
    f.crank(rx, ry, () => {
      const x0 = Math.min(...xs), x1 = Math.max(...xs);
      f.box(x1 - x0 + 3, 1.9, 1, (x0 + x1) / 2 + rx, r - 0.95 + ry, s * 19.2, STEEL);
      if (f.near) for (const x of xs) f.add(new THREE.CylinderGeometry(1.5, 1.5, 1.6, 5).rotateX(Math.PI / 2).translate(x + rx, r + ry, s * 19.6), BRASS);
    });
  }
}
/** Os cilindros ao lado da caixa de fumaça, com a haste que vai até a primeira roda motriz. */
function cylinders(f: Figure, x: number, y: number, to: number, ty: number, r: number, body: string, cap: string) {
  for (const s of [1, -1]) {
    if (f.far) { f.box(11, r * 2, r * 1.7, x, y - r, s * 15.4, body); continue; }
    const n = f.pick(5, 5, 6);
    f.add(drum(r, r, 10, x, y, n, s * 16), body, { soft: 40 });
    for (const e of f.near ? [1, -1] : [1]) f.add(drum(r * 1.08, r * 1.08, 1.2, x + e * 5, y, n, s * 16), cap, { soft: 30 });
    f.rod([x - 5, y, s * 17.8], [to, ty, s * 18.6], 0.7, STEEL);
    f.box(3, 3, 4.6, x, y - 0.5, s * 12.4, IRON);
  }
}
/** Lenha rachada empilhada atravessada no tênder, com o corte claro nas pontas. */
function firewood(f: Figure, x0: number, x1: number, y: number, hw: number) {
  if (f.far) {
    f.box(x1 - x0, 6, hw * 2, (x0 + x1) / 2, y, 0, BARK);
    sides(f, [[x0, y], [x1, y], [x1 - 2, y + 6], [x0 + 2, y + 6]], hw + 0.1, CUT);
    return;
  }
  const r = f.near ? 2.4 : 3, cols = Math.floor((x1 - x0) / (r * 2)), n = f.pick(4, 4, 5);
  for (let j = 0; j < f.pick(0, 2, 3); j++) for (let i = 0; i < cols - j; i++) {
    const x = x0 + r + i * r * 2 + j * r * 1.1, len = hw * 2 - ((i * 7 + j * 3) % 4), z = ((i + j * 2) % 3) - 1, yy = y + r * 0.9 + j * r * 1.7;
    f.add(new THREE.CylinderGeometry(r, r, len, n, 1, true).rotateX(Math.PI / 2).translate(x, yy, z), (i + j) % 3 ? BARK : '#85603f', { soft: 30 });
    for (const s of [1, -1]) f.add(new THREE.CircleGeometry(r, n).rotateY(s > 0 ? 0 : Math.PI).translate(x, yy, z + (s * len) / 2), (i + j) % 2 ? CUT : '#cfa670');
  }
}
/** Lateral de cabine com os vãos recortados de verdade, por fora e por dentro. */
function cabSides(f: Figure, outline: P2[], holes: P2[][], z: number, out: string, inner: string) {
  const all = [...outline, ...holes.flat()];
  const v2 = (p: P2[]) => p.map(([x, y]) => new THREE.Vector2(x, y));
  const tris = THREE.ShapeUtils.triangulateShape(v2(outline), holes.map(v2));
  for (const s of [1, -1]) for (const [zz, to, c] of [[z, s, out], [z - 1, -s, inner]] as const) for (const t of tris) face(f, t.map((i): V3 => [all[i][0], all[i][1], s * zz]), [0, 0, to], c);
}
/** Gancho e haste de engate nas pontas, onde um carro toca o outro. */
const coupler = (f: Figure, x: number, e: number, y = 11.5) => f.box(Math.abs(e) * 4, 1.6, 2.4, x + e * 2, y, 0, IRON);
/** Limpa-trilhos de ripas em cunha, da trave até rente ao trilho. */
function cowcatcher(f: Figure, x: number, tip: number, y: number, hw: number, c: string, edge: string) {
  if (f.far) {
    for (const s of [1, -1]) face(f, [[x, y, s * hw], [tip, 1.4, 0], [x, 1.4, s * hw]], [1, 0.6, s], c);
    face(f, [[x, y, hw], [tip, 1.4, 0], [x, y, -hw]], [1, 1, 0], c);
    return;
  }
  const n = f.pick(0, 2, 5);
  for (const s of [1, -1]) {
    // Ripas do alto da trave até a soleira em V.
    for (let i = 0; i < n; i++) {
      const k = i / n, z = s * hw * (1 - k);
      f.rod([x + k * 1.5, y, z * 0.92], [x + (tip - x) * (0.25 + 0.75 * k), 1.8, z], 0.75, c);
    }
    f.rod([x, 2, s * hw], [tip, 1.8, 0], 1.1, edge);
  }
  f.rod([x + 1.5, y, 0], [tip, 1.8, 0], 1.2, edge);
}
/** Farol de caixa na prateleira: corpo, chapéu e a lente que acende. */
function headlamp(f: Figure, x: number, y: number, w: number, h: number, body: string) {
  f.box(w, h, w, x, y, 0, body);
  end(f, [[-w * 0.36, y + h * 0.14], [w * 0.36, y + h * 0.14], [w * 0.36, y + h * 0.86], [-w * 0.36, y + h * 0.86]], x + w / 2 + 0.25, 1, LAMP, { glow: 1 });
  if (f.far) return;
  end(f, [[-w * 0.46, y + h * 0.04], [w * 0.46, y + h * 0.04], [w * 0.46, y + h * 0.96], [-w * 0.46, y + h * 0.96]], x + w / 2 + 0.12, 1, BRASS);
  sides(f, [[x - w * 0.28, y + h * 0.25], [x + w * 0.28, y + h * 0.25], [x + w * 0.28, y + h * 0.75], [x - w * 0.28, y + h * 0.75]], w / 2 + 0.15, PANE, { glow: 1 });
  f.add(new THREE.ConeGeometry(w * 0.8, h * 0.34, 4, 1, true).rotateY(Math.PI / 4).translate(x, y + h + h * 0.17, 0), BRASS);
  turned(f, x, 0, [[y + h + h * 0.2, w * 0.16], [y + h + h * 0.55, w * 0.2]], f.pick(3, 4, 6), BLACK);
}
/** Sino de latão pendurado no cavalete. */
function bell(f: Figure, x: number, y: number) {
  if (f.far) return;
  turned(f, x, 0, [[y + 2.2, 3], [y + 3.4, 2.4], [y + 6.2, 1.8], [y + 7, 0.3]], f.pick(3, 6, 8), BRASS, 70);
  if (!f.near) { f.box(1.2, 9, 1.2, x, y - 1, 0, IRON); return; }
  for (const s of [1, -1]) f.rod([x, y - 1, s * 4], [x, y + 8, s * 2.8], 0.55, IRON);
  f.rod([x, y + 7.8, -3], [x, y + 7.8, 3], 0.55, IRON);
}

/** O maquinista: inteiro de perto; na vista de jogo só o busto, que é o que aparece no vão da cabine. */
function driver(f: Figure, folk: Folk, x: number, oy: number, z: number, s: number, shirt: string) {
  if (f.far) return;
  if (f.near) { person(f, folk, { hands: [[10, 27, 6], [10, 27, -6]] }, x, oy, z, s, shirt); return; }
  f.column([[oy + 18 * s, 4.6 * s, 6 * s, x], [oy + 31 * s, 5.6 * s, 7.4 * s, x], [oy + 36 * s, 2 * s, 2.4 * s, x]], 5, shirt, { soft: 55 }, z);
  f.ball(x + s, oy + 42 * s, z, 5.7 * s, 6 * s, 5.4 * s, folk.skin);
  turned(f, x + s, z, [[oy + 45 * s, 6 * s], [oy + 49 * s, 4 * s]], 5, folk.hatColor);
}

// ---------------------------------------------------------------- locomotivas

/** Baldwin 4-4-0 de bitola estreita: baixa, a lenha, chaminé em cone invertido e farol de querosene na frente dela. */
function baldwin(f: Figure, main: string, det: string, folk: Folk) {
  const n = f.pick(6, 7, 9), R = DRIVER.mineira, y = 27;
  // Longarinas, caldeira verde cintada de latão e caixa de fumaça preta.
  f.box(64, 3.4, 22, 5, 13, 0, BLACK);
  f.add(drum(8.6, 8.6, 33, 7.5, y, n), main, { soft: 40, grad: [0.75, 1.18, y - 9, y + 9] });
  f.add(drum(9.2, 9.2, 12, 30, y, n), BLACK, { soft: 40 });
  if (!f.far) {
    for (const x of [-4, 8, 23.8]) band(f, x, y, x > 20 ? 9.45 : 8.85, n);
    f.add(drum(7.4, 6.2, 1.4, 36.6, y, n), IRON, { soft: 30 });
    f.add(drum(1.6, 1, 1.4, 37.8, y, 5), BRASS);
    f.box(9, 7, 12, 29, 16, 0, BLACK);
  }
  // Passadiço com a beirada vermelha.
  if (!f.far) for (const s of [1, -1]) {
    f.box(38, 1.2, 4.6, 12, 19.4, s * 11.6, IRON);
    sides(f, [[-7, 18.6], [31, 18.6], [31, 20.4], [-7, 20.4]], 14, det);
    f.rod([-6, 33, s * 9.4], [34, 33, s * 9.6], 0.45, BRASS);
  }
  // Chaminé: cano fino que abre num cone invertido até a boca, com a tela e a tampa.
  turned(f, 28, 0, [[35, 3.6], [38, 2.7], [43, 2.6], [56, 6.8], [58, 7.2], [59.4, 5.4], [61.6, 2.8]], f.pick(5, 6, 9), BLACK, 35);
  if (!f.far) band2(f, 28, 56.2, 7.25, 1.6, f.pick(5, 6, 9), BRASS);
  // Farol na prateleira, à frente da chaminé.
  f.box(9, 1.4, 9, 37.6, 35.6, 0, IRON);
  if (!f.far) for (const s of [1, -1]) f.rod([36.6, 31, s * 3], [41.4, 36, s * 3.6], 0.6, IRON);
  headlamp(f, 37.8, 37, 7.4, 7.4, det);
  // Areeiro, sino e o domo de latão.
  turned(f, 18.5, 0, [[34, 4.6], [36.4, 3.6], [40, 3.5], [41, 4.2], [43, 2.6], [43.8, 0.8]], f.pick(4, 6, 8), main, 60);
  bell(f, 9.5, 35.5);
  turned(f, -0.5, 0, [[34, 6.2], [36, 4.4], [42, 4.2], [43, 5], [46.5, 3.6], [48.4, 1.2], [50, 0.7]], f.pick(5, 6, 9), BRASS, 60);
  // Cabine de madeira com duas janelas em arco por lado e o teto abaulado.
  const x0 = -24, x1 = -6, y0 = 16, top = 44;
  if (f.far) {
    f.box(x1 - x0, top - y0, 29, (x0 + x1) / 2, y0, 0, main);
    sides(f, [[x0 + 3, 31], [x1 - 3, 31], [x1 - 3, 40], [x0 + 3, 40]], 14.7, PANE, { glow: 1 });
  } else {
    const k = f.pick(0, 3, 6);
    cabSides(f, [[x0, y0], [x1, y0], [x1, top], [x0, top]], [arched(-19.6, 30, 6.8, 11.6, k), arched(-10.6, 30, 6.8, 11.6, k)], 14.6, main, VARNISH);
    // Frente da cabine, com os óculos, e o peitoril de madeira.
    f.box(1.2, top - y0, 28, x1 - 0.6, y0, 0, main);
    for (const s of [1, -1]) {
      end(f, arched(s * 10.6, 34, 4.4, 6.4, k), x1 + 0.15, 1, PANE, { glow: 1 });
      f.box(18.6, 1, 1.4, -15, 29, s * 14.8, VARNISH);
    }
    f.box(1.2, 13, 28, x0 + 0.6, y0, 0, main);
    f.box(18, 1, 28, -15, y0, 0, VARNISH);
    lining(f, x0 + 2, x1 - 2, y0 + 2.4, 27.6, 14.75, det, 0.8);
    if (f.near) lining(f, x0 + 3.6, x1 - 3.6, y0 + 4, 26, 14.8, BRASS, 0.45);
  }
  roof(f, x0 - 3, x1 + 2, top, 4.2, 17, det);
  driver(f, { ...folk, hat: 'straw', hatColor: '#d9bd77' }, -17, 4.6, 6.6, 0.78, '#4a6a8a');
  // Cinzeiro da fornalha, sob a cabine.
  f.box(16, 8, 29, -15, 6.4, 0, BLACK);
  // Trave vermelha, limpa-trilhos de ripas e os cilindros.
  f.box(3.4, 5, 30, 37.6, 10.4, 0, det);
  cowcatcher(f, 38.6, 49, 11, 15, det, IRON);
  cylinders(f, 29, 14.6, 8, R, 3.6, BLACK, BRASS);
  drivers(f, [8, -13.5], R, '#8c2f22', det);
  for (const x of [34.4, 23.4]) smallWheel(f, x, R / 2, IRON, det);
  // Tênder curto de lenha.
  f.box(22, 3, 22, -38, 9.6, 0, BLACK);
  f.box(22, 11, 28, -38, 12.4, 0, main, { grad: [0.8, 1.1, 12, 24] });
  if (!f.far) {
    f.box(23.4, 1.4, 29.6, -38, 23.4, 0, det);
    lining(f, -47, -29, 14.4, 21.8, 14.15, BRASS, 0.55);
    coupler(f, -49, -0.5);
    f.box(4, 1.4, 8, -26, 13.6, 0, IRON);
  }
  firewood(f, -48.4, -28, 24, 12.4);
  for (const x of [-32.5, -44]) smallWheel(f, x, R / 2, IRON, det);
}

/** Anel curto, aberto, sobre uma peça em pé. */
const band2 = (f: Figure, x: number, y: number, r: number, h: number, n: number, c: string) => f.add(new THREE.CylinderGeometry(r, r, h, n, 1, true).translate(x, y + h / 2, 0), c, { soft: 40 });

/** Locomotiva-tênder da linha de Nice a Digne: tanques compridos de ombro redondo, chaminé reta, dois domos e cabine fechada. */
function tankLoco(f: Figure, main: string, black: string, folk: Folk) {
  const n = f.pick(6, 7, 9), R = DRIVER.pinhas, y = 30, red = '#a93a2c';
  f.box(70, 4, 24, -1, 14, 0, black);
  f.add(drum(9.6, 9.6, 34, 4, y, n), black, { soft: 40 });
  f.add(drum(10.2, 10.2, 13, 27.5, y, n), black, { soft: 40 });
  f.box(10, 9, 14, 28, 17, 0, black);
  if (!f.far) {
    band(f, 21.4, y, 10.4, n);
    f.add(drum(7.8, 6.6, 1.6, 34.6, y, n), IRON, { soft: 30 });
    band(f, 34.2, y, 8.2, n, 0.7);
    f.rod([35.8, y - 4, 0], [35.8, y + 4, 0], 0.5, BRASS);
    f.rod([35.8, y, -4], [35.8, y, 4], 0.5, BRASS);
  }
  // Chaminé reta e alta, com o aro de latão.
  turned(f, 27, 0, [[39, 5], [41.6, 3.5], [56, 3.3], [57, 4.4], [59.6, 4.4], [60, 2.8]], f.pick(5, 6, 9), black, 35);
  if (!f.far) band2(f, 27, 56.6, 4.65, 2, f.pick(5, 6, 9), BRASS);
  // Os dois domos de latão, o da frente menor.
  turned(f, 15.5, 0, [[38.4, 4.6], [40, 3.7], [44, 3.6], [46.4, 2.6], [47.4, 0.6]], f.pick(4, 6, 8), BRASS, 65);
  turned(f, 3, 0, [[38.4, 5.8], [40.4, 4.8], [45.6, 4.6], [49, 3.2], [50.6, 0.7]], f.pick(5, 6, 9), BRASS, 65);
  // Tanques laterais: perfil com o ombro redondo, filete amarelo e tampa de enchimento.
  const prof: P2[] = f.far ? [[-7.4, 18], [-7.4, 34], [-13, 36.6], [-18.4, 34], [-18.4, 18]] : [[-8, 18], [-8, 37], [-10.4, 39.4], [-15, 39.4], [-17.4, 38], [-18.4, 35.6], [-18.4, 18]];
  for (const s of [1, -1]) {
    f.add(cut(ZY, prof.map(([z, py]): P2 => [z * s, py]), -10, 23, { back: true }), main, { soft: 46, grad: [0.82, 1.12, 18, 39] });
    if (f.far) continue;
    if (s > 0) lining(f, -8, 21, 20.4, 33.6, 18.55, '#e0b84e', 0.6);
    turned(f, 14, s * 12.6, [[39, 2], [41, 2]], f.pick(4, 5, 7), BRASS);
    if (f.near) {
      f.box(33.4, 0.9, 0.7, 6.5, 18, s * 18.6, red);
      // Placa oval da companhia.
      face(f, Array.from({ length: 8 }, (_, i): V3 => [6.5 + Math.cos((i / 8) * Math.PI * 2) * 5, 27 + Math.sin((i / 8) * Math.PI * 2) * 2.6, s * 18.75]), [0, 0, s], BRASS);
    }
    f.rod([23, 34, s * 11], [33, 34, s * 11.2], 0.45, BRASS);
  }
  // Cabine fechada com janela larga de canto redondo e teto bem curvo, e o porta-carvão atrás.
  const x0 = -28, x1 = -10, top = 46;
  if (f.far) {
    f.box(18, 28, 34, -19, 18, 0, main);
    sides(f, [[-24, 35], [-13, 35], [-13, 43], [-24, 43]], 17.2, PANE, { glow: 1 });
  } else {
    const k = f.pick(0, 2, 4);
    const win: P2[] = [[-24.6, 33], [-13.4, 33], [-13.4, 40], ...Array.from({ length: k + 1 }, (_, i): P2 => { const a = (i / (k || 1)) * Math.PI; return [-19 + Math.cos(a) * 5.6, 40 + Math.sin(a) * 3]; }), [-24.6, 40]];
    cabSides(f, [[x0, 18], [x1, 18], [x1, top], [x0, top]], [win], 17.4, main, '#2b3a30');
    f.box(1.2, 28, 33, x1 - 0.6, 18, 0, main);
    for (const s of [1, -1]) {
      const m = f.pick(5, 6, 8);
      end(f, Array.from({ length: m }, (_, i): P2 => [s * 12 + Math.cos((i / m) * Math.PI * 2) * 2.8, 40 + Math.sin((i / m) * Math.PI * 2) * 2.8]), x1 + 0.15, 1, PANE, { glow: 1 });
    }
    lining(f, x0 + 2, x1 - 2, 20.4, 30.4, 17.55, '#e0b84e', 0.6);
    f.box(1.2, 14, 33, x0 + 0.6, 18, 0, main);
  }
  roof(f, x0 - 2.6, x1 + 2.6, top, 6.4, 19.4, black);
  if (!f.far) turned(f, -14, 0, [[top + 4.6, 1.4], [top + 9, 1.2], [top + 10, 2]], f.pick(3, 4, 6), BRASS);
  driver(f, { ...folk, hat: 'cap', hatColor: '#26304a' }, -20, 6.4, 9, 0.8, '#3f5672');
  f.box(17, 10, 29, -19, 5, 0, black);
  f.box(9, 17, 30, -32.4, 17, 0, main, { grad: [0.82, 1.08, 17, 34] });
  if (!f.far) {
    lining(f, -36, -29, 19.4, 31.6, 15.15, '#e0b84e', 0.6);
    for (const [x, z, r] of [[-32, 7, 4.2], [-33, -1, 4.8], [-31.6, -8, 3.8]]) f.ball(x, 34, z, r, r * 0.55, r, '#1a1916', {});
  }
  // Traves vermelhas, um tampão central, o engate e a lanterna baixa de cada ponta.
  for (const [x, e] of [[35, 1], [-37.6, -1]] as const) {
    f.box(2.8, 6, 32, x, 11.4, 0, red);
    if (f.far) continue;
    f.add(drum(1.6, 1.6, 3, x + e * 2.6, 15, f.pick(4, 5, 7)), IRON);
    f.add(drum(3.6, 3.6, 1.2, x + e * 4.4, 15, f.pick(5, 7, 9)), STEEL, { soft: 30 });
    coupler(f, x + e, e * 0.8, 11.4);
  }
  for (const s of [1, -1]) {
    f.add(drum(1.9, 2.3, 3, 36.6, 19.4, f.pick(4, 5, 7), s * 11.4), LAMP, { glow: 1 });
    if (!f.far) f.box(3, 2.4, 3, 36, 17, s * 11.4, black);
  }
  headlamp(f, 34.4, 41, 4.6, 4.8, black);
  if (!f.far) f.box(4, 2, 4, 33.4, 39.4, 0, black);
  cylinders(f, 27, 13.6, 14, R, 4, main, BRASS);
  drivers(f, [13, -9], R, '#1f2422', '#4f7f5c');
  smallWheel(f, -28.5, R / 2, black, '#4f7f5c');
  if (!f.far) for (const s of [1, -1]) f.rod([-28.5, R / 2, s * 15], [-24, 15, s * 12], 1.2, black);
}

/** "American" 4-4-0 de 1850: chaminé de balão, farol enorme, latão por toda parte, rodas vermelhas e o limpa-trilhos pontudo. */
function american(f: Figure, main: string, det: string, folk: Folk) {
  const n = f.pick(6, 7, 9), R = DRIVER.ianque, y = 29, gold = '#e3b54f';
  f.box(62, 3.2, 20, 6, 15, 0, BLACK);
  // Caldeira azul que engorda em cone na fornalha.
  f.add(drum(8.2, 8.2, 25, 12.5, y, n), main, { soft: 40, grad: [0.8, 1.25, y - 9, y + 9] });
  f.add(drum(10.4, 8.2, 8, -4, y + 1.1, n), main, { soft: 40, grad: [0.8, 1.25, y - 10, y + 11] });
  f.add(drum(9, 9, 11, 30, y, n), BLACK, { soft: 40 });
  if (!f.far) {
    for (const [x, r] of f.near ? [[0, 8.6], [10, 8.55], [19, 8.55], [25, 9.3]] : [[10, 8.55], [25, 9.3]]) band(f, x, y, r, n, 1.2);
    f.add(drum(7.4, 6, 1.4, 36.2, y, n), IRON, { soft: 30 });
    f.add(drum(2, 1, 1.6, 37.6, y, 6), BRASS);
    f.box(8, 8, 11, 29, 17.6, 0, BLACK);
    for (const s of [1, -1]) {
      f.rod([-8, 34, s * 11.4], [33, 33, s * 10.6], 0.55, gold);
      if (f.near) for (const x of [2, 16, 30]) f.rod([x, 32, s * 8], [x, 33.4, s * 10.9], 0.45, gold);
      // Tubo de alimentação e a bomba.
      if (f.near) f.rod([-6, 22, s * 10.6], [26, 20, s * 11.4], 0.7, BRASS);
    }
  }
  // Chaminé de balão: cano curto que incha num bulbo largo com a cinta de latão.
  turned(f, 27, 0, [[37, 4.4], [40, 3.4], [47, 3.8], [53, 9.4], [57.5, 11.4], [61.5, 10.4], [65, 5.4], [68, 4.4]], f.pick(6, 7, 9), BLACK, 45);
  if (!f.far) {
    band2(f, 27, 57, 11.55, 1.8, f.pick(6, 7, 9), gold);
    band2(f, 27, 66.4, 4.7, 1.4, f.pick(6, 7, 9), gold);
  }
  // Farol enorme na prateleira sobre ferro recurvado.
  f.box(11, 1.6, 13, 39.4, 35, 0, BLACK);
  if (!f.far) for (const s of [1, -1]) {
    f.rod([36, 26, s * 4], [39.6, 31, s * 5], 0.7, IRON);
    f.rod([39.6, 31, s * 5], [44, 35.4, s * 5.4], 0.7, IRON);
  }
  headlamp(f, 39.6, 36.6, 10.4, 10, det);
  // Areeiro, sino no arco e o domo canelado de latão sobre a fornalha.
  turned(f, 17.5, 0, [[36, 5], [38, 3.8], [42, 3.8], [43, 4.6], [45, 3], [46, 0.8]], f.pick(4, 6, 8), main, 60);
  bell(f, 8, 37);
  const flutes = f.pick(5, 6, 9);
  const ring = (py: number, r: number, k: number) => Array.from({ length: flutes }, (_, i): V3 => { const a = (i / flutes) * Math.PI * 2, rr = r * (f.near && i % 2 ? 1 - k : 1); return [-3.5 + Math.cos(a) * rr, py, -Math.sin(a) * rr]; });
  f.add(loft([ring(37.6, 6.4, 0), ring(40, 4.8, 0.14), ring(46.5, 4.8, 0.14), ring(47.6, 5.6, 0), ring(50.6, 4.2, 0), ring(52.4, 1.2, 0)], [false, true]), gold, { soft: f.near ? 24 : 60 });
  if (!f.far) turned(f, -3.5, 0, [[52, 0.9], [54, 1.7], [55.4, 0.5]], f.pick(3, 5, 7), BRASS);
  // Cabine de madeira envernizada com as almofadas azuis e três janelas em arco.
  const x0 = -27, x1 = -9, y0 = 20, top = 48;
  if (f.far) {
    f.box(18, top - y0, 31, -18, y0, 0, VARNISH);
    sides(f, [[-24, 35], [-12, 35], [-12, 44], [-24, 44]], 15.7, PANE, { glow: 1 });
    sides(f, [[-25, 22.4], [-11, 22.4], [-11, 31], [-25, 31]], 15.7, main);
  } else {
    const k = f.pick(0, 2, 5);
    cabSides(f, [[x0, y0], [x1, y0], [x1, top], [x0, top]], [arched(-23, 34, 5, 11, k), arched(-17, 34, 5, 11, k), arched(-11.8, 34, 3.6, 11, k)], 15.6, VARNISH, '#6b4426');
    sides(f, [[-25, 22.4], [-11, 22.4], [-11, 31.4], [-25, 31.4]], 15.7, main);
    lining(f, -24.4, -11.6, 23, 30.8, 15.8, gold, 0.55);
    f.box(1.2, top - y0, 30, x1 - 0.6, y0, 0, VARNISH);
    for (const s of [1, -1]) {
      end(f, arched(s * 11.4, 38, 4.4, 6.6, k), x1 + 0.15, 1, PANE, { glow: 1 });
      f.box(18.8, 1.2, 1.4, -18, 32.6, s * 15.8, det);
    }
    f.box(1.2, 13, 30, x0 + 0.6, y0, 0, VARNISH);
    f.box(18, 1, 30, -18, y0, 0, PLANK);
  }
  roof(f, x0 - 3.4, x1 + 2.4, top, 3.8, 18.6, det);
  if (f.near) roof(f, x0 - 1, x1, top + 2.6, 2.4, 12, '#5a2a22');
  driver(f, { ...folk, hat: 'cap', hatColor: '#2a2a30' }, -19, 7.6, 7.4, 0.8, '#8a3a30');
  f.box(14, 11, 29, -20, 6, 0, BLACK);
  // Trave, limpa-trilhos grande e os cilindros.
  f.box(3.4, 5.4, 31, 37, 12, 0, det);
  cowcatcher(f, 38, 52, 14, 15.6, det, gold);
  cylinders(f, 28.4, 16.4, 8, R, 4.2, main, gold);
  drivers(f, [8.6, -16], R, det, det);
  // Para-lamas de latão sobre as motrizes, à frente da cabine.
  if (!f.far) for (const s of [1, -1]) {
    const k = f.pick(0, 3, 5);
    for (let i = 0; i < k; i++) {
      const P = (j: number, z: number): V3 => { const a = (j / k) * Math.PI; return [8.6 + Math.cos(a) * 12.4, R + Math.sin(a) * 12.4, z]; };
      face(f, [P(i, s * 14.4), P(i + 1, s * 14.4), P(i + 1, s * 18), P(i, s * 18)], [Math.cos(((i + 0.5) / k) * Math.PI), Math.sin(((i + 0.5) / k) * Math.PI), 0], gold);
    }
  }
  for (const x of [34.6, 22.4]) smallWheel(f, x, R / 2, det, gold);
  // Tênder de lenha, com o filete dourado.
  f.box(21, 3, 22, -39.4, 11.2, 0, det);
  f.box(21, 12, 29, -39.4, 14, 0, main, { grad: [0.85, 1.2, 14, 27] });
  if (!f.far) {
    f.box(22.4, 1.6, 30.6, -39.4, 26, 0, det);
    lining(f, -48, -31, 16, 24, 14.65, gold, 0.7);
    if (f.near) lining(f, -45.4, -33.6, 18, 22, 14.7, gold, 0.45);
    coupler(f, -50, -0.4);
    f.box(5, 1.4, 8, -27.6, 16, 0, IRON);
  }
  firewood(f, -49.4, -30, 26.6, 12.8);
  for (const x of [-33, -45.6]) smallWheel(f, x, R / 2, det, gold);
}

// ---------------------------------------------------------------- carros de passageiros

/** Varandas das duas pontas: piso, guarda-corpo, balaústres, porta e engate. `x` é a ponta da caixa. */
function verandas(f: Figure, x: number, w: number, y: number, post_: string, door: string, roofY: number) {
  for (const e of [1, -1]) {
    f.box(7, 2, w * 2, e * (x + 3), y - 2, 0, DARK);
    coupler(f, e * (x + 6), e * 0.6);
    if (f.far) continue;
    end(f, [[-4, y], [4, y], [4, roofY - 4], [-4, roofY - 4]], e * (x + 0.2), e, door);
    end(f, arched(0, y + 11, 4.6, 8, f.pick(0, 2, 4)), e * (x + 0.35), e, PANE, { glow: 1 });
    for (const s of [1, -1]) {
      f.rod([e * (x + 5.8), y, s * (w - 1)], [e * (x + 5.8), roofY + 0.6, s * (w - 1)], 0.6, post_);
      f.rod([e * x, y + 9, s * (w - 1)], [e * (x + 5.8), y + 9, s * (w - 1)], 0.5, post_);
      f.rod([e * (x + 5.8), y + 9, s * (w - 1)], [e * (x + 5.8), y + 9, s * 4.6], 0.5, post_);
      if (f.near) for (const z of [w - 5, w - 9]) f.rod([e * (x + 5.8), y, s * z], [e * (x + 5.8), y + 9, s * z], 0.35, post_);
    }
  }
}

/** Oeste de Minas: caixa de madeira envernizada escura, fila de janelas estreitas em arco e teto com lanternim. */
function mineiraCoach(f: Figure, main: string) {
  const wood = main;
  f.box(58, 3, 24, 0, 11, 0, BLACK);
  f.box(54, 28, 30, 0, 14, 0, wood, { grad: [0.8, 1.12, 14, 42] });
  if (f.far) sides(f, [[-24, 27], [24, 27], [24, 37], [-24, 37]], 15.2, PANE, { glow: 1 });
  else {
    for (let i = 0; i < 8; i++) {
      const x = -22.4 + i * 6.4;
      sides(f, arched(x, 26, 4.8, 12.4, f.pick(0, 0, 4)), 15.15, f.near ? '#e0b268' : PANE, f.near ? {} : { glow: 1 });
      if (f.near) sides(f, arched(x, 27, 3.2, 10.4, 4), 15.3, PANE, { glow: 1 });
    }
    for (const s of [1, -1]) f.box(54.6, 1.2, 1, 0, 23.6, s * 15.2, '#c28a52');
    lining(f, -26, 26, 15.6, 22, 15.15, BRASS, 0.55);
    if (f.near) for (let i = 1; i < 8; i++) sides(f, [[-25.6 + i * 6.4, 16.2], [-25 + i * 6.4, 16.2], [-25 + i * 6.4, 21.4], [-25.6 + i * 6.4, 21.4]], 15.15, BRASS);
  }
  roof(f, -33.4, 33.4, 42, 4.6, 17.6, '#b9ab90');
  // Lanternim: a caixa estreita com os vidrinhos e o tetinho próprio.
  f.box(42, 4, 12, 0, 45.6, 0, wood);
  if (!f.far) for (let i = 0; i < 7; i++) sides(f, [[-19.4 + i * 5.8, 46.8], [-15.6 + i * 5.8, 46.8], [-15.6 + i * 5.8, 49], [-19.4 + i * 5.8, 49]], 6.15, PANE, { glow: 1 });
  roof(f, -23.6, 23.6, 49.6, 2.2, 8.2, '#b9ab90');
  verandas(f, 27, 15, 16, IRON, '#4a2a1c', 42);
  bogies(f);
}

/** Linha de Digne: carro curto, saia na cor do carro, alto creme, janelas largas e teto curvo. */
function pinhasCoach(f: Figure, main: string) {
  f.box(50, 3, 24, 0, 11, 0, BLACK);
  f.box(48, 13, 31, 0, 14, 0, main, { grad: [0.82, 1.08, 14, 27] });
  f.box(48, 15, 30.4, 0, 27, 0, CREAM);
  if (f.far) sides(f, [[-20, 29], [20, 29], [20, 39], [-20, 39]], 15.4, PANE, { glow: 1 });
  else {
    for (const x of [-17.4, -5.8, 5.8, 17.4]) {
      sides(f, [[x - 4.8, 28.6], [x + 4.8, 28.6], [x + 4.8, 40.4], [x - 4.8, 40.4]], 15.35, main);
      sides(f, [[x - 3.8, 29.6], [x + 3.8, 29.6], [x + 3.8, 39.4], [x - 3.8, 39.4]], 15.5, PANE, { glow: 1 });
      if (f.near) {
        sides(f, [[x - 3.8, 36], [x + 3.8, 36], [x + 3.8, 37], [x - 3.8, 37]], 15.65, main);
        lining(f, x - 4.6, x + 4.6, 16, 24.6, 15.65, '#e0b84e', 0.45);
      }
    }
    for (const s of [1, -1]) f.box(48.6, 1.4, 0.9, 0, 26.2, s * 15.5, '#e0b84e');
  }
  roof(f, -30.4, 30.4, 42, 7, 17.4, '#cfc6b2');
  if (f.near) for (const x of [-14, 0, 14]) turned(f, x, 0, [[48, 2.6], [50.4, 2.4], [51.6, 0.6]], f.pick(4, 5, 7), IRON);
  verandas(f, 24, 15.2, 16, BLACK, '#5a3d28', 42);
  axles(f, 17, BLACK);
}

/** Nova Inglaterra: carro amarelo comprido, muitas janelas pequenas, teto escuro levemente abaulado e plataformas abertas. */
function ianqueCoach(f: Figure, main: string) {
  const trim = '#8a3226';
  f.box(62, 3, 24, 0, 11, 0, BLACK);
  f.box(60, 27, 29, 0, 14, 0, main, { grad: [0.82, 1.1, 14, 41] });
  if (f.far) sides(f, [[-27, 29], [27, 29], [27, 36], [-27, 36]], 14.7, '#5a4a30');
  else {
    for (let i = 0; i < 9; i++) {
      const x = -26 + i * 6.5;
      sides(f, arched(x, 27.6, 4.6, 10.6, f.pick(0, 0, 4)), 14.65, f.near ? trim : PANE, f.near ? {} : { glow: 1 });
      if (f.near) sides(f, arched(x, 28.5, 3.2, 8.8, 3), 14.8, PANE, { glow: 1 });
    }
    for (const s of [1, -1]) {
      f.box(60.6, 1.2, 0.9, 0, 25.4, s * 14.8, trim);
      f.box(60.6, 1.4, 0.9, 0, 39.4, s * 14.8, trim);
    }
    lining(f, -28.6, 28.6, 16.4, 23.6, 14.65, trim, 0.9);
    if (f.near) for (let i = 1; i < 9; i++) sides(f, [[-29.6 + i * 6.5, 17.2], [-28.9 + i * 6.5, 17.2], [-28.9 + i * 6.5, 22.8], [-29.6 + i * 6.5, 22.8]], 14.65, trim);
  }
  roof(f, -36.6, 36.6, 41, 4.4, 17, '#4b403a');
  if (!f.far) {
    for (const x of [-20, 18]) turned(f, x, 0, [[44.6, 1.6], [49.6, 1.5], [50.2, 2.4], [51, 0.6]], f.pick(4, 5, 7), BLACK);
    roof(f, -26, 26, 44.4, 2, 7, '#5c4f46');
  }
  verandas(f, 30, 14.4, 16, BLACK, trim, 41);
  bogies(f);
}

/** Dois eixos com mola e caixa de graxa: o vagão curto. */
function axles(f: Figure, at: number, c: string) {
  for (const s of [1, -1]) for (const x of [-at, at]) {
    f.wheel(x, 7.5, s * 16.4, 7.5, 2.4, c, '#6b6e71', 5);
    if (f.far) continue;
    face(f, [[x - 8, 12, s * 18.2], [x, 8.6, s * 18.2], [x + 8, 12, s * 18.2], [x + 8, 13.6, s * 18.2], [x - 8, 13.6, s * 18.2]], [0, 0, s], IRON);
    f.box(3, 3, 2, x, 6.6, s * 18, IRON);
    f.box(17, 1.2, 4.4, x, 12.8, s * 16, BLACK);
  }
}

// ---------------------------------------------------------------- vagões de carga

/** Saca de café amarrada na boca. */
const sack = (f: Figure, x: number, y: number, z: number, r: number, c: string, lay = 1) =>
  f.column([[y, r * 0.86, r * 0.86, x], [y + r * 0.8, r * 1.08, r, x], [y + r * 1.8 * lay, r * 0.32, r * 0.32, x], [y + r * 2.2 * lay, r * 0.5, r * 0.5, x]], f.pick(4, 4, 6), c, { soft: 62, grad: [0.78, 1.08, y, y + r * 2] }, z);
/** Barril bojudo com os arcos de ferro, em pé. */
function cask(f: Figure, x: number, y: number, z: number, r: number, h: number, c: string) {
  const n = f.pick(5, 7, 10);
  f.column([[y, r * 0.82, r * 0.82, x], [y + h * 0.3, r, r, x], [y + h * 0.7, r, r, x], [y + h, r * 0.82, r * 0.82, x]], n, c, { soft: 50 }, z);
  if (f.near) for (const k of [0.18, 0.78]) f.add(new THREE.CylinderGeometry(r * 0.99, r * 0.99, 0.9, n, 1, true).translate(x, y + h * k + 0.45, z), IRON, { soft: 40 });
}

/** Gôndola de Minas: sacas de café, queijos redondos e latões de leite. */
function mineiraWagon(f: Figure, main: string) {
  const wood = '#7d4c30';
  f.box(62, 3, 24, 0, 11, 0, BLACK);
  f.box(60, 2, 31, 0, 14, 0, PLANK);
  for (const s of [1, -1]) {
    f.box(60, 10, 1.6, 0, 16, s * 15, wood, { grad: [0.84, 1.08, 16, 26] });
    f.box(1.6, 10, 28.4, s * 29.2, 16, 0, wood, { grad: [0.84, 1.08, 16, 26] });
    coupler(f, s * 30, s * 1.4);
    if (f.far) continue;
    f.box(61, 1.2, 2.2, 0, 26, s * 15, main);
    for (const x of [-29, -15, 0, 15, 29]) f.box(1.6, 13, 1, x, 14, s * 16.2, DARK);
    if (f.near) sides(f, [[-29, 20.8], [29, 20.8], [29, 21.3], [-29, 21.3]], 15.85, DARK);
  }
  if (f.far) {
    for (const [x, z] of [[-19, -7], [-19, 7], [-7, 0]]) sack(f, x, 16, z, 7, '#d2b98a');
    for (const [x, z] of [[9, -5], [15, 6]]) f.box(9, 12, 10, x, 16, z, '#e7c455');
  } else {
    for (const [x, z] of [[-22, -7.6], [-22, 7.6], [-10.4, -7.6], [-10.4, 7.6]]) sack(f, x, 16, z, 6.2, x < -15 === z < 0 ? '#d2b98a' : '#bfa274');
    sack(f, -16, 22.6, 0, 6, '#dcc596');
    // Queijos em pilhas sobre um caixote, com o vinco entre um e outro.
    f.box(14, 7, 26, 7.6, 16, 0, '#9a6a40');
    for (const [x, z, h] of [[5, -7, 3], [10.4, 1, 2], [5.4, 8, 2]]) {
      turned(f, x, z, [[23, 4.4], [23 + h * 3.6, 4.4], [23.6 + h * 3.6, 3]], f.pick(4, 5, 8), '#eecb5e', 40);
      if (f.near) for (let i = 1; i < h; i++) f.add(new THREE.CylinderGeometry(4.5, 4.5, 0.6, 8, 1, true).translate(x, 23 + i * 3.6, z), '#b98a2c');
    }
    for (const [x, z] of [[21, -8], [21, 0], [21, 8]]) turned(f, x, z, [[16, 3.6], [25, 3.6], [28, 2], [30.4, 2], [31.6, 2.8]], f.pick(4, 4, 7), '#c2c7cb', 40);
  }
  bogies(f);
}

/** Vagão baixo da Provença: pipas de vinho e azeite deitadas, caixotes de flores e feixes de lavanda. */
function pinhasWagon(f: Figure, main: string) {
  f.box(54, 3, 24, 0, 11, 0, BLACK);
  f.box(54, 2.4, 31, 0, 14, 0, PLANK);
  for (const s of [1, -1]) {
    f.box(54, 5.6, 1.4, 0, 16.4, s * 15, '#5f7f70', { grad: [0.84, 1.08, 16, 22] });
    f.box(1.6, 12, 28.6, s * 26.2, 16.4, 0, '#5f7f70');
    coupler(f, s * 27, s * 1);
    if (!f.far) for (const x of [-26, -9, 9, 26]) f.box(1.8, 9, 1, x, 14, s * 16, main);
  }
  // Duas pipas deitadas, sobre calços.
  const n = f.pick(6, 6, 10);
  for (const z of [-7, 7]) {
    const y = 25, x = -12, r = 7.4;
    for (const [a, b, len, dx] of [[r * 0.8, r, 7.4, -7.3], [r, r, 7.2, 0], [r, r * 0.8, 7.4, 7.3]]) f.add(new THREE.CylinderGeometry(b, a, len, n, 1, true).rotateZ(-Math.PI / 2).translate(x + dx, y, z), '#9a5f38', { soft: 40, grad: [0.75, 1.15, 18, 33] });
    for (const e of [1, -1]) f.add(new THREE.CircleGeometry(r * 0.8, n).rotateY((e * Math.PI) / 2).translate(x + e * 11, y, z), '#c08a55');
    if (!f.far) {
      for (const dx of f.near ? [-8, -3.6, 3.6, 8] : [0]) f.add(new THREE.CylinderGeometry(r * (Math.abs(dx) > 5 ? 0.94 : 1.02), r * (Math.abs(dx) > 5 ? 0.94 : 1.02), 1, n, 1, true).rotateZ(-Math.PI / 2).translate(x + dx, y, z), IRON, { soft: 40 });
      for (const dx of [-6, 6]) f.box(2, 3, 10, x + dx, 16.4, z, DARK);
    }
  }
  // Caixotes de flores e os feixes de lavanda de pé.
  const flowers = ['#d9534a', '#f0c044', '#e88ab0'];
  [[5.6, -8], [5.6, 1], [5.6, 9.6]].forEach(([x, z], i) => {
    f.box(9, 5.6, 8, x, 16.4, z, '#b98d5c');
    if (f.far) { f.box(8, 2.4, 7, x, 22, z, flowers[i]); return; }
    f.box(8, 1.2, 7, x, 21.8, z, '#4f7a45');
    for (const [dx, dz] of [[-2.4, -1.8], [2.2, -1], [-0.6, 2]]) f.add(new THREE.OctahedronGeometry(2.6, 0).scale(1, 0.85, 1).translate(x + dx, 24, z + dz), flowers[i]);
  });
  for (const [x, z, lean] of [[18.4, -8, -1], [18.4, 0, 0], [18.4, 8, 1], [14, 2, 0]]) {
    if (f.far && x < 18) continue;
    f.column([[16.4, 2.8, 2.8, x], [22, 1.4, 1.4, x], [24, 2.4, 2.4, x]], f.pick(3, 3, 5), '#8fa06a', { soft: 50 }, z, [false, false]);
    // As espigas abertas em leque, cada uma um cone fino.
    const spikes = f.far ? [[0, 0]] : [[0, 0], [2.6, 0.6], [-2.4, 1.2], [0.6, -2.6], [-0.4, 2.6]];
    for (const [i, [dx, dz]] of spikes.entries()) {
      const h = i ? 8 : 10, r = f.far ? 3.6 : 1.5;
      f.add(new THREE.ConeGeometry(r, h, f.pick(4, 3, 4), 1, true).rotateZ(-(dx + lean) * 0.09).rotateX(dz * 0.09).translate(x + lean + dx * 1.3, 24 + h / 2, z + dz * 1.3), i % 2 ? '#8a6cc0' : '#a184d8');
    }
  }
  axles(f, 17, BLACK);
}

/** Vagão fechado de tábuas vermelho-ferrugem, a porta de correr entreaberta e os barris à mostra. */
function boxcar(f: Figure) {
  const rust = '#a2452e', trim = '#7a2f20', dark = '#2a1c16';
  f.box(64, 3, 24, 0, 11, 0, BLACK);
  f.box(62, 2, 30, 0, 14, 0, trim);
  // Caixa em duas metades, com o vão da porta no meio.
  for (const [x, w] of [[-19, 24], [21, 20]] as const) f.box(w, 27, 29, x, 16, 0, rust, { grad: [0.82, 1.1, 16, 43] });
  f.box(18, 4, 29, 2, 39, 0, rust);
  f.box(18, 23, 1, 2, 16, -0, dark);
  for (const s of [1, -1]) {
    coupler(f, s * 31, s * 1.2);
    if (f.far) {
      face(f, [[-7, 16, s * 1], [11, 16, s * 1], [11, 39, s * 1], [-7, 39, s * 1]], [0, 0, s], dark);
      sides(f, [[5, 16], [13, 16], [13, 39], [5, 39]], 15, trim);
      break;
    }
    // Ripas das tábuas, cantoneiras e o contraventamento em diagonal.
    for (let x = -27; x <= 27; x += f.pick(9, 9, 4.5)) if (x < -8 || x > 12) sides(f, [[x, 17], [x + 0.6, 17], [x + 0.6, 42], [x, 42]], 14.6, trim);
    for (const x of [-30.6, -8.4, 11, 29.4]) f.box(1.4, 27, 0.9, x, 16, s * 14.8, trim);
    if (f.near) for (const [a, b] of [[-30, -9], [13, 29]]) face(f, [[a, 18, s * 14.85], [a + 2, 18, s * 14.85], [b, 41, s * 14.85], [b - 2, 41, s * 14.85]], [0, 0, s], trim);
    // Porta corrida no trilho, deixando a fresta com os barris.
    f.box(12, 23, 1.2, 8, 16, s * 15.6, '#b5533a');
    f.box(36, 1.2, 1.4, 5, 39, s * 16, IRON);
    if (s > 0) lining(f, 3, 13, 18, 37, 16.3, trim, 0.9);
    cask(f, -2.4, 16, s * 12, 4.6, 9, '#c29060');
    cask(f, -3, 25, s * 11.6, 4.2, 8, '#a8764a');
  }
  roof(f, -33, 33, 43, 4.6, 16.6, '#5a4a42');
  if (!f.far) {
    f.box(52, 1, 6, 0, 47.4, 0, PLANK);
    turned(f, 24, 0, [[48, 0.6], [53, 0.6]], 3, IRON);
    f.add(new THREE.CylinderGeometry(3.4, 3.4, 0.8, f.pick(5, 6, 9)).translate(24, 53, 0), IRON);
  }
  bogies(f);
}

export function trainPart(style: TrainStyle, part: TrainPart, { colors: [main, det, car], folk }: TrainLook, d: Detail): Figure {
  const f = new Figure(d);
  if (part === 'head') (style === 'mineira' ? baldwin : style === 'pinhas' ? tankLoco : american)(f, main, det, folk);
  else if (part === 'car') (style === 'mineira' ? mineiraCoach : style === 'pinhas' ? pinhasCoach : ianqueCoach)(f, car);
  else if (style === 'ianque') boxcar(f);
  else (style === 'mineira' ? mineiraWagon : pinhasWagon)(f, det);
  return f;
}

// ---------------------------------------------------------------- estações

/** Cores da estação: parede, madeira, telhado, pedra do pé e o vidro que acende. */
export interface DepotColors { wall: string; wood: string; roof: string; rock: string; window: string }

const B = 0.004, P_TOP = 0.012;
/** Plataforma junto da linha, com a beirada clara. */
const platform = (stone: THREE.ColorRepresentation, edge: THREE.ColorRepresentation): KPart[] => [
  { geo: box(0.244, P_TOP, 0.05, 0, 0, -0.06), color: stone, grad: [0.8, 1.05, 0, P_TOP] },
  { geo: cut(XZ, rect(0, -0.0852, 0.244, 0.006), P_TOP + 0.0006, 0, { skip: () => true }), color: edge },
];
/** Banco de ripas com encosto. */
const bench = (wood: string, x: number, z: number): KPart[] => [
  { geo: box(0.032, 0.003, 0.01, x, P_TOP + 0.007, z), color: wood },
  { geo: leaf('f', rect(x, P_TOP + 0.012, 0.032, 0.007), z + 0.005), color: wood },
  ...[-0.013, 0.013].map((d) => ({ geo: box(0.003, 0.008, 0.008, x + d, P_TOP - 0.001, z), color: '#3a342e' })),
];
/** Lampião de poste da plataforma. */
const lamp = (c: DepotColors, x: number, z: number): KPart[] => [
  { geo: post(0.0017, 0.046, x, P_TOP, z, 4), color: '#2e2a26' },
  { geo: post(0.0045, 0.012, x, P_TOP + 0.046, z, 4, 0.0064), color: c.window, glow: 1 },
  { geo: new THREE.ConeGeometry(0.0088, 0.008, 4, 1).translate(x, P_TOP + 0.062, z), color: '#2e2a26' },
];
/** Relógio de parede: aro, mostrador aceso e os ponteiros. */
function clock(x: number, y: number, wall: number, r: number): KPart[] {
  const disc = (rr: number, n: number): P2[] => Array.from({ length: n }, (_, i): P2 => [x + Math.cos((i / n) * Math.PI * 2) * rr, y + Math.sin((i / n) * Math.PI * 2) * rr]);
  return [
    { geo: leaf('f', disc(r * 1.3, 10), wall, 0.001), color: '#33271e' },
    { geo: leaf('f', disc(r, 10), wall, 0.0018), color: '#faf4e0', glow: 0.7 },
    { geo: leaf('f', rect(x, y, 0.0014, r * 0.82), wall, 0.0026), color: '#2e2a26' },
    { geo: leaf('f', rect(x + r * 0.3, y - 0.0007, r * 0.6, 0.0014), wall, 0.0026), color: '#2e2a26' },
  ];
}
/** Placa do nome da estação, com as "letras". */
const sign = (x: number, y: number, wall: number, w: number, bg: string, ink: string): KPart[] => [
  { geo: leaf('f', rect(x, y - 0.001, w + 0.004, 0.012), wall, 0.001), color: ink },
  { geo: leaf('f', rect(x, y, w, 0.01), wall, 0.0018), color: bg },
  ...Array.from({ length: 5 }, (_, i): KPart => ({ geo: leaf('f', rect(x - w * 0.34 + i * w * 0.17, y + 0.0028, w * 0.1, 0.0046), wall, 0.0026), color: ink })),
];
/** Porta com moldura; `top` em arco. */
const door = (c: DepotColors, x: number, wall: number, w: number, h: number, frame: string, wood: string, round = 4): KPart[] => [
  { geo: leaf('f', arched(x, B, w + 0.006, h + 0.003, round), wall, 0.0012), color: frame },
  { geo: leaf('f', arched(x, B, w, h, round), wall, 0.0022), color: wood },
  { geo: leaf('f', rect(x, B + h * 0.45, w * 0.55, h * 0.26), wall, 0.003), color: c.window, glow: 1 },
  { geo: leaf('f', rect(x, B, 0.0014, h * 0.42), wall, 0.003), color: frame },
];
/** Cobertura inclinada da plataforma, do beiral de trás (z1, y1) ao da frente (z0, y0). */
const awning = (x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, color: string): KPart =>
  ({ geo: cut(ZY, [[z0, y0], [z1, y1], [z1, y1 + 0.005], [z0, y0 + 0.005]], x0, x1, { back: true }), color, grad: [0.88, 1.1, y0, y1] });
/** Lambrequim: a tábua recortada em pontas na beira do telhado. */
function valance(x0: number, x1: number, y: number, z: number, color: string): KPart {
  const n = Math.round((x1 - x0) / 0.011), s = (x1 - x0) / n, pts: P2[] = [[x0, y + 0.001]];
  for (let i = 0; i < n; i++) pts.push([x0 + i * s, y - 0.004], [x0 + (i + 0.5) * s, y - 0.009], [x0 + (i + 1) * s, y - 0.004]);
  pts.push([x1, y + 0.001]);
  return { geo: cut(XY, pts, z, z + 0.001, { back: true, skip: () => true }), color };
}
/** Frontão que nasce do telhado, à frente: empena com as duas abas, o relógio e, embaixo dele, o nome. */
function pediment(x: number, y: number, z: number, depth: number, w: number, wall: THREE.ColorRepresentation, roofC: THREE.ColorRepresentation, bg: string, ink: string): KPart[] {
  const h = 0.022, top = y + h + 0.014;
  return [
    { geo: cut(XY, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x, top], [x - w / 2, y + h]], z, z + depth, { skip: foot(y) }), color: wall },
    { geo: cut(XY, [[x - w / 2 - 0.006, y + h - 0.002], [x, top], [x + w / 2 + 0.006, y + h - 0.002], [x + w / 2 + 0.006, y + h + 0.003], [x, top + 0.006], [x - w / 2 - 0.006, y + h + 0.003]], z - 0.003, z + depth, { back: true }), color: roofC },
    ...sign(x, y + 0.002, z, w - 0.008, bg, ink),
    ...clock(x, y + h + 0.001, z, 0.0075),
  ];
}
/** Malas empilhadas. */
const trunks = (x: number, z: number): KPart[] => [
  { geo: box(0.018, 0.011, 0.011, x, P_TOP, z), color: '#8a5230' },
  { geo: box(0.013, 0.008, 0.009, x + 0.001, P_TOP + 0.011, z), color: '#3f5a4a' },
];
const can = (x: number, z: number): KPart => ({ geo: loft([[0.0055, 0], [0.0055, 0.014], [0.003, 0.018], [0.0038, 0.022]].map(([r, h]) => secY(P_TOP + h, r, r, 6, 2, x, z)), [false, true]), color: '#c2c7cb', grad: [0.8, 1.1, P_TOP, P_TOP + 0.022] });

/** Oeste de Minas: caiada, barrado e esquadrias azuis, telha de barro, lambrequim e mão-francesa de ferro. */
function mineiraDepot(P: Prims, c: DepotColors): KPart[] {
  const blue = c.wood, white = '#f7f3e8', iron = '#2f2b28', Z = -0.018;
  return [
    ...platform(c.rock, '#efe6cf'),
    // Corpo caiado com o barrado, e o telhado de duas águas de telha.
    { geo: houseX(0.19, 0.07, 0.07, 0.03, 0, B, 0.02), color: c.wall, grad: [0.9, 1.02, B, 0.074] },
    { geo: leaf('f', rect(0, B, 0.19, 0.019), Z, 0.0006), color: blue },
    { geo: leaf('b', rect(0, B, 0.19, 0.019), 0.055), color: blue },
    ...(['l', 'r'] as const).map((s) => ({ geo: leaf(s, rect(0.02, B, 0.07, 0.019), s === 'l' ? -0.095 : 0.095), color: blue })),
    { geo: roofX(0.21, 0.092, 0.036, 0.07, 0, 0.02, 0.007), color: c.roof, grad: [0.84, 1.1, 0.07, 0.113] },
    ...[-0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04, 0.06, 0.08].map((x): KPart => ({ geo: P.strut([x, 0.0775, -0.025], [x, 0.1135, 0.02], 0.0032), color: '#c96a40' })),
    { geo: box(0.214, 0.006, 0.009, 0, 0.11, 0.02), color: '#94452a' },
    // Beiral largo sobre a plataforma, com o lambrequim e as mãos-francesas.
    awning(-0.108, 0.108, -0.072, 0.059, Z, 0.072, c.roof),
    valance(-0.108, 0.108, 0.06, -0.0722, white),
    ...[-0.088, -0.03, 0.03, 0.088].flatMap((x): KPart[] => [
      { geo: P.strut([x, 0.038, Z - 0.001], [x, 0.061, -0.06], 0.0026), color: iron },
      { geo: P.strut([x, 0.0605, Z], [x, 0.0605, -0.064], 0.0022), color: iron },
    ]),
    // Portas e janelas.
    ...door(c, -0.03, Z, 0.022, 0.048, blue, '#3f7298'),
    ...door(c, 0.03, Z, 0.022, 0.048, blue, '#3f7298'),
    ...[-0.07, 0.07].flatMap((x) => pane(c, 'f', x, 0.028, 0.017, 0.024, Z, blue)),
    ...[-0.055, 0, 0.055].flatMap((x) => pane(c, 'b', x, 0.028, 0.016, 0.022, 0.055, blue)),
    ...pane(c, 'l', 0.02, 0.03, 0.016, 0.022, -0.095, blue), ...pane(c, 'r', 0.02, 0.03, 0.016, 0.022, 0.095, blue),
    ...pediment(0, 0.064, -0.072, 0.04, 0.062, c.wall, '#94452a', white, blue),
    // Banco, latões de leite, sacas, malas e o lampião.
    ...bench('#8a5a36', -0.064, -0.033),
    can(0.058, -0.04), can(0.07, -0.036), can(0.064, -0.05),
    ...trunks(0.095, -0.045),
    ...lamp(c, -0.108, -0.074),
  ];
}

/** Linha de Digne: dois andares de pedra amarelada, cunhais claros, venezianas cinza-azuladas, telha canal e a marquise. */
function pinhasDepot(P: Prims, c: DepotColors): KPart[] {
  const pale = '#f3e9d0', shut = c.wood, iron = '#3c4a46', Z = -0.022;
  const quoins = (x: number): KPart[] => Array.from({ length: 6 }, (_, i): KPart => ({ geo: leaf('f', rect(x - Math.sign(x) * (i % 2 ? 0.004 : 0.0065), B + i * 0.0172, i % 2 ? 0.008 : 0.013, 0.0145), Z), color: pale }));
  return [
    ...platform(c.rock, pale),
    { geo: houseX(0.13, 0.076, 0.106, 0.03, -0.02, B, 0.016), color: c.wall, grad: [0.86, 1.03, B, 0.11] },
    { geo: roofX(0.146, 0.098, 0.036, 0.107, -0.02, 0.016, 0.006), color: c.roof, grad: [0.82, 1.1, 0.107, 0.15] },
    // Canais da telha e a cumeeira.
    ...[-0.078, -0.058, -0.038, -0.018, 0.002, 0.022, 0.042].map((x): KPart => ({ geo: P.strut([x, 0.1135, -0.032], [x, 0.149, 0.016], 0.0034), color: '#d99266' })),
    { geo: box(0.15, 0.006, 0.01, -0.02, 0.145, 0.016), color: '#a35c3c' },
    { geo: box(0.014, 0.03, 0.012, 0.02, 0.13, 0.034), color: c.wall },
    { geo: box(0.018, 0.004, 0.016, 0.02, 0.16, 0.034), color: c.roof },
    ...quoins(-0.085), ...quoins(0.045),
    { geo: leaf('f', rect(-0.02, 0.061, 0.13, 0.0045), Z, 0.0008), color: pale },
    { geo: leaf('f', rect(-0.02, 0.104, 0.13, 0.005), Z, 0.0008), color: pale },
    // Andar de cima: três janelas de venezianas abertas; atrás e nos lados também.
    ...[-0.058, -0.02, 0.018].flatMap((x) => pane(c, 'f', x, 0.076, 0.013, 0.022, Z, pale, shut)),
    ...[-0.055, 0.015].flatMap((x) => [0.026, 0.074].flatMap((y) => pane(c, 'b', x, y, 0.013, 0.022, 0.054, pale, shut))),
    ...pane(c, 'l', 0.016, 0.074, 0.013, 0.022, -0.085, pale, shut),
    ...pane(c, 'l', 0.016, 0.026, 0.013, 0.022, -0.085, pale, shut),
    // Térreo: porta em arco e janelas, sob a marquise de ferro.
    ...door(c, -0.02, Z, 0.022, 0.044, pale, '#5d7876'),
    ...[-0.058, 0.018].flatMap((x) => pane(c, 'f', x, 0.022, 0.014, 0.024, Z, pale, shut)),
    awning(-0.08, 0.04, -0.056, 0.0545, Z, 0.0615, iron),
    valance(-0.08, 0.04, 0.0555, -0.0562, '#d8ded6'),
    ...[-0.072, 0.032].flatMap((x): KPart[] => [{ geo: P.strut([x, 0.038, Z - 0.001], [x, 0.056, -0.05], 0.0022), color: '#2e2a26' }]),
    // Armazém baixo ao lado, com o portão e o relógio na fachada do sobrado.
    { geo: houseX(0.06, 0.062, 0.05, 0.02, 0.078, B, 0.02), color: c.wall, grad: [0.86, 1.02, B, 0.055] },
    { geo: roofX(0.066, 0.078, 0.023, 0.052, 0.082, 0.02, 0.005), color: c.roof, grad: [0.84, 1.08, 0.052, 0.08] },
    ...door(c, 0.078, -0.011, 0.028, 0.038, pale, '#7a5636', 4),
    ...pediment(-0.02, 0.106, -0.038, 0.03, 0.05, c.wall, c.roof, pale, '#3d5a68'),
    // Vasos de lavanda, banco, malas e o lampião.
    ...[-0.043, 0.003].flatMap((x): KPart[] => [{ geo: post(0.0045, 0.01, x, P_TOP, -0.03, 5, 0.0062), color: '#b5643c' }, { geo: new THREE.OctahedronGeometry(0.0075, 0).scale(1, 1.2, 1).translate(x, P_TOP + 0.016, -0.03), color: '#8d70bc' }]),
    ...bench('#6f8f86', -0.07, -0.042),
    ...trunks(0.052, -0.044),
    { geo: loft([[0.0085, 0], [0.011, 0.011], [0.0085, 0.022]].map(([r, h]) => secY(P_TOP + h, r, r, 8, 2, 0.096, -0.045)), [false, true]), color: '#8a5634', grad: [0.8, 1.1, P_TOP, 0.034] },
    ...lamp(c, 0.11, -0.074),
  ];
}

/** Nova Inglaterra: depot de tábuas verticais ocre, molduras marrons, beirais enormes sobre mísulas e o mastro de sinal. */
function ianqueDepot(P: Prims, c: DepotColors): KPart[] {
  const trim = c.wood, white = '#f2ecdc', Z = -0.02, E = 0.082;
  const battens: KPart[] = [];
  for (let x = -0.084; x <= 0.066; x += 0.0125) battens.push({ geo: leaf('f', rect(x, B, 0.0022, E - B), Z, 0.0008), color: '#b98a3c' }, { geo: leaf('b', rect(x, B, 0.0022, E - B), 0.044, 0.0008), color: '#b98a3c' });
  return [
    ...platform('#a88a62', '#e8dcbc'),
    { geo: houseX(0.17, 0.064, E - B, 0.022, -0.01, B, 0.012), color: c.wall, grad: [0.86, 1.03, B, 0.066] },
    ...battens,
    { geo: leaf('f', rect(-0.01, B, 0.17, 0.006), Z, 0.0016), color: trim },
    ...[-0.093, 0.073].map((x) => ({ geo: leaf('f', rect(x, B, 0.0055, E - B), Z, 0.0018), color: trim })),
    // Telhado de duas águas com o beiral que avança sobre a plataforma.
    { geo: roofX(0.22, 0.132, 0.048, 0.059, -0.008, 0.008, 0.006), color: c.roof, grad: [0.8, 1.12, 0.056, 0.11] },
    { geo: box(0.224, 0.006, 0.008, -0.008, 0.111, 0.008), color: trim },
    ...[-1, 1].map((s): KPart => ({ geo: cut(ZY, [[-0.058, 0.0595], [0.008, 0.1075], [0.074, 0.0595], [0.074, 0.0535], [0.008, 0.1015], [-0.058, 0.0535]], -0.008 + s * 0.11, -0.008 + s * 0.111, { back: true, skip: () => true }), color: trim })),
    // Mísulas.
    ...[-0.088, -0.046, 0.026, 0.068].flatMap((x): KPart[] => [
      { geo: P.strut([x, 0.042, Z], [x, 0.067, -0.047], 0.0036), color: trim },
      { geo: P.strut([x, 0.067, Z], [x, 0.067, -0.05], 0.003), color: trim },
    ]),
    // Sacada envidraçada do telegrafista, a porta do bagageiro e as janelas.
    { geo: cut(XZ, [[-0.034, Z], [-0.024, -0.036], [0.004, -0.036], [0.014, Z]], 0.058, B, { front: true, skip: (a, b) => a[1] === Z && b[1] === Z }), color: c.wall },
    { geo: leaf('f', rect(-0.01, 0.027, 0.026, 0.023), -0.036), color: c.window, glow: 1 },
    ...[-0.0235, -0.01, 0.0035].map((x) => ({ geo: leaf('f', rect(x, 0.027, 0.002, 0.023), -0.036, 0.0024), color: trim })),
    { geo: leaf('f', rect(-0.01, 0.0235, 0.03, 0.0035), -0.036, 0.0026), color: trim },
    { geo: leaf('f', rect(-0.01, 0.05, 0.03, 0.0035), -0.036, 0.0026), color: trim },
    ...door(c, -0.064, Z, 0.022, 0.044, white, '#7a4a2a', 0),
    { geo: leaf('f', rect(0.045, B, 0.032, 0.044), Z, 0.0022), color: '#8a5a32' },
    ...[0.033, 0.045, 0.057].map((x) => ({ geo: leaf('f', rect(x, B, 0.0016, 0.044), Z, 0.0028), color: trim })),
    { geo: leaf('f', rect(0.045, 0.047, 0.038, 0.0035), Z, 0.003), color: trim },
    ...[-0.06, 0, 0.05].flatMap((x) => pane(c, 'b', x, 0.028, 0.014, 0.022, 0.044, white)),
    ...pane(c, 'l', 0.012, 0.03, 0.016, 0.024, -0.095, white), ...pane(c, 'r', 0.012, 0.028, 0.016, 0.024, 0.075, white),
    ...pediment(-0.01, 0.058, -0.061, 0.044, 0.062, c.wall, trim, white, trim),
    { geo: box(0.014, 0.036, 0.012, 0.035, 0.085, 0.024), color: '#9a4a34' },
    // Mastro de sinal com o braço vermelho e a lanterna.
    { geo: post(0.0028, 0.15, 0.108, 0, -0.038, 5, 0.0018), color: white },
    { geo: cut(XY, [[0.108, 0.128], [0.076, 0.124], [0.076, 0.137], [0.108, 0.134]], -0.042, -0.041, { back: true, skip: () => true }), color: '#bb382c' },
    { geo: leaf('f', rect(0.084, 0.1255, 0.0055, 0.0105), -0.042, 0.0008), color: white },
    { geo: post(0.0048, 0.008, 0.108, 0.114, -0.043, 4), color: c.window, glow: 1 },
    { geo: new THREE.ConeGeometry(0.004, 0.009, 4, 1).translate(0.108, 0.154, -0.038), color: trim },
    // Carrinho de bagagem, malas, barris e o lampião.
    { geo: box(0.034, 0.004, 0.016, 0.052, P_TOP + 0.008, -0.052), color: '#8a6038' },
    ...[0.04, 0.064].map((x): KPart => ({ geo: new THREE.CylinderGeometry(0.0062, 0.0062, 0.018, 7).rotateX(Math.PI / 2).translate(x, P_TOP + 0.0062, -0.052), color: '#3a342e' })),
    { geo: box(0.018, 0.011, 0.012, 0.047, P_TOP + 0.012, -0.052), color: '#8a5230' },
    { geo: box(0.012, 0.009, 0.01, 0.063, P_TOP + 0.012, -0.052), color: '#3f5a4a' },
    ...[[-0.092, -0.036], [-0.078, -0.033]].map(([x, z]): KPart => ({ geo: loft([[0.0066, 0], [0.0084, 0.009], [0.0066, 0.018]].map(([r, h]) => secY(P_TOP + h, r, r, 7, 2, x, z)), [false, true]), color: '#9a6a40', grad: [0.8, 1.1, P_TOP, 0.03] })),
    ...bench('#7a4a2a', 0.0, -0.046),
    ...lamp(c, -0.11, -0.074),
  ];
}

/** A estação da ferrovia, no lugar do fim de linha da estrada: mesmas medidas e frente (-z) de `terminus.ts`. */
export function depotGeometry(P: Prims, style: TrainStyle, c: DepotColors): THREE.BufferGeometry {
  return P.kit((style === 'mineira' ? mineiraDepot : style === 'pinhas' ? pinhasDepot : ianqueDepot)(P, c));
}
