import * as THREE from 'three/webgpu';
import type { KitTools } from './brasil';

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
