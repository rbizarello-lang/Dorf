import * as THREE from 'three/webgpu';
import { curve, lathe, loft, tube, type V3 } from '../escultura';
import { elipse, margem, ret, type Jardim, type V2 } from './oficina';

// Capadócia do século X: o pátio-jardim bizantino. A casa é de cantaria de tufo, com loggia de três arcos, andar de arcos cegos em
// ferradura sobre pilastras (Çanlı Kilise, Selime) e fiadas de tijolo entre as de pedra; ao lado, o cone de tufo escavado. No meio, a
// fíale: bacia de mármore de quatro lóbulos com o strobilion (a pinha de bronze) jorrando, quatro canais em cruz e quatro canteiros de
// rosas, lírios e ervas, com mosaico em volta. Romãzeiras, ciprestes, parreira e o pavão dos mosaicos.
const TUFO = '#f0d6a8', TUFO2 = '#e6c492', TIJOLO = '#b4583c', MARMORE = '#f1ebdf', TELHA = '#b86446', MADEIRA = '#7a5232', PEDRA = '#d2b68a', FOLHA = '#4f7a3a', BRONZE = '#8d7a3c';
/** Centro da fíale. */
const CX = 0, CZ = 0.045;
const HX = -0.035, HZ = -0.268, W = 0.3, D = 0.12, F = HZ + D / 2;

/** Bacia de quatro lóbulos (nas diagonais; nos eixos saem os canais). */
const bacia = (k: number, n: number): V2[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2, r = (0.058 + 0.019 * Math.abs(Math.sin(a * 2)) ** 0.6) * k;
  return [CX + Math.cos(a) * r, CZ + Math.sin(a) * r];
});
/** Os quatro braços da cruz: direção e comprimento a partir do centro. */
const CANAIS: [number, number, number][] = [[1, 0, 0.205], [-1, 0, 0.205], [0, 1, 0.19], [0, -1, 0.175]];
const canal = (dx: number, dz: number, L: number) => ret(CX + dx * (0.058 + L) / 2, CZ + dz * (0.058 + L) / 2, dx ? L - 0.058 : 0.024, dz ? L - 0.058 : 0.024);

export const capadocia: Jardim = {
  chao: [
    { poly: margem([[-0.29, -0.31], [0, -0.35], [0.29, -0.31], [0.39, -0.12], [0.39, 0.08], [0.31, 0.24], [0.13, 0.37], [-0.13, 0.37], [-0.31, 0.24], [-0.39, 0.08], [-0.39, -0.12]], 36), color: '#d9bc90' },
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => ({ poly: ([[0.03, 0.03], [0.185, 0.03], [0.185, 0.095], [0.13, 0.145], [0.03, sz > 0 ? 0.16 : 0.125]] as V2[]).map(([x, z]) => [CX + sx * x, CZ + sz * z] as V2), color: '#6f8a44', relva: true })),
  ],
  agua: [
    { poly: bacia(1, 24), y: 0.021, fundo: '#4a8884', fundura: 0.02 },
    ...CANAIS.map(([dx, dz, L]) => ({ poly: canal(dx, dz, L), y: 0.007, fundo: '#3c7674', fundura: 0.022 })),
  ],
  plantas: [
    ['tree:round', -0.262, -0.222, 0.56, '#8a9a5a'], ['tree:apricot', 0.325, -0.135, 0.55, '#eec6cc'],
    ['bush', -0.335, 0.16, 0.6, '#8a9a62'], ['bush', 0.34, 0.14, 0.55, '#8a9a62'],
    ['flower', -0.245, 0.215, 0.85, '#d8432e'], ['flower', 0.24, 0.225, 0.85, '#f4d35a'], ['flower', 0.25, -0.1, 0.8, '#f6f1e4'],
  ],
  gente: [['folk:plain', -0.105, -0.155, -1.2], ['folk:plain', 0.222, 0.1, 2.8]],
  kit: (o) => {
    const { P, far } = o;
    const seg = far ? 4 : 7;
    /** Arco em ferradura no plano da fachada: aduelas do raio `r` ao de fora (ou até a linha `topo`), de `z0` a `z1`; com `alt`, alternadas. */
    const ferradura = (cx: number, cy: number, r: number, t: number, z0: number, z1: number, cor: string, alt?: string, topo?: number) => {
      const a0 = Math.PI * 1.13, a1 = -Math.PI * 0.13;
      const sec = (i: number): V3[] => {
        const a = a0 + ((a1 - a0) * i) / seg, c = Math.cos(a), s = Math.sin(a), x = cx + c * r, y = cy + s * r;
        const [X, Y] = topo === undefined ? [cx + c * (r + t), cy + s * (r + t)] : [x, topo];
        return [[x, y, z0], [x, y, z1], [X, Y, z1], [X, Y, z0]];
      };
      if (alt && !far) for (let i = 0; i < seg; i++) o.add(loft([sec(i), sec(i + 1)], [false, false]), i % 2 ? alt : cor);
      else o.add(loft(Array.from({ length: seg + 1 }, (_, i) => sec(i))), cor);
    };

    // A casa: térreo recuado atrás da loggia, andar de cima inteiro sobre ela e o telhado baixo de telha.
    const back = F - 0.048, yu = 0.098, yt = 0.168;
    o.parede(W - 0.006, yu, back - (HZ - D / 2), HX, 0, (back + HZ - D / 2) / 2, TUFO2);
    for (const s of [1, -1]) o.parede(0.012, yu, F - back, HX + s * (W / 2 - 0.006), 0, (F + back) / 2, TUFO);
    o.box(W, 0.008, F - back + 0.012, HX, 0, (F + back) / 2 + 0.004, PEDRA);
    // Ao fundo da loggia, a porta em arco e duas janelas.
    o.porta(HX, 0.006, back, 0.036, 0.066, TIJOLO, '#7a3628', true);
    for (const s of [1, -1]) o.janela(HX + s * 0.092, 0.035, back, 0.022, 0.032, TIJOLO, '#ffd98a', undefined, true);
    for (let k = 0; k < 3; k++) {
      const x = HX + (k - 1) * 0.098;
      ferradura(x, 0.05, 0.039, 0, F - 0.013, F, TUFO, undefined, yu);
      if (!far) ferradura(x, 0.05, 0.0372, 0.0075, F - 0.002, F + 0.0025, MARMORE, TIJOLO);
      for (const s of [1, -1]) o.box(0.0118, yu - 0.05, 0.013, x + s * 0.0435, 0.05, F - 0.0065, TUFO);
    }
    for (let k = 0; k < 4; k++) {
      const x = HX + Math.max(-0.141, Math.min(0.141, (k - 1.5) * 0.098));
      o.add(P.cyl(0.0058, 0.0072, 0.036, far ? 5 : 8, x, 0.006, F - 0.006), MARMORE, far ? {} : { soft: 60 });
      o.box(0.019, 0.011, 0.017, x, 0.04, F - 0.006, MARMORE);
      if (!far) o.box(0.017, 0.006, 0.017, x, 0.007, F - 0.006, MARMORE);
    }
    o.parede(W, yt - yu, D, HX, yu, HZ, TUFO);
    // Fiadas de tijolo entre as de pedra, dando a volta na casa.
    for (const [y, h] of [[yu - 0.001, 0.0065], [yu + 0.011, 0.0035], [yt - 0.007, 0.007]]) o.box(W + 0.004, h, D + 0.004, HX, y, HZ, TIJOLO);
    // Arcos cegos em ferradura sobre pilastras; janelas no de centro e nos de fora.
    for (let k = 0; k < 5; k++) {
      const x = HX + (k - 2) * 0.057;
      ferradura(x, 0.137, 0.018, 0.0062, F, F + 0.004, TUFO2, TIJOLO);
      if (k % 2 === 0) o.janela(x, 0.118, F, 0.017, 0.031, MADEIRA, '#ffd98a', undefined, true);
      else if (!far) o.arco(0.02, 0.033, x, 0.116, F + 0.0008, '#c9a474');
    }
    for (let k = 0; k < 6; k++) {
      const x = HX + (k - 2.5) * 0.057;
      o.box(0.0085, 0.019, 0.0045, x, 0.111, F + 0.0022, TUFO2);
      if (!far) o.box(0.0125, 0.0042, 0.0062, x, 0.129, F + 0.0028, MARMORE);
    }
    if (!far) for (const s of [1, -1]) for (const z of [0]) o.em(HX + s * W / 2, HZ + z, s * Math.PI / 2, () => o.janela(0, 0.118, 0, 0.016, 0.028, TIJOLO, '#ffd98a', undefined, true));
    o.duasAguas(W + 0.028, D + 0.032, yt + 0.004, 0.035, TELHA, { x: HX, z: HZ, fiadas: 11, cume: '#9a4c34', ponta: TUFO });
    o.box(W + 0.012, 0.005, D + 0.012, HX, yt - 0.001, HZ, MARMORE);

    // O cone de tufo escavado: chapéu de basalto, porta e janelinhas.
    const chx = 0.198, chz = -0.262, n = far ? 7 : 12;
    const cone = (perfil: V2[], cor: string, j: number) => o.add(P.jitter(lathe(perfil, n), j, 9).translate(chx, 0, chz), cor, { grad: [0.78, 1.08, 0, 0.22], ...(far ? {} : { soft: 38 }) });
    cone([[0.058, 0], [0.052, 0.03], [0.043, 0.08], [0.037, 0.13], [0.026, 0.18], [0.014, 0.212]], '#ecd0a2', 0.004);
    o.add(P.jitter(lathe([[0.012, 0.206], [0.028, 0.214], [0.02, 0.23], [0, 0.25]], far ? 6 : 9), 0.003, 4).translate(chx, 0, chz), '#5a463c');
    const olho = (a: number, y: number, r: number, w: number, h: number) => o.em(chx + Math.sin(a) * r, chz + Math.cos(a) * r, a, () => {
      o.arco(w + 0.006, h + 0.004, 0, y - 0.002, 0.001, TIJOLO);
      o.arco(w, h, 0, y, 0.002, '#ffd98a', { glow: 1 });
    });
    o.em(chx - 0.005, chz + 0.055, -0.08, () => o.porta(0, 0, 0, 0.022, 0.038, TIJOLO, '#5a2e22', true));
    olho(0.12, 0.072, 0.047, 0.011, 0.018); olho(-0.35, 0.118, 0.041, 0.01, 0.016); olho(0.45, 0.138, 0.037, 0.008, 0.013); olho(0, 0.166, 0.032, 0.008, 0.012);

    // A fíale: parede de mármore, o mosaico, o pedestal e a pinha de bronze com os fios d'água.
    const borda = bacia(1.04, far ? 16 : 24);
    o.correr(borda, o.seco(0.0135, 0, 0.0285, 0.003), MARMORE, { grad: [0.84, 1.04, 0, 0.028] }, true);
    if (!far) o.correr(bacia(1.14, far ? 16 : 24), o.seco(0.008, 0, 0.0085), '#cdbb98', {}, true);
    if (!far) for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) {
      // Duas cintas de tesselas em cada quadrante, alternando as cores.
      for (const [r, m, dr] of [[0.0955, 8, 0.0135], [0.111, 8, 0.01]] as const) {
        const a = k * Math.PI / 2 + 0.24 + ((i + 0.5) / m) * (Math.PI / 2 - 0.48);
        o.add(new THREE.PlaneGeometry(dr, 0.011).rotateX(-Math.PI / 2).translate(0, 0.0048, 0).rotateY(-a + (r > 0.1 ? Math.PI / 4 : 0)).translate(CX + Math.cos(a) * r, 0, CZ + Math.sin(a) * r), r > 0.1 ? ['#2f5a7a', '#f1ebdf'][i % 2] : ['#a8432e', '#f1ebdf', '#c9a04a'][i % 3]);
      }
    }
    o.add(lathe([[0.019, 0], [0.019, 0.022], [0.01, 0.028], [0.0072, 0.042], [0.009, 0.052], [0.022, 0.06], [0.022, 0.065], [0, 0.064]], far ? 6 : 10, CX, CZ), MARMORE, far ? {} : { soft: 35 });
    const ns = far ? 6 : 10, pinha: V2[] = [[0.006, 0.064], [0.0135, 0.072], [0.0145, 0.081], [0.012, 0.09], [0.0075, 0.098], [0.0012, 0.105]];
    // As escamas: os anéis alternados entram e saem.
    o.add(loft(pinha.map(([r, y], j) => Array.from({ length: ns }, (_, i) => {
      const a = ((i + (j % 2) * 0.5) / ns) * Math.PI * 2, q = r * ((i + j) % 2 && !far ? 1.14 : 0.94);
      return [CX + Math.cos(a) * q, y, CZ + Math.sin(a) * q] as V3;
    }))), BRONZE, { grad: [0.8, 1.2, 0.064, 0.105] });
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const c = Math.cos(a), s = Math.sin(a), pt = (r: number, y: number): V3 => [CX + c * r, y, CZ + s * r];
      o.add(tube(curve([pt(0.004, 0.103), pt(0.024, 0.11), pt(0.042, 0.075), pt(0.047, 0.022)], far ? 3 : 4), 0.0012, 0.0024, 3, [false, false]), '#cfeaf4');
    }

    // Os canais: guias de pedra clara, o tanquinho na ponta e a bica que cai da bacia.
    for (const [dx, dz, L] of CANAIS) {
      const px = -dz * 0.0145, pz = dx * 0.0145, a = 0.072, p = (u: number, s: number): V2 => [CX + dx * u + px * s, CZ + dz * u + pz * s];
      o.correr([p(a, 1), p(L, 1), p(L, -1), p(a, -1)], o.seco(0.0085, 0, 0.0155, 0.002), MARMORE);
      if (!far) o.fio([CX + dx * 0.064, 0.027, CZ + dz * 0.064], [CX + dx * 0.088, 0.008, CZ + dz * 0.088], 0.0035, 0.002);
    }

    // Os quatro canteiros: rosas, lírios e ervas, com a beira de buxo.
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const q = (x: number, z: number): V2 => [CX + sx * x, CZ + sz * z];
      o.sebe([q(0.186, 0.03), q(0.186, 0.096), q(0.13, 0.146), q(0.036, sz > 0 ? 0.158 : 0.124)], 0.013, 0.017, '#456a32');
      const [rx, rz] = q(0.147, 0.066), [ex, ez] = q(0.066, sz > 0 ? 0.126 : 0.108);
      if (sx * sz > 0) {
        o.arbusto(rx, 0, rz, 0.024, FOLHA, { corFlor: '#c8304a', miolo: '#f2c83a', s: 3 + sx, n: 4, flores: 26, tam: 0.27 });
        o.flores([q(0.125, 0.11), q(0.103, 0.126), q(0.148, 0.102)], 0.03, 0.0105, ['#f4f1e6'], '#5d8a45', 0, 'umbela');
      } else {
        o.flores([q(0.145, 0.052), q(0.162, 0.076), q(0.14, 0.092), q(0.12, 0.112)], 0.034, 0.0112, ['#f7f3e8', '#e8a0b4'], '#5d8a45', 0, 'umbela');
        for (let k = 0; k < 3; k++) o.almofada(ex + (k - 1) * 0.017, ez + (k % 2) * 0.011, 0.0125, '#8fa674', k % 2 ? '#a088d0' : '#8a6ab8', { h: 0.024, n: 9, s: k + 5 });
      }
      if (sx * sz > 0) o.almofada(...q(0.095, 0.1), 0.017, '#93a878', null, { h: 0.022, s: 8 + sx });
      else o.arbusto(q(0.098, 0.108)[0], 0, q(0.098, 0.108)[1], 0.018, '#527a38', { corFlor: '#d8404e', s: 8 + sx, n: 3, flores: 14, tam: 0.3 });
    }

    // Romãzeiras: tronco curto, copa em três tufos e as romãs.
    for (const [x, z, s] of [[0.283, 0.02, 1], [-0.262, 0.135, 0.85], [0.272, 0.14, 0.8]]) {
      for (const d of [-1, 1]) o.galho([[x + d * 0.003, 0, z], [x - d * 0.003 * s, 0.022 * s, z + d * 0.002], [x + d * 0.014 * s, 0.05 * s, z]], 0.0042 * s, 0.0022, '#7a5a40');
      o.arbusto(x, 0.034 * s, z, 0.034 * s, '#53803a', { corFlor: null, s: Math.round(s * 7), n: 5, h: 0.95 });
      for (let k = 0; k < (far ? 3 : 6); k++) {
        const a = k * 2.4 + s, u = 0.62 + 0.36 * ((k % 3) / 3), y = 0.034 * s + 0.038 * s * (0.42 + Math.sqrt(1 - u * u) * 0.95);
        o.fruta([x + Math.cos(a) * 0.041 * s * u, y, z + Math.sin(a) * 0.041 * s * u], 0.0064 * s, k % 2 ? '#d63a28' : '#e8632c');
      }
    }
    // Ciprestes esguios.
    for (const [x, z, h] of [[-0.335, -0.11, 0.2], [-0.215, -0.3, 0.17], [0.29, -0.215, 0.19], [0.36, -0.045, 0.15]]) {
      o.galho([[x, 0, z], [x, 0.02, z]], 0.005, 0.004, '#6b4a34');
      o.torneado(x, z, [[0.006, 0.012], [0.021, 0.045], [0.024, h * 0.4], [0.017, h * 0.75], [0, h]], '#3c5e38', { solta: 0.4, folha: 1.25, cobre: 0.8 });
    }
    // Caramanchão de parreira à esquerda, com os cachos.
    for (const x of [-0.355, -0.265]) for (const z of [-0.035, 0.075]) o.box(0.008, 0.078, 0.008, x, 0, z, MADEIRA);
    for (const x of [-0.355, -0.265]) o.box(0.006, 0.006, 0.136, x, 0.076, 0.02, MADEIRA);
    for (let k = 0; k < 5; k++) o.box(0.108, 0.004, 0.0048, -0.31, 0.082, -0.04 + k * 0.03, MADEIRA);
    o.trepadeira([[-0.352, 0, 0.072], [-0.35, 0.05, 0.07], [-0.342, 0.086, 0.058], [-0.33, 0.09, 0.0], [-0.335, 0.09, -0.04]], 0.0165, 0.019, '#5f8a36', null, 2);
    o.trepadeira([[-0.318, 0.09, 0.066], [-0.296, 0.09, 0.02], [-0.282, 0.09, -0.036]], 0.0165, 0.021, '#7a9a3e', null, 5);
    // Damasco de junquilhos e capins ao pé do muro.
    for (const [x, z, h, s] of [[0.33, 0.1, 0.036, 1], [-0.35, 0.14, 0.032, 2], [0.24, 0.255, 0.034, 3], [-0.26, 0.235, 0.034, 4], [-0.335, -0.17, 0.036, 5], [0.33, -0.17, 0.034, 6]] as const) o.touceira(x, z, h, 15, s % 2 ? '#a3a65c' : '#8b9a50', { w: 0.002, alto: 0.72, raio: 0.011, s });
    o.beirada([[0.12, 0.31], [0.2, 0.285], [0.29, 0.215], [-0.12, 0.32], [-0.22, 0.29], [-0.3, 0.2], [0.35, 0.04]], 0.018, '#8f9f4e', ['#d8404e', '#f4c040', '#f7f3e8']);
    if (!far) for (let k = 0; k < 4; k++) o.add(lathe([[0, 0.055], [0.004, 0.064], [0.0065, 0.074], [0, 0.079]], 5, -0.345 + (k % 3) * 0.035, -0.03 + k * 0.019), '#5e2f66');

    // O pavão: peito azul, crista e a cauda verde arrastada, com os olhos.
    o.em(0.232, 0.17, -0.45, () => {
      for (const z of [-0.004, 0.004]) o.ripa([0, 0, z], [0, 0.016, z], 0.0022, '#8a7a5a');
      o.add(P.ico(1, far ? 0 : 1).scale(0.017, 0.012, 0.01).translate(0, 0.022, 0), '#2350a8', far ? {} : { soft: 60 });
      o.add(tube([[0.01, 0.025, 0], [0.019, 0.036, 0], [0.018, 0.048, 0]], 0.0058, 0.0028, far ? 3 : 5), '#2a62c0');
      o.add(P.ico(0.0048, 0).translate(0.02, 0.051, 0), '#2a62c0');
      o.add(P.cone(0.0016, 0.007, 3, 0.025, 0.049, 0).rotateZ(0), '#d9b04a');
      if (!far) for (const z of [-0.004, 0, 0.004]) o.ripa([0.019, 0.054, z * 0.4], [0.017, 0.063, z], 0.0012, '#2f8a6a');
      const rabo = (x: number, y: number, hw: number): V3[] => [[x, y, -hw], [x, y + 0.004, 0], [x, y, hw], [x, y - 0.002, 0]];
      o.add(loft([rabo(-0.008, 0.026, 0.006), rabo(-0.032, 0.016, 0.014), rabo(-0.058, 0.004, 0.022), rabo(-0.074, 0.003, 0.012)]), '#2e7a58');
      if (!far) for (const [x, y, z] of [[-0.032, 0.02, -0.006], [-0.032, 0.02, 0.006], [-0.048, 0.0132, -0.012], [-0.048, 0.0132, 0.012], [-0.062, 0.0075, 0]]) {
        o.add(P.oct(0.0045).scale(1, 0.4, 1).translate(x, y, z), '#d9b04a');
        o.add(P.oct(0.0024).scale(1, 0.5, 1).translate(x, y + 0.0022, z), '#1f3a8a');
      }
    });

    // Vasos de barro na entrada dos canteiros.
    for (const [x, z, r, f] of [[-0.062, 0.268, 0.0105, '#d8404e'], [0.062, 0.268, 0.0105, '#f7f3e8'], [-0.2, 0.245, 0.009, '#f4c040']] as const) o.vaso(x, z, r, '#b86a3e', FOLHA, f);
    o.add(lathe([[0.01, 0], [0.019, 0.016], [0.017, 0.032], [0.007, 0.042], [0.01, 0.047], [0, 0.046]], far ? 6 : 10, -0.172, 0.225), '#a85a34', far ? {} : { soft: 50 });
    o.passos([[0.0, 0.26], [0.004, 0.298], [-0.003, 0.338]], 0.022, '#e4d4b0');

    // Muro baixo de pedra com pilares, no fundo e nos lados; a frente fica aberta.
    const muros: V2[][] = [[[-0.33, 0.21], [-0.392, 0.07], [-0.39, -0.12], [-0.29, -0.3], [-0.13, -0.355]], [[-0.13, -0.355], [0.13, -0.355], [0.29, -0.3], [0.39, -0.12], [0.392, 0.07], [0.33, 0.21]], [[0.3, 0.245], [0.16, 0.35], [0.1, 0.362]], [[-0.1, 0.362], [-0.16, 0.35], [-0.3, 0.245]]];
    const feitos = new Set<string>();
    for (const m of muros) {
      o.muro(m, 0.016, far ? 0.035 : 0.028, PEDRA, far ? undefined : '#ead8b4');
      for (const [x, z] of m) {
        if (feitos.has(`${x},${z}`)) continue;
        feitos.add(`${x},${z}`);
        o.box(0.026, 0.043, 0.026, x, 0, z, TUFO2);
        if (!far) o.add(P.cone(0.02, 0.012, 4).rotateY(Math.PI / 4).translate(x, 0.043, z), MARMORE);
      }
    }
    // Banco de pedra ao pé do cone.
    o.em(0.19, -0.168, 0, () => {
      for (const s of [1, -1]) o.box(0.008, 0.014, 0.018, s * 0.024, 0, 0, PEDRA);
      o.laje(elipse(0, 0, 0.038, 0.012, far ? 6 : 10), 0.014, 0.02, MARMORE);
    });
  },
};
