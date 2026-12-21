import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';

// Moinho d'água e roda de engenho (geometria procedural, sem arquivo de arte). Recebem as primitivas de lib.ts por
// parâmetro (`KitTools`), como `kits/brasil.ts`. A casa tem a frente (porta) em +z, a cumeeira ao longo de z e a parede
// da roda em +x; a roda é um kit à parte (eixo em x, centro na origem) para girar com `'spin-x'` na `Life`.

type Col = THREE.ColorRepresentation;

/** Prisma de telhado de duas águas (cumeeira ao longo de z), de largura `w`, comprimento `d`, subindo `rh` do beiral (y). */
function gablePrism(w: number, d: number, y: number, rh: number): THREE.BufferGeometry {
  const [x, z] = [w / 2, d / 2];
  const Lf = [-x, y, z], Rf = [x, y, z], Tf = [0, y + rh, z], Lb = [-x, y, -z], Rb = [x, y, -z], Tb = [0, y + rh, -z];
  const pos = [
    ...Lf, ...Rf, ...Tf, // empena da frente
    ...Rb, ...Lb, ...Tb, // empena de trás
    ...Rf, ...Rb, ...Tf, ...Rb, ...Tb, ...Tf, // água +x
    ...Lf, ...Tf, ...Lb, ...Lb, ...Tf, ...Tb, // água -x
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  return g;
}

/**
 * Roda d'água de pás: eixo em x e centro na origem. Dois aros, quatro diâmetros de raios no plano do meio, `blades` pás
 * e o eixo. ~290 triângulos com 8 pás; `r` é o raio até a ponta das pás e `w` a largura (em x).
 */
export function millWheelGeometry(T: KitTools, r: number, w: number, wood: Col, iron: Col, blades = 8): THREE.BufferGeometry {
  const parts: KitPart[] = [{ geo: T.cyl(0.006, 0.006, w + 0.03, 6).rotateZ(Math.PI / 2).translate(-0.003, 0, 0), color: iron }];
  for (const s of [-1, 1]) parts.push({ geo: new THREE.TorusGeometry(r, 0.0045, 3, 10).rotateY(Math.PI / 2).translate((s * w) / 2, 0, 0), color: iron });
  for (let i = 0; i < 4; i++) parts.push({ geo: new THREE.BoxGeometry(0.0045, r * 2, 0.0045).rotateX((i * Math.PI) / 4), color: wood });
  for (let i = 0; i < blades; i++) parts.push({ geo: new THREE.BoxGeometry(w, 0.006, r * 0.38).translate(0, r - r * 0.12, 0).rotateX((i / blades) * Math.PI * 2), color: wood });
  return T.kit(parts);
}

/**
 * Casa do moinho d'água: paredes e telhado do tema (`lw`, `lr`), embasamento de pedra, porta e janelas, e na parede +x o
 * mancal onde o eixo da roda entra (a roda é o kit `wheel:mill`). ~80 triângulos.
 */
export function waterMillGeometry(T: KitTools, wall: Col, roof: Col, win: Col, wood: Col, stone: Col): THREE.BufferGeometry {
  const parts: KitPart[] = [
    { geo: T.box(0.098, 0.012, 0.138, 0, -0.002), color: stone },
    { geo: T.box(0.09, 0.056, 0.13, 0, 0.008), color: wall, grad: [0.9, 1.03, 0, 0.06] },
    { geo: gablePrism(0.118, 0.152, 0.062, 0.05), color: roof },
    { geo: T.box(0.018, 0.03, 0.004, 0.012, 0.01, 0.0645), color: '#4a3326' },
    { geo: T.box(0.012, 0.014, 0.004, -0.02, 0.03, 0.0645), color: win, glow: 1 },
    { geo: T.box(0.012, 0.014, 0.004, 0, 0.074, 0.0645), color: win, glow: 1 },
    { geo: T.box(0.004, 0.014, 0.012, -0.0455, 0.03, 0.02), color: win, glow: 1 },
    // Mancal de madeira na parede da roda, onde o eixo entra na casa.
    { geo: T.box(0.012, 0.012, 0.012, 0.0505, 0.036, 0), color: wood },
  ];
  return T.kit(parts);
}
