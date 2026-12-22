import * as THREE from 'three/webgpu';
import type { KitPart, KitTools } from './brasil';
import type { V3 } from './escultura';
import { arch, box, crest, cut, foot, gateway, houseZ, leaf, pane, post, rect, roofZ, XY, ZY } from './recorte';

// Moinho d'água e roda de engenho (geometria procedural, sem arquivo de arte). Recebem as primitivas de lib.ts por
// parâmetro (`KitTools`), como `kits/brasil.ts`. A casa tem a frente (porta) em +z, a cumeeira ao longo de z e a parede
// da roda em +x; a roda é um kit à parte (eixo em x, centro na origem) para girar com `'spin-x'` na `Life`.

type Col = THREE.ColorRepresentation;

/** A cor puxada para o claro (`k` > 0) ou para o escuro. */
const tone = (c: Col, k: number) => new THREE.Color(c).lerp(new THREE.Color(k > 0 ? '#e8cfa4' : '#1c1512'), Math.abs(k));

/**
 * Roda d'água de pás: eixo em x e centro na origem. Dois aros de tábua com largura de verdade, os raios dos dois lados, pás dobradas
 * que apanham a água e o cubo de ferro. ~250 triângulos com 8 pás; `r` é o raio até a ponta das pás e `w` a largura (em x).
 */
export function millWheelGeometry(T: KitTools, r: number, w: number, wood: Col, iron: Col, blades = 8): THREE.BufferGeometry {
  const N = blades + 2, rim = tone(wood, 0.22), out = r * 0.93, inn = r * 0.76, th = w * 0.1;
  const ringAt = (rad: number) => Array.from({ length: N }, (_, i): [number, number] => [Math.sin((i / N) * Math.PI * 2) * rad, Math.cos((i / N) * Math.PI * 2) * rad]);
  const O = ringAt(out), I = ringAt(inn);
  const parts: KitPart[] = [];
  for (const s of [-1, 1]) {
    const x = (s * w) / 2;
    // Cada trecho do aro: a face de fora, a de dentro e o canto por onde a roda pisa.
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      parts.push({ geo: cut(ZY, [O[i], O[j], I[j], I[i]], x, x - s * th, { back: true, skip: (a) => a === I[j] || a === O[j] || a === I[i] }), color: i % 2 ? rim : tone(wood, 0.12) });
    }
    // Raios: três travessas de ponta a ponta em cada lado, coladas por dentro do aro.
    for (let i = 0; i < 3; i++) {
      const g = cut(ZY, rect(0, -inn * 1.06, r * 0.07, inn * 2.12), x - s * th * 0.3, x - s * th * 0.31, { back: true, skip: () => true });
      parts.push({ geo: g.rotateX((i * Math.PI) / 3 + 0.2), color: tone(wood, 0.3) });
    }
  }
  // Pás: a tábua do meio do aro para fora, dobrada para a frente na ponta.
  const hw = w / 2 - th * 0.5;
  for (let i = 0; i < blades; i++) {
    const blade: [number, number][] = [[-r * 0.03, r * 0.66], [0, r * 0.84], [r * 0.09, r], [r * 0.1, r * 0.99], [r * 0.012, r * 0.835], [-r * 0.018, r * 0.66]];
    const g = cut(ZY, blade, -hw, hw, { front: false, skip: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r * 0.05 });
    parts.push({ geo: g.rotateX((i / blades) * Math.PI * 2), color: tone(wood, 0.42) });
  }
  parts.push({ geo: post(r * 0.055, w + 0.034, 0, -w / 2 - 0.02, 0, 5, r * 0.055).rotateZ(-Math.PI / 2), color: iron });
  parts.push({ geo: post(r * 0.13, w * 0.5, 0, -w * 0.25, 0, 6, r * 0.13).rotateZ(Math.PI / 2), color: tone(wood, -0.2) });
  return T.kit(parts);
}

/**
 * Casa do moinho d'água: térreo de pedra com a porta em arco, andar de tábuas em balanço, telhado de beiral largo com o alçapão de
 * içar os sacos, e na parede +x o mancal onde o eixo da roda entra (a roda é o kit `wheel:mill`). ~150 triângulos.
 */
export function waterMillGeometry(T: KitTools, wall: Col, roof: Col, win: Col, wood: Col, stone: Col): THREE.BufferGeometry {
  const c = { window: win }, B = 0.034, board = tone(wood, 0.3), F = 0.064;
  const strut = (a: V3, b: V3, t: number) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(t, t, d.length(), 3, 1, true);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  const parts: KitPart[] = [
    // Embasamento que alarga para o pé, metido na margem.
    { geo: T.box(0.1, 0.014, 0.14, 0, -0.012), color: stone, grad: [0.72, 0.95, -0.012, 0.004] },
    { geo: box(0.09, B, 0.128, 0, 0, 0), color: tone(stone, 0.2), grad: [0.82, 1.08, 0, B] },
    { geo: houseZ(0.094, 0.134, 0.028, 0.044, 0, B, 0), color: wall, grad: [0.88, 1.05, B, 0.1] },
    { geo: roofZ(0.156, 0.122, 0.054, 0.056, 0, 0, 0.006), color: roof, grad: [0.84, 1.12, 0.056, 0.116] },
    { geo: crest(0.156, 0, 0.1155, 0, 'z'), color: tone(roof, -0.3) },
    // Viga do andar em balanço e as tábuas da empena.
    { geo: box(0.097, 0.004, 0.137, 0, B - 0.003, 0), color: board },
    ...[-0.026, 0, 0.026].map((x) => ({ geo: leaf('b', rect(x, B + 0.002, 0.0024, x ? 0.044 : 0.066), 0.067, 0.0008), color: tone(wood, 0.1) })),
    // Porta em arco no térreo, com a aduela clara e a mó encostada na parede.
    { geo: leaf('b', gateway(0.0, 0.026, 0, [], 0.013, 0.012, 0.018, 4).slice(1, -1), F), color: tone(stone, 0.5) },
    { geo: leaf('b', gateway(0.0, 0.026, 0, [], 0.013, 0.009, 0.018, 4).slice(1, -1), F, 0.0025), color: '#4a3326' },
    { geo: cut(XY, arch(-0.027, 0.0125, 0.0125, 5).concat(arch(-0.027, 0.0125, 0.0125, 5).slice(1, -1).map(([x, y]) => [-0.054 - x, 0.025 - y])), F + 0.0065, F + 0.001, { skip: foot(0.004) }), color: '#c9c0ac' },
    // Janelas do andar, alçapão com a viga de içar.
    ...pane(c, 'b', -0.027, 0.045, 0.012, 0.013, 0.067, board),
    ...pane(c, 'b', 0.027, 0.045, 0.012, 0.013, 0.067, board),
    ...pane(c, 'l', 0, 0.041, 0.016, 0.013, -0.047, board),
    { geo: leaf('b', rect(0, 0.068, 0.014, 0.016), 0.067, 0.0022), color: win, glow: 1 },
    { geo: strut([0, 0.096, 0.06], [0, 0.096, 0.088], 0.0032), color: tone(wood, -0.1) },
    { geo: strut([0, 0.096, 0.084], [0, 0.076, 0.084], 0.001), color: '#d8c9a0' },
    { geo: new THREE.OctahedronGeometry(0.0065, 0).scale(1, 1.25, 1).translate(0, 0.069, 0.084), color: '#dccba2' },
    // Mancal de madeira na parede da roda, onde o eixo entra na casa.
    { geo: T.box(0.012, 0.014, 0.018, 0.0505, 0.029, 0), color: board },
  ];
  return T.kit(parts);
}
