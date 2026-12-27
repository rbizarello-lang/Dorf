import { block, curve, loft, tube, type V3 } from '../escultura';
import { elipse, margem, type Jardim, type V2 } from './oficina';

// Inverno Nórdico: a casa longa de tábuas alcatroadas e turfa, com portal talhado e cabeças de dragão nas empenas, junto de uma poça
// quente como a Snorralaug de Reykholt (anel de pedra cortada, degraus e o canal que traz a água da fonte). O horto é o kvanngard de
// Voss (angélica cercada de skigard), com a pedra rúnica, o fogo, a lenha e os zimbros. A neve das faces de cima vem do material,
// por isso o contorno é sempre de madeira e pedra escuras.
const BREU = '#3a281e', TABUA = '#553a29', TALHA = '#a8763f', TURFA = '#6b6b3c', PEDRA = '#77736d', LAJE = '#98928a', VARA = '#6e5844', ZIMBRO = '#2c4a3c';

/** Centro e raio de dentro da poça. */
const PX = 0.0, PZ = 0.06, PR = 0.118;
/** O canal de pedra que traz a água da fonte, à direita. */
const CANAL: V2[] = [[0.275, -0.07], [0.215, -0.045], [0.17, 0.0], [0.12, 0.03]];
const faixa = (w: number): V2[] => [...CANAL.map(([x, z]) => [x - w, z - w] as V2), ...CANAL.map(([x, z]) => [x + w, z + w] as V2).reverse()];

export const inverno: Jardim = {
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
    ['tree:spire', -0.2, -0.34, 0.6, '#24493f'], ['tree:conifer', 0.21, -0.335, 0.62, '#2e5a4c'],
  ],
  fogo: [[0.235, 0.012, 0.205, 0.3], [-0.078, 0.064, -0.128, 0.13], [0.078, 0.064, -0.128, 0.13]],
  fumaca: [[-0.035, 0.02, 0.03], [0.05, 0.02, 0.085], [0.28, 0.03, -0.075]],
  gente: [['folk:plain', -0.175, 0.145, 2.1]],
  kit: (o) => {
    const { P, far } = o;
    // --- A casa longa
    const HZ = -0.26, W = 0.29, D = 0.11, base = 0.014, H = 0.066, F = HZ + D / 2, topo = base + H;
    o.add(block(W + 0.022, base + 0.002, D + 0.022, 0.005, 0, -0.002, HZ), PEDRA);
    o.parede(W, H, D, 0, base, HZ, BREU);
    // Tábuas em pé com mata-junta, na frente e nas empenas.
    if (!far) for (let k = 0; k < 17; k++) o.box(0.009, H, 0.004, (k - 8) * 0.0168, base, F, k % 2 ? TABUA : '#4a3224');
    for (const s of [1, -1]) {
      o.box(0.014, H + 0.006, 0.014, s * W / 2, base, F, BREU);
      o.box(0.008, 0.006, D + 0.004, s * W / 2, topo - 0.008, HZ, TALHA);
    }
    o.box(W + 0.006, 0.007, 0.008, 0, topo - 0.008, F + 0.001, TALHA);
    for (const x of [-0.11, -0.076, 0.076, 0.11]) o.janela(x, base + 0.022, F + 0.002, 0.014, 0.027, TALHA, '#ffcf7a', undefined, true);

    // O telhado íngreme de turfa, com o tronco que a segura no beiral.
    const RD = D + 0.052, rise = 0.128;
    /**
     * Telhado de turfa de dois caimentos: o pé é íngreme (a relva fica à vista) e o alto, mais deitado, junta a neve.
     * Cumeeira em x.
     */
    const turfa = (len: number, d: number, y: number, alto: number, z: number, t: number) => {
      const hd = d / 2, sec = (x: number): V3[] => [[x, y, z + hd], [x, y + alto * 0.48, z + hd * 0.7], [x, y + alto, z], [x, y + alto * 0.48, z - hd * 0.7], [x, y, z - hd], [x, y - t, z - hd], [x, y + alto - t * 1.5, z], [x, y - t, z + hd]];
      o.add(loft([sec(-len / 2), sec(len / 2)], [false, false]), TURFA, { grad: [0.85, 1.15, y, y + alto] });
      // As bordas do corte, em tiras (o leque das tampas não serve num contorno em V).
      const s = sec(0);
      for (const e of [-1, 1]) for (const [a, b, c, d2] of [[0, 1, 6, 7], [1, 2, 6, 6], [2, 3, 6, 6], [3, 4, 5, 6]]) {
        const q = (i: number): V3 => [e * len / 2, s[i][1], s[i][2]];
        o.add(loft([[q(a), q(b), q(c), q(d2)], [q(a), q(b), q(c), q(d2)].map(([x, py, pz]) => [x - e * 0.001, py, pz] as V3)]), '#4a3b28');
      }
    };
    turfa(W + 0.028, RD, topo, rise, HZ, 0.016);
    for (const s of [1, -1]) {
      // Empena de tábuas e a fresta acesa lá no alto.
      const x = s * (W / 2);
      o.add(loft([[[x, topo - 0.004, HZ + D / 2], [x, topo - 0.004, HZ - D / 2], [x, topo + rise * 0.72, HZ]], [[x + s * 0.008, topo - 0.004, HZ + D / 2], [x + s * 0.008, topo - 0.004, HZ - D / 2], [x + s * 0.008, topo + rise * 0.72, HZ]]]), TABUA);
      o.box(0.003, 0.022, 0.012, x + s * 0.009, topo + 0.028, HZ, '#ffcf7a', { glow: 1 });
      o.add(tube([[-W / 2 - 0.016, topo - 0.004, HZ + s * RD / 2], [W / 2 + 0.016, topo - 0.004, HZ + s * RD / 2]], 0.0062, 0.0062, far ? 4 : 6), VARA);
    }
    // Tufos de capim seco que escapam da neve.
    if (!far) for (let k = 0; k < 26; k++) {
      const x = ((k % 13) - 6) * 0.023 + (k > 12 ? 0.011 : 0), f = k > 12 ? 0.44 : 0.12;
      o.add(P.cone(0.0055, 0.018, 3, x, topo + rise * f - 0.004, HZ + (RD / 2) * (1 - f * 0.625) + 0.001), k % 3 ? '#b59a55' : '#7d6c3a');
    }
    o.add(tube([[-W / 2 - 0.01, topo + rise + 0.001, HZ], [W / 2 + 0.01, topo + rise + 0.001, HZ]], 0.006, 0.006, far ? 4 : 6), BREU);

    /** Cabeça de dragão talhada: o pescoço sobe e se curva para `(dx, dz)`, com a boca aberta. */
    const dragao = (x: number, y: number, z: number, dx: number, dz: number) => {
      const at = (u: number, h: number): V3 => [x + dx * u, y + h, z + dz * u];
      o.add(tube(curve([at(-0.004, -0.008), at(0.008, 0.012), at(0.004, 0.028), at(0.018, 0.036)], far ? 3 : 7), 0.0058, 0.0046, far ? 4 : 6), BREU);
      o.add(tube([at(0.014, 0.036), at(0.034, 0.037)], 0.0062, 0.0028, far ? 4 : 5), BREU);
      if (far) return;
      o.add(tube([at(0.016, 0.031), at(0.031, 0.024)], 0.0032, 0.0012, 4), BREU);
      o.add(tube([at(0.016, 0.04), at(0.006, 0.052), at(-0.004, 0.05)], 0.0022, 0.0008, 4), TALHA);
    };
    /** Tábuas de empena que se cruzam no alto. `eixo` é o lado para onde a água desce. */
    const empena = (x: number, z: number, y: number, meia: number, alto: number, eixo: 'x' | 'z') => {
      for (const s of [1, -1]) {
        const p = (u: number, h: number): V3 => eixo === 'x' ? [x + s * u, y + h, z] : [x, y + h, z + s * u];
        o.ripa(p(meia, -0.008), p(-meia * 0.13, alto * 1.13), 0.009, BREU);
        if (!far) o.ripa(p(meia * 0.86, -0.012), p(0, alto - 0.014), 0.004, TALHA);
      }
    };
    for (const s of [1, -1]) {
      const x = s * (W / 2 + 0.018);
      empena(x, HZ, topo, RD / 2, rise, 'z');
      dragao(x, topo + rise + 0.004, HZ, s, 0);
    }

    // O portal: alpendre de empena para a frente, esteios talhados e a porta em arco com moldura.
    const PF = F + 0.048, ph = topo + 0.008, prise = 0.072, pw = 0.106;
    o.box(pw - 0.016, H + 0.008, 0.016, 0, base, F, BREU);
    for (const s of [1, -1]) {
      o.coluna(s * 0.042, PF - 0.008, 0.004, ph - 0.004, 0.0062, TABUA, TALHA);
      o.box(0.007, 0.008, 0.052, s * 0.042, ph - 0.008, F + 0.022, BREU);
    }
    o.em(0, F + 0.022, Math.PI / 2, () => turfa(0.062, pw + 0.014, ph, prise, 0, 0.01));
    const zg = PF - 0.004;
    o.add(loft([zg - 0.008, zg].map((z) => [[0.046, ph - 0.003, z], [-0.046, ph - 0.003, z], [0, ph + prise * 0.86, z]] as V3[])), TABUA);
    o.box(0.1, 0.008, 0.009, 0, ph - 0.006, zg, TALHA);
    empena(0, zg + 0.008, ph, pw / 2 + 0.007, prise, 'x');
    dragao(0, ph + prise + 0.006, zg + 0.006, 0, 1);
    // O entalhe do tímpano: o nó redondo e as duas serpentes.
    const no = (cx: number, cy: number, r: number, z: number, esp: number) => o.add(tube(Array.from({ length: far ? 7 : 13 }, (_, k) => { const a = (k / (far ? 6 : 12)) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z] as V3; }), esp, esp, 4), TALHA);
    no(0, ph + 0.025, 0.012, zg + 0.001, 0.0024);
    o.porta(0, base, F + 0.01, 0.038, 0.058, TALHA, '#2a1a12', true);
    o.add(tube(Array.from({ length: far ? 5 : 11 }, (_, k) => { const a = Math.PI * (k / (far ? 4 : 10)); return [Math.cos(a) * 0.025, base + 0.039 + Math.sin(a) * 0.025, F + 0.013] as V3; }), 0.004, 0.004, 5), TALHA);
    for (const s of [1, -1]) {
      o.box(0.008, 0.042, 0.006, s * 0.025, base, F + 0.012, TALHA);
      // Tocha no suporte de ferro.
      o.add(P.cyl(0.0055, 0.0026, 0.016, 5, s * 0.075, 0.05, -0.128), '#2a2624');
      o.ripa([s * 0.075, 0, -0.128], [s * 0.075, 0.052, -0.128], 0.004, BREU);
    }
    if (!far) for (const y of [0.024, 0.044]) o.box(0.03, 0.0025, 0.001, 0, base + y, F + 0.0125, '#8a8580');
    o.degraus(0, PF - 0.004, base, 0.07, 2, LAJE);
    // A abertura da fumaça na cumeeira, com o seu telhadinho.
    o.box(0.034, 0.02, 0.026, 0.07, topo + rise - 0.006, HZ, BREU);
    o.duasAguas(0.042, 0.042, topo + rise + 0.012, 0.022, TABUA, { x: 0.07, z: HZ, t: 0.005 });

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
    for (const [x, z, r, s] of [[-0.19, -0.2, 0.03, 1], [0.175, -0.205, 0.032, 2], [0.215, -0.155, 0.022, 3], [-0.33, 0.12, 0.03, 4], [0.35, -0.005, 0.026, 5], [0.09, 0.3, 0.022, 6], [-0.1, 0.29, 0.024, 7], [-0.28, 0.185, 0.02, 8]] as const) {
      o.arbusto(x, 0, z, r, s % 2 ? ZIMBRO : '#345546', { s, h: 1.05, n: 5 });
      for (let k = 0; k < (far ? 0 : 5); k++) { const a = k * 2.4 + s; o.fruta([x + Math.cos(a) * r * 0.85, r * (0.5 + (k % 3) * 0.25), z + Math.sin(a) * r * 0.85], 0.0024, '#3d5aa0'); }
    }
    // Onde a poça derrete a neve: fetos, juncos, musgo florido e as urzes roxas.
    for (const [x, z, r, s] of [[-0.14, 0.16, 0.03, 1], [0.135, 0.165, 0.028, 2], [-0.165, -0.02, 0.026, 3], [0.1, -0.085, 0.024, 4]] as const) o.feto(x, z, r, s % 2 ? '#5a8a4a' : '#4a7a46', { s });
    for (const [x, z, h, s] of [[0.155, 0.09, 0.034, 1], [-0.155, 0.075, 0.032, 2], [0.06, 0.205, 0.03, 3], [-0.075, 0.195, 0.03, 4]] as const) o.touceira(x, z, h, 13, s % 2 ? '#8a9a58' : '#a39a5e', { w: 0.002, alto: 0.84, raio: 0.009, s });
    for (const [k, [x, z]] of ([[-0.125, 0.205], [-0.105, 0.222], [0.165, 0.13], [0.12, 0.2], [-0.17, 0.11], [0.02, 0.232]] as V2[]).entries()) o.almofada(x, z, 0.013, '#5d6e4a', k % 2 ? '#a85a94' : '#c07ab0', { h: 0.02, n: 10, s: k + 1 });
  },
};
