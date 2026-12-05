import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import type { MigrantKit, SkyBirdKit } from '../../themes/types';

// Aves de arribação (`Theme.migration`): o bando grande que atravessa o céu em V, de um lado do tabuleiro ao outro. Convenções
// dos pássaros do lib: a frente fica em +x, as asas abrem em z (o `Life` bate as asas escalando z) e a origem é o meio do corpo.
// As cores vêm do tema, já na geometria: o lote é um só e a instância não tinge.

type V3 = [number, number, number];

/** Painel fino de asa (quadrilátero com as duas faces): a, b no ombro, c, d na ponta. */
function panel(a: V3, b: V3, c: V3, d: V3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c]), 3));
  return g;
}

/** Triângulo fino com as duas faces (pena, dedo da asa, ponta da cauda). */
function tri2(a: V3, b: V3, c: V3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...b]), 3));
  return g;
}

/**
 * Corpo fusiforme ao longo de x (cauda em -x, peito em +x): um torneado de 6 faces, mais cheio no peito e achatado em y.
 * Fica mais liso que o octaedro e custa 48 triângulos.
 */
function spindle(len: number, r: number, x = 0, flat = 0.82) {
  const prof: [number, number][] = [[0, 0], [0.12, 0.5], [0.42, 1], [0.7, 0.88], [0.9, 0.5], [1, 0]];
  const pts = prof.map(([t, k]) => new THREE.Vector2(Math.max(k * r, 1e-5), (t - 0.5) * len));
  return new THREE.LatheGeometry(pts, 6).rotateZ(-Math.PI / 2).scale(1, flat, 1).translate(x, 0, 0);
}

/** Pescoço, perna ou bico redondo de `a` a `b`, afinando de `r0` a `r1` (cilindro de 5 faces). */
function limb(a: V3, b: V3, r0: number, r1 = r0) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), 5, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** Cabeça: um ovo pequeno, mais comprido para a frente. */
const head = (r: number, x: number, y = 0) => new THREE.IcosahedronGeometry(r, 0).scale(1.35, 0.9, 0.85).translate(x, y, 0);

/**
 * Cauda atrás do corpo, a partir de `x0` (negativo): leque de `len` de comprido e `w` de meia largura na ponta. `fork` (0 a 1)
 * abre o entalhe do meio (milhafre, andorinhão); negativo faz a cauda em cunha (corvo, abutre). `tip` pinta a ponta.
 */
function tail(x0: number, len: number, w: number, color: string, fork = 0, tip?: string): KPart[] {
  const root = w * 0.3, xe = x0 - len, mid: V3 = [xe + len * Math.max(fork, 0) - (fork < 0 ? len * -fork * 0.5 : 0), 0.001, 0];
  const parts: KPart[] = [];
  for (const s of [1, -1]) {
    const a: V3 = [x0, 0.001, s * root], b: V3 = [xe, 0.001, s * w];
    if (tip) {
      const bm = mix(a, b, 0.7), mm = mix([x0, 0.001, 0], mid, 0.7);
      parts.push({ geo: panel([x0, 0.001, 0], a, bm, mm), color }, { geo: panel(mm, bm, b, mid), color: tip });
    } else parts.push({ geo: tri2([x0, 0.001, 0], a, b), color }, { geo: tri2([x0, 0.001, 0], b, mid), color });
  }
  return parts;
}

/**
 * Asas largas de quem plana (abutre, milhafre, grou, corvo, gralha, abibe): o braço, a mão larga até `hand` da meia
 * envergadura e, dali, `fingers` rêmiges separadas como dedos. `cols` = [braço na frente, braço atrás, mão na frente,
 * mão atrás, dedos]. A asa sobe em diedro (`lift`) e a mão vai um pouco para trás (`sweep`).
 */
function broadWings(span: number, chord: number, cols: [string, string, string, string, string], fingers = 4, hand = 0.78, lift = 0.06, sweep = 0.18, split = 0.45): KPart[] {
  const parts: KPart[] = [];
  const y = (f: number) => 0.002 + span * lift * f;
  for (const s of [1, -1]) {
    const L: V3[] = [[chord * 0.45, y(0), s * 0.006], [chord * 0.45, y(0.5), s * span * 0.45], [chord * (0.36 - sweep), y(hand), s * span * hand]];
    const T: V3[] = [[-chord * 0.55, y(0), s * 0.006], [-chord * 0.62, y(0.5), s * span * 0.45], [-chord * (0.5 + sweep), y(hand), s * span * hand * 0.98]];
    for (let i = 0; i < 2; i++) {
      const M0 = mix(L[i], T[i], split), M1 = mix(L[i + 1], T[i + 1], split);
      parts.push({ geo: panel(L[i], M0, M1, L[i + 1]), color: cols[i * 2] }, { geo: panel(M0, T[i], T[i + 1], M1), color: cols[i * 2 + 1] });
    }
    // Dedos: cada rêmige nasce num trecho da borda da mão e abre em leque, a da frente mais comprida.
    for (let j = 0; j < fingers; j++) {
      const u0 = j / fingers, u1 = (j + 0.8) / fingers;
      const a = mix(L[2], T[2], u0), b = mix(L[2], T[2], u1), c = mix(a, b, 0.5);
      const reach = span * (1 - hand) * (1.05 - 0.35 * (j / Math.max(1, fingers - 1)));
      const back = -chord * 0.22 * (j / Math.max(1, fingers - 1)) - chord * 0.05;
      parts.push({ geo: tri2(a, b, [c[0] + back, c[1] + span * lift * 0.25, c[2] + s * reach]), color: cols[4] });
    }
  }
  return parts;
}

/**
 * Asas de ave de voo batido, vistas de cima como de verdade: o pulso adiantado no meio da borda de ataque, a mão afinando
 * até a ponta e a borda de fuga quase reta (a asa em triângulo do `wings` lia como avião a jato de perto). `cols` =
 * [[braço na frente, braço atrás], [mão na frente, mão atrás]].
 */
function birdWings(span: number, chord: number, cols: [[string, string], [string, string]], wrist = 0.42, split = 0.5): KPart[] {
  const parts: KPart[] = [];
  const y = (f: number) => 0.002 + span * 0.06 * f;
  for (const s of [1, -1]) {
    const L: V3[] = [[chord * 0.42, y(0), s * 0.006], [chord * 0.56, y(wrist), s * span * wrist], [-chord * 0.3, y(1), s * span]];
    const T: V3[] = [[-chord * 0.58, y(0), s * 0.006], [-chord * 0.62, y(wrist), s * span * wrist], [-chord * 0.62, y(0.9), s * span * 0.86]];
    for (let i = 0; i < 2; i++) {
      const M0 = mix(L[i], T[i], split), M1 = i ? mix(L[2], T[2], 0.5) : mix(L[1], T[1], split);
      parts.push({ geo: panel(L[i], M0, M1, L[i + 1]), color: cols[i][0] }, { geo: panel(M0, T[i], T[i + 1], M1), color: cols[i][1] });
    }
  }
  return parts;
}

/** Asas em foice do andorinhão: estreitas, longas e curvadas para trás até a ponta fina. */
function scythe(span: number, chord: number, inner: string, outer: string): KPart[] {
  const parts: KPart[] = [];
  for (const s of [1, -1]) {
    const L: V3[] = [[chord * 0.5, 0.001, s * 0.004], [chord * 0.2, 0.002, s * span * 0.42], [-chord * 1.6, 0.003, s * span]];
    const T: V3[] = [[-chord * 0.5, 0.001, s * 0.004], [-chord * 0.7, 0.002, s * span * 0.4]];
    parts.push({ geo: panel(L[0], T[0], T[1], L[1]), color: inner }, { geo: tri2(L[1], T[1], L[2]), color: outer });
  }
  return parts;
}

/** Leva as asas um pouco para a frente (`dx`): nos gansos, grous e cisnes elas nascem à frente do meio do corpo. */
const fwd = (parts: KPart[], dx: number) => parts.map((p) => ({ ...p, geo: p.geo.translate(dx, 0, 0) }));

const mix = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];

/**
 * As duas asas, espelhadas em z, em 2 × 2 painéis: do ombro até `mid` da meia envergadura e dali à ponta; e, no sentido da
 * corda, da borda de ataque até `split` e dali à borda de fuga. `cols` = [[dentro na frente, dentro atrás], [ponta na frente,
 * ponta atrás]]: as rêmiges pretas da cegonha e do flamingo ficam atrás e na ponta. A asa afina, sobe um pouco (diedro) e
 * a ponta vai para trás.
 */
function wings(span: number, chord: number, cols: [[string, string], [string, string]], mid = 0.5, split = 0.5): KPart[] {
  const parts: KPart[] = [];
  const lift = span * 0.07, sweep = chord * 0.35;
  for (const s of [1, -1]) {
    // Bordas de ataque (L) e de fuga (T) no ombro, no meio e na ponta.
    const L: V3[] = [[chord * 0.45, 0.002, s * 0.008], [chord * 0.4 - sweep * 0.3, 0.003 + lift * mid, s * span * mid], [-sweep, 0.004 + lift, s * span]];
    const T: V3[] = [[-chord * 0.55, 0.002, s * 0.008], [-chord * 0.55 - sweep * 0.2, 0.003 + lift * mid, s * span * mid], [-sweep - chord * 0.3, 0.004 + lift, s * span * 0.94]];
    for (let i = 0; i < 2; i++) {
      const M0 = mix(L[i], T[i], split), M1 = mix(L[i + 1], T[i + 1], split);
      const quads: [V3, V3, V3, V3, string][] = [[L[i], M0, M1, L[i + 1], cols[i][0]], [M0, T[i], T[i + 1], M1, cols[i][1]]];
      for (const [a, b, c, d, color] of quads) parts.push({ geo: panel(a, b, c, d), color });
    }
  }
  return parts;
}

/**
 * Ave de arribação vista de baixo e de lado: corpo, pescoço esticado para a frente, cabeça, bico e, nas pernaltas, as pernas
 * para trás. `colors` = [corpo, pescoço e cabeça (no ganso) ou rêmiges (nas pernaltas), bico e pernas (ou a mancha do ganso)].
 */
export function migrantGeometry(P: Prims, kit_: MigrantKit, [c0, c1, c2]: [string, string, string]): THREE.BufferGeometry {
  switch (kit_) {
    case 'ganso': {
      // Ganso-do-canadá: corpo pardo, pescoço e cabeça pretos com a mancha branca do queixo, cauda curta escura.
      return P.kit([
        { geo: P.oct(0.02).scale(2.1, 0.75, 0.85), color: c0, grad: [0.75, 1.1, -0.015, 0.015] },
        { geo: P.strut([0.034, 0.003, 0], [0.066, 0.007, 0], 0.0072), color: c1 },
        { geo: P.oct(0.0085).scale(1.5, 0.9, 0.85).translate(0.072, 0.008, 0), color: c1 },
        { geo: P.box(0.008, 0.004, 0.011, 0.071, 0.003, 0), color: c2 },
        { geo: P.cone(0.0035, 0.012, 4, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.084, 0.008, 0), color: '#1a1816' },
        { geo: P.oct(0.01).scale(1.4, 0.5, 1).translate(-0.042, 0.001, 0), color: '#2a2622' },
        ...wings(0.085, 0.042, [[c0, c0], ['#3e352c', '#3e352c']], 0.55, 0.5),
      ]);
    }
    case 'cegonha': {
      // Cegonha-branca: corpo e pescoço brancos, rêmiges pretas na metade de trás da asa, bico e pernas vermelhos, pernas para trás.
      return P.kit([
        { geo: P.oct(0.019).scale(2.0, 0.78, 0.85), color: c0, grad: [0.82, 1.06, -0.015, 0.015] },
        { geo: P.strut([0.032, 0.002, 0], [0.072, 0.004, 0], 0.0062), color: c0 },
        { geo: P.oct(0.0075).scale(1.4, 0.9, 0.85).translate(0.077, 0.004, 0), color: c0 },
        { geo: P.cone(0.0032, 0.026, 4, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.096, 0.003, 0), color: c2 },
        { geo: P.strut([-0.03, -0.004, 0.004], [-0.088, -0.006, 0.003], 0.0028), color: c2 },
        { geo: P.strut([-0.03, -0.004, -0.004], [-0.088, -0.006, -0.003], 0.0028), color: c2 },
        ...wings(0.09, 0.05, [[c0, c1], [c1, c1]], 0.6, 0.45),
      ]);
    }
    case 'flamingo': {
      // Flamingo: corpo rosa, pescoço longo e fino esticado, bico curvo de ponta preta, rêmiges pretas, pernas compridas para trás.
      return P.kit([
        { geo: P.oct(0.018).scale(1.9, 0.78, 0.82), color: c0, grad: [0.85, 1.08, -0.014, 0.014] },
        { geo: P.strut([0.03, 0.002, 0], [0.09, 0.003, 0], 0.0048), color: c0 },
        { geo: P.oct(0.0065).scale(1.4, 0.9, 0.85).translate(0.094, 0.003, 0), color: c0 },
        { geo: P.cone(0.0034, 0.014, 4, 0, 0, 0).rotateZ(-Math.PI / 2 - 0.35).translate(0.104, 0.0, 0), color: '#f1e6dc' },
        { geo: P.oct(0.0028).translate(0.111, -0.004, 0), color: '#1a1816' },
        { geo: P.strut([-0.028, -0.003, 0.004], [-0.104, -0.005, 0.003], 0.0026), color: c2 },
        { geo: P.strut([-0.028, -0.003, -0.004], [-0.104, -0.005, -0.003], 0.0026), color: c2 },
        ...wings(0.08, 0.044, [[c2, c1], [c1, c1]], 0.6, 0.5),
      ]);
    }
    case 'ganso-bravo': {
      // Ganso-bravo, o ganso cinzento que inverna aos milhares nos pôlderes: pardo-acinzentado, o ombro da asa cinza-claro
      // (lê de cima), as rêmiges escuras, bico laranja e o sobre-cauda branco.
      return P.kit([
        { geo: spindle(0.088, 0.02), color: c0, grad: [0.78, 1.08, -0.016, 0.016] },
        { geo: limb([0.036, 0.003, 0], [0.068, 0.007, 0], 0.0062, 0.0048), color: c1 },
        { geo: head(0.0078, 0.073, 0.008), color: c1 },
        { geo: P.cone(0.0038, 0.015, 5, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.088, 0.007, 0), color: c2 },
        ...tail(-0.04, 0.02, 0.011, '#6a645b', 0, '#f2efe8'),
        ...fwd(birdWings(0.13, 0.042, [['#a29e94', c0], ['#5e5952', '#504b45']]), 0.006),
      ]);
    }
    case 'ibis': {
      // Íbis-sagrado do Nilo: corpo branco, cabeça e pescoço nus e pretos, o bico longo e curvo, a ponta e a borda de fuga da
      // mão pretas, as pernas curtas passando da cauda.
      return P.kit([
        { geo: spindle(0.07, 0.016), color: c0, grad: [0.84, 1.06, -0.013, 0.013] },
        { geo: limb([0.03, 0.002, 0], [0.066, 0.003, 0], 0.0042, 0.0032), color: c1 },
        { geo: head(0.0058, 0.07, 0.003), color: c1 },
        { geo: limb([0.075, 0.002, 0], [0.09, -0.002, 0], 0.0022, 0.0018), color: c1 },
        { geo: limb([0.09, -0.002, 0], [0.101, -0.01, 0], 0.0018, 0.0009), color: c1 },
        { geo: limb([-0.028, -0.003, 0.003], [-0.068, -0.004, 0.0025], 0.0018), color: c2 },
        { geo: limb([-0.028, -0.003, -0.003], [-0.068, -0.004, -0.0025], 0.0018), color: c2 },
        ...tail(-0.034, 0.016, 0.009, c0),
        ...fwd(birdWings(0.1, 0.04, [[c0, c0], [c0, c1]], 0.45, 0.6), 0.004),
      ]);
    }
    case 'tancho':
    case 'grou': {
      // Grou: pescoço comprido esticado, pernas compridas passando bem da cauda e asas largas de mão em dedos. No grou-japonês
      // (tancho) o corpo é branco e só as secundárias, atrás no braço, são pretas, com o barrete vermelho; no grou-comum o
      // corpo é cinza, a mão e os dedos escuros, e uma faixa branca desce do olho pelo pescoço.
      const tancho = kit_ === 'tancho';
      return P.kit([
        { geo: spindle(0.082, 0.018), color: c0, grad: [0.82, 1.06, -0.015, 0.015] },
        { geo: limb([0.032, 0.002, 0], [0.098, 0.005, 0], 0.0052, 0.0036), color: c1 },
        ...(tancho ? [] : [{ geo: limb([0.07, 0.006, 0.0022], [0.098, 0.007, 0.0016], 0.0016), color: '#ecebe6' }, { geo: limb([0.07, 0.006, -0.0022], [0.098, 0.007, -0.0016], 0.0016), color: '#ecebe6' }]),
        { geo: head(0.0064, 0.102, 0.005), color: c1 },
        { geo: P.oct(0.0032).scale(1.3, 0.6, 1).translate(0.103, 0.0098, 0), color: c2 },
        { geo: P.cone(0.0026, 0.02, 5, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.118, 0.004, 0), color: '#cfc6a0' },
        { geo: limb([-0.03, -0.004, 0.0035], [-0.118, -0.006, 0.003], 0.0022, 0.0016), color: '#2a2724' },
        { geo: limb([-0.03, -0.004, -0.0035], [-0.118, -0.006, -0.003], 0.0022, 0.0016), color: '#2a2724' },
        ...tail(-0.038, 0.014, 0.01, tancho ? c0 : '#3a3836'),
        ...broadWings(0.13, 0.052, tancho ? [c0, '#1e1c1a', c0, c0, '#e6e4de'] : [c0, '#5c5a56', '#6a6864', '#3e3c39', '#2e2c2a'], 4, 0.82, 0.06, 0.14, tancho ? 0.66 : 0.5),
      ]);
    }
    case 'bigua': {
      // Biguá dos rios: todo preto, pescoço erguido um pouco, cauda comprida em cunha, bico de gancho; voa em V baixo e
      // batendo rápido, sem planar.
      return P.kit([
        { geo: spindle(0.078, 0.0145), color: c0, grad: [0.9, 1.15, -0.012, 0.012] },
        { geo: limb([0.032, 0.002, 0], [0.066, 0.009, 0], 0.0048, 0.0036), color: c0 },
        { geo: head(0.0056, 0.07, 0.01), color: c0 },
        { geo: P.cone(0.0022, 0.014, 5, 0, 0, 0).rotateZ(-Math.PI / 2 - 0.08).translate(0.082, 0.009, 0), color: c2 },
        ...tail(-0.036, 0.032, 0.009, c0, -0.6),
        ...fwd(birdWings(0.098, 0.034, [[c1, c1], [c0, c0]]), 0.004),
      ]);
    }
    case 'cisne': {
      // Cisne-bravo: a maior ave do céu do Norte, toda branca, pescoço longo e reto, bico amarelo de ponta preta e pés pretos
      // sob a cauda; bate as asas largas devagar.
      return P.kit([
        { geo: spindle(0.12, 0.025), color: c0, grad: [0.84, 1.05, -0.02, 0.02] },
        { geo: limb([0.05, 0.003, 0], [0.128, 0.007, 0], 0.0072, 0.0052), color: c0 },
        { geo: head(0.0085, 0.134, 0.008), color: c0 },
        { geo: P.cone(0.0045, 0.012, 5, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.149, 0.007, 0), color: c2 },
        { geo: P.cone(0.0028, 0.008, 5, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.158, 0.006, 0), color: c1 },
        { geo: limb([-0.05, -0.006, 0.005], [-0.072, -0.007, 0.004], 0.0028), color: c1 },
        { geo: limb([-0.05, -0.006, -0.005], [-0.072, -0.007, -0.004], 0.0028), color: c1 },
        ...tail(-0.056, 0.02, 0.014, c0),
        ...fwd(birdWings(0.165, 0.056, [[c0, c0], [c0, '#e2e0da']], 0.45), 0.008),
      ]);
    }
  }
}

/**
 * Ave do lugar, dos bandos que dão voltas sobre o tabuleiro (`Theme.skyBirds`): mesma convenção das de arribação (frente em
 * +x, asas em z, que o `Life` bate escalando z), menores, e sem escala no `Life`. `colors` = [corpo, asa, ponta ou detalhe].
 */
export function skyBirdGeometry(P: Prims, kit_: Exclude<SkyBirdKit, 'arara'>, [c0, c1, c2]: [string, string, string]): THREE.BufferGeometry {
  switch (kit_) {
    case 'kievit':
      // Abibe dos pôlderes: verde-negro por cima, asas largas e redondas de mão branca na ponta, poupa fina, cauda branca de
      // faixa preta. Bate as asas mole, devagar e fundo.
      return P.kit([
        { geo: spindle(0.034, 0.0072), color: c0, grad: [1.6, 1, -0.006, 0.006] },
        { geo: head(0.0045, 0.019, 0.002), color: c0 },
        { geo: limb([0.018, 0.006, 0], [0.008, 0.011, 0], 0.0009, 0.0005), color: c0 },
        { geo: P.cone(0.0013, 0.006, 4, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.026, 0.002, 0), color: '#1a1816' },
        ...tail(-0.016, 0.011, 0.007, '#f2f0e8', 0, c1),
        ...broadWings(0.044, 0.03, [c0, c1, c1, c1, c2], 3, 0.66, 0.03, 0.05),
      ]);
    case 'abutre':
      // Abutre-do-egito (o "alef" dos hieróglifos): branco-sujo, as rêmiges pretas de ponta a ponta atrás da asa e nos dedos,
      // cara amarela nua, cauda em cunha branca. Plana em círculos na térmica, quase sem bater.
      return P.kit([
        { geo: spindle(0.056, 0.012), color: c0, grad: [0.82, 1.05, -0.01, 0.01] },
        { geo: head(0.0052, 0.033, 0.002), color: c2 },
        { geo: limb([0.036, 0.002, 0], [0.044, -0.001, 0], 0.0014, 0.0008), color: '#2a2622' },
        ...tail(-0.026, 0.026, 0.013, c0, -0.7),
        ...broadWings(0.078, 0.042, [c0, c1, c0, c1, c1], 5, 0.74, 0.08),
      ]);
    case 'milhafre':
      // Milhafre-preto (o tobi das gravuras de Hiroshige): pardo-escuro, uma mancha clara na base da mão, dedos escuros, cauda
      // comprida e bifurcada que vira no ar. Plana em círculos largos.
      return P.kit([
        { geo: spindle(0.052, 0.0105), color: c0, grad: [0.85, 1.08, -0.009, 0.009] },
        { geo: head(0.0048, 0.031, 0.002), color: c2 },
        { geo: P.cone(0.0016, 0.006, 4, 0, 0, 0).rotateZ(-Math.PI / 2 - 0.4).translate(0.039, 0.0, 0), color: '#d8b43a' },
        ...tail(-0.024, 0.032, 0.012, c0, 0.3),
        ...broadWings(0.07, 0.036, [c0, c1, c2, c1, c1], 5, 0.74, 0.04, 0.22),
      ]);
    case 'corvo':
      // Corvo: todo negro de brilho azulado, bico grosso, asas de dedos, cauda em cunha. Bate devagar, firme, e plana pouco.
      return P.kit([
        { geo: spindle(0.044, 0.0095), color: c0, grad: [0.9, 1.3, -0.008, 0.008] },
        { geo: head(0.0052, 0.026, 0.002), color: c0 },
        { geo: P.cone(0.0022, 0.009, 5, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.035, 0.001, 0), color: c2 },
        ...tail(-0.02, 0.02, 0.009, c0, -0.5),
        ...broadWings(0.052, 0.028, [c0, c1, c1, c1, c1], 4, 0.76, 0.05, 0.12),
      ]);
    case 'gralha':
      // Gralha-de-bico-amarelo dos Alpes: preta, bico amarelo curto e curvo, pés vermelhos, asas de dedos abertos, cauda
      // redonda. Brinca no vento em bando, mergulha e sobe.
      return P.kit([
        { geo: spindle(0.036, 0.0078), color: c0, grad: [0.9, 1.3, -0.006, 0.006] },
        { geo: head(0.0044, 0.021, 0.002), color: c0 },
        { geo: P.cone(0.0014, 0.006, 4, 0, 0, 0).rotateZ(-Math.PI / 2 - 0.25).translate(0.028, 0.0005, 0), color: c2 },
        { geo: limb([-0.012, -0.004, 0.002], [-0.02, -0.005, 0.002], 0.0011), color: '#c83a2e' },
        { geo: limb([-0.012, -0.004, -0.002], [-0.02, -0.005, -0.002], 0.0011), color: '#c83a2e' },
        ...tail(-0.016, 0.017, 0.008, c0, -0.2),
        ...broadWings(0.044, 0.024, [c0, c1, c1, c1, c1], 4, 0.74, 0.06, 0.12),
      ]);
    case 'andorinhao':
      // Andorinhão: pardo-negro, a garganta clara, asas em foice longas e finas, cauda curta bifurcada. Corta o céu baixo e
      // rápido, em bando que grita.
      return P.kit([
        { geo: spindle(0.03, 0.0058), color: c0 },
        { geo: head(0.0036, 0.016, 0.0005), color: c0 },
        { geo: P.oct(0.0022).scale(1.2, 0.6, 1).translate(0.018, -0.0025, 0), color: c2 },
        ...tail(-0.014, 0.012, 0.0055, c1, 0.55),
        ...scythe(0.038, 0.011, c0, c1),
      ]);
    case 'pombo':
      // Pombo das rochas (o dos pombais de tufo): cinza-azulado, duas barras escuras na asa, pescoço de verde e púrpura, ponta
      // da cauda escura. Bando cerrado que dá voltas e plana com as asas em V.
      return P.kit([
        { geo: spindle(0.034, 0.0082), color: c0, grad: [0.92, 1.08, -0.007, 0.007] },
        { geo: limb([0.012, 0.002, 0], [0.02, 0.003, 0], 0.0042, 0.0036), color: c2 },
        { geo: head(0.0042, 0.023, 0.003), color: c0 },
        { geo: P.cone(0.0012, 0.004, 4, 0, 0, 0).rotateZ(-Math.PI / 2).translate(0.029, 0.002, 0), color: '#3a3430' },
        ...tail(-0.016, 0.015, 0.0075, '#7c8088', 0, c1),
        ...birdWings(0.038, 0.021, [[c0, c1], ['#a2a6ae', c1]], 0.45, 0.62),
      ]);
  }
}
