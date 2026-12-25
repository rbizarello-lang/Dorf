import * as THREE from 'three/webgpu';
import { pileScale, pileSpread } from '../src/render/pileFit';

/**
 * A peça da vez cabe no quadro da pilha em qualquer giro. O oráculo projeta os pontos com uma câmera do three, giro a giro; a conta do
 * jogo (`pileSpread`) é fechada, sem girar nada.
 */
const errors: string[] = [];
const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
cam.position.set(0, 3.2, 4.4);
cam.lookAt(0, -0.55, 0);
cam.updateMatrixWorld();
const v = new THREE.Vector3();
const widest = (pos: number[], scale: number) => {
  let top = 0;
  for (let a = 0; a < 720; a++) {
    const c = Math.cos((a * Math.PI) / 360), s = Math.sin((a * Math.PI) / 360);
    for (let i = 0; i < pos.length; i += 3) {
      v.set(pos[i] * c - pos[i + 2] * s, pos[i + 1], pos[i] * s + pos[i + 2] * c).multiplyScalar(scale).project(cam);
      top = Math.max(top, Math.abs(v.x));
    }
  }
  return top;
};
const ring = (r: number, y: number) => Array.from({ length: 6 }, (_, i) => [r * Math.cos((i * Math.PI) / 3), y, r * Math.sin((i * Math.PI) / 3)]).flat();

const flat = ring(1, 0);
for (const pos of [flat, [...flat, ...ring(1.35, -0.3)], [...flat, 1.7, -0.5, 0.2], [...flat, -1.2, 0.6, -1.1]]) {
  const spread = pileSpread(pos), seen = widest(pos, 1);
  if (Math.abs(spread - seen) > 0.005) errors.push(`largura ${spread.toFixed(4)}, projetada ${seen.toFixed(4)}`);
  for (const aspect of [1, 0.8]) {
    const after = widest(pos, pileScale(spread, aspect)) / aspect;
    if (after > 1) errors.push(`a peça passa do quadro (${after.toFixed(3)}, proporção ${aspect})`);
  }
}
if (pileScale(pileSpread(flat), 1) !== 1) errors.push('a peça comum não pode encolher');

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('Pilha OK: a peça da vez cabe no quadro em todo giro.');
