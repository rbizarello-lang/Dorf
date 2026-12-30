import * as THREE from 'three/webgpu';
import type { V3 } from './escultura';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';
import type { Marcher } from '../parade';

// Cortejo da barca sagrada (`Theme.parade`, `parade.ts`): a barca de Amon, como nos relevos de Karnak e de Medinet Habu (casco em
// crescente com a cabeça de carneiro nas duas pontas, santuário coberto de véu e varais nos ombros), e quem vai com ela. Em milésimos,
// na escala da gente, de frente para +x.

/** Altura do varal e o lado dele, no ombro de quem carrega. */
const POLE = { y: 37, z: 17 };
/** O lado de quem carrega, em milésimos: por fora do varal. */
export const BEARER_SIDE = 25.6;
const GOLD = '#e8b23c', DEEP = '#b97f22', LAPIS = '#2a4b8d', CARNELIAN = '#b8402c', VEIL = '#f8f2e2', EBONY = '#3a2a20';

export function barqueFigure(d: Detail) {
  const f = new Figure(d), n = f.pick(4, 6, 10);
  for (const s of [1, -1]) {
    f.rod([-140, POLE.y, s * POLE.z], [140, POLE.y, s * POLE.z], 1.9, DEEP, 1.9, f.pick(3, 4, 6));
    if (!f.far) for (const e of [1, -1]) f.ball(e * 141, POLE.y, s * POLE.z, 3, 3, 3, GOLD);
  }
  // Andor e casco em crescente: as pontas sobem e se fecham em flor.
  f.box(124, 4.4, 41, 0, 37.6, 0, DEEP, { grad: [0.8, 1.06, 37, 42] });
  if (!f.far) for (const s of [1, -1]) for (let i = 0; i < f.pick(1, 5, 9); i++) f.box(6, 3, 0.8, -52 + (i * 104) / (f.pick(1, 5, 9) - 1 || 1), 38.4, s * 20.8, i % 2 ? LAPIS : CARNELIAN);
  const hull: [number, number, number, number, number][] = [[-128, 88, 0, 1.6, 2.4], [-112, 72, 0, 3.4, 4], [-84, 56, 0, 9, 7], [-44, 49, 0, 14, 8], [0, 47.4, 0, 15.6, 8], [44, 49, 0, 14, 8], [84, 56, 0, 9, 7], [112, 72, 0, 3.4, 4], [128, 88, 0, 1.6, 2.4]];
  f.limb(f.far ? hull.filter((_, i) => i % 2 === 0) : hull, n, (_x, y, z) => (Math.abs(z) > 5 && y > 49 && y < 54 ? LAPIS : GOLD), { soft: 55, grad: [0.74, 1.1, 40, 62] });
  for (const e of [1, -1]) {
    // Cabeça de carneiro sobre o colar largo, com os chifres enrolados e o disco do sol.
    const x = e * 127;
    f.add(new THREE.CylinderGeometry(15, 15, 2.6, f.pick(6, 9, 14)).rotateZ(Math.PI / 2).translate(x + e * 1.5, 88, 0), (_a, y, z) => (Math.hypot(y - 88, z) > 10 ? CARNELIAN : LAPIS));
    f.limb([[x + e, 97, 0, 5, 5], [x + e * 7, 101, 0, 5.4, 5.6], [x + e * 15, 97, 0, 3, 3.4]], f.pick(4, 5, 8), GOLD);
    if (!f.far) for (const s of [1, -1]) f.limb([[x + e * 3, 104, s * 4, 2, 2], [x - e * 2, 102, s * 9, 1.8, 1.8], [x + e * 1, 95, s * 10, 1.5, 1.5], [x + e * 6, 95, s * 8.6, 0.8, 0.8]], f.pick(3, 4, 5), LAPIS);
    f.add(new THREE.CylinderGeometry(7.6, 7.6, 2, f.pick(6, 8, 14)).rotateZ(Math.PI / 2).translate(x + e * 4, 113, 0), '#e0532e', { glow: 0.12 });
  }
  // Santuário, o que se lê de longe: o véu branco cobre as paredes e sobra dos lados, entre a barra azul e a cornija, e o dossel de listras vai alto.
  f.box(52, 46, 25, 0, 53, 0, GOLD, { grad: [0.82, 1.06, 53, 99] });
  for (const s of [1, -1]) {
    f.leaf([[-29, 53, s * 14], [29, 53, s * 14], [27, 97, s * 13], [-27, 97, s * 13]], VEIL, { grad: [0.88, 1.06, 53, 97] });
    f.leaf([[-29, 53, s * 14.4], [29, 53, s * 14.4], [28.6, 61, s * 14.3], [-28.6, 61, s * 14.3]], LAPIS);
    f.leaf([[s * 28, 53, -13.6], [s * 28, 53, 13.6], [s * 26.4, 97, 12.8], [s * 26.4, 97, -12.8]], VEIL);
  }
  f.column([[98, 27, 13.4], [101, 28, 14], [107, 33, 18.6]], 4, (_x, y) => (y > 103 ? LAPIS : GOLD), {}, 0, [false, true]);
  for (const [x, z] of f.far ? [] : ([[-45, 15], [-45, -15], [45, 15], [45, -15]] as const)) f.rod([x, 52, z], [x, 114, z], 1.6, LAPIS, 1.6, f.pick(3, 4, 6));
  // Dossel de linho branco, com as barras azul e encarnada nas pontas e o friso dourado em volta. Todo de listras, lia como barraca de feira.
  for (const [x, w, c] of [[0, 62, VEIL], [36, 10, LAPIS], [-36, 10, LAPIS], [45.5, 9, CARNELIAN], [-45.5, 9, CARNELIAN]] as const) f.box(w, 3.4, 38, x, 114, 0, c, { grad: [0.92, 1.06, 114, 118] });
  for (const s of [1, -1]) f.box(103, 5, 1.4, 0, 112.4, s * 19.4, GOLD);
  // Remos de leme na popa.
  if (!f.far) for (const s of [1, -1]) f.rod([-66, 84, s * 10], [-104, 46, s * 18], 1.2, EBONY);
  return f;
}

/** Quem vai no cortejo. O pano claro leva a cor da instância. */
export function marcherFigure(kind: Marcher, folk: Folk, d: Detail) {
  const f = new Figure(d), k = f.pick(3, 3, 5);
  // Sacerdotes de cabeça raspada, como mandava o rito; quem leva a oferenda vai de lenço.
  const priest: Folk = { ...folk, hat: 'shaved' };
  if (kind === 'carregador') person(f, priest, { hands: [[7, 35, 7.6], [7, 35, -7.6]], legs: folk.skin, walk: true, lean: 1.4 });
  else if (kind === 'estandarte') {
    person(f, priest, { hands: [[9, 30, 3], [8, 21, 1.6]], legs: folk.skin, walk: true });
    // Leque de plumas de avestruz em cabo comprido.
    f.rod([9.4, 6, 2.6], [8, 88, 2], 1.1, DEEP, 1, k);
    f.ball(8, 89, 2, 3.4, 3.8, 3.8, GOLD);
    // De viés: de frente para quem anda, ele sumiria visto de lado.
    const m = f.pick(4, 7, 9), P = (a: number, r: number): V3 => [8 + Math.cos(a) * r, 92 + Math.sin(a) * r * 1.7, 2 + Math.cos(a) * r * 1.3];
    for (let i = 0; i < m; i++) {
      const a = 0.18 + ((Math.PI - 0.36) * i) / m, b = 0.18 + ((Math.PI - 0.36) * (i + 1)) / m;
      f.leaf([P(a, 4), P(a, 17), P((a + b) / 2, 21), P(b, 17), P(b, 4)], i % 2 ? '#f4ecd8' : LAPIS);
      if (!f.far) f.leaf([P(a, 20.5), P((a + b) / 2, 25), P(b, 20.5), P((a + b) / 2, 18)], CARNELIAN);
    }
  } else if (kind === 'sacerdote') {
    person(f, priest, { hands: [[17, 27, 3], [5, 17, -9.6]], legs: folk.skin, walk: true });
    // Pele de leopardo atravessada no peito e o braço do incenso.
    if (!f.far) f.leaf([[5.8, 33, -6], [6.8, 25, -5], [7.2, 15, 1], [6.8, 14, 7], [6.4, 24, 6], [4.6, 34, 4]], '#d9a24a');
    f.rod([13, 27, 3], [29, 28, 3], 0.9, GOLD, 0.9, k);
    f.column([[27.6, 1.6, 1.6, 29], [31.4, 3.4, 3.4, 29]], f.pick(4, 5, 8), GOLD, {}, 3);
    f.ball(29, 32, 3, 2, 1.4, 2, '#ff9a4a', { glow: 1 });
  } else {
    // Oferenda: a bandeja no alto, com pães, uvas e lótus.
    person(f, folk, { hands: [[6, 49, 8], [6, 49, -8]], skirt: '#f2ead8', walk: true });
    f.add(new THREE.CylinderGeometry(13, 11, 2, f.pick(6, 8, 12)).translate(2, 51, 0), '#c98a3a');
    for (const [x, z, r, c] of ([[-4, -3, 4.6, '#d9a25a'], [6, 4, 4.4, '#7a3a5a'], [4, -6, 4, '#8fae5a'], [-3, 5, 3.8, '#d9a25a']] as const).slice(0, f.pick(2, 4, 4))) f.ball(x, 54, z, r, r * 0.8, r, c);
    if (!f.far) for (const a of [0.4, 2.2, 4.3]) f.leaf([[2, 53, 0], [2 + Math.cos(a) * 5, 64, Math.sin(a) * 5 - 1.6], [2 + Math.cos(a) * 6, 67, Math.sin(a) * 6], [2 + Math.cos(a) * 5, 64, Math.sin(a) * 5 + 1.6]], '#8fb0ea');
  }
  return f;
}
