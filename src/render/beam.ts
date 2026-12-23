import * as THREE from 'three/webgpu';
import { Fn, attribute, length, smoothstep, uv, vec4 } from 'three/tsl';
import { U } from './materials';

// Facho do farol (estudo da luz, onda 2): dois cones de luz opostos que giram devagar em volta da lanterna, só à noite. Vão na
// cena das nuvens (o passe composto antes do TRAA, sem profundidade): somam luz sem escurecer o que está atrás, não gravam
// vetor de movimento (um transparente que gira estragaria o TRAA do cenário atrás dele) e ficam de fora do nível Baixo, que não
// tem esse passe. Um draw call por farol, e o farol é uma peça especial: um ou dois por partida.

/** Comprimento do facho e raio dele na ponta, em unidades do mundo (a peça tem 2 de ponta a ponta). */
const BEAM_LEN = 2.6;
const BEAM_R = 0.2;
/** Quanto o facho cai da lanterna até a ponta: ele roça a água e as copas, sem cortar as casas. */
const BEAM_DROP = 0.22;
/** Volta completa em ~14 s, pelo tempo do mundo. */
export const BEAM_SPEED = 0.45;

let geo: THREE.BufferGeometry | null = null;
let mat: THREE.MeshBasicNodeMaterial | null = null;

function beamGeometry() {
  const pos: number[] = [], fade: number[] = [];
  const SEG = 10;
  for (const dir of [1, -1]) {
    for (let k = 0; k < SEG; k++) {
      const a0 = (k / SEG) * Math.PI * 2, a1 = ((k + 1) / SEG) * Math.PI * 2;
      pos.push(0, 0, 0, dir * BEAM_LEN, -BEAM_DROP + Math.cos(a0) * BEAM_R, Math.sin(a0) * BEAM_R, dir * BEAM_LEN, -BEAM_DROP + Math.cos(a1) * BEAM_R, Math.sin(a1) * BEAM_R);
      fade.push(1, 0, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('fade', new THREE.BufferAttribute(new Float32Array(fade), 1));
  return g;
}

function beamMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  m.fog = false;
  // Soma a luz sem escurecer o que está atrás (como a cúpula da aurora): o alfa de saída fica em 0 e o passe compõe somando o RGB.
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  m.colorNode = Fn(() => {
    // Forte junto da lanterna, some antes da ponta; as duas faces do cone somam, e o miolo sai mais claro que a borda.
    const f = attribute('fade', 'float');
    return vec4(U.glow.mul(f.mul(f).mul(U.night).mul(0.2)), 0);
  })();
  return m;
}

/** Um facho de farol, com a origem na lanterna. Quem o cria o põe na cena das nuvens e o gira em `tick`. */
export function makeBeam() {
  const mesh = new THREE.Mesh((geo ??= beamGeometry()), (mat ??= beamMaterial()));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// Halo da lanterna (estudo da luz, onda 2): a poça de luz que anda com o vigia da noite e, ao entardecer, com quem volta para casa.
// O mapa do chão só guarda poças paradas (só cresce), então esta é um disco deitado, somado por cima do chão: um lote só para todas
// as lanternas, desenhado só de perto, do entardecer em diante.

/** Raio do halo no chão, em unidades do mundo (a poça de uma luz de rua tem ~0,1). */
export const HALO_R = 0.11;

export function makeHalo(cap: number) {
  const g = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.fog = false;
  // Miolo claro e borda que some, como as poças do mapa do chão; a cor é a das janelas do tema.
  const k = smoothstep(1, 0, length(uv().sub(0.5).mul(2)));
  m.colorNode = U.glow.mul(0.55);
  // Ao entardecer (noite a 0,35) a lanterna já se vê.
  m.opacityNode = k.mul(k).mul(U.night.mul(3).min(1));
  const mesh = new THREE.InstancedMesh(g, m, cap);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  return mesh;
}
