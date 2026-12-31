import * as THREE from 'three/webgpu';
import type { Prims } from '../inverno';
import { bench, tone, IRON, type OficioColors } from '../oficios';
import { lathe, loft, tube, type V3 } from '../escultura';
import { tuft } from '../arvore';
import { arch, box, cut, gateway, post, rect, XY, ZY, type P2 } from '../recorte';

type Col = THREE.ColorRepresentation;
type Bench = ReturnType<typeof bench>;

const WATER = '#5f98ab', WHITE = '#efe8d8';

/** Pedra ou fardo de topo chanfrado, sem o fundo (10 triângulos); `t` é quanto o topo recolhe. */
function slab(w: number, h: number, d: number, x: number, y: number, z: number, t = 0.0016) {
  const at = (yy: number, i: number): V3[] => [[x - w / 2 + i, yy, z - d / 2 + i], [x + w / 2 - i, yy, z - d / 2 + i], [x + w / 2 - i, yy, z + d / 2 - i], [x - w / 2 + i, yy, z + d / 2 - i]];
  return loft([at(y, 0), at(y + h, t)], [false, true]);
}
/** Folha virada para +z (janela, faixa, risco): 2 triângulos. */
const dec = (w: number, h: number, x: number, y: number, z: number) => cut(XY, rect(x, y, w, h), z, z);
/** Vara fina de `a` a `b`, sem tampas (8 triângulos). */
const bar = (a: V3, b: V3, r: number) => tube([a, b], r, r, 4, [false, false]);
/** Tora deitada em z com o topo serrado claro na frente (15 triângulos); em x, sem topo se `end` for falso. */
function stick(add: Bench['add'], a: V3, b: V3, r: number, color: Col) {
  add(tube([a, b], r, r, 5, [false, false]), color, { soft: 70 });
  const g = new THREE.CircleGeometry(r, 5);
  if (Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2])) g.rotateY(Math.PI / 2);
  add(g.translate(...b), '#d8b98a');
}

/** Terreiro baixo de cantos cortados: o pé não é uma laje retangular. */
function ground(add: Bench['add'], color: Col, w = 0.232, d = 0.07, h = 0.004, z = 0) {
  const a = w / 2, b = d / 2;
  const o: P2[] = [[-a * 0.86, -b], [a * 0.3, -b * 1.02], [a * 0.9, -b * 0.92], [a, -b * 0.2], [a * 0.94, b * 0.8], [a * 0.4, b], [-a * 0.8, b * 0.94], [-a, b * 0.3], [-a * 0.97, -b * 0.55]];
  add(loft([o.map(([x, y]): V3 => [x * 1.04, 0, y * 1.06 + z]), o.map(([x, y]): V3 => [x, h, y + z])], [false, true]), color);
}
/** Vaso torneado com a boca escura. */
function jar(add: Bench['add'], color: Col, x: number, y: number, z: number, s = 1, seg = 6) {
  add(lathe([[0.005 * s, y], [0.0095 * s, y + 0.011 * s], [0.004 * s, y + 0.019 * s], [0.0058 * s, y + 0.023 * s]], seg, x, z), color, { grad: [0.8, 1.1, y, y + 0.023 * s], soft: 50 });
  add(new THREE.CircleGeometry(0.0048 * s, seg).rotateX(-Math.PI / 2).translate(x, y + 0.0233 * s, z), '#3b241a');
}
/** Banco de tábua sobre dois pés. */
function seat(add: Bench['add'], wood: Col, x: number, z: number, w = 0.04, y = 0.004) {
  add(box(w, 0.0028, 0.012, x, y + 0.0105, z), wood);
  for (const s of [-1, 1]) add(box(0.0035, 0.0105, 0.01, x + s * (w / 2 - 0.005), y, z), tone(wood, 0.75));
}

/** Holanda: a casinha do pedágio com a empena em degraus, a cancela de contrapeso e o poste de amarrar o barco. */
function tol(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), B = 0.004, brick = '#a54b34', X = -0.072, Zf = 0.016, Zb = -0.032;
  ground(add, '#a39a89');
  // Muro de arrimo: a casa fica na coroa do dique, e os fundos passam da beira dela.
  add(box(0.21, 0.05, 0.054, 0, -0.047, -0.01), '#8d8475', { grad: [0.7, 1, -0.047, 0.003] });
  // Embasamento escuro e o corpo de tijolo.
  add(box(0.072, 0.007, 0.052, X, B, -0.008), '#6d5a50');
  add(box(0.066, 0.036, 0.046, X, B + 0.006, -0.008), brick, { grad: [0.84, 1.06, B, 0.046] });
  // Empenas em quatro degraus, na frente e nas costas, com a capa de pedra clara em cada degrau.
  const Y = 0.046, st = 0.0078, hs = 0.0088;
  const half: P2[] = [];
  for (let i = 0; i < 4; i++) half.push([0.036 - i * st, Y + i * hs], [0.036 - i * st, Y + (i + 1) * hs]);
  const top: P2[] = [...half.map(([x, y]): P2 => [X + x, y]), ...[...half].reverse().map(([x, y]): P2 => [X - x, y])];
  for (const [a, b] of [[Zf - 0.001, Zf - 0.008], [Zb + 0.008, Zb + 0.001]]) {
    add(cut(XY, top, b, a, { back: true, front: true, skip: (p, q) => p[1] === Y && q[1] === Y }), brick, { grad: [0.95, 1.1, Y, 0.082] });
    for (let i = 0; i < 4; i++) for (const s of i === 3 ? [0] : [-1, 1]) add(slab(i === 3 ? 0.0165 : st + 0.0018, 0.0022, 0.0095, X + s * (0.036 - i * st - st / 2), Y + (i + 1) * hs, (a + b) / 2, 0), WHITE);
  }
  // Telhado de telha entre as empenas.
  add(cut(XY, [[X - 0.038, 0.044], [X, 0.071], [X + 0.038, 0.044], [X + 0.038, 0.048], [X, 0.075], [X - 0.038, 0.048]], Zf - 0.008, Zb + 0.008), '#5b4a48', { grad: [0.9, 1.15, 0.044, 0.075] });
  add(post(0.0058, 0.016, X + 0.016, 0.062, -0.016, 4, 0.0058), tone(brick, 0.8));
  // Porta verde em arco, janela com folha vermelha e branca e a faixa de pedra.
  const face = Zf - 0.001 + 0.0008;
  add(cut(XY, gateway(X - 0.026, X - 0.006, B + 0.006, [], X - 0.016, 0.01, 0.028, 6).slice(1, -1), face + 0.0006, face), WHITE);
  add(cut(XY, gateway(X - 0.0235, X - 0.0085, B + 0.006, [], X - 0.016, 0.0075, 0.028, 6).slice(1, -1), face + 0.0016, face), '#35563f');
  add(box(0.02, 0.003, 0.008, X - 0.016, B, 0.02), WHITE);
  add(dec(0.018, 0.02, X + 0.015, 0.02, face + 0.0004), WHITE);
  add(dec(0.013, 0.015, X + 0.015, 0.0225, face + 0.0012), c.win, { glow: 1 });
  add(dec(0.0016, 0.015, X + 0.015, 0.0225, face + 0.002), WHITE);
  add(dec(0.013, 0.0014, X + 0.015, 0.0295, face + 0.002), WHITE);
  for (const s of [-1, 1]) add(dec(0.0055, 0.02, X + 0.015 + s * 0.012, 0.02, face + 0.0008), '#a93a2c');
  add(dec(0.062, 0.0028, X, 0.0455, face + 0.0006), WHITE);
  add(cut(XY, arch(X, 0.0055, 0.058, 6), face + 0.0012, face + 0.0012), c.win, { glow: 1 });
  // Lado: uma janela pequena.
  add(cut(ZY, rect(-0.008, 0.022, 0.016, 0.016), X + 0.0338, X + 0.0334), WHITE);
  add(cut(ZY, rect(-0.008, 0.024, 0.012, 0.012), X + 0.0344, X + 0.034), c.win, { glow: 1 });
  // A cancela: mourão grosso, o tronco um pouco erguido, a caixa de pedras no rabo e a forquilha do outro lado.
  const Z = 0.022, PX = -0.012;
  add(post(0.0062, 0.036, PX, B, Z, 7, 0.0052), c.wood, { grad: [0.75, 1.05, B, 0.04] });
  add(tube([[PX - 0.018, 0.0345, Z + 0.006], [0.088, 0.05, Z + 0.006]], 0.0048, 0.0028, 5), '#e6dfcb');
  for (const t of [0.2, 0.42, 0.64, 0.86]) {
    const x = PX - 0.018 + t * 0.118, y = 0.0345 + t * 0.0155, r = 0.0049 - t * 0.0019;
    add(tube([[x, y, Z + 0.006], [x + 0.012, y + 0.0016, Z + 0.006]], r, r, 5, [false, false]), '#b23a2c');
  }
  add(slab(0.02, 0.018, 0.015, PX - 0.02, 0.024, Z + 0.006, 0.003), '#77716a');
  add(post(0.0034, 0.033, 0.072, B, Z + 0.006, 5), c.wood);
  for (const s of [-1, 1]) add(bar([0.072, 0.036, Z + 0.006], [0.072 + s * 0.006, 0.047, Z + 0.006], 0.0016), c.wood);
  // A beira do canal: o cais de cantaria, a água e o poste de amarração com o cabo enrolado.
  add(box(0.062, 0.0012, 0.03, 0.082, B, -0.016), WATER);
  for (let i = 0; i < 4; i++) add(slab(0.0148, 0.006, 0.009, 0.0585 + i * 0.0156, B, 0.002, 0.0016), tone('#b4ab98', 0.9 + (i % 2) * 0.14));
  add(post(0.0075, 0.042, 0.1, B, -0.012, 6, 0.0065), tone(c.wood, 0.8), { grad: [0.7, 1.05, B, 0.046] });
  add(lathe([[0.0082, 0.046], [0.0072, 0.051], [0, 0.0545]], 6, 0.1, -0.012), WHITE);
  for (const y of [0.03]) add(post(0.0086, 0.004, 0.1, y, -0.012, 6, 0.0086), '#c9ac72');
  add(tube([[0.094, 0.028, -0.008], [0.082, 0.012, -0.01], [0.064, 0.0065, -0.018]], 0.0014, 0.0014, 4, [false, false]), '#c9ac72');
  return done();
}

/** Egito: o toldo de esteira em postes de palmeira amarrados, o banco de adobe e os três potes zir nos suportes. */
function toldo(P: Prims) {
  const { add, done } = bench(P), B = 0.004, palm = '#8a6238', adobe = '#c29366';
  ground(add, '#d6b985');
  const X0 = -0.104, X1 = 0.036, hf = 0.058, hb = 0.066;
  for (const x of [X0 + 0.006, X1 - 0.006]) for (const [z, h] of [[0.026, hf], [-0.028, hb]] as const) {
    add(post(0.0042, h, x, B - 0.002, z, 5, 0.0032), palm, { grad: [0.8, 1.1, 0, h] });
    // Cicatrizes das folhas e a amarração de corda no topo.
    add(post(0.0049, 0.0065, x, h - 0.008, z, 5, 0.0046), '#e3cd95');
  }
  for (const [z, y] of [[0.026, hf], [-0.028, hb]] as const) add(tube([[X0 - 0.004, y, z], [X1 + 0.004, y + 0.0006, z]], 0.0028, 0.0028, 4), tone(palm, 0.85));
  // A esteira: tiras trançadas em dois tons, com a barriga no meio e a franja desencontrada na frente.
  const n = 8, w = (X1 - X0 + 0.008) / n;
  for (let i = 0; i < n; i++) {
    const x = X0 - 0.004 + i * w, y = i % 2 ? 0.0004 : 0;
    const prof: P2[] = [[0.034 + (i % 3) * 0.0016, hf + 0.001], [0.0, (hf + hb) / 2 - 0.0005], [-0.034, hb + 0.0025]];
    add(cut(ZY, [...prof.map(([z, h]): P2 => [z, h + y + 0.0024]), ...[...prof].reverse().map(([z, h]): P2 => [z, h + y + 0.0044])], x, x + w - 0.0004, { back: true }), i % 2 ? '#cfa85c' : '#e2c47c');
  }
  for (const [z, h] of [[0.017, hf + 0.0066], [-0.017, hb + 0.0042]] as const) add(bar([X0 - 0.004, h + 0.001, z], [X1 + 0.004, h + 0.001, z], 0.0015), '#8f6c35');
  // Banco de adobe no fundo, com o encosto baixo e uma esteira em cima.
  add(slab(0.094, 0.013, 0.018, -0.046, B, -0.016, 0.0028), adobe, { grad: [0.85, 1.05, B, 0.02] });
  add(slab(0.098, 0.022, 0.006, -0.046, B, -0.0265, 0.002), tone(adobe, 0.92));
  add(box(0.05, 0.0016, 0.015, -0.058, B + 0.013, -0.016), '#b5533a');
  for (const x of [-0.078, -0.038]) add(box(0.003, 0.0018, 0.0152, x, B + 0.013, -0.016), '#e9dcc0');
  // Cesto de tâmaras.
  add(lathe([[0.006, B + 0.013], [0.009, B + 0.022]], 6, -0.01, -0.014), '#a7813f');
  add(new THREE.ConeGeometry(0.0085, 0.005, 6, 1, true).translate(-0.01, B + 0.0245, -0.014), '#7d3b22');
  // Os três zir: bojo alto de fundo pontudo, enfiado num cavalete de madeira.
  const zir = '#b9643d';
  for (let i = 0; i < 3; i++) {
    const x = 0.057 + i * 0.025, z = 0.006;
    add(lathe([[0.0016, B + 0.004], [0.0112, B + 0.03], [0.0055, B + 0.04], [0.0074, B + 0.044]], 7, x, z), tone(zir, [1, 0.88, 1.1][i]), { grad: [0.8, 1.1, B, B + 0.044], soft: 50 });
    add(new THREE.CircleGeometry(0.0064, 7).rotateX(-Math.PI / 2).translate(x, B + 0.0443, z), '#4a2b1d');
  }
  for (const z of [-0.0055, 0.0175]) add(bar([0.043, B + 0.02, z], [0.121, B + 0.02, z], 0.0022), palm);
  for (const x of [0.0445, 0.0695, 0.0945, 0.1195]) for (const z of [-0.0055, 0.0175]) add(bar([x, B, z], [x, B + 0.021, z], 0.0022), tone(palm, 0.85));
  // Tampa de palha e a caneca pendurada.
  add(lathe([[0.0085, B + 0.0445], [0, B + 0.049]], 6, 0.057, 0.006), '#d4b163');
  return done();
}

/** Japão: o kōsatsu-ba da Tōkaidō (quadro de editais sobre mureta de pedra) e o banco de pano vermelho. */
function kosatsu(P: Prims) {
  const { add, done } = bench(P), B = 0.004, wood = '#5d4030', X = -0.046;
  ground(add, '#aaa792');
  // Mureta: miolo e pedras de tamanhos desencontrados nas quatro faces.
  add(box(0.118, 0.016, 0.034, X, B, 0), '#6f716a');
  for (const z of [-0.018, 0.018]) {
    let x = X - 0.062;
    [0.028, 0.02, 0.032, 0.022, 0.022].forEach((w, i) => {
      add(P.jitter(slab(w - 0.0012, 0.0145 + (i % 3) * 0.0016, 0.008, x + w / 2, B, z, 0.0024), 0.0012, 7 + i), tone('#a7a89c', 0.86 + ((i * 5) % 4) * 0.08));
      x += w;
    });
  }
  for (const x of [-1]) add(P.jitter(slab(0.009, 0.016, 0.028, X + x * 0.058, B, 0, 0.0024), 0.0012, 4), '#9c9d92');
  add(box(0.128, 0.0036, 0.043, X, B + 0.0165, 0), '#c0bfb0');
  // Armação: dois esteios altos, travessas, forro de tábuas e a cerquinha.
  for (const s of [-1, 1]) add(box(0.0062, 0.054, 0.0062, X + s * 0.052, 0.022, -0.002), wood);
  add(box(0.1, 0.038, 0.003, X, 0.028, -0.006), '#8d6a49');
  for (const y of [0.0265, 0.045, 0.064]) add(box(0.11, 0.0032, 0.0046, X, y, -0.002), wood);
  for (let i = 0; i < 5; i++) add(bar([X - 0.056 + i * 0.028, 0.0235, 0.016], [X - 0.056 + i * 0.028, 0.034, 0.016], 0.0018), wood);
  add(box(0.118, 0.0024, 0.0034, X, 0.033, 0.016), wood);
  // Tabuletas em forma de casinha (sem escrita), em duas fiadas.
  const tag = (x: number, y: number, w: number) => {
    const o: P2[] = [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + 0.011], [x, y + 0.0152], [x - w / 2, y + 0.011]];
    add(cut(XY, o, 0.0014, 0.0014), '#ecd9ae');
    add(cut(XY, [[x - w / 2 - 0.0012, y + 0.0108], [x, y + 0.0154], [x + w / 2 + 0.0012, y + 0.0108], [x + w / 2 + 0.0012, y + 0.0128], [x, y + 0.0176], [x - w / 2 - 0.0012, y + 0.0128]], 0.0026, -0.004), '#4a3226');
    // Manchas de tinta: riscos verticais que não são letra.
    for (const s of [-1, 0, 1]) add(dec(0.0014, 0.0062 - Math.abs(s) * 0.0016, x + s * 0.0042, y + 0.0028 + Math.abs(s) * 0.0012, 0.0018), '#4b3b30');
  };
  [-0.032, 0, 0.032].forEach((d) => tag(X + d, 0.046, 0.022));
  [-0.026, 0.006, 0.033].forEach((d, i) => tag(X + d, 0.0282, i === 2 ? 0.018 : 0.022));
  // Telhadinho de duas águas com o beiral largo e a cumeeira.
  add(cut(ZY, [[-0.022, 0.068], [0, 0.079], [0.022, 0.068], [0.022, 0.0712], [0, 0.0835], [-0.022, 0.0712]], X - 0.068, X + 0.068, { back: true }), '#4b535c', { grad: [0.85, 1.12, 0.068, 0.084] });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(bar([X - 0.06 + i * 0.024, 0.0842, 0], [X - 0.06 + i * 0.024, 0.0718, s * 0.022], 0.0017), '#69737d');
  add(box(0.142, 0.0042, 0.007, X, 0.0822, 0), '#333a42');
  // Banco com o pano vermelho caindo dos lados, o bule e as xícaras.
  const BX = 0.07;
  for (const s of [-1, 1]) for (const z of [-0.008, 0.016]) add(bar([BX + s * 0.028, B, z], [BX + s * 0.028, B + 0.016, z], 0.0026), wood);
  add(box(0.066, 0.0036, 0.032, BX, B + 0.0155, 0.004), '#9a7350');
  add(box(0.046, 0.0014, 0.0336, BX, B + 0.0191, 0.004), '#c2342a');
  for (const z of [-0.0128, 0.0208]) add(box(0.046, 0.0095, 0.0012, BX, B + 0.0105, z), '#b02d25');
  add(lathe([[0.0045, 0.025], [0.0068, 0.029], [0.0048, 0.034], [0, 0.0355]], 6, BX - 0.008, 0), '#3e4a46');
  add(bar([BX - 0.003, 0.0295, 0], [BX + 0.003, 0.0335, 0], 0.0013), '#3e4a46');
  for (const [x, z] of [[0.012, 0.006]]) add(post(0.0024, 0.0045, BX + x, 0.0245, z, 5, 0.0032), '#e8e4d6');
  return done();
}

/** Brasil: o rancho de tropa, telheiro de barro sobre esteios, o pau de amarrar, o cocho e as cargas empilhadas. */
function rancho(P: Prims) {
  const { add, done } = bench(P), B = 0.004, wood = '#7a5332', telha = '#bd633a';
  ground(add, '#b4815a');
  const X = -0.036;
  for (const x of [-0.062, 0.062]) for (const [z, h] of [[-0.026, 0.048], [0.012, 0.048]] as const) add(post(0.0038, h, X + x, B - 0.002, z, 5, 0.0032), wood, { grad: [0.8, 1.08, 0, h] });
  for (const z of [-0.026, 0.012]) add(box(0.14, 0.0045, 0.0048, X, 0.048, z), tone(wood, 0.85));
  // Telhado de duas águas, com as capas das telhas em fiadas e o beiral de bocas claras.
  add(cut(ZY, [[-0.036, 0.0505], [-0.007, 0.072], [0.024, 0.0505], [0.024, 0.0545], [-0.007, 0.0765], [-0.036, 0.0545]], X - 0.076, X + 0.076, { back: true }), telha, { grad: [0.84, 1.05, 0.05, 0.076] });
  for (let i = 0; i < 8; i++) {
    const x = X - 0.068 + i * 0.0194;
    for (const z of [-0.0362, 0.0242]) add(tube([[x, 0.0553, z], [x, 0.0773, -0.007]], 0.0031, 0.0031, 3, [true, false]), tone('#d47a48', 0.9 + ((i * 3) % 4) * 0.07));
  }
  add(tube([[X - 0.078, 0.0778, -0.007], [X + 0.078, 0.0778, -0.007]], 0.0036, 0.0036, 4), '#9d4a2c');
  // Cangalhas: a armação de madeira em forquilha sobre o enchimento de couro.
  const cangalha = (x: number, y: number, z: number) => {
    add(slab(0.022, 0.006, 0.02, x, y, z, 0.0026), '#c4a474');
    for (const s of [-1, 1]) for (const e of [-1, 1]) add(bar([x + s * 0.0075, y + 0.004, z + e * 0.009], [x + s * 0.0075, y + 0.019, z - e * 0.004], 0.0018), wood);
    add(bar([x - 0.0088, y + 0.0143, z], [x + 0.0088, y + 0.0143, z], 0.0017), wood);
  };
  // Bruacas de couro: a mala abaulada com a tampa, as correias e a alça.
  const bruaca = (x: number, y: number, z: number, col: Col) => {
    add(slab(0.026, 0.014, 0.016, x, y, z, 0.0038), col, { grad: [0.85, 1.08, y, y + 0.014] });
    add(slab(0.0272, 0.005, 0.0172, x, y + 0.0105, z, 0.0022), tone(col, 0.8));
    for (const s of [-1, 1]) add(dec(0.0026, 0.0158, x + s * 0.0065, y, z + 0.0089), '#3e2a1c');
  };
  bruaca(X - 0.045, B, -0.01, '#8d5a33'); bruaca(X - 0.017, B, -0.012, '#a26e3e'); bruaca(X - 0.031, B + 0.015, -0.011, '#7b4c2c');
  cangalha(X + 0.02, B, -0.01); cangalha(X + 0.021, B + 0.0125, -0.012);
  cangalha(X + 0.05, B, -0.006);
  // Cocho comprido escavado, com o milho dentro.
  for (const z of [0.024, 0.034]) add(box(0.092, 0.008, 0.0028, X, B + 0.006, z), tone(wood, 1.12));
  for (const x of [-0.046, 0.046]) add(box(0.0032, 0.008, 0.013, X + x, B + 0.006, 0.029), wood);
  add(box(0.09, 0.0016, 0.008, X, B + 0.01, 0.029), '#d9ac45');
  for (const x of [-0.034, 0.034]) add(box(0.006, 0.0062, 0.015, X + x, B, 0.029), tone(wood, 0.7));
  // Pau de amarrar, com as cordas, e um balaio.
  for (const x of [0.056, 0.108]) add(post(0.0042, 0.034, x, B - 0.002, 0.016, 5), wood, { grad: [0.8, 1.08, 0, 0.034] });
  stick(add, [0.048, 0.033, 0.016], [0.116, 0.033, 0.016], 0.0034, tone(wood, 1.1));
  for (const x of [0.07, 0.094]) {
    add(tube([[x - 0.002, 0.033, 0.016], [x + 0.002, 0.033, 0.016]], 0.0046, 0.0046, 5, [false, false]), '#d9c38d');
    add(tube([[x, 0.029, 0.019], [x + 0.003, 0.012, 0.023], [x + 0.011, 0.0055, 0.022]], 0.0011, 0.0011, 3, [false, true]), '#d9c38d');
  }
  add(lathe([[0.008, B], [0.012, B + 0.016]], 6, 0.088, -0.016), '#b08a4a', { grad: [0.8, 1.15, B, B + 0.016] });
  add(new THREE.ConeGeometry(0.0118, 0.007, 6, 1, true).translate(0.088, B + 0.019, -0.016), '#e0b24a');
  return done();
}

/** Inverno nórdico: o abrigo de toras aberto na frente, turfa e neve no telhado, banco, lenha e o trenó. */
function abrigo(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), B = 0.004, wood = '#8a5c3c', snow = '#eef3f8';
  ground(add, '#e3eaf1');
  const X = -0.018, R = 0.0047;
  // Fundo e lados de toras, com as pontas cruzando nos cantos.
  for (let i = 0; i < 5; i++) {
    const y = B + R + i * R * 1.85;
    stick(add, [X - 0.064, y, -0.026], [X + 0.064, y, -0.026], R, tone(wood, 0.82 + (i % 2) * 0.18));
    if (i < 4) for (const s of [-1, 1]) stick(add, [X + s * 0.056, y + R * 0.9, -0.033], [X + s * 0.056, y + R * 0.9, 0.012 - (i > 2 ? (i - 2) * 0.004 : 0)], R * 0.95, tone(wood, 1 - (i % 2) * 0.14));
  }
  for (const s of [-1, 1]) add(post(0.0045, 0.048, X + s * 0.056, B, 0.018, 5), tone(wood, 0.8));
  add(box(0.128, 0.006, 0.006, X, 0.05, 0.018), tone(wood, 0.75));
  // Telhado de uma água só, caindo para trás: tábuas, a manta de turfa na borda e a neve gorda em cima.
  const agua = (z0: number, y0: number, z1: number, y1: number, t: number, len: number) => cut(ZY, [[z0, y0], [z1, y1], [z1, y1 + t], [z0, y0 + t]], X - len / 2, X + len / 2, { back: true });
  add(agua(-0.037, 0.0485, 0.028, 0.0555, 0.0035, 0.146), '#5b3d29');
  add(agua(-0.0375, 0.052, 0.0286, 0.059, 0.007, 0.148), '#5d5a38');
  for (let i = 0; i < 6; i++) add(new THREE.OctahedronGeometry(0.0048, 0).scale(1.6, 0.8, 0.8).translate(X - 0.062 + i * 0.025, 0.061 + (i % 3) * 0.0008, 0.0284), tone('#6d6b3c', 0.82 + (i % 3) * 0.16));
  const snowRing = (x: number, k: number): V3[] => [[x, 0.0585, -0.036], [x, 0.0652, 0.025], [x, 0.0652 + 0.007 * k, 0.019], [x, 0.0668 + 0.011 * k, -0.002], [x, 0.0635 + 0.007 * k, -0.028]];
  add(loft([snowRing(X - 0.072, 0.35), snowRing(X - 0.052, 1), snowRing(X - 0.012, 0.72), snowRing(X + 0.03, 1.05), snowRing(X + 0.072, 0.35)]), snow, { soft: 55 });
  for (const [x, h] of [[-0.05, 0.007], [-0.043, 0.0045]]) add(new THREE.ConeGeometry(0.0014, h, 3, 1, true).rotateX(Math.PI).translate(X + x, 0.0553 - h / 2, 0.028), '#cfe6f5');
  // Banco com uma pele e a lanterna.
  seat(add, '#b0845a', X - 0.008, -0.011, 0.078);
  add(box(0.028, 0.0022, 0.0136, X - 0.022, B + 0.013, -0.011), '#c9b79c');
  add(box(0.0065, 0.008, 0.0065, X + 0.02, B + 0.0133, -0.011), c.win, { glow: 1 });
  add(new THREE.ConeGeometry(0.0062, 0.005, 4, 1, true).translate(X + 0.02, B + 0.0238, -0.011), IRON);
  // Lenha empilhada à esquerda, pontas para a frente, com neve.
  const LX = -0.099;
  for (const [dx, y] of [[-0.011, 0], [0, 0], [0.011, 0], [-0.0055, 1], [0.0055, 1]]) stick(add, [LX + dx, B + 0.0054 + y * 0.0092, -0.028], [LX + dx, B + 0.0054 + y * 0.0092, 0.016 - (y % 2) * 0.003], 0.0053, tone(wood, 1.06));
  add(slab(0.023, 0.006, 0.042, LX, B + 0.0186, -0.006, 0.0026), snow);
  // O trenó parado ao lado do abrigo: patins de ponta enrolada, os joelhos, o estrado de ripas e a corda de puxar, visto de perfil.
  const sled: [THREE.BufferGeometry, Col][] = [];
  for (const z of [-0.011, 0.011]) {
    sled.push([tube([[-0.032, 0.0025, z], [0.02, 0.0025, z], [0.031, 0.008, z], [0.033, 0.018, z], [0.027, 0.022, z]], 0.0026, 0.002, 4), '#a9362b']);
    for (const x of [-0.022, 0.012]) sled.push([bar([x, 0.003, z], [x, 0.015, z], 0.0019), '#a9362b']);
    sled.push([bar([-0.033, 0.0155, z], [0.026, 0.0155, z], 0.0021), '#8c2d24']);
  }
  for (let i = 0; i < 4; i++) sled.push([slab(0.0115, 0.0032, 0.029, -0.026 + i * 0.0158, 0.0158, 0, 0), i % 2 ? '#c6995f' : '#b58a55']);
  for (const [g, col] of sled) add(g.rotateY(-0.22).translate(0.085, B, 0.01), col);
  return done();
}

/** Provença: o abreuvoir de calcário com a bica no pilar, o marco de estrada, o banco e o plátano podado. */
function abreuvoir(P: Prims) {
  const { parts, add, done } = bench(P), B = 0.004, lime = '#ddd0b2';
  ground(add, '#c2ae84');
  const X = -0.022, Z = 0.004;
  // O tanque comprido: fundo recuado, quatro lados, a borda de lajes e a água.
  add(box(0.092, 0.005, 0.03, X, B, Z), tone(lime, 0.8));
  for (const s of [-1, 1]) {
    add(slab(0.096, 0.017, 0.0065, X, B + 0.004, Z + s * 0.0145, 0.0016), lime, { grad: [0.84, 1.05, B, 0.025] });
    add(slab(0.0065, 0.017, 0.0225, X + s * 0.045, B + 0.004, Z, 0.0016), tone(lime, 0.94));
    add(slab(0.1, 0.0036, 0.0092, X, B + 0.0205, Z + s * 0.0152, 0.0014), tone(lime, 1.08));
    add(slab(0.0092, 0.0036, 0.022, X + s * 0.046, B + 0.0205, Z, 0.0014), tone(lime, 1.08));
  }
  for (const x of [-0.016, 0.016]) add(dec(0.0016, 0.015, X + x, B + 0.005, Z + 0.0182), tone(lime, 0.68));
  add(box(0.085, 0.001, 0.0225, X, B + 0.018, Z), '#5fa3ae');
  // O pilar da bica na cabeceira, com capitel, a bola e o fio d'água.
  const PX = X - 0.058;
  add(slab(0.022, 0.006, 0.024, PX, B, Z, 0.0018), tone(lime, 0.86));
  add(slab(0.017, 0.046, 0.019, PX, B + 0.005, Z, 0.0022), lime, { grad: [0.86, 1.06, B, 0.055] });
  add(slab(0.023, 0.0055, 0.025, PX, B + 0.05, Z, 0.0018), tone(lime, 1.08));
  add(lathe([[0.004, B + 0.055], [0.0085, B + 0.062], [0.0072, B + 0.069], [0, B + 0.072]], 6, PX, Z), lime, { soft: 60 });
  add(new THREE.CircleGeometry(0.0055, 6).rotateY(Math.PI / 2).translate(PX + 0.0088, B + 0.038, Z), '#8d8474');
  add(tube([[PX + 0.008, B + 0.038, Z], [PX + 0.019, B + 0.039, Z]], 0.0021, 0.0017, 4), '#a7833e');
  add(tube([[PX + 0.0188, B + 0.0385, Z], [PX + 0.0235, B + 0.033, Z], [PX + 0.0245, B + 0.019, Z]], 0.0012, 0.0017, 4, [false, false]), '#bfe4ee', { glow: 0.2 });
  // Marco de estrada de topo arredondado, com o capuz vermelho.
  const MX = 0.108, MZ = 0.018;
  add(cut(XY, gateway(MX - 0.0095, MX + 0.0095, B, [], MX, 0.0095, 0.025, 6).slice(1, -1), MZ + 0.006, MZ - 0.006, { back: true }), '#e8e0cb');
  add(cut(XY, arch(MX, 0.0099, 0.0252, 6), MZ + 0.0065, MZ - 0.0065, { back: true }), '#b84a35');
  // Banco de pedra à sombra.
  add(slab(0.038, 0.0042, 0.015, 0.068, B + 0.012, -0.004, 0.0014), tone(lime, 1.02));
  for (const s of [-1, 1]) add(box(0.007, 0.0122, 0.012, 0.068 + s * 0.012, B, -0.004), tone(lime, 0.82));
  // Plátano: o tronco malhado, os cotos da poda e tufos curtos de folha.
  const TX = 0.054, TZ = -0.024, bark = '#b9b09a';
  add(tube([[TX, 0.002, TZ], [TX + 0.002, 0.022, TZ], [TX - 0.001, 0.045, TZ]], 0.0072, 0.0052, 6, [false, true]), bark, { soft: 60 });
  for (const [y, a, k] of [[0.012, 0.4, 1], [0.026, 1.9, 0.8], [0.036, -0.4, 0.9]]) add(new THREE.OctahedronGeometry(0.0042, 0).scale(1, 1.6, 0.5).translate(0, 0, 0.0052).rotateY(a).translate(TX, y, TZ), tone('#dcd6bd', k));
  for (const [i, [dx, dy, dz]] of ([[-0.022, 0.064, 0], [0.002, 0.07, -0.002], [0.025, 0.062, 0.002]] as const).entries()) {
    add(tube([[TX, 0.042, TZ], [TX + dx * 0.55, 0.05, TZ + dz], [TX + dx, dy, TZ + dz]], 0.0042, 0.0032, 4), bark);
    parts.push(tuft(0.0165, [TX + dx * 0.9, dy + 0.009, TZ + dz], 20 + i, 0, { color: '#8aa552', s: [1.1, 0.72, 1], light: [0.72 + i * 0.05, 1.1] }));
  }
  jar(add, '#c3704a', -0.107, B, 0.018, 0.85);
  return done();
}

/** Nova Inglaterra: o alpendre de tábuas brancas da diligência, com banco, poste de argola, cocho e baú. */
function diligencia(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), B = 0.004, white = '#f2efe6', shade = '#c9c6bc', roof = '#565d66', wood = '#8a6342';
  ground(add, '#a9a48c');
  const X = -0.038;
  add(box(0.114, 0.006, 0.05, X, B, -0.006), tone(wood, 1.15));
  // Fundo e meios lados de tábuas sobrepostas.
  for (let i = 0; i < 7; i++) {
    const y = 0.01 + i * 0.0064;
    add(dec(0.106, 0.0064, X, y, -0.026), i % 2 ? white : tone(white, 0.9));
    for (const s of [-1, 1]) if (i % 2 === 0) add(box(0.004, i === 6 ? 0.0064 : 0.0122, 0.022, X + s * 0.053, y, -0.019), i % 4 ? white : tone(white, 0.9));
  }
  add(box(0.106, 0.045, 0.002, X, 0.01, -0.0275), tone(white, 0.92));
  // Janelinha com veneziana verde no fundo.
  add(dec(0.018, 0.018, X + 0.028, 0.03, -0.0252), '#35503f');
  add(dec(0.012, 0.014, X + 0.028, 0.032, -0.0246), c.win, { glow: 1 });
  add(dec(0.0014, 0.014, X + 0.028, 0.032, -0.0238), white);
  add(dec(0.012, 0.0014, X + 0.028, 0.0386, -0.0238), white);
  for (const x of [-0.053, 0.053]) {
    add(box(0.0048, 0.046, 0.0048, X + x, 0.01, 0.015), white);
    add(bar([X + x, 0.045, 0.015], [X + x - Math.sign(x) * 0.011, 0.055, 0.015], 0.0018), white);
    add(box(0.0055, 0.047, 0.0055, X + x, 0.01, -0.028), shade);
  }
  add(box(0.114, 0.0055, 0.005, X, 0.0545, 0.015), white);
  // Telhado de duas águas com as fiadas de ripa e o frontão nas pontas.
  add(cut(ZY, [[-0.037, 0.058], [-0.007, 0.077], [0.024, 0.058], [0.024, 0.0612], [-0.007, 0.081], [-0.037, 0.0612]], X - 0.066, X + 0.066, { back: true }), roof, { grad: [0.85, 1.14, 0.058, 0.081] });
  for (const t of [0.33, 0.68]) for (const [z0, s] of [[-0.037, 1], [0.024, -1]]) add(box(0.133, 0.0012, 0.0024, X, 0.0613 + t * 0.0196, z0 + s * t * 0.0305), tone(roof, 0.7));
  add(box(0.135, 0.0028, 0.0048, X, 0.0798, -0.007), tone(roof, 0.7));
  for (const x of [-0.055, 0.055]) add(cut(ZY, [[-0.028, 0.058], [0.015, 0.058], [-0.007, 0.0765]], X + x + 0.001, X + x - 0.001, { back: true }), white);
  // Banco com encosto.
  seat(add, wood, X - 0.012, -0.014, 0.05, 0.01);
  add(box(0.05, 0.006, 0.0022, X - 0.012, 0.03, -0.021), wood);
  for (const s of [-1, 1]) add(box(0.0028, 0.013, 0.0024, X - 0.012 + s * 0.02, 0.022, -0.021), wood);
  // Poste de amarrar os cavalos: dois mourões de pedra clara, a barra e as argolas.
  for (const x of [0.05, 0.112]) {
    add(post(0.0052, 0.034, x, B - 0.002, 0.022, 6, 0.0042), '#b7b4aa');
    add(lathe([[0.0054, 0.036], [0, 0.043]], 6, x, 0.022), '#b7b4aa');
  }
  add(tube([[0.05, 0.03, 0.022], [0.112, 0.03, 0.022]], 0.0026, 0.0026, 4), wood);
  for (const x of [0.068, 0.094]) add(new THREE.TorusGeometry(0.0052, 0.0013, 3, 7).translate(x, 0.0232, 0.022), IRON);
  // Cocho de madeira com água.
  for (const z of [-0.022, -0.004]) add(cut(XY, [[0.06, B + 0.004], [0.102, B + 0.004], [0.107, B + 0.018], [0.055, B + 0.018]], z + 0.0015, z - 0.0015, { back: true }), wood);
  for (const x of [0.059, 0.103]) add(box(0.0032, 0.0135, 0.018, x, B + 0.004, -0.013), tone(wood, 0.85));
  add(box(0.043, 0.001, 0.016, 0.081, B + 0.0145, -0.013), WATER);
  for (const x of [0.066, 0.096]) add(box(0.006, 0.004, 0.022, x, B, -0.013), tone(wood, 0.65));
  // Baú de viagem de tampa abaulada, com as cintas e o fecho, e uma chapeleira.
  const TX = X + 0.036, TZ = 0.014, leather = '#7d3f2a';
  add(box(0.03, 0.014, 0.018, TX, 0.01, TZ), leather);
  add(cut(ZY, [[TZ - 0.009, 0.024], [TZ + 0.009, 0.024], [TZ + 0.0065, 0.0285], [TZ, 0.0305], [TZ - 0.0065, 0.0285]], TX - 0.015, TX + 0.015, { back: true }), tone(leather, 1.15));
  for (const s of [-1, 1]) {
    add(box(0.0028, 0.0146, 0.019, TX + s * 0.0085, 0.01, TZ), '#2f241d');
    add(cut(ZY, [[TZ - 0.0095, 0.024], [TZ + 0.0095, 0.024], [TZ + 0.0068, 0.029], [TZ, 0.0312], [TZ - 0.0068, 0.029]], TX + s * 0.0085 - 0.0014, TX + s * 0.0085 + 0.0014, { back: true }), '#2f241d');
  }
  add(dec(0.0045, 0.0055, TX, 0.0195, TZ + 0.0097), '#d4aa4c');
  add(post(0.008, 0.01, X - 0.043, 0.01, 0.01, 6, 0.008), '#c3a374');
  add(lathe([[0.0086, 0.0195], [0.0086, 0.022], [0, 0.0228]], 6, X - 0.043, 0.01), '#a3825a');
  return done();
}

/** Capadócia: a çeşme de tufo, com o nicho em arco ogival, a bica, o tanque, os bancos e os cântaros. */
function cesme(P: Prims) {
  const { add, done } = bench(P), B = 0.004, tufa = '#d9b48c';
  ground(add, '#cdac82');
  const W = 0.052, Zf = -0.006;
  // O bloco do fundo, o muro da frente vazado pelo arco e o fundo do nicho em sombra.
  add(box(W * 2, 0.07, 0.018, 0, B, -0.025), tone(tufa, 0.95), { grad: [0.84, 1.04, B, 0.074] });
  add(cut(XY, gateway(-W, W, B, [[W, B + 0.07], [-W, B + 0.07]], 0, 0.027, 0.024, 8, 0.6), Zf, -0.0165), tufa, { grad: [0.86, 1.06, B, 0.074] });
  add(cut(XY, gateway(-0.027, 0.027, B, [], 0, 0.027, 0.024, 8, 0.6).slice(1, -1), -0.0155, -0.0155), tone(tufa, 0.62));
  // Moldura do arco em aduelas claras e avermelhadas, alternadas.
  const inner = arch(0, 0.027, 0.024, 8, 0.6), outer = arch(0, 0.0328, 0.024, 8, 0.6);
  for (let i = 0; i + 1 < inner.length; i++) add(cut(XY, [inner[i], outer[i], outer[i + 1], inner[i + 1]], Zf + 0.0025, Zf, { skip: (p, q) => p[0] !== q[0] && p[1] === q[1] }), i % 2 ? '#a9644a' : '#f0dcb8');
  for (const s of [-1, 1]) {
    add(box(0.0062, 0.02, 0.0025, s * 0.03, B, Zf + 0.0012), '#efdab6');
    add(box(0.01, 0.0045, 0.0045, s * 0.03, 0.0225, Zf + 0.0018), '#a9644a');
    for (const y of [0.022, 0.044, 0.064]) add(dec(0.011, 0.0009, s * 0.0462, y, Zf + 0.0004), tone(tufa, 0.66));
  }
  // Cornija em dois degraus e o coroamento.
  add(slab(W * 2 + 0.008, 0.0045, 0.034, 0, B + 0.07, -0.0185, 0.0012), '#efdab6');
  add(slab(W * 2 - 0.004, 0.005, 0.028, 0, B + 0.0742, -0.02, 0.0015), tone(tufa, 0.9));
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.0055, 6).translate(s * 0.036, 0.061, Zf + 0.0006), '#a9644a');
  // A placa de pedra da bica (sem inscrição), o cano de bronze e o fio d'água.
  add(cut(XY, gateway(-0.01, 0.01, 0.022, [], 0, 0.01, 0.032, 4, 0.6).slice(1, -1), -0.0135, -0.016), '#ead4ae');
  add(tube([[0, 0.035, -0.014], [0, 0.0345, -0.004]], 0.0024, 0.002, 4), '#8f7038');
  add(tube([[0, 0.034, -0.0042], [0, 0.03, 0.001], [0, 0.019, 0.002]], 0.0012, 0.0017, 4, [false, false]), '#bfe4ee', { glow: 0.2 });
  // O tanque na frente.
  add(box(0.056, 0.004, 0.022, 0, B, 0.008), tone(tufa, 0.75));
  add(slab(0.064, 0.016, 0.006, 0, B, 0.0195, 0.0016), '#e6cca4', { grad: [0.86, 1.04, B, 0.02] });
  for (const s of [-1, 1]) add(slab(0.0065, 0.016, 0.024, s * 0.0288, B, 0.006, 0.0016), tone('#e6cca4', 0.92));
  add(box(0.051, 0.001, 0.022, 0, B + 0.012, 0.006), WATER);
  // Os dois bancos de pedra, encostados aos lados.
  for (const s of [-1, 1]) {
    add(slab(0.042, 0.0055, 0.022, s * 0.079, B + 0.012, -0.012, 0.0016), '#e8d0aa');
    for (const e of [-1, 1]) add(box(0.009, 0.012, 0.018, s * 0.079 + e * 0.012, B, -0.012), tone(tufa, 0.82));
  }
  // Cântaros de barro com alça.
  const pitcher = (x: number, y: number, z: number, s: number, col: Col) => {
    jar(add, col, x, y, z, s, 6);
    add(tube([[x + 0.0045 * s, y + 0.022 * s, z], [x + 0.012 * s, y + 0.019 * s, z], [x + 0.0085 * s, y + 0.011 * s, z]], 0.0013 * s, 0.0013 * s, 4, [false, false]), col);
  };
  pitcher(-0.088, B + 0.0175, -0.012, 0.95, '#b8603c');
  pitcher(0.052, B, 0.015, 1.15, '#a9533a');
  pitcher(0.089, B, 0.016, 0.8, '#c4764a');
  // Pedras soltas de tufo nas pontas.
  for (const [x, z, r, i] of [[-0.063, -0.026, 0.01, 1], [0.064, -0.027, 0.008, 2], [-0.104, 0.008, 0.0065, 3]]) add(P.jitter(new THREE.OctahedronGeometry(r, 0), r * 0.5, i).scale(1.2, 0.8, 1).translate(x, B + r * 0.4, z), tone(tufa, 0.92));
  return done();
}

/** Egito: o posto fortificado da estrada de Hórus (migdol): torre de adobe em talude, ameias redondas e o pátio murado. A frente é -z. */
function migdol(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), B = 0.005, adobe = '#c08f5e', light = '#d9ae78';
  ground(add, '#d6b782', 0.256, 0.188, B, -0.004);
  const rc = (cx: number, cz: number, hw: number, hd: number, y: number): V3[] => [[cx - hw, y, cz - hd], [cx + hw, y, cz - hd], [cx + hw, y, cz + hd], [cx - hw, y, cz + hd]];
  // A torre.
  const TX = -0.052, TZ = -0.004, H = 0.106;
  const half = (y: number) => 0.058 - ((y - B) / (H - B)) * 0.011;
  add(loft([rc(TX, TZ, half(B), half(B), B), rc(TX, TZ, half(H), half(H), H)], [false, true]), adobe, { grad: [0.84, 1.1, B, H] });
  // Fiadas de esteira entre os adobes, marcando as camadas.
  for (const y of [0.064]) add(loft([rc(TX, TZ, half(y) + 0.0007, half(y) + 0.0007, y), rc(TX, TZ, half(y + 0.0024) + 0.0007, half(y + 0.0024) + 0.0007, y + 0.0024)], [false, false]), tone(adobe, 0.7));
  // Cornija, o piso do alto e as ameias de topo redondo.
  add(loft([rc(TX, TZ, 0.047, 0.047, H), rc(TX, TZ, 0.053, 0.053, H + 0.005), rc(TX, TZ, 0.053, 0.053, H + 0.009)], [false, true]), light);
  const merlon = (x: number, y: number, z: number, w: number, h: number, alongX: boolean) => {
    const u = alongX ? x : z, o: P2[] = [[u - w / 2, y], [u + w / 2, y], [u + w * 0.42, y + h * 0.66], [u, y + h], [u - w * 0.42, y + h * 0.66]];
    const k = alongX ? z : x;
    add(cut(alongX ? XY : ZY, o, k - 0.0045, k + 0.0045, { back: true, skip: (p, q) => p[1] === y && q[1] === y }), light);
  };
  const Y = H + 0.009;
  for (const d of [-0.026, 0.026]) for (const s of [-1, 1]) {
    merlon(TX + d, Y, TZ + s * 0.048, 0.031, 0.021, true);
    merlon(TX + s * 0.048, Y, TZ + d, 0.031, 0.021, false);
  }
  // Frente da torre: porta com umbrais de pedra, lintel pintado e a gola em cavetto. A face recua com a altura.
  const zf = (y: number) => TZ - half(y);
  add(box(0.03, 0.04, 0.004, TX, B, zf(B) + 0.0004), '#efdcb4');
  add(cut(XY, rect(TX, B, 0.018, 0.033), zf(B) - 0.0022, zf(B) - 0.0012), '#4a2e1f');
  add(box(0.038, 0.0045, 0.007, TX, 0.045, zf(0.045)), '#2b5c94');
  add(box(0.038, 0.0028, 0.0072, TX, 0.0495, zf(0.045)), '#b4432f');
  add(cut(ZY, [[zf(0.052) + 0.002, 0.052], [zf(0.052) - 0.003, 0.052], [zf(0.052) - 0.0065, 0.0585], [zf(0.052) + 0.002, 0.0585]], TX - 0.021, TX + 0.021, { back: true }), '#efdcb4');
  for (const d of [-0.012, 0, 0.012]) add(cut(XY, rect(TX + d, 0.045, 0.0045, 0.0045), zf(0.045) - 0.0038, zf(0.045), { skip: () => true }), '#e3b73f');
  add(new THREE.CircleGeometry(0.004, 6).rotateY(Math.PI).translate(TX, 0.0553, zf(0.052) - 0.0058), '#e3b73f');
  // Frestas altas, na frente, nas costas e nos lados.
  for (const d of [-0.022, 0.022]) add(cut(XY, rect(TX + d, 0.07, 0.0075, 0.016), zf(0.07) - 0.0006, zf(0.07)), c.win, { glow: 1 });
  add(dec(0.0075, 0.016, TX, 0.07, TZ + half(0.07) + 0.0006), c.win, { glow: 1 });
  // O pátio: muros baixos em talude, com o portão na frente.
  const wall = (x0: number, z0: number, x1: number, z1: number, h = 0.032) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = Math.abs(x1 - x0) / 2, hd = Math.abs(z1 - z0) / 2;
    add(loft([rc(cx, cz, hw + 0.0025, hd + 0.0025, B), rc(cx, cz, hw, hd, h)], [false, true]), adobe, { grad: [0.86, 1.08, B, h] });
  };
  const F = -0.062, K = 0.058;
  wall(0.004, F - 0.005, 0.038, F + 0.005);
  wall(0.072, F - 0.005, 0.12, F + 0.005);
  wall(0.11, F + 0.005, 0.12, K - 0.005);
  wall(0.004, K - 0.005, 0.12, K + 0.005);
  for (const x of [0.02, 0.098]) merlon(x, 0.032, F, 0.014, 0.012, true);
  merlon(0.062, 0.032, K, 0.018, 0.012, true);
  for (const z of [0]) merlon(0.115, 0.032, z, 0.016, 0.011, false);
  for (const x of [0.04, 0.07]) add(slab(0.009, 0.038, 0.015, x, B, F, 0.0008), light);
  add(box(0.04, 0.0055, 0.014, 0.055, 0.043, F), '#2b5c94');
  // Dois potes na porta.
  jar(add, '#b0603a', TX - 0.033, B, -0.079, 1.15, 5);
  jar(add, '#c4774a', TX + 0.031, B, -0.08, 0.95, 5);
  // O estandarte: mastro com o disco dourado e as fitas ao vento.
  const SX = 0.026, SZ = -0.084;
  add(post(0.0022, 0.112, SX, B - 0.001, SZ, 5, 0.0016), '#7a5332');
  add(new THREE.OctahedronGeometry(0.0068, 0).scale(1, 1, 0.5).translate(SX, 0.12, SZ), '#e3b73f');
  add(bar([SX - 0.009, 0.108, SZ], [SX + 0.009, 0.108, SZ], 0.0015), '#7a5332');
  for (const [y, len, col] of [[0.106, 0.036, '#b4432f'], [0.099, 0.029, '#efe6d0'], [0.092, 0.033, '#2b5c94']] as const) {
    const o: P2[] = [[SX, y], [SX + len * 0.55, y - 0.004], [SX + len, y - 0.001], [SX + len * 0.96, y - 0.006], [SX + len * 0.5, y - 0.0095], [SX, y - 0.005]];
    add(cut(XY, o, SZ - 0.0004, SZ + 0.0004, { back: true, skip: () => true }), col);
  }
  return done();
}

export const PARADAS = {
  'pedagio': tol,
  'toldo': toldo,
  'kosatsu': kosatsu,
  'rancho': rancho,
  'abrigo-toras': abrigo,
  'bebedouro': abreuvoir,
  'diligencia': diligencia,
  'fonte-arco': cesme,
  'migdol': migdol,
};
