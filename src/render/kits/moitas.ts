import * as THREE from 'three/webgpu';
import type { KitPart } from './brasil';

// Moitas de lavoura folha por folha (o café) e o papiro, para a vista de perto. A copa num poliedro só lia como bola facetada, e o
// penacho do papiro como um disco. O cafeeiro traz as três formas (perto, vista de jogo e longe); o papiro de longe é o da versão leve
// (`cropFarGeometry`).

type P3 = [number, number, number];

/** Triângulos soltos com um fator de claro por vértice (`shade`), que o `kit` põe na cor: o material da lavoura é facetado e desenha os dois lados. */
class Folhas {
  private pos: number[] = [];
  private shade: number[] = [];

  tri(a: P3, b: P3, c: P3, shade: P3) {
    this.pos.push(...a, ...b, ...c);
    this.shade.push(...shade);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('shade', new THREE.Float32BufferAttribute(this.shade, 1));
    return g;
  }
}

const lcg = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Cafeeiro: altura e raio da saia. O perfil (altura e raio, em frações deles) é o do pé adulto: a saia quase no chão e o alto em ponta. */
const CAFE_H = 0.08, CAFE_R = 0.042;
const SAIA: readonly [number, number][] = [[0.05, 0.8], [0.24, 1], [0.5, 0.86], [0.76, 0.58], [1, 0.1]];
const saia = (t: number) => {
  const k = Math.max(1, SAIA.findIndex(([h]) => h >= t)), [h0, r0] = SAIA[k - 1], [h1, r1] = SAIA[k];
  return CAFE_R * (r0 + ((r1 - r0) * Math.max(0, t - h0)) / (h1 - h0));
};

/** Massa escura atrás das folhas: fecha a copa sem aparecer (de longe, `k` = 1, ela é a copa). */
function copa(sides: number, k: number, rows: readonly number[], shade: readonly number[], jag: number): THREE.BufferGeometry {
  const f = new Folhas();
  const at = (j: number, i: number): P3 => {
    const a = ((i % sides) / sides) * Math.PI * 2 + j * 0.5, r = saia(rows[j]) * k * (1 + jag * ((i + j) % 2 ? 1 : -1));
    return [Math.cos(a) * r, rows[j] * CAFE_H * (0.4 + 0.6 * k), Math.sin(a) * r];
  };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) {
    const [s, u] = [shade[j], shade[j + 1]];
    f.tri(at(j, i), at(j + 1, i), at(j, i + 1), [s, u, s]);
    f.tri(at(j, i + 1), at(j + 1, i), at(j + 1, i + 1), [s, u, u]);
  }
  return f.geometry();
}

/**
 * Folhas da saia: cada uma nasce dentro da copa e sai no rumo do ramo, caída embaixo e erguida no alto. O ângulo de ouro espalha as
 * folhas sem repetir coluna, e o claro cresce para a ponta. `from` e `to` são a faixa da altura.
 */
function folhagem(n: number, from: number, to: number, len: number, w: number, seed: number): THREE.BufferGeometry {
  const f = new Folhas(), r = lcg(seed);
  for (let i = 0; i < n; i++) {
    const t = from + (to - from) * ((i + 0.5) / n) ** 1.15, a = i * 2.39996 + r() * 0.5, turn = a + (r() - 0.5) * 1.3, R = saia(t);
    const c = Math.cos(turn), s = Math.sin(turn), l = len * (0.85 + r() * 0.3), fall = l * (0.42 - t * 0.75) + (r() - 0.5) * 0.004;
    const x = Math.cos(a) * Math.max(0, R - l * 0.62), z = Math.sin(a) * Math.max(0, R - l * 0.62), y = t * CAFE_H + 0.004, lit = (0.8 + 0.34 * t) * (0.8 + r() * 0.42);
    const at = (d: number, side: number, up: number): P3 => [x + c * d - s * side, Math.max(0.002, y + up), z + s * d + c * side];
    const foot = at(0, 0, 0), tip = at(l, 0, -fall), p = at(l * 0.46, w, 0.002 - fall * 0.3), q = at(l * 0.46, -w, 0.002 - fall * 0.3);
    f.tri(foot, p, tip, [0.7 * lit, 1.04 * lit, 1.22 * lit]);
    f.tri(foot, tip, q, [0.7 * lit, 1.1 * lit, 0.86 * lit]);
  }
  return f.geometry();
}

/**
 * Contas em fio pelos ramos (cereja ou cacho de flor): `fios` que descem a saia, `por` contas em cada um. A conta é um leque de cinco
 * lados com o miolo saltado, virado para fora: redondo na tela com um triângulo a mais que o tetraedro, que lia como caco.
 */
function contas(fios: number, por: number, size: number, from: number, to: number, seed: number, rough: number, only = (_: number) => true): THREE.BufferGeometry {
  const f = new Folhas(), r = lcg(seed);
  for (let i = 0; i < fios; i++) for (let j = 0; j < por; j++) {
    const t = from + ((to - from) * (j + r() * 0.5)) / Math.max(1, por - 0.5), a = ((i + (j % 2) * 0.35 + r() * 0.3) / fios) * Math.PI * 2, k = size * (0.82 + r() * 0.36), spin = r() * 6;
    const R = saia(t) * 1.04, c = Math.cos(a), s = Math.sin(a), y = t * CAFE_H + 0.004, tilt = 0.75;
    // `u` ao longo da saia, `v` para cima e para dentro, `o` para fora.
    const at = (u: number, v: number, o: number): P3 => [c * (R + o * tilt - v * 0.62) - s * u, y + v * tilt + o * 0.62, s * (R + o * tilt - v * 0.62) + c * u];
    const rim = Array.from({ length: 5 }, (_, q): P3 => { const e = spin + (q / 5) * Math.PI * 2, w = k * (1 - rough * r()); return at(Math.cos(e) * w, Math.sin(e) * w, 0); });
    const lift = at(0, 0, k * 0.7);
    if (only(i * por + j)) for (let q = 0; q < 5; q++) f.tri(lift, rim[(q + 1) % 5], rim[q], [1.12, 0.84, 0.84]);
  }
  return f.geometry();
}

/** 0 = de perto, 1 = vista de jogo, 2 = zoom aberto. */
export type Nivel = 0 | 1 | 2;
const BROTO = '#f4ffb4';

function cafeeiro(nivel: Nivel): KitPart[] {
  if (nivel === 2) return [{ geo: copa(5, 1.02, [0.05, 0.3, 0.68, 1], [0.46, 0.74, 0.98, 1.16], 0.05), color: '#fffdf2', tint: 1 }];
  const near = nivel === 0;
  return [
    { geo: near ? copa(6, 0.7, [0.05, 0.4, 1], [0.4, 0.52, 0.7], 0) : copa(5, 0.86, [0.05, 0.4, 1], [0.4, 0.62, 0.86], 0), color: '#fff', tint: 1 },
    { geo: near ? folhagem(58, 0.14, 0.88, 0.023, 0.0074, 15) : folhagem(24, 0.14, 0.84, 0.028, 0.0118, 15), color: '#fff', tint: 1 },
    // Os brotos do alto, verde-claros: é o que separa um pé do outro visto de cima.
    { geo: near ? folhagem(11, 0.84, 1, 0.017, 0.0058, 77) : folhagem(5, 0.84, 1, 0.021, 0.0095, 77), color: BROTO, tint: 1 },
  ];
}

/** Café carregado: as cerejas em fio pelos ramos, vermelhas, com algumas ainda amarelas. */
export function coffeeParts(nivel: Nivel): KitPart[] {
  const [fios, por, size] = ([[8, 3, 0.0038], [5, 2, 0.0054], [3, 1, 0.008]] as const)[nivel];
  const some = (q: (i: number) => boolean, color: string): KitPart => ({ geo: contas(fios, por, size, 0.2, 0.72, 9, 0.15, q), color });
  return [...cafeeiro(nivel), some((i) => i % 5 !== 3, '#d22a22'), some((i) => i % 5 === 3, '#e8982c')];
}

/** O mesmo pé em florada: os ramos cobertos de flor branca, do alto à saia. */
export function coffeeBloomParts(nivel: Nivel): KitPart[] {
  const [fios, por, size] = ([[7, 4, 0.0064], [5, 2, 0.0092], [4, 1, 0.012]] as const)[nivel];
  return [...cafeeiro(nivel), { geo: contas(fios, por, size, 0.28, 0.9, 21, 0.45), color: '#fbf8ee' }];
}

/** A normal da copa inteira em cada folha e conta: o pé recebe a luz como um volume, e o traço de tinta não contorna folha por folha. */
export function copaNormals(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = g.attributes.position, nor = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = Math.max(0.012, pos.getY(i) * 0.75 - 0.002), z = pos.getZ(i), l = Math.hypot(x, y, z);
    nor.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}

/** Penacho do papiro: raios largos que se abrem do alto da haste e caem na ponta, com vãos entre eles. */
const RAYS = 7;
const STEMS: readonly P3[] = [[0, 0, 0.128], [0.017, -0.012, 0.106], [-0.016, 0.013, 0.117]];

export function papyrusParts(): KitPart[] {
  const stems = new Folhas(), heads = new Folhas(), r = lcg(41);
  for (const [x, z, h] of STEMS) {
    for (const a of [0.4, 0.4 + Math.PI / 2]) {
      const c = Math.cos(a) * 0.0036, s = Math.sin(a) * 0.0036;
      stems.tri([x - c, 0, z - s], [x + c, 0, z + s], [x, h, z], [0.85, 0.85, 1.25]);
    }
    const turn = r() * 6;
    for (let i = 0; i < RAYS; i++) {
      const a = turn + (i / RAYS) * Math.PI * 2 + (r() - 0.5) * 0.3, c = Math.cos(a), s = Math.sin(a), len = 0.0245 * (0.86 + r() * 0.3), w = 0.0084;
      const at = (d: number, side: number, up: number): P3 => [x + c * d - s * side, h + up, z + s * d + c * side];
      // Claro de propósito: o traço de tinta em volta de cada raio escurece o papiral.
      const lit = 1.12 + r() * 0.16, core = at(0, 0, 0), tip = at(len, 0, 0.002 - r() * 0.004);
      heads.tri(core, at(len * 0.62, w, 0.006), tip, [0.9, lit, lit * 1.1]);
      heads.tri(core, tip, at(len * 0.62, -w, 0.006), [0.9, lit * 1.1, lit]);
    }
  }
  return [{ geo: stems.geometry(), color: '#fff', tint: 1 }, { geo: heads.geometry(), color: '#fff', tint: 1 }];
}
