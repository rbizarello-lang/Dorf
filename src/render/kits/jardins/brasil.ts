import * as THREE from 'three/webgpu';
import { curve, lathe, loft, tube, type V3 } from '../escultura';
import { type Jardim, type Oficina, type V2 } from './oficina';

// Minas, século XVIII: solar assobradado, caiado, com cunhais e barra azul, varanda de esteios, janelas de guilhotina de verga em
// arco abatido e telhado de quatro águas de telha canal com beiral em cachorros. No meio, o tanque mistilíneo de pedra-sabão com o
// chafariz de espaldar (volutas, carranca, pinhas e cruz), como os chafarizes de Ouro Preto e Tiradentes. Jabuticabeira, bananeiras,
// samambaias, helicônias, buganvília no caramanchão, canteiros de mureta e o pé de moleque. Sem palmeira-imperial (é do XIX).
const CAL = '#f8f3e6', AZUL = '#2f6fa8', OCRE = '#d8a437', MADEIRA = '#6a4a34', TELHA = '#b5542f', SABAO = '#93a199', SABAO_C = '#aab7ad', PEDRA = '#a39a8a', FOLHA = '#4e8a36', VIDRO = '#ffd98a';

/** Metade direita do tanque (do fundo à frente); a esquerda é o espelho. */
const MEIO: V2[] = [[0.06, -0.045], [0.072, -0.026], [0.092, -0.016], [0.122, -0.016], [0.15, 0.004], [0.167, 0.038], [0.168, 0.078], [0.155, 0.11], [0.127, 0.128], [0.1, 0.128], [0.085, 0.138], [0.078, 0.158], [0.057, 0.178], [0.03, 0.19]];
const TANQUE: V2[] = [...MEIO, [0, 0.194], ...MEIO.map(([x, z]) => [-x, z] as V2).reverse()];
const dentro = (k: number): V2[] => TANQUE.map(([x, z]) => [x * k, 0.075 + (z - 0.075) * k]);

/** Contorno de um vão com verga em arco abatido, base em `y`. */
function vao(o: Oficina, w: number, h: number, x: number, y: number, z: number, color: string, glow = 0) {
  const pts: V2[] = [[-w / 2, 0], [w / 2, 0]], n = o.far ? 2 : 4;
  for (let k = 0; k <= n; k++) { const t = 1 - (2 * k) / n; pts.push([(w / 2) * t, h - w * 0.2 * t * t]); }
  const v: number[] = [];
  for (let k = 1; k + 1 < pts.length; k++) for (const [a, b] of [pts[0], pts[k], pts[k + 1]]) v.push(x + a, y + b, z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  o.add(g, color, glow ? { glow } : {});
}

/** Janela de guilhotina (ou porta): moldura colorida, caixilho de vidraças e a verga saliente. */
function janela(o: Oficina, x: number, y: number, z: number, w: number, h: number, porta = false) {
  vao(o, w + 0.008, h + 0.005, x, y - 0.0025, z + 0.0008, AZUL);
  vao(o, w, h, x, y, z + 0.0016, porta ? '#2d6b50' : VIDRO, porta ? 0 : 1);
  if (o.far) return;
  o.box(0.0016, h - 0.002, 0.001, x, y, z + 0.0021, porta ? '#1f4c38' : CAL);
  if (!porta) for (const f of [0.34, 0.66]) o.box(w, 0.0016, 0.001, x, y + h * f, z + 0.0021, CAL);
  o.add(tube([[x - w / 2 - 0.006, y + h - w * 0.18, z + 0.003], [x, y + h + 0.007, z + 0.003], [x + w / 2 + 0.006, y + h - w * 0.18, z + 0.003]], 0.0028, 0.0028, 4), OCRE);
  o.box(w + 0.014, 0.0034, 0.007, x, y - 0.0056, z + 0.002, SABAO_C);
}

/** Folha larga e curva (bananeira, samambaia, helicônia): do pé `a`, sai no rumo `ry` e cai na ponta. */
function folha(o: Oficina, a: V3, ry: number, len: number, w: number, cor: string, alto = 0.6) {
  const n = o.far ? 2 : 3, cs = Math.cos(ry), sn = Math.sin(ry);
  const rings = Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n, r = len * t, y = a[1] + len * (alto * t * 2 - alto * 1.5 * t * t), L = Math.max(0.0012, w * Math.sin(Math.PI * Math.min(0.93, t * 0.8 + 0.12)));
    const p = (s: number, h: number): V3 => [a[0] + cs * r - sn * s, y + h, a[2] + sn * r + cs * s];
    return [p(-L, L * 0.3), p(0, -0.0012), p(L, L * 0.3)];
  });
  o.add(loft(rings, [false, false]), cor, { grad: [0.78, 1.18, a[1], a[1] + len * alto] });
}

/** Tufo de copa ou de flor: um bolo irregular de poucas faces, com as flores ou frutos salpicados. */
function tufo(o: Oficina, x: number, y: number, z: number, r: number, cor: string, flor?: string, s = 1) {
  o.add(o.P.jitter(o.P.ico(1, 0), 0.3, Math.round(s * 7) + 2).scale(r, r * 0.72, r).rotateY(s * 1.7).translate(x, y, z), cor, { grad: [0.62, 1.2, y - r * 0.7, y + r * 0.7] });
  if (flor && !o.far) for (let k = 0; k < 3; k++) { const a = k * 2.3 + s; o.add(o.P.oct(r * 0.24).translate(x + Math.cos(a) * r * 0.6, y + r * (0.35 + (k % 2) * 0.28), z + Math.sin(a) * r * 0.6), flor); }
}

export const brasil: Jardim = {
  chao: [
    { poly: [[0.42, 0.03], [0.39, 0.19], [0.29, 0.31], [0.14, 0.4], [-0.05, 0.39], [-0.19, 0.37], [-0.32, 0.27], [-0.41, 0.09], [-0.4, -0.12], [-0.31, -0.28], [-0.17, -0.38], [0.02, -0.4], [0.2, -0.36], [0.34, -0.26], [0.41, -0.11]], color: '#86a04a', relva: true },
    { poly: [[0.2, -0.16], [0.215, 0.06], [0.19, 0.19], [0.075, 0.25], [0.055, 0.395], [-0.055, 0.395], [-0.07, 0.25], [-0.19, 0.2], [-0.22, 0.05], [-0.2, -0.16], [0, -0.19]], color: '#b39a76' },
  ],
  agua: [{ poly: dentro(0.95), y: 0.01, fundo: '#3f6e66', fundura: 0.026 }],
  plantas: [
    ['tree:buriti', 0.2, -0.355, 0.7, '#5f9a40'], ['tree:palm', -0.215, -0.355, 0.85, '#4f8a3a'], ['tree:mango', 0.02, -0.375, 0.6, '#35683c'],
    ['tree:orange', -0.31, 0.175, 0.66, '#2f6a34'], ['tree:orange', 0.355, -0.1, 0.58, '#3a7a3c'],
    ['lily', -0.095, 0.11, 0.85, '#6f9a55', 0.011], ['lily', -0.065, 0.14, 0.6, '#7aa35c', 0.011], ['lily', 0.105, 0.07, 0.75, '#6f9a55', 0.011], ['lily', 0.085, 0.035, 0.55, '#7aa35c', 0.011],
    ['flower', -0.15, 0.27, 0.8, '#f2c12e'], ['flower', 0.15, 0.28, 0.8, '#ffffff'], ['flower', 0.27, 0.225, 0.8, '#c58ad0'],
  ],
  peixes: { x: 0, z: 0.085, r: 0.055, cores: ['#f2902a', '#e8c23a', '#c9512b'] },
  gente: [['folk:watch', -0.2, 0.055, 1.6]],
  kit: (o) => {
    const { P, far } = o;
    const HX = 0, HZ = -0.252, W = 0.29, D = 0.105, F = HZ + D / 2, piso = 0.056, H = 0.094, ye = piso + H;

    // Porão de pedra caiada com a barra azul, e o pavimento nobre.
    o.parede(W, piso, D, HX, 0, HZ, '#e9e2d0');
    o.box(W + 0.006, 0.017, D + 0.006, HX, 0, HZ, AZUL);
    for (const x of [0.04, 0.11]) { vao(o, 0.024, 0.028, x, 0.019, F + 0.0012, SABAO); vao(o, 0.016, 0.022, x, 0.021, F + 0.0022, '#3a3028'); }
    o.parede(W, H, D, HX, piso, HZ, CAL);
    for (const sx of [1, -1]) for (const sz of [1, -1]) o.box(0.013, H, 0.013, HX + sx * (W / 2 - 0.004), piso, HZ + sz * (D / 2 - 0.004), AZUL);
    o.box(W + 0.01, 0.009, D + 0.01, HX, ye - 0.009, HZ, OCRE);
    janela(o, HX, piso + 0.001, F, 0.03, 0.066, true);
    for (const x of [-0.108, -0.056, 0.056, 0.108]) janela(o, x, piso + 0.024, F, 0.026, 0.047);
    for (const s of [1, -1]) o.em(s * (W / 2), HZ, s * Math.PI / 2, () => janela(o, 0, piso + 0.024, 0, 0.028, 0.047));

    // Varanda: assoalho, esteios sobre pedra, frechal e o guarda-corpo, aberto na escada.
    const VZ = F + 0.043, ESC = -0.098;
    o.box(W + 0.03, 0.009, 0.048, HX, piso - 0.009, F + 0.024, MADEIRA);
    for (const x of [-0.148, -0.13, -0.066, -0.02, 0.02, 0.075, 0.148]) {
      o.box(0.0075, ye - 0.006, 0.0075, x, 0, VZ, MADEIRA);
      if (!far) { o.box(0.012, 0.01, 0.012, x, 0, VZ, PEDRA); o.box(0.017, 0.006, 0.009, x, ye - 0.016, VZ, AZUL); }
    }
    o.box(W + 0.03, 0.008, 0.008, HX, ye - 0.008, VZ, MADEIRA);
    const trecho = (a: number, b: number) => {
      o.box(b - a, 0.004, 0.006, (a + b) / 2, piso + 0.026, VZ, AZUL);
      for (let k = 0, n = Math.round((b - a) / 0.014); !far && k < n; k++) o.box(0.0032, 0.026, 0.0032, a + (k + 0.5) * ((b - a) / n), piso, VZ, CAL);
    };
    trecho(-0.066, 0.148); trecho(-0.148, -0.13);

    // Escada de pedra com os dois guardas e as pinhas.
    o.degraus(ESC, VZ + 0.003, piso, 0.056, 5, PEDRA);
    for (const s of [1, -1]) {
      const x = ESC + s * 0.034;
      o.add(loft([[x - 0.006, x + 0.006].flatMap((X) => [[X, 0, VZ], [X, piso + 0.012, VZ]] as V3[]), [x - 0.006, x + 0.006].flatMap((X) => [[X, 0, VZ + 0.06], [X, 0.016, VZ + 0.06]] as V3[])].map(([a, b, c, d]) => [a, c, d, b])), SABAO_C);
      o.add(P.ico(0.0085, 0).translate(x, 0.022, VZ + 0.064), SABAO);
    }

    // Telhado de telha canal: galbo no beiral, fiadas, espigões claros, pontas arrebitadas e os cachorros.
    const TW = W + 0.075, TD = D + 0.108, TZ = HZ + 0.02, rise = 0.07, cume = 0.15, bojo = -0.09, hw = TW / 2, hd = TD / 2, tw = cume / 2;
    o.quatroAguas(TW, TD, ye + 0.002, rise, cume, TELHA, { z: TZ, bojo, canto: 0.01 });
    const alt = (k: number) => ye + 0.002 + rise * (k + bojo * 4 * k * (1 - k));
    if (!far) {
      for (let i = 0; i < 15; i++) for (const s of [1, -1]) {
        const x = (i - 7) * 0.0236, fim = Math.abs(x) <= tw ? 1 : (hw - Math.abs(x)) / (hw - tw);
        if (fim < 0.15) continue;
        o.add(tube([0, 0.45, 1].map((t) => { const k = t * fim; return [x, alt(k) + 0.001, TZ + s * (hd + (0.003 - hd) * k)] as V3; }), 0.0042, 0.0042, 3, [false, false]), i % 2 ? '#c4623a' : '#a84a2a');
      }
      for (let i = 0; i < 9; i++) o.box(0.007, 0.007, 0.03, (i - 4) * 0.037, ye - 0.006, TZ + hd - 0.024, MADEIRA);
    }
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      o.add(tube([0, 0.3, 0.65, 1].map((k) => [sx * (hw + (tw - hw) * k), alt(k) + 0.003 + 0.01 * Math.max(0, 1 - k * 3.3), TZ + sz * (hd + (0.003 - hd) * k)] as V3), 0.0048, 0.0048, 4), '#e2cdb0');
      o.add(tube([[sx * hw, ye + 0.012, TZ + sz * hd], [sx * (hw + 0.009), ye + 0.015, TZ + sz * (hd + 0.008)], [sx * (hw + 0.015), ye + 0.028, TZ + sz * (hd + 0.014)]], 0.0045, 0.0008, 4), TELHA);
    }
    o.add(tube([[-tw - 0.002, ye + rise + 0.004, TZ], [tw + 0.002, ye + rise + 0.004, TZ]], 0.0062, 0.0062, far ? 4 : 6), '#c96a42');
    for (const s of [1, -1]) o.add(lathe([[0.008, ye + rise + 0.004], [0.004, ye + rise + 0.012], [0.009, ye + rise + 0.019], [0, ye + rise + 0.033]], far ? 4 : 6, s * tw, TZ), SABAO_C);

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
      o.laje(canteiro, 0, 0.012, '#6a4632');
      for (const [x, z, r, c] of [[0.11, 0.297, 0.017, '#4f8a3a'], [0.19, 0.254, 0.017, '#3f7a3a']] as const) tufo(o, s * x, 0.019, z, r, c, undefined, x * 40);
      o.flores([[0.128, 0.284], [0.14, 0.296], [0.146, 0.27], [0.158, 0.282], [0.17, 0.262], [0.176, 0.276], [0.098, 0.315], [0.212, 0.263]].map(([x, z]) => [s * x, z] as V2), 0.02, 0.0075, s > 0 ? ['#f2c12e', '#f2c12e', '#ffffff'] : ['#e05a8a', '#ffffff', '#c58ad0'], '#4f8a3a', 0.01);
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
    for (const [x, z, h, s] of [[-0.25, -0.188, 0.09, 1], [-0.222, -0.258, 0.13, 2], [0.238, -0.232, 0.12, 3], [0.276, -0.18, 0.07, 4]] as const) {
      o.add(tube([[x, 0, z], [x + 0.004, h * 0.55, z], [x + 0.002, h, z]], 0.0105, 0.006, far ? 4 : 6), '#8fa35a', { grad: [0.6, 1.1, 0, h] });
      for (let k = 0; k < (far ? 4 : 5); k++) folha(o, [x, h - 0.008 - (k % 3) * 0.008, z], s + k * 1.26, 0.08 + (k % 2) * 0.016, 0.023, k % 2 ? '#62a03c' : FOLHA, k % 3 === 0 ? 0.95 : 0.55);
      if (s === 2 && !far) {
        o.add(tube([[x, h - 0.01, z], [x + 0.022, h - 0.012, z + 0.018], [x + 0.028, h - 0.04, z + 0.022]], 0.0022, 0.0022, 4), '#6f7f3a');
        for (let k = 0; k < 6; k++) o.add(P.oct(0.006).scale(0.7, 1.3, 0.7).translate(x + 0.026 + Math.cos(k * 2.4) * 0.007, h - 0.028 - k * 0.0022, z + 0.02 + Math.sin(k * 2.4) * 0.007), '#d8c43a');
        o.add(P.cone(0.007, -0.016, 5).translate(x + 0.028, h - 0.046, z + 0.022), '#7a2a4a');
      }
    }

    // Helicônias: folhas em pé e a haste de brácteas vermelhas em zigue-zague.
    for (const [x, z, s] of [[0.235, -0.045, 1], [-0.245, -0.075, 2], [0.27, 0.19, 3]] as const) {
      for (let k = 0; k < (far ? 2 : 4); k++) folha(o, [x, 0, z], s + k * 1.4, 0.052, 0.012, k % 2 ? '#3f7a3a' : '#57933c', 1.15);
      for (const [dx, h] of (far ? [[0.008, 0.082]] : [[0.008, 0.082], [-0.014, 0.062]])) {
        o.ripa([x, 0, z], [x + dx, h, z + 0.006], 0.0024, '#4f7a3a');
        for (let k = 0; k < 4; k++) { const d = k % 2 ? 1 : -1, y = h - 0.03 + k * 0.01; o.add(tube([[x + dx, y, z + 0.006], [x + dx + d * 0.018, y + 0.01, z + 0.009]], 0.0052, 0.0006, 4), k === 3 ? '#e8742a' : '#d6282c'); }
      }
    }

    // Samambaias em tufos, ao pé da casa e do tanque.
    for (const [x, z, r, s] of [[-0.18, -0.152, 0.044, 1], [0.175, -0.155, 0.046, 2], [0.198, 0.145, 0.036, 3], [-0.2, 0.135, 0.038, 4], [-0.095, -0.075, 0.032, 5]] as const)
      for (let k = 0; k < (far ? 3 : 5); k++) folha(o, [x, 0.004, z], s + k * (far ? 2.1 : 1.26), r * (0.85 + o.jit(k + s) * 0.35), r * 0.19, k % 2 ? '#5f9e3e' : '#47853a', 0.75);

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
