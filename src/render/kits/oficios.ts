import * as THREE from 'three/webgpu';
import type { Prims } from './inverno';
import { block, lathe, sculpt, tube, type SPart, type V3 } from './escultura';
import { onFace, prism } from './cidade';

// As construções das interações (serraria, apiário, cercado, celeiro redondo, silo) e as peças especiais (estação, moinho d'água e
// farol), mais o poço e a mureta do quintal. Eram montadas de caixas lisas; aqui cada uma tem embasamento, beiral, esquadria e as
// coisas do ofício. Medidas, pé e frente são os de sempre: o `tileBuilder` as põe pelo mesmo lugar e pela mesma escala.

type Col = THREE.ColorRepresentation;
/** Cores do tema: parede e telhado da casa, madeira (tronco), pedra, janela acesa e porta. */
export interface OficioColors { wall: Col; roof: Col; wood: Col; stone: Col; win: Col; door: Col }

const CREAM = '#f1e8d4';
export const IRON = '#38332f', PALE = '#d8b98a';
export const tone = (c: Col, k: number) => new THREE.Color(c).multiplyScalar(k);

export function bench(P: Prims) {
  const parts: SPart[] = [];
  const add = (geo: THREE.BufferGeometry, color: Col, extra: Partial<SPart> = {}) => { parts.push({ geo, color, ...extra }); };
  /** Tora deitada de `a` a `b`, com o topo serrado mais claro. */
  const log = (a: V3, b: V3, r: number, color: Col) => {
    add(tube([a, b], r, r * 0.92, 7, [false, false]), color, { soft: 60 });
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    add(new THREE.CircleGeometry(r * 0.94, 7).applyQuaternion(q).translate(...b), PALE);
    add(new THREE.CircleGeometry(r, 7).rotateY(Math.PI).applyQuaternion(q).translate(...a), PALE);
  };
  /** Janela na face virada para `a` (0 = +z), a `r` do centro (cx, cz): moldura clara, vidro aceso e a travessa. */
  const pane = (a: number, r: number, u: number, y: number, w: number, h: number, win: Col, cx = 0, cz = 0) => {
    add(onFace(P.box(w + 0.007, h + 0.007, 0.003, u, -0.0035, 0.0005), a, r, y, cx, cz), CREAM);
    add(onFace(P.box(w, h, 0.0012, u, 0, 0.0024), a, r, y, cx, cz), win, { glow: 1 });
    add(onFace(P.box(0.0018, h, 0.001, u, 0, 0.0034), a, r, y, cx, cz), CREAM);
    add(onFace(P.box(w, 0.0018, 0.001, u, h * 0.5, 0.0034), a, r, y, cx, cz), CREAM);
  };
  return { parts, add, log, pane, done: () => sculpt(P, parts) };
}

/** Telhado de duas águas com a cumeeira, as tábuas de testeira e a barriga do beiral (`along` = cumeeira em x). */
export function gabled(add: (g: THREE.BufferGeometry, c: Col, e?: Partial<SPart>) => void, P: Prims, w: number, h: number, len: number, y: number, x: number, z: number, along: boolean, roof: Col, trim: Col) {
  add(prism(w, h, len, y, x, z, along), roof, { grad: [0.84, 1.08, y, y + h] });
  add(along ? P.box(len + 0.004, 0.005, 0.007, x, y + h - 0.003, z) : P.box(0.007, 0.005, len + 0.004, x, y + h - 0.003, z), tone(roof, 0.78));
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    const a: V3 = along ? [x + (e * len) / 2, y, z + (s * w) / 2] : [x + (s * w) / 2, y, z + (e * len) / 2], b: V3 = along ? [x + (e * len) / 2, y + h, z] : [x, y + h, z + (e * len) / 2];
    add(P.strut(a, b, 0.0045), trim);
  }
}

/** Serraria: o galpão aberto da serra de quadro com a tora no carro, a pilha de toras, as tábuas empilhadas e o cepo com o machado. */
export function lumberGeometry(P: Prims, c: OficioColors) {
  const { add, log, done } = bench(P), X = -0.02, Z = -0.066;
  for (const x of [-0.044, 0.044]) for (const z of [-0.03, 0.03]) add(P.box(0.006, 0.078, 0.006, X + x, 0, Z + z), c.wood, { grad: [0.78, 1.06, 0, 0.078] });
  for (const z of [-0.03, 0.03]) add(P.box(0.096, 0.005, 0.005, X, 0.074, Z + z), c.wood);
  // Só o fundo é fechado, de tábuas com altura e tom desencontrados.
  for (let i = 0; i < 7; i++) add(P.box(0.0118, 0.07 - (i % 3) * 0.003, 0.003, X - 0.037 + i * 0.0124, 0.002, Z - 0.031), tone(c.wall, 0.82 + ((i * 5) % 4) * 0.09));
  gabled(add, P, 0.084, 0.036, 0.112, 0.078, X, Z, true, c.roof, c.wood);
  // A bancada, a lâmina e a tora meio serrada.
  add(P.box(0.074, 0.004, 0.018, X, 0.026, Z), PALE);
  for (const x of [-0.03, 0.03]) add(P.box(0.004, 0.026, 0.016, X + x, 0, Z), c.wood);
  // Serra de quadro (a lâmina reta que sobe e desce no caixilho): é a que cabe em mais épocas; a circular é do século XIX.
  const SX = X + 0.004;
  for (const s of [-1, 1]) add(P.box(0.0036, 0.054, 0.0036, SX, 0.018, Z + s * 0.0145), tone(PALE, 0.86));
  for (const y of [0.0185, 0.069]) add(P.box(0.0044, 0.0036, 0.0326, SX, y, Z), tone(PALE, 0.86));
  add(P.box(0.0014, 0.047, 0.0072, SX, 0.022, Z + 0.004), '#b4babd');
  log([X - 0.034, 0.0375, Z + 0.004], [X + 0.03, 0.0375, Z + 0.004], 0.0082, c.wood);
  // Pilha de toras em pirâmide, com as pontas desencontradas.
  for (const [y, z, dx, r] of [[0.0095, 0.004, 0.003, 0.0095], [0.0092, 0.0235, -0.004, 0.0092], [0.0098, 0.043, 0.001, 0.0098], [0.0256, 0.0138, -0.002, 0.0092], [0.0254, 0.0334, 0.004, 0.009]] as const) log([-0.048 + dx, y, z], [0.034 + dx, y, z], r, tone(c.wood, 0.9 + (r - 0.009) * 160));
  // Tábuas secando, cruzadas em gaiola.
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(i % 2 ? P.box(0.03, 0.0032, 0.007, 0.062, i * 0.0044, -0.05 + s * 0.011) : P.box(0.007, 0.0032, 0.03, 0.062 + s * 0.011, i * 0.0044, -0.05), tone(PALE, 0.9 + (i % 3) * 0.06));
  add(lathe([[0.0165, 0], [0.0138, 0.006], [0.0132, 0.02]], 8, 0.068, 0.036), c.wood, { soft: 50 });
  add(new THREE.CircleGeometry(0.0131, 8).rotateX(-Math.PI / 2).translate(0.068, 0.0203, 0.036), PALE);
  add(P.strut([0.07, 0.021, 0.036], [0.084, 0.044, 0.03], 0.0024), '#a07a4e');
  add(P.box(0.009, 0.0065, 0.0026).rotateZ(-0.55).translate(0.069, 0.018, 0.036), '#9aa2a8');
  return done();
}

/** Apiário: três cortiços de palha em rolos sob um telheiro, e três caixas de colmeia pintadas, com a tampa de duas águas. */
export function apiaryGeometry(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), straw = '#d9b45c';
  for (const [x, z, k, col] of [[-0.044, 0.004, 0.2, '#f0dfae'], [0, 0.032, -0.1, '#bcd0c4'], [0.044, 0.0, -0.25, '#e6b98c']] as const) {
    const put = (g: THREE.BufferGeometry) => g.rotateY(k).translate(x, 0, z);
    for (const s of [-1, 1]) add(put(P.box(0.003, 0.009, 0.02, s * 0.009, 0, 0)), c.wood);
    add(put(P.box(0.026, 0.003, 0.028, 0, 0.008, 0.001)), c.wood);
    add(put(P.box(0.022, 0.014, 0.022, 0, 0.011, 0)), col, { grad: [0.86, 1.05, 0.011, 0.025] });
    add(put(P.box(0.0235, 0.0105, 0.0235, 0, 0.0256, 0)), tone(col, 1.04));
    add(put(P.box(0.012, 0.0028, 0.001, 0, 0.0122, 0.0113)), IRON);
    add(put(prism(0.028, 0.008, 0.028, 0.036)), tone(c.roof, 0.95));
  }
  // O telheiro: quatro esteios, a prateleira e a água de palha caindo para a frente.
  for (const x of [-0.045, 0.045]) add(P.box(0.004, 0.092, 0.004, x, 0, -0.056), c.wood), add(P.box(0.004, 0.076, 0.004, x, 0, -0.024), c.wood);
  add(P.box(0.096, 0.004, 0.03, 0, 0.03, -0.04), c.wood);
  add(block(0.108, 0.0075, 0.052, 0.003).rotateX(0.42).translate(0, 0.0805, -0.041), '#b99a56', { grad: [0.8, 1.1, 0.07, 0.1] });
  for (const [x, s] of [[-0.028, 1], [0.0015, 1.12], [0.03, 0.94]] as const) {
    // Cada rolo de palha é um degrau do perfil: de perto lê a espiral.
    const prof: [number, number][] = [[0.0118, 0], [0.0126, 0.005], [0.0112, 0.0062], [0.0122, 0.0115], [0.0104, 0.0128], [0.0106, 0.018], [0.0082, 0.0194], [0.0076, 0.0236], [0.0046, 0.026], [0, 0.0285]];
    add(lathe(prof.map(([r, y]) => [r * s, y * s] as [number, number]), 9).translate(x, 0.034, -0.04), straw, { soft: 34, grad: [0.76, 1.1, 0.034, 0.062] });
    add(new THREE.CircleGeometry(0.0028, 6).translate(x, 0.0385, -0.04 + 0.0124 * s), IRON);
  }
  return done();
}

/** Cercado do rebanho: estacas roliças de alturas diferentes, duas réguas rachadas, a porteira, e o cocho com água. */
export function pastureGeometry(P: Prims, c: OficioColors, flag: THREE.BufferGeometry | null) {
  const { add, done } = bench(P), N = 10, R = 0.12;
  const at = (i: number): [number, number] => [Math.cos((i / N) * Math.PI * 2) * R, Math.sin((i / N) * Math.PI * 2) * R];
  for (let i = 0; i < N; i++) {
    const [x, z] = at(i), [x2, z2] = at(i + 1), h = 0.031 + ((i * 7) % 5) * 0.0016, gate = i === 7;
    add(P.cyl(0.0028, 0.0036, gate || i === 8 ? 0.04 : h, 5, x, 0, z), c.wood, { grad: [0.74, 1.1, 0, h] });
    if (gate) {
      // Porteira de cinco paus, encostada, com a travessa em diagonal.
      for (const y of [0.007, 0.0155, 0.024]) add(P.strut([x, y, z], [x2, y, z2], 0.0026), PALE);
      add(P.strut([x, 0.006, z], [x2, 0.026, z2], 0.0026), PALE);
      continue;
    }
    for (const [y, d] of [[0.0115, 0.0016], [0.0225, -0.0014]] as const) add(P.strut([x, y + (i % 2 ? d : 0), z], [x2, y + (i % 2 ? 0 : d), z2], 0.0032), tone(c.wood, 1.06 + (i % 3) * 0.06));
  }
  // Cocho cavado: quatro paredes e a água dentro.
  for (const s of [-1, 1]) add(P.box(0.034, 0.012, 0.0026, 0.06, 0, 0.02 + s * 0.0065), '#8a7a66'), add(P.box(0.0026, 0.012, 0.0105, 0.06 + s * 0.0157, 0, 0.02), '#7d6e5b');
  add(P.box(0.029, 0.0085, 0.0105, 0.06, 0, 0.02), '#6f9fb4');
  // O mastro com a flâmula só sem `Theme.flag`: bandeira em curral não é de lugar nenhum.
  if (!flag) return done();
  add(P.cyl(0.0028, 0.004, 0.162, 6, -0.03, 0, -0.02), c.wood);
  add(P.oct(0.0052).translate(-0.03, 0.165, -0.02), '#d8b45a');
  add(flag.translate(-0.03, 0, -0.02), c.roof);
  return done();
}

/** Celeiros redondos: dois corpos caiados sobre pedras-cogumelo (contra os ratos), chapéu de palha largo, a porta alta e a escada. */
export function granaryGeometry(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), thatch = c.roof;
  for (const [x, z, r, h, seed] of [[-0.03, 0, 0.039, 0.112, 0], [0.045, 0.02, 0.031, 0.086, 1]] as const) {
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + seed; add(P.cyl(0.0058, 0.0042, 0.012, 5, x + Math.cos(a) * r * 0.74, 0, z + Math.sin(a) * r * 0.74), c.stone); }
    add(lathe([[r * 1.04, 0.012], [r * 1.05, 0.0175], [r, 0.0185]], 11, x, z), c.wood, { soft: 30 });
    add(lathe([[r, 0.0185], [r * 1.02, h * 0.45], [r * 0.95, h + 0.012]], 11, x, z), c.wall, { soft: 60, grad: [0.8, 1.08, 0.018, h] });
    // Cinta de madeira a meia altura.
    add(lathe([[r * 1.03, h * 0.62], [r * 1.045, h * 0.64], [r * 1.02, h * 0.67]], 11, x, z), c.wood, { soft: 60 });
    // Chapéu de palha: beiral grosso, a barriga da água e o amarrilho no alto.
    add(lathe([[r * 0.9, h + 0.004], [r * 1.24, h - 0.003], [r * 1.26, h + 0.003], [r * 0.98, h + r * 0.42], [r * 0.5, h + r * 0.95], [r * 0.16, h + r * 1.28], [r * 0.2, h + r * 1.36], [0, h + r * 1.56]], 11, x, z), thatch, { soft: 48, grad: [0.72, 1.12, h - 0.004, h + r * 1.4] });
    add(P.box(0.015, 0.028, 0.004, x, 0.03, z + r * 1.0), c.wood);
    add(P.box(0.0115, 0.0245, 0.0025, x, 0.0318, z + r * 1.0 + 0.0022), c.door);
  }
  for (const s of [-1, 1]) add(P.strut([-0.03 + s * 0.0055, 0, 0.066], [-0.03 + s * 0.0055, 0.034, 0.0435], 0.0021), c.wood);
  for (const t of [0.2, 0.45, 0.7, 0.92]) add(P.box(0.0115, 0.0018, 0.0018, -0.03, 0.034 * t, 0.066 - 0.0225 * t), PALE);
  return done();
}

/** Silo de aduelas com cintas de ferro e cúpula, a escada de marinheiro, e o paiol de duas águas ao pé. */
export function siloGeometry(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), stave = '#cfc9ba';
  add(lathe([[0.036, 0], [0.036, 0.007], [0.032, 0.008]], 14), c.stone, { soft: 30 });
  add(lathe([[0.032, 0.008], [0.0305, 0.16]], 14), stave, { soft: 60, grad: [0.78, 1.06, 0, 0.16] });
  for (const y of [0.026, 0.056, 0.086, 0.116, 0.146]) add(lathe([[0.0322, y - 0.0016], [0.0334, y], [0.0322, y + 0.0016]], 14), '#7d7468', { soft: 70 });
  add(lathe([[0.03, 0.158], [0.0345, 0.16], [0.032, 0.172], [0.0235, 0.186], [0.011, 0.195], [0.0035, 0.197], [0.004, 0.204], [0, 0.207]], 14), '#8f979c', { soft: 50, grad: [0.82, 1.14, 0.16, 0.2] });
  for (const s of [-1, 1]) add(P.box(0.0014, 0.158, 0.0014, s * 0.0045, 0.006, 0.0342), IRON);
  for (let i = 0; i < 9; i++) add(P.box(0.009, 0.0013, 0.0013, 0, 0.016 + i * 0.0165, 0.0345), IRON);
  add(P.box(0.052, 0.006, 0.044, 0.056, 0, 0), c.stone);
  add(P.box(0.048, 0.036, 0.038, 0.056, 0.006, 0), c.wall, { grad: [0.84, 1.05, 0.006, 0.042] });
  gabled(add, P, 0.05, 0.024, 0.058, 0.042, 0.056, 0, true, c.roof, CREAM);
  add(P.box(0.017, 0.026, 0.002, 0.056, 0.006, 0.0196), c.door);
  for (const s of [-1, 1]) add(P.strut([0.056 - s * 0.007, 0.008, 0.021], [0.056 + s * 0.007, 0.03, 0.021], 0.0018), CREAM);
  return done();
}

/** Poço da praça: anel de pedras, a água funda, os esteios, o sarilho com manivela, a corda com o balde e o telhadinho. */
export function wellGeometry(P: Prims, c: OficioColors, far = false) {
  const { add, done } = bench(P);
  if (far) {
    add(P.cyl(0.0285, 0.029, 0.0215, 7), tone(c.stone, 0.94));
    add(P.cyl(0.021, 0.021, 0.022, 5), '#2f4654');
    for (const s of [-1, 1]) add(P.box(0.0042, 0.066, 0.0042, s * 0.0235, 0.006, 0), c.wood);
    add(prism(0.056, 0.022, 0.064, 0.069, 0, 0, true), c.roof, { grad: [0.84, 1.08, 0.069, 0.09] });
    return done();
  }
  add(P.cyl(0.0275, 0.0285, 0.0112, 9), tone(c.stone, 0.88));
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI * 2, k = 0.86 + ((i * 5 + 3) % 4) * 0.09;
    add(P.jitter(P.box(0.0185, 0.0108, 0.0085), 0.0016, 49 + i).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 0.0245, 0.0106, Math.sin(a) * 0.0245), tone(c.stone, k));
  }
  add(P.cyl(0.021, 0.021, 0.0125, 9), '#2f4654');
  for (const s of [-1, 1]) add(P.box(0.0042, 0.066, 0.0042, s * 0.0235, 0.006, 0), c.wood);
  add(P.cyl(0.0036, 0.0036, 0.052, 6).rotateZ(Math.PI / 2).translate(0.03, 0.05, 0), tone(c.wood, 1.2));
  add(P.strut([0.0305, 0.05, 0], [0.0305, 0.041, 0.004], 0.0017), IRON);
  add(P.cyl(0.0006, 0.0006, 0.018, 3, 0.005, 0.033, 0), PALE);
  add(P.cyl(0.0062, 0.005, 0.0095, 7, 0.005, 0.024, 0), '#7a5638', { grad: [0.8, 1.1, 0.024, 0.0335] });
  gabled(add, P, 0.054, 0.021, 0.062, 0.069, 0, 0, true, c.roof, c.wood);
  return done();
}

/** Mureta de quintal em pedra seca: uma fiada de pedras soltas e a capa de lajes desencontradas. A cor da instância tinge a pedra. */
export function muretaGeometry(P: Prims, len: number, far = false) {
  const { add, done } = bench(P);
  if (far) {
    add(P.box(len, 0.0145, 0.013), new THREE.Color().setScalar(0.9), { tint: 1 });
    add(P.box(len + 0.004, 0.0056, 0.0165, 0, 0.0142, 0), new THREE.Color().setScalar(0.98), { tint: 1 });
    return done();
  }
  let x = -len / 2;
  for (let i = 0; i < 4; i++) {
    const w = (len / 4) * [1.12, 0.84, 1.1, 0.94][i];
    add(P.jitter(P.box(w - 0.0012, 0.0135 + (i % 3) * 0.0012, 0.0125 + ((i * 2) % 3) * 0.001, x + w / 2, 0, 0), 0.0018, 60 + i), new THREE.Color().setScalar(0.82 + ((i * 5) % 4) * 0.065), { tint: 1 });
    x += w;
  }
  x = -len / 2 - 0.002;
  for (let i = 0; i < 3; i++) {
    const w = ((len + 0.004) / 3) * [0.92, 1.12, 0.96][i];
    add(P.jitter(P.box(w - 0.0008, 0.0056, 0.0165, x + w / 2, 0.0142, (i % 2 ? 1 : -1) * 0.0006), 0.0013, 80 + i), new THREE.Color().setScalar(0.94 + (i % 3) * 0.05), { tint: 1 });
    x += w;
  }
  return done();
}

/** Estação grande: saguão de janelas em arco sobre o embasamento, a torre do relógio e a cobertura de colunas de ferro com o lambrequim (o trilho passa em +z). */
export function stationGeometry(P: Prims, c: OficioColors) {
  const { add, pane, done } = bench(P), Z = -0.03;
  add(block(0.32, 0.012, 0.2, 0.003, 0, 0, 0.02), '#9a9082');
  add(P.box(0.316, 0.0016, 0.008, 0, 0.0116, 0.113), CREAM);
  add(P.box(0.224, 0.012, 0.094, 0, 0.012, Z), c.stone);
  add(P.box(0.218, 0.074, 0.088, 0, 0.024, Z), c.wall, { grad: [0.84, 1.06, 0.02, 0.1] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.009, 0.076, 0.009, x * 0.1075, 0.022, Z + z * 0.0425), CREAM);
  add(P.box(0.228, 0.005, 0.098, 0, 0.096, Z), CREAM);
  gabled(add, P, 0.112, 0.046, 0.238, 0.101, 0, Z, true, c.roof, CREAM);
  for (const x of [0.03, 0.088]) add(P.box(0.013, 0.03, 0.013, x, 0.13, Z - 0.012), tone(c.wall, 0.8)), add(P.box(0.016, 0.004, 0.016, x, 0.159, Z - 0.012), c.stone);
  // Janelas em arco, na frente e nas costas, e a porta de duas folhas no meio.
  for (const a of [0, Math.PI]) {
    for (const u of [-0.09, -0.034, 0.034, 0.09]) {
      if (a && u === 0.09) continue;
      pane(a, 0.044, u, 0.042, 0.018, 0.024, c.win, 0, Z);
      add(onFace(new THREE.CircleGeometry(0.0125, 8, 0, Math.PI).translate(u, 0, 0.0021), a, 0.044, 0.0655, 0, Z), CREAM);
      add(onFace(new THREE.CircleGeometry(0.009, 8, 0, Math.PI).translate(u, 0, 0.0029), a, 0.044, 0.066, 0, Z), c.win, { glow: 1 });
    }
    add(onFace(P.box(0.03, 0.046, 0.003, 0, 0, 0.0005), a, 0.044, 0.012, 0, Z), CREAM);
    for (const s of [-1, 1]) add(onFace(P.box(0.0112, 0.04, 0.0015, s * 0.0062, 0, 0.0024), a, 0.044, 0.012, 0, Z), c.door);
  }
  for (const a of [-1, 1]) pane((a * Math.PI) / 2, 0.109, 0, 0.044, 0.02, 0.028, c.win, 0, Z);
  // Torre do relógio: cunhais, cornija, quatro mostradores e a flecha.
  const TX = -0.062, TW = 0.05;
  add(P.box(TW, 0.168, TW, TX, 0.012, Z), c.wall, { grad: [0.86, 1.06, 0.1, 0.18] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.007, 0.168, 0.007, TX + x * (TW / 2 - 0.002), 0.012, Z + z * (TW / 2 - 0.002)), CREAM);
  add(block(TW + 0.014, 0.007, TW + 0.014, 0.002, TX, 0.179, Z), CREAM);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, r = TW / 2 + 0.0006;
    add(onFace(new THREE.CircleGeometry(0.0165, 14), a, r + 0.0008, 0.157, TX, Z), IRON);
    add(onFace(new THREE.CircleGeometry(0.0142, 14), a, r + 0.0014, 0.157, TX, Z), '#f7efd8', { glow: 0.6 });
    add(onFace(P.box(0.0018, 0.011, 0.0008), a, r + 0.0018, 0.157, TX, Z), IRON);
    add(onFace(P.box(0.0085, 0.0018, 0.0008, 0.0035, 0, 0), a, r + 0.0018, 0.1562, TX, Z), IRON);
  }
  add(new THREE.ConeGeometry(0.046, 0.022, 4).rotateY(Math.PI / 4).translate(TX, 0.197, Z), c.roof);
  add(new THREE.ConeGeometry(0.026, 0.05, 4).rotateY(Math.PI / 4).translate(TX, 0.2215, Z), c.roof, { grad: [0.9, 1.12, 0.197, 0.246] });
  add(P.cyl(0.0012, 0.0014, 0.018, 4, TX, 0.245, Z), IRON);
  add(P.oct(0.0034).translate(TX, 0.2545, Z), '#d8b45a');
  // Cobertura da plataforma: colunas de ferro com base e capitel, mãos-francesas e o lambrequim recortado na borda.
  for (const x of [-0.126, -0.042, 0.042, 0.126]) {
    add(lathe([[0.0052, 0.012], [0.0052, 0.018], [0.0026, 0.021], [0.0023, 0.066], [0.0046, 0.07], [0.0046, 0.073]], 7, x, 0.088), IRON, { soft: 40 });
    for (const s of [-1, 1]) add(P.strut([x, 0.056, 0.088], [x + s * 0.016, 0.0735, 0.088], 0.0018), IRON);
  }
  add(P.box(0.29, 0.005, 0.084).rotateX(0.11).translate(0, 0.0785, 0.066), c.roof, { grad: [0.88, 1.06, 0.07, 0.09] });
  add(P.box(0.292, 0.0035, 0.0025, 0, 0.0715, 0.1085), CREAM);
  for (let i = 0; i < 24; i++) add(new THREE.CircleGeometry(0.006, 3, -Math.PI / 2 - 0.0001, Math.PI * 2).scale(0.9, 0.9, 1).translate(-0.139 + i * 0.0121, 0.0705, 0.1099), CREAM);
  // Banco, malas e o carrinho de bagagem.
  add(P.box(0.03, 0.002, 0.008, 0.066, 0.0195, 0.036), PALE);
  add(P.box(0.03, 0.007, 0.0016, 0.066, 0.0225, 0.0322), PALE);
  for (const s of [-1, 1]) add(P.box(0.002, 0.008, 0.007, 0.066 + s * 0.012, 0.012, 0.036), IRON);
  for (const [x, z, w, h, col, y] of [[-0.09, 0.052, 0.018, 0.01, '#8a5a34', 0.012], [-0.088, 0.053, 0.013, 0.007, '#5f7a6a', 0.022], [-0.072, 0.056, 0.011, 0.0125, '#a8783f', 0.012]] as const) {
    add(block(w, h, 0.0095, 0.0012, x, y, z), col);
    add(P.box(0.0016, h + 0.0006, 0.0101, x + w * 0.24, y, z), CREAM);
  }
  return done();
}

/** Moinho d'água: embasamento de cantaria com cunhais, o andar de enxaimel em balanço, o guincho dos sacos na água-furtada e a calha sobre cavaletes. A porta olha para +x. */
export function watermillGeometry(P: Prims, c: OficioColors) {
  const { add, pane, done } = bench(P), W = 0.13, D = 0.12, F = Math.PI / 2;
  add(P.box(W, 0.06, D), c.stone, { grad: [0.78, 1.04, 0, 0.06] });
  // Cunhais e pedras soltas na face: a parede deixa de ser lisa.
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 4; i++) add(P.jitter(P.box(i % 2 ? 0.024 : 0.016, 0.0136, i % 2 ? 0.016 : 0.024, x * (W / 2 - (i % 2 ? 0.0105 : 0.0065)), i * 0.0148, z * (D / 2 - (i % 2 ? 0.0065 : 0.0105))), 0.0012, 20 + i), tone(c.stone, 1.08 + (i % 2) * 0.1));
  for (const [a, u, y, w] of [[0, -0.03, 0.012, 0.02], [0, 0.018, 0.03, 0.024], [0, -0.012, 0.042, 0.018], [Math.PI, 0.02, 0.014, 0.022], [Math.PI, -0.024, 0.034, 0.02], [F, -0.04, 0.034, 0.014], [-F, 0.02, 0.02, 0.022], [-F, -0.022, 0.038, 0.018]] as const) add(onFace(P.jitter(P.box(w, 0.01, 0.0032, u, 0, 0.0004), 0.0011, 31 + Math.round(u * 900)), a, a === F || a === -F ? W / 2 : D / 2, y), tone(c.stone, 0.86 + (Math.abs(u) * 900 % 5) * 0.06));
  // Andar de cima, 4 mm em balanço sobre a viga.
  add(P.box(W + 0.012, 0.007, D + 0.012, 0, 0.058), c.wood);
  add(P.box(W + 0.006, 0.066, D + 0.006, 0, 0.064), c.wall, { grad: [0.88, 1.06, 0.064, 0.13] });
  for (const [a, half, r] of [[0, W / 2, D / 2 + 0.003], [Math.PI, W / 2, D / 2 + 0.003], [F, D / 2, W / 2 + 0.003], [-F, D / 2, W / 2 + 0.003]] as const) {
    for (const s of [-1, 1]) {
      add(onFace(P.box(0.006, 0.066, 0.003, s * half, 0, 0), a, r, 0.064), c.wood);
      add(onFace(P.strut([s * (half - 0.002), 0.004, 0.0004], [s * (half - 0.024), 0.05, 0.0004], 0.0036), a, r, 0.064), c.wood);
    }
    add(onFace(P.box(half * 2, 0.005, 0.003, 0, 0, 0), a, r, 0.126), c.wood);
  }
  gabled(add, P, D + 0.036, 0.078, W + 0.026, 0.13, 0, 0, true, c.roof, c.wood);
  // Empenas: a janela do sótão de um lado; do outro (+x) a viga do guincho, a corda e o saco subindo.
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.0075, 8).rotateY(s * F).translate(s * (W / 2 + 0.0134), 0.162, 0), c.win, { glow: 1 });
  add(P.box(0.034, 0.005, 0.005, W / 2 + 0.022, 0.186, 0), c.wood);
  add(P.box(0.001, 0.056, 0.001, W / 2 + 0.034, 0.13, 0), PALE);
  add(lathe([[0.005, 0], [0.0078, 0.004], [0.007, 0.011], [0.0024, 0.0155], [0.0038, 0.0185], [0, 0.017]], 7, W / 2 + 0.034, 0).translate(0, 0.114, 0), '#dccba4', { soft: 60 });
  // Porta em arco com a soleira, e as janelas.
  add(P.box(0.012, 0.005, 0.034, W / 2 + 0.005, 0, 0), tone(c.stone, 1.14));
  add(onFace(P.box(0.027, 0.034, 0.003, 0, 0, 0), F, W / 2 + 0.001, 0.003), tone(c.stone, 1.2));
  add(onFace(new THREE.CircleGeometry(0.0135, 9, 0, Math.PI), F, W / 2 + 0.0026, 0.037), tone(c.stone, 1.2));
  add(onFace(P.box(0.02, 0.034, 0.0015, 0, 0, 0), F, W / 2 + 0.003, 0.004), c.door);
  add(onFace(new THREE.CircleGeometry(0.01, 9, 0, Math.PI), F, W / 2 + 0.0038, 0.038), c.door);
  for (const u of [-0.036, 0.036]) pane(F, W / 2 + 0.003, u, 0.08, 0.017, 0.022, c.win);
  for (const a of [0, Math.PI]) pane(a, D / 2 + 0.003, 0, 0.08, 0.02, 0.022, c.win);
  // A calha que leva a água à roda: fundo, duas abas e a água, sobre dois cavaletes.
  for (const s of [-1, 1]) add(P.box(0.082, 0.01, 0.0022, 0.108, 0.1, 0.044 + s * 0.0095), c.wood);
  add(P.box(0.082, 0.0025, 0.019, 0.108, 0.1, 0.044), c.wood);
  add(P.box(0.081, 0.004, 0.0168, 0.108, 0.1022, 0.044), '#7fb4c6');
  for (const s of [-1, 1]) add(P.strut([0.136, 0, 0.044 + s * 0.016], [0.136, 0.101, 0.044 + s * 0.005], 0.0036), c.wood);
  add(P.box(0.003, 0.003, 0.026, 0.136, 0.046, 0.044), c.wood);
  // Mós gastas encostadas na parede e dois sacos na porta.
  for (const [z, t] of [[-0.044, 0.24], [-0.05, 0.3]] as const) add(new THREE.TorusGeometry(0.0095, 0.0046, 5, 11).rotateY(F).rotateZ(t).translate(W / 2 + 0.009 + (t - 0.24) * 0.12, 0.0135, z), tone(c.stone, 1.18));
  return done();
}

/** Farol na ilhota: pedras empilhadas, a torre em faixas, a porta com degraus, os postigos em espiral, a varanda de ferro, a lanterna envidraçada e a cúpula. */
export function lighthouseGeometry(P: Prims, c: OficioColors) {
  const { add, done } = bench(P), top = 0.372;
  add(P.jitter(P.cyl(0.088, 0.122, 0.076, 11), 0.012, 11), c.stone, { grad: [0.66, 1.02, 0, 0.078] });
  // Blocos soltos em volta do pé, meio dentro d'água.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72 + 0.2, r = 0.106 + ((i * 7) % 4) * 0.007, s = 0.024 + ((i * 5) % 4) * 0.005;
    add(P.jitter(P.ico(s, 0), s * 0.3, 60 + i).scale(1.15, 0.8, 1).rotateY(a * 2).translate(Math.cos(a) * r, 0.022 + ((i * 3) % 3) * 0.009, Math.sin(a) * r), tone(c.stone, 0.88 + (i % 4) * 0.07), { grad: [0.62, 1.06, 0, 0.05] });
  }
  add(lathe([[0.064, 0.072], [0.064, 0.084], [0.056, 0.092]], 16), tone(c.stone, 1.12), { soft: 30 });
  const rad = (y: number) => 0.05 - 0.02 * Math.pow((y - 0.092) / (top - 0.092), 0.8);
  for (let i = 0; i < 5; i++) {
    const y = 0.092 + i * 0.056;
    add(lathe([[rad(y), y], [rad(y + 0.028), y + 0.028], [rad(y + 0.056), y + 0.056]], 18), i % 2 ? c.roof : '#f4efe6', { soft: 60, grad: [0.92, 1.05, y, y + 0.056] });
  }
  // Porta em arco com o alpendre de pedra e três degraus (frente em +z), e os postigos subindo em volta.
  add(P.box(0.026, 0.036, 0.014, 0, 0.088, 0.046), tone(c.stone, 1.2));
  add(P.box(0.017, 0.029, 0.002, 0, 0.09, 0.0535), c.door);
  for (let i = 0; i < 3; i++) add(P.box(0.03 - i * 0.002, 0.006, 0.01, 0, 0.0855 - i * 0.0075, 0.06 + i * 0.008), tone(c.stone, 1.1 + i * 0.04));
  for (const [a, y] of [[0.9, 0.165], [2.5, 0.215], [4.1, 0.265], [5.7, 0.315]] as const) {
    add(onFace(P.box(0.0125, 0.018, 0.004, 0, 0, 0), a, rad(y) - 0.0006, y), tone(c.stone, 1.25));
    add(onFace(P.box(0.008, 0.0125, 0.002, 0, 0.003, 0.002), a, rad(y), y), c.win, { glow: 1 });
  }
  // Varanda: a mísula, o piso e o guarda-corpo de ferro.
  add(lathe([[0.03, top - 0.012], [0.047, top], [0.05, top + 0.002], [0.05, top + 0.007], [0.03, top + 0.007]], 16), '#3a3634', { soft: 40 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; add(P.box(0.0016, 0.019, 0.0016, Math.cos(a) * 0.0475, top + 0.006, Math.sin(a) * 0.0475), IRON); }
  for (const y of [0.015, 0.025]) add(new THREE.TorusGeometry(0.0475, 0.0011, 3, 16).rotateX(Math.PI / 2).translate(0, top + y, 0), IRON);
  // Lanterna: a luz dentro dos montantes, a saia de ferro e a cúpula com a bola e o cata-vento.
  add(P.cyl(0.0265, 0.0265, 0.05, 10, 0, top + 0.008), '#fff2c0', { glow: 1 });
  for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * Math.PI * 2 + Math.PI / 10; add(P.box(0.0022, 0.05, 0.0022, Math.cos(a) * 0.0272, top + 0.008, Math.sin(a) * 0.0272), IRON); }
  for (const y of [0.007, 0.031, 0.056]) add(lathe([[0.0265, top + y], [0.0288, top + y + 0.001], [0.0265, top + y + 0.003]], 10), IRON);
  add(lathe([[0.026, top + 0.056], [0.037, top + 0.057], [0.036, top + 0.061], [0.0285, top + 0.074], [0.016, top + 0.086], [0.005, top + 0.092], [0.0048, top + 0.097], [0.0074, top + 0.101], [0.004, top + 0.107], [0, top + 0.109]], 14), c.roof, { soft: 44, grad: [0.84, 1.14, top + 0.056, top + 0.1] });
  add(P.cyl(0.0009, 0.0012, 0.022, 4, 0, top + 0.106), IRON);
  add(P.box(0.018, 0.0035, 0.0012, -0.001, top + 0.12, 0), '#d8b45a');
  return done();
}
