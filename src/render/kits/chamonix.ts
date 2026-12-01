import * as THREE from 'three/webgpu';
import { box, cyl, jitter, kit, strut, type Part } from '../lib';

// Kits da cordada de Chamonix (`Theme.ascent`): o marco de pedras que fica no ombro da serra, o montanhista e o trecho de corda.
// Seguem o contrato dos kits de lib.ts: cor por vértice, `tint` (1 = a cor da instância tinge a parte) e `glow`. Pé na origem e,
// no montanhista, a frente em +x.

/** Marco de pedras (cairn): cinco pedras chatas empilhadas, cada vez menores (~0,09 de altura), e um bastão com bandeira vermelha e branca. A cor da instância tinge as pedras. */
export function cairnGeometry(): THREE.BufferGeometry {
  const stones: [number, number, number, number][] = [
    // raio, achatamento, deslocamento em x e em z
    [0.024, 0.55, 0, 0],
    [0.019, 0.6, 0.003, -0.002],
    [0.015, 0.62, -0.002, 0.002],
    [0.011, 0.66, 0.002, 0.001],
    [0.007, 0.8, 0, -0.001],
  ];
  const parts: Part[] = [];
  let y = 0;
  stones.forEach(([r, k, x, z], i) => {
    const h = r * k;
    const g = jitter(new THREE.DodecahedronGeometry(r, 0), r * 0.18, 0xca1 + i).scale(1, k, 1).rotateY(i * 1.3);
    parts.push({ geo: g.translate(x, y + h * 0.85, z), color: '#ffffff', tint: 1, grad: [0.8 + i * 0.05, 1.05, y, y + 2 * h] });
    y += h * 1.55;
  });
  // Bastão de madeira alto com uma bandeira: no zoom de jogo é o que se vê primeiro (o marco em si some entre as facetas). As duas
  // faces da bandeira, uma mais escura, dão volume com o vento parado.
  const top = y + 0.1;
  parts.push({ geo: cyl(0.0018, 0.0022, top - (y - 0.012), 5, 0.002, y - 0.012, 0), color: '#5b4632' });
  // A bandeira se abre de lado (em z): o marco olha para a vila (+x), e é de lá que ela tem de ser vista de chapa, não de quina.
  // Metade vermelha, metade branca: o vermelho lê sobre a neve, o branco sobre a mata escura atrás do ombro.
  const band = (y0: number, y1: number) => {
    const g = new THREE.BufferGeometry();
    // Um retângulo de dois triângulos, a ponta solta um pouco dobrada (vento).
    const v = [0, y1, 0, 0, y0, 0, 0.007, y1 - 0.002, 0.062, 0, y0, 0, 0.007, y0 - 0.002, 0.062, 0.007, y1 - 0.002, 0.062];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    return g.translate(0.002, 0, 0.001);
  };
  for (const [y0, y1, color, back] of [[top - 0.022, top, '#e0301e', '#b8261a'], [top - 0.044, top - 0.022, '#f4f1ea', '#d6d2c8']] as const) {
    const g = band(y0, y1);
    parts.push({ geo: g, color });
    parts.push({ geo: g.clone().translate(-0.002, 0, 0).scale(-1, 1, 1).translate(0.002, 0, 0), color: back });
  }
  return kit(parts).scale(1.35, 1.35, 1.35);
}

/**
 * Montanhista do início do século XX (~0,13 de altura depois da escala), olhando para +x: calção e meias grossas, botas,
 * casaco (cor da instância), mochila de lona, chapéu de feltro e o bastão alpino na mão da frente.
 */
/** Escala do montanhista (o molde tem ~0,056 de altura): a `Life` tira dela a altura da cintura, onde a corda se prende. */
export const CLIMBER_SCALE = 2.4;

export function climberGeometry(skin: string, wood: THREE.ColorRepresentation): THREE.BufferGeometry {
  const parts: Part[] = [
    // Botas e meias de lã, um passo aberto (a perna da frente adiantada).
    { geo: box(0.008, 0.004, 0.005, 0.004, 0, 0.0035), color: '#2e2620' },
    { geo: box(0.008, 0.004, 0.005, -0.003, 0, -0.0035), color: '#2e2620' },
    { geo: box(0.0045, 0.009, 0.0045, 0.003, 0.004, 0.0035), color: '#d8d2c2' },
    { geo: box(0.0045, 0.009, 0.0045, -0.002, 0.004, -0.0035), color: '#d8d2c2' },
    { geo: box(0.008, 0.007, 0.012, 0, 0.012), color: '#5a4a3a' },
    // Casaco: a cor da instância (guia da frente e o segundo da cordada se distinguem de longe).
    { geo: cyl(0.0078, 0.0098, 0.021, 6, 0, 0.018), color: '#ffffff', tint: 1, grad: [0.85, 1.05, 0.018, 0.039] },
    // Mochila de lona nas costas (-x) e o rolo de corda por cima.
    { geo: box(0.008, 0.013, 0.011, -0.0095, 0.022), color: '#8a7a56', grad: [0.85, 1.05, 0.022, 0.035] },
    { geo: new THREE.TorusGeometry(0.005, 0.0018, 4, 8).rotateY(Math.PI / 2).translate(-0.0095, 0.037, 0), color: '#d9c9a0' },
    { geo: new THREE.IcosahedronGeometry(0.0068, 0).translate(0, 0.045, 0), color: skin },
    // Chapéu de feltro: aba e copa.
    { geo: cyl(0.0105, 0.0105, 0.0015, 8, 0, 0.0495), color: '#3b3a36' },
    { geo: cyl(0.0055, 0.0068, 0.006, 8, 0, 0.0505), color: '#3b3a36' },
    // Bastão alpino: da mão da frente até o chão à frente do pé.
    { geo: strut([0.008, 0.028, 0.009], [0.017, 0, 0.011], 0.002), color: wood },
  ];
  // Bem maior que os aldeões (1,4): a cordada tem de ser seguida com os olhos da vila até o ombro da serra, no zoom de jogo.
  return kit(parts).scale(CLIMBER_SCALE, CLIMBER_SCALE, CLIMBER_SCALE);
}

/** Trecho de corda de comprimento 1 ao longo de +x (a `Life` estica e gira cada trecho entre dois montanhistas). Cor da instância. */
export function ropeGeometry(): THREE.BufferGeometry {
  return kit([{ geo: new THREE.BoxGeometry(1, 0.0045, 0.0045).translate(0.5, 0, 0), color: '#ffffff', tint: 1 }]);
}
