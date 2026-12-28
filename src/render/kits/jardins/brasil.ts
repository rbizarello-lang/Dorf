import * as THREE from 'three/webgpu';
import { curve, lathe, loft, tube, type V3 } from '../escultura';
import { type Jardim, type Oficina, type V2 } from './oficina';

// Minas, século XVIII, na frente do sobrado do tema: o tanque mistilíneo de pedra-sabão com o chafariz de espaldar (volutas, carranca,
// pinhas e cruz), como os chafarizes de Ouro Preto e Tiradentes. Jabuticabeira, bananeiras, samambaias, helicônias, buganvília no
// caramanchão, canteiros de mureta e o pé de moleque. Sem palmeira-imperial (é do XIX).
const CAL = '#f8f3e6', OCRE = '#d8a437', MADEIRA = '#6a4a34', TELHA = '#b5542f', SABAO = '#93a199', SABAO_C = '#aab7ad', PEDRA = '#a39a8a', FOLHA = '#4e8a36';

/** Metade direita do tanque (do fundo à frente); a esquerda é o espelho. */
const MEIO: V2[] = [[0.06, -0.045], [0.072, -0.026], [0.092, -0.016], [0.122, -0.016], [0.15, 0.004], [0.167, 0.038], [0.168, 0.078], [0.155, 0.11], [0.127, 0.128], [0.1, 0.128], [0.085, 0.138], [0.078, 0.158], [0.057, 0.178], [0.03, 0.19]];
const TANQUE: V2[] = [...MEIO, [0, 0.194], ...MEIO.map(([x, z]) => [-x, z] as V2).reverse()];
const dentro = (k: number): V2[] => TANQUE.map(([x, z]) => [x * k, 0.075 + (z - 0.075) * k]);

/** Moita solta com a base em `y`, com as flores ou os frutos salpicados. */
const tufo = (o: Oficina, x: number, y: number, z: number, r: number, cor: string, flor?: string, s = 1) => o.arbusto(x, y - r * 0.7, z, r, cor, { corFlor: flor ?? null, s: Math.round(s), n: 3, flores: 15, tam: 0.24 });

export const brasil: Jardim = {
  casa: { tipo: 0, s: [1.72, 1.62, 1.62], frente: -0.195 },
  chao: [
    { poly: [[0.42, 0.03], [0.39, 0.19], [0.29, 0.31], [0.14, 0.4], [-0.05, 0.39], [-0.19, 0.37], [-0.32, 0.27], [-0.41, 0.09], [-0.4, -0.12], [-0.31, -0.28], [-0.17, -0.38], [0.02, -0.4], [0.2, -0.36], [0.34, -0.26], [0.41, -0.11]], color: '#86a04a', relva: true },
    { poly: [[0.2, -0.16], [0.215, 0.06], [0.19, 0.19], [0.075, 0.25], [0.055, 0.395], [-0.055, 0.395], [-0.07, 0.25], [-0.19, 0.2], [-0.22, 0.05], [-0.2, -0.16], [0, -0.19]], color: '#b39a76' },
  ],
  agua: [{ poly: dentro(0.95), y: 0.01, fundo: '#3f6e66', fundura: 0.026 }],
  plantas: [
    ['tree:buriti', 0.235, -0.335, 0.7, '#5f9a40'], ['tree:palm', -0.235, -0.335, 0.85, '#4f8a3a'],
    ['tree:orange', -0.31, 0.175, 0.66, '#2f6a34'], ['tree:orange', 0.355, -0.1, 0.58, '#3a7a3c'],
    ['lily', -0.095, 0.11, 0.85, '#6f9a55', 0.011], ['lily', -0.065, 0.14, 0.6, '#7aa35c', 0.011], ['lily', 0.105, 0.07, 0.75, '#6f9a55', 0.011], ['lily', 0.085, 0.035, 0.55, '#7aa35c', 0.011],
    ['flower', -0.15, 0.27, 0.8, '#f2c12e'], ['flower', 0.15, 0.28, 0.8, '#ffffff'], ['flower', 0.27, 0.225, 0.8, '#c58ad0'],
  ],
  peixes: { x: 0, z: 0.085, r: 0.055, cores: ['#f2902a', '#e8c23a', '#c9512b'] },
  gente: [['folk:plain', -0.2, 0.055, 1.6]],
  kit: (o) => {
    const { P, far } = o;
    // Tanque mistilíneo de pedra-sabão, com o rodapé e a borda moldurada.
    o.correr(dentro(1.02).filter((_, k) => !far || k % 2 === 0), far ? o.seco(0.023, 0, 0.025) : [[-0.011, 0], [0.01, 0], [0.008, 0.016], [0.013, 0.019], [0.013, 0.025], [-0.011, 0.025], [-0.008, 0.015]], SABAO, { grad: [0.72, 1.12, 0, 0.025] }, true);

    // Chafariz: o espaldar recortado, as pilastras com pinhas, as volutas, a cruz e a carranca.
    const CZ = -0.06;
    const chapa = (pts: V2[], z0: number, z1: number, color: string) => o.add(loft([z0, z1].map((z) => pts.map(([x, y]) => [x, y, z] as V3))), color, { grad: [0.78, 1.14, 0, 0.13] });
    chapa([[-0.047, 0], [0.047, 0], [0.047, 0.076], [0.038, 0.082], [0.024, 0.09], [0.02, 0.108], [0.009, 0.119], [-0.009, 0.119], [-0.02, 0.108], [-0.024, 0.09], [-0.038, 0.082], [-0.047, 0.076]], CZ - 0.011, CZ + 0.008, SABAO);
    chapa([[-0.031, 0.026], [0.031, 0.026], [0.031, 0.07], [0.018, 0.081], [0, 0.086], [-0.018, 0.081], [-0.031, 0.07]], CZ + 0.008, CZ + 0.011, '#c3cbbd');
    for (const s of [1, -1]) {
      o.box(0.017, 0.074, 0.025, s * 0.055, 0, CZ - 0.001, SABAO_C);
      o.box(0.023, 0.007, 0.031, s * 0.055, 0.074, CZ - 0.001, SABAO);
      o.add(lathe([[0.004, 0.081], [0.0095, 0.09], [0.007, 0.099], [0, 0.109]], far ? 5 : 7, s * 0.055, CZ - 0.001), SABAO_C);
      // Voluta: o rolo que desce do frontão até a pilastra.
      o.add(tube(curve([[s * 0.017, 0.111, CZ + 0.008], [s * 0.028, 0.091, CZ + 0.008], [s * 0.048, 0.084, CZ + 0.008], [s * 0.052, 0.095, CZ + 0.008], [s * 0.042, 0.096, CZ + 0.008], [s * 0.043, 0.09, CZ + 0.008]], far ? 5 : 10), 0.0046, 0.0028, far ? 3 : 4), '#c3cbbd');
    }
    o.box(0.007, 0.033, 0.007, 0, 0.117, CZ, '#c3cbbd');
    o.box(0.022, 0.007, 0.007, 0, 0.134, CZ, '#c3cbbd');
    // Carranca: a cara, a juba de folhas, os olhos e a boca que jorra.
    o.add(P.ico(1, 0).scale(0.018, 0.02, 0.011).translate(0, 0.054, CZ + 0.012), '#b7b3a0', { soft: 50 });
    if (!far) {
      for (let k = 0; k < 7; k++) { const a = -0.3 + (k / 6) * (Math.PI + 0.6); o.add(P.oct(0.007).translate(Math.cos(a) * 0.019, 0.056 + Math.sin(a) * 0.019, CZ + 0.013), SABAO_C); }
      for (const s of [1, -1]) o.add(P.oct(0.0034).translate(s * 0.0065, 0.06, CZ + 0.0215), '#3c423e');
      o.add(P.oct(0.0045).translate(0, 0.053, CZ + 0.023), '#cfcbb8');
      o.box(0.009, 0.004, 0.003, 0, 0.043, CZ + 0.0205, '#2c302e');
    }
    o.fio([0, 0.045, CZ + 0.022], [0, 0.011, 0.012], 0.0028, 0.01);
    for (const s of [1, -1]) {
      o.add(P.oct(0.006).translate(s * 0.055, 0.047, CZ + 0.014), '#5a5f58');
      o.fio([s * 0.055, 0.047, CZ + 0.015], [s * 0.066, 0.011, 0.014], 0.0018, 0.008);
    }

    // Pé de moleque: seixos redondos no caminho da rua e em volta do tanque.
    const seixo = (x: number, z: number, k: number) => o.add(P.oct(1).rotateY(k * 1.3).scale(0.0095 + o.jit(k) * 0.004, 0.0042, 0.008 + o.jit(k + 3) * 0.004).translate(x, 0.0045, z), ['#8d857a', '#a8998a', '#756e68', '#b3a795'][k % 4]);
    for (let k = 0; k < (far ? 0 : 45); k++) seixo(((k % 5) - 2) * 0.0175 + (o.jit(k) - 0.5) * 0.007 + (Math.floor(k / 5) % 2) * 0.008 - 0.004, 0.228 + Math.floor(k / 5) * 0.0172, k);
    if (!far) for (let k = 0; k < 10; k++) seixo((k % 2 ? 1 : -1) * (0.19 + o.jit(k + 9) * 0.014), -0.11 + Math.floor(k / 2) * 0.06, k + 60);

    // Canteiros de mureta de pedra, dos dois lados da entrada.
    for (const s of [1, -1]) {
      const canteiro: V2[] = [[s * 0.082, 0.268], [s * 0.2, 0.222], [s * 0.235, 0.268], [s * 0.093, 0.348]];
      o.muro(canteiro, 0.012, 0.019, PEDRA, SABAO_C, true);
      o.laje(canteiro, 0, 0.012, '#55632f');
      for (const [x, z, r, c] of [[0.11, 0.297, 0.017, '#4f8a3a'], [0.19, 0.254, 0.017, '#3f7a3a']] as const) tufo(o, s * x, 0.019, z, r, c, undefined, x * 40);
      o.flores([[0.128, 0.284], [0.14, 0.296], [0.146, 0.27], [0.158, 0.282], [0.17, 0.262], [0.176, 0.276], [0.098, 0.315], [0.212, 0.263]].map(([x, z]) => [s * x, z] as V2), 0.024, 0.0092, s > 0 ? ['#f2c12e', '#f2c12e', '#ffffff'] : ['#e05a8a', '#ffffff', '#c58ad0'], '#4f8a3a', 0.01);
    }

    // Jabuticabeira: troncos claros e lisos cobertos de frutos pretos, copa miúda e fechada.
    o.em(0.305, 0.105, 0, () => {
      const galhos: V3[][] = [[[0, 0, 0], [-0.008, 0.05, 0.004], [-0.04, 0.085, 0.012], [-0.05, 0.125, 0.016]], [[0.004, 0, 0], [0.006, 0.06, -0.004], [0.002, 0.11, -0.012], [0.005, 0.15, -0.012]], [[0.002, 0.01, 0.004], [0.022, 0.05, 0.018], [0.032, 0.09, 0.026], [0.05, 0.12, 0.028]]];
      galhos.forEach((g, i) => {
        const c = curve(g, far ? 3 : 6);
        o.add(tube(c, 0.0095, 0.0045, far ? 3 : 5), '#b39b7c', { soft: 75 });
        if (!far) for (let k = 0; k < 10; k++) {
          const u = 0.6 + (k / 10) * (c.length - 2.6), j = Math.floor(u), t = u - j, a = k * 2.4 + i, r = 0.0095 - (u / c.length) * 0.004;
          o.add(P.oct(0.0046).translate(c[j][0] + (c[j + 1][0] - c[j][0]) * t + Math.cos(a) * r, c[j][1] + (c[j + 1][1] - c[j][1]) * t, c[j][2] + (c[j + 1][2] - c[j][2]) * t + Math.sin(a) * r), '#24121e');
        }
      });
      for (const [x, y, z, r, s] of [[-0.042, 0.13, 0.014, 0.036, 1], [-0.016, 0.152, 0.004, 0.036, 5], [0.008, 0.166, -0.014, 0.033, 2], [0.026, 0.142, -0.004, 0.036, 6], [0.04, 0.126, 0.024, 0.033, 3], [-0.004, 0.134, 0.026, 0.034, 4], [-0.026, 0.144, -0.018, 0.031, 7]] as const) tufo(o, x, y, z, r, s % 2 ? '#3a6c32' : '#32632d', undefined, s);
    });

    // Bananeiras aos lados do solar.
    for (const [x, z, h, s] of [[-0.25, -0.188, 0.09, 1], [-0.248, -0.243, 0.13, 2], [0.246, -0.232, 0.12, 3], [0.276, -0.18, 0.07, 4]] as const) {
      o.add(tube([[x, 0, z], [x + 0.004, h * 0.55, z], [x + 0.002, h, z]], 0.0105, 0.006, far ? 4 : 6), '#8fa35a', { grad: [0.6, 1.1, 0, h] });
      for (let k = 0; k < (far ? 4 : 5); k++) o.folhao([x, h - 0.008 - (k % 3) * 0.008, z], s + k * 1.26, 0.08 + (k % 2) * 0.016, 0.021, k % 2 ? '#62a03c' : FOLHA, k % 3 === 0 ? 0.95 : 0.55);
      if (s === 2 && !far) {
        o.add(tube([[x, h - 0.01, z], [x + 0.022, h - 0.012, z + 0.018], [x + 0.028, h - 0.04, z + 0.022]], 0.0022, 0.0022, 4), '#6f7f3a');
        for (let k = 0; k < 6; k++) o.add(P.oct(0.006).scale(0.7, 1.3, 0.7).translate(x + 0.026 + Math.cos(k * 2.4) * 0.007, h - 0.028 - k * 0.0022, z + 0.02 + Math.sin(k * 2.4) * 0.007), '#d8c43a');
        o.add(P.cone(0.007, -0.016, 5).translate(x + 0.028, h - 0.046, z + 0.022), '#7a2a4a');
      }
    }

    // Helicônias: folhas em pé e a haste de brácteas vermelhas em zigue-zague.
    for (const [x, z, s] of [[0.235, -0.045, 1], [-0.245, -0.075, 2], [0.27, 0.19, 3]] as const) {
      for (let k = 0; k < (far ? 2 : 4); k++) o.folhao([x, 0, z], s + k * 1.4, 0.052, 0.011, k % 2 ? '#3f7a3a' : '#57933c', 1.15);
      for (const [dx, h] of (far ? [[0.008, 0.082]] : [[0.008, 0.082], [-0.014, 0.062]])) {
        o.ripa([x, 0, z], [x + dx, h, z + 0.006], 0.0024, '#4f7a3a');
        for (let k = 0; k < 4; k++) { const d = k % 2 ? 1 : -1, y = h - 0.03 + k * 0.01; o.add(tube([[x + dx, y, z + 0.006], [x + dx + d * 0.018, y + 0.01, z + 0.009]], 0.0052, 0.0006, 4), k === 3 ? '#e8742a' : '#d6282c'); }
      }
    }

    // Samambaias em tufos, ao pé da casa e do tanque.
    for (const [x, z, r, s] of [[-0.215, -0.145, 0.044, 1], [0.215, -0.145, 0.046, 2], [0.198, 0.145, 0.036, 3], [-0.2, 0.135, 0.038, 4], [-0.095, -0.075, 0.032, 5]] as const)
      o.feto(x, z, r * 1.05, s % 2 ? '#5f9e3e' : '#47853a', { y: 0.003, s, n: 9 });
    // Costela-de-adão, agapantos azuis, manacá e a forração que cobre a terra entre as pedras.
    for (const [x, z, r, s] of [[-0.265, 0.075, 0.034, 1], [0.232, 0.09, 0.03, 2], [0.205, -0.115, 0.027, 3], [-0.18, -0.115, 0.024, 4]] as const) o.roseta(x, z, r, s % 2 ? '#2f7a40' : '#3f8a44', { s, n: 11, fecha: 0.75, cor2: '#5aa04a' });
    for (const [x, z, h, s] of [[-0.225, 0.2, 0.04, 1], [-0.24, 0.22, 0.036, 2], [0.232, 0.2, 0.038, 3], [-0.275, 0.225, 0.034, 4]] as const) { o.touceira(x, z, h * 0.8, 9, '#4f8f3e', { w: 0.003, alto: 0.6, s }); o.galho([[x, 0, z], [x + 0.002, h, z + 0.002]], 0.0012, 0.001, '#5a9a44'); o.bola(x + 0.002, h, z + 0.002, 0.0085, s % 2 ? '#5a74d8' : '#eef0fa', s); }
    o.arbusto(-0.345, 0, -0.09, 0.034, '#3f7a38', { corFlor: '#9a6ad0', s: 5, flores: 26, tam: 0.2 });
    o.arbusto(0.325, 0, 0.215, 0.028, '#4a8238', { corFlor: '#f2f0fa', s: 6, flores: 20, tam: 0.22 });
    o.beirada([[-0.3, 0.12], [-0.33, 0.06], [0.24, 0.02], [0.33, 0.03], [0.3, 0.275], [-0.29, 0.265], [0.07, 0.262], [-0.085, 0.262], [-0.24, 0.0]], 0.018, '#6f9f3e', ['#f2c12e', '#ffffff']);

    // Caramanchão com a buganvília, e a arara na travessa.
    o.em(-0.318, 0.005, 0.12, () => {
      for (const sx of [1, -1]) for (const sz of [1, -1]) o.box(0.007, 0.108, 0.007, sx * 0.032, 0, sz * 0.06, MADEIRA);
      for (const sx of [1, -1]) o.box(0.008, 0.007, 0.15, sx * 0.032, 0.108, 0, MADEIRA);
      for (let k = 0; k < (far ? 3 : 6); k++) o.box(0.092, 0.005, 0.006, 0, 0.115, (k / (far ? 2 : 5) - 0.5) * 0.13, '#80593c');
      o.add(tube(curve([[-0.034, 0, -0.064], [-0.04, 0.05, -0.05], [-0.028, 0.09, -0.066], [-0.02, 0.122, -0.05]], 7), 0.006, 0.003, 4), '#5a3b2a');
      for (const [x, y, z, r, s] of [[-0.016, 0.124, -0.048, 0.028, 1], [0.022, 0.126, -0.03, 0.022, 2], [-0.022, 0.124, -0.006, 0.026, 3], [0.008, 0.122, -0.064, 0.022, 4], [-0.034, 0.104, -0.056, 0.022, 5], [-0.038, 0.072, -0.064, 0.017, 6], [-0.036, 0.04, -0.058, 0.015, 7], [0.02, 0.124, 0.004, 0.018, 8], [0.036, 0.098, 0.058, 0.014, 10]] as const) tufo(o, x, y, z, r, s % 3 ? '#cc2d80' : '#4f8a3a', s % 2 ? '#f46cb4' : '#e0408f', s);
      // Arara-canga: vermelha, asa amarela e azul, cauda longa.
      const A = (g: THREE.BufferGeometry, c: string) => o.add(g.translate(0.012, 0.121, 0.064), c);
      A(P.ico(1, 0).scale(0.01, 0.017, 0.012).rotateX(0.35).translate(0, 0.015, 0), '#d8262c');
      A(P.ico(0.0095, 0).translate(0, 0.034, 0.007), '#d8262c');
      A(P.oct(0.0055).translate(0, 0.031, 0.017), '#efe6cc');
      A(tube([[0, 0.006, -0.008], [0, -0.022, -0.02], [0, -0.042, -0.024]], 0.0055, 0.0008, 4), '#c01f2a');
      for (const s of [1, -1]) { A(P.oct(0.008).scale(0.45, 1.1, 0.9).translate(s * 0.01, 0.018, -0.002), '#f2c12e'); A(P.oct(0.007).scale(0.45, 1.3, 0.8).translate(s * 0.01, 0.006, -0.008), '#2a5fc4'); }
    });

    // Muro caiado do quintal, ao fundo, com o coroamento de telha e pinhas nas pontas.
    for (const s of [1, -1]) {
      const path: V2[] = [0, 1, 2, 3].map((k) => { const a = 0.12 + k * 0.2; return [s * Math.cos(a) * 0.39, -Math.sin(a) * 0.37]; });
      o.muro(path, 0.016, 0.05, CAL, TELHA);
      for (const [x, z] of [path[0], path[3]]) {
        o.box(0.026, 0.064, 0.026, x, 0, z, CAL);
        o.box(0.032, 0.007, 0.032, x, 0.064, z, OCRE);
        o.add(lathe([[0.006, 0.071], [0.011, 0.081], [0, 0.099]], far ? 5 : 7, x, z), SABAO_C);
      }
    }
  },
};
