import * as THREE from 'three/webgpu';
import type { Trade } from '../../themes/types';
import { Figure, type Detail } from './figura';
import { person, type Folk } from './gente';

// Carga dos ofícios em cadeia (`trade.ts`): um volume de cada tipo, que vai no ombro, no carrinho e no monte, e o carreteiro com o
// carrinho de mão. Em milésimos, na escala da gente; o volume tem o pé em y = 0 e o comprimento em x.

const WOOD = '#8a6844', DARK = '#4a3a30';

export function goodFigure(good: Trade, d: Detail) {
  const f = new Figure(d), n = f.pick(5, 7, 10);
  if (good === 'lenha') {
    f.add(new THREE.CylinderGeometry(4.4, 4.9, 54, n, 1, true).rotateZ(Math.PI / 2).translate(0, 4.6, 0), '#7a5a40', { soft: 60, grad: [0.72, 1.1, 0, 9] });
    for (const s of [1, -1]) {
      f.add(new THREE.CircleGeometry(4.7, n).rotateY((s * Math.PI) / 2).translate(s * 27, 4.6, 0), '#e0bd86');
      if (f.near) f.add(new THREE.RingGeometry(1.6, 2.5, n).rotateY((s * Math.PI) / 2).translate(s * 27.2, 4.6, 0), '#b98d58');
    }
  } else if (good === 'colheita') {
    f.column([[0, 6, 5.4], [5, 7.6, 6.8], [10, 6.4, 5.8], [12.6, 2.6, 2.6], [15, 3.6, 3.4]], n, '#dcc9a2', { soft: 60, grad: [0.76, 1.06, 0, 13] });
    if (!f.far) f.column([[12, 3, 3], [13.2, 3, 3]], n, '#8a5a34', { soft: 60 }, 0, [false, false]);
  } else {
    f.box(20, 8, 15, 0, 0, 0, WOOD, { grad: [0.78, 1.05, 0, 8] });
    f.box(17, 0.8, 12, 0, 7.6, 0, '#6d8794');
    if (!f.far) for (const [x, z, r] of [[-4, -3, 0.2], [3, 0, -0.15], [-1, 3.6, 0.1]]) f.add(new THREE.SphereGeometry(1, f.pick(4, 5, 8), f.pick(3, 4, 6)).scale(5.6, 1.7, 1.9).rotateY(r).translate(x, 9, z), '#c3d2d8', { soft: 70 });
  }
  return f;
}

/** O carreteiro e o carrinho de mão, vazio: a carga é desenhada em cima dele (`TRAY`). */
export function barrowFigure(folk: Folk, d: Detail) {
  const f = new Figure(d);
  person(f, folk, { hands: [[10, 17.5, 8], [10, 17.5, -8]], walk: true, lean: 3 });
  for (const s of [1, -1]) {
    f.rod([7, 18, s * 8.4], [48, 9, s * 4.4], 1.1, DARK);
    if (!f.far) f.rod([22, 14, s * 7.4], [20, 0.6, s * 8.6], 1, DARK);
    f.box(26, 4, 1.4, 33, 12.6, s * 8.6, WOOD);
  }
  f.box(26, 1.6, 17.6, 33, 11.6, 0, WOOD, { grad: [0.85, 1.05, 11, 14] });
  f.box(1.4, 7, 17.6, 45.6, 12.6, 0, WOOD);
  if (f.near) f.wheel(49, 7.4, 0, 7.4, 2.4, DARK, WOOD, 5, true);
  else f.add(new THREE.CylinderGeometry(7.4, 7.4, 2.4, f.pick(6, 9, 14)).rotateX(Math.PI / 2).translate(49, 7.4, 0), DARK, { soft: 40 });
  return f;
}
/** Onde a carga pousa no carrinho, e no ombro de quem a leva: x, y, z em milésimos. */
export const TRAY = [33, 13.4, 0] as const, SHOULDER = [-1, 33.5, 8] as const;
