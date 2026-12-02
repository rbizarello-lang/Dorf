import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Kits do tema Terraços do Oriente (geometria própria, para o tema não mexer no lib.ts além de uma linha de `case`
// por kit). Seguem o contrato dos kits de lib.ts: cor por vértice (`color`), `tint` (1 = a cor da instância tinge a
// parte) e `glow` (1 = acende à noite). Tudo no espaço do kit, com o pé na origem e a frente em +x quando é bicho.

type Col = THREE.ColorRepresentation;
interface Part {
  geo: THREE.BufferGeometry;
  color: Col;
  tint?: number;
  glow?: number;
  /** Gradiente vertical: fator de cor na base e no topo, entre y0 e y1. */
  grad?: [number, number, number, number];
}

const tmp = new THREE.Color();

function kit(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    tmp.set(p.color);
    const pos = g.attributes.position;
    for (let i = 0; i < n; i++) {
      let f = 1;
      if (p.grad) {
        const [a, b, y0, y1] = p.grad;
        f = a + (b - a) * THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0 || 1), 0, 1);
      }
      col[i * 3] = tmp.r * f;
      col[i * 3 + 1] = tmp.g * f;
      col[i * 3 + 2] = tmp.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(n).fill(p.tint ?? 0), 1));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(p.glow ?? 0), 1));
    return g;
  });
  const out = mergeGeometries(geos)!;
  out.computeVertexNormals();
  return out;
}

type V3 = [number, number, number];
const cone = (r: number, h: number, seg: number, x = 0, y = 0, z = 0) => new THREE.ConeGeometry(r, h, seg, 1).translate(x, y + h / 2, z);
const ball = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, detail = 0) => new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z);
/** Prisma entre dois pontos (galho, pescoço, perna): lado `w`. */
function strut(a: V3, b: V3, w: number) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const g = new THREE.BoxGeometry(w, len, w);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/**
 * Niwaki: pinheiro podado de jardim. Tronco torcido e três "nuvens" de agulhas achatadas e deslocadas, cada uma
 * de um lado do tronco (a copa em camadas da pintura, e não o guarda-sol do `umbrella`). Perene: o material não
 * tinge a copa com a estação (EVERGREEN em lib.ts). `far` = versão leve do zoom aberto (octaedros).
 */
export function niwakiGeometry(trunk: Col, far: boolean): THREE.BufferGeometry {
  const pad = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, g0: number): Part => ({
    geo: far ? new THREE.OctahedronGeometry(r, 0).scale(sx, sy, sz).translate(x, y, z) : ball(r, sx, sy, sz, x, y, z, 0),
    color: '#fff',
    tint: 1,
    grad: [0.7, 1.12, g0, g0 + r * sy * 2.2],
  });
  const parts: Part[] = [];
  if (far) {
    parts.push({ geo: new THREE.PlaneGeometry(0.03, 0.3).translate(0, 0.15, 0), color: trunk });
  } else {
    parts.push({ geo: strut([0, 0, 0], [-0.012, 0.13, 0.006], 0.03), color: trunk, grad: [0.8, 1.05, 0, 0.13] });
    parts.push({ geo: strut([-0.012, 0.12, 0.006], [0.02, 0.22, -0.008], 0.022), color: trunk });
    parts.push({ geo: strut([0.02, 0.21, -0.008], [0.004, 0.3, 0.004], 0.016), color: trunk });
    // Galhos que seguram as nuvens, de um lado e do outro.
    parts.push({ geo: strut([-0.012, 0.12, 0.006], [-0.075, 0.15, 0.03], 0.012), color: trunk });
    parts.push({ geo: strut([0.02, 0.21, -0.008], [0.075, 0.235, -0.03], 0.012), color: trunk });
  }
  parts.push(pad(0.075, 1.3, 0.3, 1.1, -0.07, 0.165, 0.03, 0.1));
  parts.push(pad(0.07, 1.25, 0.3, 1.1, 0.075, 0.25, -0.028, 0.18));
  parts.push(pad(0.055, 1.2, 0.32, 1.05, 0.004, 0.325, 0.004, 0.27));
  return kit(parts);
}

/**
 * Garça-branca: corpo esguio, pescoço em S, bico amarelo e pernas longas. Anda devagar pela margem com o mesmo passeio
 * dos outros bichos; a cor da instância tinge o corpo (branco, ou cinza-azulado para a garça-real).
 */
export function heronGeometry(): THREE.BufferGeometry {
  const leg = '#3a3430';
  // Um pouco maior que a escala dos bichos de pasto (a garça é alta e fina; sem isso some no zoom médio).
  return kit([
    { geo: strut([0.002, 0, 0.004], [0.004, 0.044, 0.004], 0.0035), color: leg },
    { geo: strut([-0.004, 0, -0.004], [-0.003, 0.044, -0.004], 0.0035), color: leg },
    { geo: ball(0.016, 1.7, 0.8, 0.75, 0, 0.056, 0), color: '#fff', tint: 1, grad: [0.85, 1.05, 0.045, 0.068] },
    // Cauda.
    { geo: cone(0.007, 0.024, 3, 0, 0, 0).rotateZ(Math.PI / 2 + 0.2).translate(-0.03, 0.058, 0), color: '#fff', tint: 1 },
    // Pescoço em S (três segmentos) e cabeça.
    { geo: strut([0.017, 0.062, 0], [0.024, 0.078, 0], 0.006), color: '#fff', tint: 1 },
    { geo: strut([0.024, 0.078, 0], [0.018, 0.094, 0], 0.005), color: '#fff', tint: 1 },
    { geo: strut([0.018, 0.094, 0], [0.024, 0.106, 0], 0.0045), color: '#fff', tint: 1 },
    { geo: ball(0.005, 1.2, 0.9, 0.9, 0.026, 0.108, 0), color: '#fff', tint: 1 },
    { geo: cone(0.0022, 0.02, 3, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.045, 0.108, 0), color: '#e8b43a' },
  ]).scale(1.4, 1.4, 1.4);
}

// ---------------------------------------------------------------- ovos (easter eggs de peça)
