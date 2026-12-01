import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';

// Kits do modo Fazenda (src/core/farm.ts): silo, caixa-d'água, carroça e a sede. Geometria procedural, sem arquivo de arte. O celeiro, o
// poço, o moinho e o curral reaproveitam os kits que já existem (`barn`, `well`, `mill` + `sails`, `fence`). Convenções do lib: a frente (porta)
// fica em +z, a carroça olha para +x e todos ficam sobre o chão (y = 0); `tint = 1` deixa a cor da instância tingir a parte.

export interface FarmColors {
  /** Parede e telhado da casa do tema (a sede) e a madeira. */
  walls: string;
  roofs: string;
  wood: string;
  window: string;
  /** Cores do celeiro do tema: o silo as empresta para a cúpula e as cintas. */
  barn: [string, string, string];
}

const DOOR = '#5a3b26';

/** Cilindro deitado ao longo de z (roda de carroça), com a base em (x, y, z). */
const disc = (r: number, t: number, seg: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, t, seg).rotateX(Math.PI / 2).translate(x, y, z);

/** Telhado de duas águas: prisma de `w` (ao longo de x) por `d`, com a cumeeira `h` acima de `y`. */
const gable = (w: number, d: number, h: number, y: number, x = 0, z = 0) =>
  new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(w, h * 1.5, d / 1.732).translate(x, y + h * 0.5, z);

/** Silo: torre de 6 lados com uma cinta, cúpula na cor do telhado do celeiro do tema, escada e porta (≤ 130 triângulos). */
export function siloGeometry(T: KitTools, c: FarmColors): THREE.BufferGeometry {
  const { box, cyl } = T;
  const [wall, roof, detail] = c.barn;
  return T.kit([
    { geo: cyl(0.034, 0.036, 0.012, 6), color: '#9a9082' },
    { geo: cyl(0.03, 0.032, 0.15, 6, 0, 0.012), color: '#d6d8dc', tint: 0.25, grad: [0.85, 1.08, 0.012, 0.16] },
    { geo: cyl(0.0325, 0.0325, 0.006, 6, 0, 0.08), color: detail },
    { geo: new THREE.ConeGeometry(0.034, 0.042, 6, 1, true).translate(0, 0.162 + 0.021, 0), color: roof, tint: 0.4 },
    { geo: new THREE.OctahedronGeometry(0.004, 0).translate(0, 0.21, 0), color: detail },
    { geo: box(0.014, 0.024, 0.004, 0, 0.012, 0.0325), color: DOOR },
    { geo: box(0.003, 0.15, 0.003, 0.012, 0.012, 0.034), color: wall },
    { geo: box(0.003, 0.15, 0.003, -0.012, 0.012, 0.034), color: wall },
  ]);
}

/** Caixa-d'água: tanque de 6 lados sobre quatro pés travados, tampa cônica e bica (≤ 130 triângulos). */
export function tankGeometry(T: KitTools, c: FarmColors): THREE.BufferGeometry {
  const { box, cyl } = T;
  const parts: KitPart[] = [];
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push({ geo: box(0.006, 0.1, 0.006, x * 0.026, 0, z * 0.026), color: c.wood });
  parts.push(
    { geo: box(0.058, 0.004, 0.003, 0, 0.045, 0.026), color: c.wood },
    { geo: cyl(0.04, 0.04, 0.012, 6, 0, 0.1), color: c.wood },
    { geo: cyl(0.038, 0.038, 0.05, 6, 0, 0.108), color: '#a9b4b8', tint: 0.3, grad: [0.85, 1.08, 0.108, 0.158] },
    { geo: new THREE.ConeGeometry(0.042, 0.024, 6, 1, true).translate(0, 0.158 + 0.012, 0), color: c.barn[1], tint: 0.4 },
    { geo: box(0.006, 0.006, 0.03, 0, 0.1, -0.05), color: '#7d868a' },
  );
  return T.kit(parts);
}

/** Carroça de colheita: caixa com laterais sobre duas rodas, varais para a frente (+x) e dois sacos de grão (≤ 130 triângulos). */
export function cartGeometry(T: KitTools, c: FarmColors): THREE.BufferGeometry {
  const { box } = T;
  const parts: KitPart[] = [
    { geo: box(0.1, 0.006, 0.058, 0, 0.022), color: c.wood },
    { geo: box(0.1, 0.022, 0.004, 0, 0.028, 0.029), color: c.wood, grad: [0.85, 1.05, 0.028, 0.05] },
    { geo: box(0.1, 0.022, 0.004, 0, 0.028, -0.029), color: c.wood, grad: [0.85, 1.05, 0.028, 0.05] },
    { geo: box(0.07, 0.003, 0.003, 0.085, 0.019, 0.016), color: c.wood },
    { geo: box(0.07, 0.003, 0.003, 0.085, 0.019, -0.016), color: c.wood },
    { geo: disc(0.02, 0.004, 6, 0.006, 0.02, 0.036), color: '#6a4a32' },
    { geo: disc(0.02, 0.004, 6, 0.006, 0.02, -0.036), color: '#6a4a32' },
  ];
  for (const [x, z, s] of [[-0.03, 0.012, 1], [0.012, -0.01, 0.9]]) {
    parts.push({ geo: new THREE.OctahedronGeometry(0.014 * s, 0).scale(1, 0.85, 1).translate(x, 0.04, z), color: '#d9c9a0', tint: 0.2 });
  }
  return T.kit(parts);
}

/** Sede: a casa grande da fazenda completa, de dois volumes (corpo e ala), com varanda de pilares na frente (+z) e chaminé. */
export function farmhouseGeometry(T: KitTools, c: FarmColors): THREE.BufferGeometry {
  const { box } = T;
  const parts: KitPart[] = [
    { geo: box(0.1, 0.012, 0.075, 0, 0, -0.004), color: '#8a8478' },
    // Corpo principal, cumeeira ao longo de x.
    { geo: box(0.094, 0.05, 0.06, 0, 0.012, -0.004), color: c.walls, tint: 0.5, grad: [0.88, 1.05, 0.012, 0.062] },
    { geo: gable(0.108, 0.075, 0.034, 0.062, 0, -0.004), color: c.roofs, tint: 0.6 },
    // Ala para trás (-z), cumeeira ao longo de z.
    { geo: box(0.05, 0.04, 0.05, -0.022, 0.012, -0.058), color: c.walls, tint: 0.5 },
    { geo: gable(0.056, 0.064, 0.028, 0.052).rotateY(Math.PI / 2).translate(-0.022, 0, -0.058), color: c.roofs, tint: 0.6 },
    // Varanda: piso, quatro pilares e cobertura de uma água.
    { geo: box(0.09, 0.004, 0.026, 0, 0.012, 0.04), color: c.wood },
    ...[-0.04, -0.013, 0.013, 0.04].map((x) => ({ geo: box(0.004, 0.036, 0.004, x, 0.016, 0.051), color: '#efe6d2' })),
    { geo: box(0.1, 0.004, 0.03).rotateX(0.2).translate(0, 0.05, 0.043), color: c.roofs, tint: 0.6 },
    { geo: box(0.014, 0.034, 0.004, 0, 0.012, 0.027), color: DOOR },
    ...[-0.03, 0.03].map((x) => ({ geo: box(0.014, 0.016, 0.004, x, 0.03, 0.027), color: c.window, glow: 1 })),
    { geo: box(0.014, 0.034, 0.014, 0.03, 0.05, -0.014), color: '#8a6a58' },
  ];
  return T.kit(parts);
}
