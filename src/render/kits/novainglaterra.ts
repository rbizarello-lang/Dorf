import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { block, lathe, loft, sculpt, type SPart, type V3 } from './escultura';
import { onFace, prism } from './cidade';
import { tuft } from './arvore';

// Kits da Nova Inglaterra no outono (Vermont e New Hampshire, 1820 a 1860): a ponte coberta de treliça, as medas de
// milho e a abóbora do campo de colheita, o celeiro redondo de pedra dos Shakers (maravilha), o redil das merinos e a cabana de açúcar de
// bordo dos segredos. As primitivas vêm do lib.ts por injeção (`Prims`), sem import em ciclo. Convenções do lib: a frente
// fica em +x, o pé em y = 0; `tint = 1` deixa a cor da instância tingir a parte; `glow` acende à noite.

type Col = THREE.ColorRepresentation;

/** Kits esculpidos daqui (material de normais suaves, `reliefSoft`, escolhido em `Lib.material`). */
export const NI_SCULPTED: ReadonlySet<string> = new Set(['egg:acucar', 'egg:merinos']);

const WHITE = '#ede8dc';
const DARK = '#2a2420';
const STONE = '#8c8a82';

/** Prisma de duas águas com a cumeeira ao longo de x (o mesmo do `canalRoof` e do `gable` da maravilha). */
const gable = (w: number, rh: number, d: number, y: number) =>
  new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(w, rh / 1.5, d / 1.732).translate(0, y + rh / 3, 0);

// ---------------------------------------------------------------- ponte coberta

/**
 * Ponte coberta de Vermont (treliça de Town, 1820): uma caixa comprida de tábuas vermelhas com telhado de duas águas
 * sobre o rio, os portais claros de empena nas pontas e a boca escura por onde passa a carroça, uma fresta de janelas
 * ao longo do costado e as cabeceiras de pedra. O tabuleiro fica alto o bastante para o barco passar por baixo, como o
 * arco de madeira. `main` = tábuas, `det` = telhado. ~260 triângulos.
 */
export function coveredBridgeGeometry(P: Prims, main: Col, det: Col): THREE.BufferGeometry {
  const L = 0.46, H = 0.085, W = 0.1, Y = 0.06; // comprimento da caixa, altura das paredes, largura e altura do tabuleiro
  const parts: KPart[] = [];
  // Cabeceiras de pedra nas margens e o tabuleiro que sai da caixa até elas.
  for (const s of [1, -1]) {
    parts.push({ geo: P.jitter(P.box(0.07, Y + 0.02, 0.13, s * 0.29, -0.03), 0.003, s > 0 ? 3 : 5), color: STONE, grad: [0.78, 1.05, -0.03, Y] });
    parts.push({ geo: P.box(0.06, 0.008, W * 0.9, s * (L / 2 + 0.025), Y - 0.008), color: '#6a5a48' });
  }
  // Costados de tábuas: a parede inteira mais as tábuas em relevo (listras verticais mais escuras).
  for (const z of [W / 2, -W / 2]) {
    parts.push({ geo: P.box(L, H, 0.006, 0, Y, z), color: main, grad: [0.82, 1.05, Y, Y + H] });
    const n = 14;
    for (let i = 0; i < n; i++) parts.push({ geo: P.box(0.0035, H * 0.96, 0.0025, -L / 2 + (L * (i + 0.5)) / n, Y + 0.002, z + Math.sign(z) * 0.0035), color: '#6e2018' });
    // Fresta de luz sob o beiral (a treliça aparece por ela).
    parts.push({ geo: P.box(L * 0.82, 0.012, 0.003, 0, Y + H - 0.026, z + Math.sign(z) * 0.0042), color: DARK });
  }
  // Fundo escuro da boca (o interior visto de fora) e o piso.
  parts.push({ geo: P.box(L - 0.012, H - 0.004, W - 0.012, 0, Y + 0.002), color: DARK });
  parts.push({ geo: P.box(L + 0.01, 0.01, W + 0.012, 0, Y - 0.01), color: '#5a4a3a' });
  // Portais: a empena clara nas pontas, com a boca recortada (moldura em U) e o triângulo da empena por cima.
  for (const s of [1, -1]) {
    const x = s * (L / 2 + 0.003);
    for (const z of [W / 2 - 0.008, -W / 2 + 0.008]) parts.push({ geo: P.box(0.008, H, 0.016, x, Y, z), color: WHITE });
    parts.push({ geo: P.box(0.008, 0.016, W, x, Y + H - 0.016), color: WHITE });
    const tri = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
    tri.scale(0.008, 0.036 / 1.5, (W + 0.008) / 1.732).translate(x, Y + H + 0.036 / 3, 0);
    parts.push({ geo: tri, color: WHITE });
  }
  // Telhado de tábuas cinzentas com beiral.
  parts.push({ geo: gable(L + 0.03, 0.044, W + 0.03, Y + H), color: det, grad: [0.8, 1.08, Y + H, Y + H + 0.044] });
  return P.kit(parts);
}

// ---------------------------------------------------------------- campo de colheita

/**
 * Meda de milho (corn shock): os pés cortados amarrados em feixe e postos de pé no campo para secar. De perto são os próprios
 * pés: colmos soltos que abrem para o chão em alturas desiguais, apertam no laço e saem por cima em pendões tortos, com
 * folhas secas pendendo em volta (o torno liso de antes lia como uma boneca de vestido). De longe, o cone de seis lados com a mesma
 * silhueta. A cor da instância é a palha. ~290 triângulos.
 */
export function cornShockGeometry(P: Prims): THREE.BufferGeometry {
  const LACE = 0.086;
  const parts: KPart[] = [];
  if (P.far) parts.push({ geo: lathe([[0.034, 0], [0.02, 0.07], [0.011, 0.088], [0.021, 0.112], [0, 0.124]], 6), color: '#fff', tint: 1, grad: [0.56, 1.0, 0, 0.12] });
  else {
    const r = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    const v: number[] = [], put = (...p: V3[]) => p.forEach((q) => v.push(...q));
    // O miolo fecha o feixe por dentro: sem ele se veria o campo entre os colmos.
    parts.push({ geo: lathe([[0.027, 0], [0.018, 0.055], [0.0092, LACE], [0.0125, 0.099], [0, 0.112]], 6), color: '#d8d2c4', tint: 1, grad: [0.5, 1.05, 0, 0.1] });
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * Math.PI * 2 + r(i, 1) * 0.22, c = Math.cos(a), s = Math.sin(a), foot = 0.029 + r(i, 2) * 0.009, w = 0.0062 + r(i, 3) * 0.0022;
      const out = 0.015 + r(i, 4) * 0.014, top = 0.106 + r(i, 5) * 0.018, b = a + (r(i, 6) - 0.5) * 0.9;
      // Colmo em quilha (duas faces, a aresta para fora): largo no pé, apertado no laço.
      const at = (rad: number, y: number, e: number): V3 => [c * rad - s * e, y, s * rad + c * e];
      const f0 = at(foot - 0.004, 0, -w), f1 = at(foot + 0.0025, 0, 0), f2 = at(foot - 0.004, 0, w), y0 = LACE - 0.002;
      const l0 = at(0.0085, y0, -0.0022), l1 = at(0.0112, y0, 0), l2 = at(0.0085, y0, 0.0022);
      put(f0, l0, f1, f1, l0, l1, f1, l1, f2, f2, l1, l2);
      // O pendão que sai por cima, cada um para o seu lado.
      const tip: V3 = [Math.cos(b) * out, top, Math.sin(b) * out];
      put(l0, tip, l1, l1, tip, l2);
      // Folha seca que dobra e pende, uma em cada dois colmos.
      if (i % 2 === 0) {
        const y = 0.034 + r(i, 7) * 0.044, rad = 0.0085 + (1 - y / y0) * (foot - 0.0085), m = at(rad + 0.0085, y + 0.004, 0.002), e = at(rad + 0.0095, y - 0.024 - r(i, 8) * 0.012, 0.004);
        put(at(rad, y, -0.0016), at(rad, y + 0.002, 0.0016), m, at(rad + 0.0062, y + 0.0036, -0.0014), m, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    parts.push({ geo: g, color: '#fff', tint: 1, grad: [0.62, 1.16, 0, 0.12] });
  }
  return P.kit([
    ...parts,
    // O laço de palha torcida e uma abóbora ao pé (a colheita junta).
    { geo: P.cyl(0.0128, 0.0128, 0.005, 8, 0, LACE - 0.002), color: '#8a6a3a' },
    { geo: P.jitter(P.ico(0.013, 1), 0.0012, 4).scale(1.15, 0.75, 1.15).translate(0.044, 0.009, 0.012), color: '#d9721f' },
    { geo: P.cyl(0.0016, 0.0016, 0.006, 4, 0.044, 0.016, 0.012), color: '#4a3a24' },
  ]);
}

/**
 * Abóbora no campo: a rama baixa e secando do fim do outono e a abóbora gomada por cima, com o cabinho. A cor da instância
 * é a da abóbora (laranja); a rama tem cor fixa. ~110 triângulos.
 */
export function pumpkinGeometry(P: Prims): THREE.BufferGeometry {
  // Gomos: um anel de raio que ondula com o ângulo, girado num perfil achatado.
  const g = P.ico(1, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  // De longe a abóbora é um octaedro (`P.far`): sem gomos e um oitavo mais larga, para cobrir o chão da esfera.
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = P.far ? 1.12 : 1 - 0.09 * Math.cos(Math.atan2(z, x) * 8) * Math.sqrt(Math.max(0, 1 - y * y));
    pos.setXYZ(i, x * k, y * (y < 0 ? 0.62 : 0.72), z * k);
  }
  g.computeVertexNormals();
  // De longe (`P.far`) a rama baixa vira octaedros, que de pontas largas taparia a abóbora: encolhe um quinto.
  const f = P.far ? 0.8 : 1;
  return P.kit([
    { geo: P.jitter(P.ico(0.026, 0), 0.006, 21).scale(1.4 * f, 0.3, 1.2 * f).translate(0, 0.004, 0), color: '#6a6a34' },
    { geo: P.jitter(P.ico(0.013, 0), 0.003, 22).scale(1.2 * f, 0.5, 1 * f).translate(-0.02, 0.008, 0.012), color: '#8a8040' },
    { geo: g.scale(0.02, 0.02, 0.02).translate(0.004, 0.015, -0.002), color: '#fff', tint: 1, grad: [0.72, 1.1, 0.002, 0.03] },
    { geo: P.cyl(0.0018, 0.0024, 0.009, 4, 0.004, 0.027, -0.002), color: '#4a3a24' },
  ]);
}

// ---------------------------------------------------------------- celeiro redondo (maravilha)

/**
 * O Celeiro Redondo de Pedra dos Shakers (Hancock, Massachusetts, 1826): o tambor de pedra de campo com as janelas em
 * fileira, o telhado cônico de tábuas, o lanternim de doze lados branco com janelas e a rampa de terra até a porta alta,
 * por onde as carroças de feno entravam no andar de cima. `[pedra, telhado, madeira]`.
 */
export function roundBarnParts(P: Prims, [c0, c1, c2]: [Col, Col, Col], win: Col): KPart[] {
  const parts: KPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<KPart> = {}) => parts.push({ geo, color, ...extra });
  add(P.jitter(P.cyl(0.27, 0.28, 0.24, 20), 0.004, 31), c0, { grad: [0.78, 1.04, 0, 0.24] });
  add(P.cyl(0.285, 0.285, 0.012, 20, 0, 0.24), c2);
  // Duas fileiras de janelas em volta do tambor.
  for (const [y, n] of [[0.06, 12], [0.16, 16]] as const)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (y > 0.1 ? 0.1 : 0);
      add(P.box(0.018, 0.03, 0.006).rotateY(-a).translate(Math.cos(a) * 0.281, y, Math.sin(a) * 0.281), win, { glow: 0.8 });
    }
  // Telhado cônico, lanternim de doze lados e o cone dele.
  add(P.cone(0.31, 0.14, 20, 0, 0.252), c1, { grad: [0.84, 1.06, 0.25, 0.39] });
  add(P.cyl(0.075, 0.075, 0.07, 12, 0, 0.35), c2, { grad: [0.9, 1.04, 0.35, 0.42] });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    add(P.box(0.012, 0.03, 0.004).rotateY(-a).translate(Math.cos(a) * 0.076, 0.37, Math.sin(a) * 0.076), win, { glow: 0.9 });
  }
  add(P.cone(0.09, 0.07, 12, 0, 0.42), c1);
  add(P.cyl(0.006, 0.006, 0.04, 4, 0, 0.49), DARK);
  // Rampa de terra e pedra até a porta do andar de cima (do lado +z, de frente para o pódio), com a porta dupla.
  const ramp = new THREE.BoxGeometry(0.12, 0.012, 0.2).rotateX(-0.5).translate(0, 0.07, 0.34);
  add(ramp, '#7a6a4e');
  for (const x of [-0.065, 0.065]) add(P.box(0.012, 0.13, 0.19, x, 0, 0.34), c0, { grad: [0.8, 1, 0, 0.13] });
  add(P.box(0.09, 0.1, 0.01, 0, 0.12, 0.276), c2);
  add(P.box(0.006, 0.1, 0.012, 0, 0.12, 0.277), DARK);
  return parts;
}

// ---------------------------------------------------------------- cabana de açúcar (segredo)

/**
 * A cabana de açúcar de bordo: a casinha de tábuas sem pintura com o lanternim aberto na cumeeira, por onde sai o
 * vapor da seiva fervendo, a fornalha de pedra com a chaleira de ferro do lado de fora, a pilha de lenha, o trenó com
 * o barril de seiva e os baldes pendurados nos troncos em volta. A técnica de tirar e ferver a seiva é dos Abenaki.
 */
export function sugarShackGeometry(P: Prims): THREE.BufferGeometry {
  const BOARD = '#7a5e44', ROOF = '#5a5048';
  const parts: SPart[] = [
    // Casa de tábuas, telhado e o lanternim com a fresta escura e o seu telhadinho.
    { geo: block(0.07, 0.042, 0.05, 0.0015, 0, 0, 0), color: BOARD, grad: [0.78, 1.04, 0, 0.042] },
    ...Array.from({ length: 9 }, (_, i): SPart => ({ geo: P.box(0.0025, 0.04, 0.0022, -0.032 + i * 0.008, 0.001, 0.0255), color: '#5e4632' })),
    { geo: gable(0.082, 0.03, 0.062, 0.042), color: ROOF, grad: [0.8, 1.06, 0.042, 0.072] },
    { geo: P.box(0.04, 0.012, 0.016, 0, 0.068), color: DARK },
    { geo: gable(0.048, 0.01, 0.026, 0.08), color: ROOF },
    // Porta e o brilho do fogo pela janelinha.
    { geo: P.box(0.004, 0.026, 0.014, 0.0352, 0, -0.008), color: '#3a2c22' },
    { geo: P.box(0.004, 0.009, 0.01, 0.0352, 0.02, 0.012), color: '#ffb060', glow: 1 },
    // Vapor: três rolos claros subindo do lanternim, cada vez mais abertos.
    { geo: P.jitter(P.ico(0.012, 1), 0.002, 41).scale(1.3, 0.9, 1.1).translate(0, 0.096, 0), color: '#f4f2ee', soft: 60 },
    { geo: P.jitter(P.ico(0.016, 1), 0.003, 42).scale(1.3, 0.85, 1.1).translate(-0.008, 0.118, 0.004), color: '#f6f4f0', soft: 60 },
    { geo: P.jitter(P.ico(0.02, 1), 0.004, 43).scale(1.4, 0.8, 1.2).translate(-0.02, 0.142, 0.008), color: '#f8f6f2', soft: 60 },
    // Fornalha de pedra com a chaleira, do lado +z.
    { geo: P.jitter(P.box(0.026, 0.014, 0.02, 0.012, 0, 0.048), 0.0015, 44), color: STONE },
    { geo: lathe([[0.006, 0], [0.011, 0.004], [0.01, 0.011], [0.007, 0.013]], 8, 0.012, 0.048).translate(0, 0.014, 0), color: '#2a2a2a', soft: 40 },
    { geo: P.box(0.004, 0.003, 0.004, 0.012, 0.004, 0.0585), color: '#ff8a3a', glow: 1 },
  ];
  // Pilha de lenha encostada na parede de trás.
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4 - r; i++)
      parts.push({ geo: P.cyl(0.0042, 0.0042, 0.026, 6).rotateX(Math.PI / 2).translate(-0.024 + i * 0.0088 + r * 0.0044, 0.0042 + r * 0.0075, -0.034), color: i % 2 ? '#8a6a48' : '#6e5038' });
  // Trenó com o barril de seiva.
  parts.push({ geo: P.box(0.03, 0.003, 0.016, 0.06, 0.004, -0.012), color: '#6a5038' });
  for (const z of [-0.019, -0.005]) parts.push({ geo: P.box(0.034, 0.002, 0.002, 0.06, 0.001, z), color: '#3a3430' });
  parts.push({ geo: lathe([[0.007, 0], [0.0085, 0.008], [0.007, 0.016]], 10, 0.06, -0.012).translate(0, 0.007, 0), color: '#8a6a48', soft: 40 });
  // Bordos de casca cinza com o balde pendurado na bica.
  for (const [x, z] of [[-0.06, 0.03], [0.045, 0.055], [-0.05, -0.05]] as const) {
    parts.push({ geo: P.cyl(0.0045, 0.006, 0.05, 6, x, 0, z), color: '#6a645c' });
    parts.push({ geo: P.cyl(0.0042, 0.0034, 0.008, 6, x + 0.007, 0.02, z), color: '#a8aaa8' });
    parts.push({ geo: P.jitter(P.ico(0.024, 1), 0.004, Math.round(x * 1000)).scale(1, 0.85, 1).translate(x, 0.066, z), color: x < 0 ? (z > 0 ? '#b3321f' : '#e0b02b') : '#d9741e', soft: 50 });
  }
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- redil das merinos (segredo)

/**
 * O redil das merinos, segredo causado: o curral de muro de pedra seca de cantos redondos, com a cancela de varas aberta na
 * frente (+x), o telheiro de tosquia de tábua vermelha num canto, os fardos de lã à porta e as ovelhas dentro, brancas e
 * felpudas. ~0,16 de comprimento antes da escala do ovo.
 */
export function merinosGeometry(P: Prims): THREE.BufferGeometry {
  const RED = '#8e2f22', ROOF = '#5a5048', WOOL = '#ece6d4', WOOD = '#7a5e44';
  const parts: SPart[] = [{ geo: P.jitter(lathe([[1, -0.004], [0.97, 0.0014], [0, 0.0014]], 14).scale(0.082, 1, 0.062), 0.006, 77).translate(-0.008, 0, 0), color: '#8a7c58', soft: 50 }];
  // O muro: pedras em blocos baixos ao longo de um retângulo de cantos redondos, com o vão da cancela na frente.
  const A = 0.076, B = 0.056, n = 40;
  const ring: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
    // Superelipse: o retângulo de cantos redondos com um parâmetro só.
    ring.push([-0.008 + Math.sign(c) * Math.abs(c) ** (2 / 5) * A, Math.sign(sn) * Math.abs(sn) ** (2 / 5) * B]);
  }
  for (let i = 0; i < n; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % n], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    if (mx > 0.06 && Math.abs(mz) < 0.016) continue; // o vão da cancela
    const len = Math.hypot(x1 - x0, z1 - z0) + 0.003, ang = Math.atan2(z1 - z0, x1 - x0);
    const h = 0.014 + ((i * 7) % 5) * 0.0012;
    parts.push({ geo: P.jitter(new THREE.BoxGeometry(len, h, 0.009).rotateY(-ang).translate(mx, h / 2, mz), 0.0012, 300 + i), color: i % 3 ? '#8c8a82' : '#9a968a', grad: [0.82, 1.06, 0, h] });
  }
  // A cancela de varas aberta, encostada no muro, e os dois mourões do vão.
  for (const z of [0.024, -0.024]) parts.push({ geo: P.box(0.006, 0.022, 0.006, 0.066, 0, z), color: WOOD });
  for (const y of [0.005, 0.011, 0.017]) parts.push({ geo: new THREE.BoxGeometry(0.03, 0.0025, 0.0025).rotateY(-1.25).translate(0.082, y, 0.034), color: '#a08462' });
  // O telheiro de tosquia no canto de trás: tábuas vermelhas, a frente aberta escura e o telhado de duas águas.
  parts.push({ geo: block(0.04, 0.032, 0.036, 0.001, -0.052, 0, -0.025), color: RED, grad: [0.8, 1.04, 0, 0.032] });
  parts.push({ geo: P.box(0.002, 0.024, 0.026, -0.0315, 0, -0.025), color: DARK });
  parts.push({ geo: gable(0.048, 0.02, 0.044, 0.032).translate(-0.052, 0, -0.025), color: ROOF, grad: [0.8, 1.06, 0.032, 0.052] });
  // Os fardos de lã à porta do telheiro, amarrados.
  for (const [x, z, s] of [[-0.022, -0.04, 1], [-0.022, -0.024, 0.9], [-0.012, -0.034, 0.85]] as const)
    parts.push({ geo: lathe([[0.007 * s, 0], [0.009 * s, 0.006 * s], [0.0085 * s, 0.014 * s], [0, 0.016 * s]], 9, x, z), color: '#e4dcc4', soft: 50 });
  // As ovelhas: corpo felpudo, cabeça clara de merino e as pernas escuras, viradas para lados diferentes.
  // Um pouco maiores que as que andam em volta (o lote `fauna:sheep`): menores, de longe, pareciam cordeiros.
  for (const [x, z, a] of [[0.016, 0.026, 0.4], [0.036, -0.014, 2.6], [-0.01, 0.002, -0.9], [-0.03, 0.034, 0.1]] as const) {
    const sheep: SPart[] = [
      { geo: P.jitter(P.ico(0.015, 1), 0.002, Math.round(x * 1e4) + 9).scale(1.35, 0.9, 1).translate(0, 0.019, 0), color: WOOL, soft: 70 },
      { geo: P.jitter(P.ico(0.0075, 1), 0.001, 5).scale(1.3, 1, 0.9).translate(0.023, 0.024, 0), color: '#d8ccb4', soft: 70 },
      ...[[0.011, 0.007], [0.011, -0.007], [-0.011, 0.007], [-0.011, -0.007]].map(([lx, lz]): SPart => ({ geo: P.box(0.0032, 0.009, 0.0032, lx, 0, lz), color: '#3a302a' })),
    ];
    for (const p of sheep) parts.push({ ...p, geo: p.geo.rotateY(a).translate(x, 0, z) });
  }
  return sculpt(P, parts);
}

// ---------------------------------------------------------------- Centro da vila (o "green")

export interface GreenColors {
  /** Tábua branca, tábua vermelha, telhado de ardósia, persiana, tijolo, tronco, janela e porta. */
  white: Col; red: Col; roof: Col; shutter: Col; brick: Col; log: Col; win: Col; door: Col;
}

/**
 * As quatro eras do Centro da vila da Nova Inglaterra (`center: 'green'`): a clareira com a cabana de troncos e o poço de
 * balde e vara; o povoado com o armazém de tábua vermelha e o alpendre; a praça (o "green", o pasto comum que virou praça),
 * com a casa da câmara em estilo Greek Revival, de colunas e frontão, a cerca de estacas e os olmos; e a cidade do moinho, com
 * o coreto oitavado no meio do gramado e a fiação de tijolo com a torre do sino ao fundo. Folhas no outono, como o tema. Medidas
 * na escala das casas, antes do `centerScale`. `flags` = [x, y, z, altura] dos mastros, que levam a cor da casa.
 */
export function greenCenterParts(P: Prims, era: number, c: GreenColors): { parts: SPart[]; flags: [number, number, number, number][] } {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => parts.push({ geo, color, ...extra });
  const lit = { glow: 1 };
  const grass = '#8a9a4a', bark = '#5a4a3c';
  // O Centro é desenhado ao dobro: folha miúda e rente, senão cada uma lê como uma faceta da copa.
  const FINE = { blunt: true, leaf: 0.9, leaves: 1.8 };
  /** Olmo em vaso: o tronco que se abre em galhos e a copa larga em guarda-chuva, que fazia a sombra das ruas da região. */
  const elm = (x: number, z: number, h = 0.17, r = 0.055, leaf: Col = '#d99a2e') => {
    add(P.cyl(0.005, 0.008, h * 0.5, 6, x, 0, z), bark);
    [0.4, 2.5, 4.6].forEach((a, i) => {
      const c = Math.cos(a), s = Math.sin(a);
      add(P.strut([x, h * 0.42, z], [x + c * r * 0.45, h * 0.7, z + s * r * 0.45], 0.0032), bark);
      parts.push(tuft(r * 0.68, [x + c * r * 0.42, h * (0.77 + 0.025 * i), z + s * r * 0.42], 60 + i, 0, { ...FINE, color: leaf, s: [1, 0.72, 1], light: [0.62, 1.16] }));
    });
  };
  /** Bordo jovem: copa redonda vermelha, mais baixa que o olmo. */
  const maple = (x: number, z: number, h = 0.11) => {
    add(P.cyl(0.004, 0.006, h * 0.5, 6, x, 0, z), bark);
    parts.push(tuft(0.036, [x, h * 0.68, z], 70, 0, { ...FINE, color: '#c8452a', s: [1, 0.92, 1], light: [0.64, 1.16] }));
  };
  /** Janela de guilhotina com as duas persianas, na face +z de um prédio cuja fachada está em `fz`. */
  const sash = (x: number, y: number, fz: number, w = 0.012, h = 0.022) => {
    add(P.box(w, h, 0.002, x, y, fz + 0.0006), c.win, lit);
    for (const s of [-1, 1]) add(P.box(w * 0.48, h, 0.002, x + s * (w * 0.74 + 0.001), y, fz + 0.0012), c.shutter);
  };
  /** Cerca branca de estacas entre dois pontos do chão (o "green" cercado para o gado não entrar). */
  const pickets = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / 0.012));
    add(P.strut([x0, 0.012, z0], [x1, 0.012, z1], 0.0022), c.white);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      add(P.box(0.0024, 0.017, 0.0024, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t), c.white);
    }
  };
  if (era <= 0) {
    // Clareira: cabana de troncos de telhado de tábua, o poço de vara (a vara pivota num forcado, com o balde na ponta),
    // a lenha e os tocos do mato derrubado.
    const W = 0.1, D = 0.07, H = 0.05, X = -0.03, Z = -0.05;
    add(P.box(W + 0.006, 0.006, D + 0.006, X, 0, Z), '#8c8a82');
    for (let i = 0; i < 6; i++) {
      const y = 0.006 + i * 0.0074;
      for (const s of [-1, 1]) add(P.cyl(0.0042, 0.0042, W + 0.01, 5).rotateZ(Math.PI / 2).translate(X + (W + 0.01) / 2, y + 0.004, Z + s * (D / 2 - 0.002)), c.log);
      for (const s of [-1, 1]) add(P.cyl(0.0042, 0.0042, D + 0.01, 5).rotateX(Math.PI / 2).translate(X + s * (W / 2 - 0.002), y + 0.0077, Z - (D + 0.01) / 2), c.log);
    }
    add(P.box(W - 0.008, H - 0.006, D - 0.008, X, 0.006, Z), new THREE.Color(c.log as THREE.ColorRepresentation).multiplyScalar(0.8));
    add(prism(D + 0.024, 0.034, W + 0.02, H + 0.004, X, Z, true), c.roof, { grad: [0.86, 1.08, H, H + 0.034] });
    add(P.box(0.012, 0.045, 0.012, X + 0.03, H + 0.02, Z - 0.012), '#8c8a82');
    add(P.box(0.02, 0.032, 0.003, X, 0.006, Z + D / 2 + 0.004), c.door);
    add(P.box(0.012, 0.012, 0.003, X + 0.028, 0.024, Z + D / 2 + 0.004), c.win, lit);
    // Poço de vara.
    const WX = 0.1, WZ = 0.05;
    add(P.cyl(0.016, 0.017, 0.02, 10, WX, 0, WZ), '#8c8a82');
    add(P.cyl(0.012, 0.012, 0.002, 10, WX, 0.0195, WZ), '#3a4a52');
    add(P.box(0.004, 0.06, 0.004, WX + 0.034, 0, WZ), c.log);
    add(P.strut([WX + 0.06, 0.03, WZ], [WX - 0.004, 0.085, WZ], 0.0026), c.log);
    add(P.box(0.001, 0.05, 0.001, WX - 0.004, 0.035, WZ), DARK);
    add(P.cyl(0.005, 0.004, 0.008, 6, WX - 0.004, 0.028, WZ), '#7a5a3a');
    // Lenha empilhada e os tocos.
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) add(P.cyl(0.004, 0.004, 0.04, 6).rotateX(Math.PI / 2).translate(0.06 + j * 0.0082 + i * 0.004, 0.004 + i * 0.0072, -0.1 + 0.02), c.log);
    for (const [x, z] of [[-0.14, 0.08], [0.0, 0.12], [-0.06, 0.15]] as const) add(P.cyl(0.008, 0.01, 0.01, 7, x, 0, z), '#9a7a58');
    maple(-0.15, -0.1);
    elm(0.16, -0.08, 0.15, 0.05);
    return { parts, flags: [] };
  }
  /** Armazém de tábua vermelha com o frontão falso, o alpendre de colunas e os barris; a fachada olha para +z. */
  const store = (x: number, z: number) => {
    const W = 0.11, D = 0.09, H = 0.072;
    add(P.box(W + 0.006, 0.008, D + 0.006, x, 0, z), '#8c8a82');
    add(P.box(W, H - 0.008, D, x, 0.008, z), c.red, { grad: [0.84, 1.05, 0, H] });
    add(prism(W + 0.012, 0.03, D + 0.004, H, x, z - 0.004), c.roof);
    // Frontão falso de tábua branca, com a tabuleta escura do nome.
    add(P.box(W, 0.034, 0.004, x, H, z + D / 2 - 0.002), c.white);
    add(P.box(W * 0.7, 0.01, 0.002, x, H + 0.008, z + D / 2 + 0.0008), DARK);
    const fz = z + D / 2;
    add(P.box(W + 0.01, 0.004, 0.03, x, 0.012, fz + 0.015), '#9a8a70');
    add(P.box(W + 0.006, 0.012, 0.028, x, 0, fz + 0.015), '#8c8a82');
    add(P.box(W + 0.014, 0.004, 0.034, x, 0.05, fz + 0.016), c.roof);
    for (const s of [-1, -0.33, 0.33, 1]) add(P.box(0.004, 0.038, 0.004, x + s * (W / 2 + 0.002), 0.012, fz + 0.03), c.white);
    add(P.box(0.022, 0.036, 0.002, x, 0.012, fz + 0.0006), c.door);
    for (const s of [-1, 1]) sash(x + s * 0.034, 0.02, fz, 0.016, 0.024);
    for (const [bx, bz] of [[x + 0.07, fz + 0.012], [x + 0.072, fz - 0.008]] as const) add(lathe([[0.0075, 0], [0.0085, 0.01], [0.0075, 0.02], [0, 0.02]], 8, bx, bz), '#8a5a34');
  };
  if (era === 1) {
    store(-0.02, -0.07);
    // Poço de roldana com telhadinho, a barra de amarrar os cavalos e os bordos.
    add(P.cyl(0.016, 0.017, 0.02, 10, 0.12, 0, 0.06), '#8c8a82');
    for (const s of [-1, 1]) add(P.box(0.004, 0.05, 0.004, 0.12 + s * 0.016, 0.02, 0.06), c.log);
    add(prism(0.044, 0.016, 0.03, 0.068, 0.12, 0.06, true), c.roof);
    add(P.box(0.032, 0.0024, 0.0024, 0.12, 0.062, 0.06), c.log);
    add(P.cyl(0.006, 0.006, 0.004, 8).rotateZ(Math.PI / 2).translate(0.122, 0.062, 0.06), '#7a5a3a');
    add(P.box(0.001, 0.034, 0.001, 0.12, 0.028, 0.0655), DARK);
    add(P.cyl(0.005, 0.004, 0.008, 6, 0.12, 0.02, 0.0655), '#7a5a3a');
    for (const s of [-1, 1]) add(P.box(0.004, 0.02, 0.004, -0.02 + s * 0.04, 0, 0.07), c.log);
    add(P.box(0.084, 0.004, 0.004, -0.02, 0.018, 0.07), c.log);
    maple(-0.15, 0.06);
    maple(0.15, -0.08);
    elm(-0.1, 0.15, 0.15, 0.05);
    return { parts, flags: [[0.1, 0, -0.04, 0.2]] };
  }
  /** O gramado da praça, com a cerca de estacas nos quatro lados (aberta no meio de cada lado). */
  const green = (x: number, z: number, w: number, d: number) => {
    add(P.box(w, 0.003, d, x, 0, z), grass);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      pickets(x + sx * w / 2, z + sz * d / 2, x + sx * 0.012, z + sz * d / 2);
      pickets(x + sx * w / 2, z + sz * d / 2, x + sx * w / 2, z + sz * 0.012);
    }
  };
  /** Casa da câmara: Greek Revival de tábua branca, com o pórtico de quatro colunas, o frontão triangular e o lanternim. */
  const townHall = (x: number, z: number) => {
    const W = 0.1, D = 0.12, H = 0.09;
    add(P.box(W + 0.01, 0.01, D + 0.04, x, 0, z + 0.015), '#a9a59a');
    add(P.box(W, H - 0.01, D, x, 0.01, z), c.white, { grad: [0.88, 1.04, 0, H] });
    add(prism(W + 0.012, 0.04, D + 0.024, H, x, z + 0.009), c.roof, { grad: [0.88, 1.06, H, H + 0.04] });
    const fz = z + D / 2;
    // Frontão: o triângulo de tábua sobre as colunas, com a janela em leque.
    add(prism(W + 0.004, 0.038, 0.006, H, x, fz + 0.024), c.white);
    add(new THREE.CircleGeometry(0.008, 8, 0, Math.PI).translate(x, H + 0.008, fz + 0.0285), c.win, lit);
    add(P.box(W + 0.008, 0.008, 0.032, x, H - 0.008, fz + 0.012), c.white);
    for (let i = 0; i < 4; i++) add(P.cyl(0.0045, 0.0052, H - 0.018, 8, x - 0.036 + i * 0.024, 0.01, fz + 0.022), c.white);
    add(P.box(0.014, 0.044, 0.002, x, 0.01, fz + 0.0006), c.door);
    add(new THREE.CircleGeometry(0.007, 8, 0, Math.PI).translate(x, 0.054, fz + 0.0016), c.win, lit);
    for (const s of [-1, 1]) {
      for (const y of [0.02, 0.058]) for (const zz of [-0.03, 0.015]) {
        add(P.box(0.002, 0.022, 0.012, x + s * (W / 2 + 0.0006), y, z + zz), c.win, lit);
        for (const t of [-1, 1]) add(P.box(0.002, 0.022, 0.0058, x + s * (W / 2 + 0.0012), y, z + zz + t * 0.0099), c.shutter);
      }
    }
    // Lanternim branco com a cúpula e o cata-vento.
    const ly = H + 0.026;
    add(P.box(0.03, 0.03, 0.03, x, ly, z - 0.02), c.white);
    for (let k = 0; k < 4; k++) add(onFace(P.box(0.012, 0.018, 0.002), (k * Math.PI) / 2, 0.0156, ly + 0.006, x, z - 0.02), DARK);
    add(lathe([[0.019, ly + 0.03], [0.016, ly + 0.04], [0.008, ly + 0.05], [0, ly + 0.054]], 8, x, z - 0.02), c.roof, { soft: 60 });
    add(P.box(0.0016, 0.02, 0.0016, x, ly + 0.054, z - 0.02), DARK);
    add(P.box(0.014, 0.003, 0.0012, x + 0.002, ly + 0.068, z - 0.02), '#c9a24a');
  };
  if (era === 2) {
    townHall(0, -0.09);
    green(0, 0.09, 0.2, 0.12);
    elm(-0.16, -0.02);
    elm(0.16, -0.06, 0.16, 0.05);
    elm(-0.06, 0.09, 0.14, 0.045);
    return { parts, flags: [[0.09, 0, -0.01, 0.2]] };
  }
  // Cidade do moinho: a casa da câmara, o coreto no gramado e a fiação de tijolo ao fundo, com a torre do sino.
  townHall(-0.07, -0.07);
  green(0.0, 0.1, 0.26, 0.12);
  // Coreto oitavado: o soco de pedra, oito colunas brancas, o guarda-corpo e o telhado em pirâmide com o pináculo.
  const BX = 0.03, BZ = 0.1, BR = 0.03;
  add(P.cyl(BR + 0.004, BR + 0.004, 0.012, 8, BX, 0, BZ), '#a9a59a');
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    add(P.box(0.003, 0.04, 0.003, BX + Math.cos(a) * BR, 0.012, BZ + Math.sin(a) * BR), c.white);
  }
  add(P.cyl(BR + 0.0016, BR + 0.0016, 0.008, 8, BX, 0.014, BZ), c.white);
  add(P.cyl(BR - 0.002, BR - 0.002, 0.009, 8, BX, 0.0135, BZ), DARK);
  add(P.cone(BR + 0.012, 0.03, 8, BX, 0.052, BZ), c.roof, { grad: [0.86, 1.08, 0.052, 0.082] });
  add(P.box(0.0016, 0.016, 0.0016, BX, 0.08, BZ), DARK);
  // Fiação de tijolo: três andares de janelas em fileira e a torre do sino com a cúpula branca.
  const MX = 0.1, MZ = -0.11, MW = 0.12, MD = 0.06, MH = 0.11;
  add(P.box(MW, MH, MD, MX, 0, MZ), c.brick, { grad: [0.84, 1.04, 0, MH] });
  add(prism(MD + 0.01, 0.02, MW + 0.01, MH, MX, MZ, true), c.roof);
  for (let f = 0; f < 3; f++) for (let i = 1; i < 5; i++) add(P.box(0.012, 0.018, 0.002, MX - MW / 2 + 0.014 + i * 0.023, 0.014 + f * 0.032, MZ + MD / 2 + 0.0006), c.win, lit);
  const TX = MX - MW / 2 + 0.012;
  add(P.box(0.026, MH + 0.04, 0.026, TX, 0, MZ + MD / 2 + 0.006), c.brick);
  add(P.box(0.02, 0.024, 0.02, TX, MH + 0.04, MZ + MD / 2 + 0.006), c.white);
  for (let k = 0; k < 4; k++) add(onFace(P.box(0.01, 0.016, 0.002), (k * Math.PI) / 2, 0.0106, MH + 0.044, TX, MZ + MD / 2 + 0.006), DARK);
  add(lathe([[0.013, MH + 0.064], [0.011, MH + 0.072], [0.005, MH + 0.08], [0, MH + 0.084]], 8, TX, MZ + MD / 2 + 0.006), c.roof, { soft: 60 });
  elm(-0.18, 0.06);
  elm(0.17, 0.05, 0.16, 0.05);
  return { parts, flags: [[0.0, 0, 0.0, 0.2], [-0.15, 0, -0.1, 0.2]] };
}

// ---------------------------------------------------------------- celeiro do cultivo

/** Placa de telhado sobre o trecho (ax, ay)–(bx, by) do perfil no plano xy, com `len` ao longo de z, passando `e0` e `e1` das pontas. */
const profileSlab = (ax: number, ay: number, bx: number, by: number, len: number, e0: number, e1: number, t = 0.004) => {
  const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
  const s = d + e0 + e1, c = (e1 - e0) / 2;
  // A normal para fora do perfil (à esquerda do sentido a→b, que corre de baixo para cima nos dois lados por construção).
  const nx = ax > 0 ? uy : -uy, ny = ax > 0 ? -ux : ux;
  const mx = (ax + bx) / 2 + ux * c + (nx * t) / 2, my = (ay + by) / 2 + uy * c + (ny * t) / 2;
  return new THREE.BoxGeometry(s, t, len).rotateZ(Math.atan2(dy, dx)).translate(mx, my, 0);
};

/**
 * Celeiro do cultivo da Nova Inglaterra (`barn.style: 'gambrel'`): o celeiro de tábua vermelha de telhado de duas
 * inclinações (gambrel), de empena para a frente, sobre o embasamento de pedra; o portão grande de correr com as travessas em
 * X brancas, a porta do palheiro com a viga do guincho, as tábuas de canto brancas e a cúpula de ventilação na cumeeira com o
 * cata-vento. Kit comum (uma instância por lavoura que cresce): faces planas e poucas partes. Frente em +z.
 */
export function gambrelGeometry(P: Prims, [wall, roof, trim]: [Col, Col, Col]): THREE.BufferGeometry {
  const W = 0.074, L = 0.09, S = 0.008, HW = 0.042, K = 0.026, HK = HW + 0.024, HR = HW + 0.036, E = 0.007;
  const fz = L / 2, stone = '#8d877c', dark = new THREE.Color(wall).multiplyScalar(0.7);
  const ring = (z: number): V3[] => [[-W / 2, S, z], [W / 2, S, z], [W / 2, HW, z], [K, HK, z], [0, HR, z], [-K, HK, z], [-W / 2, HW, z]];
  const parts: KPart[] = [
    { geo: P.box(W + 0.006, S, L + 0.006), color: stone },
    { geo: loft([ring(-fz), ring(fz)]), color: wall, grad: [0.84, 1.05, S, HR] },
  ];
  // As quatro placas do gambrel: a de baixo, íngreme, e a de cima, deitada, dos dois lados.
  for (const s of [-1, 1]) {
    parts.push({ geo: profileSlab(s * W / 2, HW, s * K, HK, L + 2 * E, 0.007, 0.001), color: roof, grad: [0.86, 1.06, HW, HR] });
    parts.push({ geo: profileSlab(s * K, HK, 0, HR, L + 2 * E, 0.001, 0.002), color: roof, grad: [0.86, 1.06, HW, HR] });
  }
  parts.push({ geo: P.box(0.006, 0.004, L + 2 * E, 0, HR + 0.001), color: roof });
  // Portão de correr com o quadro e as travessas em X; a porta do palheiro e a viga do guincho em cima.
  const dz = fz + 0.0006, DW = 0.034, DH = 0.036;
  parts.push({ geo: P.box(DW, DH, 0.003, 0, S, dz), color: dark });
  for (const x of [-DW / 2, 0, DW / 2]) parts.push({ geo: P.box(0.003, DH, 0.004, x, S, dz + 0.0004), color: trim });
  parts.push({ geo: P.box(DW + 0.003, 0.003, 0.004, 0, S + DH - 0.001, dz + 0.0004), color: trim });
  for (const s of [-1, 1]) {
    const x0 = (s * DW) / 4;
    parts.push({ geo: P.strut([x0 - DW / 4 + 0.002, S + 0.002, dz + 0.002], [x0 + DW / 4 - 0.002, S + DH - 0.003, dz + 0.002], 0.0024), color: trim });
    parts.push({ geo: P.strut([x0 + DW / 4 - 0.002, S + 0.002, dz + 0.002], [x0 - DW / 4 + 0.002, S + DH - 0.003, dz + 0.002], 0.0024), color: trim });
  }
  parts.push({ geo: P.box(0.016, 0.014, 0.003, 0, HW + 0.002, dz), color: dark });
  parts.push({ geo: P.box(0.02, 0.003, 0.004, 0, HW + 0.016, dz + 0.0004), color: trim });
  parts.push({ geo: P.box(0.004, 0.004, 0.016, 0, HK + 0.002, fz + 0.006), color: trim });
  // Tábuas de canto brancas e as janelinhas do estábulo dos lados.
  for (const x of [-W / 2, W / 2]) for (const z of [-fz, fz]) parts.push({ geo: P.box(0.004, HW - S, 0.004, x - Math.sign(x) * 0.0008, S, z - Math.sign(z) * 0.0008), color: trim });
  for (const s of [-1, 1]) for (const z of [-0.022, 0.018]) {
    parts.push({ geo: P.box(0.003, 0.01, 0.012, s * (W / 2 + 0.0006), S + 0.014, z), color: trim });
    parts.push({ geo: P.box(0.003, 0.007, 0.009, s * (W / 2 + 0.0012), S + 0.0155, z), color: dark });
  }
  // Cúpula de ventilação com as venezianas, o telhadinho em pirâmide e o cata-vento.
  const cy = HR - 0.004;
  parts.push({ geo: P.box(0.013, 0.016, 0.013, 0, cy, 0), color: trim });
  parts.push({ geo: P.box(0.009, 0.008, 0.014, 0, cy + 0.005, 0), color: dark });
  parts.push({ geo: P.cone(0.012, 0.012, 4).rotateY(Math.PI / 4).translate(0, cy + 0.016, 0), color: roof });
  parts.push({ geo: P.box(0.0014, 0.012, 0.0014, 0, cy + 0.026, 0), color: '#3a3430' });
  parts.push({ geo: P.box(0.011, 0.003, 0.001, 0.002, cy + 0.034, 0), color: '#c9a24a' });
  return P.kit(parts);
}
