import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { lathe, sculpt, type SPart } from './escultura';
import { PEAK } from '../relief';

// Kits da Capadócia bizantina (Anatólia, séculos X e XI): as chaminés de fada de tufo com chapéu de basalto (o relevo do
// tema, no pool `peak`), o pombal escavado do segredo, o mosteiro-fortaleza num pico de rocha (a maravilha, como
// Uçhisar) e a fachada escavada. As primitivas vêm do lib.ts por injeção (`Prims`). Convenções do lib: a frente fica em
// +x, o pé em y = 0; `tint = 1` deixa a cor da instância tingir a parte; `glow` acende à noite.

type Col = THREE.ColorRepresentation;

/** Kits esculpidos daqui (material de normais suaves, `reliefSoft`, escolhido em `Lib.material`). */
export const CAP_SCULPTED: ReadonlySet<string> = new Set(['egg:pombal']);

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
