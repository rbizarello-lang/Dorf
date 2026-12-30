import * as THREE from 'three/webgpu';
import type { FolkDress, HatStyle } from '../../themes/types';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { BARE, GOWN } from '../gait';
import { capeNear, headNear, personNear, tall } from './genteDeRua';

// Gente do mapa, na proporção de miniatura de maquete: cabeça e mãos um pouco maiores que o natural, para o gesto ler na vista de
// jogo. Em milésimos: 50 de altura (o lib.ts amplia 1,4). A camisa (ou o casaco) leva a cor da instância.

export interface Folk {
  skin: string;
  hat: HatStyle | 'shaved';
  hatColor: string;
  /** A roupa do lugar e da época, no passeio na rua. */
  dress?: FolkDress;
}
export type Tool = 'axe' | 'hoe' | 'sack' | 'staff' | 'wash' | 'plain' | 'rod' | 'walk' | 'basket' | 'watch' | 'plant' | 'moca';

const BOOT = '#33291f', PANTS = '#4b4238', BELT = '#3a2c22', LINEN = '#efe8d8', HAIR = '#4a3426', IRON = '#8a8f96';

export interface Pose {
  /** Mãos (a de z positivo e a de z negativo). */
  hands?: [V3, V3];
  /** Saia comprida no lugar das calças. */
  skirt?: string;
  apron?: string;
  /** Cor das pernas, no lugar da calça e da bota. */
  legs?: string;
  /** Pernas e braços que andam. */
  walk?: boolean;
  /** Sentado (cocheiro, remador): coxas para a frente. */
  sit?: boolean;
  /** Tronco inclinado para a frente, em milésimos no ombro. */
  lean?: number;
}

/** Uma pessoa com o pé (ou o assento) em (ox, oy, oz), ampliada por `s`. */
export function person(f: Figure, folk: Folk, { hands, skirt, apron, legs, walk, sit, lean = 0 }: Pose = {}, ox = 0, oy = 0, oz = 0, s = 1, shirt?: string) {
  if (f.street) return void f.whole(() => personNear(f, folk, { hands, skirt, apron, legs, walk, sit, lean }, ox, oy, oz, s, shirt));
  const X = (x: number, y: number) => ox + (x + lean * Math.max(0, (y - 16) / 18)) * s, Y = (y: number) => oy + y * s, Z = (z: number) => oz + z * s;
  const base = sit ? -13 : 0; // sentado, o quadril fica no assento
  const y = (v: number) => Y(v + base);
  const n = f.pick(4, 6, 8), cloth = shirt ?? '#ffffff', tint = shirt ? 0 : 1;
  const hip = y(17), knee = y(9), bare = legs === folk.skin ? BARE : 0;
  /** O que segue a canela: tudo abaixo do joelho, com a dobra repartida em volta dele. */
  const calf = (h: number) => Math.min(1, Math.max(0, (knee + 1.6 * s - h) / (3.2 * s)));
  const part = (name: Parameters<Figure['human']>[0], x: number, h: number, k: Parameters<Figure['human']>[3], side: number, more: number, fn: () => void) => (walk ? f.human(name, x, h, k, fn, side, more) : fn());
  const worn = (fn: () => void, gown = false) => (walk ? f.worn(ox, hip, y(33), !hands && !oz, fn, gown) : fn());
  // Pernas: calça e bota com o bico para a frente.
  if (!skirt || sit) {
    for (const side of [1, -1]) {
      const z = side * 3.4;
      part('leg', X(0, 0), hip, calf, side, bare, () => {
        if (sit) f.limb([[X(0, 0), y(17), Z(z), 3 * s, 3 * s], [X(9, 0), y(16.5), Z(z), 2.8 * s, 2.7 * s], [X(10.5, 0), y(6), Z(z), 2 * s, 2.2 * s]], f.pick(3, 4, 5), skirt ?? PANTS);
        else f.column([[y(3), 2.2 * s, 2.2 * s, X(0, 0)], ...(f.far || !walk ? [] : [[knee, 2.75 * s, 2.7 * s, X(0.1, 0)] as [number, number, number, number]]), [y(18), 3.3 * s, 3.2 * s, X(0, 0)]], f.pick(3, 4, 5), legs ?? PANTS, { soft: 60 }, Z(z), [false, false]);
      });
      if (f.far) continue;
      const fx = sit ? 11.5 : 0;
      part('leg', X(0, 0), hip, 2, side, BARE, () => f.limb([[X(fx - 2, 0), y(sit ? 4.5 : 2.4), Z(z), 2.3 * s, 2.5 * s], [X(fx + 4.6, 0), y(sit ? 3.4 : 1.4), Z(z), 1.9 * s, 1.4 * s]], f.pick(3, 4, 5), legs ?? BOOT));
    }
  }
  // Debaixo da saia só os pés, que aparecem na passada.
  if (skirt && walk && !f.far) for (const side of [1, -1]) part('leg', X(0, 0), hip, 2, side, BARE + GOWN, () => f.limb([[X(0, 0), y(1.9), Z(side * 3), 1.9 * s, 1.8 * s], [X(6.4, 0), y(1.2), Z(side * 3), 1.4 * s, 1 * s]], f.pick(3, 3, 5), BOOT));
  if (skirt && !sit) worn(() => f.column([[y(0.6), 8.4 * s, 9 * s, X(0, 0)], [y(10), 7 * s, 7.8 * s, X(0, 0)], [y(21), 4.8 * s, 6 * s, X(0, 21)]], n, skirt, { soft: 60, grad: [0.8, 1.05, y(0), y(21)] }, Z(0), [false, false]), true);
  // Casaco: barra aberta, cintura e ombros.
  const hem = skirt || sit ? 19 : 13.5;
  const coat: [number, number, number, number][] = [
    [y(hem), (skirt || sit ? 5 : 6.6) * s, (skirt || sit ? 6.3 : 7.6) * s, X(0, hem)],
    [y(22), 4.9 * s, 6.1 * s, X(0, 22)],
    [y(30), 5.6 * s, 7.4 * s, X(0.4, 30)],
    [y(34.6), 3.9 * s, 5.9 * s, X(0.2, 34.6)],
    [y(36.6), 2 * s, 2.4 * s, X(0.4, 36.6)],
  ];
  worn(() => {
  f.column(f.far ? [coat[0], coat[2], coat[4]] : coat, n, cloth, { tint, soft: 55, grad: [0.78, 1.06, y(hem), y(33)] }, Z(0));
  if (f.near) f.column([[y(21), 5.35 * s, 6.6 * s, X(0, 21)], [y(23), 5.3 * s, 6.55 * s, X(0, 23)]], n, BELT, { soft: 55 }, Z(0), [false, false]);
  });
  if (apron && !f.far) worn(() => f.leaf([[X(6.9, 31), y(31), Z(-4)], [X(6.4, 23), y(22.5), Z(-5)], [X(skirt ? 9.4 : 8, 0), y(skirt ? 5 : 11), Z(-5.6)], [X(skirt ? 9.4 : 8, 0), y(skirt ? 5 : 11), Z(5.6)], [X(6.4, 23), y(22.5), Z(5)], [X(6.9, 31), y(31), Z(4)]], apron), !!skirt);
  // Braços: do ombro ao cotovelo e à mão.
  const rest: [V3, V3] = [[1.5, 16.5, 9.6], [1.5, 16.5, -9.6]];
  (hands ?? rest).forEach((h, i) => {
    const side = i ? -1 : 1, sh: V3 = [0.4, 32.4, side * 6.6];
    const bend = hands ? 1 : 0.35;
    const el: V3 = [(sh[0] + h[0]) / 2 - 2.2 * bend, (sh[1] + h[1]) / 2 - 2.4 * bend, (sh[2] + h[2]) / 2 + side * 1.8];
    // Quem carrega balança só a mão solta; a que segura fica no que segura.
    const loose = !hands || (h[1] <= 17.5 && Math.abs(h[2]) >= 9), elbow = y(sh[1] * 0.765);
    const swing = (fn: () => void) => (loose ? part('arm', X(sh[0], 32), y(sh[1]), (v) => Math.min(1, Math.max(0, (elbow + 1.6 * s - v) / (3.2 * s))), side, hands || oz ? 0.02 : 0, fn) : fn());
    swing(() => {
      const P = (p: V3, r: number): [number, number, number, number, number] => [X(p[0], p[1]), y(p[1]), Z(p[2]), r * s, r * s];
      const k = f.pick(3, 3, 5);
      f.limb(f.far ? [P(sh, 2.6), P(h, 2)] : [P(sh, 2.8), P(el, 2.4), P(h, 1.7)], k, cloth, { tint, soft: 70, grad: [0.85, 1, y(16), y(32)] });
      if (!f.far) f.ball(X(h[0], h[1]), y(h[1]), Z(h[2]), 1.9 * s, 1.9 * s, 1.7 * s, folk.skin);
    });
  });
  // A cabeça olha em volta, menos a de quem leva alguma coisa nela e a de quem vai ao lado do eixo do kit.
  const free = !oz && !(hands && hands[0][1] > 40);
  const top = () => headOf(f, folk, X(1, 42), y(42), Z(0), s, !!skirt, !!walk);
  if (free) f.human('head', X(0.4, 38), y(38), 0, top);
  else top();
  return f;
}

/** Cabeça com chapéu, centro em (x, y, z). */
function headOf(f: Figure, folk: Folk, x: number, y: number, z: number, s: number, woman: boolean, walk = false) {
  if (f.street) return void f.whole(() => headNear(f, folk, x, y - 0.6 * s, z, s, woman));
  const { skin, hat, hatColor } = folk;
  const n = f.pick(5, 7, 10);
  f.ball(x, y, z, 5.7 * s, 6.2 * s, 5.4 * s, skin, { soft: 80, grad: [0.9, 1.05, y - 6, y + 3] });
  if (f.near) {
    f.add(coneAt(x + 5.5 * s, y - 0.7 * s, z, 1.1 * s, 1.2 * s), skin);
    for (const k of [1, -1]) f.leaf([[x + 4.75 * s, y + 0.6 * s, z + k * 2.5 * s], [x + 5 * s, y + 0.6 * s, z + k * 1.5 * s], [x + 4.7 * s, y + 2 * s, z + k * 2 * s]], '#2a2220');
  }
  const ring = (dy: number, r: number, dx = 0): [number, number, number, number] => [y + dy * s, r * s, r * 0.96 * s, x + dx * s];
  // A nuca arredonda só em quem anda, de perto: nos outros o anel a mais não se vê.
  const nape = f.near && walk ? [ring(-4.4, 3.4, -2.6), ring(-1.6, 5.3, -1.7)] : [ring(-4.2, 4.3, -2.4)];
  if (hat === 'straw') {
    if (!f.far) f.column([...nape, ring(2, 5.8, -1)], n, HAIR, { soft: 60 }, z, [false, false]);
    f.column([ring(0.9, 11.6), ring(2.6, 7), ring(3.2, 5.8), ring(7.2, 4.4), ring(8, 1)], n, hatColor, { soft: 30, grad: [0.82, 1.08, y, y + 8 * s] }, z, [true, true]);
    if (f.near) f.column([ring(3, 6.1), ring(4.4, 5.6)], n, '#8a3b2c', { soft: 60 }, z, [false, false]);
  } else if (hat === 'cap') {
    // Touca de linho das mulheres (abas caídas) ou boné de pala.
    if (woman) {
      f.column([ring(-4.8, 3, -2.8), ring(-2.4, 5.4, -2.4), ring(1.8, 6.2, -1.5), ring(4.8, 5.4, -0.8), ring(6.9, 2.2, -1)], n, '#f4efe4', { soft: 70 }, z);
    } else {
      if (!f.far) f.column([...nape, ring(2, 5.8, -0.9)], n, HAIR, { soft: 60 }, z, [false, false]);
      f.column([ring(1.6, 6.1), ring(3.4, 7.2, -0.4), ring(6, 6, -0.6), ring(6.8, 2, -0.6)], n, hatColor, { soft: 55 }, z);
      if (!f.far) f.leaf([[x + 3.6 * s, y + 2.4 * s, z - 4.6 * s], [x + 9 * s, y + 1.2 * s, z - 2.6 * s], [x + 9 * s, y + 1.2 * s, z + 2.6 * s], [x + 3.6 * s, y + 2.4 * s, z + 4.6 * s]], hatColor);
    }
  } else if (hat === 'scarf') {
    f.column([ring(-5, 5.4, -2.8), ring(0.4, 6.1, -1.9), ring(2.8, 6.5, -0.6), ring(5.2, 5.4, -0.4), ring(7.2, 2, -0.6)], n, hatColor, { soft: 70, grad: [0.84, 1.05, y - 5 * s, y + 6 * s] }, z);
    // A tira que prende o lenço e a ponta caída nas costas: sem elas o pano claro lê como cabeleira.
    if (!f.far) f.column([ring(1.8, 6.75, -0.8), ring(3.6, 6.5, -0.7)], n, '#7a4a34', { soft: 60 }, z, [false, false]);
    if (!f.far) f.leaf([[x - 6 * s, y - 1 * s, z], [x - 9.4 * s, y - 7.5 * s, z + 2.4 * s], [x - 7 * s, y - 9.5 * s, z - 1.6 * s]], hatColor);
  } else if (hat === 'hood') {
    f.column([ring(-7.6, 6.2, -1.6), ring(-2, 6, -2.4), ring(3, 6.3, -1), ring(8.4, 2.9, -2.4), ring(11.4, 0.6, -4.4)], n, hatColor, { soft: 65, grad: [0.84, 1.05, y - 7 * s, y + 8 * s] }, z);
    if (!f.far) f.column([ring(-8, 6.2, -0.6), ring(-5, 5.6, -0.4)], n, '#efe9dd', { soft: 60 }, z);
  } else if (hat === 'shaved') return;
  else if (hat === 'helmet') f.ball(x, y, z, 7.6 * s, 7.6 * s, 7.6 * s, hatColor);
  else f.column([ring(-4, 4.8, -2.4), ring(1, 5.8, -1.8), ring(3.4, 6, -0.9), ring(5.8, 4.4, -0.7), ring(7, 1, -0.6)], n, HAIR, { soft: 70 }, z);
}

const coneAt = (x: number, y: number, z: number, r: number, h: number) => new THREE.ConeGeometry(r, h, 4, 1, true).rotateZ(-Math.PI / 2).translate(x, y, z);

/** O aldeão de cada ofício. */
export function folkFigure(tool: Tool, folk: Folk, wood: string, d: Detail): Figure {
  const f = new Figure(d);
  // Quem está de pé tem na rua a altura de gente, e o que ele segura sobe junto.
  if (f.street && tool !== 'wash' && tool !== 'plant') f.lift = tall;
  const stick = (a: V3, b: V3, r: number, c = wood) => f.rod(a, b, r, c, r, f.pick(3, 3, 5));
  switch (tool) {
    case 'axe':
      // Machado erguido à frente: o golpe é o corpo inteiro inclinando.
      person(f, folk, { hands: [[9, 31, 4], [8, 25, 1]], lean: 1, walk: true });
      stick([6.5, 19, 0], [15.5, 55, 4.5], 1.15);
      f.limb([[12.6, 52, 3.6, 1.1, 3], [17, 51, 4.6, 0.9, 4], [21, 50, 5.4, 0.25, 5.4]], 4, IRON, { soft: 30 });
      break;
    case 'hoe':
      person(f, folk, { hands: [[12, 21, 5], [7, 28, 1]], lean: 4, walk: true });
      // Quem anda leva a enxada no ombro: ela gira em volta da mão de cima.
      f.human('tool', 7, f.lift ? f.lift(28) : 28, 3.28, () => {
        stick([2, 34, -3], [30, 2.5, 13], 1.05);
        f.limb([[29, 4, 12.6, 3.4, 0.9], [34, 0.4, 14.6, 4, 0.4]], 4, IRON, { soft: 30 });
      });
      break;
    case 'staff':
      // Pastor: capa curta e o cajado mais alto que ele, com a volta no topo.
      person(f, folk, { hands: [[8, 28, 9], [2, 17, -9.6]], walk: true });
      stick([9, 0, 10], [8.4, 54, 9.4], 1.1);
      f.limb([[8.4, 53, 9.4, 1.1, 1.1], [9.4, 59, 9.4, 1.1, 1.1], [13.6, 59.6, 9.4, 1, 1], [14.6, 55.4, 9.4, 0.8, 0.8]], f.pick(3, 3, 5), wood);
      if (f.street) capeNear(f, '#7a6248');
      else f.worn(0, 17, 33, false, () => f.column([[21, 7.4, 9.2, -0.8], [30, 6.7, 8.5, -0.6], [35.8, 3.4, 4.2, -0.2]], f.pick(4, 6, 8), '#7a6248', { soft: 55, grad: [0.8, 1.05, 21, 35] }, 0, [false, false]));
      break;
    case 'plain':
      person(f, folk, { hands: [[14, 25, 6], [14, 25, -6]], apron: LINEN });
      break;
    case 'rod':
      person(f, folk, { hands: [[12, 26, 4], [7, 23, 1]] });
      stick([3, 21, 1], [62, 50, 9], 0.8);
      f.rod([62, 50, 9], [62, 0, 9], 0.28, '#e8e4d8');
      if (!f.far) {
        f.column([[0, 4.4, 4.4, -5], [6, 5.6, 5.6, -5]], f.pick(4, 6, 8), '#c9a45c', { grad: [0.75, 1.05, 0, 6] }, -14, [false, false]);
        f.add(new THREE.CircleGeometry(4.8, f.pick(4, 6, 8)).rotateX(-Math.PI / 2).translate(-5, 4.6, -14), '#7d93a0');
      }
      break;
    case 'walk':
      person(f, folk, { walk: true });
      break;
    case 'moca': {
      // Moça de cesta no braço e xale nos ombros.
      person(f, folk, { hands: [[7.6, 24, 8.6], [1.5, 16.5, -9.6]], skirt: '#5d5a6b', walk: true });
      const shawl = '#c7b48f';
      if (f.street) capeNear(f, shawl, 27);
      else f.column([[25.5, 6.1, 8.8, -0.6], [31, 6.3, 8.4, -0.3], [36.2, 3, 3.8, 0]], f.pick(4, 6, 8), shawl, { soft: 55, grad: [0.84, 1.06, 25, 36] }, 0, [false, false]);
      // A cesta pende da dobra do braço, com a alça e o pano por cima.
      const at = 4.2, z = 12.4, n = f.pick(4, 6, 9);
      f.column([[14, 3.8, 3.2, at], [19, 5.4, 4.6, at]], n, '#c9a45c', { soft: 45, grad: [0.72, 1.05, 14, 19] }, z);
      if (!f.far) f.ball(at, 19, z, 4.6, 1.9, 3.8, LINEN);
      if (f.near) f.limb([[at - 5, 18.6, z, 0.5, 0.5], [at - 3, 23.6, z - 1, 0.5, 0.5], [at + 3, 23.6, z - 1, 0.5, 0.5], [at + 5, 18.6, z, 0.5, 0.5]], 3, '#a8834a');
      break;
    }
    case 'watch': {
      // Vigia: capote comprido, a lanterna no braço estendido e a alabarda na outra mão.
      person(f, folk, { hands: [[15, 27, 10], [3, 22, -11]], walk: true });
      f.rod([15, 27, 10], [15, 22, 10], 0.35, '#2a2622');
      f.box(8.4, 9.6, 8.4, 15, 11.6, 10, '#ffe0a0', { glow: 1 });
      f.column([[21, 6, 6, 15], [24.4, 0.7, 0.7, 15]], 4, '#2a2622', {}, 10, [true, false]);
      f.box(9.2, 1.1, 9.2, 15, 10.6, 10, '#2a2622');
      stick([3, 0, -11.5], [3, 55, -11.5], 0.95);
      f.limb([[3, 53, -11.5, 0.5, 2.2], [3.2, 62, -11.5, 0.2, 0.3]], 4, IRON, { soft: 30 });
      if (f.street) capeNear(f, '#3d4450', 9);
      else f.worn(0, 17, 33, false, () => f.column([[9, 7.6, 8.6, -0.6], [22, 6, 7.2, -0.5], [34, 5, 7, -0.2], [36.6, 2.6, 3.2, 0]], f.pick(4, 6, 8), '#3d4450', { soft: 55, grad: [0.75, 1.05, 9, 34] }, 0, [false, false]));
      break;
    }
    case 'basket': {
      person(f, folk, { hands: [[3, 49.5, 9], [1.5, 17, -9.6]], skirt: '#6d4f45', apron: LINEN, walk: true });
      const n = f.pick(5, 7, 10);
      f.column([[48.6, 6.4, 6.4], [54.5, 10.4, 10.4]], n, '#c9a45c', { grad: [0.72, 1.05, 48, 55], soft: 40 });
      // Pães e maçãs num pano: o que se lê é o monte de coisas redondas.
      const load: [number, number, number, number, string][] = [[-3.4, 56, 3, 4.2, '#d9a25a'], [3.6, 56, -2.6, 4, '#b8402c'], [2.6, 56.4, 4, 3.6, '#8fae5a'], [-3, 56, -4, 3.8, '#c98a45']];
      for (const [x, y, z, r, c] of f.far ? load.slice(0, 2) : load) f.ball(x, y, z, r, r * 0.8, r, c);
      break;
    }
    case 'wash': {
      // Lavadeira ajoelhada na beira, o tronco sobre a pedra e o pano.
      f.column([[0.4, 11, 8.6, -4], [6, 9.6, 8, -4], [12, 6, 6.4, -2]], f.pick(4, 6, 8), '#6d4f45', { soft: 60, grad: [0.8, 1.05, 0, 12] });
      const n = f.pick(4, 6, 8);
      f.column([[9, 5, 6.2, -2.4], [17, 5, 6.8, 5], [22, 3.6, 5.6, 9.4], [24, 2, 2.4, 11]], n, '#ffffff', { tint: 1, soft: 55, grad: [0.8, 1.05, 9, 23] });
      for (const s of [1, -1]) {
        f.limb([[7, 20, s * 6.4, 2.5, 2.5], [14, 13, s * 7, 2.2, 2.2], [21, 6.4, s * 3.4, 1.6, 1.6]], f.pick(3, 3, 5), '#ffffff', { tint: 1, soft: 70 });
        if (!f.far) f.ball(21.6, 6, s * 3, 1.9, 1.7, 1.7, folk.skin);
      }
      headOf(f, folk, 14.4, 28.4, 0, 1, true);
      f.limb([[16, 1.6, 0, 7, 2.4], [31, 1.4, 0, 6, 2]], f.pick(4, 5, 7), '#8f8a80');
      f.limb([[18, 4.4, 0, 5, 0.9], [25, 4.8, 1, 5.6, 1.3], [33, 2.4, 2, 4, 0.7]], f.pick(4, 5, 6), '#f3eee2');
      break;
    }
    case 'plant': {
      // Quem planta ou colhe o arroz: dobrado para a frente, o chapéu largo virado para a água e o maço de mudas na mão.
      for (const s of [1, -1]) f.column([[0, 2.1, 2.1, -1], [18, 3.2, 3, -2]], f.pick(3, 4, 5), '#3f4650', { soft: 60 }, s * 3.6, [false, false]);
      f.limb([[-3, 18, 0, 6, 5.4], [5, 23, 0, 6.8, 5.2], [14, 25.6, 0, 5, 3.6]], f.pick(4, 6, 8), '#ffffff', { tint: 1, soft: 60, grad: [0.8, 1.05, 14, 28] });
      f.ball(20.5, 25.4, 0, 5.2, 5.4, 5, folk.skin);
      f.add(new THREE.ConeGeometry(13.5, 8, f.pick(6, 8, 12)).rotateZ(-0.75).translate(23, 29.6, 0), '#d8c07a', { grad: [0.85, 1.08, 24, 34] });
      f.limb([[12, 23, 6, 2.2, 2.2], [20, 13, 8, 1.8, 1.8], [26, 4, 8, 1.4, 1.4]], f.pick(3, 3, 5), folk.skin);
      f.limb([[12, 23, -6, 2.2, 2.2], [16, 15, -9, 1.8, 1.8], [20, 12, -10, 1.4, 1.4]], f.pick(3, 3, 5), folk.skin);
      for (let i = 0; i < f.pick(1, 3, 5); i++) f.leaf([[19.4, 11, -10], [20.6, 11, -10], [20 + (i - 2) * 1.6, 23 - (i % 2) * 3, -10 - (i % 3) * 1.4]], '#7fb26e');
      break;
    }
    default:
      // Carregador: o saco nas costas, seguro por cima do ombro.
      person(f, folk, { hands: [[4, 33.6, 7.6], [1.5, 16.5, -9.6]], walk: true, lean: 2.4 });
      f.limb([[-10, 19, 0, 5, 3], [-11.5, 27, 0, 7.4, 6.4], [-6.6, 36, 2, 5, 4.4], [-1, 38.6, 5, 1.8, 1.6]], f.pick(4, 6, 8), '#c8b088', { soft: 60, grad: [0.8, 1.06, 18, 38] });
  }
  return f;
}
