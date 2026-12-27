import { curve, loft, tube, type V3 } from '../escultura';
import { elipse, margem, type Jardim, type V2 } from './oficina';

// Holanda, século XVII: o jardim de uma buitenplaats do Vecht no gosto barroco de Het Loo. A casa de campo clássica de tijolo com
// cunhais claros, telhado alto de ardósia e frontão curvo; o espelho d'água de cantos recortados com repuxo e cisne; os parterres
// simétricos de buxo cheios de tulipas por cor, as laranjeiras em caixas brancas, teixos em cone e a theekoepel num canto.
const TIJOLO = '#b45f4a', CLARO = '#f1e6d2', ARDOSIA = '#55657c', VERDE = '#2f5c46', BUXO = '#3f6b35', TEIXO = '#2c5237', PEDRA = '#d9d2bf', CHUMBO = '#3e4756';

const LAGO: V2[] = [[-0.085, -0.09], [0.085, -0.09], [0.085, -0.065], [0.11, -0.065], [0.11, 0.135], [0.085, 0.135], [0.085, 0.16], [-0.085, 0.16], [-0.085, 0.135], [-0.11, 0.135], [-0.11, -0.065], [-0.085, -0.065]];

export const holanda: Jardim = {
  chao: [
    { poly: margem([[0.42, 0.03], [0.37, 0.19], [0.27, 0.31], [0.1, 0.4], [-0.1, 0.4], [-0.28, 0.31], [-0.38, 0.18], [-0.42, 0.0], [-0.38, -0.17], [-0.26, -0.33], [-0.08, -0.4], [0.1, -0.4], [0.27, -0.32], [0.38, -0.17]], 34), color: '#77a04a', relva: true },
    // Saibro de conchas em volta da água e até a rua.
    { poly: [[-0.29, -0.14], [-0.2, -0.2], [0.2, -0.2], [0.29, -0.14], [0.29, 0.19], [0.16, 0.24], [0.05, 0.25], [0.045, 0.4], [-0.045, 0.4], [-0.05, 0.25], [-0.16, 0.24], [-0.29, 0.19]], color: '#e2d6b8' },
  ],
  agua: [{ poly: LAGO, y: 0.007, fundo: '#3c6a62', fundura: 0.026 }],
  plantas: [
    ['tree:round', -0.335, -0.17, 0.75, '#5f9a4a'], ['tree:round', 0.34, -0.06, 0.62, '#5f9a4a'], ['tree:apple', -0.35, 0.09, 0.6, '#6f9e48'],
    ['tree:pollard', 0.35, 0.09, 0.6, '#8fa878'], ['tree:alder', -0.14, -0.375, 0.6, '#3a7a4e'], ['tree:alder', 0.05, -0.385, 0.55, '#2f6e48'],
    ['lily', -0.07, 0.125, 0.5, '#5f8a42', 0.002], ['lily', 0.072, -0.052, 0.45, '#6a9448', 0.002],
  ],
  gente: [['folk:plain', -0.148, 0.19, 2.4], ['folk:plain', 0.146, 0.205, -2.5]],
  kit: (o) => {
    const { P, far } = o;
    // --- A casa: soco de pedra, dois andares de cinco vãos, cunhais alternados e cornija.
    const HZ = -0.25, W = 0.29, D = 0.11, piso = 0.022, H = 0.108, F = HZ + D / 2, topo = piso + H;
    o.box(W + 0.012, piso, D + 0.012, 0, 0, HZ, '#a9a394', { grad: [0.8, 1.05, 0, piso] });
    o.parede(W, H, D, 0, piso, HZ, TIJOLO);
    o.parede(0.075, H, 0.012, 0, piso, F, '#bd6852');
    if (!far) for (const s of [1, -1]) for (let k = 0; k < 7; k++) {
      const w = k % 2 ? 0.012 : 0.019, y = piso + 0.002 + k * 0.0152;
      o.box(w, 0.012, 0.004, s * (W / 2 - w / 2 + 0.002), y, F, CLARO);
      o.box(0.004, 0.012, w, s * W / 2, y, F - w / 2 + 0.002, CLARO);
    }
    o.box(W + 0.008, 0.004, D + 0.008, 0, piso + 0.053, HZ, CLARO);
    o.box(W + 0.012, 0.006, D + 0.012, 0, topo - 0.004, HZ, CLARO);
    o.box(W + 0.022, 0.005, D + 0.022, 0, topo + 0.002, HZ, '#fbf5e8');
    const caixilho = (x: number, y: number, z: number, h: number) => {
      // Só algumas acesas à noite: a fachada inteira estourava.
      const de = o.parts.length, acesa = o.jit(x * 900 + y * 400) > 0.66;
      o.janela(x, y, z, 0.019, h, '#fdfaf0', acesa ? '#ffd98a' : '#64788c', VERDE);
      if (!acesa) o.parts[de + 1].glow = 0;
      if (!far) for (const f of [0.78]) o.box(0.019, 0.0014, 0.0014, x, y + h * f, z + 0.0021, '#fdfaf0');
    };
    for (const k of [-2, -1, 1, 2]) { caixilho(k * 0.059, piso + 0.012, F, 0.036); caixilho(k * 0.059, piso + 0.064, F, 0.034); }
    caixilho(0, piso + 0.064, F + 0.006, 0.034);
    if (!far) for (const s of [1, -1]) for (const z of [HZ - 0.025, HZ + 0.025]) for (const y of [piso + 0.012, piso + 0.064]) o.em(s * W / 2, z, s * Math.PI / 2, () => { o.placa(0.026, 0.041, 0, y - 0.0035, 0.0008, '#fdfaf0'); o.placa(0.019, 0.034, 0, y, 0.0016, '#64788c'); });
    // Porta com bandeira em arco, verga de pedra, escadinha e os balaústres dela.
    o.porta(0, piso, F + 0.006, 0.024, 0.046, CLARO, '#27463a', true);
    o.box(0.036, 0.004, 0.006, 0, piso + 0.05, F + 0.008, CLARO);
    o.degraus(0, F + 0.006, piso, 0.054, 3, PEDRA);
    if (!far) for (const s of [1, -1]) {
      o.ripa([s * 0.033, piso + 0.018, F + 0.008], [s * 0.033, 0.018, F + 0.04], 0.0022, CHUMBO);
      o.box(0.0026, 0.02, 0.0026, s * 0.033, 0, F + 0.04, CHUMBO);
    }
    // Telhado de quatro águas, alto, com as fiadas de ardósia.
    const ye = topo + 0.008, rise = 0.064, cume = 0.17, rw = W + 0.03, rd = D + 0.034;
    o.quatroAguas(rw, rd, ye, rise, cume, ARDOSIA, { z: HZ });
    if (!far) for (let i = 1; i < 6; i++) {
      const k = i / 6, hw = rw / 2 + (cume / 2 - rw / 2) * k, hd = rd / 2 + (0.003 - rd / 2) * k, y = ye + rise * k + 0.0007;
      for (const s of [1, -1]) {
        o.ripa([-hw, y, HZ + s * hd], [hw, y, HZ + s * hd], 0.0017, '#48566c');
        o.ripa([s * hw, y, HZ - hd], [s * hw, y, HZ + hd], 0.0017, '#48566c');
      }
    }
    o.add(tube([[-cume / 2 - 0.004, ye + rise + 0.001, HZ], [cume / 2 + 0.004, ye + rise + 0.001, HZ]], 0.0046, 0.0046, far ? 4 : 6), CHUMBO);
    for (const s of [1, -1]) {
      const x = s * cume / 2;
      o.box(0.022, 0.05, 0.022, x, ye + rise - 0.022, HZ, TIJOLO);
      o.box(0.028, 0.006, 0.028, x, ye + rise + 0.028, HZ, CLARO);
      for (const dx of [-0.006, 0.006]) o.add(P.cyl(0.0032, 0.0042, 0.012, far ? 4 : 6, x + dx, ye + rise + 0.034, HZ), '#8c4a38');
      if (!far) o.add(P.oct(0.005).scale(1, 1.8, 1).translate(x * 1.12, ye + rise + 0.008, HZ), CHUMBO);
      // Lucarnas.
      const lz = HZ + rd / 2 - 0.02;
      o.parede(0.022, 0.024, 0.024, s * 0.085, ye + 0.008, lz - 0.01, CLARO);
      o.placa(0.012, 0.015, s * 0.085, ye + 0.012, lz + 0.0028, '#ffd98a', { glow: 1 });
      o.duasAguas(0.03, 0.032, 0, 0.012, CHUMBO);
      const p = o.parts[o.parts.length - 1];
      p.geo.rotateY(Math.PI / 2).translate(s * 0.085, ye + 0.033, lz - 0.01);
      p.grad = undefined;
    }
    // Frontão curvo central, baixo, com o óculo e a moldura que acompanha a curva.
    const borda: V2[] = [[-0.047, ye - 0.002], [-0.043, ye + 0.012], [-0.032, ye + 0.017], [-0.027, ye + 0.031], [-0.014, ye + 0.043], [0, ye + 0.047], [0.014, ye + 0.043], [0.027, ye + 0.031], [0.032, ye + 0.017], [0.043, ye + 0.012], [0.047, ye - 0.002]];
    const fz = F + 0.015;
    o.add(loft([borda.map(([x, y]) => [x, y, fz - 0.026] as V3), borda.map(([x, y]) => [x, y, fz] as V3)]), TIJOLO);
    o.add(tube(borda.map(([x, y]) => [x, y, fz] as V3), 0.0042, 0.0042, far ? 3 : 5), CLARO);
    o.add(P.cyl(0.011, 0.011, 0.004, far ? 6 : 10).rotateX(Math.PI / 2).translate(0, ye + 0.02, fz), CLARO);
    o.add(P.cyl(0.007, 0.007, 0.004, far ? 6 : 10).rotateX(Math.PI / 2).translate(0, ye + 0.02, fz + 0.0015), '#ffd98a', { glow: 1 });
    o.add(P.oct(0.0065).scale(1, 1.4, 1).translate(0, ye + 0.056, fz), CLARO);

    // --- O espelho d'água: a guia de pedra clara, o repuxo baixo e o cisne.
    o.correr(LAGO, o.seco(0.016, 0, 0.014, 0.003), PEDRA, { grad: [0.84, 1.05, 0, 0.014] }, true);
    o.add(P.cyl(0.011, 0.016, 0.016, far ? 6 : 8, 0, -0.004, 0.035), PEDRA);
    o.add(P.cyl(0.019, 0.01, 0.007, far ? 6 : 10, 0, 0.012, 0.035), '#c9c2ae');
    o.fio([0, 0.018, 0.035], [0, 0.064, 0.035], 0.0022, 0.004);
    for (let k = 0; k < (far ? 3 : 5); k++) {
      const a = k * (Math.PI * 2) / (far ? 3 : 5) + 0.4;
      o.fio([0, 0.06, 0.035], [Math.cos(a) * 0.024, 0.02, 0.035 + Math.sin(a) * 0.024], 0.001, 0.016);
    }
    o.em(0.052, 0.098, -0.9, () => {
      const corpo: [number, number, number, number][] = [[-0.028, 0.017, 0.002, 0.002], [-0.018, 0.013, 0.009, 0.008], [-0.002, 0.012, 0.0125, 0.009], [0.012, 0.012, 0.01, 0.0085], [0.02, 0.012, 0.004, 0.005]];
      o.add(loft(corpo.map(([z, y, rx, ry]) => Array.from({ length: far ? 5 : 8 }, (_, i) => { const a = (i / (far ? 5 : 8)) * Math.PI * 2; return [Math.cos(a) * rx, y + Math.sin(a) * ry, z] as V3; }))), '#fbfaf4', { soft: 60 });
      o.add(tube(curve([[0, 0.014, 0.014], [0, 0.026, 0.024], [0, 0.038, 0.017], [0, 0.043, 0.022]], far ? 4 : 8), 0.0044, 0.0028, far ? 4 : 5), '#fbfaf4', { soft: 60 });
      o.add(P.ico(0.0042, 0).scale(1, 0.9, 1.3).translate(0, 0.043, 0.025), '#fbfaf4');
      o.add(tube([[0, 0.042, 0.029], [0, 0.037, 0.036]], 0.0022, 0.0005, 4), '#e8822c');
      if (!far) for (const s of [1, -1]) o.add(tube([[s * 0.008, 0.017, 0.008], [s * 0.012, 0.022, -0.008], [s * 0.005, 0.022, -0.026]], 0.0038, 0.001, 4), '#eeede6');
    });

    // --- Parterres: moldura de buxo, três canteiros de tulipa de cores separadas e volutas entre eles.
    const tulipas = ['#e3283a', '#ffcc22', '#f4729f', '#ff7a1f', '#9a55e0', '#fbf6e8'];
    for (const s of [1, -1]) {
      const x = s * 0.21;
      o.laje([[x - 0.056, -0.108], [x + 0.056, -0.108], [x + 0.056, 0.168], [x - 0.056, 0.168]], 0, 0.004, '#4b5f30');
      o.sebe([[x - 0.059, -0.111], [x + 0.059, -0.111], [x + 0.059, 0.171], [x - 0.059, 0.171]], 0.013, 0.02, BUXO, true);
      for (let q = 0; q < 3; q++) {
        const z = -0.066 + q * 0.096, cor = tulipas[(s > 0 ? 0 : 3) + q];
        // Tulipas em fileiras cerradas, cada uma com as folhas largas do pé: de cima o canteiro lê como um bloco de cor.
        o.flores(o.grade(x, z, 0.094, 0.066, 5, 4), 0.022, 0.0128, [cor], '#5d8f48', 0.003, 'tulipa');
        if (q < 2) {
          const zm = z + 0.048;
          for (const t of [s]) o.sebe(curve([[x + t * 0.052, 0, zm], [x + t * 0.026, 0, zm - 0.007], [x + t * 0.008, 0, zm + 0.002], [x + t * 0.015, 0, zm + 0.011], [x + t * 0.022, 0, zm + 0.004]], far ? 4 : 7).map(([a, , b]) => [a, b] as V2), 0.01, 0.018, BUXO);
          o.moita(x - s * 0.022, zm, 0.012, BUXO, undefined, 0.026, 0, q);
          o.moita(x - s * 0.042, zm, 0.008, BUXO, undefined, 0.02, 0, q);
        }
      }
    }
    // Aos pés das sebes, moitas de lavanda, hostas e a relva que ninguém apara.
    for (const s of [1, -1]) {
      for (let k = 0; k < 4; k++) o.almofada(s * 0.31, -0.03 + k * 0.045, 0.013, '#8a9a72', k % 2 ? '#8a6cc0' : '#a088d0', { h: 0.024, n: 8, s: k + 2 });
      o.beirada([[s * 0.36, 0.05], [s * 0.35, 0.13], [s * 0.3, 0.24], [s * 0.2, 0.35], [s * 0.12, 0.385], [s * 0.24, -0.29]], 0.018, '#6f9a46', ['#fdfbf0', '#f2c230']);
    }
    // Laranjeiras em caixas brancas (as "Versailles"), em fila dos dois lados da água.
    const laranjeira = (x: number, z: number, s: number) => {
      o.moita(x, z, 0.018, '#3d7038', undefined, 0.024, 0.031, s);
      for (let k = 0; k < (far ? 3 : 9); k++) { const a = k * 2.4 + s, c = 0.9 - k * 0.15, q = Math.sqrt(1 - c * c); o.fruta([x + Math.cos(a) * q * 0.0185, 0.041 + c * 0.023, z + Math.sin(a) * q * 0.0185], 0.0033, '#f28a1c'); }
    };
    for (const s of [1, -1]) for (const [k, z] of [-0.062, 0.035, 0.132].entries()) {
      const x = s * 0.134;
      o.box(0.022, 0.021, 0.022, x, 0.002, z, '#f4f0e4', { grad: [0.84, 1.05, 0, 0.024] });
      if (!far) for (const dx of [-0.011, 0.011]) for (const dz of [-0.011, 0.011]) {
        o.box(0.0045, 0.027, 0.0045, x + dx, 0, z + dz, '#fbf8ee');
        o.add(P.oct(0.0038).translate(x + dx, 0.0295, z + dz), VERDE);
      }
      o.add(P.cyl(0.0022, 0.0028, 0.015, 4, x, 0.022, z), '#6b5138');
      laranjeira(x, z, k * 3 + s + 5);
    }
    // Teixos aparados em cone e em obelisco.
    const teixo = (x: number, z: number, r: number, h: number) => {
      o.torneado(x, z, [[r * 0.86, 0], [r, h * 0.08], [r * 0.5, h * 0.54], [0, h * 1.02]], TEIXO, { semente: Math.round(Math.abs(x * 50 + z * 90)) });
      o.moita(x, z, r * 0.26, BUXO, undefined, r * 0.28, h - r * 0.12, 3);
    };
    for (const s of [1, -1]) { teixo(s * 0.178, -0.16, 0.022, 0.085); teixo(s * 0.285, 0.2, 0.019, 0.055); teixo(s * 0.3, -0.115, 0.022, 0.078); }
    // Sebe alta podada ao fundo, com nichos de bolas, e a cerca baixa da frente com os pilares do portão.
    const fundo: V2[] = curve([[-0.3, 0, -0.22], [-0.22, 0, -0.32], [-0.1, 0, -0.355], [0.1, 0, -0.355], [0.2, 0, -0.335]], far ? 8 : 16).map(([x, , z]) => [x, z]);
    o.sebe(fundo, 0.03, 0.076, TEIXO);
    fundo.forEach(([x, z], k) => { if (k % (far ? 2 : 5) === 0) o.moita(x, z, 0.017, TEIXO, undefined, 0.018, 0.068, k); });
    for (const s of [1, -1]) {
      o.sebe([[s * 0.072, 0.362], [s * 0.15, 0.338], [s * 0.225, 0.295]], 0.016, 0.022, BUXO);
      o.box(0.018, 0.044, 0.018, s * 0.056, 0, 0.365, TIJOLO);
      o.box(0.024, 0.006, 0.024, s * 0.056, 0.044, 0.365, CLARO);
      o.add(P.ico(0.0085, 0).translate(s * 0.056, 0.058, 0.365), CLARO);
      for (let k = 0; k < 3; k++) o.moita(s * (0.09 + k * 0.052), 0.32 - k * 0.03, 0.016, BUXO, undefined, 0.019, 0, k + 2);
      o.flores(Array.from({ length: 9 }, (_, i) => [s * (0.082 + i * 0.015), 0.283 - i * 0.0075 + (i % 2) * 0.01] as V2), 0.026, 0.0095, s > 0 ? ['#d92b3a', '#f06a4a'] : ['#f2c230', '#fbf0b0'], '#4f7a3c', 0, 'iris');
    }
    // A theekoepel: pavilhão de chá sextavado no canto, com janelas altas e telhado em sino.
    o.em(0.285, -0.235, -0.5, () => {
      const R = 0.052, roda = (r: number, y: number): V3[] => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 3; return [Math.cos(a) * r, y, Math.sin(a) * r] as V3; });
      const bloco = (perfil: V2[], cor: string) => o.add(loft(perfil.map(([r, y]) => roda(r, y))), cor);
      bloco([[R + 0.006, 0], [R + 0.006, 0.014]], '#a9a394');
      bloco([[R, 0.014], [R, 0.078]], TIJOLO);
      bloco([[R + 0.005, 0.078], [R + 0.009, 0.087]], CLARO);
      bloco([[R + 0.014, 0.087], [R * 0.86, 0.097], [R * 0.7, 0.115], [R * 0.34, 0.127], [0.007, 0.143]], CHUMBO);
      o.add(P.cyl(0.004, 0.005, 0.01, 5, 0, 0.141, 0), CLARO);
      o.add(P.ico(0.0065, 0).translate(0, 0.156, 0), '#d9b04a');
      // Janelas em três faces e a porta voltada para a água.
      const ap = R * Math.cos(Math.PI / 6);
      for (let i = -1; i <= 1; i++) o.em(0, 0, i * Math.PI / 3, () => {
        if (i) o.janela(0, 0.028, ap, 0.022, 0.04, '#fdfaf0', '#ffd98a', undefined, true);
        else o.porta(0, 0.014, ap, 0.022, 0.055, CLARO, '#27463a', true);
      });
      o.degraus(0, ap, 0.014, 0.032, 2, PEDRA);
    });
    // Lajes soltas no gramado, de cada lado.
    if (!far) for (const s of [1, -1]) o.passos(elipse(s * 0.34, 0.175, 0.012, 0.02, 3), 0.009, PEDRA);
  },
};
