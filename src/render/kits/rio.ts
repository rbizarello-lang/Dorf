import * as THREE from 'three/webgpu';
import type { KitTools } from './brasil';
import { PEAK } from '../relief';

/** Copa baixa e irregular, com três lóbulos nos dois níveis de detalhe. */
export function atlanticGeometry(tools: KitTools, trunk: THREE.ColorRepresentation, far: boolean) {
  const crown = (geo: THREE.BufferGeometry, color: string) => ({ geo, color, tint: 1 });
  const middle = far ? new THREE.OctahedronGeometry(0.1) : new THREE.IcosahedronGeometry(0.1);
  const lobe = (radius: number, x: number, y: number, z: number, angle: number) =>
    new THREE.TetrahedronGeometry(radius).rotateZ(angle).rotateY(0.6).scale(1, 0.82, 1).translate(x, y, z);
  return tools.kit([
    ...(far ? [] : [{ geo: tools.cyl(0.013, 0.019, 0.16, 5), color: trunk }]),
    crown(middle.rotateY(0.4).scale(1.24, 0.88, 1.16).translate(-0.014, 0.21, 0.002), '#e7ebd8'),
    crown(lobe(0.096, 0.079, 0.176, 0.036, 0.44), '#bcccb7'),
    crown(lobe(0.08, -0.052, 0.239, -0.049, -0.48), '#fffae2'),
  ]);
}

/** Domo costeiro: anéis quase verticais no meio e arredondados no alto. A mata acaba antes da parede de pedra. */
export function graniteGeometry(tools: KitTools, colors: readonly [string, string, string], foot: string, far: boolean) {
  const rings = [
    [1.13, -0.08], [0.99, 0.11], [0.86, 0.28],
    [0.73, 0.54], [0.54, 0.77], [0.31, 0.9],
  ];
  const profile = far ? [rings[0], rings[2], rings[3], rings[4], rings[5]] : rings;
  const sides = far ? 6 : 11;
  const parts = Array.from({ length: 4 }, () => [] as number[]);
  const vertices = profile.map(([radius, height]) => Array.from({ length: sides }, (_, i) => {
    const a = i * 2 * Math.PI / sides;
    const r = radius * PEAK.r * (1 + 0.07 * Math.sin(a * 3 + 0.8) + 0.05 * Math.cos(a * 2));
    return [
      r * Math.cos(a) + 0.085 * height * height,
      (height + Math.max(0, 1 - Math.abs(height - 0.25) * 4) * (0.065 * Math.sin(a + 0.8) + 0.035 * Math.sin(a * 3))) * PEAK.h,
      r * Math.sin(a) * 0.91,
    ];
  }));
  for (let row = 0; row < profile.length - 1; row++) {
    const ring = vertices[row], next = vertices[row + 1];
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const granite = Math.sin(i * 2.4 + row * 0.78) > 0 ? 1 : 0;
      const lower = row === 0 ? 3 : profile[row][1] < 0.28 ? 2 : granite;
      const upper = row === 0 ? 2 : profile[row][1] < 0.28 && i % 3 !== 0 ? 2 : granite;
      parts[lower].push(...ring[i], ...next[i], ...ring[j]);
      parts[upper].push(...ring[j], ...next[i], ...next[j]);
    }
  }
  const crown = vertices[vertices.length - 1];
  for (let i = 0; i < sides; i++) {
    parts[i % 4 === 0 ? 1 : 0].push(...crown[i], 0.085, PEAK.h * 0.94, 0, ...crown[(i + 1) % sides]);
  }
  const mesh = tools.kit(parts.map((pos, i) => {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return { geo, color: i === 3 ? foot : colors[i], grad: i === 3 ? [0.95, 0.76, 0, PEAK.h * 0.22] : undefined };
  }));
  // A luz acompanha a curva do granito. As cores preservam as facetas sem vincar os anéis.
  const { position, normal } = mesh.attributes;
  const key = (i: number) => `${position.getX(i)},${position.getY(i)},${position.getZ(i)}`;
  const averaged = new Map<string, THREE.Vector3>();
  const face = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const k = key(i);
    const sum = averaged.get(k) ?? new THREE.Vector3();
    averaged.set(k, sum.add(face.fromBufferAttribute(normal, i)));
  }
  for (const sum of averaged.values()) sum.normalize();
  for (let i = 0; i < position.count; i++) {
    face.fromBufferAttribute(normal, i).lerp(averaged.get(key(i))!, 0.82).normalize();
    normal.setXYZ(i, face.x, face.y, face.z);
  }
  return mesh;
}
