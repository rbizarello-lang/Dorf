import * as THREE from 'three/webgpu';
import type { Prims } from '../inverno';
import { bench, gabled, IRON, PALE, tone, type OficioColors } from '../oficios';
import { onFace, prism } from '../cidade';
import { block, lathe, loft, secY, tube, type V3 } from '../escultura';

// Os moinhos e as torres de época: `special:watermill` e `special:lighthouse` dos temas que os escolhem (`Theme.epoch`).
// Nos moinhos com roda, a calha vai para +x (a roda é outra peça, posta pelo jogo); a frente é +z.

type Kit = (P: Prims, c: OficioColors) => THREE.BufferGeometry;
type Col = THREE.ColorRepresentation;
type B = ReturnType<typeof bench>;
const Q = Math.PI / 2, WATER = '#6ea9bd', SNOW = '#eef3f7';

/** Quadrilátero horizontal de meias medidas `hw` × `hd` na altura `y`. */
const rect = (hw: number, hd: number, y: number, x = 0, z = 0): V3[] => [[x - hw, y, z - hd], [x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd]];
/** Tronco de pirâmide (ou telhado de quatro águas, com o topo virando cumeeira). */
const frustum = (hw0: number, hd0: number, y0: number, hw1: number, hd1: number, y1: number, x = 0, z = 0) => loft([rect(hw0, hd0, y0, x, z), rect(hw1, hd1, y1, x, z)]);

/** Fiadas de blocos de tons e larguras desencontrados sobre uma face: a junta aparece. */
function masonry(P: Prims, { add }: B, a: number, half: number, r: number, y0: number, y1: number, rows: number, n: number, col: Col, cx = 0, cz = 0, seed = 0) {
  const h = (y1 - y0) / rows;
  for (let j = 0; j < rows; j++) {
    let u = -half;
    for (let i = 0; u < half - 0.001; i++) {
      let w = ((half * 2) / n) * (i === 0 && j % 2 ? 0.55 : 0.85 + ((i * 7 + j * 3 + seed) % 4) * 0.1);
      if (half - u - w < (half / n) * 0.8) w = half - u;
      add(onFace(P.box(w - 0.0014, h - 0.0014, 0.0024, u + w / 2, 0, 0), a, r, y0 + j * h, cx, cz), tone(col, 0.9 + ((i * 5 + j * 3 + seed) % 5) * 0.055));
      u += w;
    }
  }
}

/** Tábuas verticais desencontradas sobre uma face. */
function boards(P: Prims, { add }: B, a: number, half: number, r: number, y: number, h: number, n: number, col: Col, cx = 0, cz = 0) {
  const w = (half * 2) / n;
  for (let i = 0; i < n; i++) add(onFace(P.box(w - 0.0013, h, 0.0022 + (i % 2) * 0.0008, -half + (i + 0.5) * w, 0, 0), a, r, y, cx, cz), tone(col, 0.84 + ((i * 5) % 4) * 0.1), { grad: [0.82, 1.08, y, y + h] });
}

/** Calha de `x0` a `x1`: fundo, abas, água e o cavalete na ponta. */
function flume(P: Prims, { add }: B, x0: number, x1: number, y: number, z: number, wood: Col, stone = false) {
  const len = x1 - x0, mx = (x0 + x1) / 2, t = stone ? 0.0046 : 0.0024, n = stone ? 4 : 1;
  for (let i = 0; i < n; i++) {
    const w = len / n, x = x0 + (i + 0.5) * w, col = tone(wood, stone ? 0.94 + (i % 3) * 0.08 : 1);
    add(P.box(w - (stone ? 0.0012 : 0), 0.0045, 0.022, x, y - 0.0035, z), col);
    for (const s of [-1, 1]) add(P.box(w - (stone ? 0.0012 : 0), 0.011, t, x, y, z + s * 0.0105), col);
  }
  add(P.box(len - 0.001, 0.004, 0.0176, mx, y + 0.002, z), WATER);
  const px = x1 - 0.012;
  if (stone) for (const k of [0, 1, 2, 3]) add(P.box(0.017 - k * 0.0012, y / 4 - 0.001, 0.02, mx + 0.016, (k * y) / 4, z), tone(wood, 0.86 + (k % 2) * 0.14));
  else {
    for (const s of [-1, 1]) add(P.strut([px, 0, z + s * 0.018], [px, y, z + s * 0.007], 0.004), wood);
    add(P.box(0.0034, 0.0034, 0.03, px, y * 0.46, z), wood);
  }
}

/** Saco de boca amarrada. */
const sack = ({ add }: B, x: number, z: number, s: number, col: Col = '#d8c49a', y = 0) => add(lathe([[0.0085 * s, 0], [0.0125 * s, 0.006 * s], [0.011 * s, 0.018 * s], [0.0036 * s, 0.0245 * s], [0.0062 * s, 0.03 * s], [0, 0.028 * s]], 7, x, z).translate(0, y, 0), col, { soft: 55, grad: [0.8, 1.08, y, y + 0.03 * s] });

/** Jarro de barro de boca aberta. */
function jar({ add }: B, x: number, z: number, s: number, col: Col) {
  add(lathe([[0.006 * s, 0], [0.0125 * s, 0.012 * s], [0.011 * s, 0.022 * s], [0.005 * s, 0.029 * s], [0.0072 * s, 0.035 * s]], 9, x, z), col, { soft: 60, grad: [0.78, 1.12, 0, 0.035 * s] });
  add(new THREE.CircleGeometry(0.0062 * s, 9).rotateX(-Q).translate(x, 0.0348 * s, z), '#4a2c1c');
}

/** Labaredas: línguas de fogo de alturas e tons diferentes. */
function flames(P: Prims, { add }: B, x: number, y: number, z: number, s: number, n = 6) {
  for (const [dx, dz, r, h, col] of [[0, 0, 0.016, 0.052, '#ff8a1e'], [0.011, 0.005, 0.01, 0.034, '#f2541b'], [-0.011, -0.003, 0.01, 0.038, '#f2541b'], [-0.003, 0.01, 0.008, 0.026, '#ffd23a'], [0.004, -0.01, 0.009, 0.03, '#ffb12a'], [0.002, 0.004, 0.009, 0.062, '#ffd23a']].slice(6 - n) as [number, number, number, number, string][]) {
    add(P.jitter(lathe([[r * s * 0.55, 0], [r * s, h * s * 0.26], [r * s * 0.55, h * s * 0.58], [0, h * s]], 6, x + dx * s, z + dz * s), 0.004 * s, 7 + Math.round(h * 1000)).translate(0, y, 0), col, { glow: 1 });
  }
}

/** Porta em arco com a moldura de pedra, na face `a`. */
function archDoor(P: Prims, { add }: B, a: number, r: number, y: number, w: number, h: number, frame: Col, door: Col, cx = 0, cz = 0, u = 0) {
  add(onFace(P.box(w + 0.009, h, 0.004, u, 0, 0), a, r, y, cx, cz), frame);
  add(onFace(new THREE.CircleGeometry(w / 2 + 0.0045, 10, 0, Math.PI).translate(u, h, 0.0021), a, r, y, cx, cz), frame);
  add(onFace(P.box(w, h, 0.002, u, 0, 0), a, r + 0.0022, y, cx, cz), door);
  add(onFace(new THREE.CircleGeometry(w / 2, 10, 0, Math.PI).translate(u, h, 0.0034), a, r, y, cx, cz), door);
}

/** Janela pequena em arco, acesa (folhas rentes umas às outras: barata). */
function archWin(P: Prims, { add }: B, a: number, r: number, y: number, w: number, h: number, frame: Col, win: Col, cx = 0, cz = 0, u = 0) {
  const fr = w / 2 + 0.0038;
  add(onFace(P.box(w + 0.0076, h, 0.004, u, 0, 0), a, r, y, cx, cz), frame);
  add(onFace(new THREE.CircleGeometry(fr, 7, 0, Math.PI).translate(u, h, 0.0021), a, r, y, cx, cz), frame);
  add(onFace(new THREE.PlaneGeometry(w, h).translate(u, h / 2, 0.0031), a, r, y, cx, cz), win, { glow: 1 });
  add(onFace(new THREE.CircleGeometry(w / 2, 7, 0, Math.PI).translate(u, h, 0.0034), a, r, y, cx, cz), win, { glow: 1 });
  add(onFace(P.box(w + 0.012, 0.003, 0.007, u, 0, 0), a, r + 0.001, y - 0.003, cx, cz), frame);
}

// ---------------------------------------------------------------- Holanda: wipmolen

const wipmolen: Kit = (P, c) => {
  const b = bench(P), { add, pane, done } = b, thatch = '#a98d55', tar = '#3d5a45', white = '#f1ead8';
  // Pé de tijolo e a saia de colmo em camadas: cada fiada sobra um pouco sobre a de baixo.
  add(block(0.152, 0.012, 0.152, 0.002), '#9a4f38');
  const half = (y: number) => 0.075 - (y - 0.012) * 0.36;
  for (let i = 0; i < 5; i++) {
    const y = 0.012 + i * 0.024, k = half(y) + 0.0035, t = half(y + 0.024) - 0.0006;
    add(frustum(k, k, y, t, t, y + 0.0245), tone(thatch, 0.9 + (i % 2) * 0.12), { grad: [0.74, 1.12, y, y + 0.024] });
  }
  // Talos soltos descendo as águas: tiram a cara de degrau liso.
  for (const a of [0, Math.PI, Q, -Q]) for (let i = 0; i < 9; i++) {
    const u = -0.8 + i * 0.2, y0 = 0.014 + ((i * 3) % 5) * 0.022, y1 = Math.min(0.13, y0 + 0.028);
    add(P.strut([u * half(y0), y0, half(y0) + 0.0022], [u * half(y1), y1, half(y1) + 0.0022], 0.0024).rotateY(a), tone(thatch, i % 2 ? 0.7 : 1.3));
  }
  // Porta com a empena, e a janelinha do lado.
  add(P.box(0.03, 0.044, 0.02, 0, 0.012, 0.066), white);
  add(P.box(0.022, 0.038, 0.002, 0, 0.012, 0.0766), tar);
  add(prism(0.04, 0.016, 0.028, 0.056, 0, 0.066), '#8a3f2e');
  add(onFace(P.box(0.02, 0.02, 0.016, 0, 0, 0), -Q, 0.057, 0.04), white);
  add(onFace(P.box(0.013, 0.013, 0.002, 0, 0.0035, 0), -Q, 0.0656, 0.04), c.win, { glow: 1 });
  // O pescoço (koker) e o colar de madeira.
  add(P.box(0.056, 0.008, 0.056, 0, 0.132), c.wood);
  add(P.box(0.024, 0.022, 0.024, 0, 0.14), '#6a5038');
  // A caixa que gira: tábuas verdes, cunhais brancos e o telhado de duas águas com a cumeeira em z.
  const Y = 0.162, H = 0.064, W = 0.033, D = 0.029;
  add(P.box(W * 2 + 0.008, 0.006, D * 2 + 0.008, 0, Y - 0.006), c.wood);
  add(P.box(W * 2, H, D * 2, 0, Y), tone(tar, 0.8));
  for (const [a, h2, r] of [[0, W, D], [Math.PI, W, D], [Q, D, W], [-Q, D, W]] as const) boards(P, b, a, h2, r, Y, H, 6, tar);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.006, H, 0.006, x * W, Y, z * D), white);
  gabled(add, P, W * 2 + 0.014, 0.036, D * 2 + 0.014, Y + H, 0, 0, false, '#7a4434', white);
  pane(-Q, W + 0.0035, 0, Y + 0.022, 0.016, 0.018, c.win);
  // Cauda (staart) e a escada, atrás.
  add(P.strut([0, Y + 0.012, -D], [0, 0.006, -0.135], 0.0065), c.wood);
  for (const s of [-1, 1]) {
    add(P.strut([s * 0.014, Y, -D - 0.004], [s * 0.014, 0.002, -0.118], 0.0042), white);
    add(P.strut([s * 0.028, Y + 0.008, -D], [0, 0.04, -0.113], 0.003), c.wood);
  }
  for (let i = 1; i < 9; i++) { const t = i / 9; add(P.box(0.03, 0.0028, 0.006, 0, Y + (0.002 - Y) * t, -D - 0.004 + (-0.118 + D + 0.004) * t), PALE); }
  // Quatro pás em X: a vara, a treliça de um lado só e o pano enrolado em metade dela.
  const HY = 0.205, HZ = D + 0.02;
  add(P.cyl(0.006, 0.0075, 0.03, 7).rotateX(Q).translate(0, HY, D - 0.002), c.wood);
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Q, z = HZ + 0.004 + (k % 2) * 0.0035;
    const put = (g: THREE.BufferGeometry) => g.rotateZ(a).translate(0, HY, z);
    add(put(P.box(0.0055, 0.132, 0.004, 0, 0)), '#6a4a32');
    add(put(P.box(0.0022, 0.104, 0.0022, 0.03, 0.027)), white);
    add(put(P.box(0.0016, 0.104, 0.0016, 0.0165, 0.027)), white);
    for (let i = 0; i < 9; i++) add(put(P.box(0.03, 0.0019, 0.0019, 0.0153, 0.027 + i * 0.01275)), white);
    add(put(P.box(0.022, 0.092, 0.0012, 0.0175, 0.033).translate(0, 0, -0.0016)), '#e9d9b4', { grad: [0.9, 1.08, HY - 0.1, HY + 0.1] });
  }
  add(P.cyl(0.006, 0.006, 0.008, 8).rotateX(Q).translate(0, HY, HZ + 0.012), '#b8432f');
  // O canal baixo que leva a água à roda de pás (+x), e um tamanco de ferramentas: balde e saco.
  for (const s of [-1, 1]) add(P.box(0.052, 0.012, 0.004, 0.1, 0, s * 0.013), '#8a5440');
  add(P.box(0.052, 0.005, 0.022, 0.1, 0, 0), WATER);
  add(P.cyl(0.0085, 0.007, 0.014, 8, 0.062, 0, 0.068), '#7a5638');
  sack(b, -0.052, 0.088, 0.8);
  return done();
};

// ---------------------------------------------------------------- Egito: shaduf duplo

const shadufs: Kit = (P) => {
  const b = bench(P), { add, done } = b, mud = '#b08a58', wood = '#6a4a2a', rope = '#e0cfa0';
  const brickRim = (x0: number, x1: number, z0: number, z1: number) => {
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]] as const) {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.019));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, w = len / n - 0.0012;
        add(P.jitter(P.box(ax === bx ? 0.01 : w, 0.016 + (i % 3) * 0.001, ax === bx ? w : 0.01, ax + (bx - ax) * t, 0, az + (bz - az) * t), 0.0014, 5 + i), tone(mud, 0.9 + ((i * 3) % 4) * 0.07));
      }
    }
    add(P.box(x1 - x0 - 0.008, 0.011, z1 - z0 - 0.008, (x0 + x1) / 2, 0, (z0 + z1) / 2), WATER);
  };
  // Tanque na beira (+x) e o canal de adobe que leva a água para a frente e para os campos.
  brickRim(0.046, 0.12, -0.064, 0.04);
  brickRim(-0.11, 0.05, 0.062, 0.09);
  brickRim(0.048, 0.078, 0.04, 0.064);
  // Os dois pilares de adobe, com forquilha e travessa; um mais atrás.
  for (const [x, z, up, i] of [[-0.022, -0.038, 1, 0], [-0.005, 0.028, -1, 1]] as const) {
    const PY = 0.108;
    add(block(0.046, 0.01, 0.04, 0.002, x, 0, z), tone(mud, 0.8));
    add(frustum(0.019, 0.016, 0.01, 0.012, 0.011, PY, x, z), tone(mud, 1.04), { grad: [0.76, 1.12, 0, PY] });
    for (let k = 1; k < 6; k++) { const y = 0.01 + k * 0.0165, hw = 0.019 - 0.007 * ((y - 0.01) / (PY - 0.01)); add(P.box(hw * 2 + 0.001, 0.0014, hw * 1.72 + 0.001, x, y, z), tone(mud, 0.7)); }
    for (const s of [-1, 1]) add(P.strut([x, PY - 0.006, z + s * 0.007], [x, PY + 0.022, z + s * 0.01], 0.0045), wood);
    add(P.box(0.006, 0.005, 0.03, x, PY + 0.008, z), wood);
    // A vara longa: a ponta do balde (+x) alta numa e baixa na outra.
    const pivot = PY + 0.014, slope = up * 0.42;
    const tip: V3 = [x + 0.108, pivot + 0.108 * slope, z], butt: V3 = [x - 0.07, pivot - 0.07 * slope, z];
    add(tube([butt, [x, pivot, z], tip], 0.0055, 0.0028, 6), tone(wood, 1.2 - i * 0.1));
    // Contrapeso de barro amarrado na ponta de trás.
    add(P.jitter(P.ico(0.022, 1), 0.0075, 3 + i).scale(1.15, 0.9, 0.95).translate(butt[0], butt[1], butt[2]), tone('#7c6248', 1 + i * 0.1), { soft: 25 });
    // A amarra em cruz que prende o barro à vara.
    for (const s of [-1, 1]) add(P.strut([butt[0] - s * 0.012, butt[1] - 0.02, z + 0.019], [butt[0] + s * 0.012, butt[1] + 0.02, z + 0.019], 0.0022), rope);
    // Haste com a corda e o balde de couro.
    const by = up > 0 ? 0.074 : 0.018;
    add(P.box(0.0019, tip[1] - by - 0.022, 0.0019, tip[0], by + 0.022, z), rope);
    for (const s of [-1, 1]) add(P.strut([tip[0] + s * 0.011, by + 0.011, z], [tip[0], by + 0.024, z], 0.0012), rope);
    add(lathe([[0.0035, by - 0.01], [0.012, by - 0.004], [0.0135, by + 0.006], [0.0115, by + 0.012]], 9, tip[0], z), '#7a4526', { soft: 55 });
    add(new THREE.CircleGeometry(0.0112, 9).rotateX(-Q).translate(tip[0], by + 0.0105, z), WATER);
  }
  // Jarros de água e um cesto.
  jar(b, -0.076, 0.03, 1.25, '#b5633a');
  jar(b, -0.055, 0.045, 0.95, '#c47a48');
  jar(b, -0.092, 0.047, 0.8, '#a4542e');
  add(lathe([[0.01, 0], [0.016, 0.014], [0.0175, 0.016]], 9, -0.078, -0.035), '#c9a45c', { grad: [0.8, 1.1, 0, 0.016] });
  return done();
};

// ---------------------------------------------------------------- Japão: suisha-goya

const suisha: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, cedar = '#57402f', straw = '#b89c60', X = -0.014, W = 0.062, D = 0.052;
  // Base de pedras arredondadas.
  add(P.box(W * 2 - 0.004, 0.03, D * 2 - 0.004, X, 0), '#6f716a');
  for (const [a, half, r] of [[0, W, D], [Math.PI, W, D], [Q, D, W], [-Q, D, W]] as const) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < (a === Math.PI ? 0 : 5); i++) {
      const w = (half * 2) / 5;
      add(onFace(P.jitter(P.ico(0.01, 0), 0.0024, i + j * 9 + Math.round(a * 3)).scale(w / 0.0188, 0.82, 0.55).translate(-half + (i + 0.5) * w, 0.008 + j * 0.0148, 0), a, r - 0.001, 0, X), tone('#96988c', 0.84 + ((i * 3 + j) % 4) * 0.09));
    }
  }
  add(P.box(W * 2 + 0.008, 0.006, D * 2 + 0.008, X, 0.03), '#3a2a20');
  add(P.box(W * 2 - 0.002, 0.056, D * 2 - 0.002, X, 0.036), tone(cedar, 0.7));
  for (const [a, half, r] of [[0, W, D], [Math.PI, W, D], [Q, D, W], [-Q, D, W]] as const) {
    boards(P, b, a, half, r - 0.001, 0.036, 0.054, a % Math.PI ? 7 : 9, cedar, X);
    add(onFace(P.box(half * 2 + 0.003, 0.004, 0.004, 0, 0, 0), a, r + 0.001, 0.07, X), '#3a2a20');
    for (const s of [-1, 1]) add(onFace(P.box(0.006, 0.056, 0.005, s * half, 0, 0), a, r, 0.036, X), '#3a2a20');
  }
  // Porta de correr aberta, o degrau de pedra e a janela de ripas.
  add(P.box(0.034, 0.046, 0.003, X - 0.018, 0.036, D + 0.002), '#2a1c14');
  add(P.box(0.02, 0.044, 0.0025, X - 0.005, 0.036, D + 0.0038), '#8a6a48');
  for (let i = 0; i < 3; i++) add(P.box(0.0012, 0.044, 0.001, X - 0.011 + i * 0.006, 0.036, D + 0.0055), '#4a3424');
  add(P.jitter(block(0.042, 0.016, 0.018, 0.004, X - 0.014, 0, D + 0.012), 0.0015, 4), '#8e9086');
  add(P.box(0.028, 0.024, 0.002, X + 0.033, 0.05, D + 0.002), c.win, { glow: 1 });
  for (let i = 0; i < 6; i++) add(P.box(0.0022, 0.028, 0.0025, X + 0.019 + i * 0.0056, 0.048, D + 0.0035), '#3a2a20');
  // Telhado de colmo grosso, de quatro águas: a borda cortada reta, as fiadas e a cumeeira amarrada.
  const Y = 0.088;
  add(frustum(W + 0.022, D + 0.026, Y, W + 0.025, D + 0.029, Y + 0.014, X), tone(straw, 0.72));
  const at = (t: number) => [W + 0.025 - (W + 0.025 - 0.034) * t, (D + 0.029) * (1 - t) + 0.008 * t, Y + 0.014 + 0.086 * t] as const;
  for (let i = 0; i < 4; i++) {
    const [w0, d0, y0] = at(i / 4), [w1, d1, y1] = at((i + 1) / 4);
    add(frustum(w0 + 0.0022, d0 + 0.0022, y0, w1, d1, y1 + 0.0006, X), tone(straw, 0.92 + (i % 2) * 0.1), { grad: [0.82, 1.1, y0, y1] });
  }
  add(tube([[X - 0.042, Y + 0.103, 0], [X + 0.042, Y + 0.103, 0]], 0.0095, 0.0095, 8), '#6f5a36', { soft: 60 });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add(P.strut([X - 0.03 + i * 0.02, Y + 0.119, -s * 0.005], [X - 0.03 + i * 0.02, Y + 0.093, s * 0.017], 0.0036), '#3a2a20');
  // Calha de tronco sobre forquilha.
  flume(P, b, X + W, 0.152, 0.068, 0.022, '#8a6444');
  // Tawara: os fardos de arroz de palha, deitados, com as amarras.
  for (const [x, y, z] of [[0.024, 0.0125, 0.072], [0.024, 0.0125, 0.097], [0.024, 0.033, 0.0845]] as const) {
    add(tube([[x - 0.019, y, z], [x - 0.008, y, z], [x + 0.008, y, z], [x + 0.019, y, z]], 0.0122, 0.0122, 9, [false, false]), '#d2b368', { soft: 60 });
    for (const s of [-1, 1]) {
      add(new THREE.CircleGeometry(0.0122, 9).rotateY(s * Q).translate(x + s * 0.019, y, z), '#e4cc8a');
      add(new THREE.CircleGeometry(0.0045, 7).rotateY(s * Q).translate(x + s * 0.0193, y, z), '#9a7c3c');
      add(tube([[x + s * 0.009 - 0.0018, y, z], [x + s * 0.009 + 0.0018, y, z]], 0.013, 0.013, 9, [false, false]), '#7a5a2a', { soft: 60 });
    }
  }
  // Balde de aduelas e a peneira encostada.
  add(P.cyl(0.011, 0.0092, 0.017, 10, -0.082, 0, 0.066), '#a8804e');
  add(new THREE.TorusGeometry(0.0108, 0.0012, 3, 10).rotateX(Q).translate(-0.082, 0.012, 0.066), IRON);
  return done();
};

// ---------------------------------------------------------------- Brasil: moinho de fubá com monjolo

const fuba: Kit = (P) => {
  const b = bench(P), { add, pane, done } = b, cal = '#fbf6ea', blue = '#2c6aa6', tile = '#bf5c36', stone = '#a89280', wood = '#7a5232';
  const X = -0.022, Z = -0.028, W = 0.06, D = 0.05;
  add(P.box(W * 2, 0.036, D * 2, X, 0, Z), tone(stone, 0.6));
  for (const [a, half, r] of [[0, W, D], [Math.PI, W, D], [Q, D, W], [-Q, D, W]] as const) masonry(P, b, a, half, r, 0, 0.036, 3, 4, stone, X, Z, Math.round(a * 2) + 4);
  add(P.box(W * 2 - 0.004, 0.07, D * 2 - 0.004, X, 0.036, Z), cal, { grad: [0.9, 1.04, 0.036, 0.106] });
  // Esteios, baldrame e frechal azuis.
  for (const [a, half, r] of [[0, W, D], [Math.PI, W, D], [Q, D, W], [-Q, D, W]] as const) {
    for (const s of [-1, 1]) add(onFace(P.box(0.008, 0.07, 0.006, s * (half - 0.002), 0, 0), a, r - 0.002, 0.036, X, Z), blue);
    for (const y of [0.036, 0.1]) add(onFace(P.box(half * 2 + 0.002, 0.006, 0.005, 0, 0, 0), a, r - 0.002, y, X, Z), blue);
  }
  // Porta de tábuas azuis, degrau, e a janela de folha aberta.
  add(P.box(0.033, 0.056, 0.003, X - 0.022, 0.036, Z + D - 0.001), blue);
  for (const s of [-1, 1]) add(P.box(0.0118, 0.051, 0.002, X - 0.022 + s * 0.0065, 0.037, Z + D + 0.0012), '#3f82bd');
  for (let i = 0; i < 2; i++) add(P.box(0.038 + i * 0.006, 0.012, 0.01, X - 0.022, 0.012 - i * 0.012, Z + D + 0.006 + i * 0.008), tone(stone, 1.15 + i * 0.05));
  pane(0, D - 0.0005, X + 0.027, 0.058, 0.022, 0.026, '#ffd98a', 0, Z);
  for (const s of [-1, 1]) add(P.box(0.01, 0.028, 0.002, X + 0.027 + s * 0.02, 0.057, Z + D), blue);
  pane(-Q, W - 0.0005, 0, 0.058, 0.02, 0.024, '#ffd98a', X, Z);
  // Telhado de duas águas de capa e canal: os canudos descendo as águas e o beiral.
  const Y = 0.108, H = 0.052, hw = W + 0.018, hd = D + 0.022;
  add(prism(D * 2 - 0.004, H - 0.01, W * 2 - 0.004, 0.106, X, Z, true), cal);
  add(prism(hd * 2, H, hw * 2, Y, X, Z, true), tone(tile, 0.72));
  for (let i = 0; i < 10; i++) {
    const x = X - hw + 0.006 + i * ((hw * 2 - 0.012) / 9);
    for (const s of [-1, 1]) add(tube([[x, Y + 0.001, Z + s * (hd + 0.002)], [x, Y + H + 0.001, Z]], 0.0042, 0.0042, 5, [true, false]), tone(tile, 0.94 + ((i * 3) % 4) * 0.08), { soft: 60 });
  }
  add(tube([[X - hw, Y + H + 0.003, Z], [X + hw, Y + H + 0.003, Z]], 0.0058, 0.0058, 6), tone(tile, 0.9), { soft: 60 });
  // Calha que leva a água à roda (+x).
  flume(P, b, X + W, 0.14, 0.08, Z + 0.016, wood);
  // O monjolo, à frente: a trave de tronco na forquilha, o cocho que enche de água (+x) e a mão que desce no pilão (-x).
  const MZ = 0.072, PIV = 0.046;
  for (const s of [-1, 1]) {
    add(P.box(0.009, PIV + 0.012, 0.007, 0.004, 0, MZ + s * 0.012), tone(wood, 0.85));
    add(P.box(0.018, 0.006, 0.012, 0.004, 0, MZ + s * 0.012), stone);
  }
  add(P.cyl(0.0032, 0.0032, 0.038, 6).rotateX(Q).translate(0.004, PIV, MZ), '#4a3224');
  const A: V3 = [-0.074, 0.064, MZ], B2: V3 = [0.062, 0.033, MZ];
  add(tube([A, B2], 0.0085, 0.01, 8), '#8a5e38', { soft: 60 });
  for (const [p, s] of [[A, -1], [B2, 1]] as const) add(new THREE.CircleGeometry(p === A ? 0.0085 : 0.01, 8).rotateY(s * Q).translate(p[0] + s * 0.0003, p[1], p[2]), PALE);
  // Cocho escavado na ponta.
  add(P.box(0.04, 0.005, 0.03, 0.074, 0.02, MZ), '#8a5e38');
  for (const s of [-1, 1]) add(P.box(0.04, 0.018, 0.005, 0.074, 0.024, MZ + s * 0.0125), tone(wood, 1.15));
  for (const x of [0.056, 0.092]) add(P.box(0.005, 0.018, 0.022, x, 0.024, MZ), tone(wood, 1.02));
  add(P.box(0.03, 0.004, 0.02, 0.074, 0.034, MZ), WATER);
  // Bica que enche o cocho.
  add(P.strut([0.082, 0.078, Z + 0.022], [0.078, 0.062, MZ], 0.008), wood);
  add(P.strut([0.082, 0.083, Z + 0.022], [0.078, 0.067, MZ], 0.004), WATER);
  add(P.box(0.0035, 0.028, 0.0035, 0.078, 0.036, MZ), '#b8dbe6');
  // A mão do pilão e o pilão de tronco, com o fubá dentro.
  add(P.cyl(0.0058, 0.0068, 0.046, 7, -0.072, 0.024, MZ), '#9a6c42');
  add(lathe([[0.017, 0], [0.0125, 0.012], [0.0175, 0.03], [0.0182, 0.034]], 10, -0.072, MZ), '#80532f', { soft: 40, grad: [0.8, 1.15, 0, 0.034] });
  add(new THREE.CircleGeometry(0.0156, 10).rotateX(-Q).translate(-0.072, 0.0342, MZ), '#f0c650');
  // Sacos de fubá e um balaio de milho.
  sack(b, -0.098, 0.028, 1.1, '#e2d3ac'); sack(b, -0.092, 0.006, 0.9, '#d4c096');
  add(lathe([[0.01, 0], [0.0145, 0.012], [0.0155, 0.014]], 9, -0.03, 0.04), '#b9924e');
  for (let i = 0; i < 5; i++) add(P.jitter(P.ico(0.006, 0), 0.001, i).scale(1.5, 0.8, 0.8).rotateY(i * 1.3).translate(-0.03 + Math.cos(i * 1.26) * 0.006, 0.016, 0.04 + Math.sin(i * 1.26) * 0.006), '#f2c23c');
  return done();
};

// ---------------------------------------------------------------- Noruega: naust

const naust: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, red = '#9c3f2e', white = '#e8e0d0', turf = '#66704a', X = -0.03, Z = -0.014, W = 0.056, D = 0.066, H = 0.062;
  // Sapatas de pedra.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) add(P.jitter(P.box(0.018, 0.014, 0.021, X + s * (W - 0.004), 0, Z - D + 0.012 + i * 0.0225), 0.004, i + 2), tone(c.stone, 0.86 + (i % 3) * 0.1));
  // Laterais e fundo de tábuas; a frente é o vão da porta, escuro por dentro.
  for (const s of [-1, 1]) {
    add(P.box(0.004, H, D * 2, X + s * (W - 0.002), 0.012, Z), tone(red, 0.7));
    boards(P, b, s * Q, D, W, 0.012, H, 10, red, X, Z);
    add(P.box(0.014, H, 0.005, X + s * (W - 0.007), 0.012, Z + D), red, { grad: [0.82, 1.08, 0.012, 0.074] });
    add(P.box(0.006, H + 0.002, 0.007, X + s * W, 0.012, Z + D), white);
    add(P.box(0.006, H + 0.002, 0.007, X + s * W, 0.012, Z - D), white);
  }
  add(P.box(W * 2, H, 0.004, X, 0.012, Z - D), tone(red, 0.7));
  boards(P, b, Math.PI, W, D - 0.001, 0.012, H, 5, red, X, Z);
  add(P.box((W - 0.012) * 2, H - 0.006, 0.002, X, 0.012, Z - D + 0.02), '#221a18');
  add(P.box((W - 0.012) * 2, 0.002, D * 2 - 0.01, X, 0.012, Z), '#4a382a');
  add(P.box(W * 2 - 0.02, 0.008, 0.007, X, H + 0.006, Z + D), white);
  // As folhas da porta escancaradas, com o Z pregado.
  for (const s of [-1, 1]) {
    const put = (g: THREE.BufferGeometry) => g.translate(s * 0.02, 0, 0).rotateY(s * 0.55).translate(X + s * (W - 0.012), 0, Z + D + 0.004);
    add(put(P.box(0.04, H - 0.008, 0.004, 0, 0.012)), tone(red, 1.12));
    for (const y of [0.02, 0.056]) add(put(P.box(0.036, 0.005, 0.0015, 0, y, 0.003)), white);
    add(put(P.strut([-0.016, 0.024, 0.003], [0.016, 0.056, 0.003], 0.0032)), white);
  }
  // Empenas de tábua, telhado de turfa (a barra verde no beiral) e a neve por cima.
  const Y = H + 0.012, RH = 0.056, RW = W * 2 + 0.028, L = D * 2 + 0.022;
  for (const s of [-1, 1]) add(prism(W * 2, RH - 0.01, 0.005, Y, X, Z + s * D), red);
  add(prism(RW, RH, L - 0.02, Y - 0.001, X, Z), '#3a2e24');
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) add(P.strut([X + s * (RW / 2), Y - 0.002, Z + e * (L / 2 - 0.008)], [X, Y + RH, Z + e * (L / 2 - 0.008)], 0.0065), white);
    const slope = (t: number, out: number): [number, number] => [X + s * ((RW / 2) * (1 - t) + out), Y + RH * t + out];
    const band = (t0: number, t1: number, out: number, col: Col, seed: number) => {
      const [x0, y0] = slope(t0, out), [x1, y1] = slope(t1, out), N = 5;
      const g = loft(Array.from({ length: N + 1 }, (_, i): V3[] => {
        const z = Z - L / 2 + 0.01 + (i / N) * (L - 0.02), k = ((i * 7 + seed) % 4) * 0.0035;
        return [[x0 + s * k * 0.6, y0 - k * 0.5, z], [x1, y1, z], [x1 - s * 0.005, y1 - 0.005, z], [x0 - s * 0.005, y0 - 0.005, z]];
      }));
      add(g, col);
    };
    band(-0.05, 0.55, 0.006, turf, 1);
    band(0.44, 1.02, 0.01, SNOW, 2);
  }
  add(tube([[X, Y + RH + 0.008, Z - L / 2 + 0.012], [X, Y + RH + 0.008, Z + L / 2 - 0.012]], 0.007, 0.007, 5), SNOW, { soft: 60 });
  for (let i = 0; i < 7; i++) add(new THREE.ConeGeometry(0.003, 0.012, 4).translate(X - RW / 2 + 0.001 + (i % 2) * 0.004, Y + 0.008, Z - D + 0.01 + i * 0.019), '#8a8a52');
  // O barco clinker com a proa alta saindo pela porta.
  const hull = (z: number, hw: number, y0: number, y1: number): V3[] => [[X - hw, y1, z], [X - hw * 0.75, (y0 + y1) / 2, z], [X, y0, z], [X + hw * 0.75, (y0 + y1) / 2, z], [X + hw, y1, z]];
  const st: [number, number, number, number][] = [[Z + 0.0, 0.03, 0.014, 0.038], [Z + 0.045, 0.031, 0.014, 0.038], [Z + 0.085, 0.024, 0.017, 0.044], [Z + 0.112, 0.011, 0.028, 0.055], [Z + 0.124, 0.0012, 0.045, 0.066]];
  add(loft(st.map((s) => hull(...s)), [true, false]), '#8a5c36', { grad: [0.72, 1.12, 0.012, 0.058] });
  for (let i = 0; i + 1 < st.length; i++) for (const s of [-1, 1]) {
    const [z0, w0, , t0] = st[i], [z1, w1, , t1] = st[i + 1];
    add(P.strut([X + s * (w0 + 0.001), t0, z0], [X + s * (w1 + 0.001), t1, z1], 0.0042), '#d8b45a');
  }
  add(tube([[X, 0.038, Z + 0.112], [X, 0.064, Z + 0.124], [X, 0.086, Z + 0.128], [X, 0.095, Z + 0.12]], 0.0038, 0.0022, 6), '#5a3822');
  for (const z of [Z + 0.02, Z + 0.06]) add(P.box(0.054, 0.003, 0.008, X, 0.032, z), PALE);
  // Rolos de madeira sob a quilha.
  for (const z of [Z + 0.08, Z + 0.104]) add(P.cyl(0.0055, 0.0055, 0.046, 7).rotateZ(Q).translate(X + 0.023, 0.0095, z), '#8a6a48');
  // Varal em A com o bacalhau pendurado pela cauda.
  const RX = 0.078, TOP = 0.092, pole = '#7a5c3e';
  for (const z of [-0.06, 0.05]) {
    for (const s of [-1, 1]) add(P.strut([RX + s * 0.03, 0, z], [RX - s * 0.005, TOP + 0.009, z], 0.0048), pole);
    add(P.box(0.038, 0.0035, 0.0035, RX, 0.048, z), pole);
  }
  const fish = (x: number, y: number, z: number, l: number, col: Col, k: number) => {
    const sec = (dy: number, w: number, t: number): V3[] => [[-w, dy, 0], [0, dy, t], [w, dy, 0], [0, dy, -t]];
    add(loft([sec(0, 0.0046, 0.0008), sec(-l * 0.18, 0.0018, 0.0014), sec(-l * 0.6, 0.0068, 0.0032), sec(-l, 0.0012, 0.001)]).rotateY(k).translate(x, y, z), col);
  };
  for (const [dx, y] of [[0, TOP], [-0.017, 0.049], [0.017, 0.049]] as const) {
    add(P.strut([RX + dx, y, -0.07], [RX + dx, y, 0.06], 0.004), pole);
    const n = dx ? 5 : 6;
    for (let i = 0; i < n; i++) fish(RX + dx, y - 0.001, -0.052 + (i / (n - 1)) * 0.094, (dx ? 0.028 : 0.036) + ((i * 2) % 3) * 0.003, ['#d9cba8', '#c4b490', '#e6dbbc'][i % 3], 0.9 + ((i * 5) % 3) * 0.35);
  }
  // Barril e um monte de neve.
  add(lathe([[0.01, 0], [0.013, 0.014], [0.01, 0.028]], 9, X + W + 0.016, Z + D - 0.004), '#7a5434', { soft: 40 });
  add(new THREE.TorusGeometry(0.0124, 0.0012, 3, 9).rotateX(Q).translate(X + W + 0.016, 0.019, Z + D - 0.004), IRON);
  for (const [x, z, s] of [[X - W - 0.008, Z + 0.02, 1.2], [X - W - 0.004, Z - 0.05, 1], [RX + 0.006, -0.058, 0.9]] as const) add(P.jitter(P.ico(0.014 * s, 0), 0.002, 9).scale(1.1, 0.42, 1.4).translate(x, 0.003, z), SNOW, { soft: 80 });
  // A porta e a proa (+z daqui) olham para o rio, que fica em +x no lugar do moinho.
  return done().rotateY(Q);
};

// ---------------------------------------------------------------- Nova Inglaterra: moinho de tábuas vermelhas

const redMill: Kit = (P, c) => {
  const b = bench(P), { add, pane, done } = b, red = '#a53a30', white = '#f4efe4', shingle = '#6d6259', stone = '#938c82';
  const X = -0.01, W = 0.066, D = 0.05, Y0 = 0.04, Y1 = 0.134;
  add(P.box(W * 2, Y0, D * 2, X, 0), tone(stone, 0.55));
  for (const [a, half, r] of [[0, W, D], [Q, D, W], [-Q, D, W]] as const) masonry(P, b, a, half, r + 0.001, 0, Y0, 3, 4, stone, X, 0, Math.round(a * 2) + 4);
  add(P.box(W * 2 - 0.002, Y1 - Y0, D * 2 - 0.002, X, Y0), tone(red, 0.82));
  // Tábuas deitadas, sobrepostas (cada uma um tom).
  for (let i = 0; i < 9; i++) { const y = Y0 + i * ((Y1 - Y0) / 9); add(P.box(W * 2 + 0.0012, (Y1 - Y0) / 9 - 0.0018, D * 2 + 0.0012, X, y), tone(red, 0.94 + (i % 3) * 0.06)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.007, Y1 - Y0, 0.007, X + x * W, Y0, z * D), white);
  add(P.box(W * 2 + 0.008, 0.005, D * 2 + 0.008, X, Y0 - 0.002), white);
  for (const y of [0.05, 0.096]) for (const u of [-0.038, 0, 0.038]) {
    if (u || y > 0.06) pane(0, D + 0.0015, X + u, y, 0.018, 0.026, c.win);
    // Atrás, só o vidro e a verga (quase não se vê).
    add(onFace(P.box(0.02, 0.028, 0.002, -(X + u), 0, 0), Math.PI, D + 0.0012, y), white);
    add(onFace(P.box(0.014, 0.022, 0.001, -(X + u), 0.003, 0), Math.PI, D + 0.0028, y), c.win, { glow: 1 });
  }
  for (const y of [0.05, 0.096]) for (const u of [-0.022, 0.022]) pane(-Q, W + 0.0015, u, y, 0.017, 0.025, c.win, X);
  // Porta com verga e soleira.
  add(P.box(0.03, 0.05, 0.004, X, Y0, D + 0.001), white);
  add(P.box(0.022, 0.045, 0.002, X, Y0, D + 0.0035), '#3d4a3c');
  add(P.box(0.038, 0.004, 0.009, X, Y0 + 0.05, D + 0.003), white);
  for (let i = 0; i < 3; i++) add(P.box(0.036 + i * 0.006, Y0 - i * 0.0133, 0.0095, X, 0, D + 0.008 + i * 0.0095), tone(stone, 1.12 + (i % 2) * 0.08));
  // Telhado de tabuinha em fiadas, empenas vermelhas com testeira branca e a chaminé de tijolo.
  const RH = 0.062, hw = W + 0.012, hd = D + 0.016;
  add(prism(D * 2, RH - 0.01, W * 2, Y1, X, 0, true), red);
  add(prism(hd * 2 - 0.006, RH - 0.003, hw * 2 - 0.006, Y1 + 0.001, X, 0, true), tone(shingle, 0.7));
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7, ang = Math.atan2(RH, hd);
    add(P.box(hw * 2, 0.0038, Math.hypot(RH, hd) / 7 + 0.0022, 0, -0.0019).rotateX(s * (ang + 0.05)).translate(X, Y1 + RH * t + 0.001, s * hd * (1 - t)), tone(shingle, 0.9 + ((i * 3) % 4) * 0.08));
  }
  add(P.box(hw * 2 + 0.004, 0.006, 0.01, X, Y1 + RH - 0.001), tone(shingle, 0.75));
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) add(P.strut([X + e * hw, Y1 + 0.001, s * hd], [X + e * hw, Y1 + RH + 0.001, 0], 0.0055), white);
    pane(s * Q, W + 0.0015, 0, Y1 + 0.006, 0.014, 0.018, c.win, X);
  }
  add(P.box(0.018, 0.05, 0.018, X - 0.032, Y1 + 0.028, -0.018), '#8e4a38');
  add(P.box(0.023, 0.006, 0.023, X - 0.032, Y1 + 0.076, -0.018), stone);
  flume(P, b, X + W, 0.142, 0.092, 0.02, '#6a4c34');
  // Toras, barris e sacos à porta.
  for (const [x, z] of [[0.04, 0.07], [0.04, 0.09]] as const) add(lathe([[0.0092, 0], [0.0118, 0.013], [0.0092, 0.026]], 9, x, z), '#8a5c34', { soft: 40 }), add(new THREE.TorusGeometry(0.0112, 0.0011, 3, 9).rotateX(Q).translate(x, 0.017, z), IRON);
  sack(b, -0.07, 0.066, 1.1); sack(b, -0.048, 0.076, 0.85);
  return done();
};

// ---------------------------------------------------------------- Capadócia: moinho de tufo

const tufaMill: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, tufa = '#d9bd93', rock = '#cdb394', X = 0.0, Z = 0.008, W = 0.056, D = 0.05, H = 0.11;
  // A rocha em que o moinho se enfia, atrás e de um lado: tufo facetado, em camadas, com o capelo escuro de basalto.
  const spire = (x: number, z: number, r: number, h: number, seed: number) => {
    const prof: [number, number, number][] = [[1.15, 0, 0.93], [1.02, 0.24, 1.08], [0.9, 0.3, 0.96], [0.78, 0.56, 1.1], [0.6, 0.62, 0.95], [0.36, 0.9, 1.06], [0, 1, 1]];
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i], [r1, y1, k] = prof[i + 1];
      add(P.jitter(loft([secY(y0 * h, r0 * r, r0 * r, 8, 2, x, z), secY(y1 * h, r1 * r, r1 * r, 8, 2, x, z)], [false, false]), r * 0.16, seed), tone(rock, k), { grad: [0.86, 1.08, 0, h] });
    }
  };
  spire(-0.064, -0.034, 0.05, 0.184, 3);
  spire(0.0, -0.06, 0.054, 0.152, 5);
  spire(-0.07, 0.03, 0.034, 0.1, 8);
  spire(0.05, -0.052, 0.03, 0.09, 9);
  add(P.jitter(lathe([[0.013, 0], [0.019, 0.008], [0, 0.028]], 7, -0.064, -0.034), 0.002, 2).translate(0, 0.174, 0), '#6e5a4c');
  for (const [x, y, z, k] of [[-0.082, 0.052, 0.058, -0.6], [-0.099, 0.07, -0.022, -1.2]] as const) add(new THREE.CircleGeometry(0.0075, 7).rotateY(k).translate(x, y, z), '#4a3428');
  // O cubo de cantaria.
  add(P.box(W * 2, H, D * 2, X, 0, Z), tone(tufa, 0.66));
  for (const [a, half, r] of [[0, W, D], [Q, D, W], [-Q, D, W]] as const) masonry(P, b, a, half, r + 0.0006, 0, H, a < 0 ? 4 : 5, 3, tufa, X, Z, Math.round(a * 2) + 4);
  // Cornija, parapeito, a terra do telhado plano, o rolo de pedra e a chaminé.
  add(block(W * 2 + 0.018, 0.01, D * 2 + 0.018, 0.003, X, H, Z), tone(tufa, 1.1));
  for (const s of [-1, 1]) {
    add(P.box(W * 2 + 0.006, 0.01, 0.009, X, H + 0.01, Z + s * (D - 0.001)), tone(tufa, 0.98));
    add(P.box(0.009, 0.01, D * 2 - 0.01, X + s * (W - 0.001), H + 0.01, Z), tone(tufa, 0.94));
  }
  add(P.box(W * 2 - 0.01, 0.005, D * 2 - 0.01, X, H + 0.01, Z), '#a07a54');
  add(P.cyl(0.0085, 0.0085, 0.036, 9).rotateZ(Q).translate(X + 0.03, H + 0.0235, Z + 0.012), '#9a948a');
  add(lathe([[0.01, 0], [0.008, 0.028], [0.011, 0.03], [0.011, 0.034]], 8, X - 0.028, Z - 0.02).translate(0, H + 0.014, 0), tone(tufa, 0.86));
  // Porta em arco com aduelas, soleira e a janelinha.
  const F = Z + D + 0.0018;
  add(P.box(0.032, 0.048, 0.003, X - 0.012, 0, F), '#3a281c');
  add(new THREE.CircleGeometry(0.016, 12, 0, Math.PI).translate(X - 0.012, 0.048, F + 0.0016), '#3a281c');
  for (let i = 0; i < 4; i++) add(P.box(0.0058, 0.05, 0.002, X - 0.022 + i * 0.0067, 0, F + 0.0022), tone(c.door, 0.9 + (i % 2) * 0.2));
  for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI; add(P.box(0.0112, 0.011, 0.007, 0, -0.0055).rotateZ(a - Q).translate(X - 0.012 + Math.cos(a) * 0.0208, 0.048 + Math.sin(a) * 0.0208, F + 0.001), tone(tufa, i % 2 ? 1.02 : 1.2)); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(P.box(i % 2 ? 0.009 : 0.0115, 0.0115, 0.007, X - 0.012 + s * 0.0208, i * 0.012, F + 0.001), tone(tufa, 1.16));
  archWin(P, b, 0, D + 0.002, 0.064, 0.014, 0.012, tone(tufa, 1.16), c.win, X, Z, 0.033);
  archWin(P, b, -Q, W + 0.002, 0.062, 0.014, 0.014, tone(tufa, 1.16), c.win, X, Z);
  flume(P, b, X + W, 0.14, 0.078, 0.024, '#b7a488', true);
  // Mó encostada, jarros e um saco.
  add(new THREE.TorusGeometry(0.0125, 0.0068, 5, 11).rotateX(-0.3).translate(0.034, 0.0185, F + 0.012), '#a59c8e');
  jar(b, -0.062, 0.072, 1.1, '#b5653e'); jar(b, -0.042, 0.082, 0.8, '#a4542e');
  sack(b, 0.064, 0.074, 1);
  return done();
};

// ---------------------------------------------------------------- torres

/** A ilhota de pedra: o miolo e os blocos soltos em volta, meio dentro d'água. */
function islet(P: Prims, { add }: B, col: Col, r = 0.108, h = 0.072) {
  add(P.jitter(P.cyl(r * 0.78, r, h, 11), 0.012, 11), col, { grad: [0.66, 1.02, 0, h] });
  for (let i = 0; i < 9; i++) {
    const a = i * 0.72 + 0.2, d = r * 0.9 + ((i * 7) % 4) * 0.006, s = 0.022 + ((i * 5) % 4) * 0.005;
    add(P.jitter(P.ico(s, 0), s * 0.3, 60 + i).scale(1.15, 0.8, 1).rotateY(a * 2).translate(Math.cos(a) * d, 0.02 + ((i * 3) % 3) * 0.008, Math.sin(a) * d), tone(col, 0.86 + (i % 4) * 0.08), { grad: [0.62, 1.08, 0, 0.05] });
  }
}
const FACES = [0, Q, Math.PI, -Q] as const;

const mirante: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, cal = '#fbf6ea', stone = '#a9957e', tile = '#bf5c36', blue = '#2c6aa6', W = 0.044;
  islet(P, b, c.stone);
  // Embasamento de cantaria.
  add(P.box(0.122, 0.04, 0.122, 0, 0.068), tone(stone, 0.6));
  for (const a of [0, Q, -Q]) masonry(P, b, a, 0.061, 0.0615, 0.068, 0.108, 2, 4, stone, 0, 0, Math.round(a * 2) + 4);
  add(block(0.136, 0.009, 0.136, 0.003, 0, 0.108), tone(stone, 1.15));
  // A torre caiada com os cunhais de pedra alternados.
  add(P.box(W * 2, 0.19, W * 2, 0, 0.117), cal, { grad: [0.88, 1.04, 0.117, 0.3] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 9; i++) {
    const long = i % 2 === 0, w = long ? 0.023 : 0.015, d = long ? 0.015 : 0.023;
    add(P.box(w, 0.0196, d, x * (W - w / 2 + 0.002), 0.118 + i * 0.021, z * (W - d / 2 + 0.002)), tone(stone, 1.02 + (i % 3) * 0.08));
  }
  archDoor(P, b, 0, W + 0.001, 0.117, 0.024, 0.036, tone(stone, 1.2), blue);
  for (const a of FACES) archWin(P, b, a, W + 0.001, 0.232, 0.015, 0.022, blue, c.win);
  for (let i = 0; i < 3; i++) add(P.box(0.042 - i * 0.004, 0.012, 0.012, 0, 0.096 - i * 0.012, 0.072 + i * 0.011), tone(stone, 1.12 + i * 0.04));
  // Sacada corrida sobre cachorros de pedra, com balaústres.
  add(block(0.116, 0.007, 0.116, 0.002, 0, 0.304), tone(stone, 1.18));
  for (const a of FACES) {
    add(onFace(P.box(W * 2 + 0.004, 0.008, 0.005, 0, 0, 0), a, W + 0.001, 0.296), tone(stone, 1.1));
    for (const u of [-0.032, 0.032]) add(onFace(P.strut([u, -0.016, 0.002], [u, 0, 0.012], 0.007), a, W, 0.304), tone(stone, 0.95));
    for (let i = 0; i < 4; i++) add(onFace(P.box(0.0046, 0.022, 0.0046, -0.054 + i * 0.036, 0, 0), a, 0.054, 0.311), blue);
    add(onFace(P.box(0.112, 0.0045, 0.0055, 0, 0, 0), a, 0.054, 0.332), blue);
  }
  // O corpo da lanterna: quatro pilares, o vão aceso e o sino.
  add(P.box(0.068, 0.012, 0.068, 0, 0.311), cal);
  add(P.box(0.04, 0.05, 0.04, 0, 0.323), '#ffd25a', { glow: 1 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.014, 0.056, 0.014, x * 0.027, 0.323, z * 0.027), cal);
  for (const a of FACES) {
    add(onFace(P.box(0.0035, 0.048, 0.003, 0, 0, 0), a, 0.0208, 0.323), blue);
    add(onFace(P.box(0.04, 0.012, 0.006, 0, 0, 0), a, 0.0285, 0.367), cal);
  }
  add(block(0.08, 0.008, 0.08, 0.002, 0, 0.379), tone(stone, 1.18));
  // Quatro águas de telha com o galbo do beiral, os espigões e a cruz de ferro.
  add(frustum(0.064, 0.064, 0.386, 0.046, 0.046, 0.398), tone(tile, 0.95));
  add(frustum(0.046, 0.046, 0.398, 0.002, 0.002, 0.454), tile, { grad: [0.9, 1.14, 0.398, 0.454] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(tube([[x * 0.065, 0.387, z * 0.065], [x * 0.046, 0.399, z * 0.046], [0, 0.456, 0]], 0.0038, 0.003, 5), tone(tile, 1.2), { soft: 60 });
  for (const a of [0, -Q]) for (const u of [-0.018, 0.018]) add(onFace(P.strut([u, 0, 0.0005], [u * 0.3, 0.038, -0.031], 0.0036), a, 0.045, 0.399), tone(tile, 0.82));
  add(P.cone(0.008, 0.012, 4, 0, 0.452), stone);
  add(P.box(0.0028, 0.038, 0.0028, 0, 0.462), IRON);
  add(new THREE.PlaneGeometry(0.022, 0.0032).translate(0, 0.485, 0.0016), IRON);
  add(new THREE.PlaneGeometry(0.022, 0.0032).rotateY(Math.PI).translate(0, 0.485, -0.0016), IRON);
  return done();
};

const alpine: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, stone = '#9a968e', wood = '#8a5c36', dark = '#5e3d24';
  islet(P, b, c.stone);
  add(P.box(0.13, 0.05, 0.13, 0, 0.066), tone(stone, 0.55));
  for (const a of [0, Q, -Q]) masonry(P, b, a, 0.065, 0.0655, 0.066, 0.116, 2, 3, stone, 0, 0, Math.round(a * 2) + 4);
  add(block(0.144, 0.008, 0.144, 0.003, 0, 0.116), tone(stone, 1.15));
  // Quatro pernas inclinadas, três andares de travessas e cruzes de santo André.
  const Y0 = 0.124, Y1 = 0.33, half = (y: number) => 0.056 - (y - Y0) * 0.1;
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.strut([x * half(Y0), Y0 - 0.002, z * half(Y0)], [x * half(Y1), Y1, z * half(Y1)], 0.0095), wood);
  const levels = [Y0 + 0.004, 0.193, 0.262, Y1 - 0.006];
  for (let i = 0; i < 4; i++) {
    const y = levels[i], h = half(y);
    for (const a of FACES) {
      add(onFace(P.box(h * 2 + 0.008, 0.0062, 0.0062, 0, -0.0031, 0), a, h, y), dark);
      if (i < 3) for (const s of [-1, 1]) add(P.strut([s * h, y, h], [-s * half(levels[i + 1]), levels[i + 1], half(levels[i + 1])], 0.0042).rotateY(a), tone(wood, 1.14));
    }
  }
  // A escada em lances, por dentro.
  for (let i = 0; i < 3; i++) {
    const s = i % 2 ? -1 : 1, y0 = levels[i], y1 = levels[i + 1], z = (i % 2 ? -1 : 1) * 0.012;
    for (const e of [-1, 1]) add(P.strut([-s * 0.026, y0, z + e * 0.009], [s * 0.022, y1, z + e * 0.009], 0.0038), dark);
    for (let k = 1; k < 5; k++) add(P.box(0.009, 0.0026, 0.02, -s * 0.026 + s * 0.048 * (k / 5), y0 + (y1 - y0) * (k / 5), z), PALE);
  }
  // Plataforma de tábuas, guarda-corpo com cruzes, esteios e o telhado pontudo de tabuinha.
  add(P.box(0.11, 0.006, 0.11, 0, Y1), dark);
  for (let i = 0; i < 7; i++) add(P.box(0.0148, 0.004, 0.118, -0.048 + i * 0.016, Y1 + 0.006, 0), tone(wood, 0.95 + (i % 3) * 0.1));
  for (const a of FACES) {
    add(onFace(P.box(0.114, 0.005, 0.005, 0, 0, 0), a, 0.056, 0.362), dark);
    for (const s of [-1, 1]) add(onFace(P.strut([s * 0.054, 0, 0], [0, 0.022, 0], 0.003), a, 0.056, 0.34), wood), add(onFace(P.strut([0, 0, 0], [s * 0.054, 0.022, 0], 0.003), a, 0.056, 0.34), wood);
    add(onFace(P.box(0.004, 0.026, 0.004, 0, 0, 0), a, 0.056, 0.34), dark);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(P.box(0.007, 0.088, 0.007, x * 0.052, Y1 + 0.008, z * 0.052), wood);
  add(P.box(0.116, 0.007, 0.116, 0, 0.42), dark);
  const roof = '#7a3d2c';
  for (const [h0, y0, h1, y1] of [[0.076, 0.426, 0.052, 0.441], [0.054, 0.439, 0.036, 0.462], [0.038, 0.46, 0.02, 0.487], [0.022, 0.485, 0.001, 0.526]] as const) add(frustum(h0, h0, y0, h1, h1, y1), roof, { grad: [0.8, 1.14, y0, y1] });
  add(P.cyl(0.0014, 0.0018, 0.022, 4, 0, 0.524), IRON);
  add(P.box(0.022, 0.01, 0.0014, 0.012, 0.535, 0), '#c23a2e');
  // O facho: braseiro de ferro num pedestal, com o fogo.
  add(P.cyl(0.006, 0.009, 0.022, 6, 0, Y1 + 0.01), IRON);
  add(lathe([[0.008, 0], [0.021, 0.01], [0.022, 0.014]], 9).translate(0, Y1 + 0.03, 0), IRON);
  flames(P, b, 0, Y1 + 0.04, 0, 1.3);
  // Porta do pé e o degrau.
  archDoor(P, b, 0, 0.068, 0.068, 0.022, 0.028, tone(stone, 1.2), dark);
  return done();
};

const provence: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, lime = '#e6d8b4', top = 0.338, rad = (y: number) => 0.058 - (y - 0.07) * 0.055;
  islet(P, b, c.stone);
  add(lathe([[0.076, 0.066], [0.072, 0.096], [0.064, 0.104]], 14), tone(lime, 0.86), { soft: 30 });
  // Torre redonda em fiadas de tons alternados, com cordões.
  for (let i = 0; i < 9; i++) {
    const y = 0.104 + i * 0.026;
    add(loft([secY(y, rad(y), rad(y), 14), secY(y + 0.0256, rad(y + 0.026), rad(y + 0.026), 14)], [false, false]), tone(lime, [1, 0.91, 1.05, 0.95][i % 4]), { soft: 60 });
    // Juntas em pé, desencontradas de fiada para fiada.
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + (i % 2) * 0.75 - 0.35; add(onFace(new THREE.PlaneGeometry(0.0018, 0.024).translate(0, 0.0125, 0), a, rad(y) - 0.0004, y), tone(lime, 0.66)); }
  }
  for (const y of [0.106, 0.208, top]) add(lathe([[rad(y), y - 0.006], [rad(y) + 0.007, y], [rad(y) + 0.007, y + 0.005], [rad(y), y + 0.008]], 14), tone(lime, 1.12), { soft: 30 });
  archDoor(P, b, 0, rad(0.12) + 0.001, 0.106, 0.022, 0.032, tone(lime, 1.14), '#5a7e8a');
  for (let i = 0; i < 2; i++) add(P.box(0.038 - i * 0.003, 0.011, 0.012, 0, 0.087 - i * 0.012, 0.072 + i * 0.01), tone(lime, 0.9));
  for (const [a, y] of [[-0.8, 0.165], [0.2, 0.245], [0.95, 0.165], [-1.5, 0.27], [2.4, 0.23]] as const) {
    add(onFace(P.box(0.012, 0.034, 0.004, 0, 0, 0), a, rad(y) - 0.0005, y), tone(lime, 1.14));
    add(onFace(P.box(0.0042, 0.026, 0.002, 0, 0.004, 0), a, rad(y) + 0.0022, y), '#3a2e24');
  }
  // Mísulas, o terraço e as ameias baixas.
  const R = 0.056;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(onFace(P.box(0.008, 0.014, 0.012, 0, 0, 0), a, rad(top) + 0.005, top + 0.004), tone(lime, 0.9)); }
  add(lathe([[rad(top), top + 0.012], [R + 0.004, top + 0.018], [R + 0.004, top + 0.034], [0, top + 0.034]], 16), tone(lime, 1.04), { soft: 30 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.17;
    add(onFace(P.box(0.026, 0.022, 0.012, 0, 0, 0), a, R - 0.004, top + 0.032), tone(lime, 0.96 + (i % 2) * 0.1));
    add(onFace(P.box(0.029, 0.005, 0.015, 0, 0, 0), a, R - 0.004, top + 0.054), tone(lime, 1.16));
  }
  // A gaiola de ferro sobre o pé, com o fogo dentro.
  const Y = top + 0.072;
  add(P.cyl(0.006, 0.01, Y - top - 0.034, 6, 0, top + 0.034), IRON);
  for (let i = 0; i < 4; i++) add(P.strut([0, top + 0.045, 0], [Math.cos(i * Q) * 0.026, Y, Math.sin(i * Q) * 0.026], 0.0035), IRON);
  for (const [r, y] of [[0.026, Y], [0.039, Y + 0.028], [0.032, Y + 0.056]] as const) add(new THREE.TorusGeometry(r, 0.0024, 3, 10).rotateX(Q).translate(0, y, 0), IRON);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
    add(tube([at(0.026, Y), at(0.039, Y + 0.028), at(0.032, Y + 0.056), at(0.035, Y + 0.068)], 0.002, 0.0016, 4), IRON);
  }
  add(P.cyl(0.025, 0.025, 0.006, 9, 0, Y), IRON);
  flames(P, b, 0, Y + 0.004, 0, 1.45, 5);
  return done();
};

const byzantine: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, tufa = '#d6b78c', brick = '#a8492f', W = 0.05, top = 0.374;
  islet(P, b, c.stone);
  add(block(0.13, 0.028, 0.13, 0.004, 0, 0.064), tone(tufa, 0.76));
  add(block(0.116, 0.014, 0.116, 0.003, 0, 0.092), tone(tufa, 0.9));
  // Trechos de cantaria separados por faixas triplas de tijolo.
  const bands = [0.106, 0.184, 0.262, 0.34];
  add(P.box(W * 2, top - 0.106, W * 2, 0, 0.106), tone(tufa, 0.66));
  bands.forEach((y, i) => {
    const y1 = i < 3 ? bands[i + 1] : top;
    for (const a of [0, Q, -Q]) masonry(P, b, a, W, W + 0.0005, y + (i ? 0.018 : 0), y1, i === 3 ? 1 : 2, 2, tufa, 0, 0, i + Math.round(a * 2) + 4);
    if (i) for (let k = 0; k < 3; k++) add(P.box(W * 2 + 0.006, 0.0042, W * 2 + 0.006, 0, y + k * 0.006), k === 1 ? tone(brick, 1.18) : brick);
  });
  // Porta e janelas em arco com o arco de tijolo.
  const arch = (a: number, y: number, r: number) => {
    for (let k = 0; k < 5; k++) { const t = ((k + 0.5) / 5) * Math.PI; add(onFace(P.box(0.0074, 0.008, 0.006, 0, -0.004, 0).rotateZ(t - Q).translate(Math.cos(t) * r, Math.sin(t) * r, 0), a, W + 0.0035, y), k % 2 ? tone(brick, 1.2) : brick); }
  };
  archDoor(P, b, 0, W + 0.002, 0.106, 0.024, 0.032, tone(tufa, 1.14), '#5a3a26');
  arch(0, 0.138, 0.0185);
  for (const a of [0, Q, -Q]) {
    archWin(P, b, a, W + 0.002, 0.218, 0.012, 0.018, tone(tufa, 1.14), c.win);
    arch(a, 0.236, 0.012);
    for (const u of [-0.014, 0.014]) archWin(P, b, a, W + 0.002, 0.296, 0.012, 0.017, tone(tufa, 1.14), c.win, 0, 0, u);
  }
  // Terraço: a cornija, o parapeito com merlões nos cantos e no meio.
  add(block(W * 2 + 0.018, 0.012, W * 2 + 0.018, 0.003, 0, top), tone(tufa, 1.12));
  for (const a of FACES) {
    add(onFace(P.box(0.108, 0.02, 0.01, 0, 0, 0), a, W, top + 0.012), tufa);
    for (const u of [0, 0.044]) add(onFace(P.box(0.02, 0.018, 0.012, u, 0, 0), a, W, top + 0.032), tone(tufa, 1.04));
  }
  // A pira: toras cruzadas em gaiola e o fogo alto.
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const y = top + 0.017 + i * 0.01, h = 0.03 - i * 0.003;
    add((i % 2 ? P.box(0.009, 0.009, h * 2 + 0.014, s * h * 0.7, -0.0045, 0) : P.box(h * 2 + 0.014, 0.009, 0.009, 0, -0.0045, s * h * 0.7)).translate(0, y, 0), tone('#6a4228', 0.9 + (i % 2) * 0.3));
  }
  flames(P, b, 0, top + 0.04, 0, 1.65);
  return done();
};

/** Provença: moinho de calcário com telhado de telha canal, genoise no beiral, folhas de janela azuladas e a calha de pedra. */
const mistral: Kit = (P, c) => {
  const b = bench(P), { add, done } = b, STONE = '#e0cda4', TILE = '#c98a5e', SHUT = '#7f9ea6', X = -0.004, W = 0.064, D = 0.054, H = 0.098;
  add(P.box(W * 2, H, D * 2, X, 0, 0), tone(STONE, 0.7));
  for (const [a, half, r] of [[0, W, D], [Q, D, W], [-Q, D, W], [Math.PI, W, D]] as const) masonry(P, b, a, half, r + 0.0006, 0, H, a === Math.PI ? 4 : 6, 3, STONE, X, 0, Math.round(a * 2) + 3);
  // Contraforte de um lado e o pé largo: a parede velha encosta no barranco.
  for (const z of [-0.026, 0.022]) add(loft([rect(0.012, 0.0085, 0, X - W - 0.008, z), rect(0.003, 0.0075, 0.066, X - W - 0.0015, z)]), tone(STONE, 0.93));
  // Telhado baixo: duas águas de telha canal em fileiras, com a genoise (dentes de telha) debaixo do beiral.
  const RH = 0.036, RD = D + 0.0135, RW = W + 0.011;
  add(prism(D * 2, RH - 0.006, W * 2 - 0.002, H, X, 0, true), tone(STONE, 0.98));
  add(prism(RD * 2, RH, RW * 2, H + 0.0035, X, 0, true), tone(TILE, 0.74));
  const n = 13, run = Math.hypot(RD, RH), tilt = Math.atan2(RH, RD);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const x = X - RW + ((i + 0.5) / n) * RW * 2, g = new THREE.CylinderGeometry(0.0044, 0.0052, run + 0.003, 4, 1, true, Q, Math.PI).rotateX(Q);
    add(g.rotateY(s > 0 ? 0 : Math.PI).rotateX(s * tilt).translate(x, H + 0.0035 + RH / 2, (s * RD) / 2), tone(TILE, [1, 1.14, 0.9, 1.06][(i * 3 + (s > 0 ? 1 : 0)) % 4]));
  }
  add(P.cyl(0.0052, 0.0052, RW * 2 + 0.002, 6).rotateZ(Q).translate(X + RW + 0.001, H + RH + 0.0045, 0), tone(TILE, 1.08));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) add(P.box(0.0082, 0.0044, 0.0075, X - W + 0.0072 + i * 0.0142, H - 0.0024, s * (D + 0.0038)), tone(TILE, 1.02 + (i % 2) * 0.12));
  // Chaminé de pedra com a tampinha de telha.
  add(P.box(0.017, 0.03, 0.015, X - 0.036, H + 0.018, -0.016), tone(STONE, 1.02));
  add(P.box(0.021, 0.0036, 0.019, X - 0.036, H + 0.048, -0.016), tone(TILE, 1.05));
  // Porta em arco, a janela em cima dela e as laterais, com as folhas abertas.
  const F = D + 0.0018, dx = X - 0.018;
  add(P.box(0.024, 0.038, 0.003, dx, 0, F), '#3a2c22');
  add(new THREE.CircleGeometry(0.012, 10, 0, Math.PI).translate(dx, 0.038, F + 0.0016), '#3a2c22');
  for (let i = 0; i < 3; i++) add(P.box(0.0068, 0.0385, 0.002, dx - 0.0073 + i * 0.0073, 0, F + 0.0022), tone(SHUT, 0.86 + (i % 2) * 0.18));
  for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI; add(P.box(0.009, 0.0095, 0.0062, 0, -0.0047).rotateZ(a - Q).translate(dx + Math.cos(a) * 0.0163, 0.038 + Math.sin(a) * 0.0163, F + 0.001), tone(STONE, i % 2 ? 1.02 : 1.18)); }
  const janela = (a: number, r: number, u: number, y: number, cx: number) => {
    add(onFace(P.box(0.0195, 0.0235, 0.003, u, 0, 0), a, r, y - 0.0025, cx, 0), tone(STONE, 1.18));
    add(onFace(P.box(0.0132, 0.018, 0.001, u, 0, 0.002), a, r, y, cx, 0), c.win, { glow: 1 });
    add(onFace(P.box(0.0014, 0.018, 0.001, u, 0, 0.0028), a, r, y, cx, 0), '#f3ead4');
    for (const s of [-1, 1]) add(onFace(P.box(0.0076, 0.0196, 0.0018, u + s * 0.0128, 0, 0.0026), a, r, y - 0.0006, cx, 0), tone(SHUT, s > 0 ? 1.06 : 0.94));
  };
  janela(0, D + 0.0014, X + 0.03, 0.058, 0); janela(0, D + 0.0014, X - 0.018, 0.068, 0); janela(Q, W + 0.0014, -0.018, 0.058, X); janela(-Q, W + 0.0014, 0.0, 0.066, X); janela(Math.PI, D + 0.0014, 0.02, 0.058, 0);
  flume(P, b, X + W, 0.142, 0.078, 0.026, '#d3c096', true);
  // Mó gasta encostada, sacos e a moita de lavanda ao pé da porta.
  add(new THREE.TorusGeometry(0.0122, 0.0066, 5, 11).rotateX(-0.3).translate(X + 0.012, 0.018, F + 0.0125), '#c3b699');
  sack(b, X + 0.036, F + 0.0125, 1); sack(b, X + 0.05, F + 0.008, 0.82, '#e6d6ae');
  for (const [x, z, k] of [[X - 0.046, F + 0.011, 1], [X - 0.056, F + 0.003, 0.8]] as const) {
    add(P.jitter(P.ico(0.0088 * k, 0), 0.0016, 4).scale(1.1, 0.8, 1).translate(x, 0.005, z), '#7f8f5a');
    for (let i = 0; i < 6; i++) add(P.cone(0.0019, 0.0105 * k, 4).rotateX(Math.sin(i * 1.05) * 0.4).rotateZ(-Math.cos(i * 1.05) * 0.4).translate(x + Math.cos(i * 1.05) * 0.0058 * k, 0.0085 * k, z + Math.sin(i * 1.05) * 0.0058 * k), '#8a6fb8');
  }
  return done();
};
/** Inverno: o moinho de toras da Noruega (kvernhus), de pé em pilares de pedra, com telhado de turfa nevado e a calha de madeira. */
const kvernhus: Kit = (P, c) => {
  const b = bench(P), { add, log, pane, done } = b, WOOD = '#7a5238', TURF = '#6d774e', X = -0.004, W = 0.056, D = 0.05, B0 = 0.022, R = 0.0062, ROWS = 7, H = B0 + ROWS * R * 1.82;
  // Pilares de pedra e o estrado.
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (let i = 0; i < 2; i++) add(P.jitter(P.box(0.024 - i * 0.003, 0.0112, 0.024 - i * 0.003, X + x * (W - 0.008), i * 0.0108, z * (D - 0.008)), 0.0024, 5 + i + x * 2 + z), tone(c.stone, 0.88 + i * 0.12));
  add(P.box(W * 2 - 0.004, 0.004, D * 2 - 0.004, X, B0 - 0.003, 0), tone(WOOD, 0.62));
  // Toras cruzadas nos cantos, com as pontas para fora; por dentro, um miolo escuro fecha as frestas.
  add(P.box(W * 2 - 0.008, H - B0, D * 2 - 0.008, X, B0, 0), tone(WOOD, 0.5));
  for (let j = 0; j < ROWS; j++) {
    const y = B0 + R + j * R * 1.82, k = 0.9 + ((j * 3) % 4) * 0.08;
    for (const s of [-1, 1]) {
      log([X - W - 0.009, y, s * (D - 0.004)], [X + W + 0.009, y, s * (D - 0.004)], R, tone(WOOD, k));
      log([X + s * (W - 0.004), y + R * 0.9, -D - 0.009], [X + s * (W - 0.004), y + R * 0.9, D + 0.009], R, tone(WOOD, k * 0.94));
    }
  }
  // Empenas de tábuas e o telhado de turfa: a casca de bétula no beiral, a relva e a neve no alto.
  const RH = 0.046, Y = H + 0.004;
  add(prism(D * 2 - 0.004, RH - 0.006, W * 2 - 0.004, Y - 0.002, X, 0, true), tone(WOOD, 0.86));
  const layer = (t0: number, t1: number, out: number, len: number, col: Col, seed: number) => {
    for (const s of [-1, 1]) {
      const at = (t: number): [number, number] => [s * ((D + 0.016) * (1 - t) + out * 0.5), Y + RH * t + out];
      const N = 6, [z0, y0] = at(t0), [z1, y1] = at(t1);
      add(loft(Array.from({ length: N + 1 }, (_, i): V3[] => {
        const x = X - len / 2 + (i / N) * len, k = ((i * 7 + seed) % 4) * 0.0028;
        const q: V3[] = [[x, y0 - k * 0.5, z0 + s * k * 0.7], [x, y1, z1], [x, y1 - 0.006, z1], [x, y0 - 0.006, z0]];
        return s > 0 ? q : q.reverse();
      })), col, { soft: 40 });
    }
  };
  layer(-0.04, 1, 0.004, W * 2 + 0.03, '#d8cbb0', 1);
  layer(-0.02, 1, 0.0085, W * 2 + 0.026, TURF, 2);
  layer(0.2, 1, 0.0135, W * 2 + 0.024, SNOW, 3);
  for (const s of [-1, 1]) for (const e of [-1, 1]) add(P.strut([X + e * (W + 0.015), Y - 0.004, s * (D + 0.018)], [X + e * (W + 0.015), Y + RH + 0.01, -s * 0.004], 0.0052), tone(WOOD, 0.8));
  // Porta baixa com ferragem, a soleira e a janelinha acesa; neve no pé.
  const F = D + 0.0024;
  add(P.box(0.026, 0.0375, 0.003, X - 0.012, B0, F), tone(WOOD, 0.55));
  for (let i = 0; i < 3; i++) add(P.box(0.0066, 0.0335, 0.0022, X - 0.0192 + i * 0.0071, B0 + 0.0008, F + 0.0018), tone('#9c3f2e', 0.94 + (i % 2) * 0.16));
  for (const y of [0.0075, 0.0245]) add(P.box(0.017, 0.0022, 0.001, X - 0.0145, B0 + y, F + 0.0034), IRON);
  add(P.jitter(P.box(0.032, 0.012, 0.016, X - 0.012, 0, F + 0.007), 0.0016, 3), tone(c.stone, 1.06));
  add(P.box(0.03, 0.0028, 0.0145, X - 0.012, 0.0115, F + 0.007), SNOW);
  pane(0, D + 0.003, X + 0.026, B0 + 0.0215, 0.0135, 0.0145, c.win);
  pane(Q, W + 0.003, -0.014, B0 + 0.0215, 0.0135, 0.0145, c.win, X, 0);
  flume(P, b, X + W + 0.006, 0.142, 0.08, 0.026, WOOD);
  for (const s of [-1, 1]) add(P.box(0.078, 0.0022, 0.0042, 0.098, 0.091, 0.026 + s * 0.0105), SNOW);
  // Lenha encostada, a mó e montes de neve.
  for (let i = 0; i < 5; i++) log([X - W - 0.022, 0.0052 + (i > 2 ? 0.0088 : 0), -0.028 + (i % 3) * 0.0105 + (i > 2 ? 0.005 : 0)], [X - W - 0.006, 0.0052 + (i > 2 ? 0.0088 : 0), -0.028 + (i % 3) * 0.0105 + (i > 2 ? 0.005 : 0)], 0.0049, tone('#8a6444', 0.9 + (i % 3) * 0.1));
  add(new THREE.TorusGeometry(0.0115, 0.006, 5, 11).rotateX(-0.32).translate(X + 0.024, 0.0165, F + 0.0105), tone(c.stone, 1.1));
  for (const [x, z, r] of [[X + 0.05, F + 0.008, 0.017], [X - 0.05, F + 0.006, 0.02], [X - W - 0.012, 0.022, 0.017]] as const) add(P.jitter(P.ico(r, 0), r * 0.2, 7).scale(1.2, 0.36, 0.9).translate(x, 0.002, z), SNOW);
  return done();
};

export const TORRES = {
  'moinho-calcario': mistral,
  'kvernhus': kvernhus,
  'wipmolen': wipmolen,
  'shaduf-duplo': shadufs,
  'suisha': suisha,
  'fuba': fuba,
  'naust': naust,
  'moinho-tabuas': redMill,
  'moinho-tufo': tufaMill,
  'mirante': mirante,
  'mirante-alpino': alpine,
  'torre-sinal': provence,
  'torre-bizantina': byzantine,
};
