import * as THREE from 'three/webgpu';
import { mulberry32 } from '../../core/rng';
import type { KPart, Prims } from './inverno';
import { ANCIA_KITS } from './ancias';
import { block, curve, floorAt, lathe, loft, sculpt, secX, secY, tube, type SPart, type V3 } from './escultura';

// Kits dos segredos causados das paisagens (`Theme.eggs`): o mangue e o caranguejo-uçá da Guanabara, o pouso de tropa
// e a mula solta do Brasil, a toca e as pegadas da raposa branca do Inverno, o nilômetro e o escriba do Egito. Ficam num arquivo à parte para não
// disputar o lib.ts nem os arquivos de kit de cada tema com as outras frentes. As primitivas vêm do lib.ts por
// injeção (`Prims`). Convenções do lib: os bichos olham para +x e ficam sobre o chão (y = 0); `tint = 1` deixa a cor
// da instância tingir a parte; `glow` acende à noite.

type Col = THREE.ColorRepresentation;

/** Kits esculpidos (`sculpt`): usam o material de normais suaves (`reliefSoft`), não o de faces planas. */
export const SCULPTED: ReadonlySet<string> = new Set(['egg:mangue', 'egg:esfinge', 'egg:piramide', 'egg:pouso', 'egg:toca', 'egg:nilometro', 'egg:profetas', 'egg:onca', 'egg:gato', 'egg:ibis', 'egg:troll', 'egg:cerejeira-milenar', 'egg:lago-carpa', 'egg:gato-da-sorte', 'egg:queijo', 'egg:menino-dique', 'fauna:crab', 'fauna:mule', 'fauna:scribe', ...ANCIA_KITS.map((k) => `egg:${k}`)]);

/** Gira a forma em torno da própria base e só então a põe no lugar. */
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);

// ---------------------------------------------------------------- Guanabara: mangue e caranguejo-uçá

const ROOT = '#9a5a3a';
const BARK = '#6f5646';
const LEAVES: Col[] = ['#3f8f4a', '#58a653', '#74ba5c', '#2f7b47'];

/** Gira em torno do eixo vertical e põe no lugar (as peças de um conjunto montado na origem). */
const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0) => g.rotateY(ry).translate(x, y, z);

/**
 * Um mangue-vermelho: tronco fino e torto que começa bem acima da lama, sobre um leque de raízes-escora em arco
 * (algumas se bifurcam antes de tocar o chão), raízes aéreas que descem da copa e a copa em tufos achatados de verdes
 * diferentes. As raízes descem abaixo do chão: na margem, o que a lama não cobre entra na água. `s` escala a árvore.
 */
function mangrove(P: Prims, x: number, z: number, s: number, seed: number): SPart[] {
  const r = mulberry32(seed);
  const knee = (0.05 + r() * 0.012) * s, top = (0.135 + r() * 0.03) * s;
  const lx = (r() - 0.5) * 0.034 * s, lz = (r() - 0.5) * 0.034 * s;
  const parts: SPart[] = [];
  parts.push({ geo: tube(curve([[x, knee * 0.7, z], [x + lx * 0.2, (knee + top) / 2, z + lz * 0.6], [x + lx, top, z + lz]], 4), 0.0074 * s, 0.0042 * s, 5), color: BARK, soft: 80, grad: [0.8, 1.08, knee, top] });
  const n = 6 + (r() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.6, reach = (0.046 + r() * 0.024) * s, h = knee * (0.72 + r() * 0.5);
    const c = Math.cos(a), sn = Math.sin(a);
    const arc: V3[] = [[x, h, z], [x + c * reach * 0.5, h * 0.92, z + sn * reach * 0.5], [x + c * reach * 0.92, h * 0.45, z + sn * reach * 0.92], [x + c * reach * 1.04, -0.07, z + sn * reach * 1.04]];
    parts.push({ geo: tube(curve(arc, 5), 0.0038 * s, 0.0026 * s, 4), color: ROOT, soft: 80, grad: [0.7, 1.1, -0.01, knee] });
    // Uma em cada três se bifurca: a raiz mais fina sai do meio do arco e toca a lama mais adiante.
    if (i % 3 === 1) {
      const b = a + 0.55, far = reach * 1.45;
      parts.push({ geo: tube(curve([arc[1], [x + Math.cos(b) * far * 0.8, h * 0.5, z + Math.sin(b) * far * 0.8], [x + Math.cos(b) * far, -0.07, z + Math.sin(b) * far]], 4), 0.0026 * s, 0.002 * s, 4), color: ROOT, soft: 80, grad: [0.7, 1.1, -0.01, knee] });
    }
  }
  const tufts = s > 0.8 ? 4 : 3;
  for (let i = 0; i < tufts; i++) {
    const a = r() * Math.PI * 2, d = i ? (0.03 + r() * 0.018) * s : 0, rr = (i ? 0.03 + r() * 0.01 : 0.044) * s;
    const cx = x + lx + Math.cos(a) * d, cy = top + (i ? (r() - 0.45) * 0.016 : 0.014) * s, cz = z + lz + Math.sin(a) * d;
    parts.push({ geo: P.jitter(P.ico(rr, 1), rr * 0.16, seed + i * 7).scale(1.32, 0.58, 1.26).translate(cx, cy, cz), color: LEAVES[(i + seed) % LEAVES.length], grad: [0.6, 1.14, cy - rr * 0.5, cy + rr * 0.5] });
    // Raiz aérea: um fio que desce do tufo até a lama.
    if (i && i < 3) parts.push({ geo: tube([[cx, cy - rr * 0.3, cz], [cx + 0.002, cy * 0.5, cz - 0.002], [cx, -0.06, cz]], 0.0016 * s, 0.0012 * s, 3), color: ROOT });
  }
  return parts;
}

/** Canoa de um tronco só, puxada para a lama: casco, o oco escuro, a vara e o samburá com os uçás catados. */
function canoe(P: Prims, x: number, y: number, z: number, ry: number): SPart[] {
  const L = 0.05, secs: V3[][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = -1 + (i / 8) * 2, w = Math.sqrt(Math.max(0, 1 - t * t * 0.96));
    secs.push(secX(t * L, 0.005 * t * t, 0.0115 + 0.004 * t * t, 0.0125 * w + 0.0006, 8, 2.3));
  }
  const m = (g: THREE.BufferGeometry) => put(g, x, y, z, ry);
  return [
    { geo: m(loft(secs)), color: '#8a6a48', soft: 60, grad: [0.75, 1.1, y, y + 0.014] },
    { geo: m(lathe([[1, 0.0118], [0, 0.0118]], 10).scale(0.04, 1, 0.0092)), color: '#3b2a1f' },
    { geo: m(tube([[-0.03, 0.013, 0.004], [0.055, 0.03, 0.01]], 0.0012, 0.001, 4)), color: '#c9b384' },
    { geo: m(lathe([[0.0055, 0.011], [0.0085, 0.019], [0.0075, 0.022], [0.0068, 0.0215], [0, 0.0205]], 7, -0.014, 0)), color: '#c59a52', soft: 60 },
    { geo: m(P.ico(0.0052, 0).scale(1.2, 0.5, 1.1).translate(-0.014, 0.022, 0)), color: '#b8452f' },
  ];
}

/**
 * O mangue do segredo: mangues-vermelhos de vários tamanhos na beira, com as raízes entrando na água (a frente do
 * kit, +x, fica virada para ela), sobre bancos de lama mole de tons diferentes. Na lama, as poças da maré que
 * espelham o céu, os pneumatóforos em fila, as tocas do uçá com o monte em volta da boca, folhas caídas, mudas e a
 * canoa do catador.
 */
export function mangueGeometry(P: Prims): THREE.BufferGeometry {
  const r = mulberry32(0x3a96e);
  const parts: SPart[] = [];
  // Banco de lama: um monte muito baixo, de topo chato e contorno irregular, mais claro (seco) na beira.
  const bank = (x: number, y: number, z: number, rx: number, rz: number, h: number, col: Col, seed: number) =>
    parts.push({ geo: P.jitter(lathe([[1, -0.006], [0.9, h * 0.55], [0.72, h], [0, h]], 12).scale(rx, 1, rz), Math.min(rx, rz) * 0.2, seed).translate(x, y, z), color: col, soft: 50, grad: [1.3, 0.96, y, y + h] });
  bank(-0.012, 0, 0.004, 0.105, 0.125, 0.006, '#6a5f4a', 3);
  bank(0.07, -0.016, -0.05, 0.075, 0.085, 0.009, '#5a5142', 5);
  bank(0.075, -0.018, 0.085, 0.055, 0.06, 0.008, '#625846', 8);
  bank(-0.07, 0.001, -0.1, 0.05, 0.045, 0.005, '#766a50', 11);
  // Poças da maré: o céu espelhado, com a beira mais escura.
  for (const [x, z, rr, ry] of [[-0.05, 0.03, 0.022, 0.4], [0.012, -0.062, 0.017, 1.3], [-0.01, 0.085, 0.015, 2.2]] as const) {
    parts.push({ geo: put(lathe([[1, 0], [0, 0]], 9).scale(rr * 1.35, 1, rr), x, 0.0066, z, ry), color: '#4c6660' });
    parts.push({ geo: put(lathe([[1, 0], [0, 0]], 9).scale(rr * 1.1, 1, rr * 0.74), x, 0.0071, z, ry), color: '#9ccbc8' });
  }
  const trees: [number, number, number][] = [[-0.04, -0.03, 1.15], [0.045, -0.088, 0.95], [0.088, 0.008, 0.86], [-0.03, 0.1, 0.9], [0.115, -0.05, 0.68], [0.1, 0.09, 0.6]];
  trees.forEach(([x, z, s], i) => parts.push(...mangrove(P, x, z, s, 17 + i * 13)));
  const nearTree = (x: number, z: number, d: number) => trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < d);
  // Pneumatóforos: as raízes que sobem da lama para respirar, em grupos soltos.
  for (let i = 0; i < 26; i++) {
    const x = -0.09 + r() * 0.22, z = -0.13 + r() * 0.27, h = 0.011 + r() * 0.015;
    if (nearTree(x, z, 0.018) || Math.hypot(x + 0.02, z) > 0.135) continue;
    parts.push({ geo: P.cone(0.002, h, 4, x, x > 0.045 ? -0.012 : 0.003, z), color: '#3f352b' });
  }
  // Tocas do uçá: a boca escura e o monte de lama tirada em volta dela.
  for (const [x, z] of [[-0.075, -0.04], [-0.012, 0.045], [0.02, -0.02], [-0.06, 0.075], [0.03, 0.062]] as const) {
    parts.push({ geo: lathe([[0.0105, 0.004], [0.0085, 0.008], [0.006, 0.0088], [0.005, 0.0068]], 7, x, z), color: '#7d6f56', soft: 60 });
    parts.push({ geo: lathe([[0.0052, 0.007], [0, 0.007]], 7, x, z), color: '#17120f' });
  }
  // Folhas caídas (amarelas e ferrugem) e mudas de dois pares de folhas.
  for (let i = 0; i < 9; i++) {
    const x = -0.09 + r() * 0.15, z = -0.11 + r() * 0.22;
    parts.push({ geo: put(lathe([[1, 0], [0, 0.0006]], 4).scale(0.0058, 1, 0.003), x, 0.0068, z, r() * 6), color: i % 3 ? '#d8b23a' : '#c2702c' });
  }
  for (const [x, z] of [[-0.082, 0.02], [0.03, 0.02], [-0.02, -0.085], [0.005, 0.118]] as const) {
    parts.push({ geo: P.cone(0.0013, 0.017, 4, x, 0.004, z), color: '#5f7f3e' });
    for (const a of [0.4, 2.5, 4.3]) parts.push({ geo: put(P.ico(0.0052, 0).scale(1.7, 0.3, 0.8).translate(0.006, 0, 0), x, 0.019 + a * 0.0007, z, a), color: '#7cc257' });
  }
  parts.push(...canoe(P, 0.012, 0.0062, 0.016, -0.5));
  return sculpt(P, parts);
}

/**
 * Caranguejo-uçá: carapaça larga e abaulada (a instância a tinge), olhos em pedúnculo, duas pinças e quatro pares de
 * patas dobradas. A frente dele (olhos e pinças) fica em +z e o corpo é largo em x: como os bichos andam para +x,
 * ele anda de lado. Sai `CRAB_SIZE` vezes maior que o natural: do tamanho de verdade ele sumia na lama.
 */
const CRAB_SIZE = 1.9;
export function crabGeometry(P: Prims): THREE.BufferGeometry {
  const LEG = '#c8463a';
  const parts: SPart[] = [
    { geo: P.ico(1, 1).scale(0.0128, 0.0054, 0.0096).translate(0, 0.0092, 0), color: '#fff', tint: 1, soft: 70, grad: [0.8, 1.12, 0.006, 0.014] },
    { geo: P.ico(1, 0).scale(0.0092, 0.003, 0.0072).translate(0, 0.0052, 0.0008), color: '#d9c7b0' },
  ];
  for (const sx of [1, -1]) {
    for (let i = 0; i < 4; i++) {
      const z = -0.0072 + i * 0.0042;
      parts.push({ geo: tube([[sx * 0.008, 0.0085, z], [sx * 0.0165, 0.0122, z - 0.001], [sx * 0.0218, 0, z - 0.002]], 0.0015, 0.0008, 3), color: LEG });
    }
    // Pinça: o braço sai para a frente e a quela, mais grossa e clara, fecha para dentro.
    parts.push({ geo: tube([[sx * 0.008, 0.008, 0.006], [sx * 0.0128, 0.0072, 0.0125], [sx * 0.0105, 0.0062, 0.0162]], 0.0021, 0.0019, 4), color: LEG, soft: 80 });
    parts.push({ geo: P.ico(1, 0).scale(0.0036, 0.0027, 0.0044).translate(sx * 0.0088, 0.0058, 0.018), color: '#e7806a', soft: 70 });
    parts.push({ geo: P.cyl(0.0005, 0.0006, 0.005, 3, sx * 0.004, 0.0125, 0.0072), color: '#3a2a2a' });
    parts.push({ geo: P.ico(0.0013, 0).translate(sx * 0.004, 0.0182, 0.0072), color: '#16110f' });
  }
  return sculpt(P, parts).scale(CRAB_SIZE, CRAB_SIZE, CRAB_SIZE);
}

// ---------------------------------------------------------------- Brasil: pouso de tropa e mula solta

const THATCH = '#c2a25c';
const WOOD = '#5c4634';
const LEATHER = '#6e4b32';

/**
 * Pouso de tropa: o rancho aberto de sapé (duas águas de palha que cedem com o peso, de beiral desfiado) sobre
 * esteios de tronco roliço, as bruacas de couro, os sacos e o barril à sombra, a cangalha e a manta no varal e, do
 * lado de fora, a trempe com o caldeirão sobre o fogo (a brasa acende à noite), o tronco de sentar e a viola
 * encostada no esteio. A frente do rancho (o lado do fogo) fica em +z.
 */
export function pousoGeometry(P: Prims): THREE.BufferGeometry {
  const W = 0.064, D = 0.042, EAVE = 0.06, RIDGE = 0.102, X = W + 0.016, Z = D + 0.018;
  const post = (x: number, z: number, h: number, r = 0.0038): SPart => ({ geo: lathe([[r * 1.15, -0.012], [r, h * 0.5], [r * 0.9, h]], 6, x, z), color: WOOD, soft: 70, grad: [0.8, 1.12, 0, h] });
  // O sapé: uma manta grossa que desce da cumeeira aos beirais numa curva frouxa; o tremor desfia a borda.
  const roofY = (z: number) => RIDGE - Math.abs(z / Z) ** 1.25 * (RIDGE - EAVE + 0.012);
  const rings = [-1, -0.72, -0.42, -0.14, 0.14, 0.42, 0.72, 1].map((t): V3[] => {
    const z = t * Z, y = roofY(z), xs = [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((u) => u * X);
    return [...xs.map((x): V3 => [x, y + 0.0055, z]), ...xs.reverse().map((x): V3 => [x, y - 0.0045, z])];
  });
  const bruaca = (x: number, y: number, z: number, ry: number, col: Col): SPart[] => [
    { geo: put(block(0.03, 0.02, 0.019, 0.0045), x, y, z, ry), color: col, soft: 50, grad: [0.8, 1.08, y, y + 0.02] },
    { geo: put(block(0.0045, 0.0206, 0.0196, 0.001, -0.007), x, y, z, ry), color: '#d2bb8e' },
    { geo: put(block(0.0045, 0.0206, 0.0196, 0.001, 0.007), x, y, z, ry), color: '#d2bb8e' },
  ];
  const sack = (x: number, y: number, z: number, k: number, col: Col, seed: number): SPart => ({ geo: P.jitter(P.ico(1, 1), 0.1, seed).scale(0.0135 * k, 0.0095 * k, 0.0115 * k).translate(x, y + 0.008 * k, z), color: col, soft: 70 });
  const fire: V3 = [0.012, 0, 0.088];
  return sculpt(P, [
    // Chão batido do rancho e o terreiro do fogo.
    { geo: P.jitter(lathe([[1, -0.005], [0.9, 0.002], [0.7, 0.0042], [0, 0.0042]], 12).scale(0.1, 1, 0.108), 0.014, 21).translate(0, 0, 0.02), color: '#a98862', soft: 50, grad: [1.2, 0.97, 0, 0.0042] },
    post(W, D, EAVE), post(-W, D, EAVE), post(W, -D, EAVE), post(-W, -D, EAVE),
    post(W, 0, RIDGE - 0.006, 0.0042), post(-W, 0, RIDGE - 0.006, 0.0042),
    // Cumeeira, frechais e a manta de sapé com o remate mais escuro no alto.
    { geo: tube([[-X + 0.004, RIDGE - 0.006, 0], [X - 0.004, RIDGE - 0.006, 0]], 0.0042, 0.0042, 5), color: WOOD, soft: 70 },
    ...[D, -D].map((z): SPart => ({ geo: tube([[-X + 0.006, EAVE, z], [X - 0.006, EAVE, z]], 0.0034, 0.0034, 5), color: WOOD, soft: 70 })),
    { geo: P.jitter(loft(rings), 0.0032, 5), color: THATCH, soft: 38, grad: [0.74, 1.1, EAVE - 0.012, RIDGE + 0.004] },
    { geo: tube([[-X - 0.001, RIDGE + 0.005, 0], [0, RIDGE + 0.0062, 0], [X + 0.001, RIDGE + 0.005, 0]], 0.0062, 0.0062, 5), color: '#9c7f45', soft: 70 },
    // A carga à sombra: bruacas de couro em pilha, sacos de mantimento e um barril com os arcos de ferro.
    ...bruaca(-0.034, 0.004, -0.014, 0.1, LEATHER), ...bruaca(-0.03, 0.004, 0.01, -0.15, '#7d5839'), ...bruaca(-0.032, 0.024, -0.003, 0.35, LEATHER),
    sack(0.004, 0.004, -0.02, 1, '#dcc592', 3), sack(0.022, 0.004, -0.008, 0.9, '#cdb07a', 5), sack(0.011, 0.016, -0.014, 0.85, '#e6d3a6', 8),
    { geo: lathe([[0.0076, 0.004], [0.0098, 0.012], [0.0098, 0.021], [0.0076, 0.029], [0, 0.029]], 8, 0.042, -0.018), color: '#86623f', soft: 50 },
    ...[0.0095, 0.0225].map((y): SPart => ({ geo: lathe([[0.0102, y], [0.0102, y + 0.0022]], 8, 0.042, -0.018), color: '#2f2924' })),
    // Varal: a cangalha de madeira e couro e a manta vermelha da tropa, dobrada sobre a vara.
    post(0.028, 0.014, 0.032, 0.0026), post(0.06, 0.014, 0.032, 0.0026),
    { geo: tube([[0.024, 0.031, 0.014], [0.064, 0.031, 0.014]], 0.0022, 0.0022, 4), color: WOOD, soft: 70 },
    { geo: loft([-1, -0.55, 0, 0.55, 1].map((t): V3[] => { const y = 0.0348 - Math.abs(t) ** 1.4 * 0.018, z = 0.014 + t * 0.0072; return [[0.029, y + 0.0013, z], [0.046, y + 0.0013, z], [0.046, y - 0.0013, z], [0.029, y - 0.0013, z]]; })), color: '#b23c30', soft: 40 },
    { geo: block(0.011, 0.009, 0.021, 0.003, 0.053, 0.0265, 0.014), color: LEATHER, soft: 50 },
    // Fogo de trempe: pedras, três varas, o caldeirão de ferro pendurado e a chama (acende à noite).
    ...[0, 1, 2, 3, 4, 5].map((i): SPart => ({ geo: P.jitter(P.ico(0.0054, 0), 0.0012, i).translate(fire[0] + Math.cos(i * 1.047) * 0.0145, 0.0052, fire[2] + Math.sin(i * 1.047) * 0.0145), color: '#7d7870', soft: 50 })),
    ...[0, 1, 2].map((i): SPart => ({ geo: tube([[fire[0] + Math.cos(i * 2.094 + 0.5) * 0.021, 0.002, fire[2] + Math.sin(i * 2.094 + 0.5) * 0.021], [fire[0], 0.05, fire[2]]], 0.0013, 0.0011, 4), color: '#3c2e24' })),
    { geo: lathe([[0.0042, 0.0195], [0.0078, 0.0225], [0.0086, 0.0285], [0.0074, 0.0325], [0, 0.0318]], 8, fire[0], fire[2]), color: '#26211f', soft: 60 },
    { geo: P.cone(0.0078, 0.017, 5, fire[0], 0.0045, fire[2]), color: '#ff9a3c', glow: 1 },
    { geo: P.cone(0.0042, 0.012, 4, fire[0] + 0.003, 0.0055, fire[2] - 0.002), color: '#ffd76a', glow: 1 },
    // Um tronco para sentar e a viola encostada no esteio.
    { geo: tube([[fire[0] - 0.05, 0.0085, fire[2] - 0.006], [fire[0] - 0.022, 0.0085, fire[2] + 0.014]], 0.0064, 0.006, 6), color: '#6b513a', soft: 70 },
    ...([[0.0075, 0.0098, 0.0125], [0.0056, 0.007, 0.0245]] as const).map(([rx, ry, y]): SPart => ({ geo: at(P.ico(1, 1).scale(rx, ry, 0.0024).translate(0, y, 0), W - 0.004, 0.004, D + 0.0105, -0.3), color: '#c08a45', soft: 70 })),
    { geo: at(P.box(0.0022, 0.021, 0.002, 0, 0.029, 0), W - 0.004, 0.004, D + 0.0105, -0.3), color: '#4a3526' },
  ]);
}

/**
 * Mula solta no pouso: sem a carga, só com o cabresto e a marca da cangalha no lombo. Corpo em barril, pescoço e
 * cabeça comprida de focinho claro, orelhas longas, crina curta e as canelas escuras. A instância tinge o pelo
 * (a mula de tropa do comboio, `muleGeometry` em kits/brasil.ts, tem cor fixa e vai carregada).
 */
export function looseMuleGeometry(P: Prims): THREE.BufferGeometry {
  const DARK = '#33281f';
  const coat = (geo: THREE.BufferGeometry, soft = 65): SPart => ({ geo, color: '#fff', tint: 1, soft, grad: [0.8, 1.1, 0.022, 0.052] });
  const leg = (x: number, z: number): SPart[] => [
    { geo: lathe([[0.0023, 0.004], [0.0025, 0.014], [0.0038, 0.028]], 5, x, z), color: '#fff', tint: 1, soft: 70, grad: [0.5, 1, 0.004, 0.024] },
    { geo: P.cyl(0.0025, 0.003, 0.0042, 5, x, 0, z), color: DARK },
  ];
  return sculpt(P, [
    coat(loft(([[-0.0245, 0.031, 0.042, 0.0048], [-0.02, 0.0248, 0.0478, 0.0102], [-0.008, 0.0236, 0.0464, 0.011], [0.006, 0.024, 0.046, 0.0106], [0.016, 0.0248, 0.0482, 0.0102], [0.0235, 0.031, 0.047, 0.0056]] as const).map(([x, y0, y1, w]) => secX(x, y0, y1, w, 8, 2.2)))),
    coat(tube(curve([[0.016, 0.04, 0], [0.027, 0.052, 0], [0.034, 0.0605, 0]], 3), 0.0076, 0.0054, 6), 80),
    coat(loft(([[0.028, 0.0545, 0.0665, 0.0052], [0.036, 0.0535, 0.0662, 0.0054], [0.046, 0.0525, 0.0622, 0.0042], [0.0515, 0.053, 0.0592, 0.003]] as const).map(([x, y0, y1, w]) => secX(x, y0, y1, w, 7, 2.2)))),
    { geo: P.ico(1, 0).scale(0.0042, 0.0037, 0.0037).translate(0.051, 0.0558, 0), color: '#e6dccb', soft: 70 },
    // Orelhas compridas, crina curta e o rabo.
    ...[0.0036, -0.0036].map((z): SPart => ({ geo: at(P.ico(1, 0).scale(0.0022, 0.0078, 0.003).translate(0, 0.0066, 0), 0.031, 0.0635, z, z * 55, 0, 0.3), color: '#fff', tint: 1, soft: 70, grad: [0.9, 0.62, 0.066, 0.078] })),
    { geo: tube([[0.017, 0.0495, 0], [0.027, 0.0595, 0], [0.0315, 0.0668, 0]], 0.0022, 0.0018, 4), color: DARK },
    { geo: tube([[-0.0238, 0.0435, 0], [-0.03, 0.036, 0], [-0.0312, 0.019, 0]], 0.002, 0.0012, 4), color: DARK },
    // Cabresto e a marca da cangalha.
    { geo: P.box(0.0024, 0.0122, 0.0112, 0.0405, 0.0535), color: '#a8372e' },
    { geo: P.ico(1, 0).scale(0.0085, 0.0014, 0.0094).translate(-0.002, 0.0468, 0), color: '#cdbfae' },
    ...leg(0.0145, 0.0066), ...leg(0.0145, -0.0066), ...leg(-0.0145, 0.0066), ...leg(-0.0145, -0.0066),
  ]);
}

// ---------------------------------------------------------------- Inverno: toca e pegadas da raposa branca

const SNOW = '#f1f5f8';

/**
 * Toca da raposa-do-ártico: um monte de neve soprada pelo vento com três pedras escuras, arredondadas pelo gelo, que
 * furam a neve e levam cada uma o seu boné mole; a boca é um arco de pedra virado para +x (de onde chega o rastro),
 * com a soleira de terra pisada, sobre um terreiro de neve azulada. Ao lado, uma tramazeira de galhos nus e curvos,
 * com cachos de bagas vermelhas. Branco sobre branco não lê na distância em que se joga: a pedra escura, a sombra
 * azul e o vermelho das bagas marcam o lugar.
 */
export function tocaGeometry(P: Prims): THREE.BufferGeometry {
  const ROCK = '#4d5868', TWIG = '#3a2c25';
  const dome: [number, number][] = [[1, 0], [0.96, 0.22], [0.72, 0.42], [0.38, 0.52], [0, 0.55]];
  // Uma pedra com o boné de neve: a neve cobre só o topo e transborda um pouco, a face escura fica à vista.
  const rock = (x: number, z: number, r: number, h: number, seed: number): SPart[] => [
    { geo: P.jitter(P.ico(r, 1), r * 0.12, seed).scale(1.1, h, 1).translate(x, r * h * 0.5, z), color: ROCK, soft: 42, grad: [0.68, 1.14, 0, r * h * 1.4] },
    { geo: P.jitter(lathe(dome, 9), 0.05, seed + 1).scale(r * 0.88, r * 0.78, r * 0.82).translate(x - r * 0.06, r * h * 1.1, z), color: SNOW, soft: 75 },
  ];
  // Cacho de bagas: quatro bagas juntas e a neve pousada em cima.
  const berries = (x: number, y: number, z: number, r = 0.0105): SPart[] => [
    ...[[0, 0, 0], [0.62, -0.25, 0.3], [-0.5, -0.2, 0.45], [0.1, -0.3, -0.62]].map(([dx, dy, dz]): SPart => ({ geo: P.ico(r * 0.62, 0).translate(x + dx * r, y + dy * r, z + dz * r), color: '#c8362b', soft: 80 })),
    { geo: lathe(dome, 7).scale(r * 0.95, r * 0.8, r * 0.95).translate(x, y + r * 0.42, z), color: SNOW, soft: 75 },
  ];
  const T: V3 = [-0.074, 0, 0.03];
  const bough = (from: number, to: V3, r = 0.0025): SPart => {
    const a: V3 = [T[0] - 0.003, from, T[2] + 0.003], b: V3 = [T[0] + to[0], to[1], T[2] + to[2]];
    return { geo: tube(curve([a, [(a[0] + b[0]) / 2, a[1] + (b[1] - a[1]) * 0.72, (a[2] + b[2]) / 2], b], 3), r, r * 0.5, 4), color: TWIG, soft: 70 };
  };
  const arch: V3[] = [0, 1, 2, 3, 4, 5, 6].map((i) => [0.03, Math.sin((i / 6) * Math.PI) * 0.03 - 0.002, Math.cos((i / 6) * Math.PI) * 0.027]);
  return sculpt(P, [
    // Terreiro: a neve pisada em volta da boca, mais azul que a do campo.
    { geo: P.jitter(lathe([[1, -0.004], [0.92, 0.0016], [0.7, 0.003], [0, 0.003]], 12).scale(0.105, 1, 0.1), 0.006, 4).translate(0.014, 0, 0), color: '#a9bdd6', soft: 50 },
    // O monte de neve sobre a toca e as pedras que o furam.
    { geo: P.jitter(lathe([[1, -0.08], [0.96, 0.24], [0.78, 0.62], [0.46, 0.9], [0, 1]], 11), 0.04, 6).scale(0.058, 0.04, 0.062).translate(-0.022, 0, 0), color: SNOW, soft: 70, grad: [0.84, 1.03, 0, 0.04] },
    ...rock(-0.002, -0.046, 0.04, 0.95, 7), ...rock(0.004, 0.045, 0.034, 0.9, 11), ...rock(-0.056, -0.004, 0.03, 0.85, 15),
    // A boca: o vão escuro, o arco de pedra que o emoldura, a neve pousada no arco e a soleira de terra pisada.
    { geo: P.ico(1, 1).scale(0.009, 0.026, 0.023).translate(0.03, 0.002, 0), color: '#14100e' },
    { geo: P.jitter(tube(arch, 0.0088, 0.0088, 6), 0.0012, 9), color: ROCK, soft: 55, grad: [0.72, 1.12, 0, 0.036] },
    { geo: P.jitter(lathe(dome, 9), 0.05, 13).scale(0.02, 0.016, 0.03).translate(0.024, 0.033, 0), color: SNOW, soft: 75 },
    { geo: P.jitter(lathe([[1, 0], [0.7, 0.0012], [0, 0.0012]], 9).scale(0.022, 1, 0.019), 0.002, 3).translate(0.058, 0.0034, 0), color: '#7d6a56', soft: 50 },
    { geo: P.jitter(P.ico(0.01, 1), 0.002, 9).scale(1, 0.75, 1).translate(0.058, 0.005, -0.052), color: '#566170', soft: 42 },
    // Tramazeira: tronco e galhos nus, cachos de bagas vermelhas com a neve por cima.
    { geo: tube(curve([[T[0], -0.004, T[2]], [T[0] - 0.005, 0.05, T[2] + 0.002], [T[0] - 0.003, 0.102, T[2] + 0.004]], 4), 0.0048, 0.0026, 5), color: TWIG, soft: 70 },
    bough(0.068, [-0.034, 0.118, -0.012]), bough(0.08, [0.026, 0.128, 0.018]), bough(0.1, [-0.01, 0.15, 0.014], 0.0022), bough(0.058, [0.004, 0.1, -0.03]),
    ...berries(T[0] - 0.036, 0.119, T[2] - 0.013), ...berries(T[0] + 0.028, 0.129, T[2] + 0.019), ...berries(T[0] - 0.011, 0.152, T[2] + 0.015, 0.0115), ...berries(T[0] + 0.005, 0.101, T[2] - 0.032, 0.009),
  ]);
}

/**
 * Um passo do rastro: as quatro patas da raposa no trote (dois pares desencontrados), cada uma um furo raso e
 * azulado na neve com a borda levantada. O rastro segue para +x; a instância tinge os furos.
 */
export function pegadaGeometry(P: Prims): THREE.BufferGeometry {
  const paw = (x: number, z: number): KPart[] => [
    { geo: P.cyl(0.0052, 0.0056, 0.0012, 6, x, 0.0008, z), color: '#e4ecf5' },
    { geo: P.cyl(0.0042, 0.0042, 0.0012, 6).scale(1.25, 1, 1).translate(x, 0.0014, z), color: '#fff', tint: 1 },
  ];
  return P.kit([...paw(0.012, 0.004), ...paw(0.004, -0.004), ...paw(-0.008, 0.004), ...paw(-0.016, -0.004)]);
}

// ---------------------------------------------------------------- Egito: esfinge e pirâmide

const LAPIS = '#2c6f9c';
const OCHRE = '#b5462f';

/**
 * Esfinge: o leão deitado de corpo inteiro (garupa alta, lombo, ombros), as patas dianteiras estendidas, as coxas
 * dobradas e a cauda enrolada na anca; o rosto sai do nemes de listras de lápis-lazúli, com a naja na testa e a
 * barba. Entre as patas, a estela de granito rosa. Tudo sobre um soco de pedra, com a areia subindo nos cantos.
 * Olha para +x; a instância tinge a pedra. Tem ~0,29 de comprimento: maior que uma casa, bem menor que a pirâmide.
 */
export function esfingeGeometry(P: Prims): THREE.BufferGeometry {
  const PL = 0.014;
  const stone = (geo: THREE.BufferGeometry, soft = 55, k = 1): SPart => ({ geo, color: new THREE.Color(k, k, k), tint: 1, soft, grad: [0.86, 1.06, PL, 0.12] });
  // Corpo: seções ao longo de x, de fundo chato (o leão está deitado no soco).
  const body: [number, number, number][] = [[-0.12, 0.036, 0.01], [-0.111, 0.056, 0.025], [-0.088, 0.068, 0.034], [-0.052, 0.063, 0.033], [-0.016, 0.058, 0.03], [0.02, 0.065, 0.034], [0.046, 0.067, 0.031], [0.061, 0.06, 0.022], [0.068, 0.048, 0.011]];
  const paw = (z: number): THREE.BufferGeometry =>
    loft(([[0.03, 0.032, 0.011], [0.052, 0.023, 0.0105], [0.078, 0.017, 0.0095], [0.112, 0.0155, 0.0095], [0.127, 0.0145, 0.0108], [0.137, 0.009, 0.007]] as const).map(([x, h, w]) => floorAt(secX(x, PL - 0.008, PL + h, w, 8, 3.2, z), PL)));
  const hind = (z: number): THREE.BufferGeometry =>
    loft(([[-0.082, 0.008, 0.006], [-0.066, 0.014, 0.0085], [-0.034, 0.013, 0.0085], [-0.022, 0.012, 0.0095], [-0.014, 0.007, 0.006]] as const).map(([x, h, w]) => floorAt(secX(x, PL - 0.006, PL + h, w, 8, 3, z), PL)));
  // Nemes: anéis horizontais que alargam da testa aos ombros; cada faixa é uma parte, azul ou pedra.
  const NX = 0.04;
  const nemes: [number, number, number][] = [[0.07, 0.014, 0.041], [0.078, 0.0165, 0.0395], [0.086, 0.0185, 0.0375], [0.094, 0.0202, 0.035], [0.102, 0.0212, 0.032], [0.11, 0.0214, 0.0285], [0.117, 0.0205, 0.0245], [0.123, 0.018, 0.0195], [0.1275, 0.0135, 0.0135]];
  const band = (i: number) => loft([nemes[i], nemes[i + 1]].map(([y, rx, rz]) => secY(y, rx, rz, 14, 2.7, NX - (0.128 - y) * 0.05, 0)), [i === 0, i === nemes.length - 2]);
  const tail = curve([[-0.117, 0.03, 0.008], [-0.116, 0.022, 0.034], [-0.094, 0.018, 0.05], [-0.062, 0.02, 0.05]], 6);
  return sculpt(P, [
    // Soco (desce bem abaixo do chão: em encosta, o lado de baixo não fica no ar) e a areia nos cantos.
    { geo: block(0.3, 0.09, 0.122, 0.005, 0.008, PL - 0.09, 0), color: '#c9c2b4', tint: 1, grad: [0.72, 0.95, -0.02, PL] },
    ...([[-0.1, 0.058, 0.06, 0.035, 2], [0.07, -0.062, 0.07, 0.03, 5], [0.15, 0.03, 0.045, 0.04, 9]] as const).map(([x, z, rx, rz, sd]): SPart => ({ geo: P.jitter(lathe([[1, -0.004], [0.8, 0.006], [0.45, 0.0115], [0, 0.013]], 9).scale(rx, 1, rz), 0.006, sd).translate(x, 0, z), color: '#fff', tint: 1, soft: 60, grad: [1.02, 1.12, 0, 0.013] })),
    stone(loft(body.map(([x, top, w]) => floorAt(secX(x, PL - 0.012, top, w, 12, 2.7), PL)))),
    // Coxas dobradas, as patas de trás e a cauda.
    ...[1, -1].flatMap((sz) => [stone(P.ico(1, 1).scale(0.037, 0.028, 0.014).translate(-0.08, PL + 0.024, sz * 0.033), 70), stone(hind(sz * 0.043))]),
    stone(tube(tail, 0.0042, 0.0032, 5), 80),
    stone(P.ico(0.0052, 0).translate(-0.06, 0.021, 0.05), 80),
    stone(paw(0.022)), stone(paw(-0.022)),
    // Peito e pescoço, por dentro do nemes.
    stone(loft(([[0.046, 0.024, 0.029, 0.04], [0.064, 0.02, 0.025, 0.043], [0.082, 0.015, 0.018, 0.046]] as const).map(([y, rx, rz, x]) => secY(y, rx, rz, 10, 2.4, x, 0)))),
    ...nemes.slice(0, -1).map((_, i): SPart => (i % 2 ? { geo: band(i), color: LAPIS, soft: 50 } : stone(band(i), 50, 1.04))),
    // As abas do nemes caem sobre o peito, uma de cada lado do rosto.
    ...[1, -1].flatMap((sz) => [0, 1, 2, 3].map((i): SPart => {
      const lap = (k: number) => secY(0.074 - k * 0.0075, 0.0036, 0.0098 - k * 0.0005, 8, 3, 0.0612 + k * 0.0011, sz * 0.021);
      const g = loft([lap(i), lap(i + 1)], [i === 0, i === 3]);
      return i % 2 ? stone(g, 50, 1.04) : { geo: g, color: LAPIS, soft: 50 };
    })),
    // Rosto: sai do nemes para a frente; nariz, olhos, a naja dourada e a barba.
    stone(P.ico(1, 1).scale(0.0185, 0.0215, 0.0172).translate(0.053, 0.1, 0), 70, 1.06),
    stone(loft([secX(0.0705, 0.097, 0.107, 0.0026, 5, 2), secX(0.0745, 0.0975, 0.1015, 0.0034, 5, 2)]), 60, 1.06),
    ...[0.0072, -0.0072].map((z): SPart => ({ geo: P.box(0.0012, 0.0022, 0.0048, 0.0688, 0.1055, z), color: '#2a2320' })),
    { geo: P.box(0.0012, 0.0012, 0.008, 0.0694, 0.0915, 0), color: '#8a6a52' },
    { geo: lathe([[0.0022, 0.116], [0.0034, 0.121], [0.0026, 0.1265], [0, 0.1285]], 5, 0.0625, 0), color: '#e2b23c', glow: 0.35, soft: 60 },
    stone(tube([[0.066, 0.086, 0], [0.0705, 0.076, 0], [0.0725, 0.066, 0]], 0.0046, 0.0032, 5), 60, 0.92),
    // A estela do sonho, entre as patas.
    { geo: block(0.007, 0.034, 0.024, 0.002, 0.092, PL, 0), color: '#b0624c', soft: 30 },
    { geo: P.box(0.0012, 0.006, 0.014, 0.0958, PL + 0.022, 0), color: '#e2b23c', glow: 0.3 },
  ]);
}

/**
 * Pirâmide: as fiadas de pedra em degraus (cada uma pega a luz no seu rebordo), o revestimento liso de calcário
 * branco que sobrou no alto e o piramídio dourado. Na face de +x, a porta e, ao pé, o templo de pilares com a
 * cornija pintada; num canto do pátio, a pirâmide-satélite. O pátio de lajes desce bem abaixo do chão, como um
 * terraço. Tem 0,46 de base e 0,345 de altura: passa das palmeiras e de qualquer casa. A instância tinge a pedra.
 */
export function piramideGeometry(P: Prims): THREE.BufferGeometry {
  const sq = (y: number, hw: number, x = 0, z = 0): V3[] => [[x + hw, y, z - hw], [x + hw, y, z + hw], [x - hw, y, z + hw], [x - hw, y, z - hw]];
  const parts: SPart[] = [];
  /** Uma pirâmide de fiadas: `n` degraus até `cut` da altura, revestimento liso dali ao piramídio. */
  const pyr = (cx: number, cz: number, W: number, H: number, n: number, cut: number, y0: number) => {
    const hw = (y: number) => (W / 2) * (1 - y / H);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * H * cut, b = ((i + 1) / n) * H * cut;
      const f = 0.93 + (((i * 7919) % 13) / 13) * 0.12;
      parts.push({ geo: loft([sq(y0 + a, hw(a), cx, cz), sq(y0 + b, hw(a) - (hw(a) - hw(b)) * 0.35, cx, cz)], [false, true]), color: new THREE.Color(f, f, f), tint: 1, grad: [0.84, 1.08, y0, y0 + H] });
    }
    const c = H * cut, tip = H * 0.9;
    parts.push({ geo: loft([sq(y0 + c, hw(c) + W * 0.004, cx, cz), sq(y0 + tip, hw(tip), cx, cz)], [false, true]), color: '#fffaf0', tint: 0.35 });
    parts.push({ geo: loft([sq(y0 + tip, hw(tip) + W * 0.004, cx, cz), sq(y0 + H, 0.0004, cx, cz)], [false, true]), color: '#f0c44a', glow: 0.8 });
  };
  const Y = 0.008, CX = -0.045, W = 0.46, H = 0.345;
  // Pátio de lajes: a borda mais clara, o miolo na cor da pedra.
  parts.push({ geo: block(0.61, 0.13, 0.55, 0.006, 0.005, Y - 0.13, 0), color: '#d8d0c0', tint: 1, grad: [0.62, 0.98, -0.06, Y] });
  pyr(CX, 0, W, H, 26, 0.76, Y);
  pyr(0.225, 0.2, 0.1, 0.075, 7, 0.72, Y);
  // A porta na face de +x: umbral de pedra, vão escuro e a verga.
  const dx = CX + (W / 2) * (1 - 0.045 / H);
  parts.push({ geo: block(0.02, 0.036, 0.04, 0.003, dx, Y + 0.022, 0), color: '#fff', tint: 1, grad: [0.9, 1.05, Y + 0.022, Y + 0.058] });
  parts.push({ geo: P.box(0.004, 0.024, 0.018, dx + 0.0085, Y + 0.024, 0), color: '#1a1512' });
  // Templo ao pé da face: paredes em talude, pilares na frente, cornija pintada e a rampa até o pátio.
  const TX = 0.232;
  parts.push({ geo: loft([sq(Y, 0.5).map(([x, y, z]) => [TX + x * 0.07, y, z * 0.13] as V3), sq(Y + 0.036, 0.5).map(([x, y, z]) => [TX + x * 0.062, y, z * 0.122] as V3)], [false, true]), color: '#fff', tint: 1, grad: [0.86, 1.04, Y, Y + 0.036] });
  parts.push({ geo: block(0.07, 0.006, 0.134, 0.0018, TX, Y + 0.036, 0), color: LAPIS });
  parts.push({ geo: block(0.074, 0.004, 0.138, 0.0012, TX, Y + 0.042, 0), color: OCHRE });
  // A laje do teto, da pedra do templo: da cornija pintada fica só a faixa à vista (sem ela o ocre lia como telhado).
  parts.push({ geo: block(0.0715, 0.003, 0.1355, 0.001, TX, Y + 0.0452, 0), color: '#fff', tint: 1 });
  parts.push({ geo: P.box(0.004, 0.024, 0.02, TX + 0.0335, Y, 0), color: '#1a1512' });
  for (const z of [-0.046, -0.026, 0.026, 0.046]) parts.push({ geo: lathe([[0.0048, Y], [0.0042, Y + 0.004], [0.004, Y + 0.028], [0.0056, Y + 0.033], [0.0056, Y + 0.036]], 7, TX + 0.041, z), color: '#fbf3df', soft: 50 });
  // Dois obeliscos de ponta dourada guardam a rampa.
  for (const z of [-0.022, 0.022]) {
    parts.push({ geo: loft([sq(Y, 0.0046, TX + 0.064, z), sq(Y + 0.05, 0.0032, TX + 0.064, z)], [false, true]), color: '#c98a72' });
    parts.push({ geo: loft([sq(Y + 0.05, 0.0034, TX + 0.064, z), sq(Y + 0.058, 0.0003, TX + 0.064, z)], [false, true]), color: '#f0c44a', glow: 0.6 });
  }
  // Areia que o vento junta ao pé das faces.
  for (const [x, z, rx, rz, sd] of [[CX - 0.22, 0.06, 0.045, 0.09, 3], [CX + 0.02, -0.228, 0.1, 0.04, 6], [CX - 0.06, 0.228, 0.09, 0.04, 8], [0.16, -0.2, 0.06, 0.05, 12]] as const)
    parts.push({ geo: P.jitter(lathe([[1, -0.004], [0.8, 0.008], [0.45, 0.016], [0, 0.018]], 9).scale(rx, 1, rz), 0.008, sd).translate(x, Y, z), color: '#fff', tint: 1, soft: 60, grad: [1.02, 1.14, Y, Y + 0.018] });
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- Egito: nilômetro e escriba

const LIME = '#f1e7cf';

/**
 * Nilômetro, em tamanho de monumento (a casa tem ~0,3 de largura): um terraço de calcário claro, de quinas chanfradas
 * e cornija pintada, com o poço redondo no meio (a água do Nilo entra por baixo) e a coluna oitavada graduada em côvados
 * de pé dentro dele, alta como uma casa e com o capitel de lótus dourado, que é o que se vê de longe. Na quina de trás,
 * o mastro de templo com a flâmula de lápis e ocre. Para o rio, em +x (o kit na margem vira a frente para a água), a
 * escada larga entre muretas que descem com ela, com as marcas de cheia pintadas nas muretas, e touceiras de papiro
 * dos dois lados. Atrás, na escala dos escribas, o toldo listrado que cede com o peso do pano, o banco, o rolo, os
 * jarros e a estela em que se anota a cheia. O calcário quase branco, a água turquesa e o ouro é que o destacam da
 * areia dourada.
 */
export function nilometroGeometry(P: Prims): THREE.BufferGeometry {
  const TOP = 0.032, R = 0.05, CX = -0.004, AW = -0.105, AZ = -0.052, AY = TOP + 0.062, H = 0.25;
  const parts: SPart[] = [
    // O terraço desce até bem abaixo do chão: na encosta da margem a quina de baixo não fica no ar.
    { geo: block(0.25, TOP + 0.07, 0.22, 0.007, -0.012, -0.07), color: LIME, soft: 50, grad: [0.72, 1.04, -0.02, TOP] },
    // Cornija pintada na borda do terraço: lápis-lazúli e ocre, como a dos templos.
    { geo: block(0.2535, 0.006, 0.2235, 0.0014, -0.012, TOP - 0.012), color: LAPIS },
    { geo: block(0.255, 0.0035, 0.225, 0.001, -0.012, TOP - 0.019), color: OCHRE },
    // O poço: a mureta redonda e a água parada, turquesa e mais escura no meio.
    { geo: lathe([[R + 0.012, TOP - 0.001], [R + 0.0128, TOP + 0.011], [R + 0.0095, TOP + 0.015], [R + 0.0016, TOP + 0.015], [R, TOP + 0.012], [R, TOP + 0.001]], 20, CX, 0), color: '#d9caa6', soft: 50 },
    { geo: lathe([[R, TOP + 0.006], [0, TOP + 0.006]], 20, CX, 0), color: '#2f9aa6' },
    { geo: lathe([[R * 0.62, TOP + 0.0065], [0, TOP + 0.0065]], 14, CX, 0), color: '#1f7f93' },
    // A coluna graduada: base em degraus, fuste oitavado que afina, as faixas dos côvados e o capitel de lótus sobre a
    // faixa azul. O capitel abre em pétalas (o perfil sobe e desce) e acende um pouco ao sol poente.
    { geo: lathe([[0.029, TOP], [0.029, TOP + 0.009], [0.0235, TOP + 0.012], [0.0235, TOP + 0.018], [0.02, TOP + 0.022], [0.019, TOP + H * 0.55], [0.0172, TOP + H]], 8, CX, 0), color: '#fbf5e4', soft: 30, grad: [0.84, 1.05, TOP, TOP + H] },
    { geo: lathe([[0.019, TOP + H], [0.019, TOP + H + 0.009]], 8, CX, 0), color: LAPIS },
    { geo: lathe([[0.018, TOP + H + 0.009], [0.022, TOP + H + 0.016], [0.031, TOP + H + 0.029], [0.038, TOP + H + 0.038], [0.0385, TOP + H + 0.041], [0.032, TOP + H + 0.043], [0.014, TOP + H + 0.045], [0, TOP + H + 0.045]], 8, CX, 0), color: '#e8b638', soft: 55, glow: 0.25 },
    // O ábaco no alto do capitel, onde os escribas penduravam a régua.
    { geo: block(0.036, 0.008, 0.036, 0.0018, CX, TOP + H + 0.044), color: '#f3e6c4' },
  ];
  for (let i = 0; i < 10; i++) {
    const y = TOP + 0.03 + i * 0.021, r = 0.0192 - i * 0.00018;
    parts.push({ geo: lathe([[r, y], [r, y + 0.0036]], 8, CX, 0), color: i % 2 ? '#3a2c22' : OCHRE });
  }
  // A escada: cada degrau é um bloco até bem abaixo do chão (o que a margem não cobre aparece, o resto fica
  // enterrado), entre duas muretas que descem com ela.
  const SX = 0.112, SW = 0.096;
  for (let i = 0; i < 7; i++) parts.push({ geo: block(0.028, TOP - (i + 1) * 0.012 + 0.08, SW, 0.002, SX + 0.014 + i * 0.026, -0.08), color: i % 2 ? '#e2d5b4' : LIME, soft: 50 });
  for (const sz of [1, -1]) {
    const z0 = sz * (SW / 2), z1 = sz * (SW / 2 + 0.014);
    const rail = (x: number, y: number): V3[] => [[x, -0.08, z0], [x, -0.08, z1], [x, y, z1], [x, y, z0]];
    parts.push({ geo: loft([rail(SX - 0.006, TOP + 0.012), rail(SX + 0.004, TOP + 0.012), rail(SX + 0.19, TOP - 0.07)]), color: '#d9caa6' });
    // As marcas da cheia na face de fora da mureta: traços de ocre de côvado em côvado, e a linha azul da cheia boa.
    for (let k = 0; k < 4; k++) {
      const x = SX + 0.03 + k * 0.034, y = TOP + 0.012 - ((x - SX - 0.004) / 0.186) * 0.082;
      parts.push({ geo: block(0.004, 0.012, 0.0016, 0.0004, x, y - 0.016, z1 + sz * 0.0008), color: k === 1 ? LAPIS : OCHRE });
    }
    // Papiro: hastes finas que abrem em leque, cada uma com o penacho no alto.
    for (let k = 0; k < 7; k++) {
      const bx = SX + 0.02 + (k % 4) * 0.014, bz = sz * (SW / 2 + 0.03 + (k % 3) * 0.009), lx = (k - 3) * 0.006, lz = sz * (0.004 + k * 0.002), h = 0.056 + ((k * 7) % 5) * 0.006;
      parts.push({ geo: tube([[bx, -0.04, bz], [bx + lx * 0.4, h * 0.55, bz + lz * 0.4], [bx + lx, h, bz + lz]], 0.0014, 0.001, 3), color: '#6f9a45' });
      parts.push({ geo: P.ico(1, 0).scale(0.0092, 0.005, 0.0092).translate(bx + lx, h + 0.002, bz + lz), color: k % 2 ? '#8fbf52' : '#a9c765', soft: 70 });
    }
  }
  // O mastro de templo na quina de trás: fuste de cedro, ponta dourada e a flâmula de duas cores, que ondula ao vento.
  const MX = -0.118, MZ = 0.092, MH = 0.33;
  parts.push(
    { geo: block(0.026, 0.012, 0.026, 0.003, MX, TOP, MZ), color: '#d9caa6' },
    { geo: lathe([[0.0046, TOP + 0.012], [0.0038, TOP + MH * 0.6], [0.0026, TOP + MH]], 6, MX, MZ), color: '#7a5434', soft: 70 },
    { geo: lathe([[0.004, TOP + MH], [0, TOP + MH + 0.014]], 6, MX, MZ), color: '#e8b638', glow: 0.25 },
  );
  for (const [k, c] of [[0, LAPIS], [1, '#c8442e']] as const) {
    const y0 = TOP + MH - 0.012 - k * 0.022;
    const flag: V3[][] = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const x = MX - 0.003 - t * 0.085, z = MZ + Math.sin(t * 5.2 + k) * 0.007 * t, y = y0 - t * t * 0.014, w = 0.0095 * (1 - t * 0.55);
      return [[x, y - w, z - 0.0008], [x, y - w, z + 0.0008], [x, y + w, z + 0.0008], [x, y + w, z - 0.0008]];
    });
    parts.push({ geo: loft(flag), color: c });
  }
  // O posto do escriba: esteios torneados, o toldo de listras que cede no meio, o banco, o rolo, dois jarros e a estela.
  for (const [dx, dz] of [[-0.023, 0.04], [0.023, 0.04], [-0.023, -0.04], [0.023, -0.04]] as const) {
    parts.push({ geo: lathe([[0.003, TOP], [0.0022, TOP + 0.03], [0.0026, AY + 0.002]], 5, AW + dx, AZ + dz), color: '#6a4a30', soft: 70 });
  }
  const sag = (z: number) => AY + 0.0035 - 0.0075 * (1 - (z / 0.045) ** 2);
  for (let i = 0; i < 5; i++) {
    const z0 = -0.045 + i * 0.018;
    const rings = [0, 0.5, 1].map((t): V3[] => { const z = z0 + t * 0.018, y = sag(z); return [[AW - 0.028, y + 0.0011, AZ + z], [AW + 0.028, y + 0.0011, AZ + z], [AW + 0.028, y - 0.0011, AZ + z], [AW - 0.028, y - 0.0011, AZ + z]]; });
    parts.push({ geo: loft(rings), color: i % 2 ? '#f6efdc' : OCHRE, soft: 40 });
  }
  const jar: [number, number][] = [[0.004, 0], [0.0082, 0.006], [0.0088, 0.011], [0.0052, 0.017], [0.0062, 0.02], [0, 0.0195]];
  parts.push(
    { geo: block(0.016, 0.01, 0.022, 0.0025, AW, TOP, AZ + 0.004), color: '#8a6a44', soft: 50 },
    { geo: tube([[AW - 0.004, TOP + 0.0115, AZ - 0.003], [AW + 0.004, TOP + 0.0115, AZ + 0.011]], 0.0016, 0.0016, 5), color: '#efe2b4', soft: 70 },
    { geo: lathe(jar, 8, AW + 0.004, AZ - 0.026).translate(0, TOP, 0), color: '#c47a4a', soft: 60 },
    { geo: lathe(jar, 8).scale(0.82, 0.8, 0.82).translate(AW - 0.012, TOP, AZ - 0.034), color: '#b56a40', soft: 60 },
    // A estela da cheia: pedra de topo redondo, com a faixa azul e o disco dourado no alto.
    { geo: loft([0, 0.5, 1].map((t) => secX(-0.105 + t * 0.008, TOP, TOP + 0.058 - t * 0.003, 0.016, 10, 2.6, 0.03))), color: '#f6efdc', soft: 40 },
    { geo: block(0.009, 0.004, 0.028, 0.0008, -0.1, TOP + 0.04, 0.03), color: LAPIS },
    { geo: lathe([[0.0042, 0], [0.0042, 0.002], [0, 0.002]], 8).rotateZ(Math.PI / 2).translate(-0.0955, TOP + 0.05, 0.03), color: '#e8b638', glow: 0.2 },
  );
  return sculpt(P, parts);
}

/**
 * Escriba: saiote de linho (a instância o tinge), tronco nu, colar largo azul, peruca preta até os ombros e o rolo
 * de papiro estendido nas mãos. Do tamanho dos aldeões (`folkGeometry` no lib.ts), olhando para +x, com o pé na
 * origem.
 */
export function scribeGeometry(P: Prims): THREE.BufferGeometry {
  const SKIN = '#a8714a', WIG = '#1b1614';
  return sculpt(P, [
    ...[0.0032, -0.0032].map((z): SPart => ({ geo: lathe([[0.0026, 0], [0.0023, 0.011]], 5, 0, z), color: SKIN, soft: 70 })),
    { geo: lathe([[0.0118, 0.0095], [0.0106, 0.017], [0.0086, 0.0255], [0, 0.0255]], 8), color: '#fff', tint: 1, soft: 70, grad: [0.86, 1.05, 0.01, 0.025] },
    { geo: lathe([[0.0082, 0.025], [0.009, 0.032], [0.0076, 0.0375], [0.0036, 0.0398], [0, 0.0398]], 8).scale(0.8, 1, 1.1), color: SKIN, soft: 70 },
    { geo: lathe([[0.0094, 0.0352], [0.006, 0.0388]], 8).scale(0.86, 1, 1.06), color: LAPIS, soft: 40 },
    { geo: P.ico(0.0068, 1).translate(0.001, 0.0455, 0), color: SKIN, soft: 80 },
    { geo: lathe([[0.0084, 0.039], [0.0087, 0.046], [0.0075, 0.051], [0.004, 0.0537], [0, 0.0542]], 8, -0.0022, 0), color: WIG, soft: 70 },
    // Os braços à frente e o papiro aberto entre as mãos, com as duas pontas enroladas.
    ...[0.008, -0.008].map((z): SPart => ({ geo: tube([[0.001, 0.036, z], [0.007, 0.03, z], [0.0135, 0.0275, z * 0.78]], 0.0021, 0.0018, 4), color: SKIN, soft: 80 })),
    { geo: at(P.box(0.0026, 0.012, 0.0165), 0.0145, 0.022, 0, 0, 0, -0.35), color: '#efe2b4' },
    ...[0, 0.012].map((h): SPart => ({ geo: tube([[0.0145 + h * 0.343, 0.022 + h * 0.94, -0.0088], [0.0145 + h * 0.343, 0.022 + h * 0.94, 0.0088]], 0.0015, 0.0015, 5), color: '#e2d19c', soft: 70 })),
  ]).scale(1.4, 1.4, 1.4);
}
