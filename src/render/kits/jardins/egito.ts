import * as THREE from 'three/webgpu';
import { lathe, loft, tube, type V3 } from '../escultura';
import { type Jardim, type V2 } from './oficina';

// Egito do Império Novo (c. 1300 a.C.): o jardim de Nebamun (tanque, lótus, tilápias, patos, fileiras de árvores) diante da casa de adobe
// do tema, com parreira, canteiros em quadrículas de irrigação e muro baixo de ameias arredondadas, como em Amarna.
const CAL = '#f4eedd', SOMBRA = '#e6dcc2', PEDRA = '#efe4c6', AZUL = '#2f5f9e', VERM = '#b4452f', OCRE = '#dca23e', VERDE = '#3f8a6a', MADEIRA = '#8a5a34', TERRA = '#8a6438', FOLHA = '#5f9440';

/** O tanque em T: o braço junto à casa e o pé voltado para a rua. */
const TANQUE: V2[] = [[-0.19, -0.085], [0.19, -0.085], [0.19, 0.055], [0.082, 0.055], [0.082, 0.168], [-0.082, 0.168], [-0.082, 0.055], [-0.19, 0.055]];

export const egito: Jardim = {
  casa: { tipo: 2, s: [1.85, 1.62, 1.7], frente: -0.19 },
  chao: [
    { poly: [[-0.29, -0.31], [0.29, -0.31], [0.385, -0.15], [0.395, 0.03], [0.36, 0.175], [0.25, 0.31], [0.1, 0.365], [-0.1, 0.365], [-0.25, 0.31], [-0.36, 0.175], [-0.395, 0.03], [-0.385, -0.15]], color: '#cdb07a' },
    { poly: [[-0.225, -0.2], [-0.3, -0.215], [-0.375, -0.12], [-0.385, 0.01], [-0.36, 0.13], [-0.33, 0.2], [-0.27, 0.19], [-0.215, 0.11], [-0.232, -0.04]], color: '#7d9a46', relva: true },
    { poly: [[0.225, -0.2], [0.232, -0.04], [0.215, 0.11], [0.27, 0.19], [0.33, 0.2], [0.36, 0.13], [0.385, 0.01], [0.375, -0.12], [0.3, -0.215]], color: '#7d9a46', relva: true },
    { poly: [[-0.218, -0.14], [0.218, -0.14], [0.218, 0.088], [0.115, 0.092], [0.115, 0.195], [-0.115, 0.195], [-0.115, 0.092], [-0.218, 0.088]], color: '#dfcfa4' },
  ],
  agua: [{ poly: TANQUE, y: 0.007, fundo: '#2f7a78', fundura: 0.026 }],
  plantas: [
    ['tree:palm', -0.318, -0.14, 0.66, '#5f8f3c'], ['tree:palm', 0.318, -0.14, 0.66, '#5f8f3c'],
    ['tree:palm', -0.335, 0.125, 0.56, '#6ea044'], ['tree:palm', 0.335, 0.125, 0.56, '#6ea044'],
    ['tree:round', 0.322, -0.012, 0.52, '#527c38'], ['tree:round', -0.245, -0.215, 0.5, '#5f8a3f'], ['tree:round', 0.245, -0.215, 0.5, '#5f8a3f'],
    ['bush', -0.3, 0.185, 0.62, '#6f9a48'], ['bush', 0.3, 0.185, 0.62, '#6f9a48'], ['flower', -0.268, 0.215, 0.9, '#d8432e'], ['flower', 0.268, 0.215, 0.9, '#f4d35a'],
    ['lily', -0.135, -0.045, 0.66, '#5aa070', 0.002], ['lily', 0.14, 0.012, 0.56, '#5aa070', 0.002], ['lily', 0.035, 0.11, 0.5, '#66aa78', 0.002],
    ['reed', -0.214, 0.075, 0.55, '#ffffff'], ['reed', -0.11, 0.12, 0.52, '#ffffff'], ['reed', 0.214, 0.072, 0.55, '#ffffff'], ['reed', 0.112, 0.112, 0.48, '#ffffff'],
  ],
  peixes: { x: 0, z: -0.012, r: 0.062, cores: ['#c9d4da', '#ee8a3a', '#aebfc8', '#f2a44c', '#dfe6e8'] },
  gente: [['folk:plain', -0.105, -0.122, -1.4], ['folk:plain', 0.232, 0.052, 3.1]],
  kit: (o) => {
    const { P, far } = o;
    const anel = (hw: number, hd: number, y: number, z: number): V3[] => [[hw, y, z - hd], [hw, y, z + hd], [-hw, y, z + hd], [-hw, y, z - hd]];
    /** Cornija em gola: o toro roliço, a curva côncava que abre para fora e a laje; as folhas pintadas na face. */
    const cornija = (w: number, d: number, y: number, z: number, k = 1) => {
      const perfil: V2[] = far ? [[0, 0], [0.002, 0.012], [0.011, 0.021], [0.011, 0.025]] : [[0, 0], [0.004, 0.002], [0.004, 0.005], [0.001, 0.007], [0.002, 0.012], [0.005, 0.017], [0.011, 0.021], [0.011, 0.025]];
      o.add(loft(perfil.map(([s, h]) => anel(w / 2 + s * k, d / 2 + s * k, y + h * k, z))), CAL);
      if (far) return;
      const n = Math.round(w / 0.022);
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w, c = [AZUL, OCRE, VERM, OCRE][i % 4];
        // Só a face da folha: uma fita colada na curva.
        const v: number[] = [], p = (dx: number, j: number) => [x + dx, y + perfil[j][1] * k, z + d / 2 + perfil[j][0] * k + 0.0009];
        for (const j of [3, 4, 5]) v.push(...p(-0.0045, j), ...p(0.0045, j), ...p(0.0045, j + 1), ...p(-0.0045, j), ...p(0.0045, j + 1), ...p(-0.0045, j + 1));
        o.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), c);
      }
      o.box(w + 0.008 * k, 0.0026, 0.0018, 0, y + 0.0022 * k, z + d / 2 + 0.0042 * k, OCRE);
    };

    // A guia do tanque em pedra clara e os degraus que descem para a água no pé do T.
    o.correr(TANQUE, o.seco(0.02, 0, 0.0175, 0.004), PEDRA, {}, true);
    for (let k = 0; k < 3; k++) o.box(0.072, 0.0165 - k * 0.0034, 0.0125, 0, 0, 0.152 - k * 0.0124, o.tone(PEDRA, 0.94 - k * 0.07));
    if (!far) o.correr(TANQUE, [[-0.0125, 0.0125], [-0.0095, 0.0125], [-0.0095, 0.0145], [-0.0125, 0.0145]], AZUL, {}, true);
    // Lótus azul aberto, sobre a folha redonda.
    for (const [x, z, k] of [[-0.152, 0.012, 1], [0.118, -0.048, 0.92], [-0.03, 0.082, 0.85], [0.165, 0.03, 0.7]]) {
      o.add(P.cyl(0.015 * k, 0.015 * k, 0.0016, far ? 5 : 6, x + 0.006, 0.0075, z + 0.004), '#3f8a52');
      o.add(P.cyl(0.0034 * k, 0.0022 * k, 0.006, 5, x, 0.008, z), '#f2cc4a');
      if (far) o.add(P.oct(0.01 * k).translate(x, 0.014, z), '#8fb0ee');
      else for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        o.add(tube([[x + c * 0.002, 0.01, z + s * 0.002], [x + c * 0.012 * k, 0.015, z + s * 0.012 * k], [x + c * 0.016 * k, 0.024 * k + 0.001, z + s * 0.016 * k]], 0.0046 * k, 0.0006, 3), i % 2 ? '#5f86e8' : '#93aef6');
      }
    }
    // Dois patos do Nilo nadando: peito claro, pescoço erguido, cabeça castanha e cauda em ponta.
    for (const [x, z, a] of [[-0.098, 0.022, 0.45], [-0.062, 0.042, 0.15]]) o.em(x, z, a, () => {
      o.add(P.ico(1, far ? 0 : 1).scale(0.0125, 0.0062, 0.0075).translate(0, 0.0105, 0), '#a9825a', far ? {} : { soft: 60 });
      o.add(P.ico(1, 0).scale(0.0062, 0.0052, 0.006).translate(0.0072, 0.0118, 0), '#e8dcc0');
      o.add(tube([[0.008, 0.013, 0], [0.012, 0.022, 0]], 0.0028, 0.0024, 3), '#8a5a34');
      o.add(P.ico(0.0044, 0).translate(0.0132, 0.0235, 0), '#6a3f24');
      o.add(tube([[0.016, 0.0232, 0], [0.0215, 0.022, 0]], 0.0018, 0.0007, 3), '#e8a02c');
      o.add(tube([[-0.008, 0.0115, 0], [-0.019, 0.017, 0]], 0.0042, 0.0005, 3), '#5e4630');
    });

    // Quadrículas de irrigação na frente: camalhões de terra, alface, papoulas e centáureas.
    for (const s of [1, -1]) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = s * (0.12 + i * 0.056), z = 0.212 + j * 0.056, q = (i + j + (s > 0 ? 1 : 0)) % 3;
      if (Math.hypot(x, z) > 0.33) continue;
      o.box(0.046, 0.0045, 0.046, x, 0, z, '#6a4a2c');
      if (!far) for (const [w, d, dx, dz] of [[0.05, 0.005, 0, 0.024], [0.05, 0.005, 0, -0.024], [0.005, 0.043, 0.024, 0], [0.005, 0.043, -0.024, 0]]) o.box(w, 0.008, d, x + dx, 0, z + dz, TERRA);
      o.grade(x, z, 0.038, 0.038, 2, 2).forEach(([px, pz], k) => { if (q === 0) o.roseta(px, pz, 0.0105, k % 2 ? '#86b848' : '#9cc85a', { y: 0.004, s: k, fecha: 0.9, cor2: '#b8d878' }); });
      if (q) o.flores(o.grade(x, z, 0.04, 0.04, 3, 3), 0.019, 0.0088, [q === 1 ? '#e0402a' : '#4a6ad0'], FOLHA, 0.004, 'aberta', q === 1 ? '#2a1c18' : '#c8d4f8');
    }

    // Parreira sobre colunetas de madeira pintada, com os cachos pendurados.
    for (const x of [-0.288, -0.228]) for (const z of [-0.075, -0.012, 0.051]) {
      o.add(P.cyl(0.0042, 0.0052, 0.074, far ? 4 : 6, x, 0, z), x > -0.25 ? '#c8863e' : MADEIRA);
      if (!far && x > -0.25) o.add(P.cyl(0.0064, 0.0048, 0.007, 6, x, 0.069, z), VERDE);
    }
    for (const x of [-0.288, -0.228]) o.box(0.0055, 0.0055, 0.148, x, 0.076, -0.012, MADEIRA);
    for (let k = 0; k < 6; k++) o.box(0.082, 0.004, 0.0045, -0.258, 0.081, -0.078 + k * 0.026, MADEIRA);
    for (const [k, x] of [-0.284, -0.258, -0.232].entries()) o.trepadeira([[x, 0.088, -0.074], [x + 0.004, 0.09, -0.012], [x, 0.088, 0.05]], 0.0155, 0.02, k % 2 ? '#76a446' : FOLHA, null, k + 2);
    for (const z of [-0.075, 0.051]) o.trepadeira([[-0.29, 0.004, z], [-0.293, 0.045, z + 0.002], [-0.284, 0.08, z]], 0.0085, 0.017, FOLHA, null, 7);
    if (!far) for (let k = 0; k < 6; k++) {
      const x = -0.29 + (k % 4) * 0.022, z = -0.066 + k * 0.0125;
      o.add(lathe([[0, 0.058], [0.0036, 0.066], [0.0056, 0.073], [0, 0.076]], 5, x, z), k % 3 ? '#5a2f6e' : '#7a3a78');
    }

    // Capela de jardim com a gola e a mesa de oferendas: pães, figos e um ramo de lótus.
    o.em(0.262, -0.082, -Math.PI / 2, () => {
      o.box(0.05, 0.008, 0.04, 0, 0, 0, PEDRA);
      o.box(0.038, 0.048, 0.022, 0, 0.008, -0.006, CAL);
      o.placa(0.02, 0.036, 0, 0.01, 0.0058, '#6a3a22');
      o.add(P.cyl(0.0035, 0.005, 0.02, 5, 0, 0.012, 0.0085), OCRE);
      o.add(P.cyl(0.0062, 0.0062, 0.002, 8, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0.039, 0.007), '#f4b83a');
      cornija(0.038, 0.022, 0.054, -0.006, 0.55);
    });
    o.em(0.256, 0.008, 0, () => {
      o.add(lathe([[0.008, 0], [0.004, 0.01], [0.004, 0.019], [0.017, 0.022], [0.017, 0.026], [0, 0.0255]], far ? 6 : 10), PEDRA);
      for (const [x, z, c] of [[-0.007, 0.003, '#c98a42'], [0.006, 0.006, '#d9a256'], [0.001, -0.007, '#7a3a5a'], [0.009, -0.004, '#8aa844']] as const) o.add(P.ico(0.0052, 0).translate(x, 0.029, z), c);
    });

    // Muro caiado baixo com ameias redondas, só nos lados e no fundo, e os dois cantos da frente.
    const muros: V2[][] = [[[-0.355, 0.172], [-0.392, 0.02], [-0.382, -0.14], [-0.287, -0.307], [-0.2, -0.307]], [[0.2, -0.307], [0.287, -0.307], [0.382, -0.14], [0.392, 0.02], [0.355, 0.172]], [[0.338, 0.205], [0.262, 0.298]], [[-0.262, 0.298], [-0.338, 0.205]]];
    for (const m of muros) {
      o.muro(m, 0.014, far ? 0.029 : 0.021, SOMBRA);
      for (let k = 0; !far && k + 1 < m.length; k++) {
        const [ax, az] = m[k], [bx, bz] = m[k + 1], L = Math.hypot(bx - ax, bz - az), q = Math.round(L / 0.031), ux = (bx - ax) / L, uz = (bz - az) / L;
        for (let i = 0; i < q; i++) {
          const x = ax + ux * L * ((i + 0.5) / q), z = az + uz * L * ((i + 0.5) / q), arco: V2[] = [[-0.0105, 0], [-0.0068, 0.0072], [0, 0.0095], [0.0068, 0.0072], [0.0105, 0]];
          o.add(loft([-0.0072, 0.0072].map((e) => arco.map(([s, h]) => [x + ux * s - uz * e, 0.0205 + h, z + uz * s + ux * e] as V3))), CAL);
        }
      }
    }
    o.passos([[0.004, 0.205], [-0.005, 0.245], [0.003, 0.287], [-0.002, 0.33]], 0.021, '#e2d3ac');

    // Touceiras de papiro (o caule nu e o penacho aberto) nos cantos do tanque e fileiras de flores ao longo das margens.
    for (const [x, z] of [[-0.214, 0.084], [0.214, 0.084], [-0.112, 0.132], [0.112, 0.132]]) for (let k = 0; k < (far ? 2 : 5); k++) {
      const a = k * 2.4 + x * 9, h = 0.06 - k * 0.006, px = x + Math.cos(a) * 0.014, pz = z + Math.sin(a) * 0.012;
      o.galho([[x, 0, z], [px, h, pz]], 0.0013, 0.0009, '#5e8a3a');
      // O penacho: raios finos que abrem em bola e pendem nas pontas.
      o.touceira(px, pz, 0.0175, 15, k % 2 ? '#8fb44c' : '#b4c862', { y: h - 0.002, w: 0.0011, alto: 0.62, raio: 0.001, s: k + 1, dobras: 2 });
    }
    for (const s of [1, -1]) o.flores(Array.from({ length: 7 }, (_, k) => [s * (0.228 + (k % 2) * 0.012), -0.052 + k * 0.026] as V2), 0.022, 0.0098, ['#d8432e', '#f4f0e2', '#4a6ad0']);
    // Mandrágoras, malvas e capim ao pé dos muros; a hena em moita florida.
    for (const [x, z, r, s] of [[-0.325, 0.02, 0.022, 1], [0.35, 0.06, 0.022, 2], [-0.34, -0.12, 0.02, 3], [0.345, -0.16, 0.021, 4]] as const) { o.roseta(x, z, r, '#4f8a42', { s, n: 10, fecha: 0.5, cor2: '#6aa04c' }); for (let k = 0; k < 3; k++) o.fruta([x + Math.cos(k * 2.1 + s) * 0.006, 0.011, z + Math.sin(k * 2.1 + s) * 0.006], 0.0036, '#f2b03a'); }
    for (const s of [1, -1]) o.arbusto(s * 0.345, 0, -0.045, 0.026, '#6f9a48', { corFlor: s > 0 ? '#f6ecd0' : '#e88a9a', s: 4 + s, flores: 20, tam: 0.2 });
    o.beirada([[-0.1, 0.35], [0.1, 0.35], [-0.29, 0.25], [0.29, 0.25], [-0.36, 0.08], [0.365, 0.12], [-0.2, 0.17], [0.2, 0.17]], 0.02, '#8fa84a', ['#f4f0e2', '#d8432e']);
    for (const [x, z] of [[0.058, 0.196], [-0.058, 0.196]]) o.add(lathe([[0.007, 0], [0.012, 0.012], [0.011, 0.022], [0.005, 0.027], [0.007, 0.031], [0, 0.03]], far ? 6 : 10, x, z), '#b8683c', far ? {} : { soft: 60 });
  },
};
