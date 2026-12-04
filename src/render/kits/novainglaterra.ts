import * as THREE from 'three/webgpu';
import type { KPart, Prims } from './inverno';
import { block, lathe, sculpt, type SPart } from './escultura';
import { onFace, prism } from './cidade';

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
 * Meda de milho (corn shock): os pés cortados amarrados em feixe e postos de pé no campo para secar, um cone largo na
 * base, estreito no laço e aberto no topo. A cor da instância é a palha. ~120 triângulos.
 */
export function cornShockGeometry(P: Prims): THREE.BufferGeometry {
  const prof: [number, number][] = [[0.034, 0], [0.03, 0.03], [0.02, 0.07], [0.011, 0.088], [0.016, 0.1], [0.021, 0.112], [0.008, 0.122], [0, 0.124]];
  // Os pés de milho em relevo: o raio ondula com o ângulo (sulcos verticais), mais forte na saia aberta de baixo e no topo.
  const body = lathe(prof, 16);
  const pos = body.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    const k = 1 + (y > 0.09 ? 0.32 : 0.14) * Math.cos(Math.atan2(z, x) * 8);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  return P.kit([
    { geo: P.jitter(body, 0.0024, 11), color: '#fff', tint: 1, grad: [0.62, 1.12, 0, 0.12] },
    // O laço de palha torcida e duas abóboras ao pé (a colheita junta).
    { geo: P.cyl(0.0125, 0.0125, 0.006, 8, 0, 0.085), color: '#8a6a3a' },
    { geo: P.jitter(P.ico(0.013, 1), 0.0012, 4).scale(1.15, 0.75, 1.15).translate(0.036, 0.009, 0.012), color: '#d9721f' },
    { geo: P.cyl(0.0016, 0.0016, 0.006, 4, 0.036, 0.016, 0.012), color: '#4a3a24' },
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
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 1 - 0.09 * Math.cos(Math.atan2(z, x) * 8) * Math.sqrt(Math.max(0, 1 - y * y));
    pos.setXYZ(i, x * k, y * (y < 0 ? 0.62 : 0.72), z * k);
  }
  g.computeVertexNormals();
  return P.kit([
    { geo: P.jitter(P.ico(0.026, 0), 0.006, 21).scale(1.4, 0.3, 1.2).translate(0, 0.004, 0), color: '#6a6a34' },
    { geo: P.jitter(P.ico(0.013, 0), 0.003, 22).scale(1.2, 0.5, 1).translate(-0.02, 0.008, 0.012), color: '#8a8040' },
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

// ---------------------------------------------------------------- casa de reunião (marco)

/**
 * Casa de reunião da vila (`meetinghouse`, marco em escala, `Theme.landmarkScale`): a igreja congregacional de tábuas brancas
 * da praça (o "green") da Nova Inglaterra, como as de Peacham, Newfane e Strafford: a nave de empena para a frente, com
 * pilastras nos cantos e janelas altas de persianas verdes, e a torre na fachada, em andares que afinam: o quadrado da base
 * com a porta e a bandeira em leque, o campanário de venezianas, a lanterna oitavada de colunas e a agulha fina com o
 * cata-vento. Cores: tábua, telhado de ardósia, persiana. A frente fica em +z. `far` = versão leve do zoom aberto.
 */
export function meetinghouseGeometry(P: Prims, [wall, roof, det]: [string, string, string], win: Col, door: Col, far = false): THREE.BufferGeometry {
  const NW = 0.13, NL = 0.19, NH = 0.12, RH = 0.062; // nave
  const T = 0.062, TZ = NL / 2 + T / 2 - 0.01, TH = NH + 0.02; // torre: lado, centro, topo do quadrado
  const BH = 0.044, BT = T - 0.012; // campanário
  const LY = TH + BH + 0.012, LH = 0.036; // lanterna oitavada
  const SY = LY + LH + 0.004, SH = 0.13; // agulha
  const seg = far ? 6 : 8;
  const gold = '#c9a24a';
  const parts: SPart[] = [
    { geo: P.box(NW + 0.008, 0.008, NL + 0.008, 0, 0, 0), color: STONE },
    { geo: P.box(NW, NH - 0.008, NL, 0, 0.008, 0), color: wall, grad: [0.86, 1.04, 0, NH] },
    { geo: prism(NW + 0.014, RH, NL + 0.012, NH), color: roof, grad: [0.88, 1.08, NH, NH + RH] },
    // A empena das pontas é de tábua, não de ardósia: um prisma da parede, mais baixo, que sai um fio além do telhado.
    { geo: prism(NW, (RH * NW) / (NW + 0.014), NL + 0.014, NH), color: wall },
    // Torre: o quadrado, a cornija, o campanário de venezianas e a cornija de cima.
    { geo: P.box(T + 0.008, 0.008, T + 0.008, 0, 0, TZ), color: STONE },
    { geo: P.box(T, TH - 0.008, T, 0, 0.008, TZ), color: wall, grad: [0.86, 1.04, 0, TH] },
    { geo: P.box(T + 0.008, 0.006, T + 0.008, 0, TH, TZ), color: wall },
    { geo: P.box(BT, BH, BT, 0, TH + 0.006, TZ), color: wall, grad: [0.9, 1.04, TH, TH + BH] },
    { geo: P.box(BT + 0.008, 0.006, BT + 0.008, 0, TH + BH + 0.006, TZ), color: wall },
    // Lanterna: o anel da cornija; o miolo é escuro (entre as colunetas, mais abaixo) e, de longe, um tambor da parede.
    { geo: P.cyl(0.02, 0.022, LH, seg, 0, LY, TZ), color: far ? wall : DARK, grad: [0.9, 1.05, LY, LY + LH] },
    { geo: P.cyl(0.025, 0.025, 0.005, seg, 0, LY + LH - 0.001, TZ), color: wall },
    // Agulha fina, com o pé que abraça a cornija.
    { geo: lathe([[0.021, SY], [0.018, SY + 0.01], [0.0035, SY + SH], [0, SY + SH + 0.004]], seg, 0, TZ), color: wall, soft: 40, grad: [0.86, 1.06, SY, SY + SH] },
    { geo: P.oct(0.004).translate(0, SY + SH + 0.006, TZ), color: gold, glow: 0.3 },
  ];
  if (far) return sculpt(P, parts);
  // Cata-vento: a haste e o galo (uma seta) no alto da agulha.
  parts.push({ geo: P.box(0.0016, 0.022, 0.0016, 0, SY + SH + 0.004, TZ), color: DARK });
  parts.push({ geo: P.box(0.016, 0.004, 0.0012, 0.002, SY + SH + 0.02, TZ), color: gold });
  // Venezianas do campanário (quatro faces), colunetas da lanterna e o relógio no quadrado da torre.
  for (let k = 0; k < 4; k++) {
    if (k === 2) continue; // atrás, a veneziana e o relógio ficariam dentro do telhado da nave
    const a = (k * Math.PI) / 2;
    parts.push({ geo: onFace(P.box(0.026, 0.03, 0.002), a, BT / 2 + 0.0006, TH + 0.012, 0, TZ), color: '#4a4440' });
    for (let j = 0; j < 4; j++) parts.push({ geo: onFace(P.box(0.026, 0.0016, 0.003), a, BT / 2 + 0.0012, TH + 0.016 + j * 0.007, 0, TZ), color: wall });
    parts.push({ geo: onFace(new THREE.CircleGeometry(0.0115, 12), a, T / 2 + 0.0012, TH - 0.022, 0, TZ), color: '#f4ecd8', glow: 0.3 });
    parts.push({ geo: onFace(new THREE.RingGeometry(0.0115, 0.0145, 12), a, T / 2 + 0.0014, TH - 0.022, 0, TZ), color: DARK });
  }
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    parts.push({ geo: P.box(0.0034, LH - 0.004, 0.0034, Math.cos(a) * 0.022, LY, TZ + Math.sin(a) * 0.022), color: wall });
  }
  // Porta da torre com a bandeira em leque e o frontão; pilastras nos cantos da torre e da nave.
  const fz = TZ + T / 2;
  parts.push({ geo: P.box(0.022, 0.044, 0.003, 0, 0.008, fz + 0.0006), color: door });
  parts.push({ geo: new THREE.CircleGeometry(0.011, 10, 0, Math.PI).translate(0, 0.052, fz + 0.0016), color: win, glow: 0.8 });
  parts.push({ geo: prism(0.036, 0.012, 0.004, 0.066, 0, fz + 0.002), color: wall });
  for (const [x, z, h] of [[T / 2, fz, TH], [-T / 2, fz, TH], [NW / 2, NL / 2, NH], [-NW / 2, NL / 2, NH], [NW / 2, -NL / 2, NH], [-NW / 2, -NL / 2, NH]] as const) {
    parts.push({ geo: P.box(0.006, h - 0.008, 0.006, x - Math.sign(x) * 0.002, 0.008, z - Math.sign(z) * 0.002), color: '#fbf8f0' });
  }
  // Janelas altas de guilhotina com as persianas verdes, dois andares dos lados; uma na frente, de cada lado da torre.
  const sash = (x: number, y: number, z: number, side: 'x' | 'z') => {
    const w = 0.014, h = 0.03;
    const ax = side === 'x' ? Math.sign(x) : 0, az = side === 'z' ? Math.sign(z) : 0;
    const pane = side === 'x' ? P.box(0.003, h, w, x, y, z) : P.box(w, h, 0.003, x, y, z);
    parts.push({ geo: pane, color: win, glow: 1 });
    for (const s of [-1, 1]) {
      const off = (w / 2 + 0.0045) * s;
      parts.push({ geo: side === 'x' ? P.box(0.003, h, 0.008, x + ax * 0.0008, y, z + off) : P.box(0.008, h, 0.003, x + off, y, z + az * 0.0008), color: det });
    }
  };
  for (const s of [-1, 1]) {
    for (const z of [-0.06, 0, 0.06]) for (const y of [0.022, 0.068]) sash(s * (NW / 2 + 0.0004), y, z, 'x');
    sash(s * 0.048, 0.068, NL / 2 + 0.0004, 'z');
  }
  // A cerca branca de estacas do adro, dos dois lados da frente.
  for (const s of [-1, 1]) {
    parts.push({ geo: P.box(0.038, 0.0024, 0.0024, s * 0.066, 0.012, fz + 0.014), color: '#fbf8f0' });
    for (let i = 0; i < 6; i++) parts.push({ geo: P.box(0.0026, 0.018, 0.0018, s * (0.05 + i * 0.0066), 0, fz + 0.014), color: '#fbf8f0' });
  }
  return sculpt(P, parts);
}
