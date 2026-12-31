import * as THREE from 'three/webgpu';
import { BONES, HEAD, rig, tailRig } from '../paws';
import type { DogBreed } from '../../themes/types';
import { darker, eye, skinAt } from './bichosDeRua';
import type { V3 } from './escultura';
import { type Figure, type Paint, rounded } from './figura';
import { type Malha, Pele, ramp } from './pele';

// O cachorro: um esqueleto só (`BONES`, paws.ts, que também o move) e, por cima, a raça do lugar: orelha, cauda, pelo, porte e marcas. As
// medidas são os milésimos de `bichos.ts`, com o cão de pé olhando para +x.

type P5 = [number, number, number, number, number];
type Ink = string | [string, number];
interface Look {
  ear: 'caída' | 'dobrada' | 'em pé';
  tail: 'pluma' | 'anel' | 'foice';
  /** Pelo comprido: 0 a 1. */
  fur: number;
  /** Largura do corpo. */
  bulk: number;
  marks: 'colar' | 'máscara' | 'creme' | 'manto' | 'liso';
}
const LOOKS: Record<DogBreed, Look> = {
  pastor: { ear: 'dobrada', tail: 'pluma', fur: 1, bulk: 1, marks: 'colar' },
  boiadeiro: { ear: 'caída', tail: 'pluma', fur: 0.8, bulk: 1.16, marks: 'manto' },
  mastim: { ear: 'caída', tail: 'anel', fur: 0.25, bulk: 1.14, marks: 'máscara' },
  spitz: { ear: 'em pé', tail: 'anel', fur: 1, bulk: 1.06, marks: 'creme' },
  galgo: { ear: 'em pé', tail: 'anel', fur: 0, bulk: 0.84, marks: 'liso' },
  caramelo: { ear: 'caída', tail: 'foice', fur: 0, bulk: 0.94, marks: 'liso' },
};
export const BREEDS = Object.keys(LOOKS) as DogBreed[];

const WHITE: Ink = ['#f1e8d9', 0], COAT: Ink = ['#ffffff', 1], NOSE = '#1d1715';
/** Do quadril ao peito: [x, meio, meia largura, meia altura]. */
const TRUNK: [number, number, number, number][] = [[-15.9, 22, 2.5, 2.9], [-13, 21.6, 4.1, 4.6], [-7.5, 21.5, 4.2, 4.6], [-1.5, 20.7, 4.9, 5.8], [4.5, 20.1, 5.2, 6.8], [9.4, 20.5, 4.4, 6], [12.4, 21.2, 2.8, 3.8]];
const NECK: P5[] = [[8.6, 23, 0, 4, 5], [12, 27.6, 0, 3.4, 4], [15, 31.2, 0, 3.2, 3.5], [17.2, 33.6, 0, 3.4, 3.3]];
const TAILS: Record<Look['tail'], P5[]> = {
  pluma: [[-15, 24.2, 0, 1.3, 1.3], [-19, 23, 0, 1.6, 1.8], [-23, 19.8, 0, 1.7, 2.3], [-27, 18, 0, 1.5, 2.1], [-30.5, 19.4, 0, 0.4, 0.5]],
  anel: [[-15, 24.4, 0, 1.4, 1.4], [-18.6, 27.4, 0.2, 1.6, 1.8], [-18.4, 31.6, 0.7, 1.7, 1.9], [-14.6, 33, 1.3, 1.6, 1.7], [-12.2, 30, 1.8, 0.6, 0.6]],
  foice: [[-15, 24.2, 0, 1.25, 1.25], [-19.6, 24.2, 0, 0.95, 0.95], [-23.6, 27, 0, 0.8, 0.8], [-25.6, 31, 0, 0.65, 0.65], [-25.2, 34.6, 0, 0.3, 0.3]],
};
/** Orelha do lado +z: caminho [x, y, z], meia largura e meia espessura. */
const EARS: Record<Look['ear'], P5[]> = {
  'caída': [[17.6, 37.3, 2.3, 1.5, 0.45], [17.3, 37.4, 4, 1.9, 0.45], [17.1, 35.4, 5, 2.3, 0.4], [17.3, 32.8, 5.1, 1.9, 0.35], [17.8, 31, 4.8, 0.7, 0.25]],
  dobrada: [[17.2, 36.8, 2.3, 2.1, 0.7], [16.8, 39.1, 3, 1.9, 0.5], [16.9, 40.9, 3.6, 1.6, 0.42], [17.6, 41.5, 4.4, 1.3, 0.36], [18.7, 40.6, 5.2, 0.5, 0.25]],
  'em pé': [[17.5, 37, 2.3, 2, 0.7], [17.2, 40.4, 2.9, 1.7, 0.5], [17.6, 43.4, 3.3, 0.9, 0.35], [17.9, 44.8, 3.5, 0.2, 0.2]],
};
const FORE_Z = 3, HIND_Z = 3.4;

/** Que pedaço do caminho passa mais perto do ponto: 0 na raiz, 1 na ponta. */
function along(path: P5[], x: number, y: number): number {
  let best = 0, least = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const [ax, ay] = path[i], dx = path[i + 1][0] - ax, dy = path[i + 1][1] - ay, t = THREE.MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < least) (least = d), (best = (i + t) / (path.length - 1));
  }
  return best;
}

/** A cor de cada ponto: a divisa das manchas ondula, como a do pelo. */
function coatOf({ marks }: Look): Paint {
  return (x, y, z) => {
    const az = Math.abs(z), wave = Math.sin(x * 0.61 + z * 0.4) * 0.36 + Math.sin(y * 0.9 - z * 0.7 + x * 0.27) * 0.32;
    /** Quanto o ponto está à frente e abaixo da linha do pescoço: a garganta e o peito. */
    const bib = (x - 8.6) * 0.8 - (y - 23.4) * 0.6 + wave - az * 0.35, head = x > 15.5 && y > 29;
    const sock = y < (x > 0 ? 9 : 5) + wave * 1.6, front = y < 15.5 && Math.hypot(x - 6, az - FORE_Z) < 2.3;
    if (marks === 'colar') return sock || (!head && !front && bib > 2.6) || (head && (x > 24.6 + wave * 0.5 || az < 0.5 + Math.max(0, x - 21.5) * 0.42)) ? WHITE : COAT;
    if (marks === 'manto') return sock || (!head && !front && bib > 3) || (head && az < 0.6 + Math.max(0, x - 21) * 0.3) ? WHITE : (head ? y > 34.2 + wave * 0.6 || x < 18 : y > 19 + wave * 1.6) ? ['#4b423e', 1] : COAT;
    if (marks === 'creme') return (!head && !front && bib > 3) || (head && y < 33.6 + wave * 0.4 && x > 18.5) || (!head && y < 15 && az < 2.4) ? ['#f0e4d2', 0.12] : COAT;
    if (marks === 'máscara') return head && (x > 23 + wave * 0.6 || (y < 33 && x > 21.5)) ? ['#4a3a30', 0.3] : COAT;
    return sock && y < 2.4 ? ['#f7ecdc', 0.55] : COAT;
  };
}
/** Escurece o dorso e clareia a barriga e a parte de dentro das pernas: o degradê do pelo, sem divisa. */
const depth = (x: number, y: number, z: number) => 0.86 + 0.14 * ramp(12, 22, y) - 0.1 * ramp(24, 27.5, y) * ramp(12, 6, x) + 0.06 * ramp(3, 0, Math.abs(z)) * ramp(17, 13, y);

/** As patas, do lado `s`: [caminho, quanto se funde no corpo]. */
function legs(s: number, bulk: number): [P5[], number][] {
  const f = FORE_Z * s * (0.4 + 0.6 * bulk), h = HIND_Z * s * (0.4 + 0.6 * bulk);
  return [
    [[[7.4, 21.4, f * 0.95, 1.8, 3], [5.3, 14.9, f, 1.6, 2]], 3.4],
    [[[4.9, 14.2, f, 1.45, 1.75], [6.5, 9.4, f, 1.15, 1.35], [7.6, 5.4, f, 1.1, 1.2], [8.2, 3.2, f, 1, 1.05], [8.7, 1.9, f, 1.2, 1.1]], 1.6],
    [[[8.6, 1.35, f, 1.45, 1.15], [10.5, 1.1, f, 1.5, 0.95]], 1],
    [[[-11.6, 20.6, h * 0.92, 2.1, 4.2], [-9.2, 14.8, h, 1.9, 2.7]], 3.4],
    [[[-8.8, 13.6, h, 1.55, 2], [-12, 10, h, 1.15, 1.45], [-14.7, 7.6, h, 0.95, 1.15], [-14, 4.4, h, 0.9, 1], [-13.4, 1.9, h, 1.15, 1.1]], 1.6],
    [[[-13.5, 1.35, h, 1.4, 1.15], [-11.6, 1.1, h, 1.45, 0.95]], 1],
  ];
}

/** Coleira de couro, com a medalha. */
function collar(f: Figure, bulk: number) {
  const at = new THREE.Matrix4().makeRotationZ(Math.atan2(BONES.nape[1] - BONES.neck[1], BONES.nape[0] - BONES.neck[0])).setPosition(13.6, 29.5, 0);
  f.add(new THREE.TorusGeometry(1, 0.13, f.street ? 6 : 3, f.street ? 22 : 7).rotateY(Math.PI / 2).scale(4.6, 4.05, 3.5 * (0.5 + 0.5 * bulk)).applyMatrix4(at), '#8c3a28', { soft: 80, of: 'couro' });
  if (f.street) f.ball(17.1, 26.7, 0, 0.35, 0.85, 0.75, '#d8b25a', { soft: 80, of: 'couro' });
}

export function dogFigure(f: Figure, breed: DogBreed) {
  const look = LOOKS[breed], { bulk, fur } = look, coat = coatOf(look), tail = TAILS[look.tail].map(([x, y, z, w, h], i): P5 => { const k = i ? 1 + fur * 0.35 : 1; return [x, y, z, w * k, h * k]; });
  const tailPaint: Paint = (x, y) => (along(tail, x, y) > 0.8 && look.marks !== 'liso' && look.marks !== 'máscara' ? WHITE : look.marks === 'manto' ? ['#4b423e', 1] : COAT);
  const wags = (x: number, y: number) => tailRig(along(tail, x, y));
  if (f.street) return street(f, look, coat, tail, tailPaint, wags);
  f.rigged(rig, () => {
    f.trunk(TRUNK.map(([x, m, w, h]) => [x, m - h, m + h, w * bulk * 1.04]), coat, { soft: 62, grad: [0.86, 1.02, 14, 26] });
    f.limb(f.far ? [NECK[0], NECK[3], [28.4, 32.8, 0, 1.6, 1.5]] : [...NECK.slice(0, 3), [18, 34.8, 0, 3.9, 3.7], [21.4, 34, 0, 3, 2.9], [25, 32.7, 0, 1.9, 1.9], [28.2, 32.6, 0, 1.4, 1.3]], f.pick(4, 6, 8), coat, { soft: 58 });
    for (const s of [1, -1]) {
      const [thigh, shank, paw] = [0, 1, 2].map((i) => [legs(s, bulk)[i][0], legs(s, bulk)[i + 3][0]]);
      for (const i of [0, 1]) {
        const top = thigh[i], low = shank[i], toe = paw[i], n = f.pick(3, 4, 5);
        if (f.far) f.limb([top[0], [toe[0][0], 0.6, toe[0][2], 1.3, 1.3]], n, coat);
        else f.limb(f.near ? [top[0], top[1], low[1], low[2], [...toe[0].slice(0, 3), 1.2, 1.3] as P5, [toe[1][0] + 1.3, 0.8, toe[1][2], 1.3, 0.8]] : [top[0], top[1], low[2], [toe[1][0], 0.9, toe[1][2], 1.3, 1]], n, coat, { soft: 62 });
      }
    }
    if (f.near) collar(f, bulk);
  });
  f.rigged(wags, () => f.limb(f.far ? [tail[0], tail[2], tail[4]] : tail, f.pick(3, 3, 4), tailPaint, { soft: 70 }));
  f.rigged(() => HEAD, () => {
    for (const s of [1, -1]) {
      const ear = EARS[look.ear].map(([x, y, z, w, h]): P5 => [x, y, z * s, w, h]), last = ear.length - 1;
      if (f.near) f.limb(ear, 4, coat, { soft: 70 });
      else f.leaf([ear[0], ear[1], ear[last]].map(([x, y, z], i) => [x - (i ? 0 : 1.8), y, z] as V3), coat);
      if (f.near) f.leaf([[21.4, 35.6, 3 * s], [22.3, 34.8, 2.7 * s], [23, 35.7, 2.3 * s], [22.2, 36.5, 2.5 * s]], '#17110e');
    }
    if (!f.far) f.ball(28.9, 33.4, 0, 1.1, 1, 1.2, NOSE);
  });
}

function street(f: Figure, look: Look, coat: Paint, tail: P5[], tailPaint: Paint, wags: (x: number, y: number) => [number, number, number, number]) {
  const { bulk, fur } = look, was = f.stuff, cell = 0.88, ask = (x: number, y: number, z: number) => (typeof coat === 'string' ? coat : coat(x, y, z));
  f.stuff = 'pelo';
  const p = new Pele();
  p.path(rounded(TRUNK.map(([x, m, w, h]) => [x, m - fur * 0.25, 0, w * bulk + fur * 0.35, h + fur * 0.35]), 2), 0, 1);
  p.path(rounded(NECK.map(([x, y, z, w, h], i) => [x, y, z, w * (0.5 + 0.5 * bulk) + fur * (0.9 - i * 0.22), h + fur * (0.9 - i * 0.22)]), 2), 0, 3.4);
  // Crânio, bochechas, testa, focinho e queixo.
  p.path([[17.4, 34.7, 0, 3.9, 3.6], [20.4, 34.9, 0, 3.7, 3.3]], 1, 2);
  p.path([[21.6, 33.6, 0, 2.6, 2.3], [25, 32.8, 0, 2, 1.8], [27.8, 32.8, 0, 1.6, 1.4]], 1, 1.7);
  p.path([[21, 31.9, 0, 1.6, 1], [26.4, 31.3, 0, 1.15, 0.7]], 1, 0.7);
  for (const s of [1, -1]) {
    p.path([[19.6, 33.2, 2.1 * s, 1.7, 1.8]], 1, 1.6);
    p.path([[21.3, 36.6, 1.7 * s, 0.95, 0.65]], 1, 1.1);
    for (const [path, melt] of legs(s, bulk)) p.path(rounded(path, 2), 0, melt);
    // Culote e franja das patas da frente de quem tem pelo comprido.
    if (fur > 0.5) p.path([[-13.6, 18, 3.2 * s, 1.7, 2.6], [-12.6, 13.4, 3.3 * s, 1, 1.7]], 0, 2).path([[3.8, 14, 3 * s, 0.9, 1.4], [5.6, 9, 3 * s, 0.7, 0.7]], 0, 1.4);
  }
  if (fur > 0.5) p.path([[13, 22.5, 0, 2.6, 3.4], [11.4, 16, 0, 1.8, 2.4]], 0, 2.4);
  let body!: Malha, brush!: Malha;
  /** O pelo em mechas, que correm da cabeça para a garupa: só onde ele é comprido. */
  const tuft = (x: number, y: number, z: number) => Math.sin(y * 2.1 + x * 0.9 + Math.sin(x * 0.7) * 1.6) * Math.sin(z * 1.9 + x * 0.55 + Math.sin(y * 0.8)) * 0.12;
  f.later(function* () { body = yield* p.mesh(cell, fur > 0.5 ? (x, y, z, g) => (g || y < 8 ? 0 : tuft(x, y, z)) : undefined); });
  f.skin(() => body, (x, y, z) => ask(x, y, z), (x, y, _g, z) => rig(x, y, z), () => 'pelo', (y, x, z) => depth(x, y, z));
  const q = new Pele().path(rounded(tail.map((e) => [...e]), 3), 0, 1);
  f.later(function* () { brush = yield* q.mesh(cell * 0.9, fur > 0.5 ? (x, y, z) => tuft(x * 1.2, y * 1.2, z) * 1.3 : undefined); });
  f.skin(() => brush, (x, y, z) => (typeof tailPaint === 'string' ? tailPaint : tailPaint(x, y, z)), wags, () => 'pelo', () => 0.95);
  // Dedos e unhas.
  f.rigged(rig, () => {
    for (const s of [1, -1]) for (const [path] of [legs(s, bulk)[2], legs(s, bulk)[5]]) for (let i = 0; i < 4; i++) {
      const [x, , z] = path[1], d = i - 1.5, ahead = Math.abs(d) < 1 ? 0.95 : 0.35;
      f.add(new THREE.IcosahedronGeometry(1, 1).scale(1.05, 0.8, 0.46).translate(x + ahead, 0.85, z + d * 0.78), coat, { soft: 80 });
      f.add(new THREE.IcosahedronGeometry(1, 0).scale(0.42, 0.24, 0.17).translate(x + ahead + 0.95, 0.5, z + d * 0.8), '#2b221d', { soft: 80, of: 'couro' });
    }
    collar(f, bulk * (1 + fur * 0.2));
  });
  f.rigged(() => HEAD, () => {
    for (const s of [1, -1]) {
      const ear = EARS[look.ear].map(([x, y, z, w, h]): P5 => [x, y, z * s, w, h]);
      f.limb(rounded(ear, 2), 7, (x, y, z) => darker(look.marks === 'máscara' ? ['#4a3a30', 0.3] : ask(Math.min(x, 17.9), y, z), 0.84), { soft: 80 });
      // A concha rosada, só na orelha que mostra o lado de dentro.
      if (look.ear === 'em pé') f.leaf([[ear[0][0] + 0.75, 37.6, 1.2 * s], [ear[0][0] + 0.75, 37.6, 3.5 * s], [ear[1][0] + 0.62, ear[1][1], ear[1][2] + 1.05 * s], [ear[2][0] + 0.45, ear[2][1] - 0.5, ear[2][2]], [ear[1][0] + 0.62, ear[1][1], ear[1][2] - 1.05 * s]], '#c99583', { of: 'pele' });
    }
    const at: V3 = [21.9, 35.3, 2.4];
    f.later(() => eye(f, [at[0], at[1], skinAt(body.geo, at, cell) - 0.55], 1.02, (x, y, z) => darker(ask(x - 1.5, y + 1, z), 0.72), 0.27));
    // Trufa, narinas e a linha da boca, que sobe no canto.
    f.ball(28.9, 33.45, 0, 0.95, 0.85, 1.1, NOSE, { soft: 80, of: 'couro' });
    f.ball(28.7, 32.6, 0, 0.75, 0.75, 0.4, NOSE, { soft: 80, of: 'couro' });
    for (const s of [1, -1]) {
      f.ball(29.7, 33.45, 0.55 * s, 0.25, 0.28, 0.26, '#0b0807');
      f.limb([[29.1, 32.1, 0.1 * s, 0.13, 0.13], [27.8, 31.7, 1.12 * s, 0.13, 0.13], [25, 31.75, 1.6 * s, 0.13, 0.13], [22.8, 32.3, 2.3 * s, 0.1, 0.1]], 3, '#2a1a17');
    }
  });
  f.stuff = was;
}
