import * as THREE from 'three/webgpu';
import type { Prims } from '../inverno';
import { bench, tone, IRON, PALE, type OficioColors } from '../oficios';
import { lathe, loft, tube, type V3 } from '../escultura';
import { box, crest, cut, post, rect, roofX, XY, ZY, type P2 } from '../recorte';
import type { PlatformLook } from '../../../themes/types';

/**
 * Plataforma da parada (`Theme.platform`): fica onde a via é de trilho, no lugar da laje com cobertura chata. O pé é o mesmo (0,2 por
 * 0,066, a beira da via em +z), com o piso do lugar, a cobertura de duas águas com lambrequim, a bilheteria, o banco e a bagagem.
 */
export function platformGeometry(P: Prims, c: OficioColors, look: PlatformLook) {
  const { add, done } = bench(P), H = 0.0125, { wall, wood, roof, trim } = look;
  const sq = (hw: number, d0: number, d1: number, y: number): V3[] => [[-hw, y, d0], [hw, y, d0], [hw, y, d1], [-hw, y, d1]];
  // O corpo de pedra, um pouco em talude, e o piso.
  add(loft([sq(0.1025, -0.0355, 0.0345, 0), sq(0.1, -0.033, 0.032, H - 0.002)], [false, true]), tone(c.stone, 0.9), { grad: [0.8, 1.05, 0, H] });
  if (look.deck === 'tabua') for (let i = 0; i < 5; i++) add(box(0.199, 0.002, 0.0098, 0, H - 0.002, -0.0275 + i * 0.0104), tone(PALE, 0.72 + ((i * 3) % 4) * 0.09));
  else for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) {
    const k = 0.86 + ((i * 5 + j * 3) % 4) * 0.1;
    add(box(0.024, 0.002, 0.0245, -0.0868 + j * 0.0248, H - 0.002, -0.0195 + i * 0.0256), tone('#c9b893', k));
  }
  // A beira da via: cantaria clara, para a borda ler de longe.
  for (let i = 0; i < 6; i++) add(box(0.0322, 0.0036, 0.0085, -0.0825 + i * 0.033, H - 0.0022, 0.0285), tone('#ddd3bd', 0.92 + (i % 2) * 0.12));
  // A rampa de uma ponta e os dois degraus da outra.
  add(cut(XY, [[0.099, 0], [0.122, 0], [0.099, H]] as P2[], -0.02, 0.016, { back: true }), tone(c.stone, 0.98));
  add(box(0.012, H * 0.55, 0.034, -0.1065, 0, -0.002), tone(c.stone, 1.02));
  // Bilheteria: paredes na cor do lugar, embasamento, cunhais claros, o guichê aceso com a tábua e a porta do lado.
  const BX = 0.058, BZ = -0.013, bw = 0.052, bd = 0.034, bh = 0.047, zf = BZ + bd / 2;
  add(box(bw, bh, bd, BX, H, BZ), wall, { grad: [0.84, 1.06, H, H + bh] });
  add(box(bw + 0.002, 0.007, bd + 0.002, BX, H, BZ), tone(c.stone, 0.95));
  for (const s of [-1, 1]) add(box(0.0036, bh, 0.0036, BX + s * (bw / 2 - 0.001), H, zf - 0.001), trim);
  add(cut(XY, rect(BX + 0.0105, H + 0.0165, 0.0215, 0.0225), zf + 0.0009, zf), trim);
  add(cut(XY, rect(BX + 0.0105, H + 0.0185, 0.0172, 0.0182), zf + 0.0017, zf), c.win, { glow: 1 });
  add(cut(XY, rect(BX + 0.0105, H + 0.0185, 0.0016, 0.0182), zf + 0.0024, zf), trim);
  add(box(0.025, 0.0024, 0.0075, BX + 0.0105, H + 0.0145, zf + 0.003), wood);
  add(cut(XY, rect(BX - 0.0135, H, 0.0145, 0.0315), zf + 0.0009, zf), trim);
  add(cut(XY, rect(BX - 0.0135, H, 0.0112, 0.0295), zf + 0.0017, zf), wood);
  add(cut(ZY, rect(BZ, H + 0.0185, 0.015, 0.0165), BX + bw / 2 + 0.0006, BX + bw / 2), c.win, { glow: 1 });
  // Esteios com base de pedra e mãos-francesas, só no vão aberto.
  const eave = 0.066, px = [-0.082, -0.03, 0.021];
  for (const x of px) for (const z of [0.02, -0.027]) {
    add(post(0.0034, 0.005, x, H, z, 5, 0.003), tone(c.stone, 1.05));
    add(box(0.0038, eave - H + 0.002, 0.0038, x, H, z), wood);
    if (z > 0) for (const s of [-1, 1]) add(tube([[x, eave - 0.013, z], [x + s * 0.0115, eave, z]], 0.0014, 0.0014, 3, [false, false]), wood);
  }
  for (const z of [0.02, -0.027]) add(box(0.192, 0.0036, 0.0036, 0, eave, z), wood);
  // Telhado de duas águas, a cumeeira e o lambrequim em dentes na frente.
  add(roofX(0.208, 0.079, 0.0205, eave + 0.0015, 0, -0.0035, 0.0032), roof, { grad: [0.86, 1.1, eave, eave + 0.024] });
  add(crest(0.21, 0, eave + 0.0235, -0.0035, 'x', 0.0026), tone(roof, 0.82));
  const teeth: P2[] = [[-0.104, eave + 0.0035]], n = 13;
  for (let i = 0; i < n; i++) { const w = 0.208 / n, x = -0.104 + i * w; teeth.push([x, eave - 0.0022], [x + w / 2, eave - 0.0068]); }
  teeth.push([0.104, eave - 0.0022], [0.104, eave + 0.0035]);
  add(cut(XY, teeth, 0.0365, 0.0352, { back: true, skip: () => true }), trim);
  // Empenas fechadas, com o frontão pintado.
  for (const s of [-1, 1]) add(cut(ZY, [[-0.036, eave + 0.003], [0.029, eave + 0.003], [-0.0035, eave + 0.0205]] as P2[], s * 0.0985, s * 0.0955, { back: true }), tone(wall, 0.96));
  // A tabuleta do nome, o banco e a bagagem.
  add(box(0.034, 0.0088, 0.0018, -0.0045, eave - 0.0135, 0.0215), trim);
  add(box(0.0305, 0.0058, 0.0008, -0.0045, eave - 0.012, 0.0227), wood);
  add(box(0.036, 0.0024, 0.0095, -0.056, H + 0.0095, -0.0205), tone(wood, 1.15));
  add(box(0.036, 0.0095, 0.002, -0.056, H + 0.0125, -0.0262), tone(wood, 1.15));
  for (const s of [-1, 1]) add(box(0.002, 0.0095, 0.0085, -0.056 + s * 0.014, H, -0.0205), IRON);
  add(box(0.015, 0.0105, 0.0095, -0.0195, H, -0.0155), '#8a5836', { grad: [0.82, 1.1, H, H + 0.0105] });
  add(box(0.0024, 0.0109, 0.0099, -0.0195, H, -0.0155), '#d3b26a');
  add(box(0.0105, 0.0075, 0.0082, -0.0185, H + 0.0105, -0.0155), '#4f6d66');
  // Lampião de ponta, aceso à noite.
  add(post(0.002, 0.043, -0.094, H, 0.0245, 5, 0.0015), IRON);
  add(lathe([[0.0026, H + 0.0425], [0.0044, H + 0.0505], [0.0026, H + 0.0525]], 5, -0.094, 0.0245), c.win, { glow: 1 });
  add(new THREE.ConeGeometry(0.0054, 0.0052, 5).translate(-0.094, H + 0.0552, 0.0245), IRON);
  // O relógio de duas faces.
  for (const s of [0, Math.PI]) add(new THREE.CircleGeometry(0.0068, 10).translate(0, 0, 0.0016).rotateY(Math.PI / 2 + s).translate(0.021, eave - 0.0125, 0.0285), '#fbf6e6', { glow: 0.35 });
  add(new THREE.CylinderGeometry(0.0078, 0.0078, 0.0026, 10, 1).rotateZ(Math.PI / 2).translate(0.021, eave - 0.0125, 0.0285), IRON);
  for (const s of [-1, 1]) add(tube([[0.021 + s * 0.0019, eave - 0.0125, 0.0285], [0.021 + s * 0.0019, eave - 0.0082, 0.0285]], 0.0006, 0.0006, 3, [false, false]), IRON);
  return done();
}
