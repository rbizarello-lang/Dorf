import { curve, lathe, loft, tube, type V3 } from '../escultura';
import { margem, type Jardim, type V2 } from './oficina';

// Provença, século XVIII: o jardim de uma bastide de Aix. A casa quadrada de reboco ocre-rosado com três fiadas de janelas de
// venezianas azul-lavanda, quatro águas baixas de telha canal sobre a génoise; o bassin comprido com a carranca na parede,
// a lavanda em fileiras, as bolas de buxo, a oliveira no vaso de Anduze, a pérgola com glicínia e o muro de pedra seca.
const REBOCO = '#e0a184', CUNHAL = '#f0e2c6', AZUL = '#7f86c4', TELHA = '#c4704a', TELHA2 = '#a9583a', PEDRA = '#ddd0b2', SECA = '#b5a788', BUXO = '#55723c', ROXO = ['#8a6cb4', '#9a7ec2', '#7b5ea4'], FERRO = '#4a4a44';

const TANQUE: V2[] = [[-0.145, -0.04], [0.145, -0.04], [0.145, 0.06], [0.12, 0.085], [-0.12, 0.085], [-0.145, 0.06]];

export const provenca: Jardim = {
  chao: [
    { poly: margem([[0.42, 0.04], [0.37, 0.2], [0.25, 0.33], [0.08, 0.41], [-0.12, 0.39], [-0.29, 0.3], [-0.4, 0.14], [-0.42, -0.06], [-0.34, -0.25], [-0.16, -0.39], [0.08, -0.41], [0.27, -0.32], [0.39, -0.15]], 34), color: '#aba56c', relva: true },
    // Saibro claro do terreiro da casa até a rua.
    { poly: margem([[0.0, -0.19], [0.2, -0.18], [0.3, -0.04], [0.26, 0.13], [0.09, 0.19], [0.06, 0.3], [0.07, 0.41], [-0.07, 0.4], [-0.06, 0.28], [-0.12, 0.18], [-0.27, 0.11], [-0.29, -0.07], [-0.18, -0.19]], 34), color: '#e6d5ae' },
  ],
  agua: [{ poly: TANQUE, y: 0.007, fundo: '#2f6670', fundura: 0.026 }],
  plantas: [
    ['tree:cypress', -0.225, -0.285, 0.92, '#2f4a32'], ['tree:cypress', 0.215, -0.29, 0.82, '#38553a'], ['tree:cypress', 0.27, -0.255, 0.62, '#2a4430'],
    ['tree:plane', -0.335, -0.11, 0.66, '#86a04c'], ['tree:oldolive', 0.345, -0.13, 0.66, '#97a27a'], ['tree:aleppo', -0.05, -0.38, 0.55, '#6f8a48'],
  ],
  gente: [['folk:plain', -0.07, 0.125, 2.75], ['folk:plain', 0.285, 0.045, -1.9]],
  kit: (o) => {
    const { P, far } = o;
    // --- A bastide: soco, três fiadas de vãos, cunhais e a porta em arco.
    const HZ = -0.245, W = 0.288, D = 0.12, F = HZ + D / 2, piso = 0.02, H = 0.146, topo = piso + H;
    o.box(W + 0.012, piso, D + 0.012, 0, 0, HZ, '#b6a78a');
    o.parede(W, H, D, 0, piso, HZ, REBOCO);
    if (!far) for (const s of [1, -1]) for (let k = 0; k < 10; k++) {
      const w = k % 2 ? 0.013 : 0.02;
      o.box(w, 0.012, 0.004, s * (W / 2 - w / 2 + 0.002), piso + 0.002 + k * 0.0144, F, CUNHAL);
    }
    // Só algumas acesas à noite: a fachada inteira estourava.
    const vao = (x: number, y: number, h: number, w = 0.02) => {
      const de = o.parts.length, acesa = o.jit(x * 900 + y * 400) > 0.66;
      o.janela(x, y, F, w, h, CUNHAL, acesa ? '#ffd98a' : '#64788c', AZUL);
      if (!acesa) o.parts[de + 1].glow = 0;
    };
    for (const k of [-2, -1, 1, 2]) { vao(k * 0.058, piso + 0.012, 0.034); vao(k * 0.058, piso + 0.064, 0.042); vao(k * 0.058, piso + 0.12, 0.021, 0.018); }
    vao(0, piso + 0.064, 0.044, 0.022);
    vao(0, piso + 0.12, 0.021, 0.018);
    for (const s of [1, -1]) for (const z of [HZ - 0.027, HZ + 0.027]) o.em(s * W / 2, z, s * Math.PI / 2, () => {
      for (const [y, h] of [[piso + 0.012, 0.034], [piso + 0.064, 0.042], [piso + 0.12, 0.021]]) { o.placa(0.025, h + 0.007, 0, y - 0.0035, 0.0008, CUNHAL); o.placa(0.018, h, 0, y, 0.0016, '#64788c'); }
    });
    o.porta(0, piso, F, 0.028, 0.052, CUNHAL, '#6d77a8', true);
    o.degraus(0, F, piso, 0.062, 3, PEDRA);
    // Génoise: as duas fiadas de telhas em balanço, com os dentes das telhas emborcadas.
    o.box(W + 0.014, 0.005, D + 0.014, 0, topo, HZ, TELHA2);
    o.box(W + 0.02, 0.003, D + 0.02, 0, topo + 0.005, HZ, CUNHAL);
    o.box(W + 0.03, 0.005, D + 0.03, 0, topo + 0.008, HZ, TELHA);
    if (!far) for (let k = 0; k < 17; k++) o.box(0.0075, 0.005, 0.004, (k - 8) * 0.018, topo + 0.0035, F + 0.0135, '#d98a62');
    // Telhado baixo de quatro águas, com as canaletas descendo do cume ao beiral.
    const ye = topo + 0.017, rise = 0.046, cume = 0.13, rw = W + 0.042, rd = D + 0.042;
    o.quatroAguas(rw, rd, ye, rise, cume, TELHA, { z: HZ });
    if (!far) {
      const hw = rw / 2, hd = rd / 2, tw = cume / 2;
      for (let k = 0; k < 15; k++) {
        const x = (k - 7) * (rw / 15.6), t = Math.min(1, (hw - Math.abs(x)) / (hw - tw));
        for (const s of [1, -1]) o.ripa([x, ye + 0.001, HZ + s * hd], [x, ye + rise * t + 0.001, HZ + s * hd * (1 - t)], 0.0033, k % 2 ? TELHA2 : '#d4845a');
      }
      for (const s of [1, -1]) for (const q of [1, -1]) o.ripa([s * hw, ye + 0.002, HZ + q * hd], [s * tw, ye + rise + 0.002, HZ], 0.0055, TELHA2);
    }
    o.add(tube([[-cume / 2 - 0.004, ye + rise + 0.001, HZ], [cume / 2 + 0.004, ye + rise + 0.001, HZ]], 0.005, 0.005, far ? 4 : 6), TELHA2);
    for (const s of [1, -1]) {
      o.box(0.022, 0.038, 0.018, s * 0.074, ye + rise - 0.018, HZ - 0.012, '#e8b898');
      o.box(0.027, 0.005, 0.023, s * 0.074, ye + rise + 0.02, HZ - 0.012, CUNHAL);
      o.duasAguas(0.024, 0.022, ye + rise + 0.027, 0.008, TELHA2, { x: s * 0.074, z: HZ - 0.012, t: 0.004 });
    }

    // --- O bassin: guia de pedra larga, a parede da fonte e a carranca que jorra.
    o.correr(TANQUE, o.seco(0.019, 0, 0.018, 0.004), PEDRA, { grad: [0.82, 1.06, 0, 0.018] }, true);
    const parede: V2[] = [[-0.05, 0.001], [0.05, 0.001], [0.05, 0.05], [0.032, 0.056], [0.022, 0.07], [0, 0.077], [-0.022, 0.07], [-0.032, 0.056], [-0.05, 0.05]];
    o.add(loft([parede.map(([x, y]) => [x, y, -0.066] as V3), parede.map(([x, y]) => [x, y, -0.043] as V3)]), '#d3c3a0', { grad: [0.82, 1.08, 0, 0.077] });
    o.add(tube(parede.slice(2).map(([x, y]) => [x, y + 0.002, -0.0545] as V3), 0.0045, 0.0045, far ? 3 : 5), PEDRA);
    for (const s of [1, -1]) {
      o.box(0.016, 0.056, 0.028, s * 0.055, 0, -0.054, PEDRA);
      o.add(P.ico(0.0095, 0).translate(s * 0.055, 0.064, -0.054), PEDRA);
    }
    o.add(P.ico(0.0165, 0).scale(1, 1.05, 0.55).translate(0, 0.045, -0.042), '#b3a284', far ? {} : { soft: 45 });
    if (!far) {
      for (const s of [1, -1]) o.add(P.oct(0.0035).translate(s * 0.0062, 0.05, -0.032), '#6e6250');
      o.add(P.ico(0.004, 0).scale(1, 1.2, 1).translate(0, 0.044, -0.031), PEDRA);
      o.add(P.oct(0.0045).scale(1.2, 0.8, 0.7).translate(0, 0.036, -0.032), '#4d4438');
      for (let k = 0; k < 7; k++) o.add(P.oct(0.0055).translate(Math.cos(-0.5 + k * 0.67) * 0.019, 0.045 + Math.sin(-0.5 + k * 0.67) * 0.019, -0.042), '#9c8c6c');
    }
    o.fio([0, 0.036, -0.03], [0, 0.009, 0.018], 0.0034, 0.009);
    for (const s of [1, -1]) o.fio([s * 0.055, 0.03, -0.038], [s * 0.066, 0.008, -0.01], 0.0016, 0.006);

    // --- Lavanda em fileiras roliças, dos dois lados do caminho.
    // Cada pé é uma almofada baixa de onde as espigas saem abertas, em leque; os pés se encostam na fileira.
    const fileira = (path: V2[], s: number) => {
      o.correr(path, [[-0.019, 0], [-0.013, 0.006], [0.013, 0.006], [0.019, 0]], '#8c9c78');
      curve(path.map(([x, z]) => [x, 0, z] as V3), far ? 4 : 6).forEach(([x, , z], k) => {
        const j = o.jit(k * 3 + s), cor = ROXO[(k + s + 20) % 3];
        o.almofada(x, z, 0.0175, '#8c9c78', cor, { h: 0.034 + j * 0.006, n: 11, s: k + s });
      });
    };
    for (const s of [1, -1]) {
      fileira([[s * 0.095, 0.205], [s * 0.102, 0.28], [s * 0.098, 0.35]], 4 + s);
      fileira([[s * 0.152, 0.17], [s * 0.162, 0.25], [s * 0.155, 0.33]], 7 + s);
      fileira([[s * 0.21, 0.15], [s * 0.222, 0.22], [s * 0.214, 0.29]], 9 + s);
    }
    // Bolas de buxo nas quinas do tanque e junto da porta.
    for (const [x, z, r, k] of [[-0.172, 0.095, 0.022, 1], [0.172, 0.095, 0.022, 2], [-0.175, -0.058, 0.019, 3], [0.175, -0.058, 0.019, 4], [-0.058, -0.155, 0.015, 5], [0.058, -0.155, 0.015, 6], [-0.135, -0.165, 0.019, 7], [0.135, -0.165, 0.019, 8]]) o.moita(x, z, r, BUXO, undefined, r * 1.05, 0, k);
    // Vasos de Anduze, verniz verde escorrido de ocre, com a guirlanda e uma oliveirinha ou um buxo.
    const anduze = (x: number, z: number, k: number, oliva: boolean) => {
      const perfil: V2[] = [[0.0075, 0], [0.009, 0.004], [0.006, 0.008], [0.0135, 0.018], [0.0165, 0.029], [0.0185, 0.033], [0.0185, 0.037], [0, 0.036]];
      o.add(lathe(perfil.map(([r, y]) => [r * k, y * k]), far || k < 1 ? 6 : 8, x, z), '#4d8260', { grad: [1.25, 0.82, 0.008, 0.034 * k], ...(far ? {} : { soft: 40 }) });
      if (!far) for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.8; o.add(P.oct(0.004 * k).translate(x + Math.cos(a) * 0.0158 * k, (i % 2 ? 0.026 : 0.023) * k, z + Math.sin(a) * 0.0158 * k), '#d6a645'); }
      if (!oliva) return o.moita(x, z, 0.015 * k, BUXO, undefined, 0.017 * k, 0.034 * k, 9);
      o.galho([[x, 0.034 * k, z], [x + 0.004, 0.048 * k, z + 0.002], [x - 0.002, 0.064 * k, z]], 0.003 * k, 0.0018 * k, '#7a6650');
      o.arbusto(x, 0.056 * k, z, 0.0175 * k, '#93a487', { s: 4, h: 0.85, n: 5 });
    };
    anduze(-0.175, 0.032, 1, true); anduze(0.175, 0.032, 1, true);
    anduze(-0.045, 0.375, 0.7, false); anduze(0.045, 0.375, 0.7, false);

    // --- A pérgola de ferro com glicínia, a mesa e as duas cadeiras.
    o.em(0.275, 0.06, -0.22, () => {
      const w = 0.042, d = 0.062, h = 0.082;
      for (const x of [w, -w]) {
        for (const z of [d, -d]) o.box(0.0046, h, 0.0046, x, 0, z, FERRO);
        o.ripa([x, h, -d - 0.012], [x, h, d + 0.012], 0.0046, '#6b5136');
      }
      for (let k = 0; k < 5; k++) o.ripa([-w - 0.012, h + 0.004, (k - 2) * 0.031], [w + 0.012, h + 0.004, (k - 2) * 0.031], 0.0036, '#6b5136');
      o.add(tube([[w, 0, -d], [w + 0.006, 0.03, -d + 0.004], [w - 0.002, 0.055, -d - 0.004], [w, h + 0.004, -d]], 0.005, 0.003, 4), '#7a604a');
      // Folhagem rala em cima (vê-se a mesa) e os cachos roxos da glicínia pendurados na beira.
      o.trepadeira([[w + 0.002, 0.03, -d], [w + 0.002, h + 0.006, -d], [w + 0.002, h + 0.01, 0], [w - 0.004, h + 0.008, d]], 0.0125, 0.02, '#6f9048', '#b39ae0', 2, 3);
      o.trepadeira([[w, h + 0.01, -d], [0, h + 0.012, -d + 0.008], [-w, h + 0.01, -d], [-w - 0.002, h + 0.009, 0.01]], 0.0125, 0.021, '#83a358', '#a48ad6', 5, 3);
      for (let k = 0; k < (far ? 7 : 15); k++) {
        const borda = (k + 2) % 3, x = borda === 2 ? (o.jit(k + 9) - 0.5) * 2 * w : (borda ? 1 : -1) * (w + 0.0155), z = borda === 2 ? (k % 2 ? -d - 0.015 : d + 0.008) : (o.jit(k * 2) - 0.55) * 2 * d;
        // O cacho pende: a espiga de cabeça para baixo.
        const len = 0.028 + o.jit(k + 3) * 0.016;
        o.cacho([x, h + 0.004, z], len, 0.0078, k % 3 ? '#a48ad6' : '#bba4e6');
      }
      o.add(P.cyl(0.018, 0.018, 0.004, far ? 6 : 9, 0, 0.03, 0.012), '#ece6d8');
      o.add(P.cyl(0.0025, 0.004, 0.03, 4, 0, 0, 0.012), FERRO);
      if (!far) for (const s of [1, -1]) {
        o.box(0.016, 0.003, 0.016, s * 0.028, 0.019, 0.014, FERRO);
        o.box(0.003, 0.022, 0.016, s * 0.036, 0.02, 0.014, FERRO);
        o.box(0.012, 0.019, 0.012, s * 0.028, 0, 0.014, '#3c3c38');
      }
      if (!far) o.add(P.cyl(0.003, 0.004, 0.012, 5, 0.005, 0.034, 0.01), '#8c2f3a');
    });

    // --- Muro de pedra seca em parte do contorno, de pedras assentadas em duas fiadas.
    const seco = (a0: number, a1: number, s: number) => {
      const R = 0.398, n = Math.round(((a1 - a0) * R) / (far ? 0.05 : 0.037));
      for (let k = 0; k <= n; k++) {
        const a = a0 + ((a1 - a0) * k) / n, x = Math.cos(a) * R, z = Math.sin(a) * R;
        o.pedra(x, z, 0.0175, 0.026, SECA, s + k);
        if (k < n && !far && k % 2 === 0) { const b = a + (a1 - a0) / n / 2; o.pedra(Math.cos(b) * R, Math.sin(b) * R, 0.0135, 0.018, '#c6b898', s + k + 50, 0.017); }
      }
    };
    seco(2.45, 3.05, 1); seco(3.7, 4.2, 30); seco(5.35, 6.15, 60); seco(0.3, 1.05, 90);
    // Tufos de alecrim, papoulas e íris na beira do muro.
    for (const [x, z, k] of [[-0.35, 0.12, 1], [-0.31, 0.2, 2], [0.33, 0.16, 3], [0.27, 0.25, 4], [-0.335, -0.19, 5], [0.325, -0.18, 6], [-0.27, 0.15, 7], [-0.275, 0.215, 8]]) o.almofada(x, z, 0.019, '#7c8c5c', k % 3 ? '#8f9f6a' : '#9aa8d8', { h: 0.03, n: 10, s: k });
    // Agaves, capim dourado e as roseiras que sobem na fachada.
    for (const [x, z, r, s] of [[0.36, 0.06, 0.026, 1], [-0.365, 0.03, 0.024, 2], [-0.23, 0.31, 0.022, 3]] as const) o.touceira(x, z, r * 1.25, 13, '#8fa68c', { w: 0.0042, alto: 0.62, raio: 0.004, s });
    for (const [x, z, h, s] of [[0.28, 0.265, 0.036, 1], [-0.31, 0.24, 0.034, 2], [0.375, -0.02, 0.034, 3], [-0.3, -0.03, 0.032, 4], [0.235, 0.32, 0.03, 5]] as const) o.touceira(x, z, h, 16, s % 2 ? '#c6b264' : '#b2a85a', { w: 0.0019, alto: 0.78, raio: 0.011, s });
    for (const s of [1, -1]) o.trepadeira([[s * 0.036, 0.004, F + 0.007], [s * 0.034, 0.045, F + 0.006], [s * 0.026, 0.07, F + 0.006], [s * 0.052, 0.082, F + 0.006]], 0.0085, 0.013, '#5f8240', s > 0 ? '#f0a0b0' : '#f6e6d8', 3 + s, 4);
    o.flores([[0.29, 0.19], [0.305, 0.205], [0.32, 0.215], [0.24, 0.28], [0.255, 0.292], [-0.25, 0.29], [-0.265, 0.275], [-0.232, 0.3], [-0.33, 0.165]], 0.026, 0.0098, ['#d8402c', '#e8c84a']);
  },
};
