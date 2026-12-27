import * as THREE from 'three/webgpu';
import { curve, lathe, loft, secY, tube, type V3 } from '../escultura';
import { margem, type Jardim, type V2 } from './oficina';

// Nova Inglaterra no outono (séculos XVIII e XIX): a casa georgiana de tábuas brancas (clapboard), cinco vãos de guilhotina com
// venezianas verdes, porta de sobreporta em leque sob um pequeno frontão, o alpendre lateral de esteios quadrados, o telhado de
// ripas cinza e a grossa chaminé central de tijolo. O lago natural com taboas e ninfeias, a ponte branca, o píer com o barco a
// remo, os patos, a cerca de estacas com o arco de roseira, hortênsias, malvas-rosa, ásteres e as abóboras da colheita.
const BRANCO = '#f4f1e8', SOMBRA = '#d3cec0', VERDE = '#2f4a3a', RIPA = '#8b847a', TIJOLO = '#9a4a36', MADEIRA = '#7a5c42', VIDRO = '#ffd98a', PEDRA = '#9a978e', FOLHA = '#4f7a38';

const LAGO = margem([[0.04, -0.062], [0.14, -0.048], [0.2, 0.012], [0.19, 0.085], [0.125, 0.145], [0.035, 0.158], [-0.04, 0.17], [-0.13, 0.142], [-0.185, 0.075], [-0.165, 0.002], [-0.095, -0.046], [-0.03, -0.048]], 34);
/** Caminho de tijolo: do portão, na frente à esquerda, pela margem até a porta. */
const TRILHA: V2[] = [[-0.268, 0.3], [-0.25, 0.245], [-0.235, 0.15], [-0.228, 0.04], [-0.2, -0.06], [-0.11, -0.105], [0, -0.122], [0, -0.16]];

export const novainglaterra: Jardim = {
  chao: [
    { poly: margem([[0.41, 0.03], [0.385, 0.18], [0.28, 0.31], [0.1, 0.39], [-0.08, 0.39], [-0.27, 0.36], [-0.36, 0.24], [-0.41, 0.06], [-0.39, -0.14], [-0.28, -0.3], [-0.1, -0.39], [0.12, -0.39], [0.28, -0.31], [0.39, -0.14]], 34), color: '#8a9444', relva: true },
  ],
  agua: [{ poly: LAGO, y: 0.007, fundo: '#3a5a5c', fundura: 0.026 }],
  plantas: [
    ['tree:sugarmaple', -0.335, -0.12, 0.95, '#c4561f'], ['tree:sugarmaple', 0.215, -0.33, 0.8, '#b3321f'], ['tree:whitepine', -0.19, -0.345, 0.8, '#2f4a3a'], ['tree:birch', 0.345, -0.155, 0.7, '#d4b450'],
    ['lily', -0.12, 0.075, 0.8, '#6f9a55', 0.002], ['lily', -0.095, 0.11, 0.58, '#7aa35c', 0.002], ['lily', 0.11, 0.0, 0.7, '#6f9a55', 0.002],
    ['bush', 0.355, 0.09, 0.7, '#b3421f'], ['bush', -0.37, 0.1, 0.65, '#c98a3a'],
  ],
  gente: [['folk:plain', 0.235, 0.025, -1.45]],
  fumaca: [[0, 0.262, -0.252]],
  kit: (o) => {
    const { P, far } = o;
    // A casa: dois pavimentos de tábuas sobre o embasamento de pedra.
    const HX = -0.028, HZ = -0.252, W = 0.265, D = 0.108, F = HZ + D / 2, piso = 0.018, H = 0.128, ye = piso + H;
    o.box(W + 0.008, piso, D + 0.008, HX, 0, HZ, PEDRA);
    o.parede(W, H, D, HX, piso, HZ, BRANCO);
    if (!far) for (let y = piso + 0.012; y < ye - 0.006; y += 0.0115) {
      o.placa(W, 0.0016, HX, y, F + 0.0004, SOMBRA);
      for (const s of [1, -1]) o.em(HX + s * W / 2, HZ, s * Math.PI / 2, () => o.placa(D, 0.0016, 0, y, 0.0004, SOMBRA));
    }
    for (const sx of [1, -1]) for (const sz of [1, -1]) o.box(0.009, H, 0.009, HX + sx * (W / 2 - 0.002), piso, HZ + sz * (D / 2 - 0.002), BRANCO);
    o.box(W + 0.014, 0.01, D + 0.014, HX, ye - 0.01, HZ, BRANCO);
    for (const i of [-2, -1, 0, 1, 2]) {
      const x = HX + i * 0.05;
      o.janela(x, piso + 0.08, F, 0.021, 0.031, BRANCO, VIDRO, VERDE);
      if (i) o.janela(x, piso + 0.022, F, 0.021, 0.034, BRANCO, VIDRO, VERDE);
    }
    for (const s of [1, -1]) o.em(HX + s * W / 2, HZ, s * Math.PI / 2, () => { for (const y of [0.022, 0.08]) o.janela(0, piso + y, 0, 0.022, 0.032, BRANCO, VIDRO, VERDE); });

    // Porta com a sobreporta em leque e o pórtico: dois esteios quadrados e o frontão.
    o.porta(HX, piso, F, 0.026, 0.046, BRANCO, VERDE);
    o.arco(0.032, 0.016, HX, piso + 0.049, F + 0.0022, VIDRO, { glow: 1 }, far ? 3 : 6);
    if (!far) for (const a of [-0.8, 0, 0.8]) o.ripa([HX, piso + 0.049, F + 0.003], [HX + Math.sin(a) * 0.015, piso + 0.049 + Math.cos(a) * 0.015, F + 0.003], 0.0012, BRANCO);
    for (const s of [1, -1]) { o.box(0.0075, 0.066, 0.0075, HX + s * 0.028, piso, F + 0.033, BRANCO); if (!far) o.box(0.011, 0.005, 0.011, HX + s * 0.028, piso + 0.061, F + 0.033, BRANCO); }
    const fy = piso + 0.066;
    const frontao = (z0: number, z1: number, w: number, y: number, h: number, cor: string) => o.add(loft([z0, z1].map((z) => [[HX - w, y, z], [HX + w, y, z], [HX, y + h, z]] as V3[])), cor);
    frontao(F, F + 0.043, 0.038, fy, 0.021, BRANCO);
    for (const s of [1, -1]) o.ripa([HX + s * 0.044, fy + 0.001, F + 0.022], [HX, fy + 0.026, F + 0.022], 0.0022, RIPA);
    for (const s of [1, -1]) o.add(loft([F, F + 0.047].map((z) => [[HX + s * 0.045, fy, z], [HX, fy + 0.025, z], [HX, fy + 0.029, z], [HX + s * 0.048, fy + 0.002, z]] as V3[])), RIPA);
    o.box(0.072, piso * 0.7, 0.046, HX, 0, F + 0.024, MADEIRA);
    o.box(0.05, piso * 0.35, 0.016, HX, 0, F + 0.054, PEDRA);

    // Telhado de duas águas de ripas, com as fiadas deitadas, os oitões de tábua e a chaminé central.
    const TW = W + 0.03, TD = D + 0.04, rise = 0.062;
    o.duasAguas(TW, TD, ye + 0.004, rise, RIPA, { x: HX, z: HZ, t: 0.008, ponta: BRANCO });
    if (!far) for (let k = 1; k < 6; k++) for (const s of [1, -1]) {
      const t = k / 6;
      o.box(TW + 0.002, 0.0022, 0.004, HX, ye + 0.0035 + rise * t, HZ + s * (TD / 2) * (1 - t), k % 2 ? '#736c63' : '#7e776d');
    }
    o.box(TW + 0.006, 0.006, 0.009, HX, ye + rise + 0.002, HZ, '#6a645c');
    o.box(0.042, 0.085, 0.032, HX + 0.028, ye + 0.025, HZ, TIJOLO);
    o.box(0.05, 0.008, 0.04, HX + 0.028, ye + 0.101, HZ, '#7e3a2b');
    for (const s of [1, -1]) o.box(0.011, 0.01, 0.014, HX + 0.028 + s * 0.011, ye + 0.109, HZ, '#4a2c22');
    if (!far) for (const y of [0.064, 0.078, 0.092]) o.box(0.0428, 0.0014, 0.0328, HX + 0.028, ye + y, HZ, '#c8a590');

    // O alpendre lateral: assoalho, esteios quadrados, guarda-corpo e o telheiro de uma água.
    const ax = HX + W / 2, al = 0.062;
    o.box(al, piso, 0.1, ax + al / 2, 0, HZ + 0.006, MADEIRA);
    for (const z of [HZ - 0.04, HZ + 0.052]) { o.box(0.0075, 0.066, 0.0075, ax + al - 0.006, piso, z, BRANCO); }
    o.add(loft([HZ - 0.052, HZ + 0.066].map((z) => [[ax, piso + 0.082, z], [ax + al + 0.008, piso + 0.062, z], [ax + al + 0.008, piso + 0.069, z], [ax, piso + 0.09, z]] as V3[])), RIPA, { grad: [0.85, 1.1, 0.08, 0.11] });
    o.box(0.004, 0.004, 0.092, ax + al - 0.006, piso + 0.026, HZ + 0.006, BRANCO);
    if (!far) for (let k = 0; k < 7; k++) o.box(0.0028, 0.026, 0.0028, ax + al - 0.006, piso, HZ - 0.028 + k * 0.012, BRANCO);
    // A cadeira de balanço no alpendre.
    if (!far) o.em(ax + 0.024, HZ + 0.02, -0.3, () => {
      o.box(0.018, 0.003, 0.018, 0, piso + 0.013, 0, VERDE);
      o.box(0.018, 0.026, 0.003, 0, piso + 0.015, -0.009, VERDE);
      for (const s of [1, -1]) o.add(tube([[s * 0.008, piso + 0.008, -0.016], [s * 0.008, piso + 0.001, 0], [s * 0.008, piso + 0.006, 0.016]], 0.0016, 0.0016, 3), MADEIRA), o.box(0.002, 0.013, 0.012, s * 0.008, piso + 0.002, 0, MADEIRA);
    });

    // Margem de terra, pedras soltas e as folhas caídas na água.
    o.correr(far ? LAGO.filter((_, k) => !(k % 2)) : LAGO, [[-0.007, 0], [0.014, 0], [0.008, 0.01], [-0.004, 0.01]], '#6f6a3c', { grad: [0.7, 1.1, 0, 0.01] }, true);
    o.beira(LAGO.map(([x, z]) => [x * 1.04, 0.05 + (z - 0.05) * 1.05] as V2), 0.012, PEDRA, (x, z) => (x > 0.13 && z > -0.01 && z < 0.09) || Math.abs(x + 0.075) < 0.04 || o.jit(x * 90 + z * 31) < 0.45);
    for (let k = 0; k < (far ? 0 : 22); k++) {
      const x = -0.15 + o.jit(k) * 0.3, z = -0.025 + o.jit(k + 17) * 0.16;
      if ((x / 0.18) ** 2 + ((z - 0.05) / 0.1) ** 2 < 0.85) o.add(P.oct(0.0062).scale(1, 0.1, 0.62).rotateY(k * 1.9).translate(x, 0.0078, z), ['#e0782a', '#c8421f', '#e0b02b'][k % 3]);
    }

    // Ponte baixa de madeira branca, em arco leve, de margem a margem.
    o.em(-0.092, 0.058, -0.08, () => {
      const L = 0.128, n = far ? 4 : 7, alt = (t: number) => 0.011 + 0.014 * Math.sin(t * Math.PI), Z = (t: number) => (t - 0.5) * 2 * L;
      o.add(loft(Array.from({ length: n + 1 }, (_, k) => { const t = k / n, y = alt(t); return [[-0.02, y - 0.006, Z(t)], [0.02, y - 0.006, Z(t)], [0.02, y, Z(t)], [-0.02, y, Z(t)]] as V3[]; })), '#a8906e');
      if (!far) for (let k = 1; k < 10; k++) o.box(0.039, 0.0012, 0.0022, 0, alt(k / 10) - 0.0002, Z(k / 10), '#816c52');
      for (const s of [1, -1]) {
        o.add(tube(Array.from({ length: n + 1 }, (_, k) => [s * 0.02, alt(k / n) + 0.021, Z(k / n)] as V3), 0.0024, 0.0024, 3), BRANCO);
        for (let k = 0; k <= (far ? 2 : 4); k++) { const t = k / (far ? 2 : 4); o.box(0.0052, alt(t) + 0.025, 0.0052, s * 0.02, 0, Z(t), BRANCO); }
      }
    });

    // Píer de tábuas, o barco a remo e os patos.
    for (let k = 0; k < 7; k++) o.box(0.0135, 0.004, 0.046 - (k % 2) * 0.003, 0.108 + k * 0.0158, 0.016, 0.042, k % 2 ? '#8a6a4a' : '#9a7a56');
    for (const x of [0.108, 0.15]) for (const s of [1, -1]) o.add(P.cyl(0.0046, 0.0046, 0.031, 5, x, -0.003, 0.042 + s * 0.022), '#5a4332');
    o.em(0.078, 0.1, 1.2, () => {
      const casco = (e: number, y: number) => ([[-0.052, 0], [-0.03, 0.02], [0.012, 0.022], [0.042, 0.015], [0.042, -0.015], [0.012, -0.022], [-0.03, -0.02]] as V2[]).map(([x, z]) => [x * e, y, z * e] as V3);
      o.add(loft([casco(0.74, 0.005), casco(1.02, 0.025)], [false, false]), '#a8382a');
      o.add(loft([casco(1.02, 0.025), casco(1.06, 0.028), casco(0.92, 0.028)], [false, false]), BRANCO);
      o.add(loft([casco(0.92, 0.028), casco(0.72, 0.014)], [false, true]), '#8a6a4a');
      for (const x of [-0.016, 0.016]) o.box(0.01, 0.003, 0.038, x, 0.022, 0, '#c4a47a');
      for (const s of [1, -1]) {
        o.ripa([0.012, 0.03, s * 0.006], [-0.038, 0.029, s * 0.026], 0.0022, '#d8bc8e');
        o.box(0.014, 0.002, 0.007, -0.041, 0.028, s * 0.027, '#d8bc8e');
      }
    });
    for (const [x, z, r, macho] of [[0.03, 0.024, 2.5, 1], [-0.012, 0.118, -1.8, 0]] as const) o.em(x, z, r, () => {
      o.add(P.ico(1, far ? 0 : 1).scale(0.011, 0.0085, 0.019).translate(0, 0.012, 0), macho ? '#a8a49a' : '#8a6a48', { soft: 60 });
      o.add(P.cone(0.006, 0.013, 4).rotateX(-1.2).translate(0, 0.015, -0.016), macho ? BRANCO : '#6f5238');
      o.add(P.ico(0.0072, 0).translate(0, 0.025, 0.014), macho ? '#24603e' : '#7a5a3e');
      o.add(P.cone(0.0032, 0.008, 4).rotateX(Math.PI / 2).translate(0, 0.0235, 0.019), '#e8a830');
    });

    // Taboas nas beiras.
    for (const [x, z, n, s] of [[0.163, 0.118, 5, 1], [0.182, -0.022, 3, 2], [-0.165, 0.115, 4, 3], [-0.015, -0.055, 2, 4]] as const) for (let k = 0; k < (far ? 2 : n); k++) {
      const a = k * 2.4 + s, px = x + Math.cos(a) * 0.014 * (k % 3), pz = z + Math.sin(a) * 0.012 * (k % 3), h = 0.038 + o.jit(k + s) * 0.022, q = px + Math.cos(a) * 0.007;
      o.ripa([px, 0, pz], [q, h, pz], 0.0017, '#6d8a3e');
      o.add(P.cyl(0.0036, 0.0036, 0.015, 4, q, h - 0.004, pz), '#6a4228');
      if (!far && k % 2 === 0) o.add(tube([[px, 0, pz], [px - Math.sin(a) * 0.008, h * 0.6, pz + Math.cos(a) * 0.008], [px - Math.sin(a) * 0.022, h * 0.66, pz + Math.cos(a) * 0.022]], 0.0024, 0.0004, 3, [false, false]), '#7d9a46');
    }

    // Caminho de tijolo em espinha.
    const tr = curve(TRILHA.map(([x, z]) => [x, 0, z] as V3), far ? 8 : 36);
    for (let k = 0; k < tr.length - 1; k++) {
      const [x, , z] = tr[k], dx = tr[k + 1][0] - x, dz = tr[k + 1][2] - z, ang = Math.atan2(dx, dz), l = Math.hypot(dx, dz);
      for (const s of far ? [0] : [-1, 0, 1]) {
        const g = new THREE.PlaneGeometry(far ? 0.038 : 0.0115, far ? l * 1.05 : l * 0.84).rotateX(-Math.PI / 2).rotateY(ang);
        o.add(g.translate(x + Math.cos(ang) * s * 0.013, 0.0062 + k * 1e-5, z - Math.sin(ang) * s * 0.013), ['#a8583e', '#94492f', '#b86a4a'][(k + s + 1) % 3]);
      }
    }

    // Cerca de estacas brancas em volta da frente; o portão entreaberto e o arco de roseira na entrada do caminho.
    const cerca = (p: V2[]) => o.cerca(p, 0.037, far ? 0.036 : 0.027, BRANCO, { t: 0.0038, ponta: true, travessas: [0.32, 0.68] });
    cerca([[-0.395, 0.08], [-0.36, 0.19], [-0.3, 0.253]]);
    cerca([[-0.218, 0.315], [-0.13, 0.368], [0, 0.39], [0.15, 0.362], [0.27, 0.3], [0.36, 0.19], [0.395, 0.08]]);
    o.em(-0.257, 0.283, -0.6, () => {
      for (const s of [1, -1]) o.box(0.009, 0.082, 0.009, s * 0.044, 0, 0, BRANCO);
      const arco = (z: number) => Array.from({ length: far ? 5 : 9 }, (_, k, a = (k / (far ? 4 : 8)) * Math.PI) => [-Math.cos(a) * 0.044, 0.078 + Math.sin(a) * 0.038, z] as V3);
      for (const z of [-0.012, 0.012]) o.add(tube(arco(z), 0.0028, 0.0028, far ? 3 : 4), BRANCO);
      for (const [k, [x, y]] of arco(0).entries()) {
        if (k % 2 && !far) o.box(0.004, 0.003, 0.028, x, y, 0, BRANCO);
      }
      o.trepadeira([[-0.047, 0.004, 0.003], [-0.045, 0.05, 0.003], ...arco(0).map(([x, y, z]) => [x * 1.04, y + 0.005, z] as V3), [0.045, 0.045, 0.003], [0.047, 0.012, 0.003]], 0.0115, 0.0145, '#4f7a38', '#e86a8c', 3, 5);
      o.em(0.04, 0, 1.3, () => o.cerca([[0, 0], [-0.055, 0]], 0.032, 0.018, BRANCO, { t: 0.0032, ponta: true }));
    });

    // Hortênsias azuis e brancas: a moita verde coberta de cachos redondos.
    const hortensia = (x: number, z: number, r: number, cor: string, s: number) => {
      o.arbusto(x, 0, z, r * 0.92, FOLHA, { s, h: 0.8, n: 4 });
      for (let k = 0; k < (far ? 4 : 9); k++) {
        const a = k * 2.39996 + s, c = 0.98 - (k / (far ? 4 : 9)) * 0.72, u = Math.sqrt(1 - c * c);
        o.bola(x + Math.cos(a) * r * u * 1.02, r * (0.52 + c * 0.98), z + Math.sin(a) * r * u * 1.02, r * 0.34, k % 4 === 2 ? '#a9b6ee' : cor, s + k);
      }
    };
    hortensia(-0.138, -0.163, 0.027, '#6f83d8', 1);
    hortensia(-0.09, -0.166, 0.022, '#eef0f4', 2);
    hortensia(0.068, -0.166, 0.024, '#eef0f4', 3);
    hortensia(0.12, -0.16, 0.028, '#6f83d8', 4);
    hortensia(-0.29, 0.14, 0.035, '#7a8ee0', 5);
    hortensia(-0.305, 0.072, 0.027, '#eef0f4', 6);
    hortensia(0.27, -0.17, 0.028, '#6f83d8', 7);

    // Malvas-rosa: hastes altas, de flores que diminuem para o alto, encostadas na casa.
    for (const [x, z, h, c] of [[-0.19, -0.19, 0.084, '#c8385e'], [-0.206, -0.214, 0.105, '#e88aa6'], [-0.188, -0.243, 0.09, '#8e2a4e'], [-0.202, -0.27, 0.075, '#f4d6dc'], [0.178, -0.16, 0.07, '#e88aa6'], [0.2, -0.178, 0.086, '#c8385e']] as const) {
      o.galho([[x, 0, z], [x + 0.001, h, z]], 0.0015, 0.001, '#5d8a3e');
      for (let k = 0; k < (far ? 3 : 7); k++) {
        const t = k / (far ? 3 : 7), a = k * 2.2 + x * 40;
        o.flor([x + Math.cos(a) * 0.0045, h * (0.36 + t * 0.6), z + Math.sin(a) * 0.0035 + 0.003], 0.0086 * (1 - t * 0.5), c, '#f4e6b0', [Math.cos(a) * 0.8, 0.35, Math.sin(a) * 0.5 + 0.7], 0.3, 5);
      }
      o.roseta(x, z, 0.016, '#5a8a40', { s: x * 70, n: 8, fecha: 0.5 });
    }

    // Abóboras da colheita: gomos fundos e o cabinho, com o fardo de palha ao lado.
    for (const [x, z, r, y] of [[0.283, 0.165, 0.028, 0], [0.322, 0.125, 0.019, 0], [0.247, 0.214, 0.018, 0], [0.303, 0.214, 0.014, 0], [0.205, 0.255, 0.012, 0]] as const) {
      const n = far ? 5 : 10;
      const anel = (h: number, k: number) => secY(y + h * r, r * k, r * k, n, 2, x, z).map(([px, py, pz], i) => { const q = !far && i % 2 ? 0.8 : 1; return [x + (px - x) * q, py, z + (pz - z) * q] as V3; });
      o.add(loft([anel(0, 0.55), anel(0.35, 1), anel(0.95, 1), anel(1.3, 0.55)]), r > 0.015 ? '#e07a1e' : '#e89a2e', { grad: [0.7, 1.15, y, y + r * 1.3], soft: 40 });
      if (!far) o.add(tube([[x, y + r * 1.24, z], [x + r * 0.1, y + r * 1.62, z], [x + r * 0.34, y + r * 1.72, z]], r * 0.13, r * 0.08, 4), '#5f6a2a');
    }
    o.em(0.34, 0.215, 0.7, () => { o.box(0.044, 0.026, 0.026, 0, 0, 0, '#d2b46a', { grad: [0.75, 1.1, 0, 0.026] }); for (const s of [1, -1]) o.box(0.0022, 0.0268, 0.0268, s * 0.012, 0, 0, '#8a6e48'); });

    // Canteiros de ásteres roxos junto da cerca.
    const asteres = [[0.09, 0.305], [0.115, 0.318], [0.14, 0.3], [0.165, 0.296], [0.122, 0.288], [-0.07, 0.318], [-0.098, 0.33], [-0.045, 0.335], [-0.075, 0.345], [-0.125, 0.315], [0.35, 0.05], [0.34, 0.022]] as V2[];
    for (const [k, [x, z]] of asteres.entries()) {
      o.arbusto(x, 0, z, 0.0165, '#5f7f42', { corFlor: ['#7b5aa6', '#9a74c4', '#d8b21f', '#b79ad8'][k % 4], miolo: '#f2c230', s: k + 1, n: 3, h: 0.75, flores: 14, tam: 0.29 });
    }
    // Fetos e capim-das-dunas em volta do lago, e bagas vermelhas de azevinho junto da varanda.
    for (const [x, z, r, s] of [[-0.215, 0.12, 0.028, 1], [0.225, 0.075, 0.027, 2], [-0.08, 0.2, 0.026, 3], [0.1, 0.19, 0.028, 4], [-0.27, -0.03, 0.03, 5], [0.32, -0.1, 0.03, 6]] as const) o.feto(x, z, r, s % 3 ? '#8a9a40' : '#b98a3a', { s });
    for (const [x, z, h, s] of [[0.2, 0.11, 0.038, 1], [-0.19, 0.045, 0.034, 2], [0.0, 0.19, 0.034, 3], [-0.14, 0.17, 0.036, 4], [0.14, 0.175, 0.032, 5], [-0.33, 0.03, 0.034, 6]] as const) o.touceira(x, z, h, 16, s % 2 ? '#c2a558' : '#a8a552', { w: 0.002, alto: 0.72, raio: 0.011, s });
    for (const [x, z, s] of [[-0.23, -0.15, 1], [0.235, -0.225, 2]] as const) { o.arbusto(x, 0, z, 0.026, '#2f5a38', { s, h: 0.95 }); for (let k = 0; k < (far ? 3 : 9); k++) { const a = k * 2.4 + s; o.fruta([x + Math.cos(a) * 0.023, 0.014 + (k % 4) * 0.007, z + Math.sin(a) * 0.023], 0.003, '#c8281e'); } }
    o.beirada([[0.02, 0.335], [0.2, 0.28], [0.26, 0.255], [-0.16, 0.335], [0.33, 0.17], [-0.33, 0.19], [0.05, 0.225]], 0.02, '#9aa048', ['#ffffff', '#d8b21f']);

    // Folhas de bordo caídas na relva.
    for (let k = 0; k < (far ? 0 : 36); k++) {
      const a = k * 2.39996, r = 0.21 + o.jit(k + 5) * 0.13, x = Math.cos(a) * r, z = 0.04 + Math.sin(a) * r * 0.85;
      if (z < -0.13) continue;
      o.add(new THREE.PlaneGeometry(0.012, 0.012).rotateX(-Math.PI / 2).rotateY(k).translate(x, 0.0058, z), ['#d9741e', '#b3421f', '#e0b02b'][k % 3]);
    }

    // Banco de jardim branco, virado para o lago.
    o.em(0.285, -0.05, -1.25, () => {
      for (const s of [1, -1]) { o.box(0.006, 0.022, 0.022, s * 0.03, 0, 0, BRANCO); o.box(0.005, 0.048, 0.005, s * 0.03, 0, -0.012, BRANCO); o.box(0.007, 0.004, 0.026, s * 0.033, 0.033, 0, BRANCO); }
      o.box(0.064, 0.004, 0.023, 0, 0.021, 0.001, BRANCO);
      for (const y of [0.031, 0.043]) o.box(0.064, 0.006, 0.0035, 0, y, -0.012, BRANCO);
    });
    // O lampião da entrada.
    o.add(lathe([[0.006, 0], [0.0035, 0.008], [0.0026, 0.062], [0, 0.062]], far ? 4 : 6, -0.215, -0.11), '#2e3234');
    o.box(0.012, 0.014, 0.012, -0.215, 0.062, -0.11, VIDRO, { glow: 1 });
    o.add(P.cone(0.012, 0.01, 4, -0.215, 0.076, -0.11), '#2e3234');
  },
};
