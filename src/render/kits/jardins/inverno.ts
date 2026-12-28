import { curve, loft, tube, type V3 } from '../escultura';
import { elipse, margem, type Jardim, type V2 } from './oficina';

// Inverno Nórdico: uma poça quente como a Snorralaug de Reykholt (anel de pedra cortada, degraus e o canal que traz a água da fonte)
// diante da casa de turfa do tema. O horto é o kvanngard de Voss (angélica cercada de skigard), com a pedra rúnica, o fogo, a lenha e os
// zimbros. A neve das faces de cima vem do material, por isso o contorno é sempre de madeira e pedra escuras.
const BREU = '#3a281e', PEDRA = '#77736d', LAJE = '#98928a', VARA = '#6e5844', ZIMBRO = '#2c4a3c';

/** Centro e raio de dentro da poça. */
const PX = 0.0, PZ = 0.06, PR = 0.118;
/** O canal de pedra que traz a água da fonte, à direita. */
const CANAL: V2[] = [[0.275, -0.07], [0.215, -0.045], [0.17, 0.0], [0.12, 0.03]];
const faixa = (w: number): V2[] => [...CANAL.map(([x, z]) => [x - w, z - w] as V2), ...CANAL.map(([x, z]) => [x + w, z + w] as V2).reverse()];

export const inverno: Jardim = {
  casa: { tipo: 1, s: [1.45, 1.62, 1.62], frente: -0.2 },
  escala: 1.04,
  chao: [
    { poly: margem([[0.41, 0.03], [0.37, 0.2], [0.25, 0.33], [0.06, 0.41], [-0.13, 0.385], [-0.3, 0.3], [-0.4, 0.13], [-0.41, -0.08], [-0.31, -0.27], [-0.13, -0.39], [0.11, -0.4], [0.3, -0.29], [0.4, -0.14]], 30), color: '#eef3f7' },
    // A neve derretida em volta da poça: terra úmida e musgo, e o caminho pisado até a porta.
    { poly: margem([[0.2, 0.06], [0.17, 0.19], [0.05, 0.25], [-0.1, 0.23], [-0.19, 0.14], [-0.2, 0.0], [-0.1, -0.12], [0.08, -0.12], [0.17, -0.05]], 24), color: '#68705a' },
    { poly: margem([[-0.028, 0.215], [0.03, 0.225], [0.035, 0.31], [0.016, 0.395], [-0.022, 0.385], [-0.012, 0.3]], 14), color: '#939ba3' },
  ],
  agua: [{ poly: elipse(PX, PZ, PR + 0.006, PR + 0.006, 28), y: 0.009, fundo: '#63d8a8', fundura: 0.014 }, { poly: faixa(0.008), y: 0.011, fundo: '#63d8a8', fundura: 0.014 }],
  plantas: [
    ['tree:rowan', -0.32, -0.2, 0.85, '#6a4c58'], ['tree:birchbare', 0.33, -0.19, 0.85, '#7a5a62'],
    ['tree:spire', -0.255, -0.315, 0.6, '#24493f'], ['tree:conifer', 0.26, -0.31, 0.62, '#2e5a4c'],
  ],
  fogo: [[0.235, 0.012, 0.205, 0.3]],
  fumaca: [[-0.035, 0.02, 0.03], [0.05, 0.02, 0.085], [0.28, 0.03, -0.075]],
  gente: [['folk:plain', -0.175, 0.145, 2.1]],
  kit: (o) => {
    const { P, far } = o;
    // --- A poça quente: anel de blocos cortados, o degrau de dentro e o canal.
    const N = far ? 12 : 20, R1 = PR + 0.028;
    for (let k = 0; k < N; k++) {
      const a0 = (k / N) * Math.PI * 2, a1 = ((k + (far ? 1 : 0.93)) / N) * Math.PI * 2, y = 0.017 + (k % 3) * 0.0022;
      const sec = (a: number): V3[] => ([[PR, -0.004], [R1, -0.004], [R1, y * 0.62], [R1 - 0.008, y], [PR + 0.004, y], [PR, y - 0.004]] as V2[]).map(([r, h]) => [PX + Math.cos(a) * r, h, PZ + Math.sin(a) * r]);
      o.add(loft([sec(a0), sec(a1)]), o.tone(k % 2 ? PEDRA : '#8b857d', 0.9 + o.jit(k) * 0.2));
    }
    // Os dois degraus em meia-lua, do lado da casa.
    for (const [r, y] of [[0.05, 0.0135], [0.075, 0.0108]]) {
      const arco = Array.from({ length: far ? 5 : 9 }, (_, k) => { const a = -Math.PI / 2 - r * 7 + (k / (far ? 4 : 8)) * r * 14; return [PX + Math.cos(a) * (PR - r * 0.22), PZ + Math.sin(a) * (PR - r * 0.22)] as V2; });
      o.correr(arco, o.seco(r * 0.32, -0.003, y), LAJE);
    }
    for (const s of [1, -1]) o.correr(CANAL.map(([x, z]) => [x + s * 0.008, z + s * 0.012] as V2), o.seco(0.011, -0.002, 0.018, 0.003), PEDRA);
    for (const [x, z, r, h, s] of [[0.3, -0.085, 0.034, 0.052, 1], [0.315, -0.045, 0.024, 0.032, 2], [0.26, -0.105, 0.022, 0.03, 3], [-0.155, -0.045, 0.02, 0.028, 4], [0.165, 0.14, 0.022, 0.03, 5], [-0.135, 0.19, 0.018, 0.022, 6], [0.13, 0.185, 0.014, 0.018, 8]] as const) o.pedra(x, z, r, h, '#66686a', s);
    // Almofadas de musgo onde o calor não deixa a neve assentar (faces inclinadas, para o verde aparecer).
    if (!far) for (let k = 0; k < 16; k++) {
      const a = 0.35 + k * 0.41, r = R1 + 0.008 + o.jit(k) * 0.02;
      o.add(P.cone(0.007 + o.jit(k + 3) * 0.006, 0.012, 5, PX + Math.cos(a) * r, -0.001, PZ + Math.sin(a) * r), k % 3 ? '#5f7a38' : '#94803e');
    }

    // --- O horto de angélica, cercado.
    const angelica = (x: number, z: number, h: number, k: number) => {
      o.galho([[x, 0, z], [x, h, z]], 0.0018, 0.0014, '#6f8a46');
      for (let i = 0; i < (far ? 1 : 4); i++) {
        const a = k * 2.4 + i * 2.1, u = i ? 0.014 : 0, y = i ? h * (0.58 + i * 0.09) : h, topo: V3 = [x + Math.cos(a) * u, y + 0.006, z + Math.sin(a) * u];
        if (i) o.galho([[x, y - 0.014, z], topo], 0.0011, 0.0008, '#6f8a46');
        // A umbela: um guarda-chuva de florzinhas esverdeadas.
        o.bola(topo[0], topo[1], topo[2], i ? 0.0075 : 0.0115, k % 3 ? '#c3d08a' : '#b4a070', k + i);
      }
      for (let i = 0; i < 3; i++) o.folhao([x, h * 0.12 * i, z], k + i * 2.2, 0.02, 0.006, i % 2 ? '#4f7040' : '#5f8048', 0.7);
    };
    o.laje([[-0.21, -0.13], [-0.215, 0.07], [-0.355, 0.07], [-0.35, -0.11]], -0.002, 0.006, '#4e3d30');
    for (const [k, [x, z]] of o.grade(-0.282, -0.028, 0.11, 0.16, 3, 4).entries()) angelica(x + (o.jit(k) - 0.5) * 0.012, z, 0.048 + o.jit(k + 9) * 0.034, k);

    // Skigard: estacas aos pares e as varas rachadas deitadas em diagonal.
    const skigard = (path: V2[]) => {
      for (let k = 0; k + 1 < path.length; k++) {
        const [ax, az] = path[k], [bx, bz] = path[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / (far ? 0.05 : 0.024)));
        const at = (t: number, y: number): V3 => [ax + (bx - ax) * t, y, az + (bz - az) * t];
        for (let i = 0; i < n; i++) o.ripa(at(i / n, 0.002), at(Math.min(1, (i + 2.1) / n), 0.036), 0.0042, i % 2 ? VARA : '#57432f');
        for (const t of k ? [1] : [0, 1]) o.ripa(at(t, 0), at(t, 0.046), 0.006, BREU);
      }
    };
    skigard([[-0.2, -0.14], [-0.36, -0.115], [-0.375, 0.085], [-0.21, 0.09]]);
    skigard([[-0.36, 0.14], [-0.29, 0.27], [-0.16, 0.355]]);
    skigard([[0.18, 0.345], [0.3, 0.26], [0.38, 0.11]]);

    // A pedra rúnica de pé, com a fita pintada de vermelho.
    o.em(0.3, 0.075, -0.35, () => {
      const corte = (y: number, w: number, d: number, x = 0): V3[] => [[x + w, y, -d], [x + w, y, d], [x - w, y, d], [x - w, y, -d]];
      o.add(loft([corte(-0.003, 0.028, 0.012), corte(0.05, 0.031, 0.011), corte(0.085, 0.024, 0.009, 0.002), corte(0.104, 0.01, 0.007, 0.004)]), '#73787c', { grad: [0.75, 1.1, 0, 0.1] });
      const fita: V3[] = [[-0.018, 0.012, 0.0135], [-0.021, 0.05, 0.0128], [-0.014, 0.078, 0.0118], [0.002, 0.092, 0.0105], [0.015, 0.078, 0.0118], [0.02, 0.05, 0.0128], [0.017, 0.012, 0.0135]];
      o.add(tube(far ? fita : curve(fita, 14), 0.0034, 0.0034, 4), '#b7412c');
      if (!far) {
        for (let k = 0; k < 5; k++) o.ripa([-0.019 + (k % 2) * 0.001, 0.018 + k * 0.012, 0.0165], [-0.015, 0.023 + k * 0.012, 0.0165], 0.0016, '#e8dcc4');
        o.ripa([0, 0.025, 0.014], [0, 0.068, 0.0125], 0.003, '#b7412c');
        o.ripa([-0.009, 0.055, 0.0132], [0.009, 0.055, 0.0132], 0.003, '#b7412c');
      }
    });

    // O fogo na roda de pedras, o banco de tronco com a pele, e a lenha empilhada.
    for (let k = 0; k < (far ? 5 : 8); k++) { const a = (k / (far ? 5 : 8)) * Math.PI * 2; o.pedra(0.235 + Math.cos(a) * 0.026, 0.205 + Math.sin(a) * 0.026, 0.0095, 0.014, '#55524e', k + 1); }
    for (let k = 0; k < 3; k++) o.ripa([0.235 + Math.cos(k * 2.1) * 0.018, 0.002, 0.205 + Math.sin(k * 2.1) * 0.018], [0.235, 0.022, 0.205], 0.0045, '#2e2019');
    o.add(tube([[0.15, 0.017, 0.245], [0.23, 0.017, 0.278]], 0.013, 0.013, far ? 5 : 8), VARA);
    for (const [x, z] of [[0.16, 0.25], [0.218, 0.273]]) o.box(0.012, 0.012, 0.022, x, -0.002, z, BREU);
    o.add(P.jitter(P.ico(1, far ? 0 : 1), 0.18, 9).scale(0.026, 0.008, 0.018).rotateY(-0.38).translate(0.188, 0.028, 0.261), '#8a5a3a');
    o.em(-0.21, 0.25, 0.9, () => {
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) {
        const x = (k - (3 - r) / 2) * 0.022, y = 0.01 + r * 0.018;
        o.add(tube([[x, y, -0.028], [x, y, 0.028]], 0.0105, 0.0105, far ? 5 : 7), '#5c4030');
        if (!far) o.placa(0.012, 0.012, x, y - 0.006, 0.0285, '#d2a46c');
      }
    });
    // Zimbros baixos e escuros.
    for (const [x, z, r, s] of [[-0.24, -0.2, 0.03, 1], [0.24, -0.215, 0.032, 2], [0.215, -0.155, 0.022, 3], [-0.33, 0.12, 0.03, 4], [0.35, -0.005, 0.026, 5], [0.09, 0.3, 0.022, 6], [-0.1, 0.29, 0.024, 7], [-0.28, 0.185, 0.02, 8]] as const) {
      o.arbusto(x, 0, z, r, s % 2 ? ZIMBRO : '#345546', { s, h: 1.05, n: 5 });
      for (let k = 0; k < (far ? 0 : 5); k++) { const a = k * 2.4 + s; o.fruta([x + Math.cos(a) * r * 0.85, r * (0.5 + (k % 3) * 0.25), z + Math.sin(a) * r * 0.85], 0.0024, '#3d5aa0'); }
    }
    // Onde a poça derrete a neve: fetos, juncos, musgo florido e as urzes roxas.
    for (const [x, z, r, s] of [[-0.14, 0.16, 0.03, 1], [0.135, 0.165, 0.028, 2], [-0.165, -0.02, 0.026, 3], [0.1, -0.085, 0.024, 4]] as const) o.feto(x, z, r, s % 2 ? '#5a8a4a' : '#4a7a46', { s });
    for (const [x, z, h, s] of [[0.155, 0.09, 0.034, 1], [-0.155, 0.075, 0.032, 2], [0.06, 0.205, 0.03, 3], [-0.075, 0.195, 0.03, 4]] as const) o.touceira(x, z, h, 13, s % 2 ? '#8a9a58' : '#a39a5e', { w: 0.002, alto: 0.84, raio: 0.009, s });
    for (const [k, [x, z]] of ([[-0.125, 0.205], [-0.105, 0.222], [0.165, 0.13], [0.12, 0.2], [-0.17, 0.11], [0.02, 0.232]] as V2[]).entries()) o.almofada(x, z, 0.013, '#5d6e4a', k % 2 ? '#a85a94' : '#c07ab0', { h: 0.02, n: 10, s: k + 1 });
  },
};
