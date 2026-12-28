import { block, loft, tube, type V3 } from '../escultura';
import { margem, ret, type Jardim, type V2 } from './oficina';

// Alpes: o Bauerngarten, o horto camponês suíço e saboiardo dos séculos XVIII e XIX, diante do chalé do tema. A cruz de quatro canteiros
// cercados de buxo, o tanque no cruzamento e o bachal (o cocho de tronco escavado) que transborda para ele.
const MEL = '#9a6636', ESCURO = '#5c3a22', CREME = '#f3e2b8', PEDRA = '#a8a59b', BUXO = '#3c6436';

const TANQUE = margem([[0.0, -0.022], [0.07, -0.005], [0.093, 0.06], [0.072, 0.128], [0.0, 0.15], [-0.066, 0.128], [-0.095, 0.075], [-0.068, 0.005]], 22);
/** O rego que leva o transbordo do bachal ao tanque. */
const REGO: V2[] = [[-0.235, 0.104], [-0.165, 0.09], [-0.088, 0.072]];

export const alpes: Jardim = {
  casa: { tipo: 1, s: [1.45, 1.45, 1.4], frente: -0.2 },
  escala: 1,
  chao: [
    { poly: margem([[0.41, 0.03], [0.37, 0.2], [0.26, 0.33], [0.06, 0.41], [-0.13, 0.385], [-0.3, 0.3], [-0.4, 0.13], [-0.41, -0.08], [-0.31, -0.27], [-0.13, -0.39], [0.11, -0.4], [0.3, -0.29], [0.4, -0.14]], 30), color: '#8fb04e', relva: true },
    // A cruz dos caminhos de saibro claro e o rodapé de lajes da casa.
    { poly: ret(0, 0.11, 0.066, 0.5), color: '#d9cdae' },
    { poly: ret(0, 0.065, 0.5, 0.064), color: '#d9cdae' },
    { poly: margem([[0.1, -0.03], [0.14, 0.065], [0.1, 0.165], [0, 0.195], [-0.1, 0.165], [-0.14, 0.065], [-0.1, -0.035], [0, -0.06]], 18), color: '#d9cdae' },
    { poly: ret(0, -0.165, 0.34, 0.052), color: '#c6bca4' },
  ],
  agua: [
    { poly: TANQUE, y: 0.008, fundo: '#3f9c8c', fundura: 0.024 },
    { poly: [...REGO.map(([x, z]) => [x, z - 0.011] as V2), ...[...REGO].reverse().map(([x, z]) => [x, z + 0.011] as V2)], y: 0.0095, fundo: '#4fae9e', fundura: 0.022 },
    { poly: ret(-0.264, 0.035, 0.031, 0.142), y: 0.038, fundo: '#4fae9e', fundura: 0.022 },
  ],
  plantas: [
    ['tree:larch', -0.31, -0.22, 0.85, '#7fa052'], ['tree:spire', -0.25, -0.325, 0.55, '#315c40'], ['tree:larch', 0.25, -0.32, 0.65, '#8cab5a'],
    ['tree:apple', 0.325, -0.17, 0.9, '#6f9a4a'],
  ],
  gente: [['folk:plain', 0.004, 0.215, 3.14]],
  kit: (o) => {
    const { P, far } = o;
    // --- O tanque de pedra irregular, com a calta amarela.
    o.beira(TANQUE, 0.0135, PEDRA, (x, z) => x < -0.075 && Math.abs(z - 0.072) < 0.025);
    const calta = (x: number, z: number, k: number) => {
      o.roseta(x, z, 0.019, '#4f8a35', { s: k, fecha: 0.3 });
      for (let i = 0; i < 5; i++) { const a = i * 2.4 + k; o.flor([x + Math.cos(a) * 0.009, 0.014 + (i % 2) * 0.004, z + Math.sin(a) * 0.009], 0.0052, '#ffd21c', '#f2a81c'); }
    };
    for (const [k, [x, z]] of ([[0.085, 0.004], [0.09, 0.112], [-0.08, 0.135]] as V2[]).entries()) calta(x, z, k + 1);

    // O bachal: o tronco escavado sobre dois cepos, o poste talhado e a bica.
    const BX = -0.264;
    for (const z of [-0.02, 0.09]) o.add(block(0.058, 0.018, 0.022, 0.004, BX, 0, z), '#4a3121');
    for (const s of [1, -1]) o.add(tube([[BX + s * 0.022, 0.031, -0.041], [BX + s * 0.022, 0.031, 0.111]], 0.0118, 0.0118, far ? 4 : 6), '#8a5c35');
    o.box(0.04, 0.012, 0.16, BX, 0.017, 0.035, '#6f4a2c');
    for (const z of [-0.045, 0.115]) o.add(block(0.056, 0.028, 0.016, 0.006, BX, 0.017, z), '#8a5c35');
    o.add(block(0.022, 0.092, 0.022, 0.006, BX, 0, -0.065), '#7a5130');
    o.add(P.cone(0.019, 0.018, 4, BX, 0.092, -0.065), ESCURO);
    o.add(P.ico(1, 0).scale(0.006, 0.006, 0.006).translate(BX, 0.113, -0.065), CREME);
    if (!far) for (const y of [0.028, 0.066]) o.box(0.025, 0.004, 0.025, BX, y, -0.065, CREME);
    o.add(tube([[BX, 0.072, -0.058], [BX, 0.075, -0.028]], 0.0042, 0.0036, 5), '#55585a');
    o.fio([BX, 0.074, -0.027], [BX, 0.039, -0.004], 0.0028, 0.004);
    o.fio([BX + 0.004, 0.038, 0.112], [-0.235, 0.012, 0.104], 0.003, 0.006);
    for (const s of [1, -1]) o.correr(REGO.map(([x, z]) => [x, z + s * 0.017] as V2), o.seco(0.011, -0.002, 0.014, 0.003), PEDRA);
    // O sino de vaca pendurado num braço do poste.
    o.ripa([BX, 0.082, -0.065], [BX - 0.032, 0.082, -0.065], 0.005, ESCURO);
    o.add(P.cyl(0.006, 0.011, 0.018, far ? 5 : 7, BX - 0.03, 0.056, -0.065), '#c99a3a');
    if (!far) o.ripa([BX - 0.03, 0.074, -0.065], [BX - 0.03, 0.082, -0.065], 0.004, '#8a3a2a');

    // --- Os quatro canteiros, cercados de buxo.
    const canteiro = (x0: number, x1: number, z0: number, z1: number) => {
      o.laje([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], -0.002, 0.007, '#4d6630');
      o.sebe([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.014, 0.022, BUXO, true);
      for (const [x, z] of [[x0, z0], [x1, z1], [x0, z1], [x1, z0]]) o.moita(x, z, 0.0125, BUXO, undefined, 0.017, 0.012, 2);
    };
    const girassol = (x: number, z: number, h: number) => {
      o.galho([[x, 0, z], [x + 0.002, h * 0.6, z - 0.001], [x, h, z]], 0.002, 0.0015, '#4f7a30');
      o.flor([x, h, z + 0.002], 0.0155, '#ffc21a', null, [0, 0.62, 0.78], 0.1, 11);
      o.flor([x, h + 0.0012, z + 0.0034], 0.0072, '#5a3418', null, [0, 0.62, 0.78], 0.05, 7);
      for (let i = 0; i < 4; i++) o.folhao([x, h * (0.22 + i * 0.16), z], i * 2.4 + x * 30, 0.021 - i * 0.002, 0.0075, i % 2 ? '#57883a' : '#6a9a42', 0.35);
    };
    const dalia = (x: number, z: number, cor: string, r = 0.021) => {
      o.arbusto(x, 0.003, z, r * 0.8, '#47782f', { s: Math.round(Math.abs(x * 77)), h: 0.8, n: 2 });
      // Cabeças dobradas: duas ou três coroas de pétalas, uma dentro da outra.
      for (let i = 0; i < 4; i++) {
        const a = i * 2.3 + x * 40, u = r * (i ? 0.72 : 0), d: V3 = [Math.cos(a) * (i ? 0.6 : 0), 1, Math.sin(a) * (i ? 0.6 : 0)], at: V3 = [x + Math.cos(a) * u, r * (i ? 1.12 : 1.55), z + Math.sin(a) * u];
        o.flor(at, r * 0.5, cor, null, d, 0.25, 7);
        if (!far) o.flor([at[0], at[1] + r * 0.06, at[2]], r * 0.32, o.tone(cor, 1.14), null, d, 0.7, 5);
      }
    };
    const repolho = (x: number, z: number, r: number) => {
      o.roseta(x, z, r * 1.15, '#5f9272', { s: x * 40, fecha: 0.35, y: 0.006, cor2: '#8fbb86' });
      o.moita(x, z, r * 0.44, '#a9cc8c', undefined, r * 0.4, 0.01, 3);
    };
    // Ao fundo: girassóis e peônias junto da casa.
    canteiro(-0.205, -0.085, -0.127, -0.012);
    for (const [x, z, h] of [[-0.182, -0.104, 0.078], [-0.145, -0.11, 0.092], [-0.11, -0.102, 0.07]]) girassol(x, z, h);
    dalia(-0.177, -0.055, '#f07ba6', 0.025); dalia(-0.125, -0.048, '#fbd3e2', 0.025); dalia(-0.14, -0.078, '#e2487c', 0.018);
    canteiro(0.085, 0.205, -0.127, -0.012);
    for (const [x, z, h] of [[0.165, -0.107, 0.088]]) girassol(x, z, h);
    dalia(0.11, -0.094, '#c62f62', 0.023); dalia(0.125, -0.047, '#f07ba6', 0.025); dalia(0.176, -0.052, '#fbd3e2', 0.024);
    // Na frente, baixos: repolhos de um lado, dálias e margaridas do outro.
    canteiro(-0.195, -0.07, 0.165, 0.275);
    for (const [x, z] of [[-0.165, 0.195], [-0.12, 0.192], [-0.165, 0.245], [-0.115, 0.245]]) repolho(x, z, 0.022);
    canteiro(0.07, 0.195, 0.165, 0.275);
    dalia(0.103, 0.196, '#e8432a', 0.017); dalia(0.165, 0.2, '#f7931e', 0.017); dalia(0.135, 0.23, '#a8235a', 0.017);
    o.flores(o.grade(0.133, 0.253, 0.1, 0.02, 5, 1), 0.026, 0.0088, ['#fffdf2']);
    // Ervas e morangos entre os repolhos e a hera baixa ao pé da casa.
    for (let k = 0; k < 4; k++) o.almofada(-0.185 + k * 0.033, 0.219, 0.009, '#7a9a5a', k % 2 ? '#8a6cc0' : '#c8a0d8', { h: 0.018, n: 6, s: k + 1 });
    for (const [x, z, r, s] of [[-0.29, -0.14, 0.034, 1], [0.27, -0.15, 0.036, 2], [-0.325, -0.06, 0.028, 3], [0.33, 0.09, 0.027, 4]] as const) o.feto(x, z, r, s % 2 ? '#5a8f45' : '#4a7f3e', { s });
    o.beirada([[-0.3, 0.235], [-0.2, 0.31], [-0.1, 0.335], [0.1, 0.335], [0.22, 0.295], [0.31, 0.2], [0.345, 0.1], [-0.35, 0.02], [-0.355, 0.13]], 0.022, '#7f9f48', ['#fffdf2', '#e05a8a', '#f2c230']);

    // A bola de vidro no poste, ao fundo do tanque, e as roseiras de pé nas pontas da cruz.
    o.ripa([0.052, 0, -0.045], [0.052, 0.062, -0.045], 0.0045, ESCURO);
    o.add(P.ico(1, far ? 0 : 1).scale(0.017, 0.017, 0.017).translate(0.052, 0.076, -0.045), '#4f93c9', far ? {} : { soft: 80 });
    if (!far) o.add(P.ico(1, 0).scale(0.0045, 0.0045, 0.003).translate(0.046, 0.083, -0.031), '#eef8ff');
    for (const [x, z] of [[-0.052, -0.052], [-0.05, 0.287], [0.05, 0.287]]) {
      o.galho([[x, 0, z], [x + 0.001, 0.034, z]], 0.002, 0.0017, '#5a4030');
      o.arbusto(x, 0.028, z, 0.017, '#47782f', { corFlor: '#d9304a', s: 3 + Math.round(z * 9), n: 3, flores: 12, tam: 0.3 });
    }

    // As colmeias de palha no banco, à direita, e o banco de sentar.
    o.em(0.292, 0.052, -Math.PI / 2, () => {
      o.box(0.094, 0.006, 0.035, 0, 0.022, 0, ESCURO);
      for (const s of [1, -1]) o.box(0.008, 0.022, 0.03, s * 0.036, 0, 0, ESCURO);
      for (const x of [-0.025, 0.025]) {
        const aneis: [number, number][] = [[0.019, 0.028], [0.022, 0.037], [0.018, 0.043], [0.019, 0.047], [0.013, 0.057], [0.005, 0.064]];
        o.add(loft(aneis.map(([r, y]) => Array.from({ length: far ? 6 : 10 }, (_, i) => { const a = (i / (far ? 6 : 10)) * Math.PI * 2; return [x + Math.cos(a) * r, y, Math.sin(a) * r] as V3; }))), '#d6ab52', { grad: [0.75, 1.15, 0.028, 0.064] });
        o.box(0.008, 0.008, 0.002, x, 0.029, 0.021, '#3a2616');
      }
    });
    o.em(0.265, 0.172, -2.2, () => {
      o.box(0.085, 0.006, 0.026, 0, 0.02, 0, MEL);
      o.box(0.085, 0.016, 0.005, 0, 0.033, -0.015, MEL);
      for (const s of [1, -1]) o.box(0.007, 0.05, 0.007, s * 0.035, 0, -0.014, ESCURO), o.box(0.007, 0.02, 0.007, s * 0.035, 0, 0.008, ESCURO);
    });

    // O jardim de pedras: edelvais e genciana azul.
    for (const [x, z, r, h, s] of [[-0.29, 0.17, 0.02, 0.038, 1], [-0.33, 0.125, 0.019, 0.026, 2], [-0.255, 0.218, 0.019, 0.022, 3], [0.325, -0.045, 0.02, 0.034, 4], [0.34, 0.005, 0.018, 0.018, 5], [0.235, 0.262, 0.019, 0.022, 6]]) o.pedra(x, z, r, h, PEDRA, s);
    for (const [x, y, z] of [[-0.29, 0.038, 0.168], [-0.325, 0.027, 0.128], [0.322, 0.035, -0.047], [-0.252, 0.023, 0.214]]) {
      for (let i = 0; i < 3; i++) o.flor([x + Math.cos(i * 2.1 + z * 30) * 0.009, y + (i ? -0.002 : 0.002), z + Math.sin(i * 2.1 + z * 30) * 0.008], 0.0068, '#f6f6ea', '#e6c84a', [Math.cos(i * 2.1) * 0.3, 1, Math.sin(i * 2.1) * 0.3], 0.12, 7);
      o.touceira(x, z, 0.014, 7, '#8fa07a', { y: y - 0.004, s: 2 });
    }
    if (!far) o.flores([[-0.315, 0.19], [-0.297, 0.206], [-0.33, 0.171], [-0.228, 0.237], [-0.34, 0.09], [0.235, 0.286], [0.345, 0.04]], 0.022, 0.0092, ['#2745c4', '#3c5ee0'], '#4f7a3c', 0, 'tulipa');
    // Calçada de lajes até a rua e a cerca de ripas.
    if (!far) o.passos([[0.006, 0.19], [-0.008, 0.232], [0.01, 0.274], [-0.006, 0.318], [0.006, 0.362]], 0.019, '#b9b4a6');
    for (const c of [[[-0.34, -0.11], [-0.385, 0.04], [-0.355, 0.175], [-0.27, 0.285], [-0.145, 0.35], [-0.052, 0.36]], [[0.052, 0.36], [0.16, 0.345], [0.28, 0.26], [0.36, 0.14], [0.38, 0.01], [0.355, -0.075]]] as V2[][]) {
      o.cerca(c, 0.04, 0.033, '#8a6238', { t: 0.0036, travessas: far ? [0.7] : [0.34, 0.7] });
    }
  },
};
