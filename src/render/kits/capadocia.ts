import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { block, lathe, loft, secY, sculpt, wedge, type SPart } from './escultura';
import { onFace, prism } from './cidade';
import { PEAK } from '../relief';
import { tuft } from './arvore';

// Kits da Capadócia bizantina (Anatólia, séculos X e XI): as chaminés de fada de tufo com chapéu de basalto (o relevo do
// tema, no pool `peak`), o pombal escavado do segredo, o mosteiro-fortaleza num pico de rocha (a maravilha, como
// Uçhisar) e a fachada escavada. As primitivas vêm do lib.ts por injeção (`Prims`). Convenções do lib: a frente fica em
// +x, o pé em y = 0; `tint = 1` deixa a cor da instância tingir a parte; `glow` acende à noite.

type Col = THREE.ColorRepresentation;

/** Kits esculpidos daqui (material de normais suaves, `reliefSoft`, escolhido em `Lib.material`). */
export const CAP_SCULPTED: ReadonlySet<string> = new Set(['egg:pombal', 'egg:cidade-subterranea', 'balloon']);

const CAP = '#5e4c42'; // chapéu de basalto
const HOLE = '#3a2a24'; // vão escavado

/** As chaminés do conjunto: [x, z, raio da base, altura (fração de PEAK.h)], dentro da pegada da serra (PEAK_REACH). */
const CHIMNEYS: readonly [number, number, number, number][] = [
  [0, 0, 0.17, 1],
  [0.26, 0.17, 0.12, 0.72],
  [-0.2, 0.24, 0.1, 0.58],
  [-0.12, -0.27, 0.13, 0.8],
  [0.24, -0.2, 0.085, 0.5],
];

/**
 * Chaminés soltas do prado (`ground:chamine`, `Theme.groundKits`): três agulhas de tufo pequenas sobre um talude baixo, cada
 * uma com o seu chapéu de basalto. Leem como as chaminés de fada de longe, mas cabem num canto de prado, fora do relevo da peça,
 * e espalham a paisagem do tema pelo tabuleiro. Poucos lados (~330 triângulos; o lib a aumenta 1,9×, do porte de uma casa); a cor da instância é o tufo.
 */
export function pinnacleGeometry(P: Prims): THREE.BufferGeometry {
  const parts: KPart[] = [];
  parts.push({ geo: lathe([[0.085, 0], [0.06, 0.012], [0.03, 0.02], [0, 0.022]], 8), color: '#fff', tint: 1, grad: [0.82, 0.94, 0, 0.022] });
  const spires: readonly [number, number, number, number][] = [
    [0, 0, 0.028, 0.17],
    [0.036, 0.022, 0.02, 0.12],
    [-0.03, 0.026, 0.017, 0.095],
  ];
  spires.forEach(([x, z, r, H], k) => {
    const neck = 0.86;
    const g = lathe([[r, 0], [r * 0.9, H * 0.2], [r * 0.66, H * 0.52], [r * 0.44, H * 0.76], [r * 0.38, H * neck], [0, H * neck]], 7);
    parts.push({ geo: P.jitter(g, r * 0.05, 70 + k).translate(x, 0, z), color: '#fff', tint: 1, grad: [1.08, 0.86, 0, H] });
    const cap = lathe([[r * 0.64, 0], [r * 0.58, r * 0.24], [r * 0.28, r * 0.5], [0, r * 0.6]], 6);
    parts.push({ geo: cap.rotateZ((k - 1) * 0.08).translate(x, H * neck - r * 0.05, z), color: CAP });
  });
  return P.kit(parts);
}

/**
 * Chaminés de fada (peribacaları): um grupo de cones de tufo claro sobre um talude comum, cada um afinando até o pescoço
 * e coberto por um chapéu de basalto escuro, mais largo que o pescoço. A erosão deixa sulcos verticais e o tufo mais
 * claro embaixo; nas duas maiores há portas e janelas escavadas (celas de eremita). A cor da instância é o tufo; o
 * chapéu e os vãos têm cor fixa. `far` = a versão leve de longe (menos lados, sem vãos), com a mesma silhueta.
 */
export function fairyChimneyGeometry(P: Prims, o: { far?: boolean } = {}): THREE.BufferGeometry {
  const seg = o.far ? 6 : 12;
  const parts: KPart[] = [];
  // Talude comum: o pé de areia e cascalho de tufo que junta as chaminés.
  parts.push({ geo: lathe([[0.55, 0], [0.42, 0.05], [0.22, 0.1], [0, 0.11]], seg + 2), color: '#fff', tint: 1, grad: [0.8, 0.92, 0, 0.11] });
  CHIMNEYS.forEach(([x, z, r, hf], k) => {
    const H = PEAK.h * hf, neck = 0.84;
    const prof: [number, number][] = [[r, 0], [r * 0.92, H * 0.18], [r * 0.7, H * 0.5], [r * 0.48, H * 0.74], [r * 0.4, H * neck], [0, H * neck]];
    const g = lathe(prof, seg);
    // Sulcos de erosão: o raio ondula com o ângulo (mais fundo no meio do fuste).
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) - 0, pz = pos.getZ(i), y = pos.getY(i);
      const a = Math.atan2(pz, px);
      const kk = 1 + 0.07 * Math.sin(a * 5 + k) * Math.sin((Math.PI * y) / H);
      pos.setX(i, px * kk);
      pos.setZ(i, pz * kk);
    }
    parts.push({ geo: (o.far ? g : P.jitter(g, r * 0.04, 50 + k)).translate(x, 0, z), color: '#fff', tint: 1, grad: [1.08, 0.86, 0, H] });
    // Chapéu de basalto: um cone baixo e largo, um pouco torto.
    const cap = lathe([[r * 0.62, 0], [r * 0.58, r * 0.22], [r * 0.3, r * 0.5], [0, r * 0.62]], o.far ? 5 : 9);
    parts.push({ geo: cap.rotateZ((k - 2) * 0.06).translate(x, H * neck - r * 0.04, z), color: CAP, grad: [0.85, 1.1, 0, r * 0.6] });
    if (o.far || k > 1) return;
    // Vãos escavados na face +x: a porta embaixo e duas janelas em cima (a luz da lamparina acende à noite).
    // Raio do fuste na fração t da altura, pelo perfil e pelo sulco em +x (o vão fica rente à face, sem saltar dela).
    const rAt = (t: number) => {
      for (let i = 1; i < prof.length; i++) {
        const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
        if (H * t <= y1) return r0 + ((r1 - r0) * (H * t - y0)) / (y1 - y0);
      }
      return 0;
    };
    const hole = (t: number, w: number, h: number, dz: number, glow = 0) =>
      parts.push({ geo: P.box(r * 0.08, h, w, x + rAt(t) * (1 + 0.07 * Math.sin(k) * Math.sin(Math.PI * t)) * 0.94, H * t, z + dz), color: glow ? '#ffcf8a' : HOLE, glow });
    hole(0.05, r * 0.36, H * 0.16, 0);
    hole(0.38, r * 0.2, H * 0.08, -r * 0.18, 0.8);
    hole(0.42, r * 0.2, H * 0.08, r * 0.2);
  });
  return P.kit(parts);
}

/**
 * O mosteiro-fortaleza (Uçhisar): um pico de tufo largo e alto, furado de celas e janelas em várias fileiras, com a
 * igreja escavada na base (fachada com arcos), a escada cortada na rocha e a cruz no alto. `[tufo, sombra, afresco]`.
 */
export function uchisarParts(P: Prims, [c0, c1, c2]: [Col, Col, Col], win: Col): KPart[] {
  const parts: KPart[] = [];
  const H = 0.5;
  const prof: [number, number][] = [[0.3, 0], [0.28, 0.08], [0.24, 0.2], [0.2, 0.32], [0.15, 0.42], [0.09, H], [0, H + 0.02]];
  const rock = lathe(prof, 16);
  parts.push({ geo: P.jitter(rock, 0.012, 61), color: c0, grad: [0.86, 1.08, 0, H] });
  // Um ombro mais baixo ao lado, com o chapéu escuro.
  parts.push({ geo: P.jitter(lathe([[0.16, 0], [0.13, 0.12], [0.08, 0.24], [0, 0.26]], 12), 0.008, 62).translate(-0.24, 0, -0.14), color: c0, grad: [0.86, 1.06, 0, 0.26] });
  parts.push({ geo: lathe([[0.075, 0], [0.07, 0.02], [0, 0.05]], 9).translate(-0.24, 0.24, -0.14), color: CAP });
  // Fileiras de celas: vãos escuros em volta do pico, os da frente acesos à noite.
  // Raio do pico na altura y, pelo mesmo perfil do torno (as celas e a escada ficam na face, não dentro da rocha).
  const rAt = (y: number) => {
    for (let i = 1; i < prof.length; i++) {
      const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
      if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return 0;
  };
  for (const [y, n, a0] of [[0.1, 9, 0.2], [0.2, 8, 0.5], [0.3, 7, 0.1], [0.38, 5, 0.6]] as const)
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2, rr = rAt(y) + 0.002;
      const lit = Math.cos(a) > 0.3 && i % 2 === 0;
      parts.push({ geo: P.box(0.008, 0.026, 0.018).rotateY(-a).translate(Math.cos(a) * rr, y, Math.sin(a) * rr), color: lit ? win : HOLE, glow: lit ? 0.9 : 0 });
    }
  // Igreja escavada na base, de frente (+z): três arcos, a porta e a faixa de afresco azul por cima.
  for (const dx of [-0.07, 0, 0.07]) parts.push({ geo: P.box(0.045, 0.07, 0.02, dx, 0, 0.292), color: c1 });
  parts.push({ geo: P.box(0.03, 0.05, 0.02, 0, 0, 0.296), color: HOLE });
  parts.push({ geo: P.box(0.2, 0.012, 0.016, 0, 0.08, 0.282), color: c2 });
  // Escada cortada na rocha subindo pela face.
  for (let i = 0; i < 6; i++) {
    const y = 0.02 + i * 0.045, a = 0.9 + i * 0.22, rr = rAt(y) + 0.008;
    parts.push({ geo: P.box(0.03, 0.008, 0.02).rotateY(-a).translate(Math.cos(a) * rr, y, Math.sin(a) * rr), color: c1 });
  }
  // A cruz no alto.
  parts.push({ geo: P.box(0.008, 0.07, 0.008, 0, H + 0.01, 0), color: '#3a2e28' });
  parts.push({ geo: P.box(0.04, 0.008, 0.008, 0, H + 0.055, 0), color: '#3a2e28' });
  return parts;
}

/**
 * O pombal escavado: uma chaminé de tufo atarracada com a fachada pintada de vermelho e branco (os pombais da Capadócia
 * têm molduras de ocre e cal para chamar os pombos), as fileiras de buracos de pouso, a porta alta e a escada de mão
 * para a colheita do esterco, e pombos brancos pousados e no ar. O esterco adubava as vinhas do solo vulcânico.
 */
export function pombalGeometry(P: Prims): THREE.BufferGeometry {
  const TUFF = '#e2c4a2';
  const H = 0.12;
  const parts: SPart[] = [
    { geo: P.jitter(lathe([[0.062, 0], [0.058, 0.03], [0.048, 0.08], [0.036, H], [0, H + 0.004]], 14), 0.002, 71), color: TUFF, soft: 40, grad: [0.84, 1.08, 0, H] },
    { geo: lathe([[0.034, 0], [0.032, 0.008], [0.016, 0.02], [0, 0.024]], 10).translate(0, H - 0.004, 0), color: CAP, soft: 40 },
    // Fachada pintada (+x): moldura de ocre vermelho e cal, com as fileiras de buracos.
    { geo: P.box(0.004, 0.05, 0.05, 0.05, 0.035, 0), color: '#efe4d0' },
    { geo: P.box(0.005, 0.006, 0.054, 0.051, 0.085, 0), color: '#a8442f' },
    { geo: P.box(0.005, 0.006, 0.054, 0.051, 0.032, 0), color: '#a8442f' },
    { geo: P.box(0.005, 0.054, 0.006, 0.051, 0.032, -0.025), color: '#a8442f' },
    { geo: P.box(0.005, 0.054, 0.006, 0.051, 0.032, 0.025), color: '#a8442f' },
    // Porta alta de acesso e a escada de mão encostada.
    { geo: P.box(0.006, 0.022, 0.014, 0.056, 0, -0.03), color: HOLE },
  ];
  for (const [y, n] of [[0.045, 4], [0.062, 4], [0.075, 3]] as const)
    for (let i = 0; i < n; i++) parts.push({ geo: P.box(0.004, 0.006, 0.006, 0.0525, y, -0.015 + (i * 0.03) / (n - 1)), color: HOLE });
  for (const dz of [-0.018, -0.008]) parts.push({ geo: P.box(0.003, 0.07, 0.003, 0.075, 0, dz).rotateZ(0.18), color: '#6a5038' });
  for (let i = 0; i < 5; i++) parts.push({ geo: P.box(0.003, 0.002, 0.012, 0.072 - i * 0.0026, 0.01 + i * 0.013, -0.013).rotateZ(0.18), color: '#6a5038' });
  // Pombos: pousados no beiral e no chão, e três no ar.
  const dove = (x: number, y: number, z: number, s: number, ry: number, fly: boolean) => {
    const body = P.jitter(P.ico(0.006 * s, 0), 0.0006, Math.round((x + z) * 1e4)).scale(1.5, 0.9, 0.9);
    parts.push({ geo: body.rotateY(ry).translate(x, y, z), color: '#f2efe8' });
    if (fly) for (const sd of [1, -1]) parts.push({ geo: P.box(0.003 * s, 0.0012, 0.012 * s).rotateX(sd * 0.5).translate(0, 0, sd * 0.006 * s).rotateY(ry).translate(x, y + 0.002, z), color: '#e8e4dc' });
  };
  dove(0.02, H + 0.02, 0.006, 1, 0.4, false);
  dove(-0.012, H + 0.018, -0.01, 1, 2.1, false);
  dove(0.09, 0.004, 0.03, 1, 1.2, false);
  dove(0.1, 0.004, 0.012, 1, 2.6, false);
  dove(0.06, 0.16, 0.05, 1.2, 0.8, true);
  dove(0.02, 0.19, -0.04, 1.2, 2.4, true);
  dove(-0.05, 0.17, 0.03, 1.2, 4.1, true);
  return sculpt(P, parts);
}

/**
 * Perfil do envelope do balão (raio, altura), da boca ao alto: pontos de controle arredondados numa curva (Catmull-Rom),
 * para as divisas dos gomos saírem curvas em vez de quebradas.
 */
const BALLOON_PROF: [number, number][] = (() => {
  const c: [number, number][] = [[0.021, 0.07], [0.032, 0.091], [0.059, 0.133], [0.081, 0.177], [0.089, 0.214], [0.083, 0.253], [0.062, 0.281], [0.034, 0.297], [0, 0.302]];
  const at = (i: number) => c[Math.max(0, Math.min(c.length - 1, i))];
  const mid = (a: number, b: number, d: number, e: number) => (9 * (b + d) - a - e) / 16;
  const out: [number, number][] = [c[0]];
  for (let i = 0; i + 1 < c.length; i++) {
    const [p, q, r, t] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    // O ponto do meio de cada trecho (Catmull-Rom em t = 1/2) e o fim dele.
    out.push([mid(p[0], q[0], r[0], t[0]), mid(p[1], q[1], r[1], t[1])], r);
  }
  return out;
})();

/**
 * Balão de ar quente (`Theme.balloons`): o envelope em gomos alternados (a cor da instância e um creme), a boca escura, o
 * queimador que acende à noite e o cesto de vime pendurado por quatro cabos. Fora de época de propósito: os balões
 * sobrevoam a Capadócia desde os anos de 1990 e viraram a imagem dela. Pé do cesto em y = 0; uns 0,3 de altura (um balão
 * real tem três ou quatro vezes a altura de uma casa).
 */
export function hotAirBalloonGeometry(P: Prims): THREE.BufferGeometry {
  // Envelope de pera invertida: boca estreita, barriga redonda a dois terços da altura e a cúpula fechada em cima.
  const prof = BALLOON_PROF;
  const parts: SPart[] = [];
  const G = 12, SEAM = 0.022, y0 = prof[0][1], y1 = prof[prof.length - 1][1];
  // Luz em cima e sombra suave embaixo, pintadas na cor (o kit não sabe de onde vem o sol).
  const grad: [number, number, number, number] = [0.74, 1.08, y0, y1 - 0.03];
  for (let i = 0; i < G; i++) {
    const a0 = (i / G) * Math.PI * 2, a1 = ((i + 1) / G) * Math.PI * 2;
    const col = i % 2 ? { color: '#f3ead8' } : { color: '#fff', tint: 1 };
    parts.push({ geo: wedge(prof, 2, a0 + SEAM, a1, [false, false]), ...col, grad });
    // A costura: um filete vertical um tom abaixo.
    parts.push({ geo: wedge(prof, 1, a0, a0 + SEAM, [false, false]), ...col, color: i % 2 ? '#b9ad98' : '#b4b4b4', grad });
  }
  const skin = parts.reduce((n, p) => n + (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count), 0);
  // A boca do envelope (anel escuro) e o queimador.
  parts.push({ geo: P.cyl(0.021, 0.019, 0.006, 10, 0, 0.066), color: '#3a2e28' });
  parts.push({ geo: P.cyl(0.006, 0.008, 0.01, 6, 0, 0.046), color: '#4a4440' });
  parts.push({ geo: P.oct(0.006).translate(0, 0.06, 0), color: '#ffb347', glow: 1 });
  // O cesto de vime e os cabos até a boca.
  parts.push({ geo: P.box(0.026, 0.02, 0.026), color: '#8a6440' });
  parts.push({ geo: P.box(0.028, 0.004, 0.028, 0, 0.019, 0), color: '#5e4430' });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) parts.push({ geo: P.strut([sx * 0.012, 0.022, sz * 0.012], [sx * 0.014, 0.068, sz * 0.014], 0.0012), color: '#3a2e28' });
  const g = sculpt(P, parts);
  smoothEnvelope(g, skin);
  return g;
}

/**
 * Normais de sólido de revolução nos primeiros `count` vértices: cada gomo é uma parte à parte, e a normal calculada por
 * parte marcava um vinco em cada costura.
 */
function smoothEnvelope(g: THREE.BufferGeometry, count: number) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  // Em cada ponto do perfil, a normal (no plano raio × altura) é a média das dos dois trechos vizinhos.
  const n = BALLOON_PROF.map((_, i) => {
    const [r0, a] = BALLOON_PROF[Math.max(0, i - 1)], [r1, b] = BALLOON_PROF[Math.min(BALLOON_PROF.length - 1, i + 1)];
    const l = Math.hypot(r1 - r0, b - a);
    return i === BALLOON_PROF.length - 1 ? [0, 1] : [(b - a) / l, (r0 - r1) / l];
  });
  for (let v = 0; v < count; v++) {
    const x = pos.getX(v), y = pos.getY(v), z = pos.getZ(v), r = Math.hypot(x, z);
    let i = 0;
    while (i < BALLOON_PROF.length - 1 && Math.abs(BALLOON_PROF[i][1] - y) > 5e-4) i++;
    const [nr, ny] = n[i];
    nor.setXYZ(v, r ? (x / r) * nr : 0, ny, r ? (z / r) * nr : 0);
  }
}

/** Face da frente do mosteiro escavado: a rocha é cortada em parede quase vertical a partir deste x (em +x). */
const MON_FACE = 0.2;
/** Perfil do maciço do mosteiro (raio, altura), alongado em z por `MON_LONG`. */
const MON_PROF: [number, number][] = [[0.3, 0], [0.29, 0.15], [0.275, 0.3], [0.25, 0.42], [0.2, 0.52], [0.14, 0.6], [0.07, 0.66], [0, 0.69]];
const MON_LONG = 1.15;

/**
 * Mosteiro escavado na rocha (pedido do Roger, 03/12/2026): um maciço de tufo arredondado, cortado na frente (+x) numa
 * parede quase vertical onde os monges esculpiram a fachada, como em Göreme, Selime e no vale de Ihlara: o portal de arco
 * em ferradura, a arcada cega com pilastras, a cornija, a fileira de janelas da galeria de cima (as da frente acesas à
 * noite), a cruz em relevo, a faixa pintada de ocre e cal dos buracos de pombo e a escada cortada na rocha. Nos flancos,
 * celas soltas; no alto, duas chaminés de fada com o chapéu de basalto. A cor da instância é o tufo (`tint = 1`); vãos e
 * pintura têm cor fixa. Fica no lugar de uma parte das chaminés (`Theme.relief.monastery`), na mesma pegada delas.
 * `far` = a versão leve de longe: o maciço, as chaminés e os vãos maiores.
 */
export function rockMonasteryGeometry(P: Prims, o: { far?: boolean } = {}): THREE.BufferGeometry {
  const far = !!o.far;
  const parts: KPart[] = [];
  // Raio do perfil na altura y e x da face da frente nessa altura (a parede tem um leve talude no pé).
  const rAt = (y: number) => {
    for (let i = 1; i < MON_PROF.length; i++) {
      const [r0, y0] = MON_PROF[i - 1], [r1, y1] = MON_PROF[i];
      if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    }
    return 0;
  };
  const hAt = (r: number) => {
    for (let i = 1; i < MON_PROF.length; i++) {
      const [r0, y0] = MON_PROF[i - 1], [r1, y1] = MON_PROF[i];
      if (r >= r1) return y0 + ((y1 - y0) * (r0 - r)) / (r0 - r1);
    }
    return MON_PROF[MON_PROF.length - 1][1];
  };
  const faceX = (y: number) => MON_FACE + Math.max(0, rAt(y) - MON_FACE) * 0.12;
  // O maciço: torno alongado em z, com a frente aplainada em parede, em faixas de tufo de tons diferentes (os estratos de
  // cinza vulcânica, brancos, rosados e ocres). As faixas são tornos separados com os mesmos ângulos e o mesmo desvio, que é
  // função só da posição: as emendas casam sem fresta.
  const roughen = (g: THREE.BufferGeometry) => {
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      // Sulcos de erosão verticais nos flancos (como nas chaminés), mais fundos a meia altura, e um roído miúdo; a frente fica
      // lisa para a fachada.
      const a = Math.atan2(z / MON_LONG, x), side = 1 - Math.max(0, Math.cos(a)) ** 2;
      const flute = (0.11 * Math.sin(a * 11 + 1.3) + 0.05 * Math.sin(a * 5 + 0.4)) * Math.sin((Math.PI * Math.min(y, 0.66)) / 0.66) * side;
      const k = 1 + flute + (far ? 0 : 0.035 * Math.sin(x * 41 + z * 29) * Math.sin(y * 37 + x * 13) * side);
      const nx = x * k;
      pos.setXYZ(i, nx > MON_FACE ? MON_FACE + (nx - MON_FACE) * 0.12 : nx, y, z * k);
    }
    g.computeVertexNormals();
    return g;
  };
  const band = (ya: number, yb: number) => {
    const pts: [number, number][] = [[rAt(ya), ya], ...MON_PROF.filter(([, y]) => y > ya && y < yb), [rAt(yb), yb]];
    return lathe(pts, far ? 8 : 24).scale(1, 1, MON_LONG);
  };
  const top = MON_PROF[MON_PROF.length - 1][1];
  const bands: [number, number, string][] = far ? [[0, top, '#fff']] : [[0, 0.16, '#f2e2d6'], [0.16, 0.3, '#fff'], [0.3, 0.42, '#f4d2c2'], [0.42, 0.54, '#fff6ea'], [0.54, top, '#ecd8c6']];
  for (const [ya, yb, c] of bands) parts.push({ geo: roughen(band(ya, yb)), color: c, tint: 1, grad: [0.86, 1.06, 0, top] });
  // Dois ombros mais baixos fundidos ao maciço, dos lados e atrás: o conjunto lê como um penhasco roído, não como uma cúpula.
  for (const [x, z, r, H, k] of [[-0.1, 0.27, 0.18, 0.4, 0], [-0.06, -0.28, 0.16, 0.32, 1]] as const) {
    const g = lathe([[r, 0], [r * 0.9, H * 0.3], [r * 0.66, H * 0.65], [r * 0.34, H * 0.92], [0, H]], far ? 6 : 13);
    if (!far) {
      const gp = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < gp.count; i++) {
        const a = Math.atan2(gp.getZ(i), gp.getX(i)), f = 1 + 0.09 * Math.sin(a * 7 + k * 2) * Math.sin((Math.PI * gp.getY(i)) / H);
        gp.setX(i, gp.getX(i) * f);
        gp.setZ(i, gp.getZ(i) * f);
      }
    }
    parts.push({ geo: (far ? g : P.jitter(g, 0.006, 84 + k)).translate(x, 0, z), color: '#fff', tint: 1, grad: [0.86, 1.06, 0, H] });
  }
  // Talude de cascalho de tufo em volta do pé.
  parts.push({ geo: lathe([[0.46, 0], [0.36, 0.025], [0.26, 0.04], [0, 0.045]], far ? 8 : 16).scale(1, 1, MON_LONG), color: '#fff', tint: 1, grad: [0.8, 0.92, 0, 0.045] });
  // Três chaminés de fada brotando do alto do maciço, atrás da fachada.
  for (const [x, z, r, H, k] of [[-0.05, 0.04, 0.07, 0.24, 0], [-0.03, -0.16, 0.055, 0.18, 1], [-0.1, 0.27, 0.06, 0.2, 2]] as const) {
    const y0 = k === 2 ? 0.36 : hAt(Math.hypot(x, z / MON_LONG)) - 0.03;
    const prof: [number, number][] = [[r, 0], [r * 0.9, H * 0.25], [r * 0.62, H * 0.6], [r * 0.42, H * 0.84], [0, H * 0.84]];
    const g = lathe(prof, far ? 6 : 11);
    parts.push({ geo: (far ? g : P.jitter(g, r * 0.04, 90 + k)).translate(x, y0, z), color: '#fff', tint: 1, grad: [1.06, 0.88, 0, H] });
    parts.push({ geo: lathe([[r * 0.62, 0], [r * 0.56, r * 0.22], [r * 0.28, r * 0.5], [0, r * 0.6]], far ? 5 : 9).rotateZ(0.08 - k * 0.14).translate(x, y0 + H * 0.84 - r * 0.04, z), color: CAP });
  }
  const g0 = 0.045; // chão da fachada (o alto do talude junto à parede)
  // Vão escavado na face: a caixa escura e, por cima, o arco (um disco de eixo em x, metade dentro da caixa).
  const opening = (y: number, z: number, w: number, h: number, color: Col, glow = 0, tint = 0) => {
    const fx = faceX(y + h / 2);
    parts.push({ geo: P.box(0.012, h, w, fx, y, z), color, glow, tint });
    parts.push({ geo: P.cyl(w / 2, w / 2, 0.012, far ? 6 : 10).translate(0, -0.006, 0).rotateZ(Math.PI / 2).translate(fx, y + h, z), color, glow, tint });
  };
  // Relevo que sai da parede (pilastras, cornijas, degraus), do tufo da instância, um pouco mais claro.
  const relief = (y: number, z: number, w: number, h: number, d = 0.016) => parts.push({ geo: P.box(d, h, w, faceX(y + h / 2) + d * 0.25, y, z), color: '#fff', tint: 1, grad: [1.1, 1.0, 0, 0.45] });
  if (far) {
    opening(g0, 0, 0.06, 0.075, HOLE);
    for (const z of [-0.1, 0.1]) opening(g0 + 0.14, z, 0.03, 0.035, HOLE);
    return P.kit(parts);
  }
  // Andar de baixo: o portal de arco em ferradura e a arcada cega, dois nichos de cada lado entre pilastras.
  opening(g0, 0, 0.052, 0.07, HOLE);
  for (const z of [-0.142, -0.074, 0.074, 0.142]) opening(g0 + 0.008, z, 0.044, 0.058, '#8e7060', 0, 1);
  for (const z of [-0.178, -0.108, -0.04, 0.04, 0.108, 0.178]) relief(g0, z, 0.014, 0.094);
  // Cornija sobre a arcada.
  relief(g0 + 0.1, 0, 0.39, 0.01, 0.02);
  // Galeria de cima: cinco janelas de arco, a do meio dá lugar à cruz em relevo; as de dentro acendem à noite.
  for (const [z, lit] of [[-0.13, 0], [-0.065, 0.9], [0.065, 0.9]] as const) opening(g0 + 0.125, z, 0.026, 0.032, lit ? '#ffcf8a' : HOLE, lit);
  relief(g0 + 0.122, 0, 0.008, 0.05, 0.012);
  relief(g0 + 0.152, 0, 0.032, 0.008, 0.012);
  relief(g0 + 0.185, 0, 0.36, 0.008, 0.018);
  // Terceiro andar: celas pequenas, sem moldura (as celas dos monges, sobre a igreja).
  for (const z of [-0.12, -0.04, 0.04, 0.12]) parts.push({ geo: P.box(0.012, 0.026, 0.018, faceX(g0 + 0.23), g0 + 0.215, z), color: HOLE });
  for (const z of [-0.08, 0, 0.08]) parts.push({ geo: P.box(0.012, 0.024, 0.016, faceX(g0 + 0.36), g0 + 0.345, z), color: HOLE });
  // Faixa pintada dos buracos de pombo: cal com molduras de ocre e as fileiras de vãos.
  const py = g0 + 0.29, pfx = faceX(py + 0.02) + 0.004;
  parts.push({ geo: P.box(0.004, 0.04, 0.16, pfx, py, 0), color: '#efe4d0' });
  for (const y of [py - 0.002, py + 0.038]) parts.push({ geo: P.box(0.006, 0.006, 0.17, pfx + 0.001, y, 0), color: '#a8442f' });
  for (let i = 0; i < 7; i++) parts.push({ geo: P.box(0.006, 0.008, 0.008, pfx + 0.001, py + 0.016, -0.066 + i * 0.022), color: HOLE });
  // Escada cortada na rocha subindo pelo flanco direito até uma porta alta.
  for (let i = 0; i < 6; i++) relief(g0 + i * 0.022, 0.236 - i * 0.011, 0.026, 0.008, 0.022);
  opening(g0 + 0.135, 0.17, 0.026, 0.04, HOLE);
  // Celas soltas nos flancos e atrás (a luz de uma ou outra acende à noite).
  for (const [a, y, lit] of [[1.7, 0.16, 0], [2.3, 0.24, 0.8], [2.9, 0.12, 0], [3.5, 0.28, 0], [4.1, 0.18, 0.8], [4.7, 0.1, 0]] as const) {
    const r = rAt(y) * 0.97, x = Math.cos(a) * r, z = Math.sin(a) * r * MON_LONG;
    const n = Math.atan2(Math.sin(a) / MON_LONG, Math.cos(a));
    parts.push({ geo: P.box(0.012, 0.03, 0.02).rotateY(-n).translate(x, y, z), color: lit ? '#ffcf8a' : HOLE, glow: lit });
  }
  return P.kit(parts);
}

/**
 * A entrada da cidade subterrânea (Derinkuyu, Kaymaklı): um afloramento baixo de tufo com a boca cortada na frente (+x),
 * a rampa de degraus que desce para o escuro, a lamparina acesa no vão e, ao lado, a porta de pedra redonda (a mó de
 * rolar, com o furo no meio) metida no encaixe, pronta para fechar a passagem por dentro. No alto, as bocas dos poços de
 * ventilação, um deles com o parapeito; no pé, potes de barro para os mantimentos.
 */
export function cidadeSubterraneaGeometry(P: Prims): THREE.BufferGeometry {
  const TUFF = '#cfa27c', DARK = '#5a3c2c';
  const H = 0.06;
  // O afloramento de tufo em três fiadas, cada uma num tom (os estratos de cinza vulcânica), mais comprido em z. Escalonado e
  // escuro no pé, para ler como rocha de longe e não como um monte liso.
  const strata: [number, number, number, string][] = [[0.1, 0, 0.024, '#c4966e'], [0.08, 0.024, 0.044, TUFF], [0.058, 0.044, H, '#dab48e']];
  // Cada fiada recua um pouco para trás (-x), como a rocha que a erosão come mais no alto.
  const back = (i: number) => [-0.006 * i, 0.003 * i * (i - 1.5)] as const;
  const parts: SPart[] = strata.map(([r, y0, y1, c], i) => ({
    geo: P.jitter(lathe([[r, 0], [r * 0.97, (y1 - y0) * 0.8], [r * 0.86, y1 - y0], [0, y1 - y0]], 16).scale(1, 1, 1.2 - 0.05 * i).translate(back(i)[0], y0, back(i)[1]), 0.007, 0x5ab + i),
    color: c,
    soft: 40,
    grad: [0.8, 1.05, 0, H] as [number, number, number, number],
  }));
  // A face cortada na frente e a boca em arco, escura, com a lamparina acesa na soleira.
  parts.push({ geo: P.jitter(P.taper(P.box(0.03, 0.05, 0.084, 0.082, 0, 0), 0.8), 0.003, 0x5c1), color: TUFF, grad: [0.86, 1.06, 0, 0.05] });
  parts.push({ geo: P.box(0.004, 0.03, 0.03, 0.098, 0, 0.004), color: HOLE });
  parts.push({ geo: P.cyl(0.015, 0.015, 0.004, 12).rotateZ(Math.PI / 2).translate(0.098, 0.03, 0.004), color: HOLE });
  parts.push({ geo: P.box(0.006, 0.004, 0.006, 0.104, 0.002, 0.004), color: '#9a5a3a' });
  parts.push({ geo: P.oct(0.0035).translate(0.104, 0.01, 0.004), color: '#ffc46a', glow: 1 });
  // O corte que desce até a boca: chão escuro entre dois muretes de tufo, com os degraus marcados. Lê de cima, de qualquer lado.
  parts.push({ geo: P.box(0.07, 0.002, 0.034, 0.133, 0, 0.004), color: DARK });
  for (let i = 0; i < 5; i++) parts.push({ geo: P.box(0.004, 0.003, 0.03, 0.108 + i * 0.013, 0, 0.004), color: '#b48a68' });
  for (const z of [-0.016, 0.024]) parts.push({ geo: P.jitter(P.box(0.07, 0.013, 0.008, 0.133, 0, z), 0.0018, 0x5d0 + z * 1e3), color: '#c4966e', grad: [0.84, 1.04, 0, 0.013] });
  // A mó de rolar: o disco grande em pé ao lado da boca, a face para +x, com o furo do meio, sobre o trilho de pedra.
  parts.push({ geo: P.cyl(0.032, 0.032, 0.014, 20).rotateZ(Math.PI / 2).translate(0.104, 0.032, -0.05), color: '#b89272', soft: 30 });
  parts.push({ geo: P.cyl(0.007, 0.007, 0.018, 8).rotateZ(Math.PI / 2).translate(0.1055, 0.032, -0.05), color: HOLE });
  parts.push({ geo: P.box(0.018, 0.004, 0.07, 0.104, 0, -0.04), color: '#a8835f' });
  // Os poços de ventilação no alto: bocas escuras com parapeito de pedra, que leem de cima.
  for (const [x0, z0] of [[-0.02, 0.025], [0.015, -0.03], [-0.03, -0.013]] as const) {
    const x = x0 + back(2)[0], z = z0 + back(2)[1];
    parts.push({ geo: lathe([[0.012, 0], [0.012, 0.01], [0.007, 0.01], [0.007, 0.002]], 12, x, z).translate(0, H - 0.002, 0), color: '#e4c6a2', soft: 30 });
    parts.push({ geo: P.cyl(0.0072, 0.0072, 0.003, 10, x, H + 0.001, z), color: HOLE });
  }
  // Potes de barro de mantimentos no pé da face.
  for (const [x, z, s] of [[0.108, 0.048, 1], [0.126, 0.062, 0.8], [0.104, 0.07, 0.9]] as const)
    parts.push({ geo: lathe([[0.006 * s, 0], [0.01 * s, 0.008 * s], [0.008 * s, 0.018 * s], [0.004 * s, 0.022 * s], [0.005 * s, 0.025 * s], [0, 0.025 * s]], 10, x, z), color: '#a85a3a', soft: 40 });
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- Centro da vila (a cidade de tufo)

export interface TufoColors {
  /** Tufo das chaminés, parede de cantaria, terraço, faixa de ocre, azul do afresco, janela e porta. */
  tuff: Col; wall: Col; roof: Col; trim: Col; fresco: Col; win: Col; door: Col;
}

type RAt = (y: number) => number;
type AddFn = (geo: THREE.BufferGeometry, color: Col, extra?: Partial<SPart>) => void;

/**
 * Ferramentas da rocha escavada, para o Centro `tufo`: a chaminé de fada, o vão rente à face e o painel
 * da fachada. `seg` = lados das chaminés (menos na versão de longe).
 */
function rockTools(P: Prims, add: AddFn, tuff: Col, seg = 12) {
  const lamp = '#ffcf8a';
  /**
   * Chaminé de fada: o cone de tufo que afina até o pescoço e o chapéu de basalto. Devolve o raio do fuste na altura y,
   * para os vãos ficarem rentes à face.
   */
  const chimney = (x: number, z: number, r: number, H: number, tilt = 0) => {
    const neck = 0.84;
    // O pé se abre um pouco, como o talude de cascalho que junta as chaminés.
    const prof: [number, number][] = [[r * 1.12, 0], [r, H * 0.05], [r * 0.92, H * 0.18], [r * 0.72, H * 0.5], [r * 0.5, H * 0.74], [r * 0.42, H * neck], [0, H * neck]];
    add(lathe(prof, seg, x, z), tuff, { soft: 60, grad: [1.08, 0.86, 0, H] });
    add(lathe([[r * 0.62, 0], [r * 0.58, r * 0.22], [r * 0.3, r * 0.5], [0, r * 0.62]], Math.max(5, seg - 3)).rotateZ(tilt).translate(x, H * neck - r * 0.04, z), CAP, { soft: 50 });
    return (y: number) => {
      for (let i = 1; i < prof.length; i++) {
        const [r0, y0] = prof[i - 1], [r1, y1] = prof[i];
        if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
      }
      return 0;
    };
  };
  /** Vão escavado na rocha, na direção `a` (0 = frente, +z), rente à face: retângulo com o arco em cima. */
  const hole = (rAt: RAt, a: number, x: number, z: number, y: number, w: number, h: number, glow = 0) => {
    // O vão se inclina com a face da rocha (mais funda em cima), para não saltar dela.
    const r0 = rAt(y), t = Math.atan2(r0 - rAt(y + h + w / 2), h + w / 2), d = 0.004;
    const color = glow ? lamp : HOLE, extra = glow ? { glow } : {};
    add(onFace(P.box(w, h, d).translate(0, 0, -d / 2).rotateX(-t), a, r0 + 0.001, y, x, z), color, extra);
    add(onFace(new THREE.CircleGeometry(w / 2, 8, 0, Math.PI).rotateX(-t), a, r0 + 0.0012 - h * Math.tan(t), y + h, x, z), color, extra);
  };
  /**
   * Painel plano na frente (+z) da rocha, inclinado com a face dela e fundo o bastante para a curva não aparecer atrás das
   * quinas. `put` põe uma peça rente ao painel, deslocada `dx` para o lado, na altura `y`.
   */
  const panel = (rAt: RAt, x: number, z: number, y0: number, h: number, w: number, color: Col) => {
    const r0 = rAt(y0), t = Math.atan2(r0 - rAt(y0 + h), h), d = 0.004 + (w * w) / (8 * r0);
    // O plano fica na secante da curva: as quinas saem pouco e o meio entra pouco.
    const r = r0 + 0.001 - (w * w) / (16 * r0);
    // As costas são mais largas e mais altas que a frente: a beira some na rocha num chanfro, em vez de acabar num degrau.
    const slab = P.box(w, h, d).translate(0, 0, -d / 2), at = slab.getAttribute('position');
    for (let i = 0; i < at.count; i++) if (at.getZ(i) < -d / 2) at.setXY(i, at.getX(i) * (1 + (2.6 * d) / w), at.getY(i) + (at.getY(i) > h / 2 ? d * 1.6 : 0));
    slab.computeVertexNormals();
    add(onFace(slab.rotateX(-t), 0, r, y0, x, z), color);
    const front = (y: number) => r - (y - y0) * Math.tan(t);
    return { put: (g: THREE.BufferGeometry, dx: number, y: number, col: Col) => add(onFace(g.rotateX(-t), 0, front(y) + 0.0012, y, x + dx, z), col) };
  };
  return { chimney, hole, panel };
}

/**
 * As quatro eras do Centro da vila da Capadócia (`center: 'tufo'` ou `'patio'`): o vale das chaminés de fada furadas de celas,
 * que vira aldeia e depois cidade, sem nunca sair da rocha. Celas de eremitas: as chaminés com a porta e as janelas escavadas,
 * a escada de mão e a fogueira. Aldeia de tufo: a casa de cantaria encostada na chaminé, com a escada para o terraço, o forno de
 * barro (tandır) e a parreira. A frente fica em +z. Medidas na escala das casas, antes do `centerScale`. `flags` = [x, y, z,
 * altura] dos mastros, que levam a cor da casa.
 *
 * As duas últimas eras têm duas versões. `tufo` (o `?arquitetura=base`): a vila dos pombais, com a fachada do pombal pintada de
 * cal e ocre, o sobrado de arcos e a fonte de bica (çeşme); a cidade das igrejas, com a igreja escavada, o casarão de pedra com
 * o balcão fechado (cumba) como os de Mustafapaşa, que é do século XIX. `patio` (`o.patio`, o rigor dos séculos X e XI): o pombal
 * na rocha crua, só com os buracos de pouso e uma faixa fina de ocre vermelho (a pintura bizantina era vermelha e geométrica),
 * o lagar escavado (piso de pisa, canal e cuba), a casa de cantaria de um andar e a cisterna de pedra; e a cidade das igrejas
 * com a igreja na chaminé e o mosteiro de pátio talhado na rocha (como Selime, Açıksaray e Çanlı Kilise): o pátio em U aberto
 * para a frente, a fachada do fundo em três registros de arcadas cegas em arco de ferradura, as alas com os estábulos, a fileira
 * de pombais no alto e o respiro da cozinha.
 */
export function tufoCenterParts(P: Prims, era: number, c: TufoColors, o: { patio?: boolean } = {}): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const lit = { glow: 1 };
  const wood = '#6a5038', leaf = '#7f8f46';
  const { chimney, hole, panel } = rockTools(P, add, c.tuff);
  /** Janela ou porta em arco na face +z de um prédio cuja fachada fica em `fz`. */
  const arch = (x: number, y: number, fz: number, w: number, h: number, color: Col, glow = 0) => {
    const extra = glow ? { glow } : {};
    add(P.box(w, h, 0.002, x, y, fz + 0.0006), color, extra);
    add(new THREE.CircleGeometry(w / 2, 8, 0, Math.PI).translate(x, y + h, fz + 0.0016), color, extra);
  };
  /** Parreira: quatro postes, as ripas e a copa de folhas por cima, com os cachos. */
  const vine = (x: number, z: number, w: number, d: number) => {
    const h = 0.05;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) add(P.box(0.003, h, 0.003, x + (sx * w) / 2, 0, z + (sz * d) / 2), wood);
    for (const s of [-1, 1]) add(P.box(w + 0.006, 0.003, 0.003, x, h, z + (s * d) / 2), wood);
    // A copa em três tufos de alturas diferentes, para não ler como uma laje.
    for (let k = 0; k < 3; k++) parts.push(tuft(1, [x + ((k - 1) * (w + 0.008)) / 3, h + 0.005 + 0.002 * (k % 2), z], 41 + k, 1, { color: leaf, s: [w * 0.24, 0.01, d * 0.56], light: [0.76, 1.08] }));
    for (const dx of [-0.3, 0.1, 0.35]) add(P.oct(0.0035).scale(1, 1.4, 1).translate(x + dx * w, h - 0.003, z + d * 0.2), '#5a3a5a');
  };
  /** Fonte de bica (çeşme): o muro de cantaria com o nicho em arco, a bica e o cocho de pedra. Frente em +z. */
  const cesme = (x: number, z: number) => {
    add(P.box(0.05, 0.05, 0.014, x, 0, z), c.wall, { grad: [0.86, 1.04, 0, 0.05] });
    add(P.box(0.056, 0.006, 0.02, x, 0.05, z), c.trim);
    arch(x, 0.014, z + 0.007, 0.022, 0.016, '#b89878');
    add(P.box(0.002, 0.002, 0.008, x, 0.024, z + 0.011), '#8a8a86');
    add(P.box(0.04, 0.012, 0.016, x, 0, z + 0.015), '#bfa88c');
    add(P.box(0.034, 0.002, 0.01, x, 0.0113, z + 0.015), '#5a86a0');
  };
  /** Casa de cantaria de terraço: o cubo de tufo cortado, a faixa de ocre, a porta e as janelas em arco. Frente em +z. */
  const house = (x: number, z: number, W: number, D: number, H: number, floors: number) => {
    add(block(W, H, D, 0.0015, x, 0, z), c.wall, { grad: [0.84, 1.04, 0, H] });
    add(P.box(W + 0.004, 0.006, D + 0.004, x, H, z), c.roof);
    for (const s of [-1, 1]) add(P.box(0.004, 0.008, D + 0.004, x + s * (W / 2), H + 0.006, z), c.roof);
    for (const s of [-1, 1]) add(P.box(W + 0.004, 0.008, 0.004, x, H + 0.006, z + (s * D) / 2), c.roof);
    add(P.box(W + 0.002, 0.004, D + 0.002, x, H - 0.012, z), c.trim);
    const fz = z + D / 2;
    arch(x, 0, fz, 0.02, 0.028, c.door);
    const fh = (H - 0.012) / floors;
    for (let f = 0; f < floors; f++) for (const s of [-1, 1]) arch(x + s * W * 0.3, 0.012 + f * fh + (f ? 0.004 : 0.008), fz, 0.012, 0.014, c.win, 1);
    if (floors > 1) add(P.box(W + 0.002, 0.003, D + 0.002, x, fh + 0.008, z), c.trim);
    return fz;
  };
  /** Tom do tufo, mais claro ou mais escuro (as arcadas cegas são só um tom abaixo da rocha). */
  const shade = (col: Col, f: number) => new THREE.Color(col).multiplyScalar(f);
  /**
   * Vão em arco de ferradura (bizantino): o círculo passa um pouco da meia-volta e a boca se fecha abaixo do diâmetro. Devolve
   * as duas peças (o retângulo e o arco), de largura `w` e altura `h`, de pé em y = 0, voltadas para +z; `put` encosta numa face.
   */
  const horse = (w: number, h: number): THREE.BufferGeometry[] => {
    const r = w / 2, cy = h - r, t0 = 0.5;
    return [
      P.box(2 * r * Math.cos(t0), Math.max(cy, 0.0005), 0.002),
      new THREE.CircleGeometry(r, 8, -t0, Math.PI + 2 * t0).translate(0, cy, 0.0005),
    ];
  };
  const put = (gs: THREE.BufferGeometry[], color: Col, a: number, r: number, y: number, x: number, z: number, extra: Partial<SPart> = {}) => {
    for (const g of gs) add(onFace(g.clone(), a, r, y, x, z), color, extra);
  };
  const flags: [number, number, number, number][] = [];
  if (era <= 0) {
    // Celas de eremitas: três chaminés furadas de celas, a escada de mão e a fogueira de pedras.
    const A = chimney(-0.06, -0.07, 0.07, 0.24, 0.05);
    hole(A, 0, -0.06, -0.07, 0.006, 0.022, 0.03);
    hole(A, 0.5, -0.06, -0.07, 0.085, 0.012, 0.014, 0.8);
    hole(A, -0.4, -0.06, -0.07, 0.11, 0.01, 0.012);
    const B = chimney(0.09, -0.1, 0.05, 0.17, -0.06);
    hole(B, -0.3, 0.09, -0.1, 0.006, 0.016, 0.022);
    hole(B, 0.2, 0.09, -0.1, 0.07, 0.01, 0.012, 0.8);
    chimney(-0.16, 0.03, 0.035, 0.11, 0.08);
    // Escada de mão até a janela alta da chaminé grande.
    // Montada de frente para a janela (a = 0,5) e girada com ela: o pé afastado da rocha, o topo encostado ao lado do vão.
    const la = 0.5, Rt = A(0.09) + 0.0012, Rb = A(0) + 0.03;
    for (const dx of [-0.007, 0.007]) add(P.strut([dx, 0, Rb], [dx, 0.09, Rt], 0.0022).rotateY(la).translate(-0.06, 0, -0.07), wood);
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      add(P.box(0.014, 0.002, 0.002, 0, 0.09 * t, Rb + (Rt - Rb) * t).rotateY(la).translate(-0.06, 0, -0.07), wood);
    }
    // Fogueira de pedras com a brasa e o tripé.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      add(P.jitter(P.ico(0.006, 0), 0.0012, k + 3).translate(0.06 + Math.cos(a) * 0.016, 0.003, 0.08 + Math.sin(a) * 0.016), '#8c8278');
    }
    add(P.oct(0.008).scale(1, 0.6, 1).translate(0.06, 0.004, 0.08), '#e0782e', { glow: 1 });
    for (const s of [-1, 1]) add(P.strut([0.06 + s * 0.022, 0, 0.08], [0.06, 0.04, 0.08], 0.0016), wood);
    // Damasqueiro novo no canto.
    add(P.cyl(0.003, 0.005, 0.04, 6, 0.15, 0, 0.06), wood);
    parts.push(tuft(0.028, [0.15, 0.052, 0.06], 47, 0, { color: leaf, s: [1, 0.8, 1], light: [0.78, 1.1] }));
    return { parts, flags };
  }
  if (era === 1) {
    // Aldeia de tufo: a casa de cantaria encostada na chaminé, com a escada de pedra até o terraço, o forno e a parreira.
    const A = chimney(-0.09, -0.09, 0.075, 0.25, 0.05);
    hole(A, 0, -0.09, -0.09, 0.006, 0.022, 0.03);
    hole(A, 0.35, -0.09, -0.09, 0.1, 0.012, 0.014, 0.8);
    hole(A, -0.5, -0.09, -0.09, 0.07, 0.012, 0.014);
    chimney(0.15, -0.13, 0.042, 0.14, -0.08);
    const fz = house(0.05, -0.05, 0.1, 0.08, 0.07, 1);
    // Escada externa ao longo da parede de +x, até o terraço.
    for (let i = 0; i < 6; i++) add(P.box(0.014, 0.012 * (i + 1), 0.012, 0.107, 0, fz - 0.006 - i * 0.012), c.wall);
    // Forno de barro (tandır) em cúpula, com a boca e a lenha.
    add(lathe([[0.022, 0], [0.021, 0.012], [0.014, 0.026], [0, 0.03]], 10, -0.12, 0.08), '#c99a72', { soft: 60 });
    add(onFace(P.box(0.012, 0.01, 0.004), 0, 0.02, 0.002, -0.12, 0.08), '#e0782e', { glow: 0.6 });
    for (let i = 0; i < 3; i++) add(P.cyl(0.003, 0.003, 0.03, 5).rotateZ(Math.PI / 2).translate(-0.065, 0.003 + i * 0.0055, 0.09 - i * 0.002), wood);
    vine(-0.02, 0.05, 0.07, 0.05);
    flags.push([-0.17, 0, 0, 0.2]);
    return { parts, flags };
  }
  if (era === 2 && o.patio) {
    // Vila dos pombais pelo rigor da época: o pombal na rocha crua, o lagar escavado, a casa de um andar e a cisterna.
    const A = chimney(-0.08, -0.08, 0.095, 0.29, 0.04);
    // O pombal: o plano talhado na rocha (do tom dela), as fileiras de buracos de pouso com a soleira de pedra embaixo e,
    // no alto, uma faixa fina de ocre vermelho (a pintura geométrica dos bizantinos). Sem quadro de cal.
    const PY = 0.1, PH = 0.075, PW = 0.052;
    const pf = panel(A, -0.08, -0.08, PY, PH, PW, shade(c.tuff, 0.96));
    pf.put(P.box(PW, 0.004, 0.003), 0, PY + PH - 0.007, '#9c4a34');
    for (const [y, n, off] of [[PY + 0.008, 5, 0], [PY + 0.026, 4, 0.5], [PY + 0.044, 5, 0]] as const) {
      pf.put(P.box(PW - 0.004, 0.002, 0.005), 0, y - 0.0025, shade(c.tuff, 1.12));
      for (let i = 0; i < n; i++) pf.put(P.box(0.0055, 0.0075, 0.003), -0.02 + ((i + off) * 0.04) / 4, y, HOLE);
    }
    hole(A, 0, -0.08, -0.08, 0.006, 0.024, 0.032);
    hole(A, 0.7, -0.08, -0.08, 0.05, 0.012, 0.014, 0.8);
    hole(A, -0.6, -0.08, -0.08, 0.2, 0.01, 0.012);
    chimney(0.17, -0.13, 0.04, 0.13, -0.07);
    // A casa de cantaria de um andar, ao fundo, à direita.
    house(0.09, -0.07, 0.1, 0.08, 0.075, 1);
    // O lagar escavado: o bloco de tufo com o piso de pisa rebaixado (a borda mais alta em volta), o canal que desce para a cuba
    // de vinho e os cachos de uva em volta.
    const LX = -0.1, LZ = 0.085, wine = '#6a2a3a', grape = '#5a3a6a';
    add(block(0.1, 0.026, 0.075, 0.005, LX, 0, LZ), c.tuff, { soft: 50, grad: [0.84, 1.04, 0, 0.026] });
    for (const s of [-1, 1]) add(P.box(0.1, 0.007, 0.007, LX, 0.026, LZ + s * 0.034), shade(c.tuff, 1.04));
    for (const s of [-1, 1]) add(P.box(0.007, 0.007, 0.062, LX + s * 0.046, 0.026, LZ), shade(c.tuff, 1.04));
    add(P.box(0.085, 0.002, 0.061, LX, 0.0235, LZ), '#b88f68');
    add(P.box(0.012, 0.0045, 0.012, LX + 0.046, 0.0225, LZ + 0.012), '#8a5a44');
    for (let k = 0; k < 7; k++) add(P.oct(0.0035).translate(LX - 0.03 + (k % 4) * 0.014 + (k > 3 ? 0.007 : 0), 0.0275, LZ - 0.014 + (k > 3 ? 0.018 : 0)), grape);
    add(P.strut([LX + 0.052, 0.021, LZ + 0.012], [LX + 0.082, 0.009, LZ + 0.012], 0.0032), shade(c.tuff, 0.82));
    add(lathe([[0.017, 0], [0.019, 0.006], [0.017, 0.013], [0.0135, 0.0132], [0.0135, 0.0105], [0, 0.0105]], 12, LX + 0.092, LZ + 0.012), shade(c.tuff, 1.05), { soft: 50 });
    add(P.cyl(0.0135, 0.0135, 0.001, 12, LX + 0.092, 0.0112, LZ + 0.012), wine);
    for (const [dx, dz] of [[0.058, -0.03], [0.062, -0.022], [-0.054, 0.045]] as const) add(P.oct(0.0035).translate(LX + dx, 0.0035, LZ + dz), grape);
    // A cisterna: a bacia de pedra talhada, de borda grossa, com a água dentro.
    add(lathe([[0.03, 0], [0.032, 0.008], [0.03, 0.017], [0.022, 0.017], [0.022, 0.0125], [0, 0.0125]], 14, 0.1, 0.1), shade(c.tuff, 1.06), { soft: 50 });
    add(P.cyl(0.0225, 0.0225, 0.001, 14, 0.1, 0.0134, 0.1), '#5a86a0');
    // Pombos no chapéu e no ar.
    for (const [x, y, z] of [[-0.08, 0.302, -0.08], [0.03, 0.2, 0.04], [-0.02, 0.24, 0.06]] as const) add(P.oct(0.005).scale(1.5, 0.9, 0.9).translate(x, y, z), '#f2efe8');
    flags.push([0.18, 0, 0.0, 0.2]);
    return { parts, flags };
  }
  if (era === 2) {
    // Vila dos pombais: a rocha grande com a fachada do pombal, o sobrado de arcos e a fonte.
    const A = chimney(-0.07, -0.08, 0.095, 0.29, 0.04);
    // Fachada do pombal pintada na frente: o quadro de cal, as faixas de ocre e as fileiras de buracos.
    const PY = 0.08, PH = 0.06;
    const pf = panel(A, -0.07, -0.08, PY, PH, 0.06, '#efe4d0');
    for (const y of [PY + 0.004, PY + PH - 0.006]) pf.put(P.box(0.06, 0.005, 0.003), 0, y, '#a8442f');
    for (const [y, n] of [[PY + 0.016, 5], [PY + 0.03, 5], [PY + 0.044, 4]] as const) {
      for (let i = 0; i < n; i++) pf.put(P.box(0.005, 0.006, 0.003), -0.02 + (i * 0.04) / (n - 1), y, HOLE);
    }
    hole(A, 0, -0.07, -0.08, 0.006, 0.024, 0.032);
    hole(A, 0.7, -0.07, -0.08, 0.05, 0.012, 0.014, 0.8);
    hole(A, -0.6, -0.07, -0.08, 0.16, 0.01, 0.012);
    chimney(0.16, -0.12, 0.04, 0.13, -0.07);
    const fz = house(0.08, -0.02, 0.1, 0.08, 0.1, 2);
    add(P.box(0.026, 0.004, 0.012, 0.08, 0.044, fz + 0.006), c.roof);
    cesme(-0.1, 0.1);
    // Pombos no chapéu e no ar.
    for (const [x, y, z] of [[-0.07, 0.302, -0.08], [0.03, 0.2, 0.04], [-0.02, 0.24, 0.06]] as const) add(P.oct(0.005).scale(1.5, 0.9, 0.9).translate(x, y, z), '#f2efe8');
    flags.push([0.17, 0, 0.06, 0.2]);
    return { parts, flags };
  }
  if (o.patio) {
    // Cidade das igrejas pelo rigor da época: a igreja escavada na chaminé, à esquerda, e o mosteiro de pátio talhado na rocha.
    const CX = 0.05, FZ = -0.07, FW = 0.2;
    const A = chimney(-0.16, -0.11, 0.075, 0.27, 0.03);
    // Fachada da igreja (a mesma de sempre, em escala menor): o recorte plano, duas colunas, três arcos escuros e o afresco.
    const k = 0.66, GH = 0.07 * k, rc = (A(0) + A(GH)) / 2, gd = 0.006 + A(0) - A(GH), cxm = -0.16, czm = -0.11;
    add(onFace(P.box(0.074 * k, GH, gd), 0, rc - 0.001, 0, cxm, czm), c.tuff, { grad: [0.9, 1.02, 0, GH] });
    add(onFace(prism(2 * gd, gd * 0.8, 0.078 * k, 0, 0, 0, true), 0, rc - 0.001 + gd / 2 - gd, GH, cxm, czm), c.tuff);
    const ff = A(0) + 0.0012;
    for (const dx of [-0.022, 0, 0.022]) put(horse(0.012, 0.03 * k + 0.008), HOLE, 0, ff, 0.004 * k, cxm + dx * k, czm);
    add(onFace(P.box(0.066 * k, 0.008 * k, 0.003), 0, ff + 0.0016, 0.048 * k, cxm, czm), c.fresco);
    add(onFace(P.box(0.003, 0.012 * k, 0.003), 0, ff + 0.0016, 0.058 * k, cxm, czm), c.trim);
    hole(A, 0.6, cxm, czm, 0.12, 0.011, 0.013, 0.8);
    hole(A, -0.5, cxm, czm, 0.14, 0.009, 0.011, 0.8);
    hole(A, 0.1, cxm, czm, 0.18, 0.009, 0.011);

    // O mosteiro. Tudo é rocha de tufo arredondada: o fundo (a fachada do pátio e a cumeeira abaulada) e as duas alas, que
    // deixam entre si o pátio em U aberto para +z.
    const body = (rings: [number, number, number, number][], cx: number, cz: number) => loft(rings.map(([y, rx, rz, p]) => secY(y, rx, rz, 10, p, cx, cz)));
    add(body([[0, 0.15, 0.06, 5], [0.125, 0.15, 0.06, 5], [0.152, 0.146, 0.058, 4.5], [0.174, 0.122, 0.048, 3.4], [0.19, 0.08, 0.034, 2.7], [0.2, 0.034, 0.016, 2.3]], CX, FZ - 0.06), c.tuff, { soft: 50, grad: [0.84, 1.06, 0, 0.2] });
    for (const s of [-1, 1]) add(body([[0, 0.027, 0.122, 4], [0.058, 0.026, 0.12, 4], [0.07, 0.021, 0.108, 3], [0.078, 0.01, 0.07, 2.4]], CX + s * (FW / 2 + 0.025), -0.05), c.tuff, { soft: 50, grad: [0.84, 1.06, 0, 0.08] });
    // Blocos soltos de tufo no pé da rocha (o talude de desmonte), para o maciço não ler como um prédio.
    for (const [x, z, r, sy] of [[-0.105, -0.16, 0.03, 0.8], [0.205, -0.15, 0.032, 0.75], [-0.1, 0.075, 0.017, 0.7], [0.2, 0.078, 0.016, 0.7]] as const)
      add(P.jitter(P.ico(r, 0), r * 0.18, Math.round(x * 100 + z * 1000)).scale(1.2, sy, 1).translate(x, r * sy * 0.4, z), c.tuff, { soft: 50, grad: [0.84, 1.04, 0, r * 2] });
    // Fachada do fundo: três registros de arcadas cegas em ferradura (um tom abaixo da rocha, em relevo), separados por frisos.
    const fz = FZ + 0.0006, pitch = 0.036;
    const blind = (x: number, y0: number, w: number, h: number) => {
      put(horse(w, h), shade(c.tuff, 0.72), 0, fz, y0, x, 0);
    };
    for (let i = 0; i < 5; i++) {
      const x = CX + (i - 2) * pitch;
      if (i === 2) {
        put(horse(0.032, 0.052), shade(c.tuff, 1.07), 0, fz, 0.004, x, 0);
        put(horse(0.026, 0.047), HOLE, 0, fz + 0.0009, 0.004, x, 0);
        add(P.oct(0.0025).translate(x, 0.012, FZ + 0.004), '#ffc46a', { glow: 1 });
      } else blind(x, 0.004, 0.026, 0.044);
      blind(x, 0.066, 0.026, 0.034);
      blind(x, 0.112, 0.022, 0.026);
    }
    for (const [y, th] of [[0.0575, 0.005], [0.1045, 0.005], [0.148, 0.006]] as const) add(P.box(FW - 0.01, th, 0.004, CX, y, FZ + 0.0016), shade(c.tuff, 1.1));
    add(P.box(FW - 0.02, 0.0018, 0.0044, CX, 0.0615, FZ + 0.0016), '#9c4a34');
    // No alto, a fileira de buracos de pombal e o respiro da cozinha (só a boca escura num cano baixo de tufo).
    for (let i = 0; i < 9; i++) add(P.box(0.006, 0.007, 0.004, CX + (i - 4) * 0.018, 0.156, FZ - 0.002), HOLE);
    add(lathe([[0.016, 0], [0.012, 0.012], [0.0105, 0.017], [0.0085, 0.017], [0, 0.015]], 8, CX + 0.07, FZ - 0.07).translate(0, 0.172, 0), c.tuff, { soft: 50 });
    add(P.cyl(0.0085, 0.0085, 0.001, 8, CX + 0.07, 0.1895, FZ - 0.07), HOLE);
    // As alas: portas em ferradura de estábulo (embaixo) nas faces do pátio e na ponta da frente, e janelas no andar de cima.
    for (const s of [-1, 1]) {
      const wx = CX + s * (FW / 2) + (s > 0 ? 0.0006 : -0.0006), a = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      for (const z of [-0.035, 0.015]) {
        put(horse(0.012, 0.02), HOLE, a, 0.0008, 0.004, wx, z);
        put(horse(0.007, 0.01), c.win, a, 0.0008, 0.034, wx, z, { glow: 1 });
      }
      put(horse(0.014, 0.022), HOLE, 0, 0.0725, 0.004, CX + s * (FW / 2 + 0.025), 0);
    }
    // Cisterna no meio do pátio e a parreira encostada na ala da direita.
    add(lathe([[0.022, 0], [0.024, 0.006], [0.022, 0.012], [0.016, 0.012], [0.016, 0.009], [0, 0.009]], 12, CX, 0.035), shade(c.tuff, 1.06), { soft: 50 });
    add(P.cyl(0.0165, 0.0165, 0.001, 12, CX, 0.0098, 0.035), '#5a86a0');
    vine(CX + 0.082, 0.0, 0.045, 0.06);
    flags.push([-0.17, 0, 0.1, 0.22], [0.21, 0, 0.1, 0.22]);
    return { parts, flags };
  }
  // Cidade das igrejas: a igreja escavada na rocha, o casarão de pedra com a cumba e a fonte.
  const A = chimney(-0.07, -0.09, 0.11, 0.3, 0.03);
  // Fachada da igreja escavada: o recorte plano na rocha, duas colunas, três arcos escuros e a faixa de afresco.
  const GY = 0, GH = 0.07, rc = (A(GY) + A(GY + GH)) / 2, gd = 0.006 + A(GY) - A(GY + GH);
  add(onFace(P.box(0.074, GH, gd), 0, rc - 0.001, GY, -0.07, -0.09), c.tuff, { grad: [0.9, 1.02, 0, GH] });
  // A rocha desce em rampa até o alto do corte, em vez de terminar num patamar.
  add(onFace(prism(2 * gd, gd * 0.8, 0.078, 0, 0, 0, true), 0, rc - 0.001 + gd / 2 - gd, GY + GH, -0.07, -0.09), c.tuff);
  const ff = A(GY) + 0.0012;
  for (const dx of [-0.022, 0, 0.022]) {
    add(onFace(P.box(0.014, 0.03, 0.004), 0, ff, GY + 0.004, -0.07 + dx, -0.09), HOLE);
    add(onFace(new THREE.CircleGeometry(0.007, 8, 0, Math.PI), 0, ff + 0.0022, GY + 0.034, -0.07 + dx, -0.09), HOLE);
  }
  for (const dx of [-0.011, 0.011]) add(onFace(P.cyl(0.003, 0.0034, 0.04, 6), 0, ff + 0.003, GY, -0.07 + dx, -0.09), c.tuff);
  add(onFace(P.box(0.066, 0.008, 0.003), 0, ff + 0.0016, GY + 0.048, -0.07, -0.09), c.fresco);
  add(onFace(P.box(0.003, 0.012, 0.003), 0, ff + 0.0016, GY + 0.058, -0.07, -0.09), c.trim);
  add(onFace(P.box(0.009, 0.003, 0.003), 0, ff + 0.0016, GY + 0.0625, -0.07, -0.09), c.trim);
  hole(A, 0.6, -0.07, -0.09, 0.11, 0.012, 0.014, 0.8);
  hole(A, -0.5, -0.07, -0.09, 0.13, 0.01, 0.012, 0.8);
  hole(A, 0.1, -0.07, -0.09, 0.17, 0.01, 0.012);
  chimney(0.17, -0.15, 0.042, 0.15, -0.07);
  // Casarão de pedra de dois andares, com o balcão fechado (cumba) do andar de cima sobre a rua.
  const fz = house(0.1, -0.03, 0.11, 0.09, 0.11, 2);
  add(P.box(0.044, 0.04, 0.02, 0.1, 0.056, fz + 0.01), c.wall, { grad: [0.86, 1.04, 0.056, 0.096] });
  add(P.box(0.05, 0.005, 0.026, 0.1, 0.096, fz + 0.01), c.roof);
  for (let k = 0; k < 3; k++) add(P.strut([0.084 + k * 0.016, 0.044, fz], [0.084 + k * 0.016, 0.056, fz + 0.016], 0.0024), c.trim);
  for (const dx of [-0.012, 0.012]) add(P.box(0.012, 0.02, 0.002, 0.1 + dx, 0.066, fz + 0.0206), c.win, lit);
  cesme(-0.11, 0.1);
  vine(0.05, 0.11, 0.06, 0.04);
  flags.push([-0.18, 0, 0.04, 0.22], [0.18, 0, 0.06, 0.22]);
  return { parts, flags };
}

// ---------------------------------------------------------------- celeiro do cultivo

/**
 * Celeiro do cultivo da Capadócia (`barn.style: 'ahir'`): o depósito escavado num morrote de tufo, como os que guardam a
 * colheita e os bichos até hoje nos vales de Göreme. A frente é um muro de cantaria com a porta de madeira em arco e, em cima,
 * a faixa caiada com os buracos dos pombos (o adubo das vinhas); ao lado, as talhas de barro e o monte de palha. Kit comum (uma
 * instância por lavoura que cresce): faces planas e poucas partes, e o morrote facetado lê como rocha. Frente em +z.
 */
export function ahirGeometry(P: Prims, [tuff, wood, det]: [Col, Col, Col]): THREE.BufferGeometry {
  const MZ = -0.024, FZ = 0.03, FW = 0.068, FH = 0.042, FD = 0.02;
  const cut = new THREE.Color(tuff).multiplyScalar(1.05);
  const parts: KPart[] = [
    // O morrote de tufo, facetado, mais largo que fundo.
    { geo: lathe([[0.046, 0], [0.045, 0.022], [0.038, 0.046], [0.026, 0.064], [0.011, 0.074], [0, 0.077]], 9, 0, 0).scale(1.15, 1, 1).translate(0, 0, MZ), color: tuff, grad: [0.84, 1.06, 0, 0.077] },
    { geo: P.jitter(P.ico(0.014, 0), 0.003, 5).scale(1.2, 0.7, 1).translate(0.05, 0.005, -0.004), color: tuff },
    // O muro da frente, de cantaria, com a beirada de pedra escura.
    { geo: P.box(FW, FH, FD, 0, 0, FZ - FD / 2), color: cut, grad: [0.86, 1.04, 0, FH] },
    { geo: P.box(FW + 0.004, 0.004, FD + 0.003, 0, FH, FZ - FD / 2), color: det },
    // A faixa caiada com os buracos dos pombos.
    { geo: P.box(FW - 0.01, 0.01, 0.002, 0, FH - 0.013, FZ + 0.0006), color: '#f1ead8' },
  ];
  for (let i = 0; i < 5; i++) parts.push({ geo: P.box(0.004, 0.005, 0.002, -0.024 + i * 0.012, FH - 0.0105, FZ + 0.0014), color: HOLE });
  // Porta de madeira em arco, com a verga de pedra, e a janelinha.
  parts.push({ geo: P.box(0.02, 0.018, 0.003, -0.01, 0, FZ + 0.0006), color: wood });
  parts.push({ geo: new THREE.CircleGeometry(0.01, 8, 0, Math.PI).translate(-0.01, 0.018, FZ + 0.0016), color: wood });
  parts.push({ geo: new THREE.RingGeometry(0.01, 0.013, 8, 1, 0, Math.PI).translate(-0.01, 0.018, FZ + 0.0022), color: det });
  parts.push({ geo: P.box(0.0016, 0.024, 0.002, -0.01, 0, FZ + 0.0022), color: det });
  parts.push({ geo: P.box(0.008, 0.008, 0.002, 0.018, 0.016, FZ + 0.0006), color: HOLE });
  // As talhas de barro e o monte de palha ao lado.
  for (const [x, z, h] of [[0.029, FZ + 0.011, 0.018], [0.044, FZ + 0.004, 0.014]] as const) {
    parts.push({ geo: lathe([[0.003, 0], [0.0075, h * 0.45], [0.004, h], [0, h + 0.002]], 6, x, z), color: '#b0613e' });
  }
  parts.push({ geo: P.jitter(P.ico(0.014, 0), 0.002, 9).scale(1.1, 0.75, 1).translate(-0.044, 0.008, FZ + 0.004), color: '#d8c25a' });
  return P.kit(parts);
}
