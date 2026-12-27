import * as THREE from 'three/webgpu';
import type { KitPart } from './brasil';

// Moitas de lavoura folha por folha (o café) e o papiro, para a vista de perto. A copa num poliedro só lia como bola facetada, e o
// penacho do papiro como um disco. De longe a planta continua na versão leve (`cropFarGeometry`).

type P3 = [number, number, number];

/** Triângulos com a normal pronta (`nrm`) e um fator de claro por vértice (`shade`), que o `kit` põe na cor. */
class Folhas {
  private pos: number[] = [];
  private nrm: number[] = [];
  private shade: number[] = [];

  tri(a: P3, b: P3, c: P3, n: P3, shade: P3) {
    // A frente do triângulo olha para o lado da normal: o material desenha os dois lados e vira a normal de quem é visto por trás.
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const front = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
    this.pos.push(...a, ...(front ? b : c), ...(front ? c : b));
    const l = Math.hypot(...n);
    for (let k = 0; k < 3; k++) this.nrm.push(n[0] / l, n[1] / l, n[2] / l);
    this.shade.push(shade[0], shade[front ? 1 : 2], shade[front ? 2 : 1]);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('nrm', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('shade', new THREE.Float32BufferAttribute(this.shade, 1));
    return g;
  }
}

const lcg = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Andares de folhas: altura do pé da folha, alcance, quantas, quanto a ponta cai e a meia largura. */
type Andar = readonly [y: number, r: number, n: number, drop: number, w: number];

/**
 * Copa de folhas em andares, cada folha um losango de 2 triângulos. A normal vai para fora e para cima, a mesma na folha inteira: a moita
 * recebe a luz como um volume, sem facetas.
 */
function leafyBush(tiers: readonly Andar[], seed: number): THREE.BufferGeometry {
  const f = new Folhas(), r = lcg(seed);
  let turn = 0;
  for (const [y, reach, n, drop, w] of tiers) {
    turn += 0.5;
    for (let i = 0; i < n; i++) {
      const a = ((i + turn) / n) * Math.PI * 2 + (r() - 0.5) * 0.5, c = Math.cos(a), s = Math.sin(a);
      const len = reach * (0.86 + r() * 0.28), dy = (r() - 0.5) * 0.008, lit = 0.92 + r() * 0.2;
      const at = (d: number, side: number, up: number): P3 => [c * d - s * side, y + dy + up, s * d + c * side];
      const foot = at(len * 0.12, 0, 0), tip = at(len, 0, -drop), l = at(len * 0.58, w, 0.004), q = at(len * 0.58, -w, 0.004);
      const nor: P3 = [c * 0.8, 1, s * 0.8];
      f.tri(foot, l, tip, nor, [0.78 * lit, 1.02 * lit, 1.16 * lit]);
      f.tri(foot, tip, q, nor, [0.78 * lit, 1.16 * lit, 0.96 * lit]);
    }
  }
  return f.geometry();
}

const TETRA = (r: number, x: number, y: number, z: number) => new THREE.TetrahedronGeometry(r, 0).translate(x, y, z);

/** Folhas que saem da massa da moita, grandes e poucas: miúdas demais, o traço escuro de cada uma cobre a cor. */
const CAFE: readonly Andar[] = [[0.026, 0.037, 5, 0.011, 0.0145], [0.05, 0.032, 5, 0.006, 0.013], [0.066, 0.017, 3, -0.004, 0.011]];

/** Massa do cafeeiro, com a luz correndo sem quina (`round`): é dela que vem o volume. */
const miolo = (): KitPart => ({ geo: new THREE.IcosahedronGeometry(0.0255, 0).scale(1, 1.25, 1).translate(0, 0.034, 0), color: '#fff', tint: 1, grad: [0.66, 0.98, 0.005, 0.062], round: true });

/** Café: ramos em andares, com as cerejas vermelhas nas pontas. */
export function coffeeParts(): KitPart[] {
  return [
    { geo: leafyBush(CAFE, 15), color: '#fff', tint: 1 },
    miolo(),
    ...([[0.021, 0.034, 0.012], [-0.02, 0.04, -0.012], [0.003, 0.05, 0.023]] as const).map(([x, y, z]): KitPart => ({ geo: TETRA(0.0072, x, y, z), color: '#c0282a' })),
  ];
}

/** O mesmo pé em florada: as flores brancas no lugar das cerejas. */
export function coffeeBloomParts(): KitPart[] {
  return [
    { geo: leafyBush(CAFE, 15), color: '#fff', tint: 1 },
    miolo(),
    ...([[0.022, 0.042, 0.01], [-0.021, 0.046, -0.011], [0.005, 0.058, 0.02], [-0.008, 0.054, -0.021], [0.002, 0.068, 0]] as const).map(([x, y, z]): KitPart => ({ geo: TETRA(0.0085, x, y, z), color: '#f8f6ef' })),
  ];
}

/** Penacho do papiro: raios largos que se abrem do alto da haste e caem na ponta, com vãos entre eles. */
const RAYS = 7;
const STEMS: readonly P3[] = [[0, 0, 0.128], [0.017, -0.012, 0.106], [-0.016, 0.013, 0.117]];

export function papyrusParts(): KitPart[] {
  const stems = new Folhas(), heads = new Folhas(), r = lcg(41);
  for (const [x, z, h] of STEMS) {
    for (const a of [0.4, 0.4 + Math.PI / 2]) {
      const c = Math.cos(a) * 0.0036, s = Math.sin(a) * 0.0036;
      stems.tri([x - c, 0, z - s], [x + c, 0, z + s], [x, h, z], [s * 100, 0.7, -c * 100], [0.85, 0.85, 1.25]);
    }
    const turn = r() * 6;
    for (let i = 0; i < RAYS; i++) {
      const a = turn + (i / RAYS) * Math.PI * 2 + (r() - 0.5) * 0.3, c = Math.cos(a), s = Math.sin(a), len = 0.0245 * (0.86 + r() * 0.3), w = 0.0084;
      const at = (d: number, side: number, up: number): P3 => [x + c * d - s * side, h + up, z + s * d + c * side];
      // A mesma normal no penacho inteiro: raio a raio, o traço de tinta contornava cada um e o papiral escurecia.
      const nor: P3 = [0, 1, 0], lit = 1.12 + r() * 0.16, core = at(0, 0, 0), tip = at(len, 0, 0.002 - r() * 0.004);
      heads.tri(core, at(len * 0.62, w, 0.006), tip, nor, [0.9, lit, lit * 1.1]);
      heads.tri(core, tip, at(len * 0.62, -w, 0.006), nor, [0.9, lit * 1.1, lit]);
    }
  }
  return [{ geo: stems.geometry(), color: '#fff', tint: 1 }, { geo: heads.geometry(), color: '#fff', tint: 1 }];
}
