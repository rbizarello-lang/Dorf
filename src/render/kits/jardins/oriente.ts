import { block, curve, loft, tube, type V3 } from '../escultura';
import { elipse, margem, type Jardim, type V2 } from './oficina';

// Oriente: a casa `shoin` de papel e madeira aberta para o lago. Do Ninomaru de Nijō vêm o lago de margem recortada, a cascata em dois
// degraus, as pontes de laje e as muitas rochas; da foto do Roger, a ponte de pedra em arco, o corredor coberto em zigue-zague até o
// pavilhão sobre a água, a rocha em pé, os bonsais e as carpas; de Xógum, a madeira escura, o papel aceso e o braseiro à beira d'água.
const MADEIRA = '#4e3b2c', TELHA = '#5d6672', PAPEL = '#f3e4c4', PEDRA = '#8f938c', GRANITO = '#aeb0a8', MUSGO = '#6d8447', AZALEIA = '#54793f', REBOCO = '#e8dfca';

const LAGO = margem([[0.06, -0.125], [0.2, -0.135], [0.29, -0.06], [0.3, 0.06], [0.235, 0.17], [0.12, 0.235], [0.0, 0.2], [-0.1, 0.225], [-0.215, 0.19], [-0.27, 0.09], [-0.225, 0], [-0.265, -0.075], [-0.19, -0.125], [-0.08, -0.105]], 34);
const ILHA: V2 = [0.055, 0.075];
/** Eixo do corredor coberto: sai da casa, dobra duas vezes e chega ao pavilhão. */
const GALERIA: V2[] = [[0.135, -0.235], [0.225, -0.2], [0.225, -0.11], [0.29, -0.075], [0.27, 0.0]];

export const oriente: Jardim = {
  chao: [{ poly: margem([[0.42, 0.02], [0.4, 0.2], [0.3, 0.33], [0.13, 0.405], [-0.03, 0.385], [-0.14, 0.42], [-0.3, 0.335], [-0.375, 0.22], [-0.43, 0.06], [-0.39, -0.13], [-0.3, -0.31], [-0.14, -0.4], [0.06, -0.39], [0.24, -0.37], [0.37, -0.25], [0.41, -0.12]], 34), color: MUSGO, relva: true }, { poly: margem([[-0.2, -0.17], [0.13, -0.17], [0.15, -0.125], [-0.1, -0.1], [-0.215, -0.115]], 14), color: '#d8d2c0' }],
  agua: [{ poly: LAGO, y: 0.007, fundo: '#40705c', fundura: 0.026 }],
  plantas: [
    ['tree:niwaki', ILHA[0] - 0.004, ILHA[1] + 0.004, 0.62, '#4d7446', 0.012],
    ['tree:niwaki', 0.335, 0.185, 0.95, '#46703f'], ['tree:niwaki', -0.335, 0.13, 0.85, '#527a45'],
    ['tree:momiji', -0.335, -0.115, 0.9, '#b8502f'], ['tree:bamboo', 0.33, -0.21, 0.85, '#7d9a4a'], ['tree:bamboo', 0.265, -0.3, 0.75, '#86a350'],
    ['lily', 0.18, 0.12, 0.8, '#6f9a55', 0.002], ['lily', 0.215, 0.085, 0.62, '#7aa35c', 0.002], ['lily', -0.2, 0.115, 0.7, '#6f9a55', 0.002],
    ['reed', 0.105, 0.245, 0.62, '#ffffff'], ['reed', 0.135, 0.24, 0.55, '#ffffff'], ['reed', -0.285, 0.05, 0.55, '#ffffff'],
  ],
  peixes: { x: -0.03, z: 0.045, r: 0.06, cores: ['#f2652a', '#fdf4e6', '#f0a02c', '#e8472b'] },
  fogo: [[-0.02, 0.034, -0.142, 0.2]],
  gente: [['folk:plain', -0.07, -0.128, 0.2]],
  kit: (o) => {
    const { P, far } = o;
    // A casa: piso erguido sobre esteios, varanda na frente, os painéis de papel e o telhado de telha cinza com empena.
    const HX = -0.03, HZ = -0.25, W = 0.29, D = 0.12, piso = 0.03, H = 0.094, F = HZ + D / 2;
    o.box(W + 0.05, 0.007, D + 0.075, HX, piso - 0.007, HZ + 0.012, MADEIRA);
    for (let k = 0; k < (far ? 3 : 6); k++) for (const z of [F + 0.044, HZ - D / 2]) o.box(0.008, piso - 0.006, 0.008, HX + (k / (far ? 2 : 5) - 0.5) * (W + 0.03), 0, z, o.tone(MADEIRA, 0.75));
    o.parede(W, H, D, HX, piso, HZ, REBOCO);
    if (!far) for (const s of [1, -1]) for (const [y, h] of [[piso, 0.006], [piso + H * 0.52, 0.004], [piso + H - 0.006, 0.006]]) o.box(0.003, h, D, HX + s * W / 2, y, HZ, MADEIRA);
    const n = 7, pw = (W - 0.012) / n;
    for (let k = 0; k < n; k++) {
      const x = HX + (k - (n - 1) / 2) * pw, aberto = k === 3;
      // O painel do meio está corrido: vê-se o tatame e o biombo dourado lá dentro.
      o.placa(pw - 0.004, H * 0.72, x, piso + 0.004, F + 0.0014, aberto ? '#c79a52' : PAPEL, { glow: aberto ? 0.3 : 0.49 });
      if (far) continue;
      if (!aberto) {
        for (const f of [0.25, 0.5, 0.75]) o.box(pw - 0.004, 0.0013, 0.0012, x, piso + 0.004 + H * 0.72 * f, F + 0.002, MADEIRA);
        for (const f of [-0.17, 0.17]) o.box(0.0012, H * 0.72, 0.0012, x + pw * f, piso + 0.004, F + 0.002, MADEIRA);
      }
    }
    for (let k = 0; k <= n; k++) o.box(0.0052, H, 0.0052, HX + (k - n / 2) * pw, piso, F + 0.001, MADEIRA);
    o.box(W + 0.004, 0.006, 0.006, HX, piso + H * 0.76, F + 0.001, MADEIRA);
    for (let k = 0; k < 4; k++) o.box(0.0062, H - 0.008, 0.0062, HX + (k / 3 - 0.5) * (W + 0.034), piso, F + 0.042, MADEIRA);
    // Guarda-corpo baixo nas duas pontas da varanda e a pedra de descalçar.
    if (!far) for (const s of [1, -1]) o.box(0.003, 0.004, 0.044, HX + s * (W / 2 + 0.018), piso + 0.02, F + 0.02, MADEIRA);
    o.add(block(0.05, 0.012, 0.022, 0.004, HX, 0, F + 0.062), PEDRA);
    const ye = piso + H + 0.004;
    o.quatroAguas(W + 0.082, D + 0.108, ye, 0.04, W * 0.72, TELHA, { x: HX, z: HZ + 0.008, bojo: -0.09, canto: 0.007, topo: 0.034 });
    o.duasAguas(W * 0.78, 0.1, ye + 0.033, 0.058, TELHA, { x: HX, z: HZ + 0.008, fiadas: 11, cume: '#474f59', ponta: REBOCO });
    for (const s of [1, -1]) o.add(P.box(0.007, 0.017, 0.013, HX + s * W * 0.395, ye + 0.086, HZ + 0.008), '#474f59');

    // O corredor coberto e o pavilhão sobre a água.
    const base = 0.02, altura = 0.058;
    o.correr(GALERIA, o.seco(0.044, base - 0.005, base), MADEIRA);
    o.correr(GALERIA, [[-0.034, base + altura], [0, base + altura + 0.021], [0.034, base + altura], [0.034, base + altura - 0.004], [0, base + altura + 0.015], [-0.034, base + altura - 0.004]], TELHA);
    for (let k = 0; k + 1 < GALERIA.length; k++) {
      const [ax, az] = GALERIA[k], [bx, bz] = GALERIA[k + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (const f of far ? [0] : [0, 0.5]) for (const s of [1, -1]) o.box(0.0045, base + altura, 0.0045, ax + (bx - ax) * f + nx * 0.019 * s, 0, az + (bz - az) * f + nz * 0.019 * s, MADEIRA);
      if (!far) for (const s of [1, -1]) o.ripa([ax + nx * 0.019 * s, base + 0.016, az + nz * 0.019 * s], [bx + nx * 0.019 * s, base + 0.016, bz + nz * 0.019 * s], 0.0026, MADEIRA);
    }
    o.em(0.262, 0.045, 0.12, () => {
      o.box(0.1, 0.006, 0.09, 0, base - 0.006, 0, MADEIRA);
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        o.box(0.006, base + altura + 0.004, 0.006, sx * 0.042, 0, sz * 0.037, MADEIRA);
        o.box(0.011, 0.007, 0.011, sx * 0.042, 0.002, sz * 0.037, PEDRA);
      }
      if (!far) {
        for (const s of [1, -1]) o.box(0.003, 0.003, 0.074, s * 0.042, base + 0.016, 0, MADEIRA);
        o.box(0.084, 0.003, 0.003, 0, base + 0.016, 0.037, MADEIRA);
        o.box(0.009, 0.011, 0.009, 0, base + altura - 0.014, 0, '#ffcf7d', { glow: 1 });
      }
      o.quatroAguas(0.126, 0.114, base + altura + 0.004, 0.044, 0.016, TELHA, { bojo: -0.1, canto: 0.011 });
      o.box(0.026, 0.006, 0.009, 0, base + altura + 0.046, 0, '#474f59');
    });

    // A ponte de pedra em arco, do caminho da rua à casa.
    o.em(-0.135, 0.04, 0.06, () => {
      const L = 0.15, wB = 0.03, no = (t: number) => 0.008 + 0.036 * Math.sin(t * Math.PI), N = far ? 6 : 12;
      const secao = (t: number): V3[] => {
        const z = (t - 0.5) * 2 * L, y = no(t), sob = Math.max(-0.002, 0.052 * Math.sin(Math.max(0, Math.min(1, (t - 0.2) / 0.6)) * Math.PI) ** 0.7 - 0.02);
        return [[-wB, y, z], [wB, y, z], [wB, Math.min(sob, y - 0.007), z], [-wB, Math.min(sob, y - 0.007), z]];
      };
      o.add(loft(Array.from({ length: N + 1 }, (_, k) => secao(k / N))), GRANITO, { grad: [0.72, 1.06, 0, 0.044] });
      for (const s of [1, -1]) {
        o.add(tube(Array.from({ length: N + 1 }, (_, k) => [s * wB, no(k / N) + 0.016, (k / N - 0.5) * 2 * L] as V3), 0.0028, 0.0028, 4), o.tone(GRANITO, 1.06));
        for (let k = 0; k <= (far ? 2 : 6); k++) { const t = k / (far ? 2 : 6); o.box(0.0055, 0.021, 0.0055, s * wB, no(t) - 0.002, (t - 0.5) * 2 * L, GRANITO); }
      }
    });
    o.passos([[-0.12, 0.372], [-0.133, 0.325], [-0.12, 0.28], [-0.14, 0.232], [-0.128, -0.138], [-0.1, -0.165]], 0.02, '#b3b1a4');
    o.passos([[0.0, 0.29], [0.045, 0.31], [0.092, 0.3], [0.142, 0.285], [0.19, 0.255], [0.23, 0.215]], 0.015, '#a8a699');

    // As margens: pedras em volta, a ilha do pinheiro com a lanterna, a rocha em pé e a cascata em dois degraus.
    const naGaleria = (x: number, z: number) => x > 0.2 && z < 0.1;
    o.beira(LAGO, 0.0155, PEDRA, (x, z) => Math.abs(x + 0.135) < 0.036 || (naGaleria(x, z) && z > -0.02));
    o.add(P.jitter(P.ico(1, 1), 0.12, 5).scale(0.055, 0.02, 0.043).translate(ILHA[0], 0.004, ILHA[1]), MUSGO, { soft: 60 });
    o.beira(elipse(ILHA[0], ILHA[1], 0.056, 0.044, far ? 7 : 12), 0.012, PEDRA);
    const lanterna = (x: number, z: number, k: number, y = 0) => {
      o.add(P.cyl(0.0034 * k, 0.0046 * k, 0.022 * k, 6, x, y, z), GRANITO);
      o.box(0.013 * k, 0.003 * k, 0.013 * k, x, y + 0.021 * k, z, GRANITO);
      o.box(0.0088 * k, 0.0088 * k, 0.0088 * k, x, y + 0.024 * k, z, '#ffd98a', { glow: 1 });
      o.add(P.cone(0.0125 * k, 0.009 * k, 6, x, y + 0.032 * k, z), o.tone(GRANITO, 0.86));
    };
    lanterna(ILHA[0] + 0.034, ILHA[1] + 0.012, 0.95, 0.012);
    lanterna(-0.225, -0.135, 1.35);
    lanterna(0.06, 0.262, 1.25);
    const roca = (x: number, z: number, w: number, h: number, s: number) => {
      // Pedra de letrado: fuste torto, estreito no pé e largo no alto, com as reentrâncias do calcário do lago.
      const c = curve([[x, -0.004, z], [x + w * 0.35 * s, h * 0.35, z], [x - w * 0.25 * s, h * 0.7, z + w * 0.12], [x + w * 0.12 * s, h, z]], far ? 4 : 7);
      const g = P.jitter(tubo(c, (t) => w * (0.62 + 0.42 * Math.sin(t * 5.2 + 0.6) * (1 - t * 0.35)) * (t > 0.93 ? 0.55 : 1)), 0.2 * w, 11);
      o.add(g, '#9fa19a', { grad: [0.62, 1.16, 0, h] });
    };
    const tubo = (c: V3[], r: (t: number) => number) => loft(c.map((p, k) => { const R = r(k / (c.length - 1)), m = far ? 5 : 8; return Array.from({ length: m }, (_, i) => { const a = (i / m) * Math.PI * 2, q = R * (1 + 0.32 * Math.sin(i * 2.7 + k * 1.9)); return [p[0] + Math.cos(a) * q, p[1], p[2] + Math.sin(a) * q * 0.72] as V3; }); }));
    roca(0.345, 0.095, 0.026, 0.125, 1);
    roca(0.318, 0.13, 0.016, 0.07, -1);
    o.pedra(0.36, 0.14, 0.024, 0.036, PEDRA, 3);
    // Cascata: o monte de rochas no canto da casa, os dois lábios e a água.
    for (const [x, z, r, h, s] of [[-0.315, -0.045, 0.036, 0.07, 1], [-0.33, 0.005, 0.03, 0.052, 2], [-0.29, -0.095, 0.03, 0.06, 4], [-0.272, -0.02, 0.018, 0.03, 5], [-0.35, -0.035, 0.028, 0.088, 6], [-0.262, -0.062, 0.017, 0.026, 7]] as const) o.pedra(x, z, r, h, PEDRA, s);
    o.add(tube(curve([[-0.316, 0.066, -0.02], [-0.296, 0.064, -0.022], [-0.287, 0.036, -0.024], [-0.268, 0.034, -0.028], [-0.256, 0.01, -0.03], [-0.244, 0.008, -0.03]], far ? 5 : 10), 0.0075, 0.0095, 4), '#e4f3f6');

    // Azaleias podadas em cúpula, umas encostadas nas outras, como ondas (o karikomi), algumas floridas.
    for (const [x, z, r, f, s] of [[-0.215, 0.262, 0.04, '#e4628a', 1], [-0.266, 0.226, 0.033, 0, 2], [-0.045, 0.288, 0.033, 0, 3], [-0.082, 0.302, 0.022, '#f6e9ee', 12], [-0.262, 0.294, 0.027, '#f3b3c6', 4], [0.2, 0.312, 0.038, '#e4628a', 5], [0.25, 0.284, 0.03, 0, 6], [0.155, 0.342, 0.027, '#f6e9ee', 7], [-0.375, 0.045, 0.032, 0, 8], [0.36, -0.03, 0.034, '#e4628a', 9], [0.372, -0.09, 0.027, 0, 10], [-0.27, -0.185, 0.028, 0, 11]] as const) o.moita(x, z, r, s % 3 ? AZALEIA : '#476e3c', f || undefined, undefined, 0, s);
    // Íris na beira d'água, em grupos, com as folhas em espada; capim-do-japão e hostas entre as pedras; fetos na sombra da cascata.
    const iris: V2[] = [[-0.03, 0.226], [-0.016, 0.238], [0.002, 0.23], [0.018, 0.24], [-0.262, 0.166], [-0.276, 0.15], [-0.284, 0.13], [0.262, 0.165], [0.276, 0.146], [0.254, 0.182]];
    o.flores(iris, 0.04, 0.0088, ['#5b4bb0', '#7a63c9', '#5b4bb0', '#efeaf6'], '#5d8a45', 0, 'iris');
    for (const [x, z, h, s] of [[0.152, 0.25, 0.04, 1], [-0.115, 0.252, 0.034, 2], [-0.305, 0.075, 0.036, 3], [0.318, 0.04, 0.032, 4], [-0.2, -0.155, 0.03, 5]] as const) o.touceira(x, z, h, 16, s % 2 ? '#8aa653' : '#76964a', { w: 0.0021, alto: 0.7, raio: 0.011, s });
    for (const [x, z, r, s] of [[0.095, 0.262, 0.019, 1], [-0.168, 0.226, 0.021, 2], [-0.292, 0.196, 0.018, 3], [0.31, 0.24, 0.022, 4], [0.33, -0.005, 0.017, 5]] as const) o.roseta(x, z, r, s % 2 ? '#6d9a62' : '#83a95a', { s, cor2: '#93b86c' });
    for (const [x, z, r, s] of [[-0.345, 0.075, 0.032, 1], [-0.262, -0.12, 0.03, 2], [-0.36, -0.08, 0.034, 3], [0.33, 0.22, 0.027, 4], [-0.235, -0.052, 0.022, 5], [0.31, 0.105, 0.026, 6]] as const) o.feto(x, z, r, s % 2 ? '#5f9148' : '#4f8242', { s });
    o.beirada([[-0.18, 0.31], [-0.02, 0.335], [0.075, 0.345], [0.3, 0.2], [-0.32, 0.25], [-0.155, 0.355], [0.225, 0.345], [0.1, 0.225], [-0.22, 0.2]], 0.018, '#7f9c4e');
    // Bonsais no pedestal: tronco em S e três almofadas de folha.
    const bonsai = (x: number, z: number, d: number) => {
      o.add(block(0.022, 0.026, 0.022, 0.003, x, 0, z), GRANITO);
      o.box(0.027, 0.006, 0.018, x, 0.026, z, '#5a3a2c');
      o.galho([[x - 0.002 * d, 0.031, z], [x + 0.006 * d, 0.041, z + 0.001], [x - 0.001 * d, 0.052, z], [x + 0.004 * d, 0.062, z]], 0.0028, 0.0011, '#6a4a34');
      for (const [dx, y, r] of [[0.013, 0.044, 0.0095], [-0.01, 0.052, 0.0085], [0.004, 0.062, 0.0105]]) o.moita(x + dx * d, z + dx * 0.2, r, '#3f6a3a', undefined, r * 0.62, y, Math.round(y * 500));
    };
    bonsai(-0.185, -0.178, 1); bonsai(0.09, -0.178, -1);
    const arcoCerca = (a0: number, a1: number): V2[] => Array.from({ length: 7 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / 6; return [Math.cos(a) * 0.405, Math.sin(a) * 0.405]; });
    for (const [a, b] of [[0.6, 1.15], [2.0, 2.75]]) o.cerca(arcoCerca(a, b), 0.034, 0.016, '#b89a5c', { travessas: [0.35, 0.82], t: 0.0028 });
    // O braseiro de ferro sobre três pés.
    for (let k = 0; k < 3; k++) o.ripa([-0.02 + Math.cos(k * 2.09) * 0.013, 0, -0.142 + Math.sin(k * 2.09) * 0.013], [-0.02, 0.03, -0.142], 0.0026, '#2c2a29');
    o.add(P.cyl(0.0135, 0.008, 0.009, far ? 5 : 8, -0.02, 0.027, -0.142), '#33302e');
  },
};
