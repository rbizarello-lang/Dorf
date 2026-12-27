import * as THREE from 'three/webgpu';
import type { TreeGeo } from '../../themes/types';
import type { V3 } from './escultura';

// A casca das árvores a um palmo (passeio na rua): o mesmo tronco do mapa, no mesmo caminho e com a mesma grossura, em 26 lados e com o relevo da
// espécie: sulco fundo do carvalho, placa do pinheiro, anel da palmeira, fibra do cedro, pele lisa da bétula e do plátano. O relevo largo é
// da malha; a fenda miúda, a lenticela e a mancha são do material (`barkNear`, streetDetail.ts), que lê a casca no `glow` negativo do vértice.

const CASCAS = ['sulco', 'placa', 'lisa', 'anel', 'fibra', 'betula', 'platano'] as const;
export type Casca = (typeof CASCAS)[number];
/** O `glow` do vértice que diz a casca ao material: de -21 para baixo, longe das matérias da figura (`STUFF`). */
export const barkCode = (c: Casca) => -21 - CASCAS.indexOf(c);

const POR_ESPECIE: Partial<Record<TreeGeo, Casca>> = {
  conifer: 'placa', spire: 'placa', scots: 'placa', umbrella: 'placa', larch: 'placa', arolla: 'placa', akamatsu: 'placa', aleppo: 'placa', whitepine: 'placa', niwaki: 'placa',
  sugi: 'fibra', cypress: 'fibra', birch: 'betula', birchbare: 'betula', plane: 'platano',
  palm: 'anel', doum: 'anel', buriti: 'anel', waxpalm: 'anel',
  blossom: 'lisa', momiji: 'lisa', rowan: 'lisa', openpoplar: 'lisa', orange: 'lisa',
};
export const barkOf = (geo: TreeGeo): Casca => POR_ESPECIE[geo] ?? 'sulco';

const TAU = Math.PI * 2;
const wob = (a: number, y: number, s: number) => Math.sin(a * 2 + y * 31 + s) * 0.6 + Math.sin(a * 3 - y * 47 + s * 2.3) * 0.4;
/** Relevo em (volta, altura): quanto o raio muda, em raios, e a sombra do vão. `r` = o raio ali. */
function relief(kind: Casca, a: number, y: number, r: number, s: number): [number, number] {
  switch (kind) {
    case 'sulco': {
      const k = Math.sin(a * 7 + wob(a, y, s) * 1.5) * 0.5 + Math.sin(a * 12 - wob(a, y * 1.6, s + 1) * 1.7) * 0.5;
      return [k * 0.055 + wob(a, y * 0.5, s) * 0.035, 1 + k * 0.17];
    }
    case 'placa': {
      const k = Math.sin(a * 6 + Math.sin(y * 105 + s) * 1.1) * Math.sin(y * 150 + Math.sin(a * 3 + s) * 1.7);
      return [k * 0.04 + wob(a, y * 0.5, s) * 0.02, 1 + k * 0.13];
    }
    case 'fibra': {
      const k = Math.sin(a * 11 + wob(a, y * 0.35, s) * 0.9);
      return [k * 0.035 + Math.sin(a * 5 + s) * 0.04, 1 + k * 0.14];
    }
    case 'anel': {
      // Cicatriz da folha: o tronco abre até a borda do anel e recua de uma vez.
      const p = (y + Math.sin(a + s) * 0.0012) / 0.0135, f = p - Math.floor(p);
      return [(f - 0.5) * 0.11 * Math.min(1, 0.016 / r), 0.8 + f * 0.32];
    }
    default:
      return [wob(a, y * 0.6, s) * 0.03, 1 + wob(a, y, s) * 0.03];
  }
}

/**
 * Tronco, galho ou raiz ao longo de `pts`, com o raio `at(t)` (t de 0 a 1, um trecho = um passo igual) e o relevo da casca. A sombra
 * de cada vértice sai em `shade`; `light(y)` é o degradê do kit.
 */
export function stem(pts: V3[], at: (t: number) => number, n: number, m: number, kind: Casca, light: (y: number) => number, seed: number): THREE.BufferGeometry {
  const V = pts.map((p) => new THREE.Vector3(...p)), path = V.length > 2 ? new THREE.CatmullRomCurve3(V) : null;
  const P = (t: number, out: THREE.Vector3) => (path ? path.getPoint(t, out) : out.lerpVectors(V[0], V[1], t));
  const c = new THREE.Vector3(), a = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  const pos = new Float32Array((m + 1) * n * 3), shade = new Float32Array((m + 1) * n), index: number[] = [];
  X.set(1, 0, 0);
  for (let j = 0; j <= m; j++) {
    const t = j / m, r = at(t);
    P(t, c);
    T.subVectors(P(Math.min(1, t + 0.02), a), c);
    T.sub(P(Math.max(0, t - 0.02), a).sub(c)).normalize();
    X.addScaledVector(T, -X.dot(T));
    if (X.lengthSq() < 1e-4) X.set(0, 0, 1).addScaledVector(T, -T.z);
    X.normalize();
    Z.crossVectors(T, X);
    const along = c.y + (1 - Math.abs(T.y)) * t * 0.1;
    for (let i = 0; i < n; i++) {
      const w = (i / n) * TAU, [d, k] = relief(kind, w, along, r, seed), q = r * (1 + d), o = (j * n + i) * 3, cs = Math.cos(w) * q, sn = Math.sin(w) * q;
      pos[o] = c.x + X.x * cs + Z.x * sn;
      pos[o + 1] = c.y + X.y * cs + Z.y * sn;
      pos[o + 2] = c.z + X.z * cs + Z.z * sn;
      shade[j * n + i] = light(pos[o + 1]) * k;
      if (j < m) {
        const e = (i + 1) % n, p = j * n;
        index.push(p + i, p + n + i, p + e, p + e, p + n + i, p + n + e);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('shade', new THREE.BufferAttribute(shade, 1));
  g.setIndex(index);
  return g;
}
