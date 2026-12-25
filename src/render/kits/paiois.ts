import * as THREE from 'three/webgpu';
import type { HiveStyle, StoreStyle } from '../../themes/types';
import { block, lathe, tube, type V3 } from './escultura';
import type { Prims } from './inverno';
import { IRON, PALE, bench, gabled, tone, type OficioColors } from './oficios';

// O paiol da beira da estrada (`Theme.store`) e as colmeias (`Theme.hives`) de antes do silo de aduelas e da caixa de quadros, que são
// do fim do século XIX. A frente é +z, como nos kits de sempre. O paiol é mais fundo que o silo: o `tileBuilder` o recua da via (`STORE_BACK`),
// e nenhum passa de 0,062 na frente (`tests/paiois.ts` mede a distância à via).

/** O quanto o pé do paiol afunda: a beira da via é talude, e o lado da frente fica uns 0,03 abaixo do centro, que dá a cota da instância. */
const SINK = 0.036;
const HAY = '#c9a552', THATCH = '#9c8558', STRAW = '#d9b45c', CORN = '#e2b13c';

/** Medas de feno sob o teto que sobe e desce nos cinco mastros (o hooiberg holandês), com a escada e o feno solto. */
function hooiberg(P: Prims) {
  const { add, done } = bench(P), N = 5, R = 0.043, X = 0.012;
  add(lathe([[0.036, -SINK], [0.037, 0], [0.04, 0.012], [0.0405, 0.05], [0.036, 0.078], [0.022, 0.097], [0, 0.104]], 11, X, 0), HAY, { soft: 50, grad: [0.72, 1.08, 0, 0.12] });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.3, x = X + Math.cos(a) * R, z = Math.sin(a) * R;
    add(P.cyl(0.0024, 0.0034, 0.196 + SINK, 5, x, -SINK, z), '#7a5c40', { grad: [0.74, 1.12, 0, 0.196] });
    // O pino em que o teto descansa.
    add(P.box(0.009, 0.0022, 0.0022, x, 0.122, z), IRON);
  }
  // Chapéu de palha: beiral grosso com a barriga da água e o amarrilho no alto.
  add(lathe([[0.034, 0.13], [0.054, 0.122], [0.0555, 0.128], [0.041, 0.149], [0.02, 0.168], [0.006, 0.178], [0.0075, 0.183], [0, 0.19]], 11, X, 0), THATCH, { soft: 44, grad: [0.72, 1.14, 0.12, 0.185] });
  for (const s of [-1, 1]) add(P.strut([X + s * 0.006, -SINK, 0.061], [X + s * 0.006, 0.098, 0.041], 0.0022), '#7a5c40');
  for (let i = -1; i < 8; i++) add(P.box(0.013, 0.0016, 0.0016, X, 0.098 * (i / 8), 0.0557 - 0.0147 * (i / 8)), PALE);
  add(lathe([[0.017, 0], [0.013, 0.007], [0, 0.012]], 8, 0.072, 0), HAY, { soft: 60 });
  return done();
}

/** Celeiros de tijolo cru em cúpula: a boca de encher no alto, a porta baixa, a escada de barro e os potes ao pé. */
function clay(P: Prims, c: OficioColors, k: number) {
  const { add, done } = bench(P), mud = new THREE.Color(c.wall).lerp(new THREE.Color('#b5824f'), 0.5);
  for (const [x, z, r, h] of [[-0.026, -0.004, 0.034, 0.112], [0.042, 0.006, 0.026, 0.084]] as const) {
    const put = (g: THREE.BufferGeometry) => g.scale(k, k, k);
    add(put(lathe([[r * 1.1, -SINK], [r * 1.08, 0], [r * 1.06, 0.006], [r, 0.009], [r * 0.99, h * 0.34], [r * 0.9, h * 0.58], [r * 0.7, h * 0.79], [r * 0.4, h * 0.94], [r * 0.2, h * 0.985], [r * 0.2, h * 1.03], [r * 0.12, h * 1.03], [0, h * 0.99]], 12, x, z)), mud, { soft: 58, grad: [0.76, 1.08, 0, h * k] });
    // Faixa caiada perto do chão e a boca de encher com a tampa de madeira.
    add(put(lathe([[r * 1.012, h * 0.27], [r * 1.02, h * 0.3], [r * 1.006, h * 0.33]], 12, x, z)), c.wall, { soft: 70 });
    add(put(P.box(r * 0.5, r * 0.62, 0.004, x, 0.006, z + r * 1.0)), tone(c.wall, 0.72));
    add(put(P.box(r * 0.36, r * 0.48, 0.003, x, 0.007, z + r * 1.03)), c.door);
    add(put(P.box(r * 0.3, r * 0.3, 0.004, x, h * 0.62, z + r * 0.86)), c.wood);
  }
  // Escada maciça encostada no maior, em quatro degraus.
  for (let i = 0; i < 4; i++) add(P.box(0.016, 0.014 * (i + 1) + SINK, 0.0105, -0.068 + i * 0.0085, -SINK, 0.018).scale(k, k, k), tone(mud, 0.92 + i * 0.03));
  // Na beira da via os potes ficam ao lado, na altura do centro: na frente o chão já desce.
  for (const [x, z, s] of k === 1 ? [[0.0765, -0.006, 1], [0.076, 0.009, 0.8]] : [[0.006, 0.04, 1], [0.019, 0.043, 0.8], [0.062, 0.035, 0.9]]) {
    add(lathe([[0.0026, 0], [0.0062, 0.005], [0.0066, 0.0095], [0.0036, 0.014], [0.0042, 0.0165], [0.0022, 0.0165], [0, 0.0155]], 8).scale(s, s, s).translate(x, 0, z).scale(k, k, k), '#b0714a', { soft: 60 });
  }
  return done();
}

/** Espigueiro da Nova Inglaterra: paredes de ripas que abrem para cima, o milho à vista, os pés de pedra e o telhado de tabuinha. */
function cornCrib(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), X = 0.02, L = 0.108, Y = 0.022, H = 0.062, wood = '#8d8378';
  for (const x of [-1, 0, 1]) for (const z of [-1, 1]) add(P.cyl(0.0052, 0.0044, Y + SINK, 6, X + x * 0.046, -SINK, z * 0.015), c.stone);
  add(P.box(L, 0.005, 0.042, X, Y, 0), wood);
  // O milho, um palmo para dentro das ripas.
  add(P.box(L - 0.01, H - 0.012, 0.034, X, Y + 0.005, 0), CORN, { grad: [0.8, 1.06, Y, Y + H] });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = X - L / 2 + 0.003 + (i * (L - 0.006)) / 11;
      add(P.strut([x, Y + 0.004, s * 0.02], [x, Y + H, s * 0.0295], 0.0034), tone(wood, 0.9 + ((i * 5) % 4) * 0.07));
    }
    add(P.box(L + 0.002, 0.004, 0.003, X, Y + H * 0.5, s * 0.0262), wood);
    // Empenas de tábua, com a porta estreita numa delas.
    for (let i = 0; i < 5; i++) add(P.strut([X + s * (L / 2), Y + 0.004, (i - 2) * 0.0092], [X + s * (L / 2), Y + H, (i - 2) * 0.0136], 0.0062), tone(wood, 0.86 + (i % 3) * 0.08));
  }
  add(P.box(0.003, 0.044, 0.014, X + L / 2 + 0.003, Y + 0.006, 0), c.door);
  gabled(add, P, 0.074, 0.032, L + 0.02, Y + H, X, 0, true, '#7b736b', wood);
  // Cesto de espigas ao pé.
  add(lathe([[0.007, 0], [0.0098, 0.0105], [0.0085, 0.0112], [0, 0.0125]], 9, -0.055, 0), '#a8804e', { soft: 40 });
  add(lathe([[0.0082, 0.0108], [0.005, 0.0145], [0, 0.0155]], 7, -0.055, 0), CORN, { soft: 60 });
  return done();
}

/** Paiol de tábuas sobre pés de pedra com o chapéu contra os ratos: a varanda estreita, a porta, a escadinha e o telhado largo. */
function raised(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), X = 0.022, W = 0.088, D = 0.052, Y = 0.036, H = 0.056;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    add(P.cyl(0.0042, 0.006, Y - 0.007 + SINK, 6, X + x * 0.036, -SINK, z * 0.02), c.wood, { grad: [0.72, 1.08, 0, Y] });
    add(P.cyl(0.0098, 0.0086, 0.004, 8, X + x * 0.036, Y - 0.007, z * 0.02), c.stone);
  }
  add(P.box(W + 0.012, 0.005, D + 0.018, X, Y - 0.003, 0.004), c.wood);
  add(P.box(W, H, D, X, Y + 0.002, 0), c.wood, { grad: [0.82, 1.06, Y, Y + H] });
  // Tábuas corridas com altura e tom desencontrados, na frente e nas costas, e os cantos.
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(P.box(W + 0.001, H / 5 - 0.0014, 0.0022, X, Y + 0.0026 + (i * H) / 5, s * (D / 2 + 0.0004)), tone(c.wood, 0.94 + ((i * 3) % 4) * 0.08));
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.006, H + 0.003, 0.006, X + (x * W) / 2, Y, (z * D) / 2), tone(c.wood, 0.78));
  add(P.box(0.02, 0.036, 0.003, X, Y + 0.002, D / 2 + 0.0022), tone(c.wood, 0.66));
  add(P.box(0.0155, 0.032, 0.0025, X, Y + 0.002, D / 2 + 0.0038), c.door);
  gabled(add, P, D + 0.044, 0.038, W + 0.034, Y + H, X, 0.002, true, c.roof, tone(c.wood, 0.9));
  for (const s of [-1, 1]) add(P.strut([X + s * 0.007, -SINK, 0.061], [X + s * 0.007, Y, 0.037], 0.0026), c.wood);
  for (const t of [-0.6, -0.33, -0.06, 0.22, 0.5, 0.78]) add(P.box(0.0145, 0.002, 0.004, X, Y * t, 0.049 - 0.012 * t), PALE);
  // Sacos ao lado, na altura do centro.
  for (const [x, z, r] of [[-0.047, 0.006, 0.0085], [-0.046, -0.0105, 0.0072]] as const) add(lathe([[r * 0.8, 0], [r, r * 0.6], [r * 0.86, r * 1.5], [r * 0.3, r * 1.9], [r * 0.42, r * 2.15], [0, r * 2.1]], 8, x, z), '#d8c7a0', { soft: 60 });
  return done();
}

/** O paiol do tema (`Theme.store`). */
export function storeGeometry(P: Prims, style: StoreStyle, c: OficioColors): THREE.BufferGeometry {
  switch (style) {
    case 'hooiberg': return hooiberg(P);
    case 'barro': return clay(P, c, 1);
    case 'espigueiro': return cornCrib(P, c);
    case 'paiol': return raised(P, c);
  }
}
/** O celeiro da interação da lavoura nos temas de `store: 'barro'`: as mesmas cúpulas, no porte do celeiro redondo. */
export const clayGranary = (P: Prims, c: OficioColors) => clay(P, c, 1.32);

/** As colmeias do tema (`Theme.hives`): cortiços de palha, troncos ocos ou tubos de barro empilhados. */
export function hivesGeometry(P: Prims, style: HiveStyle, c: OficioColors): THREE.BufferGeometry {
  const { add, done } = bench(P);
  /** Cortiço de palha em rolos, com a boca virada para +z. */
  const skep = (x: number, y: number, z: number, s: number) => {
    const prof: [number, number][] = [[0.0118, 0], [0.0126, 0.0055], [0.0112, 0.0068], [0.0116, 0.0138], [0.0092, 0.0154], [0.0076, 0.0232], [0, 0.0285]];
    add(lathe(prof.map(([r, h]) => [r * s, h * s] as [number, number]), 8).translate(x, y, z), STRAW, { soft: 34, grad: [0.76, 1.1, y, y + 0.028 * s] });
    add(P.box(0.0056 * s, 0.0042 * s, 0.0014, x, y + 0.001, z + 0.0121 * s), IRON);
  };
  if (style === 'tubos') {
    // Banco de barro e a pilha 4, 3 e 2, com a boca de cada tubo tapada por um disco furado.
    add(block(0.104, 0.012, 0.062, 0.003, 0, 0, -0.012), tone(c.wall, 0.82));
    for (const [row, n] of [[0, 4], [1, 3], [2, 2]] as const) for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.0236, y = 0.0232 + row * 0.0196, dz = ((i * 7 + row * 3) % 4) * 0.0012;
      const a: V3 = [x, y, -0.04 + dz], b: V3 = [x, y, 0.014 + dz], k = 0.9 + ((i * 3 + row * 5) % 4) * 0.07;
      add(tube([a, b], 0.0112, 0.0112, 9, [true, true]), tone('#c08a5c', k), { soft: 50 });
      add(tube([[x, y, 0.014 + dz], [x, y, 0.0152 + dz]], 0.0092, 0.0088, 9, [false, true]), tone('#e0bd8c', k), { soft: 20 });
      add(P.box(0.0038, 0.0038, 0.0012, x, y - 0.005, 0.0156 + dz), IRON);
    }
    // O pote de fumaça do apicultor e a esteira que faz sombra.
    add(lathe([[0.0045, 0], [0.0082, 0.006], [0.0076, 0.011], [0.0048, 0.014], [0.006, 0.0165], [0, 0.0155]], 9, 0.062, 0.03), '#a5633f', { soft: 60 });
    for (const s of [-1, 1]) add(P.cyl(0.0021, 0.0026, 0.094, 5, s * 0.05, 0, 0.012), c.wood), add(P.cyl(0.0021, 0.0026, 0.082, 5, s * 0.05, 0, -0.042), c.wood);
    add(block(0.118, 0.004, 0.072, 0.0015).rotateX(-0.2).translate(0, 0.088, -0.014), '#b99a56', { grad: [0.84, 1.1, 0.075, 0.1] });
    return done();
  }
  if (style === 'tronco') {
    // Troncos ocos em pé, cada um com a tampa de tábua e a pedra que a segura.
    for (const [x, z, r, h, k] of [[-0.05, -0.008, 0.0145, 0.044, 0.92], [-0.017, 0.012, 0.013, 0.05, 1.06], [0.017, -0.012, 0.0155, 0.04, 1], [0.05, 0.008, 0.0135, 0.047, 0.88]] as const) {
      add(block(r * 2.5, 0.005, r * 2.5, 0.0015, x, 0, z), c.stone);
      add(lathe([[r * 1.06, 0.005], [r, 0.012], [r * 0.97, h * 0.6], [r * 1.02, h]], 9, x, z), tone(c.wood, k * 1.1), { soft: 34, grad: [0.74, 1.12, 0.004, h] });
      add(block(r * 2.7, 0.0045, r * 2.5, 0.0012).rotateY(k * 3).translate(x, h, z), PALE);
      add(P.jitter(P.ico(r * 0.42), r * 0.1, Math.round(k * 100)).scale(1.3, 0.75, 1).translate(x, h + 0.0065, z), c.stone);
      add(P.box(0.0085, 0.0032, 0.0016, x, h * 0.36, z + r * 1.0), IRON);
      add(P.box(0.0115, 0.0016, 0.005, x, h * 0.36 - 0.002, z + r * 1.08), PALE);
    }
    return done();
  }
  // Palha: seis cortiços em duas prateleiras sob o telheiro (a bijenstal) e um no banco da frente.
  for (const x of [-0.054, 0, 0.054]) add(P.box(0.004, 0.1, 0.004, x, 0, -0.054), c.wood), add(P.box(0.004, 0.084, 0.004, x, 0, -0.018), c.wood);
  for (const y of [0.012, 0.046]) add(P.box(0.114, 0.0036, 0.036, 0, y, -0.036), c.wood);
  for (let i = 0; i < 6; i++) add(P.box(0.0188, 0.088, 0.0024, -0.0475 + i * 0.019, 0.004, -0.0545), tone(c.wood, 0.86 + ((i * 5) % 4) * 0.08));
  add(block(0.13, 0.0085, 0.06, 0.003).rotateX(0.42).translate(0, 0.0885, -0.035), THATCH, { grad: [0.8, 1.12, 0.074, 0.106] });
  for (const [x, y, s] of [[-0.027, 0.0156, 1.02], [0.027, 0.0156, 1.06], [-0.0385, 0.0496, 0.94], [-0.0115, 0.0496, 1], [0.0125, 0.0496, 0.92], [0.0385, 0.0496, 0.98]] as const) skep(x, y, -0.034, s);
  add(P.box(0.03, 0.003, 0.024, 0.01, 0.014, 0.026), PALE);
  for (const s of [-1, 1]) add(P.box(0.003, 0.014, 0.02, 0.01 + s * 0.011, 0, 0.026), c.wood);
  skep(0.01, 0.017, 0.026, 1.14);
  return done();
}
